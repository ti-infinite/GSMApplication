import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CheckCircle2, RotateCcw, Search } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card'
import { Field } from '@/shared/ui/field'
import { Input } from '@/shared/ui/input'
import { Badge } from '@/shared/ui/badge'
import { qaApi, type PoDetails, type ShipmentDraft } from '@/entities/qa'
import type { PreAlertSummary } from '@/entities/prealert'

interface Props {
  draft: ShipmentDraft
  title: string
  hint: string
  onPoNumber: (v: string) => void
  onResolved: (res: PoDetails) => void
  onReset: () => void
  onCompanyName: (name: string) => void
  /** credit flow: an open pre-alert exists for this PO */
  prealertHint?: PreAlertSummary | null
  onUsePrealert?: (id: number) => void
}

// Step 1 of both wizards: look the PO up in NHUBEX; when it is not there the rep continues by hand.
export function PoStep({ draft, title, hint, onPoNumber, onResolved, onReset, onCompanyName, prealertHint, onUsePrealert }: Props) {
  const { t } = useTranslation()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)

  const runLookup = async () => {
    const po = draft.po_number.trim()
    if (!po || loading) return
    setLoading(true)
    setError(false)
    try {
      onResolved(await qaApi.poLookup(po))
    } catch {
      setError(true)
    } finally {
      setLoading(false)
    }
  }

  const agro = draft.po_found === true && draft.supplier_type === 'agro'

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{hint}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <Field label={t('qa.poNumber')}>
          <div className="flex gap-2">
            <Input
              inputMode="numeric"
              placeholder="122511"
              value={draft.po_number}
              autoFocus
              className="h-11 text-base"
              onChange={(e) => onPoNumber(e.target.value.replace(/[^\d]/g, ''))}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void runLookup() } }}
            />
            <Button type="button" size="lg" className="h-11 shrink-0" onClick={() => void runLookup()} disabled={!draft.po_number.trim() || loading}>
              <Search /> {loading ? t('qa.looking') : t('qa.lookupPo')}
            </Button>
          </div>
          {draft.po_code && <p className="text-xs text-muted-foreground">→ {draft.po_code}</p>}
        </Field>

        {error && <p className="rounded-lg border border-warning/40 bg-warning/15 px-3 py-2 text-sm text-warning-foreground">{t('qa.poLookupError')}</p>}

        {prealertHint && onUsePrealert && (
          <div className="flex flex-col gap-2 rounded-xl border border-primary/30 bg-primary/5 p-3" aria-live="polite">
            <p className="text-sm font-semibold text-foreground">{t('qa.prealertMatchTitle')} #{prealertHint.id}</p>
            <p className="text-sm text-muted-foreground">{prealertHint.company_name} · {prealertHint.product_names.join(', ') || '—'} · {prealertHint.report_date}</p>
            <p className="text-xs text-muted-foreground">{t('qa.prealertMatchHint')}</p>
            <Button type="button" size="sm" className="self-start" onClick={() => onUsePrealert(prealertHint.id)}>{t('qa.usePrealert')}</Button>
          </div>
        )}

        {agro && <p className="rounded-lg border border-warning/40 bg-warning/15 px-3 py-2 text-sm text-warning-foreground">{t('qa.agroExcluded')}</p>}

        {draft.po_found === true && !agro && (
          <div className="flex flex-col gap-3 rounded-xl border border-border bg-muted/40 p-4" aria-live="polite">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="size-5 text-success" />
              <span className="font-semibold text-foreground">{t('qa.poFoundTitle')}</span>
              <Badge variant="outline" className="font-mono">{draft.po_code}</Badge>
            </div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              <dt className="text-muted-foreground">{t('qa.supplier')}</dt><dd className="font-medium">{draft.company_name || '—'}</dd>
              <dt className="text-muted-foreground">{t('qa.whs')}</dt><dd className="font-medium">{draft.po_whs ?? '—'}</dd>
              <dt className="text-muted-foreground">{t('qa.flight')}</dt><dd className="font-medium">{draft.flight || '—'}</dd>
              <dt className="text-muted-foreground">{t('qa.arrivalDate')}</dt><dd className="font-medium">{draft.report_date || '—'}</dd>
              <dt className="text-muted-foreground">{t('qa.stepProducts')}</dt><dd className="font-medium">{draft.po_products.length} {t('qa.productsOnPo')}</dd>
            </dl>
          </div>
        )}

        {draft.po_found === false && (
          <div className="flex flex-col gap-3" aria-live="polite">
            <p className="rounded-lg border border-warning/40 bg-warning/15 px-3 py-2 text-sm text-warning-foreground">{draft.po_not_received ? t('qa.poNotReceived') : t('qa.poNotFound')}</p>
            <p className="text-sm font-semibold text-foreground">{t('qa.continueManually')}</p>
            <p className="text-sm text-muted-foreground">{t('qa.thirdDesc')}</p>
            <Field label={t('qa.companyName')}>
              <Input
                value={draft.company_name}
                placeholder={t('qa.companyPlaceholder')}
                autoCapitalize="characters"
                className={`h-11 text-base ${draft.company_name.trim() ? '' : 'border-warning'}`}
                onChange={(e) => onCompanyName(e.target.value)}
              />
            </Field>
          </div>
        )}

        {draft.po_found !== null && (
          <Button type="button" variant="ghost" size="sm" className="self-start" onClick={onReset}><RotateCcw /> {t('qa.lookupPo')}</Button>
        )}
      </CardContent>
    </Card>
  )
}
