import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import Cookies from 'js-cookie'
import { AlertTriangle, DollarSign } from 'lucide-react'
import { ErrorState } from '@/shared/components/ErrorState'
import { Button } from '@/shared/ui/button'
import { Badge } from '@/shared/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card'
import { Combobox } from '@/shared/ui/combobox'
import { Field } from '@/shared/ui/field'
import { Skeleton } from '@/shared/ui/skeleton'
import { scrollToTop } from '@/shared/lib/scroll'
import { WAREHOUSES, type Whs } from '@/entities/credit'
import { qaApi } from '@/entities/qa'
import { CreditWizard, PreAlertWizard } from '@/features/qaWizard'

type Mode = 'home' | 'prealert' | 'credit'
const MODE_KEY = 'gsm_qa_mode'
const ADMIN_WHS_KEY = 'gsm_qa_admin_whs'
const WHS_CODES = WAREHOUSES.map((w) => w.code)

// Credits · Quality: the warehouse inspectors' screen (pre-alert and credit wizards, phone-first),
// rendered as a normal dashboard module. GSM's menu decides who sees it; the credits API says who
// the user is (role + warehouse from db_ms.Users). One task at a time.
export default function QualityPage() {
  const { t } = useTranslation()
  const me = useQuery({ queryKey: ['qa', 'me'], queryFn: qaApi.me, staleTime: 5 * 60 * 1000 })
  const [mode, setMode] = useState<Mode>(() => {
    try { const m = localStorage.getItem(MODE_KEY); return m === 'prealert' || m === 'credit' ? m : 'home' } catch { return 'home' }
  })
  const [creditFromPrealert, setCreditFromPrealert] = useState<number | null>(null)
  const [adminWhs, setAdminWhs] = useState<Whs | null>(() => {
    try { const w = localStorage.getItem(ADMIN_WHS_KEY); return w && (WHS_CODES as string[]).includes(w) ? (w as Whs) : null } catch { return null }
  })
  const [pickingWhs, setPickingWhs] = useState(false)

  useEffect(() => { try { localStorage.setItem(MODE_KEY, mode) } catch { /* ignore */ } }, [mode])

  const goHome = () => { setCreditFromPrealert(null); setMode('home'); scrollToTop() }

  const userName = Cookies.get('gsm_user_name') ?? ''
  const isAdmin = me.data?.groups.includes('admin') ?? false
  // Inspectors: the warehouse of their db_ms.Users.Location, nothing to choose. Admins: their own
  // Location by default, or the one they picked last (they may file for any warehouse).
  const whs: Whs | null = (me.data?.whs as Whs | null) ?? (isAdmin ? (adminWhs ?? me.data?.default_whs ?? null) : null)
  const whsName = whs ? (t(`credits.whs.${whs}`, { defaultValue: whs })) : ''
  const pickWhs = (code: Whs) => { setAdminWhs(code); setPickingWhs(false); try { localStorage.setItem(ADMIN_WHS_KEY, code) } catch { /* ignore */ } }
  const inspector = me.data?.name || userName

  let body: React.ReactNode
  if (me.isLoading) {
    body = <div className="flex flex-col gap-3"><Skeleton className="h-7 w-56" /><Skeleton className="h-28 rounded-xl" /><Skeleton className="h-28 rounded-xl" /></div>
  } else if (me.isError) {
    body = <ErrorState error={me.error} onRetry={() => void me.refetch()} />
  } else if (!whs || (isAdmin && pickingWhs)) {
    body = (
      <Card>
        <CardHeader>
          <CardTitle>{isAdmin ? t('qa.pickWarehouse') : t('qa.noRoleTitle')}</CardTitle>
          <CardDescription>{isAdmin ? t('qa.pickWarehouseHint') : t('qa.noRoleHint')}</CardDescription>
        </CardHeader>
        {isAdmin && (
          <CardContent className="flex flex-col gap-4">
            <Field label={t('qa.whs')}>
              <Combobox
                value={whs ?? ''}
                onChange={(v) => pickWhs(v as Whs)}
                placeholder={t('qa.chooseOption')}
                emptyMessage={t('qa.noMatches')}
                options={WAREHOUSES.map((w) => ({ value: w.code, label: t(`credits.whs.${w.code}`, { defaultValue: w.name }) }))}
              />
            </Field>
          </CardContent>
        )}
      </Card>
    )
  } else if (mode === 'prealert') {
    body = <PreAlertWizard whs={whs} whsName={whsName} inspector={inspector} onHome={goHome} onFileCredit={(id) => { setCreditFromPrealert(id); setMode('credit'); scrollToTop() }} />
  } else if (mode === 'credit') {
    body = <CreditWizard key={creditFromPrealert ?? 'new'} whs={whs} whsName={whsName} inspector={inspector} startPrealertId={creditFromPrealert} onHome={goHome} />
  } else {
    body = <QaHome whsName={whsName} onPick={(m) => { setCreditFromPrealert(null); setMode(m); scrollToTop() }} />
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col">
      {whs && (
        <div className="mb-4 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <Badge variant="secondary">{t('qa.whsChip')}: {whsName}</Badge>
          {isAdmin && mode === 'home' && (
            <Button type="button" variant="link" size="sm" className="h-auto p-0" onClick={() => setPickingWhs(!pickingWhs)}>{t(pickingWhs ? 'qa.backHome' : 'qa.changeWarehouse')}</Button>
          )}
          {mode !== 'home' && <Button type="button" variant="link" size="sm" className="h-auto p-0" onClick={goHome}>{t('qa.backHome')}</Button>}
        </div>
      )}
      {body}
    </div>
  )
}

function QaHome({ whsName, onPick }: { whsName: string; onPick: (m: 'prealert' | 'credit') => void }) {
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
    </div>
  )
}
