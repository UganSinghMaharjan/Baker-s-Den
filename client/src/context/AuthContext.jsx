import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import api from '../services/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [admin, setAdmin] = useState(null)
  const [isCheckingAuth, setIsCheckingAuth] = useState(true)
  const [sessionNotice, setSessionNotice] = useState(null)

  const checkAdminSession = useCallback(async () => {
    try {
      const res = await api.get('/admin/me', { timeout: 10000 })
      if (res.data?.admin) {
        setAdmin(res.data.admin)
        return res.data.admin
      }
      setAdmin(null)
      return null
    } catch {
      setAdmin(null)
      return null
    } finally {
      setIsCheckingAuth(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    // Clear any legacy localStorage token artifacts from old template
    try {
      localStorage.removeItem('token')
      localStorage.removeItem('tokenUser')
    } catch {
      // ignore
    }
    api
      .get('/admin/me', { timeout: 10000 })
      .then((res) => {
        if (!active) return
        setAdmin(res.data?.admin || null)
      })
      .catch(() => {
        if (!active) return
        setAdmin(null)
      })
      .finally(() => {
        if (active) setIsCheckingAuth(false)
      })
    return () => {
      active = false
    }
  }, [])

  // Auto-logout interceptor on 401 session expiry from protected /admin endpoints
  useEffect(() => {
    const interceptorId = api.interceptors.response.use(
      (response) => response,
      (error) => {
        const status = error.response?.status
        const url = String(error.config?.url || '')
        if (
          status === 401 &&
          url.includes('/admin/') &&
          !url.includes('/admin/login') &&
          !url.includes('/admin/me')
        ) {
          setAdmin(null)
          setSessionNotice('Session expired, please sign in again.')
        }
        return Promise.reject(error)
      }
    )
    return () => api.interceptors.response.eject(interceptorId)
  }, [])

  const loginAdmin = async (email, password) => {
    setSessionNotice(null)
    const res = await api.post('/admin/login', { email, password })
    setAdmin(res.data.admin)
    return res.data.admin
  }

  const logoutAdmin = async (expiredMessage = null) => {
    try {
      await api.post('/admin/logout')
    } catch {
      // ignore network error on logout
    }
    setAdmin(null)
    if (expiredMessage) {
      setSessionNotice(expiredMessage)
    }
  }

  return (
    <AuthContext.Provider
      value={{
        admin,
        isCheckingAuth,
        sessionNotice,
        setSessionNotice,
        loginAdmin,
        logoutAdmin,
        checkAdminSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext)
