import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useShop } from '../context/ShopContext'
import api, {
  downloadOrderInvoicePdf,
  copyTextToClipboard,
  getTrackUrl,
} from '../services/api'
import Footer from '../components/Footer'

export default function Orders() {
  const { ordersHistory, reorderItems, saveOrderToHistory, showToast } = useShop()
  const navigate = useNavigate()
  const [downloadingId, setDownloadingId] = useState(null)

  useEffect(() => {
    const stale = ordersHistory.filter((o) => !o.trackingId && !o.isOfflineFallback && o.orderId)
    if (stale.length === 0) return
    stale.slice(0, 5).forEach((o) => {
      api
        .get(`/orders/track/${encodeURIComponent(o.orderId)}`, { timeout: 3000 })
        .then((res) => {
          if (res.data?.order?.trackingId) {
            saveOrderToHistory({
              ...o,
              trackingId: res.data.order.trackingId,
              orderStatus: res.data.order.orderStatus || o.orderStatus,
            })
          }
        })
        .catch(() => {})
    })
  }, [ordersHistory, saveOrderToHistory])

  const handleDownloadPdf = async (trackOrOrderId) => {
    setDownloadingId(trackOrOrderId)
    try {
      await downloadOrderInvoicePdf(trackOrOrderId)
      showToast('Invoice PDF downloaded.', 'success')
    } catch (err) {
      showToast(err.message || 'Could not download invoice PDF.', 'error')
    } finally {
      setDownloadingId(null)
    }
  }

  const handleCopyTrackId = async (trackOrOrderId) => {
    const ok = await copyTextToClipboard(trackOrOrderId)
    showToast(ok ? 'Track ID copied!' : 'Unable to copy Track ID.', ok ? 'success' : 'error')
  }

  const handleCopyLink = async (trackOrOrderId) => {
    const ok = await copyTextToClipboard(getTrackUrl(trackOrOrderId))
    showToast(ok ? 'Tracking link copied!' : 'Unable to copy link.', ok ? 'success' : 'error')
  }

  const handleReorder = (order) => {
    const added = reorderItems(order)
    if (added > 0) {
      navigate('/cart')
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      <main className="flex-1 max-w-[1200px] w-full mx-auto px-4 sm:px-6 lg:px-10 pt-6 sm:pt-9 pb-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <span
              className="text-[11px] font-bold uppercase tracking-widest"
              style={{ color: 'var(--accent-terracotta)' }}
            >
              Atelier Member Archive
            </span>
            <h1 className="font-serif-editorial text-3xl sm:text-5xl font-bold mt-0.5">
              Your Order History
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/track-order"
              className="btn-pill-toggle min-h-[44px] px-4 py-2 text-xs font-bold border inline-flex items-center justify-center"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-selected)',
                color: 'var(--accent-brown)',
              }}
            >
              Track an Order
            </Link>
            <Link
              to="/shop"
              className="btn-primary-atelier px-5 py-2 text-xs inline-flex items-center justify-center"
            >
              Browse Shop
            </Link>
          </div>
        </div>

        {ordersHistory.length === 0 ? (
          <section className="atelier-card p-12 text-center max-w-lg mx-auto">
            <h2 className="font-serif-editorial text-2xl font-bold mb-2">
              No past orders yet
            </h2>
            <p className="text-xs mb-6" style={{ color: 'var(--text-secondary)' }}>
              Once you place a ready-made bakery order, it will appear here for easy
              one-click reordering and live tracking.
            </p>
            <Link to="/shop" className="btn-primary-atelier px-6 py-2.5 text-xs">
              Explore Fresh Bakes
            </Link>
          </section>
        ) : (
          <div className="space-y-5">
            {ordersHistory.map((order) => (
              <article
                key={order.orderId}
                className="atelier-card p-5 sm:p-6 space-y-4"
              >
                {/* Top Header Row */}
                <div
                  className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b"
                  style={{ borderColor: 'var(--border-light)' }}
                >
                  <div className="flex flex-wrap items-center gap-3">
                    <h2 className="font-serif-editorial text-2xl font-bold">
                      {order.orderId}
                    </h2>
                    {order.trackingId && (
                      <span
                        className="px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wider border"
                        style={{
                          backgroundColor: '#fff',
                          borderColor: 'var(--border-selected)',
                          color: 'var(--accent-brown)',
                        }}
                      >
                        Track ID: {order.trackingId}
                      </span>
                    )}
                    <span
                      className="px-3 py-0.5 rounded-full text-[11px] font-bold"
                      style={{
                        backgroundColor: 'var(--success-bg)',
                        color: 'var(--success-color)',
                      }}
                    >
                      {order.orderStatus}
                    </span>
                    <span
                      className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold"
                      style={{
                        backgroundColor: 'var(--bg-pill)',
                        color: 'var(--accent-brown)',
                      }}
                    >
                      {order.payment?.status || 'Confirmed'}
                    </span>
                  </div>

                  <div className="text-xs sm:text-right">
                    <span style={{ color: 'var(--text-muted)' }}>Placed on </span>
                    <strong className="font-semibold">
                      {new Date(
                        order.createdAt || '2026-11-25T09:00:00.000Z'
                      ).toLocaleDateString('en-IN', {
                        dateStyle: 'medium',
                      })}
                    </strong>
                    <span className="mx-2">•</span>
                    <span className="font-serif-editorial text-xl font-bold">
                      ₹{order.totals?.grandTotal?.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>

                {/* Items & Actions Row */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-3">
                    {order.items?.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center gap-2.5 p-2 rounded-xl border bg-white"
                        style={{ borderColor: 'var(--border-light)' }}
                      >
                        {item.image && (
                          <img
                            src={item.image}
                            alt={item.name}
                            className="w-11 h-11 rounded-lg object-cover shrink-0"
                          />
                        )}
                        <div className="pr-1">
                          <p className="text-xs font-bold">{item.name}</p>
                          <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                            Qty: {item.quantity} &times; ₹{item.price.toLocaleString('en-IN')}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleReorder(order)}
                      className="btn-primary-atelier px-5 py-2.5 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <span>↻ Reorder Items</span>
                    </button>

                    <Link
                      to={`/track?id=${encodeURIComponent(order.trackingId || order.orderId)}`}
                      className="btn-pill-toggle min-h-[44px] px-4 py-2.5 text-xs font-semibold border inline-flex items-center justify-center"
                      style={{
                        backgroundColor: 'var(--bg-card)',
                        borderColor: 'var(--border-selected)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      Track Status
                    </Link>

                    <button
                      type="button"
                      onClick={() => handleDownloadPdf(order.trackingId || order.orderId)}
                      disabled={downloadingId === (order.trackingId || order.orderId)}
                      className="btn-pill-toggle min-h-[44px] px-4 py-2.5 text-xs font-bold border inline-flex items-center justify-center cursor-pointer disabled:opacity-60"
                      style={{
                        backgroundColor: 'var(--bg-pill)',
                        borderColor: 'var(--border-selected)',
                        color: 'var(--accent-brown)',
                      }}
                    >
                      {downloadingId === (order.trackingId || order.orderId)
                        ? 'Preparing PDF…'
                        : '⬇ Download Invoice'}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopyTrackId(order.trackingId || order.orderId)}
                      className="btn-pill-toggle min-h-[44px] px-3.5 py-2.5 text-xs font-semibold border inline-flex items-center justify-center cursor-pointer"
                      style={{
                        backgroundColor: 'var(--bg-card)',
                        borderColor: 'var(--border-card)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      Copy Track ID
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopyLink(order.trackingId || order.orderId)}
                      className="btn-pill-toggle min-h-[44px] px-3.5 py-2.5 text-xs font-semibold border inline-flex items-center justify-center cursor-pointer"
                      style={{
                        backgroundColor: 'var(--bg-card)',
                        borderColor: 'var(--border-card)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      Copy Tracking Link
                    </button>

                    <Link
                      to={`/order-success/${encodeURIComponent(order.orderId)}`}
                      className="btn-pill-toggle min-h-[44px] px-4 py-2.5 text-xs font-semibold border inline-flex items-center justify-center"
                      style={{
                        backgroundColor: 'var(--bg-card)',
                        borderColor: 'var(--border-card)',
                        color: 'var(--accent-brown)',
                      }}
                    >
                      View Receipt
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
      <Footer />
    </div>
  )
}
