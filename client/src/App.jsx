import { useState, useEffect, lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { ShopProvider } from './context/ShopContext'
import Navbar from './components/Navbar'
import Shop from './pages/Shop'

const AdminRoute = lazy(() => import('./components/AdminRoute'))
const AdminLayout = lazy(() => import('./components/AdminLayout'))
const Home = lazy(() => import('./pages/Home'))
const About = lazy(() => import('./pages/About'))
const Contact = lazy(() => import('./pages/Contact'))
const Cart = lazy(() => import('./pages/Cart'))
const Checkout = lazy(() => import('./pages/Checkout'))
const OrderSuccess = lazy(() => import('./pages/OrderSuccess'))
const TrackOrder = lazy(() => import('./pages/TrackOrder'))
const Orders = lazy(() => import('./pages/Orders'))
const NotFound = lazy(() => import('./pages/NotFound'))
const AdminLogin = lazy(() => import('./pages/admin/AdminLogin'))
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'))
const AdminOrders = lazy(() => import('./pages/admin/AdminOrders'))
const AdminCustomOrders = lazy(() => import('./pages/admin/AdminCustomOrders'))
const AdminProducts = lazy(() => import('./pages/admin/AdminProducts'))
const AdminShopFresh = lazy(() => import('./pages/admin/AdminShopFresh'))
const AdminMessages = lazy(() => import('./pages/admin/AdminMessages'))

function RouteFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="min-h-[60vh] flex flex-col items-center justify-center px-4 py-16"
      style={{ backgroundColor: 'var(--bg-cream)' }}
    >
      <div
        className="w-9 h-9 rounded-full border-2 border-t-transparent animate-spin"
        style={{ borderColor: 'var(--accent-terracotta)', borderTopColor: 'transparent' }}
        aria-hidden="true"
      />
      <p className="mt-3 text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
        Loading&hellip;
      </p>
    </div>
  )
}

function ScrollToTop() {
  const { pathname } = useLocation()

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [pathname])

  return null
}

function InitialLogoLoader() {
  const [visible, setVisible] = useState(true)

  useEffect(() => {
    const timer = setTimeout(() => setVisible(false), 950)
    return () => clearTimeout(timer)
  }, [])

  if (!visible) return null

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading Baker's Den"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center transition-opacity duration-300"
      style={{
        backgroundColor: 'rgba(255, 248, 245, 0.96)',
        backdropFilter: 'blur(6px)',
      }}
    >
      <div className="relative flex items-center justify-center">
        <span
          className="w-52 h-52 sm:w-68 sm:h-68 rounded-full border-4 border-dashed animate-spin"
          style={{
            borderColor: 'var(--accent-terracotta)',
            animationDuration: '4s',
          }}
          aria-hidden="true"
        />
        <img
          src="/logo.png"
          alt="Baker's Den Loading"
          className="w-40 h-40 sm:w-52 sm:h-52 rounded-full object-contain absolute animate-pulse drop-shadow-xl"
        />
      </div>
      <p
        className="font-serif-editorial italic text-xl sm:text-2xl font-semibold mt-6 tracking-wide"
        style={{ color: 'var(--accent-brown)' }}
      >
        Warming the hearth&hellip;
      </p>
    </div>
  )
}

function AppShell() {
  const [customCartCount, setCustomCartCount] = useState(null)
  const location = useLocation()
  const isAdminPath = location.pathname.startsWith('/admin')

  return (
    <>
      <ScrollToTop />
      {!isAdminPath && <InitialLogoLoader />}
      {!isAdminPath && <Navbar customCartCount={customCartCount} />}
      <Routes>
        {/* Customer Storefront Routes (Guest Only — No Customer Login) */}
        <Route path="/" element={<Shop />} />
        <Route path="/shop" element={<Shop />} />
        <Route
          path="/custom-cakes"
          element={
            <Suspense fallback={<RouteFallback />}>
              <Home onQuantityChange={setCustomCartCount} />
            </Suspense>
          }
        />
        <Route path="/about" element={<Suspense fallback={<RouteFallback />}><About /></Suspense>} />
        <Route path="/contact" element={<Suspense fallback={<RouteFallback />}><Contact /></Suspense>} />
        <Route path="/cart" element={<Suspense fallback={<RouteFallback />}><Cart /></Suspense>} />
        <Route path="/checkout" element={<Suspense fallback={<RouteFallback />}><Checkout /></Suspense>} />
        <Route path="/order-success/:orderId" element={<Suspense fallback={<RouteFallback />}><OrderSuccess /></Suspense>} />
        <Route path="/orders" element={<Suspense fallback={<RouteFallback />}><Orders /></Suspense>} />
        <Route path="/track" element={<Suspense fallback={<RouteFallback />}><TrackOrder /></Suspense>} />
        <Route path="/track/:orderId" element={<Suspense fallback={<RouteFallback />}><TrackOrder /></Suspense>} />
        <Route path="/track-order" element={<Suspense fallback={<RouteFallback />}><TrackOrder /></Suspense>} />

        {/* Staff-Only Admin Routes (Own Layout, No Customer Navbar/Footer) */}
        <Route path="/admin/login" element={<Suspense fallback={<RouteFallback />}><AdminLogin /></Suspense>} />
        <Route
          path="/admin"
          element={
            <Suspense fallback={<RouteFallback />}>
              <AdminRoute>
                <AdminLayout />
              </AdminRoute>
            </Suspense>
          }
        >
          <Route index element={<Suspense fallback={<RouteFallback />}><AdminDashboard /></Suspense>} />
          <Route path="orders" element={<Suspense fallback={<RouteFallback />}><AdminOrders /></Suspense>} />
          <Route path="custom-orders" element={<Suspense fallback={<RouteFallback />}><AdminCustomOrders /></Suspense>} />
          <Route path="products" element={<Suspense fallback={<RouteFallback />}><AdminProducts /></Suspense>} />
          <Route path="shop-fresh" element={<Suspense fallback={<RouteFallback />}><AdminShopFresh /></Suspense>} />
          <Route path="messages" element={<Suspense fallback={<RouteFallback />}><AdminMessages /></Suspense>} />
        </Route>
        <Route path="*" element={<Suspense fallback={<RouteFallback />}><NotFound /></Suspense>} />
      </Routes>
    </>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <ShopProvider>
        <BrowserRouter>
          <AppShell />
        </BrowserRouter>
      </ShopProvider>
    </AuthProvider>
  )
}
