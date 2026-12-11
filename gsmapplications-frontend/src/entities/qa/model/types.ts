import type { LineItemIn, SupplierType, Whs } from '@/entities/credit'
import type { PreAlertSummary } from '@/entities/prealert'

// Types the quality (QA) module needs on top of the credit / pre-alert entities: the PO lookup,
// the create payloads and what the API answers when a record is created.

/** One product variety on a PO (NHUBEX IHPurchases, received/scanned rows). */
export interface PoProduct {
  description: string
  code: string
  qty: number | null
  qty_ordered?: number | null
  unit_price: number | null
  awb: string | null
  box_type: string | null
}

/** GET /po/{number} */
export interface PoDetails {
  found: boolean
  po_code: string
  disabled?: boolean
  not_received?: boolean
  supplier?: string
  supplier_type?: SupplierType
  whs?: Whs | null
  flight?: string | null
  awb_options?: string[]
  date_arrival?: string | null
  products?: PoProduct[]
}

/** POST /credits */
export interface CreditIn {
  supplier_type: SupplierType
  company_name: string
  report_date: string
  po_number?: string | null
  qa_inspector?: string | null
  arrival_time?: string | null
  awb?: string | null
  flight?: string | null
  whs: Whs
  recommendations?: string | null
  line_items: LineItemIn[]
  prealert_id?: number | null
}

export interface CreditCreated {
  id: number
  public_id?: string | null
}

export interface PreAlertItemIn {
  product_name: string
  code?: string | null
  presentation?: string | null
  finished_or_loose?: 'FINISHED' | 'LOOSE' | null
  qty_order?: number | null
  qty_received?: number | null
  qty_unit?: string | null
  problem_pct?: number | null
  description?: string | null
  temperature?: number | null
  flag_rotten: boolean
  flag_mech_dam: boolean
  flag_leaf_spots: boolean
  flag_cold_damage: boolean
  flag_dehydrated: boolean
  flag_long_stems: boolean
  observations?: string | null
}

/** POST /prealerts */
export interface PreAlertIn {
  supplier_type: SupplierType
  company_name: string
  report_date: string
  po_number?: string | null
  qa_inspector?: string | null
  arrival_time?: string | null
  awb?: string | null
  flight?: string | null
  whs?: Whs | null
  notes?: string | null
  items: PreAlertItemIn[]
}

export interface PreAlertCreated {
  id: number
  public_id?: string | null
}

export interface PreAlertMatch {
  found: boolean
  prealert?: PreAlertSummary
}

/** GET /me — the session as the credits API sees it (role and warehouse come from db_ms.Users). */
export interface QaMe {
  email: string
  name: string
  whs: Whs | null
  groups: string[]
  warehouse_name: string | null
  /** The user's own warehouse (db_ms.Users.Location). Admins start here but may file for another. */
  default_whs?: Whs | null
}
