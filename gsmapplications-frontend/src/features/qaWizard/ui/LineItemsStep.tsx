import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronDown, ChevronRight, Plus, Trash2 } from 'lucide-react'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card'
import { Field } from '@/shared/ui/field'
import { Input } from '@/shared/ui/input'
import { Combobox } from '@/shared/ui/combobox'
import { Badge } from '@/shared/ui/badge'
import {
  FLAG_KEYS, FLAG_LABEL_KEY, formatMoney, formatQty, lineDraftToInput, previewThirdPartyLine, type FlagKey,
} from '@/entities/credit'
import { applyPoProduct, newQaLine, num, type PoProduct, type QaCreditDraft, type QaLineDraft } from '@/entities/qa'

interface Props {
  draft: QaCreditDraft
  onItems: (items: QaLineDraft[]) => void
}

const TEXTAREA = 'w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm'

/** Live totals for the summary strip (same formulas as the dashboard's lines editor). */
export function itemsTotals(items: QaLineDraft[]): { lbs: number; usable: number; cost: number } {
  let lbs = 0, usable = 0, cost = 0
  for (const it of items) {
    const p = previewThirdPartyLine(lineDraftToInput(it))
    lbs += p.qtyCredit ?? 0
    usable += p.usable ?? 0
    cost += p.total ?? 0
  }
  return { lbs, usable, cost }
}

/** PO product picker shared with the pre-alert items (limited to the PO's received varieties). */
export function PoProductSelect({ poProducts, idx, onPick, chip }: { poProducts: PoProduct[]; idx: number | null; onPick: (idx: number | null) => void; chip?: string | null }) {
  const { t } = useTranslation()
  return (
    <Field label={t('qa.productFromPo')} labelEnd={chip ? <Badge variant="secondary" className="font-normal">{chip}</Badge> : undefined}>
      <Combobox
        value={idx == null ? '' : String(idx)}
        onChange={(v) => onPick(v === '' ? null : Number(v))}
        placeholder={t('qa.chooseOption')}
        emptyMessage={t('qa.noMatches')}
        options={poProducts.map((p, i) => ({ value: String(i), label: p.description, description: [p.box_type, p.qty != null ? `${formatQty(p.qty)} recv` : null].filter(Boolean).join(' · ') || undefined }))}
      />
    </Field>
  )
}

function ItemCard({ it, index, draft, onPatch, onRemove }: { it: QaLineDraft; index: number; draft: QaCreditDraft; onPatch: (patch: Partial<QaLineDraft>) => void; onRemove: () => void }) {
  const { t } = useTranslation()
  const [moreOpen, setMoreOpen] = useState(false)
  const poFound = draft.po_found === true && draft.po_products.length > 0
  const line = lineDraftToInput(it)
  const preview = previewThirdPartyLine(line)
  const base = line.qty_received ?? null
  const yieldVal = num(it.final_yield_oz)
  const yieldBad = yieldVal != null && (yieldVal < 0 || yieldVal > 16)
  const chosen = it.po_product_idx != null ? draft.po_products[it.po_product_idx] : null
  const chip = chosen ? [chosen.box_type, chosen.unit_price != null ? `$${chosen.unit_price}` : null].filter(Boolean).join(' · ') || t('qa.fromPo') : null
  const toggleFlag = (f: FlagKey) => onPatch({ flags: { ...it.flags, [f]: !it.flags[f] } })

  const numField = (label: string, field: keyof QaLineDraft & string, opts: { placeholder?: string; required?: boolean } = {}) => (
    <Field label={<>{label}{opts.required && <span className="text-destructive"> *</span>}</>}>
      <Input
        inputMode="decimal"
        placeholder={opts.placeholder ?? '0'}
        className={cn('h-11 text-right text-base font-mono tabular-nums', opts.required && !(it[field] as string).trim() && 'border-warning')}
        value={it[field] as string}
        onChange={(e) => onPatch({ [field]: e.target.value } as Partial<QaLineDraft>)}
      />
    </Field>
  )

  return (
    <article className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-foreground">
          {t('qa.itemLabel')} {index + 1}
          {draft.prealert_id != null && it.product_name.trim() && <Badge variant="secondary" className="ml-2 font-normal">{t('qa.fromPrealert')}</Badge>}
        </span>
        <Button type="button" variant="ghost" size="icon-sm" onClick={onRemove} aria-label={t('qa.remove')} title={t('qa.remove')}><Trash2 className="text-destructive" /></Button>
      </div>

      {poFound ? (
        <PoProductSelect poProducts={draft.po_products} idx={it.po_product_idx} chip={chip} onPick={(idx) => {
          if (idx == null) onPatch({ po_product_idx: null, product_name: '' })
          else onPatch(applyPoProduct(idx, draft.po_products[idx]))
        }} />
      ) : (
        <Field label={t('qa.productName')}>
          <Input placeholder="—" className={cn('h-11 text-base', !it.product_name.trim() && 'border-warning')} value={it.product_name} onChange={(e) => onPatch({ product_name: e.target.value })} />
        </Field>
      )}

      <Field label={t('qa.finishedOrLoose')}>
        <div className="grid grid-cols-2 gap-2">
          {(['FINISHED', 'LOOSE'] as const).map((v) => (
            <Button key={v} type="button" variant={it.finished_or_loose === v ? 'default' : 'outline'} className="h-10" onClick={() => onPatch({ finished_or_loose: v })}>{v}</Button>
          ))}
        </div>
      </Field>

      <div className="grid grid-cols-2 gap-3">
        {numField(t('qa.unitsReceived'), 'qty_received', { required: true })}
        <Field label={<>{t('qa.finalYield')}<span className="text-destructive"> *</span> <span className="font-normal text-muted-foreground/70">{t('qa.yieldHint')}</span></>} error={yieldBad ? t('qa.yieldRange') : null}>
          <Input inputMode="decimal" placeholder="12.5" className={cn('h-11 text-right text-base font-mono tabular-nums', (!it.final_yield_oz.trim() || yieldBad) && 'border-warning')} value={it.final_yield_oz} aria-invalid={yieldBad || undefined} onChange={(e) => onPatch({ final_yield_oz: e.target.value })} />
        </Field>
        <Field label={<>{t('qa.code')}<span className="text-destructive"> *</span></>}>
          <Input placeholder={t('qa.enterCode')} className={cn('h-11 text-base', !it.code.trim() && 'border-warning')} value={it.code} onChange={(e) => onPatch({ code: e.target.value })} />
        </Field>
        <Field label={t('qa.presentation')}>
          <Input placeholder="—" className="h-11 text-base" value={it.presentation} onChange={(e) => onPatch({ presentation: e.target.value })} />
        </Field>
        {numField(t('qa.temperature'), 'temperature', { placeholder: '36' })}
        {numField(t('qa.priceUnit'), 'price_unit', { placeholder: '0.00' })}
      </div>

      <Button type="button" variant="ghost" size="sm" className="self-start" aria-expanded={moreOpen} onClick={() => setMoreOpen((v) => !v)}>
        {moreOpen ? <ChevronDown /> : <ChevronRight />} {t('qa.moreFields')}
      </Button>
      {moreOpen && (
        <div className="grid grid-cols-2 gap-3">
          {numField(t('qa.qtyOrder'), 'qty_order')}
          {numField(t('qa.boxWeight'), 'box_weight', { placeholder: '0.0' })}
          {numField(t('qa.grossWeight'), 'gross_weight', { placeholder: '0.0' })}
          {numField(t('qa.netWeight'), 'net_weight', { placeholder: '0.0' })}
          {numField(t('qa.overrideQty'), 'box_qty_credit_override', { placeholder: '—' })}
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-muted-foreground">{t('qa.qualityFlags')}</span>
        <div className="flex flex-wrap gap-1.5">
          {FLAG_KEYS.map((flag) => {
            const on = it.flags[flag]
            return (
              <button key={flag} type="button" aria-pressed={on} onClick={() => toggleFlag(flag)}
                className={cn('rounded-md border px-3 py-1.5 text-sm transition-colors', on ? 'border-destructive/30 bg-destructive/10 font-medium text-destructive' : 'border-border text-muted-foreground hover:bg-muted')}>
                {t(`credits.flags.${FLAG_LABEL_KEY[flag]}`)}
              </button>
            )
          })}
        </div>
      </div>

      <Field label={<>{t('qa.observations')} <span className="font-normal text-muted-foreground/70">· {t('qa.optionalTag')}</span></>}>
        <textarea rows={2} placeholder={t('qa.observationsPlaceholder')} value={it.observations} onChange={(e) => onPatch({ observations: e.target.value })} className={TEXTAREA} />
      </Field>

      <div className={cn('rounded-lg px-3 py-2 text-sm', preview.qtyCredit == null ? 'bg-muted text-muted-foreground' : 'bg-primary/5')}>
        {preview.qtyCredit == null ? t('qa.creditIncomplete') : (
          <div className="grid grid-cols-3 gap-2">
            <div><p className="text-xs text-muted-foreground">{t('qa.creditQty')}</p><p className="font-semibold tabular-nums">{formatQty(preview.qtyCredit, 1)} {t('qa.lbsUnit')}</p></div>
            <div><p className="text-xs text-muted-foreground">{t('qa.usableQty')}</p><p className="font-semibold tabular-nums text-success">{formatQty(preview.usable, 1)} {t('qa.lbsUnit')}{base != null && preview.usable != null && base > 0 && <span className="ml-1 text-xs font-normal text-muted-foreground">{Math.round((preview.usable / base) * 100)}%</span>}</p></div>
            <div><p className="text-xs text-muted-foreground">{t('qa.creditPreview')}</p><p className="font-semibold tabular-nums">{formatMoney(preview.total)}</p></div>
          </div>
        )}
      </div>
    </article>
  )
}

// Credit lines: one card per product; the rep types received units and the yield, credit and
// usable product follow live (previewThirdPartyLine, the dashboard's formula).
export function LineItemsStep({ draft, onItems }: Props) {
  const { t } = useTranslation()
  const totals = itemsTotals(draft.items)
  const patchItem = (key: string, patch: Partial<QaLineDraft>) => onItems(draft.items.map((it) => (it.key === key ? { ...it, ...patch } : it)))

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('qa.productsTitle')}</CardTitle>
        <CardDescription>{t('qa.productsHint')}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {draft.items.length === 0 && <p className="text-sm text-muted-foreground">{t('qa.noItems')}</p>}
        {draft.items.map((it, i) => (
          <ItemCard key={it.key} it={it} index={i} draft={draft} onPatch={(patch) => patchItem(it.key, patch)} onRemove={() => onItems(draft.items.filter((x) => x.key !== it.key))} />
        ))}
        <Button type="button" variant="outline" className="h-11" onClick={() => onItems([...draft.items, newQaLine()])}><Plus /> {t('qa.addProduct')}</Button>
        {draft.items.length > 0 && (
          <div className="grid grid-cols-3 gap-2 rounded-xl border border-border bg-muted/40 p-3 text-sm" aria-live="polite">
            <div><p className="text-xs text-muted-foreground">{t('qa.totalLbs')}</p><p className="font-semibold tabular-nums">{formatQty(totals.lbs, 1)}</p></div>
            <div><p className="text-xs text-muted-foreground">{t('qa.totalUsable')}</p><p className="font-semibold tabular-nums text-success">{formatQty(totals.usable, 1)}</p></div>
            <div><p className="text-xs text-muted-foreground">{t('qa.totalCredit')}</p><p className="font-semibold tabular-nums">{formatMoney(totals.cost)}</p></div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
