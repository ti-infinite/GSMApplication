import type { PhotoSlot } from '@/entities/credit'

export type SlotStatus = 'pending' | 'uploading' | 'done' | 'error'

/** Create → upload photos per slot → (pre-alert) finalize; each step retryable on its own. */
export interface SubmitState {
  phase: 'idle' | 'submitting' | 'uploading' | 'finalizing' | 'photo_error' | 'error' | 'success'
  recordId: number | null
  publicId: string | null
  error: string | null
  slots: Record<PhotoSlot, SlotStatus>
  sent?: boolean
  emailEnabled?: boolean
}

export const idleSubmitState = (): SubmitState => ({
  phase: 'idle',
  recordId: null,
  publicId: null,
  error: null,
  slots: { box_label: 'pending', temperature: 'pending', product: 'pending' },
})

export interface PhotoEntry {
  id: string
  file: File
  url: string
}

export type PhotoMap = Record<PhotoSlot, PhotoEntry[]>
export const emptyPhotoMap = (): PhotoMap => ({ box_label: [], temperature: [], product: [] })
export const PHOTO_SLOTS: PhotoSlot[] = ['box_label', 'temperature', 'product']
