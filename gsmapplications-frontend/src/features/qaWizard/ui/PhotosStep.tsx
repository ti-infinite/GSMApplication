import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Camera, Images, X } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card'
import { Badge } from '@/shared/ui/badge'
import { compressImage } from '@/shared/lib/imageCompress'
import type { CreditPhoto, PhotoSlot } from '@/entities/credit'
import { CreditPhotoGallery } from '@/widgets/CreditPhotoGallery'
import { PHOTO_SLOTS, type PhotoEntry, type PhotoMap } from '../model/submitState'

interface Props {
  photos: PhotoMap
  onChange: (slot: PhotoSlot, entries: PhotoEntry[]) => void
  /** photos already on the server (taken during the pre-alert) */
  existing?: CreditPhoto[]
  existingUrl?: (p: CreditPhoto) => string
  hint?: string
}

let photoSeq = 0

function SlotSection({ slot, entries, existingCount, onChange }: { slot: PhotoSlot; entries: PhotoEntry[]; existingCount: number; onChange: (entries: PhotoEntry[]) => void }) {
  const { t } = useTranslation()
  const cameraRef = useRef<HTMLInputElement>(null)
  const galleryRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

  const addFiles = async (list: FileList | null) => {
    if (!list || list.length === 0) return
    setBusy(true)
    try {
      const added: PhotoEntry[] = []
      for (const raw of Array.from(list)) {
        const file = await compressImage(raw)
        photoSeq += 1
        added.push({ id: `ph-${Date.now()}-${photoSeq}`, file, url: URL.createObjectURL(file) })
      }
      onChange([...entries, ...added])
    } finally {
      setBusy(false)
    }
  }

  const remove = (id: string) => {
    const entry = entries.find((e) => e.id === id)
    if (entry) URL.revokeObjectURL(entry.url)
    onChange(entries.filter((e) => e.id !== id))
  }

  const total = entries.length + existingCount

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-border p-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-foreground">{t(`credits.photos.${slot}`)}</span>
        <Badge variant={total === 0 ? 'outline' : 'secondary'}>{total} {total === 1 ? t('qa.photoSingular') : t('qa.photosCount')}</Badge>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="outline" className="h-14" disabled={busy} onClick={() => cameraRef.current?.click()}>
          <Camera /> {busy ? t('qa.processing') : t('qa.takePhoto')}
        </Button>
        <Button type="button" variant="outline" className="h-14" disabled={busy} onClick={() => galleryRef.current?.click()}>
          <Images /> {busy ? t('qa.processing') : t('qa.fromGallery')}
        </Button>
        <input ref={cameraRef} type="file" accept="image/*" capture="environment" multiple hidden onChange={(e) => { void addFiles(e.target.files); e.target.value = '' }} />
        <input ref={galleryRef} type="file" accept="image/*" multiple hidden onChange={(e) => { void addFiles(e.target.files); e.target.value = '' }} />
      </div>
      {entries.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {entries.map((e) => (
            <div key={e.id} className="relative">
              <img src={e.url} alt={t(`credits.photos.${slot}`)} className="size-24 rounded-lg border border-border object-cover" />
              <Button type="button" variant="destructive" size="icon-sm" className="absolute -right-1.5 -top-1.5 rounded-full" aria-label={t('qa.remove')} onClick={() => remove(e.id)}>
                <X />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// Photos per slot (box label, temperature, product): camera or gallery, compressed on the phone,
// normalised again on the server.
export function PhotosStep({ photos, onChange, existing = [], existingUrl, hint }: Props) {
  const { t } = useTranslation()
  const missing = PHOTO_SLOTS.some((slot) => photos[slot].length === 0 && !existing.some((p) => p.slot === slot))
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('qa.photosTitle')}</CardTitle>
        <CardDescription>{hint ?? t('qa.photosHint')}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {existing.length > 0 && existingUrl && (
          <div className="flex flex-col gap-2 rounded-xl border border-primary/30 bg-primary/5 p-3">
            <p className="text-sm text-foreground">{t('qa.prealertPhotosAttached')}</p>
            <CreditPhotoGallery photos={existing} urlFor={existingUrl} />
          </div>
        )}
        {missing && <p className="rounded-lg border border-warning/40 bg-warning/15 px-3 py-2 text-sm text-warning-foreground">{t('qa.photoSoftWarn')}</p>}
        {PHOTO_SLOTS.map((slot) => (
          <SlotSection key={slot} slot={slot} entries={photos[slot]} existingCount={existing.filter((p) => p.slot === slot).length} onChange={(entries) => onChange(slot, entries)} />
        ))}
      </CardContent>
    </Card>
  )
}
