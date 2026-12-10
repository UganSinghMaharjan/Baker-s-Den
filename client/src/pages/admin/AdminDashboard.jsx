import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import api from '../../services/api'
import { useShop } from '../../context/ShopContext'

export default function AdminDashboard() {
  const { showToast } = useShop()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState(null)
  const [copiedType, setCopiedType] = useState(null)
  const [confirmRegen, setConfirmRegen] = useState(false)
  const [isRegenerating, setIsRegenerating] = useState(false)

  useEffect(() => {
    let active = true
    api
      .get('/admin/dashboard')
      .then((res) => {
        if (active) {
          setData(res.data)
          setErrorMsg(null)
        }
      })
      .catch((err) => {
        if (active) {
          setErrorMsg(err.response?.data?.message || 'Could not load dashboard metrics.')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const copyToClipboard = async (text, type, successMsg) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedType(type)
      showToast(successMsg)
      setTimeout(() => setCopiedType((prev) => (prev === type ? null : prev)), 2000)
    } catch {
      showToast('Clipboard permission denied—please copy manually.')
    }
  }

  const handleRegenerateCoupon = async () => {
    setIsRegenerating(true)
    try {
      const res = await api.post('/admin/daily-coupon/regenerate')
      setData((prev) => ({
        ...(prev || {}),
        dailyCouponSummary: res.data,
      }))
      setConfirmRegen(false)
      showToast(`Generated new daily coupon ${res.data?.todayCoupon?.code || ''}`)
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not regenerate daily coupon.')
    } finally {
      setIsRegenerating(false)
    }
  }

  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 animate-pulse">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="atelier-card p-6 h-28 bg-white/70" />
        ))}
      </div>
    )
  }

  if (errorMsg && !data) {
    return (
      <div
        role="alert"
        className="atelier-card p-8 text-center text-xs space-y-3"
        style={{ color: 'var(--error-color)', backgroundColor: 'var(--error-bg)' }}
      >
        <p className="font-bold">{errorMsg}</p>
      </div>
    )
  }

  const metrics = data?.metrics || {
    todaysOrdersCount: 0,
    pendingOrdersCount: 0,
    totalRevenue: 0,
    lowStockCount: 0,
    unreadMessagesCount: 0,
    pendingCustomOrdersCount: 0,
  }
  const recentOrders = data?.recentOrders || []
  const lowStockProducts = data?.lowStockProducts || []
  const todayCoupon = data?.dailyCouponSummary?.todayCoupon || null
  const couponHistory = data?.dailyCouponSummary?.history || []

  const discountLabel = todayCoupon
    ? todayCoupon.discountType === 'fixed'
      ? `Flat ₹${todayCoupon.discountValue} off item subtotal`
      : `${todayCoupon.discountValue}% off item subtotal${
          todayCoupon.maxDiscount ? ` (max ₹${todayCoupon.maxDiscount})` : ''
        }`
    : ''

  const socialCaption = todayCoupon
    ? `Today only! Use code ${todayCoupon.code} at checkout for ${
        todayCoupon.discountType === 'fixed'
          ? `₹${todayCoupon.discountValue} off`
          : `${todayCoupon.discountValue}% off`
      }. Only ${todayCoupon.usageLimit} slots available. Valid until midnight. Baker's Den`
    : ''

  const statCards = [
    {
      label: "Today's Orders",
      value: metrics.todaysOrdersCount,
      sub: 'Received since midnight',
      to: '/admin/orders',
      accent: 'var(--accent-brown)',
    },
    {
      label: 'Pending Orders',
      value: metrics.pendingOrdersCount,
      sub: `${metrics.pendingCustomOrdersCount} custom quotes pending`,
      to: '/admin/orders',
      accent: 'var(--accent-terracotta)',
    },
    {
      label: 'Total Revenue',
      value: `₹${Number(metrics.totalRevenue || 0).toLocaleString('en-IN')}`,
      sub: 'Excluding cancelled orders',
      to: '/admin/orders',
      accent: 'var(--success-color)',
    },
    {
      label: 'Low-Stock / Sold Out',
      value: metrics.lowStockCount,
      sub: 'Items needing oven restock',
      to: '/admin/products',
      accent: metrics.lowStockCount > 0 ? 'var(--error-color)' : 'var(--text-primary)',
    },
  ]

  return (
    <div className="space-y-8">
      {/* Top 4 Summary Cards */}
      <section
        aria-label="Bakery Key Metrics"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
      >
        {statCards.map((card) => (
          <Link
            key={card.label}
            to={card.to}
            className="atelier-card p-5 flex flex-col justify-between transition-transform hover:-translate-y-0.5 hover:shadow-md"
          >
            <span
              className="text-[11px] font-bold uppercase tracking-wider"
              style={{ color: 'var(--text-muted)' }}
            >
              {card.label}
            </span>
            <span
              className="font-serif-editorial text-3xl sm:text-4xl font-bold my-1.5"
              style={{ color: card.accent }}
            >
              {card.value}
            </span>
            <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              {card.sub} &rarr;
            </span>
          </Link>
        ))}
      </section>

      {/* Today's Daily Coupon + History */}
      {todayCoupon && (
        <section
          aria-labelledby="daily-coupon-heading"
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
        >
          {/* Today's Coupon Card (Left 7 Cols) */}
          <div className="lg:col-span-7 atelier-card p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <span
                  className="text-[10px] font-bold uppercase tracking-widest"
                  style={{ color: 'var(--accent-terracotta)' }}
                >
                  Daily Limited Drop (Asia/Kathmandu)
                </span>
                <h2
                  id="daily-coupon-heading"
                  className="font-serif-editorial text-2xl sm:text-3xl font-bold"
                >
                  Today&rsquo;s Coupon
                </h2>
              </div>

              <span
                className="px-3 py-1 rounded-full text-xs font-bold shrink-0"
                style={{
                  backgroundColor:
                    todayCoupon.status === 'Active'
                      ? 'var(--success-bg)'
                      : todayCoupon.status === 'Fully Used'
                        ? '#fef3e2'
                        : 'var(--error-bg)',
                  color:
                    todayCoupon.status === 'Active'
                      ? 'var(--success-color)'
                      : todayCoupon.status === 'Fully Used'
                        ? 'var(--accent-brown)'
                        : 'var(--error-color)',
                }}
              >
                {todayCoupon.status}
              </span>
            </div>

            {/* Large Code Display + Copy */}
            <div
              className="p-4 sm:p-5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-selected)',
              }}
            >
              <div className="min-w-0">
                <span
                  className="block text-[10px] font-bold uppercase tracking-wider mb-0.5"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Active Code ({todayCoupon.date})
                </span>
                <p
                  className="font-mono text-3xl sm:text-4xl font-bold tracking-wider break-all"
                  style={{ color: 'var(--accent-brown)' }}
                >
                  {todayCoupon.code}
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  copyToClipboard(
                    todayCoupon.code,
                    'code',
                    `Copied ${todayCoupon.code} to clipboard`
                  )
                }
                className="btn-primary-atelier px-5 py-2.5 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 w-full sm:w-auto"
              >
                <span>{copiedType === 'code' ? '✓ Copied Code' : 'Copy Code'}</span>
              </button>
            </div>

            {/* Stats Row: Discount, Slots, Expiry */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div
                className="p-3 rounded-xl border"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--border-card)',
                }}
              >
                <span
                  className="block text-[10px] uppercase font-bold mb-0.5"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Discount Details
                </span>
                <p className="font-bold">{discountLabel}</p>
              </div>

              <div
                className="p-3 rounded-xl border"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--border-card)',
                }}
              >
                <span
                  className="block text-[10px] uppercase font-bold mb-0.5"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Slot Usage
                </span>
                <p className="font-bold">
                  {todayCoupon.usedCount} / {todayCoupon.usageLimit} used
                </p>
                <p className="text-[11px]" style={{ color: 'var(--accent-terracotta)' }}>
                  {todayCoupon.remaining} remaining
                  {todayCoupon.reservedCount > 0
                    ? ` (${todayCoupon.reservedCount} pending payment)`
                    : ''}
                </p>
              </div>

              <div
                className="p-3 rounded-xl border"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--border-card)',
                }}
              >
                <span
                  className="block text-[10px] uppercase font-bold mb-0.5"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Expiry Time
                </span>
                <p className="font-bold">Today 11:59 PM NPT</p>
                <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  1 per customer • Non-stackable
                </p>
              </div>
            </div>

            {/* Actions Row: Social Caption + Inline Regenerate */}
            <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-between gap-2.5 pt-1">
              <button
                type="button"
                onClick={() =>
                  copyToClipboard(
                    socialCaption,
                    'caption',
                    'Social media caption copied!'
                  )
                }
                className="btn-pill-toggle min-h-[44px] px-4 py-2 text-xs font-bold border inline-flex items-center justify-center gap-1.5 cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--border-selected)',
                  color: 'var(--accent-brown)',
                }}
              >
                <span>
                  {copiedType === 'caption'
                    ? '✓ Caption Copied'
                    : 'Copy social media caption'}
                </span>
              </button>

              {!confirmRegen && (
                <button
                  type="button"
                  disabled={todayCoupon.usedCount > 0 || isRegenerating}
                  onClick={() => setConfirmRegen(true)}
                  title={
                    todayCoupon.usedCount > 0
                      ? 'Cannot regenerate after slots have been reserved or redeemed'
                      : 'Generate a different random code for today'
                  }
                  className="btn-pill-toggle min-h-[44px] px-4 py-2 text-xs font-semibold border inline-flex items-center justify-center cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                  style={{
                    backgroundColor: 'var(--bg-pill)',
                    borderColor: 'var(--border-card)',
                    color: 'var(--text-primary)',
                  }}
                >
                  Regenerate today&rsquo;s code
                </button>
              )}
            </div>

            {/* In-Page Confirmation Bar for Regenerate */}
            {confirmRegen && (
              <div
                role="alert"
                className="p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                style={{
                  backgroundColor: '#fef3e2',
                  borderColor: '#f0cdb0',
                }}
              >
                <p className="font-semibold">
                  Replace <strong>{todayCoupon.code}</strong> with a brand-new code for
                  today? Only possible while 0 redemptions exist.
                </p>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={isRegenerating}
                    onClick={() => setConfirmRegen(false)}
                    className="btn-pill-toggle min-h-[44px] sm:min-h-[34px] px-3.5 py-1.5 text-xs font-semibold border bg-white cursor-pointer"
                    style={{ borderColor: 'var(--border-input)' }}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={isRegenerating}
                    onClick={handleRegenerateCoupon}
                    className="btn-primary-atelier px-4 py-1.5 text-xs font-bold cursor-pointer inline-flex items-center justify-center"
                  >
                    {isRegenerating ? 'Generating...' : 'Confirm Regenerate'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Daily Coupon History Table (Right 5 Cols) */}
          <div className="lg:col-span-5 atelier-card p-5 sm:p-6 space-y-3">
            <div>
              <h3 className="font-serif-editorial text-2xl font-bold">
                Daily Coupon History
              </h3>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Previous days expire automatically at midnight NPT
              </p>
            </div>

            {couponHistory.length === 0 ? (
              <p className="text-xs py-6 text-center" style={{ color: 'var(--text-secondary)' }}>
                No daily coupon history yet.
              </p>
            ) : (
              <div className="overflow-x-auto max-h-[300px] overflow-y-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr
                      className="border-b text-left"
                      style={{
                        borderColor: 'var(--border-light)',
                        color: 'var(--text-muted)',
                      }}
                    >
                      <th className="py-2 px-2 font-semibold">Date</th>
                      <th className="py-2 px-2 font-semibold">Code</th>
                      <th className="py-2 px-2 font-semibold text-center">Limit</th>
                      <th className="py-2 px-2 font-semibold text-center">Used</th>
                      <th className="py-2 px-2 font-semibold text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {couponHistory.map((item) => (
                      <tr
                        key={item.id}
                        className="border-b last:border-b-0"
                        style={{ borderColor: 'var(--border-light)' }}
                      >
                        <td className="py-2.5 px-2 whitespace-nowrap">{item.date}</td>
                        <td className="py-2.5 px-2 font-mono font-bold whitespace-nowrap">
                          {item.code}
                        </td>
                        <td className="py-2.5 px-2 text-center">{item.usageLimit}</td>
                        <td className="py-2.5 px-2 text-center font-semibold">
                          {item.usedCount}
                        </td>
                        <td className="py-2.5 px-2 text-right">
                          <span
                            className="px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap"
                            style={{
                              backgroundColor:
                                item.status === 'Active'
                                  ? 'var(--success-bg)'
                                  : item.status === 'Fully Used'
                                    ? '#fef3e2'
                                    : 'var(--error-bg)',
                              color:
                                item.status === 'Active'
                                  ? 'var(--success-color)'
                                  : item.status === 'Fully Used'
                                    ? 'var(--accent-brown)'
                                    : 'var(--error-color)',
                            }}
                          >
                            {item.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Recent Orders List (Left 8 Columns) */}
        <section
          aria-labelledby="recent-orders-heading"
          className="lg:col-span-8 atelier-card p-5 sm:p-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h2
                id="recent-orders-heading"
                className="font-serif-editorial text-2xl font-bold"
              >
                Recent Shop Orders
              </h2>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Latest ready-made bakery orders and fulfillment status
              </p>
            </div>
            <Link
              to="/admin/orders"
              className="btn-pill-toggle px-4 py-1.5 text-xs font-bold border inline-flex items-center justify-center shrink-0 min-h-[44px] sm:min-h-[36px]"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-selected)',
                color: 'var(--accent-brown)',
              }}
            >
              Manage All Orders &rarr;
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr
                  className="border-b text-left"
                  style={{
                    borderColor: 'var(--border-light)',
                    color: 'var(--text-muted)',
                  }}
                >
                  <th className="py-2.5 px-2 font-semibold">Order ID</th>
                  <th className="py-2.5 px-2 font-semibold">Customer</th>
                  <th className="py-2.5 px-2 font-semibold">Slot</th>
                  <th className="py-2.5 px-2 font-semibold">Status</th>
                  <th className="py-2.5 px-2 font-semibold text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {recentOrders.map((order) => (
                  <tr
                    key={order.orderId}
                    className="border-b last:border-b-0 hover:bg-[#fdf6f2]"
                    style={{ borderColor: 'var(--border-light)' }}
                  >
                    <td className="py-3 px-2 font-bold whitespace-nowrap">{order.orderId}</td>
                    <td className="py-3 px-2">
                      <p className="font-semibold">{order.customer?.name}</p>
                      <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        {order.customer?.phone}
                      </p>
                    </td>
                    <td className="py-3 px-2">
                      <p>{order.delivery?.date}</p>
                      <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        {order.delivery?.method === 'pickup' ? 'Pickup' : 'Delivery'}
                      </p>
                    </td>
                    <td className="py-3 px-2">
                      <span
                        className="px-2.5 py-0.5 rounded-full text-[11px] font-bold"
                        style={{
                          backgroundColor:
                            order.orderStatus === 'Cancelled'
                              ? 'var(--error-bg)'
                              : 'var(--success-bg)',
                          color:
                            order.orderStatus === 'Cancelled'
                              ? 'var(--error-color)'
                              : 'var(--success-color)',
                        }}
                      >
                        {order.orderStatus}
                      </span>
                    </td>
                    <td className="py-3 px-2 text-right font-bold">
                      ₹{Number(order.totals?.grandTotal || 0).toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Right 4 Columns: Low Stock Items & Quick Shortcuts */}
        <section
          aria-labelledby="low-stock-heading"
          className="lg:col-span-4 atelier-card p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2
              id="low-stock-heading"
              className="font-serif-editorial text-2xl font-bold"
            >
              Low-Stock Watch
            </h2>
            <Link
              to="/admin/products"
              className="text-xs font-bold underline"
              style={{ color: 'var(--accent-terracotta)' }}
            >
              Edit Stock
            </Link>
          </div>

          {lowStockProducts.length === 0 ? (
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              All bakery items are well stocked today.
            </p>
          ) : (
            <ul className="space-y-2.5 text-xs">
              {lowStockProducts.map((prod) => (
                <li
                  key={prod.id}
                  className="p-3 rounded-2xl border flex items-center justify-between gap-2"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-card)',
                  }}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={prod.image}
                      alt={prod.name}
                      className="w-10 h-10 rounded-lg object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="font-bold truncate">{prod.name}</p>
                      <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        ₹{prod.price.toLocaleString('en-IN')}
                      </p>
                    </div>
                  </div>
                  <span
                    className="px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0"
                    style={{
                      backgroundColor: prod.inStock ? '#fef3e2' : 'var(--error-bg)',
                      color: prod.inStock
                        ? 'var(--accent-terracotta)'
                        : 'var(--error-color)',
                    }}
                  >
                    {prod.inStock ? `${prod.stockCount} left` : 'Sold Out'}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <div
            className="pt-4 border-t grid grid-cols-2 gap-2.5 text-xs"
            style={{ borderColor: 'var(--border-light)' }}
          >
            <Link
              to="/admin/custom-orders"
              className="p-3 rounded-xl border text-center font-bold hover:bg-[#fceee6]"
              style={{ borderColor: 'var(--border-card)' }}
            >
              ✦ Custom Cakes ({metrics.pendingCustomOrdersCount})
            </Link>
            <Link
              to="/admin/messages"
              className="p-3 rounded-xl border text-center font-bold hover:bg-[#fceee6]"
              style={{ borderColor: 'var(--border-card)' }}
            >
              ✉ Unread ({metrics.unreadMessagesCount})
            </Link>
          </div>
        </section>
      </div>
    </div>
  )
}
