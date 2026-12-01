import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/shared/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card'
import { Field } from '@/shared/ui/field'
import { Input } from '@/shared/ui/input'
import { Combobox } from '@/shared/ui/combobox'
import type { ShipmentDraft } from '@/entities/qa'

interface Props {
  draft: ShipmentDraft
  whsName: string
  onChange: (patch: Partial<ShipmentDraft>) => void
  /** credit started from a pre-alert: header values came from it */
  fromPrealert?: boolean
}

// Shipment details: what the PO / pre-alert / login already answered is shown read-only with a
// small origin tag; the rep only types what is missing.
export function HeaderStep({ draft, whsName, onChange, fromPrealert }: Props) {
  const { t } = useTranslation()
  const found = draft.po_found === true
  const tag = (text: string) => <Badge variant="secondary" className="h-4 px-1.5 text-[10px] font-normal">{text}</Badge>
  const fromPo = tag(t('qa.fromPo'))
  const fromLogin = tag(t('qa.fromLogin'))
  const fromPa = tag(t('qa.fromPrealert'))
  const optional = <span className="font-normal text-muted-foreground/70">· {t('qa.optionalTag')}</span>
  const multiAwb = draft.awb_options.length > 1
  const whsMismatch = draft.po_whs != null && draft.po_whs !== draft.whs

  const readonly = (label: ReactNode, value: string, className = '') => (
    <Field label={label} className={className}>
      <div className="flex h-11 items-center rounded-lg border border-border bg-muted/40 px-3 text-base text-foreground">{value || '—'}</div>
    </Field>
  )

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('qa.headerTitle')}</CardTitle>
        <CardDescription>{t('qa.headerHint')}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {whsMismatch && (
          <p className="rounded-lg border border-warning/40 bg-warning/15 px-3 py-2 text-sm text-warning-foreground">
            {t('qa.whsMismatch')} <b>{draft.po_whs}</b>.
          </p>
        )}
        <div className="grid grid-cols-2 gap-4">
          {readonly(<>{t('qa.supplier')} {found ? fromPo : fromPrealert ? fromPa : null}</>, draft.company_name, 'col-span-2')}
          {found ? (
            readonly(<>{t('qa.date')} {fromPo}</>, draft.report_date)
          ) : (
            <Field label={t('qa.date')}>
              <Input type="date" className="h-11 text-base" value={draft.report_date} onChange={(e) => onChange({ report_date: e.target.value })} />
            </Field>
          )}
          {readonly(<>{t('qa.whs')} {fromLogin}</>, `${draft.whs} · ${whsName}`)}
          {!found && readonly(t('qa.poNumber'), draft.po_code || draft.po_number || '—', 'col-span-2')}
          {found ? (
            readonly(<>{t('qa.flight')} {fromPo}</>, draft.flight, 'col-span-2')
          ) : (
            <Field label={t('qa.flight')}>
              <Input placeholder="TRUCK" className={`h-11 text-base ${draft.flight.trim() ? '' : 'border-warning'}`} value={draft.flight} onChange={(e) => onChange({ flight: e.target.value })} />
            </Field>
          )}
          <Field label={t('qa.awb')} className={found ? 'col-span-2' : ''}>
            {found && multiAwb ? (
              <Combobox
                value={draft.awb}
                onChange={(v) => onChange({ awb: v })}
                placeholder={t('qa.selectAwb')}
                emptyMessage={t('qa.noMatches')}
                options={draft.awb_options.map((a) => ({ value: a, label: a }))}
              />
            ) : found && draft.awb ? (
              <div className="flex h-11 items-center rounded-lg border border-border bg-muted/40 px-3 text-base">{draft.awb}</div>
            ) : (
              <Input placeholder="0804" className={`h-11 text-base ${draft.awb.trim() ? '' : 'border-warning'}`} value={draft.awb} onChange={(e) => onChange({ awb: e.target.value })} />
            )}
          </Field>
          {readonly(<>{t('qa.qaInspector')} {fromLogin}</>, draft.qa_inspector, 'col-span-2')}
          <Field label={<>{t('qa.arrivalTime')} {optional}</>} className="col-span-2">
            <Input type="time" className="h-11 text-base" value={draft.arrival_time} onChange={(e) => onChange({ arrival_time: e.target.value })} />
          </Field>
        </div>
      </CardContent>
    </Card>
  )
}
