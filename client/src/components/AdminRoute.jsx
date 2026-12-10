import { useEffect } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function AdminRoute({ children }) {
  const { admin, isCheckingAuth } = useAuth()
  const location = useLocation()

  useEffect(() => {
    let meta = document.querySelector('meta[name="robots"]')
    if (!meta) {
      meta = document.createElement('meta')
      meta.name = 'robots'
      document.head.appendChild(meta)
    }
    meta.content = 'noindex, nofollow'
    return () => {
      if (meta) meta.content = 'index, follow'
    }
  }, [])

  if (isCheckingAuth) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="min-h-screen flex flex-col items-center justify-center p-6"
        style={{ backgroundColor: 'var(--bg-page)' }}
      >
        <img
          src="/logo.png"
          alt="Verifying staff session"
          className="w-16 h-16 rounded-full object-contain animate-pulse mb-3"
        />
        <p className="font-serif-editorial italic text-lg" style={{ color: 'var(--accent-brown)' }}>
          Verifying staff session&hellip;
        </p>
      </div>
    )
  }

  if (!admin) {
    return (
      <Navigate
        to="/admin/login"
        replace
        state={{ from: location.pathname }}
      />
    )
  }

  return children
}
