const env = require('../config/env')
const { createRouter } = require('../lib/router')
const { z } = require('../lib/validation')
const { HttpError } = require('../lib/errors')
const { sanitizeText } = require('../lib/sanitize')
const { sendContactMessage } = require('../lib/mailer')
const { getSettings } = require('../lib/settings')
const { limiters } = require('../middleware/security')

const { router, post } = createRouter({ tag: 'Contact' })

post('/contact', {
  summary: 'Send a message to SouQna support',
  middleware: [limiters.auth],
  body: z.object({
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().toLowerCase().email('Enter a valid email address'),
    subject: z.string().trim().max(150).optional(),
    message: z.string().trim().min(10, 'Message must be at least 10 characters').max(5000),
  }),
}, async (req, res) => {
  // The contact email set in the admin settings wins over the SUPPORT_EMAIL default.
  const to = (await getSettings()).contactEmail || env.SUPPORT_EMAIL
  if (!to) throw new HttpError(503, 'The contact form is not available right now. Please email us instead.')
  const { name, email, subject, message } = req.body
  await sendContactMessage(to, {
    name: sanitizeText(name),
    email,
    subject: subject ? sanitizeText(subject) : undefined,
    message: sanitizeText(message),
  })
  res.status(202).json({ message: 'Thanks, your message has been sent.' })
})

module.exports = { router }
