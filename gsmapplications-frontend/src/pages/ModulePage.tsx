import { lazy, Suspense } from 'react'
import { useParams, useOutletContext } from 'react-router-dom'
import { Skeleton } from '@/shared/ui/skeleton'
import ComingSoon from '@/shared/components/ComingSoon'
import NotFound from '@/shared/components/NotFound'
import ExternalPage from '@/shared/components/ExternalPage'
import type { DashboardOutletCtx } from '@/shared/lib/menu'

const modules: Record<string, React.LazyExoticComponent<React.ComponentType>> = {
  'resources': lazy(() => import('@/pages/resources/ResourcesPage')),
  'sop':       lazy(() => import('@/pages/sop/SopPage')),
  'settings':  lazy(() => import('@/pages/settings/SettingsPage')),
  'productivity': lazy(() => import('@/pages/productivity/ProductivityPage')),
  'operations/products': lazy(() => import('@/pages/products/ProductsPage')),
  'operations/requirements':       lazy(() => import('@/pages/requirements/RequirementsPage')),
  'operations/purchase-order':     lazy(() => import('@/pages/purchaseOrders/PurchaseOrderPage')),
  'operations/reception':          lazy(() => import('@/pages/reception/ReceptionPage')),
  'operations/invoice':            lazy(() => import('@/pages/invoice/InvoicePage')),
  'operations/verification':       lazy(() => import('@/pages/verification/VerificationPage')),
  'reports':            lazy(() => import('@/pages/reports/ReportsPage')),
  'consumption': lazy(() => import('@/pages/consumption/ConsumptionPage')),
  'operations/consumption': lazy(() => import('@/pages/consumption/ConsumptionPage')),
  'logistics': lazy(() => import('@/pages/logistics/LogisticsPage')),
  'operations/logistics': lazy(() => import('@/pages/logistics/LogisticsPage')),
  'adjust': lazy(() => import('@/pages/adjust/AdjustPage')),
  'operations/adjust': lazy(() => import('@/pages/adjust/AdjustPage')),
  'artificial-intelligence/order/orders':    lazy(() => import('@/pages/ia/orders/OrdersPage')),
  'artificial-intelligence/order/chat':      lazy(() => import('@/pages/ia/orders/ChatPage')),
  'artificial-intelligence/order/documents': lazy(() => import('@/pages/ia/orders/DocumentsPage')),
  'artificial-intelligence/order/ih-sales':  lazy(() => import('@/pages/ia/orders/IHSalesPage')),
  'artificial-intelligence/order/metrics':   lazy(() => import('@/pages/ia/orders/MetricsPage')),
  'artificial-intelligence/order/upload':    lazy(() => import('@/pages/ia/orders/UploadPage')),
  'artificial-intelligence/purchase/chat':   lazy(() => import('@/pages/ia/purchase/ChatPage')),
  'artificial-intelligence/audit/gross-margin':    lazy(() => import('@/pages/grossMargin/DashboardPage')),
  'artificial-intelligence/quotes/quote-simulator': lazy(() => import('@/pages/grossMargin/QuoteSimulatorPage')),
  'artificial-intelligence/audit/updates':         lazy(() => import('@/pages/grossMargin/UpdatesPage')),
  'artificial-intelligence/quotes/reports':         lazy(() => import('@/pages/grossMargin/ReportsPage')),
  'credits/dashboard': lazy(() => import('@/pages/credits/CreditsPage')),
  'credits/credit':    lazy(() => import('@/pages/credits/CreditDetailPage')),
  'credits/prealert':  lazy(() => import('@/pages/credits/PreAlertDetailPage')),
  'credits/quality':   lazy(() => import('@/pages/credits/QualityPage')),
}

function slugToTitle(slug: string): string {
  return slug
    .split('/')
    .filter(Boolean)
    .map(s => s.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase()))
    .join(' — ')
}

export default function ModulePage() {
  const { '*': rawSlug = '' } = useParams()
  const slug = rawSlug.replace(/\/+$/, '')   // deep links from e-mails may end in a slash
  const { menuOptions } = useOutletContext<DashboardOutletCtx>()

  const option = menuOptions.find(o => o.Route?.endsWith(`/${slug}`))

  if (option?.ExternalRoute) {
    return (
      <ExternalPage
        url={option.ExternalRoute}
        activeType={option.ActiveType}
        title={option.Description}
      />
    )
  }

  const Component = modules[slug]
  if (Component) {
    return (
      <Suspense
        fallback={
          <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-2">
              <Skeleton className="h-7 w-48" />
              <Skeleton className="h-4 w-72" />
            </div>
            <Skeleton className="h-96 w-full rounded-xl" />
          </div>
        }
      >
        <Component />
      </Suspense>
    )
  }

  return option ? <ComingSoon title={slugToTitle(slug)} /> : <NotFound />
}