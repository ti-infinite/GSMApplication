import { creditsFetch, creditsQuery, parseCredits } from '@/shared/lib/ihCredits'
import type { PhotoSlot } from '@/entities/credit'
import { prealertsApi, type PreAlertList, type PreAlertSendResult } from '@/entities/prealert'
import type { CreditCreated, CreditIn, PoDetails, PreAlertCreated, PreAlertIn, PreAlertMatch, QaMe } from '../model/types'

// ih-credits endpoints the quality module uses (same cookie session as the dashboard):
//   GET  /me                         -> QaMe (role + warehouse from db_ms.Users)
//   GET  /po/{number}                -> PoDetails
//   POST /credits                    <- CreditIn        POST /credits/{id}/photos (multipart)
//   POST /prealerts                  <- PreAlertIn      POST /prealerts/{id}/photos (multipart)
//   POST /prealerts/{id}/finalize    -> PreAlertSendResult (sends the warehouse e-mail)
//   GET  /prealerts?status=open      -> PreAlertList    GET /prealerts/match?po= -> PreAlertMatch

function photosForm(slot: PhotoSlot, files: File[]): FormData {
  const fd = new FormData()
  fd.append('slot', slot)
  for (const f of files) fd.append('files', f, f.name)
  return fd
}

export const qaApi = {
  async me(): Promise<QaMe> {
    return parseCredits(await creditsFetch('/me'), 'Failed to load the session')
  },
  async poLookup(po: string): Promise<PoDetails> {
    return parseCredits(await creditsFetch(`/po/${encodeURIComponent(po.trim())}`), 'PO lookup failed')
  },
  async createCredit(body: CreditIn): Promise<CreditCreated> {
    return parseCredits(await creditsFetch('/credits', { method: 'POST', body: JSON.stringify(body) }), 'Failed to file the credit')
  },
  async uploadPhotos(creditId: number, slot: PhotoSlot, files: File[]): Promise<void> {
    await parseCredits(await creditsFetch(`/credits/${creditId}/photos`, { method: 'POST', body: photosForm(slot, files) }), 'Photo upload failed')
  },
  async createPrealert(body: PreAlertIn): Promise<PreAlertCreated> {
    return parseCredits(await creditsFetch('/prealerts', { method: 'POST', body: JSON.stringify(body) }), 'Failed to file the pre-alert')
  },
  async uploadPrealertPhotos(prealertId: number, slot: PhotoSlot, files: File[]): Promise<void> {
    await parseCredits(await creditsFetch(`/prealerts/${prealertId}/photos`, { method: 'POST', body: photosForm(slot, files) }), 'Photo upload failed')
  },
  async finalizePrealert(prealertId: number): Promise<PreAlertSendResult> {
    return parseCredits(await creditsFetch(`/prealerts/${prealertId}/finalize`, { method: 'POST' }), 'Sending the pre-alert failed')
  },
  async openPrealerts(): Promise<PreAlertList> {
    return parseCredits(await creditsFetch(`/prealerts${creditsQuery({ status: 'open' })}`), 'Failed to load pre-alerts')
  },
  getPrealert: prealertsApi.get,
  async matchPrealert(po: string): Promise<PreAlertMatch> {
    return parseCredits(await creditsFetch(`/prealerts/match?po=${encodeURIComponent(po.trim())}`), 'Pre-alert lookup failed')
  },
}
