import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import Cookies from 'js-cookie'
import { AlertTriangle, DollarSign, LayoutDashboard } from 'lucide-react'
import Header from '@/layouts/shell/Header'
import { ErrorState } from '@/shared/components/ErrorState'
import { Button } from '@/shared/ui/button'
import { Badge } from '@/shared/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card'
import { Combobox } from '@/shared/ui/combobox'
import { Field } from '@/shared/ui/field'
import { Skeleton } from '@/shared/ui/skeleton'
import { logout } from '@/shared/lib/auth'
import { WAREHOUSES, type Whs } from '@/entities/credit'
import { qaApi } from '@/entities/qa'
import { CreditWizard, PreAlertWizard } from '@/features/qaWizard'

type Mode = 'home' | 'prealert' | 'credit'
const MODE_KEY = 'gsm_qa_mode'
const ADMIN_WHS_KEY = 'gsm_qa_admin_whs'
const WHS_CODES = WAREHOUSES.map((w) => w.code)

// Quality module: the warehouse inspectors' phone screen. Same GSM session as the dashboard; the
// credits API says who they are (role + warehouse from db_ms.Users). No sidebar, one task at a time.
export default function QaPage() {
  const { t } = useTranslation()
  const { locale = 'en' } = useParams<{ locale: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const me = useQuery({ queryKey: ['qa', 'me'], queryFn: qaApi.me, staleTime: 5 * 60 * 1000 })
  const [mode, setMode] = useState<Mode>(() => {
    try { const m = localStorage.getItem(MODE_KEY); return m === 'prealert' || m === 'credit' ? m : 'home' } catch { return 'home' }
  })
  const [creditFromPrealert, setCreditFromPrealert] = useState<number | null>(null)
  const [adminWhs, setAdminWhs] = useState<Whs | null>(() => {
    try { const w = localStorage.getItem(ADMIN_WHS_KEY); return w && (WHS_CODES as string[]).includes(w) ? (w as Whs) : null } catch { return null }
  })

  useEffect(() => { try { localStorage.setItem(MODE_KEY, mode) } catch { /* ignore */ } }, [mode])

  // Installable on the phone (home-screen icon, standalone window); only while this page is mounted.
  useEffect(() => {
    const link = document.createElement('link'); link.rel = 'manifest'; link.href = '/qa.webmanifest'
    const theme = document.createElement('meta'); theme.name = 'theme-color'; theme.content = '#434A98'
    const apple = document.createElement('meta'); apple.name = 'apple-mobile-web-app-capable'; apple.content = 'yes'
    const icon = document.createElement('link'); icon.rel = 'apple-touch-icon'; icon.href = '/qa/icon-192.png'
    for (const el of [link, theme, apple, icon]) document.head.appendChild(el)
    return () => { for (const el of [link, theme, apple, icon]) el.remove() }
  }, [])

  const handleLogout = () => { logout(); queryClient.clear(); navigate(`/${locale}/login`, { replace: true }) }
  const goHome = () => { setCreditFromPrealert(null); setMode('home'); window.scrollTo(0, 0) }

  const userName = Cookies.get('gsm_user_name') ?? ''
  const isAdmin = me.data?.groups.includes('admin') ?? false
  const whs: Whs | null = (me.data?.whs as Whs | null) ?? (isAdmin ? adminWhs : null)
  const whsName = whs ? (t(`credits.whs.${whs}`, { defaultValue: whs })) : ''
  const inspector = me.data?.name || userName

  let body: React.ReactNode
  if (me.isLoading) {
    body = <div className="flex flex-col gap-3"><Skeleton className="h-7 w-56" /><Skeleton className="h-28 rounded-xl" /><Skeleton className="h-28 rounded-xl" /></div>
  } else if (me.isError) {
    body = <ErrorState error={me.error} onRetry={() => void me.refetch()} />
  } else if (!whs) {
    body = (
      <Card>
        <CardHeader>
          <CardTitle>{isAdmin ? t('qa.pickWarehouse') : t('qa.noRoleTitle')}</CardTitle>
          <CardDescription>{isAdmin ? t('qa.pickWarehouseHint') : t('qa.noRoleHint')}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {isAdmin && (
            <Field label={t('qa.whs')}>
              <Combobox
                value={adminWhs ?? ''}
                onChange={(v) => { const code = v as Whs; setAdminWhs(code); try { localStorage.setItem(ADMIN_WHS_KEY, code) } catch { /* ignore */ } }}
                placeholder={t('qa.chooseOption')}
                emptyMessage={t('qa.noMatches')}
                options={WAREHOUSES.map((w) => ({ value: w.code, label: w.code, description: t(`credits.whs.${w.code}`) }))}
              />
            </Field>
          )}
          {isAdmin && <Button type="button" variant="outline" className="h-11" onClick={() => navigate(`/${locale}/dashboard/credits/dashboard`)}><LayoutDashboard /> {t('qa.openDashboard')}</Button>}
          <Button type="button" variant="ghost" className="h-11" onClick={handleLogout}>{t('dashboard.logout')}</Button>
        </CardContent>
      </Card>
    )
  } else if (mode === 'prealert') {
    body = <PreAlertWizard whs={whs} whsName={whsName} inspector={inspector} onHome={goHome} onFileCredit={(id) => { setCreditFromPrealert(id); setMode('credit'); window.scrollTo(0, 0) }} />
  } else if (mode === 'credit') {
    body = <CreditWizard key={creditFromPrealert ?? 'new'} whs={whs} whsName={whsName} inspector={inspector} startPrealertId={creditFromPrealert} onHome={goHome} />
  } else {
    body = <QaHome whsName={whsName} isAdmin={isAdmin} onPick={(m) => { setCreditFromPrealert(null); setMode(m); window.scrollTo(0, 0) }} onDashboard={() => navigate(`/${locale}/dashboard/credits/dashboard`)} />
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header locale={locale} userName={userName} onLogout={handleLogout} />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-5 sm:px-6">
        {whs && (
          <div className="mb-4 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <Badge variant="secondary">{t('qa.whsChip')}: {whs} · {whsName}</Badge>
            {isAdmin && <Badge variant="outline">{t('qa.adminTag')}</Badge>}
            {mode !== 'home' && <Button type="button" variant="link" size="sm" className="h-auto p-0" onClick={goHome}>{t('qa.backHome')}</Button>}
          </div>
        )}
        {body}
      </main>
    </div>
  )
}

function QaHome({ whsName, isAdmin, onPick, onDashboard }: { whsName: string; isAdmin: boolean; onPick: (m: 'prealert' | 'credit') => void; onDashboard: () => void }) {
  const { t } = useTranslation()
  const open = useQuery({ queryKey: ['qa', 'prealerts', 'open'], queryFn: qaApi.openPrealerts })
  const count = open.data?.open ?? null
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-bold text-foreground sm:text-2xl">{t('qa.homeTitle')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t('qa.homeSub')} <b className="text-foreground">{whsName}</b>.</p>
      </div>
      <button type="button" onClick={() => onPick('prealert')} className="flex items-start gap-4 rounded-xl border border-border bg-card p-5 text-left shadow-sm transition-colors hover:border-primary">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-warning/15 text-warning-foreground"><AlertTriangle className="size-5" /></span>
        <span className="flex flex-col gap-1"><span className="text-base font-semibold text-foreground">{t('qa.homePrealertTitle')}</span><span className="text-sm text-muted-foreground">{t('qa.homePrealertDesc')}</span></span>
      </button>
      <button type="button" onClick={() => onPick('credit')} className="flex items-start gap-4 rounded-xl border border-border bg-card p-5 text-left shadow-sm transition-colors hover:border-primary">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"><DollarSign className="size-5" /></span>
        <span className="flex flex-col gap-1">
          <span className="text-base font-semibold text-foreground">{t('qa.homeCreditTitle')}</span>
          <span className="text-sm text-muted-foreground">{t('qa.homeCreditDesc')}</span>
          {count != null && count > 0 && <Badge variant="secondary" className="mt-1 w-fit">{count} {count === 1 ? t('qa.openPrealertOne') : t('qa.openPrealertMany')}</Badge>}
        </span>
      </button>
      {isAdmin && <Button type="button" variant="ghost" className="h-11 self-start" onClick={onDashboard}><LayoutDashboard /> {t('qa.openDashboard')}</Button>}
      <p className="text-xs text-muted-foreground">{t('qa.installHint')}</p>
    </div>
  )
}
