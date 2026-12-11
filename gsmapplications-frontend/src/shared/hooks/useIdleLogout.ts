import { useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { endIdleSession, isIdleExpired, touchActivity } from '@/shared/lib/auth'

const EVENTS: (keyof WindowEventMap)[] = ['pointerdown', 'keydown', 'touchstart', 'scroll', 'wheel']
const WRITE_EVERY_MS = 15_000   // throttle the sessionStorage write
const CHECK_EVERY_MS = 30_000

/**
 * Ends the session after 30 minutes without interaction (see IDLE_TIMEOUT_MS). Any pointer,
 * key, touch or scroll counts as activity; the check also runs when the tab becomes visible
 * again, so a phone that was asleep past the limit lands on the login screen, not on stale data.
 */
export function useIdleLogout(): void {
  const { locale = 'en' } = useParams<{ locale: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  useEffect(() => {
    let lastWrite = 0
    const expire = () => {
      endIdleSession()
      queryClient.clear()
      navigate(`/${locale}/login`, { replace: true })
    }
    const onActivity = () => {
      const now = Date.now()
      if (now - lastWrite < WRITE_EVERY_MS) return
      lastWrite = now
      touchActivity()
    }
    const check = () => { if (isIdleExpired()) expire() }
    const onVisible = () => { if (document.visibilityState === 'visible') check() }

    if (isIdleExpired()) return  // AuthGuard sends an already-idle session to the login screen
    touchActivity()
    for (const ev of EVENTS) window.addEventListener(ev, onActivity, { passive: true })
    document.addEventListener('visibilitychange', onVisible)
    const timer = window.setInterval(check, CHECK_EVERY_MS)
    return () => {
      for (const ev of EVENTS) window.removeEventListener(ev, onActivity)
      document.removeEventListener('visibilitychange', onVisible)
      window.clearInterval(timer)
    }
  }, [locale, navigate, queryClient])
}
