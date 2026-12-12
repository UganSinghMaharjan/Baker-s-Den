import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import api from '../../services/api'

export default function AdminDashboard() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState(null)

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
