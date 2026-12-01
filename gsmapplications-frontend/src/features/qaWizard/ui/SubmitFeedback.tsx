import { useTranslation } from 'react-i18next'
import { Check, Loader2, X } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { Badge } from '@/shared/ui/badge'
import { PHOTO_SLOTS, type PhotoMap, type SubmitState } from '../model/submitState'

/** Error / upload progress block shared by the credit and pre-alert review steps. */
export function SubmitFeedback({ submitState, photos, onRetryUpload, onFinishAnyway, finishLabel }: {
  submitState: SubmitState
  photos: PhotoMap
  onRetryUpload: () => void
  onFinishAnyway: () => void
  finishLabel?: string
}) {
  const { t } = useTranslation()
  return (
    <>
      {submitState.phase === 'error' && (
        <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive">{submitState.error ?? t('qa.submitError')}</p>
      )}
      {submitState.phase === 'photo_error' && (
        <div role="alert" className="flex flex-col gap-3 rounded-lg border border-destructive/30 bg-destructive/10 p-3.5 text-sm text-destructive">
          <p>{t('qa.photoUploadError')}</p>
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" size="sm" onClick={onRetryUpload}>{t('qa.retryUpload')}</Button>
            <Button type="button" size="sm" variant="outline" onClick={onFinishAnyway}>{finishLabel ?? t('qa.finishAnyway')}</Button>
          </div>
        </div>
      )}
      {(submitState.phase === 'uploading' || submitState.phase === 'finalizing') && (
        <div className="flex flex-col gap-2 rounded-lg border border-primary/30 bg-primary/5 p-3.5 text-sm" aria-live="polite">
          <p className="flex items-center gap-2 font-medium text-foreground"><Loader2 className="size-4 animate-spin" /> {submitState.phase === 'finalizing' ? t('qa.paSending') : t('qa.uploadingPhotos')}</p>
          <div className="flex flex-wrap gap-1.5">
            {PHOTO_SLOTS.map((slot) => photos[slot].length === 0 ? null : (
              <Badge key={slot} variant={submitState.slots[slot] === 'error' ? 'destructive' : submitState.slots[slot] === 'done' ? 'secondary' : 'outline'}>
                {submitState.slots[slot] === 'done' ? <Check /> : submitState.slots[slot] === 'error' ? <X /> : <Loader2 className="animate-spin" />} {t(`credits.photos.${slot}`)}
              </Badge>
            ))}
          </div>
        </div>
      )}
    </>
  )
}
