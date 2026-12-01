import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { CheckCircle2 } from 'lucide-react'
import { WizardStepper } from '@/shared/ui/wizard-stepper'
import { WizardFooter } from '@/shared/ui/wizard-footer'
import { Card, CardContent } from '@/shared/ui/card'
import { Button } from '@/shared/ui/button'

// Page frame both wizards share: title, the shared stepper, the step's card and the shared footer
// pinned to the bottom of the phone screen.
export function WizardShell({ title, sub, steps, step, children, footer }: {
  title: string
  sub: string
  steps: string[]
  step: number
  children: ReactNode
  footer: { backLabel: string; onBack: () => void; primaryLabel: string; onPrimary: () => void; primaryDisabled?: boolean; hint?: ReactNode }
}) {
  const { t } = useTranslation()
  return (
    <div className="flex flex-col gap-4 pb-28">
      <div>
        <h1 className="text-xl font-bold text-foreground sm:text-2xl">{title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{sub}</p>
      </div>
      <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <div className="min-w-max">
          <WizardStepper steps={steps.map((label, i) => ({ id: i + 1, label }))} current={step + 1} />
        </div>
      </div>
      <p className="text-center text-xs font-medium text-muted-foreground sm:hidden">{t('qa.stepOf', { n: step + 1, total: steps.length, name: steps[step] })}</p>
      {children}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-background/95 p-3 backdrop-blur sm:px-6">
        <div className="mx-auto max-w-2xl">
          <WizardFooter hint={footer.hint} onBack={footer.onBack} backLabel={footer.backLabel} primaryLabel={footer.primaryLabel} onPrimary={footer.onPrimary} primaryDisabled={footer.primaryDisabled} />
        </div>
      </div>
    </div>
  )
}

/** Success screen both wizards end on. */
export function WizardSuccess({ title, id, sub, actions }: { title: string; id: string; sub: ReactNode; actions: { label: string; onClick: () => void; primary?: boolean }[] }) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-3 py-10 text-center" aria-live="polite">
        <CheckCircle2 className="size-14 text-success" />
        <h2 className="text-xl font-bold text-foreground">{title}</h2>
        <p className="font-mono text-lg font-semibold text-primary">{id}</p>
        <p className="max-w-sm text-sm text-muted-foreground">{sub}</p>
        <div className="mt-4 flex w-full max-w-sm flex-col gap-2">
          {actions.map((a) => (
            <Button key={a.label} type="button" variant={a.primary ? 'default' : 'outline'} className="h-11" onClick={a.onClick}>{a.label}</Button>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
