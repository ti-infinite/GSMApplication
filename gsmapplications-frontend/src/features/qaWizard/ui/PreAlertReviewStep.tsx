import { useTranslation } from 'react-i18next'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card'
import { Field } from '@/shared/ui/field'
import type { PreAlertDraft } from '@/entities/qa'
import { PHOTO_SLOTS, type PhotoMap, type SubmitState } from '../model/submitState'
import { Row } from './ReviewStep'
import { SubmitFeedback } from './SubmitFeedback'

const TEXTAREA = 'w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm'

interface Props {
  draft: PreAlertDraft
  photos: PhotoMap
  whsName: string
  submitState: SubmitState
  onNotes: (v: string) => void
  onRetryUpload: () => void
  onFinishAnyway: () => void
}

export function PreAlertReviewStep({ draft, photos, whsName, submitState, onNotes, onRetryUpload, onFinishAnyway }: Props) {
  const { t } = useTranslation()
  const photoTotal = PHOTO_SLOTS.reduce((n, slot) => n + photos[slot].length, 0)
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('qa.paReviewTitle')}</CardTitle>
        <CardDescription>{t('qa.paReviewHint')}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="rounded-xl border border-border px-3">
          <Row label={t('qa.supplier')} value={draft.company_name.trim() || '—'} />
          <Row label={t('qa.date')} value={draft.report_date} />
          {(draft.po_code || draft.po_number) && <Row label={t('qa.poNumber')} value={draft.po_code || draft.po_number} />}
          <Row label={t('qa.whs')} value={`${draft.whs} · ${whsName}`} />
          {draft.qa_inspector.trim() && <Row label={t('qa.qaInspector')} value={draft.qa_inspector.trim()} />}
          {draft.awb.trim() && <Row label={t('qa.awb')} value={draft.awb.trim()} />}
          {draft.flight.trim() && <Row label={t('qa.flight')} value={draft.flight.trim()} />}
          <Row label={t('qa.photos')} value={`${PHOTO_SLOTS.map((slot) => photos[slot].length).join(' · ')}  (${photoTotal})`} />
        </div>
        <div className="rounded-xl border border-border px-3">
          {draft.items.map((it, i) => (
            <Row key={it.key}
              label={`${i + 1}. ${it.product_name || '—'} · ${it.description.trim() || '—'}`}
              value={<>{it.problem_pct.trim() ? `${it.problem_pct.trim()} %` : '—'}<span className="block text-xs font-normal text-muted-foreground">{it.qty_received.trim() || '—'} {it.qty_unit.trim()}{it.temperature.trim() ? ` · ${it.temperature.trim()} °F` : ''}</span></>}
            />
          ))}
        </div>
        <p className="rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-sm text-foreground">
          {t('qa.paSentTo')} <b>{whsName}</b>: {t('qa.paRecipientsHint')}
        </p>
        <Field label={<>{t('qa.paNotes')} <span className="font-normal text-muted-foreground/70">· {t('qa.optionalTag')}</span></>}>
          <textarea rows={3} placeholder={t('qa.paNotesPlaceholder')} value={draft.notes} onChange={(e) => onNotes(e.target.value)} className={TEXTAREA} />
        </Field>
        <SubmitFeedback submitState={submitState} photos={photos} onRetryUpload={onRetryUpload} onFinishAnyway={onFinishAnyway} finishLabel={t('qa.paSendWithoutPhotos')} />
      </CardContent>
    </Card>
  )
}
