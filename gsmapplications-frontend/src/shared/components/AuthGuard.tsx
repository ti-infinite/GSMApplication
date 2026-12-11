import { useEffect } from 'react'
import { Outlet, useNavigate, useParams } from 'react-router-dom'
import { endIdleSession, isIdleExpired, isSessionActive, isPasswordChangeRequired } from '@/shared/lib/auth'
import { useIdleLogout } from '@/shared/hooks/useIdleLogout'

export default function AuthGuard() {
  const { locale } = useParams<{ locale: string }>()
  const navigate = useNavigate()
  useIdleLogout()

  useEffect(() => {
    if (!isSessionActive()) {
      if (isIdleExpired()) endIdleSession()  // 30 min without activity: the login screen says so
      navigate(`/${locale}/login`, { replace: true })
      return
    }
    if (isPasswordChangeRequired()) {
      navigate(`/${locale}/change-password`, { replace: true })
    }
  }, [locale, navigate])

  if (!isSessionActive()) return null
  if (isPasswordChangeRequired()) return null

  return <Outlet />
}
