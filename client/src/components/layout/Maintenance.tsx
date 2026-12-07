import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Wrench } from 'lucide-react'
import { Button } from '../ui'
import { Container } from './Container'

/** Shown to everyone but admins while the site is in maintenance mode; the API answers 503 meanwhile. */
export function MaintenanceScreen() {
  const { t } = useTranslation()
  return (
    <Container className="grid max-w-lg justify-items-center gap-4 py-24 text-center">
      <span className="flex size-16 items-center justify-center rounded-full bg-accent-soft text-accent-soft-fg"><Wrench aria-hidden className="size-8" /></span>
      <h1 className="text-3xl font-semibold">{t('maintenance.title')}</h1>
      <p className="text-fg-muted">{t('maintenance.text')}</p>
      <Button asChild variant="ghost"><Link to="/login">{t('maintenance.adminLogin')}</Link></Button>
    </Container>
  )
}

export function MaintenanceBanner() {
  const { t } = useTranslation()
  return (
    <div role="status" className="bg-warning-soft px-4 py-2 text-center text-sm font-medium text-warning">
      {t('maintenance.banner')} <Link to="/admin?tab=settings" className="underline">{t('maintenance.manage')}</Link>
    </div>
  )
}
