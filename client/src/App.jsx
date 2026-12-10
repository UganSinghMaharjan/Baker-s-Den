import { useState, useEffect } from 'react'
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { ShopProvider } from './context/ShopContext'
import Navbar from './components/Navbar'
import AdminRoute from './components/AdminRoute'
import AdminLayout from './components/AdminLayout'
import Home from './pages/Home'
import Shop from './pages/Shop'
import About from './pages/About'
import Contact from './pages/Contact'
import Cart from './pages/Cart'
import Checkout from './pages/Checkout'
import OrderSuccess from './pages/OrderSuccess'
import TrackOrder from './pages/TrackOrder'
import Orders from './pages/Orders'
import AdminLogin from './pages/admin/AdminLogin'
import AdminDashboard from './pages/admin/AdminDashboard'
import AdminOrders from './pages/admin/AdminOrders'
import AdminCustomOrders from './pages/admin/AdminCustomOrders'
import AdminProducts from './pages/admin/AdminProducts'
import AdminShopFresh from './pages/admin/AdminShopFresh'
import AdminMessages from './pages/admin/AdminMessages'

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
          element={<Home onQuantityChange={setCustomCartCount} />}
        />
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/cart" element={<Cart />} />
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/order-success/:orderId" element={<OrderSuccess />} />
        <Route path="/orders" element={<Orders />} />
        <Route path="/track" element={<TrackOrder />} />
        <Route path="/track/:orderId" element={<TrackOrder />} />
        <Route path="/track-order" element={<TrackOrder />} />

        {/* Staff-Only Admin Routes (Own Layout, No Customer Navbar/Footer) */}
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route
          path="/admin"
          element={
            <AdminRoute>
              <AdminLayout />
            </AdminRoute>
          }
        >
          <Route index element={<AdminDashboard />} />
          <Route path="orders" element={<AdminOrders />} />
          <Route path="custom-orders" element={<AdminCustomOrders />} />
          <Route path="products" element={<AdminProducts />} />
          <Route path="shop-fresh" element={<AdminShopFresh />} />
          <Route path="messages" element={<AdminMessages />} />
        </Route>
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
