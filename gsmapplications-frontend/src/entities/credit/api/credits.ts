import { creditsFetch, RelayError } from '@/shared/lib/ihAgent'
import type {
  AuditEvent, Credit, CreditFilters, CreditList, CreditPhoto, CreditUpdate, DocFormat, DocVariant, EmailLanguage, EmailLog, EmailSettings,
  PoCost, SendCreditBody, SendResult,
} from '../model/types'

/** Parses a JSON response; throws `RelayError(status, detail)` on failure (FastAPI `{detail}`). */
export async function parseCredits<T>(res: Response, fallback: string): Promise<T> {
  if (res.status === 204) return undefined as T
  const json = await res.json().catch(() => null)
  if (!res.ok) {
    const detail = json?.detail
    throw new RelayError(res.status, typeof detail === 'string' ? detail : fallback)
  }
  return json as T
}

/** Same-origin URL for <img> and <a download> (the cookie authenticates). */
export function creditsUrl(path: string): string {
  return `/ih-api/ih-credits${path}`
}

export function creditsQuery(params: Record<string, string | number | undefined | null>): string {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') q.set(k, String(v))
  }
  const s = q.toString()
  return s ? `?${s}` : ''
}

// ih-credits endpoints:
//   GET    /credits?status&whs&supplier_type&limit  -> CreditList
//   GET    /credits/{id}                             -> Credit
//   PATCH  /credits/{id}                             <- CreditUpdate (lines replaced wholesale) -> Credit
//   POST   /credits/{id}/approve | /deny {reason}    -> Credit
//   GET    /credits/{id}/po-cost?refresh             -> PoCost      PUT /credits/{id}/po-cost -> Credit
//   POST   /credits/{id}/send                        <- SendCreditBody -> SendResult
//   GET    /credits/{id}/events | /emails            -> AuditEvent[] | EmailLog[]
//   GET    /credits/{id}/documents/{variant}/{fmt}   (download)      GET /photos/{id}/{file}
const LIST_LIMIT = 500

export const creditsApi = {
  async list(filters: CreditFilters = {}): Promise<CreditList> {
    // Agroaromas credits are out of scope for this module: only third-party ones are listed.
    const qs = creditsQuery({ status: filters.status, whs: filters.whs, supplier_type: 'third_party', limit: LIST_LIMIT })
    return parseCredits(await creditsFetch(`/credits${qs}`), 'Failed to load credits')
  },
  async get(id: number): Promise<Credit> {
    return parseCredits(await creditsFetch(`/credits/${id}`), 'Failed to load the credit')
  },
  async update(id: number, body: CreditUpdate): Promise<Credit> {
    return parseCredits(await creditsFetch(`/credits/${id}`, { method: 'PATCH', body: JSON.stringify(body) }), 'Failed to save the credit')
  },
  async approve(id: number): Promise<Credit> {
    return parseCredits(await creditsFetch(`/credits/${id}/approve`, { method: 'POST' }), 'Failed to approve')
  },
  async deny(id: number, reason: string | null): Promise<Credit> {
    return parseCredits(await creditsFetch(`/credits/${id}/deny`, { method: 'POST', body: JSON.stringify({ reason }) }), 'Failed to deny')
  },
  async poCost(id: number, refresh: boolean): Promise<PoCost> {
    return parseCredits(await creditsFetch(`/credits/${id}/po-cost${refresh ? '?refresh=true' : ''}`), 'PO cost lookup failed')
  },
  async setPoCost(id: number, body: { po_total_paid: number | null; po_notes: string | null }): Promise<Credit> {
    return parseCredits(await creditsFetch(`/credits/${id}/po-cost`, { method: 'PUT', body: JSON.stringify(body) }), 'Failed to save PO cost')
  },
  async send(id: number, body: SendCreditBody): Promise<SendResult> {
    return parseCredits(await creditsFetch(`/credits/${id}/send`, { method: 'POST', body: JSON.stringify(body) }), 'Send failed')
  },
  async events(id: number): Promise<AuditEvent[]> {
    return parseCredits(await creditsFetch(`/credits/${id}/events`), 'Failed to load history')
  },
  async emails(id: number): Promise<EmailLog[]> {
    return parseCredits(await creditsFetch(`/credits/${id}/emails`), 'Failed to load e-mails')
  },
  /** `null` on older backends without the endpoint. */
  async emailSettings(): Promise<EmailSettings | null> {
    const res = await creditsFetch('/settings/email')
    if (res.status === 404) return null
    return parseCredits(res, 'Failed to load e-mail settings')
  },
}

export function creditDocumentUrl(id: number, variant: DocVariant, fmt: DocFormat): string {
  return creditsUrl(`/credits/${id}/documents/${variant}/${fmt}`)
}

/** Rendered supplier e-mail (what "Send credit note" will send), optionally with the typed message. */
export function creditEmailPreviewUrl(id: number, language: EmailLanguage, message?: string): string {
  const q = new URLSearchParams({ lang: language })
  if (message?.trim()) q.set('message', message.trim())
  return creditsUrl(`/credits/${id}/email-preview?${q.toString()}`)
}

/** Image source for a photo: the `url` the API returns (presigned S3, or its own route for rows
 *  not yet migrated), falling back to the legacy route for payloads from older backends. */
export function photoSrc(photo: Pick<CreditPhoto, 'filename' | 'url'>, legacyPath: string): string {
  if (photo.url) return /^https?:\/\//.test(photo.url) ? photo.url : creditsUrl(photo.url)
  return creditsUrl(legacyPath)
}

export function creditPhotoUrl(creditId: number, photo: Pick<CreditPhoto, 'filename' | 'url'>): string {
  return photoSrc(photo, `/photos/${creditId}/${encodeURIComponent(photo.filename)}`)
}
