import { useCallback, useEffect, useRef, useState } from 'react'
import { scrollToTop } from '@/shared/lib/scroll'
import { useTranslation } from 'react-i18next'
import { Skeleton } from '@/shared/ui/skeleton'
import type { CreditPhoto, PhotoSlot, Whs } from '@/entities/credit'
import { prealertPhotoUrl, type PreAlert, type PreAlertSummary } from '@/entities/prealert'
import {
  applyPoResult, creditDraftToPayload, emptyCreditDraft, linkItemsToPo, newQaLine, prealertToCreditDraft, qaApi,
  resetPoFields, type PoDetails, type QaCreditDraft, type QaLineDraft, type ShipmentDraft,
} from '@/entities/qa'
import { PHOTO_SLOTS, emptyPhotoMap, idleSubmitState, type PhotoMap, type SubmitState } from '../model/submitState'
import { PoStep } from './PoStep'
import { HeaderStep } from './HeaderStep'
import { LineItemsStep } from './LineItemsStep'
import { PhotosStep } from './PhotosStep'
import { ReviewStep } from './ReviewStep'
import { CreditStartStep } from './CreditStartStep'
import { WizardShell, WizardSuccess } from './WizardShell'

const DRAFT_KEY = 'gsm_qa_credit_draft_v1'
const STEP_KEYS = ['stepStart', 'stepPO', 'stepHeader', 'stepProducts', 'stepPhotos', 'stepReview'] as const
const LAST = STEP_KEYS.length - 1

interface Props {
  whs: Whs
  whsName: string
  inspector: string
  /** open this pre-alert straight away (coming from the pre-alert success screen) */
  startPrealertId?: number | null
  onHome: () => void
}

type Saved = { draft: QaCreditDraft; step: number; existing?: CreditPhoto[]; existingPrealertId?: number | null }

// Six steps: start (pick a pre-alert or not) → PO → details → products → photos → review.
// The draft survives a refresh (localStorage); submit creates the credit, then uploads photos per
// slot with retry; a credit started from a pre-alert references that pre-alert's photos.
export function CreditWizard({ whs, whsName, inspector, startPrealertId, onHome }: Props) {
  const { t } = useTranslation()
  const [step, setStep] = useState(0)
  const [draft, setDraft] = useState<QaCreditDraft>(() => emptyCreditDraft(whs, inspector))
  const [photos, setPhotos] = useState<PhotoMap>(emptyPhotoMap)
  const [existing, setExisting] = useState<CreditPhoto[]>([])
  const [submitState, setSubmitState] = useState<SubmitState>(idleSubmitState)
  const [prealertHint, setPrealertHint] = useState<PreAlertSummary | null>(null)
  const [loadingPa, setLoadingPa] = useState(false)
  const hydrated = useRef(false)

  const patch = useCallback((p: Partial<QaCreditDraft> | Partial<ShipmentDraft>) => setDraft((d) => ({ ...d, ...p })), [])

  useEffect(() => {
    if (startPrealertId != null) { hydrated.current = true; return }
    try {
      const raw = window.localStorage.getItem(DRAFT_KEY)
      if (raw) {
        const saved = JSON.parse(raw) as Saved
        if (saved?.draft) {
          setDraft({ ...emptyCreditDraft(whs, inspector), ...saved.draft, whs, qa_inspector: inspector })
          setExisting(saved.existing ?? [])
          setStep(Math.min(Math.max(saved.step ?? 0, 0), LAST))
        }
      }
    } catch { /* corrupt draft: start clean */ }
    hydrated.current = true
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!hydrated.current) return
    try { window.localStorage.setItem(DRAFT_KEY, JSON.stringify({ draft, step, existing } satisfies Saved)) } catch { /* non-fatal */ }
  }, [draft, step, existing])

  const startFromPrealert = useCallback(async (pa: PreAlert) => {
    setLoadingPa(true)
    let d = prealertToCreditDraft(pa, whs, inspector)
    setExisting(pa.photos)
    if (d.po_number) {
      try {
        const res = await qaApi.poLookup(d.po_number)
        d = { ...d, ...applyPoResult(d, res), supplier_type: 'third_party', company_name: pa.company_name }
        if (res.found) d.items = linkItemsToPo(d.items, d.po_products)
        d.awb = d.awb || pa.awb || ''
        d.flight = d.flight || pa.flight || ''
      } catch {
        d.po_found = false
      }
    } else {
      d.po_found = false
    }
    setDraft(d)
    setPhotos(emptyPhotoMap())
    setSubmitState(idleSubmitState())
    setPrealertHint(null)
    setLoadingPa(false)
    setStep(2)
    scrollToTop()
  }, [whs, inspector])

  useEffect(() => {
    if (startPrealertId == null) return
    let stale = false
    qaApi.getPrealert(startPrealertId).then((pa) => { if (!stale) void startFromPrealert(pa) }).catch(() => { if (!stale) setStep(0) })
    return () => { stale = true }
  }, [startPrealertId, startFromPrealert])

  const startNew = () => {
    setDraft(emptyCreditDraft(whs, inspector)); setExisting([]); setPhotos(emptyPhotoMap()); setSubmitState(idleSubmitState()); setPrealertHint(null)
    setStep(1); scrollToTop()
  }

  const setPoNumber = (v: string) => {
    setPrealertHint(null)
    setDraft((d) => (d.po_found === null && !d.po_code) ? { ...d, po_number: v } : { ...d, po_number: v, ...resetPoFields(), items: d.prealert_id != null ? d.items : [] })
  }

  const resolvePo = (res: PoDetails) => {
    setDraft((d) => {
      const next: QaCreditDraft = { ...d, ...applyPoResult(d, res) }
      if (res.found) next.items = d.prealert_id != null ? linkItemsToPo(d.items, next.po_products) : [newQaLine()]
      else { next.supplier_type = 'third_party'; next.items = d.prealert_id != null ? d.items : [] }
      return next
    })
    if (draft.prealert_id == null) {
      qaApi.matchPrealert(draft.po_number.trim()).then((m) => setPrealertHint(m.found && m.prealert ? m.prealert : null)).catch(() => setPrealertHint(null))
    }
  }

  const resetPo = () => { setPrealertHint(null); setDraft((d) => ({ ...d, ...resetPoFields(), items: d.prealert_id != null ? d.items : [] })) }

  const usePrealert = async (id: number) => {
    try { await startFromPrealert(await qaApi.getPrealert(id)) } catch { /* keep the manual path */ }
  }

  const canNext = (() => {
    if (step === 0) return false
    if (step === 1) {
      if (draft.po_found === null) return false
      if (draft.po_found === true) return draft.supplier_type !== 'agro'
      return draft.company_name.trim().length > 0
    }
    if (step === 2) return Boolean(draft.report_date && draft.whs && draft.awb.trim() && draft.flight.trim() && draft.qa_inspector.trim())
    if (step === 3) {
      return draft.items.length > 0 && draft.items.every((it) => {
        const y = Number(it.final_yield_oz.replace(',', '.'))
        return it.product_name.trim() && it.code.trim() && it.qty_received.trim() && it.final_yield_oz.trim() && Number.isFinite(y) && y >= 0 && y <= 16
      })
    }
    return true
  })()

  const finishSuccess = () => {
    try { window.localStorage.removeItem(DRAFT_KEY) } catch { /* ignore */ }
    setSubmitState((s) => ({ ...s, phase: 'success' }))
  }

  const uploadAll = useCallback(async (creditId: number, prevSlots: SubmitState['slots']) => {
    const slots = { ...prevSlots }
    let anyError = false
    for (const slot of PHOTO_SLOTS) {
      if (photos[slot].length === 0 || slots[slot] === 'done') { slots[slot] = 'done'; continue }
      slots[slot] = 'uploading'
      setSubmitState((s) => ({ ...s, slots: { ...slots } }))
      try { await qaApi.uploadPhotos(creditId, slot as PhotoSlot, photos[slot].map((e) => e.file)); slots[slot] = 'done' }
      catch { slots[slot] = 'error'; anyError = true }
      setSubmitState((s) => ({ ...s, slots: { ...slots } }))
    }
    if (anyError) setSubmitState((s) => ({ ...s, phase: 'photo_error', slots }))
    else finishSuccess()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [photos])

  const handleSubmit = async () => {
    setSubmitState((s) => ({ ...s, phase: 'submitting', error: null }))
    let creditId = submitState.recordId
    let publicId = submitState.publicId
    if (creditId == null) {
      try {
        const created = await qaApi.createCredit(creditDraftToPayload(draft))
        creditId = created.id
        publicId = created.public_id ?? null
      } catch (e) {
        setSubmitState((s) => ({ ...s, phase: 'error', error: e instanceof Error ? e.message : null }))
        return
      }
    }
    const id = creditId
    setSubmitState((s) => ({ ...s, recordId: id, publicId, phase: 'uploading' }))
    await uploadAll(id, submitState.slots)
  }

  const handleRetryUpload = () => {
    if (submitState.recordId == null) return
    setSubmitState((s) => ({ ...s, phase: 'uploading' }))
    void uploadAll(submitState.recordId, submitState.slots)
  }

  const fileAnother = () => {
    for (const slot of PHOTO_SLOTS) photos[slot].forEach((e) => URL.revokeObjectURL(e.url))
    setDraft(emptyCreditDraft(whs, inspector)); setExisting([]); setPhotos(emptyPhotoMap()); setSubmitState(idleSubmitState())
    setStep(0); scrollToTop()
  }

  const busy = submitState.phase === 'submitting' || submitState.phase === 'uploading'
  const goNext = () => { if (step < LAST) { setStep(step + 1); scrollToTop() } else void handleSubmit() }
  const goBack = () => {
    if (step === 0) { onHome(); return }
    if (busy) return
    setStep(step === 2 && draft.prealert_id != null ? 0 : step - 1)
    scrollToTop()
  }

  if (submitState.phase === 'success') {
    return (
      <WizardSuccess
        title={t('qa.successTitle')}
        id={submitState.publicId ?? `${t('qa.creditNo')}${submitState.recordId}`}
        sub={t('qa.successSub')}
        actions={[{ label: t('qa.fileAnother'), onClick: fileAnother, primary: true }, { label: t('qa.backHome'), onClick: onHome }]}
      />
    )
  }

  if (loadingPa) {
    return <div className="flex flex-col gap-3"><Skeleton className="h-8 w-48" /><Skeleton className="h-64 rounded-xl" /></div>
  }

  const primaryLabel = step < LAST ? t('qa.next') : submitState.phase === 'submitting' ? t('qa.submitting') : submitState.phase === 'uploading' ? t('qa.uploadingPhotos') : t('qa.submit')

  return (
    <WizardShell
      title={t('qa.viewTitle')} sub={t('qa.viewSub')}
      steps={STEP_KEYS.map((k) => t(`qa.${k}`))} step={step}
      footer={{
        backLabel: step > 0 ? t('qa.back') : t('qa.home'),
        onBack: goBack,
        primaryLabel,
        onPrimary: goNext,
        primaryDisabled: step === 0 || !canNext || busy || submitState.phase === 'photo_error',
      }}
    >
      {step === 0 && <CreditStartStep onPickPrealert={(pa) => void startFromPrealert(pa)} onNew={startNew} />}
      {step === 1 && (
        <PoStep draft={draft} title={t('qa.poStepTitle')} hint={t('qa.poStepHint')} onPoNumber={setPoNumber} onResolved={resolvePo} onReset={resetPo}
          onCompanyName={(v) => patch({ company_name: v })} prealertHint={prealertHint} onUsePrealert={(id) => void usePrealert(id)} />
      )}
      {step === 2 && <HeaderStep draft={draft} whsName={whsName} onChange={patch} fromPrealert={draft.prealert_id != null} />}
      {step === 3 && <LineItemsStep draft={draft} onItems={(items: QaLineDraft[]) => patch({ items })} />}
      {step === 4 && (
        <PhotosStep photos={photos} existing={existing} existingUrl={(p) => prealertPhotoUrl(draft.prealert_id ?? 0, p)}
          onChange={(slot, entries) => setPhotos((p) => ({ ...p, [slot]: entries }))} />
      )}
      {step === 5 && (
        <ReviewStep draft={draft} photos={photos} submitState={submitState} onRecommendations={(v) => patch({ recommendations: v })}
          onRetryUpload={handleRetryUpload} onFinishAnyway={finishSuccess} />
      )}
    </WizardShell>
  )
}
