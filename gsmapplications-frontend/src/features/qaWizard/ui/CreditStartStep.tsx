import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { ArrowRight, Plus } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card'
import { Skeleton } from '@/shared/ui/skeleton'
import { Badge } from '@/shared/ui/badge'
import { ErrorState } from '@/shared/components/ErrorState'
import { qaApi } from '@/entities/qa'
import type { PreAlert } from '@/entities/prealert'

interface Props {
  onPickPrealert: (pa: PreAlert) => void
  onNew: () => void
}

const fmtPct = (n: number | null) => (n == null ? '—' : `${Math.round(n)}%`)

// First step of a credit: pick the open pre-alert this product came with, or start from scratch.
export function CreditStartStep({ onPickPrealert, onNew }: Props) {
  const { t } = useTranslation()
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: ['qa', 'prealerts', 'open'], queryFn: qaApi.openPrealerts })
  const [picking, setPicking] = useState<number | null>(null)

  const pick = async (id: number) => {
    if (picking != null) return
    setPicking(id)
    try {
      onPickPrealert(await qaApi.getPrealert(id))
    } finally {
      setPicking(null)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('qa.startTitle')}</CardTitle>
        <CardDescription>{t('qa.startHint')}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <p className="text-sm font-semibold text-foreground">{t('qa.openPrealerts')}</p>
        {isLoading && <div className="flex flex-col gap-2">{Array.from({ length: 2 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>}
        {isError && <ErrorState error={error} onRetry={() => void refetch()} className="py-6" />}
        {data && data.items.length === 0 && <p className="text-sm text-muted-foreground">{t('qa.noOpenPrealerts')}</p>}
        {data?.items.map((pa) => (
          <button key={pa.id} type="button" disabled={picking != null} onClick={() => void pick(pa.id)}
            className="flex flex-col gap-1 rounded-xl border border-border bg-card p-4 text-left transition-colors hover:border-primary disabled:opacity-60">
            <span className="flex items-center justify-between text-sm">
              <b className="text-foreground">{t('qa.paNo')}{pa.id}</b>
              <span className="text-muted-foreground">{pa.report_date}</span>
            </span>
            <span className="font-medium text-foreground">{pa.company_name}</span>
            <span className="text-sm text-muted-foreground">{pa.product_names.join(', ') || '—'}</span>
            <span className="flex flex-wrap gap-1.5 pt-1">
              <Badge variant="outline">PO {pa.po_display ?? '—'}</Badge>
              <Badge variant="outline">{fmtPct(pa.max_problem_pct)}</Badge>
              <Badge variant="outline">{pa.photo_count} {pa.photo_count === 1 ? t('qa.photoSingular') : t('qa.photosCount')}</Badge>
            </span>
            <span className="flex items-center gap-1 pt-1 text-sm font-medium text-primary">{picking === pa.id ? t('qa.looking') : t('qa.usePrealert')} <ArrowRight className="size-4" /></span>
          </button>
        ))}

        <p className="pt-2 text-sm font-semibold text-foreground">{t('qa.startNewHeading')}</p>
        <Button type="button" variant="outline" className="h-auto justify-start gap-3 px-4 py-3 text-left" onClick={onNew}>
          <Plus className="size-5 shrink-0" />
          <span className="flex flex-col"><span className="font-medium">{t('qa.startNew')}</span><span className="text-xs font-normal text-muted-foreground">{t('qa.startNewDesc')}</span></span>
        </Button>
      </CardContent>
    </Card>
  )
}
