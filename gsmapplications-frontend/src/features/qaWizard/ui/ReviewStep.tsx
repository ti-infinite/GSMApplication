import { useTranslation } from 'react-i18next'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card'
import { Field } from '@/shared/ui/field'
import { formatMoney, formatQty, lineDraftToInput, previewThirdPartyLine } from '@/entities/credit'
import { num, type QaCreditDraft } from '@/entities/qa'
import { PHOTO_SLOTS, type PhotoMap, type SubmitState } from '../model/submitState'
import { itemsTotals } from './LineItemsStep'
import { SubmitFeedback } from './SubmitFeedback'

const TEXTAREA = 'w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm'

interface Props {
  draft: QaCreditDraft
  photos: PhotoMap
  submitState: SubmitState
  onRecommendations: (v: string) => void
  onRetryUpload: () => void
  onFinishAnyway: () => void
}

export function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-border py-2 text-sm last:border-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium text-foreground">{value}</span>
    </div>
  )
}

export function ReviewStep({ draft, photos, submitState, onRecommendations, onRetryUpload, onFinishAnyway }: Props) {
  const { t } = useTranslation()
  const totals = itemsTotals(draft.items)
  const photoTotal = PHOTO_SLOTS.reduce((n, slot) => n + photos[slot].length, 0) + draft.prealert_photo_count

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('qa.reviewTitle')}</CardTitle>
        <CardDescription>{t('qa.reviewHint')}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="rounded-xl border border-border px-3">
          {draft.prealert_id != null && <Row label={t('qa.fromPrealert')} value={`#${draft.prealert_id}`} />}
          <Row label={t('qa.supplier')} value={draft.company_name.trim() || '—'} />
          <Row label={t('qa.date')} value={draft.report_date} />
          {(draft.po_code || draft.po_number) && <Row label={t('qa.poNumber')} value={draft.po_code || draft.po_number} />}
          <Row label={t('qa.whs')} value={draft.whs} />
          {draft.qa_inspector.trim() && <Row label={t('qa.qaInspector')} value={draft.qa_inspector.trim()} />}
          {draft.arrival_time && <Row label={t('qa.arrivalTime')} value={draft.arrival_time} />}
          {draft.awb.trim() && <Row label={t('qa.awb')} value={draft.awb.trim()} />}
          {draft.flight.trim() && <Row label={t('qa.flight')} value={draft.flight.trim()} />}
          <Row label={t('qa.photos')} value={`${PHOTO_SLOTS.map((slot) => photos[slot].length).join(' · ')}  (${photoTotal})`} />
        </div>

        <div className="rounded-xl border border-border px-3">
          {draft.items.map((it, i) => {
            const p = previewThirdPartyLine(lineDraftToInput(it))
            const y = num(it.final_yield_oz)
            return (
              <Row key={it.key}
                label={`${i + 1}. ${it.product_name || '—'}${it.code.trim() ? ` · ${t('qa.code')} ${it.code.trim()}` : ''} · ${it.finished_or_loose}`}
                value={<>
                  {y != null ? `${formatQty(y, 1)} oz` : '—'}
                  {p.qtyCredit != null && <span className="block text-xs font-normal text-muted-foreground">{t('qa.creditQty')} {formatQty(p.qtyCredit, 1)} · {t('qa.usableQty')} {formatQty(p.usable, 1)}</span>}
                </>}
              />
            )
          })}
          <Row label={t('qa.totalCredit')} value={<>{formatQty(totals.lbs, 1)} {t('qa.lbsUnit')} · {formatMoney(totals.cost)}<span className="block text-xs font-normal text-muted-foreground">{t('qa.totalUsable')} {formatQty(totals.usable, 1)} {t('qa.lbsUnit')}</span></>} />
        </div>

        <Field label={<>{t('qa.recommendations')} <span className="font-normal text-muted-foreground/70">· {t('qa.optionalTag')}</span></>}>
          <textarea rows={3} placeholder={t('qa.recPlaceholder')} value={draft.recommendations} onChange={(e) => onRecommendations(e.target.value)} className={TEXTAREA} />
        </Field>

        <SubmitFeedback submitState={submitState} photos={photos} onRetryUpload={onRetryUpload} onFinishAnyway={onFinishAnyway} />
      </CardContent>
    </Card>
  )
}
