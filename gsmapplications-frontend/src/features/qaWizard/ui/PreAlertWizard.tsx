import { useCallback, useEffect, useRef, useState } from 'react'
import { scrollToTop } from '@/shared/lib/scroll'
import { useTranslation } from 'react-i18next'
import type { PhotoSlot, Whs } from '@/entities/credit'
import {
  applyPoResult, emptyPreAlertDraft, newPreAlertItem, preAlertToPayload, qaApi, resetPoFields, type PoDetails, type PreAlertDraft,
  type PreAlertItemDraft, type ShipmentDraft,
} from '@/entities/qa'
import { PHOTO_SLOTS, emptyPhotoMap, idleSubmitState, type PhotoMap, type SubmitState } from '../model/submitState'
import { PoStep } from './PoStep'
import { HeaderStep } from './HeaderStep'
import { PhotosStep } from './PhotosStep'
import { PreAlertItemsStep } from './PreAlertItemsStep'
import { PreAlertReviewStep } from './PreAlertReviewStep'
import { WizardShell, WizardSuccess } from './WizardShell'

const DRAFT_KEY = 'gsm_qa_prealert_draft_v1'
const STEP_KEYS = ['stepPO', 'stepHeader', 'stepProducts', 'stepPhotos', 'stepReview'] as const
const LAST = STEP_KEYS.length - 1

interface Props {
  whs: Whs
  whsName: string
  inspector: string
  onHome: () => void
  onFileCredit: (prealertId: number) => void
}

// Five steps: PO → details → affected products → photos → review. Submit creates the pre-alert,
// uploads photos per slot (retryable) and finalizes it, which sends the warehouse e-mail.
export function PreAlertWizard({ whs, whsName, inspector, onHome, onFileCredit }: Props) {
  const { t } = useTranslation()
  const [step, setStep] = useState(0)
  const [draft, setDraft] = useState<PreAlertDraft>(() => emptyPreAlertDraft(whs, inspector))
  const [photos, setPhotos] = useState<PhotoMap>(emptyPhotoMap)
  const [submitState, setSubmitState] = useState<SubmitState>(idleSubmitState)
  const hydrated = useRef(false)

  const patch = useCallback((p: Partial<PreAlertDraft> | Partial<ShipmentDraft>) => setDraft((d) => ({ ...d, ...p })), [])

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(DRAFT_KEY)
      if (raw) {
        const saved = JSON.parse(raw) as { draft: PreAlertDraft; step: number }
        if (saved?.draft) {
          setDraft({ ...emptyPreAlertDraft(whs, inspector), ...saved.draft, whs, qa_inspector: inspector })
          setStep(Math.min(Math.max(saved.step ?? 0, 0), LAST))
        }
      }
    } catch { /* corrupt draft: start clean */ }
    hydrated.current = true
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!hydrated.current) return
    try { window.localStorage.setItem(DRAFT_KEY, JSON.stringify({ draft, step })) } catch { /* non-fatal */ }
  }, [draft, step])

  const setPoNumber = (v: string) => setDraft((d) => (d.po_found === null && !d.po_code) ? { ...d, po_number: v } : { ...d, po_number: v, ...resetPoFields(), items: [] })
  const resolvePo = (res: PoDetails) => setDraft((d) => {
    const next: PreAlertDraft = { ...d, ...applyPoResult(d, res) }
    if (res.found) next.items = [newPreAlertItem()]
    else { next.supplier_type = 'third_party'; next.items = [] }
    return next
  })
  const resetPo = () => setDraft((d) => ({ ...d, ...resetPoFields(), items: [] }))

  const canNext = (() => {
    if (step === 0) {
      if (draft.po_found === null) return false
      if (draft.po_found === true) return draft.supplier_type !== 'agro'
      return draft.company_name.trim().length > 0
    }
    if (step === 1) return Boolean(draft.report_date && draft.whs && draft.awb.trim() && draft.qa_inspector.trim())
    if (step === 2) {
      return draft.items.length > 0 && draft.items.every((it) => {
        const pct = Number(it.problem_pct.replace(',', '.'))
        return it.product_name.trim() && it.qty_received.trim() && it.problem_pct.trim() && Number.isFinite(pct) && pct >= 0 && pct <= 100 && it.description.trim()
      })
    }
    return true
  })()

  const finalize = useCallback(async (id: number) => {
    setSubmitState((s) => ({ ...s, phase: 'finalizing' }))
    try {
      const res = await qaApi.finalizePrealert(id)
      try { window.localStorage.removeItem(DRAFT_KEY) } catch { /* ignore */ }
      setSubmitState((s) => ({ ...s, phase: 'success', sent: res.sent || Boolean(res.already_sent), emailEnabled: res.email_enabled }))
    } catch (e) {
      setSubmitState((s) => ({ ...s, phase: 'error', error: e instanceof Error ? e.message : null }))
    }
  }, [])

  const uploadAll = useCallback(async (id: number, prevSlots: SubmitState['slots']) => {
    const slots = { ...prevSlots }
    let anyError = false
    for (const slot of PHOTO_SLOTS) {
      if (photos[slot].length === 0 || slots[slot] === 'done') { slots[slot] = 'done'; continue }
      slots[slot] = 'uploading'
      setSubmitState((s) => ({ ...s, slots: { ...slots } }))
      try { await qaApi.uploadPrealertPhotos(id, slot as PhotoSlot, photos[slot].map((e) => e.file)); slots[slot] = 'done' }
      catch { slots[slot] = 'error'; anyError = true }
      setSubmitState((s) => ({ ...s, slots: { ...slots } }))
    }
    if (anyError) setSubmitState((s) => ({ ...s, phase: 'photo_error', slots }))
    else await finalize(id)
  }, [photos, finalize])

  const handleSubmit = async () => {
    setSubmitState((s) => ({ ...s, phase: 'submitting', error: null }))
    let id = submitState.recordId
    let publicId = submitState.publicId
    if (id == null) {
      try {
        const created = await qaApi.createPrealert(preAlertToPayload(draft))
        id = created.id
        publicId = created.public_id ?? null
      } catch (e) {
        setSubmitState((s) => ({ ...s, phase: 'error', error: e instanceof Error ? e.message : null }))
        return
      }
    }
    const recordId = id
    setSubmitState((s) => ({ ...s, recordId, publicId, phase: 'uploading' }))
    await uploadAll(recordId, submitState.slots)
  }

  const handleRetryUpload = () => {
    if (submitState.recordId == null) return
    setSubmitState((s) => ({ ...s, phase: 'uploading' }))
    void uploadAll(submitState.recordId, submitState.slots)
  }

  const sendWithoutPhotos = () => { if (submitState.recordId != null) void finalize(submitState.recordId) }

  const fileAnother = () => {
    for (const slot of PHOTO_SLOTS) photos[slot].forEach((e) => URL.revokeObjectURL(e.url))
    setDraft(emptyPreAlertDraft(whs, inspector)); setPhotos(emptyPhotoMap()); setSubmitState(idleSubmitState())
    setStep(0); scrollToTop()
  }

  const busy = ['submitting', 'uploading', 'finalizing'].includes(submitState.phase)
  const retrySend = submitState.phase === 'error' && submitState.recordId != null

  const goNext = () => {
    if (step < LAST) { setStep(step + 1); scrollToTop() }
    else if (retrySend) void finalize(submitState.recordId as number)
    else void handleSubmit()
  }
  const goBack = () => {
    if (step === 0) { onHome(); return }
    if (!busy) { setStep(step - 1); scrollToTop() }
  }

  if (submitState.phase === 'success') {
    return (
      <WizardSuccess
        title={t('qa.paSuccessTitle')}
        id={submitState.publicId ?? `${t('qa.paNo')}${submitState.recordId}`}
        sub={<>{submitState.emailEnabled === false ? t('qa.paSuccessLogged') : t('qa.paSuccessSub')} <b>{whsName}</b>.</>}
        actions={[
          { label: t('qa.paFileCredit'), onClick: () => submitState.recordId != null && onFileCredit(submitState.recordId), primary: true },
          { label: t('qa.paFileAnother'), onClick: fileAnother },
          { label: t('qa.backHome'), onClick: onHome },
        ]}
      />
    )
  }

  const primaryLabel = step < LAST ? t('qa.next')
    : busy ? (submitState.phase === 'finalizing' ? t('qa.paSending') : submitState.phase === 'uploading' ? t('qa.uploadingPhotos') : t('qa.submitting'))
    : retrySend ? t('qa.paRetrySend') : t('qa.paSubmit')

  return (
    <WizardShell
      title={t('qa.paTitle')} sub={t('qa.paSub')}
      steps={STEP_KEYS.map((k) => t(`qa.${k}`))} step={step}
      footer={{ backLabel: step > 0 ? t('qa.back') : t('qa.home'), onBack: goBack, primaryLabel, onPrimary: goNext, primaryDisabled: !canNext || busy || submitState.phase === 'photo_error' }}
    >
      {step === 0 && <PoStep draft={draft} title={t('qa.poStepTitle')} hint={t('qa.paPoHint')} onPoNumber={setPoNumber} onResolved={resolvePo} onReset={resetPo} onCompanyName={(v) => patch({ company_name: v })} />}
      {step === 1 && <HeaderStep draft={draft} whsName={whsName} onChange={patch} />}
      {step === 2 && <PreAlertItemsStep draft={draft} onItems={(items: PreAlertItemDraft[]) => patch({ items })} />}
      {step === 3 && <PhotosStep photos={photos} hint={t('qa.paPhotosHint')} onChange={(slot, entries) => setPhotos((p) => ({ ...p, [slot]: entries }))} />}
      {step === 4 && (
        <PreAlertReviewStep draft={draft} photos={photos} whsName={whsName} submitState={submitState} onNotes={(v) => patch({ notes: v })}
          onRetryUpload={handleRetryUpload} onFinishAnyway={sendWithoutPhotos} />
      )}
    </WizardShell>
  )
}
