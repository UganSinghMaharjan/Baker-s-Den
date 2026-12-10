import { useState, useEffect } from 'react'
import { Link, Navigate, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'

export default function AdminLogin() {
  const {
    admin,
    isCheckingAuth,
    loginAdmin,
    sessionNotice,
    setSessionNotice,
  } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [fieldErrors, setFieldErrors] = useState({})
  const [authError, setAuthError] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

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

  if (!isCheckingAuth && admin) {
    return <Navigate to="/admin" replace />
  }

  const validate = () => {
    const errs = {}
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errs.email = 'Please enter a valid staff email address.'
    }
    if (!password) {
      errs.password = 'Please enter your password.'
    }
    setFieldErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setAuthError(null)
    if (sessionNotice) setSessionNotice(null)
    if (!validate()) return

    setIsSubmitting(true)
    try {
      await loginAdmin(email.trim().toLowerCase(), password)
      const dest = location.state?.from || '/admin'
      navigate(dest, { replace: true })
    } catch (err) {
      const status = err.response?.status
      if (status === 429) {
        setAuthError(
          err.response?.data?.message ||
            'Too many failed sign-in attempts. Please wait 15 minutes before trying again.'
        )
      } else {
        // Generic error message that never reveals which field was wrong
        setAuthError('Invalid credentials')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen flex flex-col justify-between p-4 sm:p-6">
      <div className="max-w-[1400px] w-full mx-auto pt-2">
        <Link
          to="/shop"
          className="inline-flex items-center gap-1.5 text-xs font-semibold underline"
          style={{ color: 'var(--accent-brown)' }}
        >
          <span>&larr; Back to website</span>
        </Link>
      </div>

      <main className="w-full max-w-md mx-auto my-8">
        <section className="atelier-card p-7 sm:p-9 shadow-lg">
          <div className="text-center mb-6">
            <img
              src="/logo.png"
              alt="Baker's Den Logo"
              className="w-16 h-16 rounded-full object-contain mx-auto mb-3 shadow-xs"
            />
            <span
              className="inline-block px-3 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-widest mb-2"
              style={{
                backgroundColor: 'var(--bg-pill)',
                color: 'var(--accent-terracotta)',
              }}
            >
              Authorized Bakery Staff Only
            </span>
            <h1 className="font-serif-editorial text-3xl sm:text-4xl font-bold">
              Staff Login
            </h1>
            <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
              Sign in to manage oven orders, custom cake quotes, and inventory.
            </p>
          </div>

          {/* Session Expired Notice */}
          {sessionNotice && (
            <div
              role="status"
              aria-live="polite"
              className="mb-4 p-3.5 rounded-2xl border text-xs font-semibold"
              style={{
                backgroundColor: '#fef6ee',
                borderColor: '#f0cdb0',
                color: 'var(--accent-brown)',
              }}
            >
              {sessionNotice}
            </div>
          )}

          {/* Generic Invalid Credentials / Rate-Limit Error */}
          {authError && (
            <div
              role="alert"
              aria-live="assertive"
              className="mb-4 p-3.5 rounded-2xl border text-xs font-semibold text-center"
              style={{
                backgroundColor: 'var(--error-bg)',
                borderColor: '#f5b5b5',
                color: 'var(--error-color)',
              }}
            >
              {authError}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label
                htmlFor="admin-email"
                className="block text-[11px] font-semibold mb-1.5"
                style={{ color: 'var(--text-secondary)' }}
              >
                Staff Email Address
              </label>
              <input
                id="admin-email"
                type="email"
                autoComplete="username"
                required
                disabled={isSubmitting}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value)
                  if (fieldErrors.email) {
                    setFieldErrors((prev) => ({ ...prev, email: undefined }))
                  }
                }}
                placeholder="admin@bakersden.atelier"
                className={`atelier-input ${fieldErrors.email ? 'has-error' : ''}`}
              />
              {fieldErrors.email && (
                <p
                  role="alert"
                  className="text-xs mt-1"
                  style={{ color: 'var(--error-color)' }}
                >
                  {fieldErrors.email}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="block text-[11px] font-semibold mb-1.5"
                style={{ color: 'var(--text-secondary)' }}
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  disabled={isSubmitting}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value)
                    if (fieldErrors.password) {
                      setFieldErrors((prev) => ({ ...prev, password: undefined }))
                    }
                  }}
                  placeholder="Enter staff password"
                  className={`atelier-input pr-16 ${
                    fieldErrors.password ? 'has-error' : ''
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 px-2.5 min-h-[40px] inline-flex items-center text-[11px] font-bold underline cursor-pointer"
                  style={{ color: 'var(--accent-terracotta)' }}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
              {fieldErrors.password && (
                <p
                  role="alert"
                  className="text-xs mt-1"
                  style={{ color: 'var(--error-color)' }}
                >
                  {fieldErrors.password}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="btn-primary-atelier w-full py-3.5 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <span>{isSubmitting ? 'Signing In...' : 'Sign In'}</span>
              {!isSubmitting && <span aria-hidden="true">&rarr;</span>}
            </button>
          </form>

          <p
            className="text-[11px] text-center mt-5 pt-4 border-t"
            style={{
              borderColor: 'var(--border-light)',
              color: 'var(--text-muted)',
            }}
          >
            Protected by httpOnly cookie session &amp; IP rate limiting. Customers do not
            need an account to shop or track orders.
          </p>
        </section>
      </main>

      <div className="text-center text-[11px] pb-2" style={{ color: 'var(--text-muted)' }}>
        &copy; 2026 Baker&rsquo;s Den Hand-Baking Co.
      </div>
    </div>
  )
}
