const nodemailer = require('nodemailer')
const env = require('../config/env')
const { logger } = require('./logger')
const { prisma } = require('./prisma')

const { CLIENT_URL } = env
const EMAIL_FROM = process.env.EMAIL_FROM || '"SouQna" <noreply@souqna.com>'

const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
// Every user-supplied value interpolated into an email must go through esc().
const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => HTML_ESCAPES[ch])

let _transporter = null

async function getTransporter() {
  if (_transporter) return _transporter

  if (env.NODE_ENV === 'test') {
    _transporter = nodemailer.createTransport({ jsonTransport: true })
  } else if (env.SMTP_HOST) {
    _transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === 'true',
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    })
  } else {
    const test = await nodemailer.createTestAccount()
    _transporter = nodemailer.createTransport({
      host: 'smtp.ethereal.email',
      port: 587,
      auth: { user: test.user, pass: test.pass },
    })
    logger.info({ account: test.user }, 'email: no SMTP configured, using Ethereal test inbox')
  }

  return _transporter
}

// In tests every message is recorded here instead of being delivered.
const sentMail = []

async function send(to, subject, html) {
  try {
    const t = await getTransporter()
    const info = await t.sendMail({ from: EMAIL_FROM, to, subject, html })
    if (env.NODE_ENV === 'test') sentMail.push({ to, subject, html })
    const preview = nodemailer.getTestMessageUrl(info)
    if (preview) logger.info({ preview }, 'email preview')
    return info
  } catch (err) {
    logger.error({ err: err.message, subject }, 'email send failed')
  }
}

// ─── Language ────────────────────────────────────────────────────────────────
// Each email is written in the recipient's language. The server registers a resolver that looks up
// the language saved on the recipient's profile; a caller can also pass one explicitly.

async function resolveLang(to, explicit) {
  if (explicit) return explicit === 'ar' ? 'ar' : 'en'
  try {
    const user = await prisma.user.findUnique({ where: { email: to }, select: { profile: { select: { language: true } } } })
    return user?.profile?.language === 'ar' ? 'ar' : 'en'
  } catch {
    return 'en'
  }
}

const formatDate = (date, lang) =>
  new Date(date).toLocaleDateString(lang === 'ar' ? 'ar-LB' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' })

const money = n => `$${Number(n || 0).toFixed(2)}`

const TEXT = {
  en: {
    tagline: "Lebanon's Marketplace",
    footer: "SouQna — Lebanon's Multi-Vendor Marketplace",
    footerNote: "You're receiving this because you have an account at SouQna.",
    hi: name => `Hi ${name},`,
    there: 'there',
    comma: ', ',
    copyLink: 'Or copy this link into your browser:',
    note: 'Note',
    openDashboard: 'Open your dashboard',
    orderNumber: 'ORDER NUMBER',
    order: 'ORDER',
    statuses: { pending: 'pending', confirmed: 'confirmed', processing: 'being prepared', shipped: 'shipped', delivered: 'delivered', cancelled: 'cancelled', refunded: 'refunded' },
    plans: { monthly: 'monthly', annual: 'annual' },

    verify: {
      subject: 'Verify your SouQna email address',
      title: 'Verify your email address',
      body: 'Thanks for joining SouQna! Click the button below to verify your email address and activate your account.',
      button: 'Verify email address',
      expiry: "This link expires in <strong>24 hours</strong>. If you didn't create an account, you can ignore this email.",
    },
    reset: {
      subject: 'Reset your SouQna password',
      title: 'Reset your password',
      body: 'Someone asked to reset the password for your SouQna account. Click the button to choose a new one.',
      button: 'Choose a new password',
      expiry: "This link expires in <strong>1 hour</strong>. If you didn't ask for this, you can ignore this email — your password stays the same.",
    },
    confirm: {
      subject: n => `Order confirmed — ${n}`,
      title: 'Order confirmed!',
      body: "Thank you for your order. We've received it and the stores are reviewing your items.",
      items: 'Items ordered',
      subtotal: 'Subtotal',
      shipping: 'Shipping',
      total: 'Total',
      address: 'Delivery address',
      button: 'View your orders',
    },
    vendorAlert: {
      subject: n => `New order ${n} — action required`,
      title: 'New order received!',
      body: store => `Hi <strong>${store}</strong>, you have a new order waiting for your approval.`,
      buyer: 'Buyer',
      items: 'Items to fulfil',
      total: 'Your total',
      deliverTo: 'Deliver to',
      action: 'Please confirm or cancel this order from your vendor dashboard.',
      button: 'View the order',
    },
    statusUpdate: {
      subject: n => `Order update — ${n}`,
      title: 'Order update',
      line: (store, status) => ({
        confirmed: `<strong>${store}</strong> confirmed your order.`,
        processing: `<strong>${store}</strong> is preparing your order.`,
        shipped: `<strong>${store}</strong> has shipped your order.`,
        delivered: `<strong>${store}</strong> marked your order as delivered.`,
        cancelled: `<strong>${store}</strong> cancelled your order.`,
        refunded: `<strong>${store}</strong> refunded your order.`,
      }[status] || `<strong>${store}</strong> updated your order.`),
      tracking: 'Tracking #',
      button: 'Track your order',
    },
    vendorStatus: {
      active: ['Your store is live!', 'Good news — your store has been approved. You can now add products and start selling.'],
      rejected: ['Store application update', 'Unfortunately your store application was not approved.'],
      suspended: ['Your store has been suspended', 'Your store has been suspended and its products are hidden from customers.'],
      pending: ['Store under review', 'Your store is under review again.'],
      other: ['Store update', 'Your store status has changed.'],
    },
    subscription: {
      activeTitle: 'Your subscription is active',
      cancelledTitle: 'Subscription not approved',
      otherTitle: 'Subscription update',
      active: (plan, until) => `We received your payment. Your <strong>${plan}</strong> plan is active${until ? ` until <strong>${until}</strong>` : ''}.`,
      other: status => `Your subscription request is now <strong>${status}</strong>.`,
      note: 'Note from SouQna',
      renew: 'Renew subscription',
      expiringSubject: 'Your SouQna subscription ends in 7 days',
      expiringTitle: 'Your subscription ends soon',
      expiring: (store, date) => `Hi <strong>${store}</strong>, your SouQna vendor subscription ends on <strong>${date}</strong>. Renew before then to keep your products visible to customers.`,
      expiredSubject: 'Your SouQna subscription has expired',
      expiredTitle: 'Your subscription has ended',
      expired: store => `Hi <strong>${store}</strong>, your SouQna vendor subscription has expired and your products are hidden from the marketplace.`,
    },
  },

  ar: {
    tagline: 'سوق لبنان',
    footer: 'سوقنا — سوق لبنان متعدد البائعين',
    footerNote: 'وصلتك هذه الرسالة لأن لديك حساباً على سوقنا.',
    hi: name => (name ? `مرحباً ${name}،` : 'مرحباً،'),
    there: '',
    comma: '، ',
    copyLink: 'أو انسخ هذا الرابط في متصفحك:',
    note: 'ملاحظة',
    openDashboard: 'افتح لوحة التحكم',
    orderNumber: 'رقم الطلب',
    order: 'الطلب',
    statuses: { pending: 'قيد الانتظار', confirmed: 'مؤكَّد', processing: 'قيد التجهيز', shipped: 'تم الشحن', delivered: 'تم التوصيل', cancelled: 'ملغى', refunded: 'مُسترد' },
    plans: { monthly: 'الشهرية', annual: 'السنوية' },

    verify: {
      subject: 'أكّد بريدك الإلكتروني على سوقنا',
      title: 'أكّد بريدك الإلكتروني',
      body: 'شكراً لانضمامك إلى سوقنا! اضغط على الزر أدناه لتأكيد بريدك الإلكتروني وتفعيل حسابك.',
      button: 'تأكيد البريد الإلكتروني',
      expiry: 'تنتهي صلاحية هذا الرابط خلال <strong>24 ساعة</strong>. إذا لم تنشئ حساباً، يمكنك تجاهل هذه الرسالة.',
    },
    reset: {
      subject: 'إعادة تعيين كلمة المرور على سوقنا',
      title: 'إعادة تعيين كلمة المرور',
      body: 'طلب أحدهم إعادة تعيين كلمة المرور لحسابك على سوقنا. اضغط على الزر لاختيار كلمة مرور جديدة.',
      button: 'اختر كلمة مرور جديدة',
      expiry: 'تنتهي صلاحية هذا الرابط خلال <strong>ساعة واحدة</strong>. إذا لم تطلب ذلك، تجاهل هذه الرسالة — ستبقى كلمة المرور كما هي.',
    },
    confirm: {
      subject: n => `تم تأكيد الطلب — ${n}`,
      title: 'تم استلام طلبك!',
      body: 'شكراً لطلبك. استلمناه والمتاجر تراجع منتجاتك الآن.',
      items: 'المنتجات المطلوبة',
      subtotal: 'المجموع الفرعي',
      shipping: 'التوصيل',
      total: 'المجموع',
      address: 'عنوان التوصيل',
      button: 'عرض طلباتي',
    },
    vendorAlert: {
      subject: n => `طلب جديد ${n} — يحتاج إلى إجراء`,
      title: 'وصلك طلب جديد!',
      body: store => `مرحباً <strong>${store}</strong>، لديك طلب جديد بانتظار موافقتك.`,
      buyer: 'المشتري',
      items: 'المنتجات المطلوب تجهيزها',
      total: 'مجموعك',
      deliverTo: 'التوصيل إلى',
      action: 'يرجى تأكيد الطلب أو إلغاؤه من لوحة البائع.',
      button: 'عرض الطلب',
    },
    statusUpdate: {
      subject: n => `تحديث على الطلب — ${n}`,
      title: 'تحديث على طلبك',
      line: (store, status) => ({
        confirmed: `أكّد متجر <strong>${store}</strong> طلبك.`,
        processing: `يجهّز متجر <strong>${store}</strong> طلبك.`,
        shipped: `شحن متجر <strong>${store}</strong> طلبك.`,
        delivered: `أشار متجر <strong>${store}</strong> إلى أن طلبك تم توصيله.`,
        cancelled: `ألغى متجر <strong>${store}</strong> طلبك.`,
        refunded: `أعاد متجر <strong>${store}</strong> قيمة طلبك.`,
      }[status] || `حدّث متجر <strong>${store}</strong> طلبك.`),
      tracking: 'رقم التتبّع',
      button: 'تتبّع طلبك',
    },
    vendorStatus: {
      active: ['متجرك أصبح فعّالاً!', 'خبر سار — تمت الموافقة على متجرك. يمكنك الآن إضافة المنتجات والبدء بالبيع.'],
      rejected: ['تحديث بشأن طلب متجرك', 'للأسف، لم تتم الموافقة على طلب متجرك.'],
      suspended: ['تم إيقاف متجرك', 'تم إيقاف متجرك وأصبحت منتجاته مخفية عن الزبائن.'],
      pending: ['متجرك قيد المراجعة', 'متجرك قيد المراجعة من جديد.'],
      other: ['تحديث على متجرك', 'تغيّرت حالة متجرك.'],
    },
    subscription: {
      activeTitle: 'اشتراكك فعّال',
      cancelledTitle: 'لم تتم الموافقة على الاشتراك',
      otherTitle: 'تحديث على الاشتراك',
      active: (plan, until) => `استلمنا دفعتك. خطتك <strong>${plan}</strong> فعّالة${until ? ` حتى <strong>${until}</strong>` : ''}.`,
      other: status => `حالة طلب اشتراكك الآن: <strong>${status}</strong>.`,
      note: 'ملاحظة من سوقنا',
      renew: 'جدّد الاشتراك',
      expiringSubject: 'ينتهي اشتراكك في سوقنا خلال 7 أيام',
      expiringTitle: 'اشتراكك ينتهي قريباً',
      expiring: (store, date) => `مرحباً <strong>${store}</strong>، ينتهي اشتراكك كبائع في سوقنا بتاريخ <strong>${date}</strong>. جدّده قبل ذلك لتبقى منتجاتك ظاهرة للزبائن.`,
      expiredSubject: 'انتهى اشتراكك في سوقنا',
      expiredTitle: 'انتهى اشتراكك',
      expired: store => `مرحباً <strong>${store}</strong>، انتهى اشتراكك كبائع في سوقنا وأصبحت منتجاتك مخفية عن السوق.`,
    },
  },
}

// ─── Shared layout ────────────────────────────────────────────────────────────

function layout(title, body, lang = 'en') {
  const T = TEXT[lang]
  const dir = lang === 'ar' ? 'rtl' : 'ltr'
  const align = lang === 'ar' ? 'right' : 'left'
  return `<!DOCTYPE html>
<html lang="${lang}" dir="${dir}">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title></head>
<body dir="${dir}" style="margin:0;padding:0;background:#F7F2E8;font-family:Arial,Helvetica,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#F7F2E8;padding:32px 0;">
  <tr><td align="center">
    <table dir="${dir}" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e0dbd0;">

      <!-- Header -->
      <tr><td dir="ltr" style="background:#2D4A1E;padding:28px 32px;text-align:center;">
        <span style="font-family:Georgia,serif;font-size:30px;font-weight:700;color:#ffffff;">Souq</span><span style="font-family:Georgia,serif;font-size:30px;font-weight:700;color:#8BC34A;">na</span>
        <p style="margin:6px 0 0;color:#a5c87a;font-size:13px;letter-spacing:1px;">${T.tagline}</p>
      </td></tr>

      <!-- Body -->
      <tr><td style="padding:36px 40px;text-align:${align};">
        ${body}
      </td></tr>

      <!-- Footer -->
      <tr><td style="background:#f4f0e8;padding:20px 32px;text-align:center;border-top:1px solid #e0dbd0;">
        <p style="margin:0 0 6px;font-size:12px;color:#8a9a7e;">${T.footer}</p>
        <p style="margin:0;font-size:11px;color:#aaa;">${T.footerNote}</p>
      </td></tr>

    </table>
  </td></tr>
</table>
</body>
</html>`
}

function btn(href, label, color = '#5C8A2E') {
  return `<a href="${href}" style="display:inline-block;padding:13px 28px;background:${color};color:#fff;text-decoration:none;border-radius:8px;font-weight:700;font-size:15px;">${label}</a>`
}

function divider() {
  return `<hr style="border:none;border-top:1px solid #e0dbd0;margin:24px 0;">`
}

const greeting = (name, T) => T.hi(esc((name || '').trim().split(' ')[0]) || T.there)

// Price column sits on the end side: right in English, left in Arabic
const endAlign = lang => (lang === 'ar' ? 'left' : 'right')

function linkBlock(link, T) {
  return `
    <p style="margin:0 0 8px;color:#888;font-size:13px;">${T.copyLink}</p>
    <p dir="ltr" style="margin:0 0 20px;word-break:break-all;font-size:12px;color:#5C8A2E;">${link}</p>`
}

function orderNumberBox(label, orderNumber, extra = '') {
  return `
    <div style="background:#f7faf3;border:1px solid #d4e8b0;border-radius:8px;padding:16px 20px;margin-bottom:24px;">
      <p style="margin:0;font-size:13px;color:#5C8A2E;font-weight:700;letter-spacing:0.5px;">${label}</p>
      <p dir="ltr" style="margin:4px 0 0;font-size:22px;font-weight:700;color:#1A2E0E;font-family:Georgia,serif;">${esc(orderNumber)}</p>
      ${extra}
    </div>`
}

// ─── Template: Email verification ─────────────────────────────────────────────

async function sendVerificationEmail(to, name, token, langHint) {
  const lang = await resolveLang(to, langHint)
  const T = TEXT[lang]
  const link = `${CLIENT_URL}/verify-email?token=${encodeURIComponent(token)}`
  const body = `
    <h2 style="margin:0 0 8px;color:#1A2E0E;font-family:Georgia,serif;">${T.verify.title}</h2>
    <p style="margin:0 0 20px;color:#4a5a3e;font-size:15px;">${greeting(name, T)}</p>
    <p style="margin:0 0 20px;color:#4a5a3e;font-size:15px;">${T.verify.body}</p>
    <p style="text-align:center;margin:0 0 24px;">${btn(link, T.verify.button)}</p>
    ${linkBlock(link, T)}
    ${divider()}
    <p style="margin:0;color:#aaa;font-size:12px;">${T.verify.expiry}</p>
  `
  return send(to, T.verify.subject, layout(T.verify.title, body, lang))
}

// ─── Template: Order confirmation (to buyer) ──────────────────────────────────

async function sendOrderConfirmation(to, { orderNumber, items, subtotal, shippingCost, total, shippingName, shippingAddress, shippingCity }, langHint) {
  const lang = await resolveLang(to, langHint)
  const T = TEXT[lang]
  const end = endAlign(lang)
  const itemRows = items.map(i => `
    <tr>
      <td style="padding:8px 0;border-bottom:1px solid #f0ece4;font-size:14px;color:#1A2E0E;">${esc(i.productName)} ${i.variantInfo ? `<span style="color:#888;">(${esc(i.variantInfo)})</span>` : ''}</td>
      <td style="padding:8px 0;border-bottom:1px solid #f0ece4;font-size:14px;color:#888;text-align:center;">×${i.quantity}</td>
      <td dir="ltr" style="padding:8px 0;border-bottom:1px solid #f0ece4;font-size:14px;color:#1A2E0E;text-align:${end};">${money(Number(i.unitPrice) * i.quantity)}</td>
    </tr>
  `).join('')

  const body = `
    <h2 style="margin:0 0 6px;color:#1A2E0E;font-family:Georgia,serif;">${T.confirm.title}</h2>
    <p style="margin:0 0 20px;color:#4a5a3e;font-size:15px;">${T.confirm.body}</p>
    ${orderNumberBox(T.orderNumber, orderNumber)}
    <h3 style="margin:0 0 12px;color:#1A2E0E;font-size:15px;">${T.confirm.items}</h3>
    <table width="100%" cellpadding="0" cellspacing="0">
      ${itemRows}
      <tr>
        <td colspan="2" style="padding:10px 0 4px;font-size:13px;color:#888;">${T.confirm.subtotal}</td>
        <td dir="ltr" style="padding:10px 0 4px;font-size:13px;color:#888;text-align:${end};">${money(subtotal)}</td>
      </tr>
      <tr>
        <td colspan="2" style="padding:4px 0;font-size:13px;color:#888;">${T.confirm.shipping}</td>
        <td dir="ltr" style="padding:4px 0;font-size:13px;color:#888;text-align:${end};">${money(shippingCost)}</td>
      </tr>
      <tr>
        <td colspan="2" style="padding:10px 0 0;font-size:16px;font-weight:700;color:#1A2E0E;">${T.confirm.total}</td>
        <td dir="ltr" style="padding:10px 0 0;font-size:16px;font-weight:700;color:#5C8A2E;text-align:${end};">${money(total)}</td>
      </tr>
    </table>
    ${divider()}
    <h3 style="margin:0 0 10px;color:#1A2E0E;font-size:15px;">${T.confirm.address}</h3>
    <p style="margin:0;font-size:14px;color:#4a5a3e;line-height:1.7;">
      ${esc(shippingName)}<br>
      ${esc(shippingAddress)}<br>
      ${esc(shippingCity)}
    </p>
    ${divider()}
    <p style="margin:0;text-align:center;">${btn(`${CLIENT_URL}/account/orders`, T.confirm.button)}</p>
  `
  return send(to, T.confirm.subject(orderNumber), layout(T.confirm.title, body, lang))
}

// ─── Template: New order alert (to vendor) ────────────────────────────────────

async function sendVendorNewOrderAlert(to, { storeName, orderNumber, buyerFirstName, items, total, shippingAddress, shippingCity, dashboardUrl }, langHint) {
  const lang = await resolveLang(to, langHint)
  const T = TEXT[lang]
  const end = endAlign(lang)
  const itemRows = items.map(i => `
    <tr>
      <td style="padding:8px 0;border-bottom:1px solid #f0ece4;font-size:14px;color:#1A2E0E;">${esc(i.productName)}</td>
      <td style="padding:8px 0;border-bottom:1px solid #f0ece4;font-size:14px;color:#888;text-align:center;">×${i.quantity}</td>
      <td dir="ltr" style="padding:8px 0;border-bottom:1px solid #f0ece4;font-size:14px;color:#1A2E0E;text-align:${end};">${money(Number(i.unitPrice) * i.quantity)}</td>
    </tr>
  `).join('')

  const body = `
    <h2 style="margin:0 0 8px;color:#1A2E0E;font-family:Georgia,serif;">${T.vendorAlert.title}</h2>
    <p style="margin:0 0 20px;color:#4a5a3e;font-size:15px;">${T.vendorAlert.body(esc(storeName))}</p>
    ${orderNumberBox(T.orderNumber, orderNumber, `<p style="margin:6px 0 0;font-size:13px;color:#888;">${T.vendorAlert.buyer}: <strong>${esc(buyerFirstName)}</strong></p>`)}
    <h3 style="margin:0 0 12px;color:#1A2E0E;font-size:15px;">${T.vendorAlert.items}</h3>
    <table width="100%" cellpadding="0" cellspacing="0">
      ${itemRows}
      <tr>
        <td colspan="2" style="padding:10px 0 0;font-size:16px;font-weight:700;color:#1A2E0E;">${T.vendorAlert.total}</td>
        <td dir="ltr" style="padding:10px 0 0;font-size:16px;font-weight:700;color:#5C8A2E;text-align:${end};">${money(total)}</td>
      </tr>
    </table>
    ${divider()}
    <p style="margin:0 0 8px;font-size:14px;color:#4a5a3e;"><strong>${T.vendorAlert.deliverTo}:</strong> ${esc(shippingAddress)}${T.comma}${esc(shippingCity)}</p>
    ${divider()}
    <p style="margin:0 0 16px;font-size:15px;color:#4a5a3e;">${T.vendorAlert.action}</p>
    <p style="text-align:center;">${btn(dashboardUrl || `${CLIENT_URL}/dashboard`, T.vendorAlert.button)}</p>
  `
  return send(to, T.vendorAlert.subject(orderNumber), layout(T.vendorAlert.title, body, lang))
}

// ─── Template: Order item status update (to buyer) ────────────────────────────

async function sendOrderStatusUpdate(to, { orderNumber, storeName, newStatus, items, trackingNumber }, langHint) {
  const lang = await resolveLang(to, langHint)
  const T = TEXT[lang]
  const side = lang === 'ar' ? 'right' : 'left'
  const itemList = items.map(i => `<li style="margin-bottom:4px;font-size:14px;color:#4a5a3e;">${esc(i.productName)} × ${i.quantity}</li>`).join('')

  const body = `
    <h2 style="margin:0 0 8px;color:#1A2E0E;font-family:Georgia,serif;">${T.statusUpdate.title}</h2>
    <p style="margin:0 0 20px;color:#4a5a3e;font-size:15px;">${T.statusUpdate.line(esc(storeName), newStatus)}</p>
    ${orderNumberBox(T.order, orderNumber)}
    <ul style="margin:0 0 20px;padding-${side}:20px;padding-${side === 'left' ? 'right' : 'left'}:0;">${itemList}</ul>
    ${trackingNumber ? `<p style="margin:0 0 20px;font-size:14px;color:#4a5a3e;"><strong>${T.statusUpdate.tracking}:</strong> <span dir="ltr">${esc(trackingNumber)}</span></p>` : ''}
    ${divider()}
    <p style="text-align:center;">${btn(`${CLIENT_URL}/account/orders`, T.statusUpdate.button)}</p>
  `
  return send(to, T.statusUpdate.subject(orderNumber), layout(T.statusUpdate.title, body, lang))
}

// ─── Template: Vendor store approved / rejected / suspended ──────────────────

async function sendVendorStatusEmail(to, { storeName, status, reason }, langHint) {
  const lang = await resolveLang(to, langHint)
  const T = TEXT[lang]
  const copy = T.vendorStatus[status] || T.vendorStatus.other
  const body = `
    <h2 style="margin:0 0 8px;color:#1A2E0E;font-family:Georgia,serif;">${copy[0]}</h2>
    <p style="margin:0 0 16px;color:#4a5a3e;font-size:15px;">${T.hi(`<strong>${esc(storeName)}</strong>`)}</p>
    <p style="margin:0 0 16px;color:#4a5a3e;font-size:15px;">${copy[1]}</p>
    ${reason ? `<p style="margin:0 0 16px;color:#4a5a3e;font-size:14px;"><strong>${T.note}:</strong> ${esc(reason)}</p>` : ''}
    <p style="text-align:center;">${btn(`${CLIENT_URL}/dashboard`, T.openDashboard)}</p>
  `
  return send(to, `${copy[0]} — SouQna`, layout(copy[0], body, lang))
}

// ─── Template: Subscription activated / cancelled ────────────────────────────

async function sendSubscriptionStatusEmail(to, { storeName, status, plan, endDate, note }, langHint) {
  const lang = await resolveLang(to, langHint)
  const T = TEXT[lang]
  const S = T.subscription
  const active = status === 'active'
  const title = active ? S.activeTitle : status === 'cancelled' ? S.cancelledTitle : S.otherTitle
  const until = endDate ? formatDate(endDate, lang) : ''
  const statusLabel = T.statuses[status] || String(status).replace(/_/g, ' ')
  const body = `
    <h2 style="margin:0 0 8px;color:#1A2E0E;font-family:Georgia,serif;">${title}</h2>
    <p style="margin:0 0 16px;color:#4a5a3e;font-size:15px;">${T.hi(`<strong>${esc(storeName)}</strong>`)}</p>
    <p style="margin:0 0 16px;color:#4a5a3e;font-size:15px;">
      ${active ? S.active(esc(T.plans[plan] || plan), until) : S.other(esc(statusLabel))}
    </p>
    ${note ? `<p style="margin:0 0 16px;color:#4a5a3e;font-size:14px;"><strong>${S.note}:</strong> ${esc(note)}</p>` : ''}
    <p style="text-align:center;">${btn(`${CLIENT_URL}/dashboard`, T.openDashboard)}</p>
  `
  return send(to, `${title} — SouQna`, layout(title, body, lang))
}

// ─── Template: Password reset ────────────────────────────────────────────────

async function sendPasswordResetEmail(to, name, token, langHint) {
  const lang = await resolveLang(to, langHint)
  const T = TEXT[lang]
  const link = `${CLIENT_URL}/reset-password?token=${encodeURIComponent(token)}`
  const body = `
    <h2 style="margin:0 0 8px;color:#1A2E0E;font-family:Georgia,serif;">${T.reset.title}</h2>
    <p style="margin:0 0 16px;color:#4a5a3e;font-size:15px;">${greeting(name, T)}</p>
    <p style="margin:0 0 20px;color:#4a5a3e;font-size:15px;">${T.reset.body}</p>
    <p style="text-align:center;margin:0 0 24px;">${btn(link, T.reset.button)}</p>
    ${linkBlock(link, T)}
    ${divider()}
    <p style="margin:0;color:#aaa;font-size:12px;">${T.reset.expiry}</p>
  `
  return send(to, T.reset.subject, layout(T.reset.title, body, lang))
}

// ─── Template: Subscription ending / ended (from the daily job) ──────────────

async function sendSubscriptionExpiring(to, { storeName, endDate }, langHint) {
  const lang = await resolveLang(to, langHint)
  const S = TEXT[lang].subscription
  const body = `
    <h2 style="margin:0 0 8px;color:#1A2E0E;font-family:Georgia,serif;">${S.expiringTitle}</h2>
    <p style="margin:0 0 20px;color:#4a5a3e;font-size:15px;">${S.expiring(esc(storeName), formatDate(endDate, lang))}</p>
    <p style="text-align:center;">${btn(`${CLIENT_URL}/subscribe`, S.renew)}</p>
  `
  return send(to, S.expiringSubject, layout(S.expiringTitle, body, lang))
}

async function sendSubscriptionExpired(to, { storeName }, langHint) {
  const lang = await resolveLang(to, langHint)
  const S = TEXT[lang].subscription
  const body = `
    <h2 style="margin:0 0 8px;color:#1A2E0E;font-family:Georgia,serif;">${S.expiredTitle}</h2>
    <p style="margin:0 0 20px;color:#4a5a3e;font-size:15px;">${S.expired(esc(storeName))}</p>
    <p style="text-align:center;">${btn(`${CLIENT_URL}/subscribe`, S.renew)}</p>
  `
  return send(to, S.expiredSubject, layout(S.expiredTitle, body, lang))
}

// ─── Template: Contact form message (to the site admin, always English) ─────

function sendContactMessage(to, { name, email, subject, message }) {
  const body = `
    <h2 style="margin:0 0 8px;color:#1A2E0E;font-family:Georgia,serif;">New contact message</h2>
    <p style="margin:0 0 6px;color:#4a5a3e;font-size:14px;"><strong>From:</strong> ${esc(name)} &lt;${esc(email)}&gt;</p>
    ${subject ? `<p style="margin:0 0 16px;color:#4a5a3e;font-size:14px;"><strong>Subject:</strong> ${esc(subject)}</p>` : ''}
    <div dir="auto" style="white-space:pre-wrap;background:#f7faf3;border:1px solid #d4e8b0;border-radius:8px;padding:16px;color:#1A2E0E;font-size:14px;">${esc(message)}</div>
  `
  return send(to, `[Contact] ${String(subject || name).slice(0, 80)}`, layout('Contact', body, 'en'))
}

module.exports = {
  sentMail,
  resolveLang,
  sendVerificationEmail,
  sendPasswordResetEmail,
  sendOrderConfirmation,
  sendVendorNewOrderAlert,
  sendOrderStatusUpdate,
  sendVendorStatusEmail,
  sendSubscriptionStatusEmail,
  sendSubscriptionExpiring,
  sendSubscriptionExpired,
  sendContactMessage,
}
