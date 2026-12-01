import { useTranslation } from 'react-i18next'
import { Plus, Trash2 } from 'lucide-react'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card'
import { Field } from '@/shared/ui/field'
import { Input } from '@/shared/ui/input'
import { FLAG_KEYS, FLAG_LABEL_KEY, type FlagKey } from '@/entities/credit'
import { applyPoProductToPreAlert, newPreAlertItem, num, type PreAlertDraft, type PreAlertItemDraft } from '@/entities/qa'
import { PoProductSelect } from './LineItemsStep'

const TEXTAREA = 'w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm'

interface Props {
  draft: PreAlertDraft
  onItems: (items: PreAlertItemDraft[]) => void
}

function ItemCard({ it, index, draft, onPatch, onRemove }: { it: PreAlertItemDraft; index: number; draft: PreAlertDraft; onPatch: (patch: Partial<PreAlertItemDraft>) => void; onRemove: () => void }) {
  const { t } = useTranslation()
  const poFound = draft.po_found === true && draft.po_products.length > 0
  const pct = num(it.problem_pct)
  const pctBad = pct != null && (pct < 0 || pct > 100)
  const pctLow = pct != null && !pctBad && pct < 50
  const chosen = it.po_product_idx != null ? draft.po_products[it.po_product_idx] : null
  const toggleFlag = (f: FlagKey) => onPatch({ flags: { ...it.flags, [f]: !it.flags[f] } })

  const textField = (label: string, field: keyof PreAlertItemDraft & string, opts: { placeholder?: string; required?: boolean; decimal?: boolean } = {}) => (
    <Field label={<>{label}{opts.required && <span className="text-destructive"> *</span>}</>}>
      <Input
        inputMode={opts.decimal ? 'decimal' : undefined}
        placeholder={opts.placeholder ?? ''}
        className={cn('h-11 text-base', opts.decimal && 'text-right font-mono tabular-nums', opts.required && !(it[field] as string).trim() && 'border-warning')}
        value={it[field] as string}
        onChange={(e) => onPatch({ [field]: e.target.value } as Partial<PreAlertItemDraft>)}
      />
    </Field>
  )

  return (
    <article className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-foreground">{t('qa.itemLabel')} {index + 1}</span>
        <Button type="button" variant="ghost" size="icon-sm" onClick={onRemove} aria-label={t('qa.remove')} title={t('qa.remove')}><Trash2 className="text-destructive" /></Button>
      </div>

      {poFound ? (
        <PoProductSelect poProducts={draft.po_products} idx={it.po_product_idx} chip={chosen ? (chosen.box_type ?? t('qa.fromPo')) : null} onPick={(idx) => {
          if (idx == null) onPatch({ po_product_idx: null, product_name: '' })
          else onPatch(applyPoProductToPreAlert(idx, draft.po_products[idx]))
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
        {textField(t('qa.qtyReceived'), 'qty_received', { placeholder: '0', required: true, decimal: true })}
        {textField(t('qa.qtyUnit'), 'qty_unit', { placeholder: 'LB' })}
        <Field label={<>{t('qa.problemPct')}<span className="text-destructive"> *</span> <span className="font-normal text-muted-foreground/70">{t('qa.problemPctHint')}</span></>} error={pctLow ? t('qa.problemLow') : null}>
          <Input inputMode="decimal" placeholder="70" className={cn('h-11 text-right text-base font-mono tabular-nums', (!it.problem_pct.trim() || pctBad) && 'border-warning')} value={it.problem_pct} aria-invalid={pctBad || undefined} onChange={(e) => onPatch({ problem_pct: e.target.value })} />
        </Field>
        {textField(t('qa.temperature'), 'temperature', { placeholder: '36', decimal: true })}
      </div>

      <Field label={<>{t('qa.description')}<span className="text-destructive"> *</span></>}>
        <textarea rows={2} placeholder={t('qa.descriptionPlaceholder')} value={it.description} onChange={(e) => onPatch({ description: e.target.value })} className={cn(TEXTAREA, !it.description.trim() && 'border-warning')} />
      </Field>

      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-muted-foreground">{t('qa.qualityFlags')} <span className="font-normal text-muted-foreground/70">· {t('qa.optionalTag')}</span></span>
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
    </article>
  )
}

// Affected products of a pre-alert: how much arrived, how much of it is bad, what the rep sees.
export function PreAlertItemsStep({ draft, onItems }: Props) {
  const { t } = useTranslation()
  const patchItem = (key: string, patch: Partial<PreAlertItemDraft>) => onItems(draft.items.map((it) => (it.key === key ? { ...it, ...patch } : it)))
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('qa.paProductsTitle')}</CardTitle>
        <CardDescription>{t('qa.paProductsHint')}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {draft.items.length === 0 && <p className="text-sm text-muted-foreground">{t('qa.noItems')}</p>}
        {draft.items.map((it, i) => (
          <ItemCard key={it.key} it={it} index={i} draft={draft} onPatch={(patch) => patchItem(it.key, patch)} onRemove={() => onItems(draft.items.filter((x) => x.key !== it.key))} />
        ))}
        <Button type="button" variant="outline" className="h-11" onClick={() => onItems([...draft.items, newPreAlertItem()])}><Plus /> {t('qa.addProduct')}</Button>
      </CardContent>
    </Card>
  )
}
