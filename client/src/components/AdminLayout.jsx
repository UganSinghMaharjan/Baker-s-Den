import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useShop } from '../context/ShopContext'

const ADMIN_NAV_ITEMS = [
  { to: '/admin', label: 'Dashboard', icon: '⊞', end: true },
  { to: '/admin/orders', label: 'Shop Orders', icon: '🧺', end: false },
  { to: '/admin/custom-orders', label: 'Custom Cakes', icon: '✦', end: false },
  { to: '/admin/products', label: 'Products & Stock', icon: '🥐', end: false },
  { to: '/admin/shop-fresh', label: 'Shop Fresh Page', icon: '✨', end: false },
  { to: '/admin/messages', label: 'Messages', icon: '✉', end: false },
]

export default function AdminLayout() {
  const { admin, logoutAdmin } = useAuth()
  const { toast } = useShop()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()

  const handleLogout = async () => {
    await logoutAdmin()
    navigate('/admin/login', { replace: true })
  }

  const currentItem =
    ADMIN_NAV_ITEMS.find((item) =>
      item.end ? location.pathname === item.to : location.pathname.startsWith(item.to)
    ) || ADMIN_NAV_ITEMS[0]

  return (
    <div
      className="min-h-screen flex flex-col lg:flex-row"
      style={{ backgroundColor: '#faf3ee', color: 'var(--text-primary)' }}
    >
      {/* Desktop Sidebar */}
      <aside
        aria-label="Staff Administration Navigation"
        className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r min-h-screen justify-between p-5"
        style={{
          backgroundColor: 'var(--bg-nav)',
          borderColor: 'var(--border-card)',
        }}
      >
        <div>
          <div
            className="flex items-center gap-3 pb-5 mb-5 border-b"
            style={{ borderColor: 'var(--border-light)' }}
          >
            <img
              src="/logo.png"
              alt="Baker's Den Logo"
              className="w-10 h-10 rounded-full object-contain shrink-0"
            />
            <div>
              <p className="font-serif-editorial text-xl font-bold leading-none">
                Baker&rsquo;s Den
              </p>
              <span
                className="text-[10px] font-bold uppercase tracking-widest"
                style={{ color: 'var(--accent-terracotta)' }}
              >
                Staff Portal
              </span>
            </div>
          </div>

          <nav className="space-y-1.5">
            {ADMIN_NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-4 py-3 rounded-2xl text-xs font-bold transition-all ${
                    isActive ? 'shadow-xs' : 'hover:bg-[#fceee6]'
                  }`
                }
                style={({ isActive }) => ({
                  backgroundColor: isActive ? 'var(--accent-brown)' : 'transparent',
                  color: isActive ? 'var(--text-on-dark)' : 'var(--text-primary)',
                })}
              >
                <span className="text-sm" aria-hidden="true">
                  {item.icon}
                </span>
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        <div
          className="pt-4 border-t space-y-2.5 text-xs"
          style={{ borderColor: 'var(--border-light)' }}
        >
          <Link
            to="/shop"
            className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border font-semibold hover:bg-[#fceee6]"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-card)',
            }}
          >
            <span>View Public Shop</span>
            <span aria-hidden="true">&rarr;</span>
          </Link>
          <p className="text-[10px] px-1" style={{ color: 'var(--text-muted)' }}>
            Protected Staff Environment • Noindex
          </p>
        </div>
      </aside>

      {/* Mobile Slide-In Sidebar Drawer */}
      {sidebarOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Staff Navigation"
        >
          <div
            className="fixed inset-0 bg-black/45 backdrop-blur-xs"
            onClick={() => setSidebarOpen(false)}
          />
          <div
            className="relative z-10 w-72 max-w-[82vw] h-full p-5 flex flex-col justify-between border-r shadow-2xl"
            style={{
              backgroundColor: 'var(--bg-nav)',
              borderColor: 'var(--border-card)',
            }}
          >
            <div>
              <div
                className="flex items-center justify-between pb-4 mb-4 border-b"
                style={{ borderColor: 'var(--border-light)' }}
              >
                <div className="flex items-center gap-2.5">
                  <img
                    src="/logo.png"
                    alt="Baker's Den"
                    className="w-9 h-9 rounded-full object-contain"
                  />
                  <div>
                    <p className="font-serif-editorial text-lg font-bold leading-none">
                      Baker&rsquo;s Den
                    </p>
                    <span
                      className="text-[10px] font-bold uppercase tracking-wider"
                      style={{ color: 'var(--accent-terracotta)' }}
                    >
                      Staff Portal
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  className="w-11 h-11 sm:w-9 sm:h-9 rounded-full border inline-flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--border-input)',
                  }}
                  aria-label="Close staff menu"
                >
                  ✕
                </button>
              </div>

              <nav className="space-y-1.5">
                {ADMIN_NAV_ITEMS.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setSidebarOpen(false)}
                    className="flex items-center gap-3 px-4 py-3 rounded-2xl text-xs font-bold min-h-[44px]"
                    style={({ isActive }) => ({
                      backgroundColor: isActive ? 'var(--accent-brown)' : 'transparent',
                      color: isActive ? 'var(--text-on-dark)' : 'var(--text-primary)',
                    })}
                  >
                    <span aria-hidden="true">{item.icon}</span>
                    <span>{item.label}</span>
                  </NavLink>
                ))}
              </nav>
            </div>

            <div className="pt-4 border-t" style={{ borderColor: 'var(--border-light)' }}>
              <Link
                to="/shop"
                onClick={() => setSidebarOpen(false)}
                className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--border-card)',
                }}
              >
                <span>View Storefront</span>
                <span aria-hidden="true">&rarr;</span>
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area (Top Bar + Page Outlet) */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar with Admin Email & Logout Button */}
        <header
          className="sticky top-0 z-30 border-b px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3"
          style={{
            backgroundColor: 'rgba(251, 242, 236, 0.96)',
            borderColor: 'var(--border-card)',
            backdropFilter: 'blur(6px)',
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden w-11 h-11 rounded-full border inline-flex items-center justify-center cursor-pointer shrink-0"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-input)',
              }}
              aria-label="Open staff navigation drawer"
            >
              ☰
            </button>
            <h1 className="font-serif-editorial text-xl sm:text-2xl font-bold truncate">
              {currentItem.label}
            </h1>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div
              className="hidden sm:flex px-3 py-1.5 rounded-full border text-xs font-semibold items-center gap-2"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-card)',
              }}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: 'var(--success-color)' }}
                aria-hidden="true"
              />
              <span className="truncate max-w-[160px] lg:max-w-none">
                {admin?.email || 'staff@bakersden.atelier'}
              </span>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="px-4 py-2 rounded-full text-xs font-bold border transition-colors hover:bg-[#fceee6] cursor-pointer min-h-[44px] sm:min-h-[38px]"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-selected)',
                color: 'var(--accent-brown)',
              }}
            >
              Logout
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1360px] w-full mx-auto">
          <Outlet />
        </main>
      </div>

      {/* Live Toast Notification inside Admin Layout */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 right-4 left-4 sm:left-auto sm:max-w-sm z-50 px-4 py-2.5 rounded-full text-xs font-semibold shadow-lg flex items-center justify-center sm:justify-start gap-2"
          style={{
            backgroundColor: 'var(--accent-brown)',
            color: 'var(--text-on-dark)',
          }}
        >
          <span>✦</span>
          <span>{toast}</span>
        </div>
      )}
    </div>
  )
}
