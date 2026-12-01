import { INVALID, parseDecimal } from '@/shared/lib/formValidation'
import {
  FLAG_KEYS, emptyLineDraft, lineDraftFrom, lineDraftToInput, type FinishedOrLoose, type FlagKey, type LineDraft, type SupplierType,
  type Whs,
} from '@/entities/credit'
import type { PreAlert } from '@/entities/prealert'
import type { CreditIn, PoDetails, PoProduct, PreAlertIn, PreAlertItemIn } from './types'

// Draft models of the two QA wizards. Values stay strings while the inspector types (same rule as
// the dashboard's CreditDraft); the credit lines reuse the dashboard's LineDraft so one validation
// and one payload builder serve both screens.

/** Shipment-level fields shared by the credit and the pre-alert wizards (PO lookup + header). */
export interface ShipmentDraft {
  supplier_type: SupplierType | null
  company_name: string
  report_date: string
  po_number: string
  po_found: boolean | null
  po_code: string
  po_not_received: boolean
  awb_options: string[]
  po_products: PoProduct[]
  whs: Whs
  po_whs: Whs | null
  qa_inspector: string
  arrival_time: string
  awb: string
  flight: string
}

/** A credit line in the QA wizard: the dashboard's line draft plus which PO product it came from. */
export interface QaLineDraft extends LineDraft {
  po_product_idx: number | null
}

export interface QaCreditDraft extends ShipmentDraft {
  items: QaLineDraft[]
  recommendations: string
  prealert_id: number | null
  prealert_photo_count: number
}

export interface PreAlertItemDraft {
  key: string
  po_product_idx: number | null
  product_name: string
  code: string
  presentation: string
  finished_or_loose: FinishedOrLoose
  qty_order: string
  qty_received: string
  qty_unit: string
  problem_pct: string
  description: string
  temperature: string
  flags: Record<FlagKey, boolean>
  observations: string
}

export interface PreAlertDraft extends ShipmentDraft {
  items: PreAlertItemDraft[]
  notes: string
}

/** "" → null, "12,5" → 12.5, junk → null (INVALID text counts as empty, like the dashboard). */
export function num(s: string): number | null {
  const p = parseDecimal(s)
  return p === INVALID ? null : p
}

const str = (s: string): string | null => (s.trim() ? s.trim() : null)

export function todayISO(): string {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export const EMPTY_FLAGS = Object.fromEntries(FLAG_KEYS.map((k) => [k, false])) as Record<FlagKey, boolean>

export function newQaLine(): QaLineDraft {
  return { ...emptyLineDraft(), finished_or_loose: 'FINISHED', po_product_idx: null }
}

export function emptyShipment(whs: Whs, inspector: string): ShipmentDraft {
  return {
    supplier_type: null, company_name: '', report_date: todayISO(), po_number: '', po_found: null, po_code: '',
    po_not_received: false, awb_options: [], po_products: [], whs, po_whs: null, qa_inspector: inspector,
    arrival_time: '', awb: '', flight: '',
  }
}

export function emptyCreditDraft(whs: Whs, inspector = ''): QaCreditDraft {
  return { ...emptyShipment(whs, inspector), items: [], recommendations: '', prealert_id: null, prealert_photo_count: 0 }
}

/** Patch for a PO-lookup result (both wizards). The login's warehouse is never overwritten; the
 *  PO's location is kept apart for an informational warning. */
export function applyPoResult(d: ShipmentDraft, res: PoDetails): Partial<ShipmentDraft> {
  const next: Partial<ShipmentDraft> = { po_code: res.po_code || d.po_code }
  if (res.found) {
    next.po_found = true
    next.po_not_received = false
    next.supplier_type = res.supplier_type ?? 'third_party'
    next.company_name = next.supplier_type === 'agro' ? 'AGROAROMAS' : (res.supplier ?? '')
    next.po_products = res.products ?? []
    next.awb_options = res.awb_options ?? []
    next.awb = res.awb_options && res.awb_options.length === 1 ? res.awb_options[0] : ''
    next.flight = res.flight ?? ''
    if (res.date_arrival) next.report_date = res.date_arrival
    next.po_whs = res.whs ?? null
  } else {
    next.po_found = false
    next.po_not_received = Boolean(res.not_received)
    next.supplier_type = null
    next.company_name = ''
    next.po_products = []
    next.awb_options = []
    next.awb = ''
    next.flight = ''
    next.po_whs = null
  }
  return next
}

export function resetPoFields(): Partial<ShipmentDraft> {
  return {
    po_found: null, po_code: '', po_not_received: false, po_products: [], awb_options: [], awb: '', flight: '',
    po_whs: null, supplier_type: null, company_name: '',
  }
}

export function normName(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '')
}

export function findPoProductIdx(name: string, poProducts: PoProduct[]): number | null {
  const target = normName(name)
  if (!target) return null
  const idx = poProducts.findIndex((p) => normName(p.description) === target)
  return idx >= 0 ? idx : null
}

/** A PO product picked on a credit line: received qty as the credit base, ordered qty for the
 *  record, unit price paid, box type. The code stays blank (the rep's own SKU). */
export function applyPoProduct(idx: number, product: PoProduct): Partial<QaLineDraft> {
  const patch: Partial<QaLineDraft> = {
    po_product_idx: idx,
    product_name: product.description,
    qty_received: product.qty != null ? String(product.qty) : '',
    qty_order: product.qty_ordered != null ? String(product.qty_ordered) : '',
  }
  if (product.unit_price != null) patch.price_unit = String(product.unit_price)
  if (product.box_type) patch.presentation = product.box_type
  return patch
}

export function creditDraftToPayload(d: QaCreditDraft): CreditIn {
  // Agroaromas credits are filed outside the QA module for now: everything is third-party.
  return {
    supplier_type: 'third_party',
    company_name: d.company_name.trim(),
    report_date: d.report_date,
    po_number: str(d.po_number),
    qa_inspector: str(d.qa_inspector),
    arrival_time: str(d.arrival_time),
    awb: str(d.awb),
    flight: str(d.flight),
    whs: d.whs,
    recommendations: str(d.recommendations),
    line_items: d.items.filter((it) => it.product_name.trim()).map((it) => lineDraftToInput(it)),
    prealert_id: d.prealert_id,
  }
}

/** Digits of a PO as the rep types them ("I0123951" → "123951"). */
export function poDigits(po: string | null | undefined): string {
  const digits = (po ?? '').replace(/\D/g, '').replace(/^0+/, '')
  return digits.startsWith('10') && digits.length >= 8 ? digits.slice(2) : digits
}

/** Start a credit from an existing pre-alert: everything the rep registered is carried over; the
 *  rep only adds the yield per product. Photos stay on the server and are referenced on submit. */
export function prealertToCreditDraft(pa: PreAlert, whs: Whs, inspector: string): QaCreditDraft {
  const d = emptyCreditDraft(whs, inspector || pa.qa_inspector || '')
  d.supplier_type = 'third_party'
  d.company_name = pa.company_name
  d.po_number = poDigits(pa.po_number)
  d.po_code = pa.po_display ?? ''
  d.awb = pa.awb ?? ''
  d.flight = pa.flight ?? ''
  d.arrival_time = pa.arrival_time ?? ''
  d.prealert_id = pa.id
  d.prealert_photo_count = pa.photos.length
  d.items = pa.items.map((it) => ({
    ...lineDraftFrom({
      product_name: it.product_name,
      code: it.code,
      presentation: it.presentation,
      finished_or_loose: it.finished_or_loose ?? 'FINISHED',
      qty_order: it.qty_order,
      qty_received: it.qty_received,
      temperature: it.temperature,
      flag_rotten: it.flag_rotten,
      flag_mech_dam: it.flag_mech_dam,
      flag_leaf_spots: it.flag_leaf_spots,
      flag_cold_damage: it.flag_cold_damage,
      flag_dehydrated: it.flag_dehydrated,
      flag_long_stems: it.flag_long_stems,
      observations: [it.description, it.observations].filter((s) => s && s.trim()).join(' — ') || null,
    }),
    po_product_idx: null,
  }))
  return d
}

/** After a PO lookup on a pre-alert-based draft, link each line to its PO product (price, box type). */
export function linkItemsToPo(items: QaLineDraft[], poProducts: PoProduct[]): QaLineDraft[] {
  return items.map((it) => {
    const idx = findPoProductIdx(it.product_name, poProducts)
    if (idx == null) return it
    const p = poProducts[idx]
    return {
      ...it,
      po_product_idx: idx,
      price_unit: it.price_unit || (p.unit_price != null ? String(p.unit_price) : ''),
      presentation: it.presentation || (p.box_type ?? ''),
      qty_received: it.qty_received || (p.qty != null ? String(p.qty) : ''),
      qty_order: it.qty_order || (p.qty_ordered != null ? String(p.qty_ordered) : ''),
    }
  })
}

// ── pre-alert ─────────────────────────────────────────────────────────────────
let seq = 0
export function newPreAlertItem(): PreAlertItemDraft {
  seq += 1
  return {
    key: `pa-${Date.now()}-${seq}`, po_product_idx: null, product_name: '', code: '', presentation: '',
    finished_or_loose: 'FINISHED', qty_order: '', qty_received: '', qty_unit: 'LB', problem_pct: '', description: '',
    temperature: '', flags: { ...EMPTY_FLAGS }, observations: '',
  }
}

export function emptyPreAlertDraft(whs: Whs, inspector = ''): PreAlertDraft {
  return { ...emptyShipment(whs, inspector), items: [], notes: '' }
}

/** Guess the unit label from the PO box type ("Master/LB" → "LB"); default LB. */
export function unitFromBoxType(boxType: string | null | undefined): string {
  const s = (boxType ?? '').toUpperCase()
  if (/\bLB\b|\/LB|LBS/.test(s)) return 'LB'
  if (/\bKILO\b|\bKG\b/.test(s)) return 'KG'
  if (/\bBUNCH/.test(s)) return 'bunches'
  if (/\bCLAM|\bOZ\b/.test(s)) return 'units'
  return 'LB'
}

export function applyPoProductToPreAlert(idx: number, p: PoProduct): Partial<PreAlertItemDraft> {
  return {
    po_product_idx: idx,
    product_name: p.description,
    qty_received: p.qty != null ? String(p.qty) : '',
    qty_order: p.qty_ordered != null ? String(p.qty_ordered) : '',
    presentation: p.box_type ?? '',
    qty_unit: unitFromBoxType(p.box_type),
  }
}

export function preAlertItemToPayload(it: PreAlertItemDraft): PreAlertItemIn {
  return {
    product_name: it.product_name.trim(),
    code: str(it.code),
    presentation: str(it.presentation),
    finished_or_loose: it.finished_or_loose,
    qty_order: num(it.qty_order),
    qty_received: num(it.qty_received),
    qty_unit: str(it.qty_unit),
    problem_pct: num(it.problem_pct),
    description: str(it.description),
    temperature: num(it.temperature),
    ...it.flags,
    observations: str(it.observations),
  }
}

export function preAlertToPayload(d: PreAlertDraft): PreAlertIn {
  return {
    supplier_type: 'third_party',
    company_name: d.company_name.trim(),
    report_date: d.report_date,
    po_number: str(d.po_number),
    qa_inspector: str(d.qa_inspector),
    arrival_time: str(d.arrival_time),
    awb: str(d.awb),
    flight: str(d.flight),
    whs: d.whs,
    notes: str(d.notes),
    items: d.items.filter((it) => it.product_name.trim()).map(preAlertItemToPayload),
  }
}
