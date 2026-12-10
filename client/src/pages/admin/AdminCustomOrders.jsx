import { useState, useEffect } from 'react'
import api from '../../services/api'
import { useShop } from '../../context/ShopContext'

const CUSTOM_STATUSES = [
  'Pending Quote',
  'Quote Sent',
  'Confirmed',
  'Baking',
  'Completed',
  'Cancelled',
]

export default function AdminCustomOrders() {
  const { showToast } = useShop()
  const [customOrders, setCustomOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [confirmDeleteId, setConfirmDeleteId] = useState(null)

  useEffect(() => {
    let active = true
    api
      .get('/admin/custom-orders')
      .then((res) => {
        if (active && Array.isArray(res.data?.customOrders)) {
          setCustomOrders(res.data.customOrders)
        }
      })
      .catch(() => {
        // handled by interceptor
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const handleUpdateCustomOrder = async (orderId, updates) => {
    try {
      const res = await api.patch(
        `/admin/custom-orders/${encodeURIComponent(orderId)}`,
        updates
      )
      if (res.data?.customOrder) {
        setCustomOrders((prev) =>
          prev.map((c) => (c.orderId === orderId ? res.data.customOrder : c))
        )
        showToast(`Updated custom cake order ${orderId}`)
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not update custom cake order.')
    }
  }

  const handleDeleteCustomOrder = async (orderId) => {
    try {
      await api.delete(`/admin/custom-orders/${encodeURIComponent(orderId)}`)
      setCustomOrders((prev) => prev.filter((c) => c.orderId !== orderId))
      setConfirmDeleteId(null)
      showToast(`Deleted custom cake request ${orderId}`)
    } catch {
      showToast('Failed to delete custom cake request.')
    }
  }

  if (loading) {
    return <div className="atelier-card p-10 text-center text-xs">Loading custom cake requests&hellip;</div>
  }

  return (
    <div className="space-y-5">
      {customOrders.length === 0 ? (
        <div className="atelier-card p-12 text-center text-xs" style={{ color: 'var(--text-secondary)' }}>
          No custom cake requests have been submitted yet.
        </div>
      ) : (
        customOrders.map((order) => (
          <article key={order.orderId} className="atelier-card p-5 sm:p-6 space-y-4">
            <div
              className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b"
              style={{ borderColor: 'var(--border-light)' }}
            >
              <div>
                <div className="flex items-center gap-2.5">
                  <h2 className="font-serif-editorial text-2xl font-bold">
                    {order.orderId}
                  </h2>
                  <span
                    className="px-3 py-0.5 rounded-full text-xs font-bold"
                    style={{
                      backgroundColor: 'var(--bg-pill)',
                      color: 'var(--accent-brown)',
                    }}
                  >
                    {order.status || 'Pending Quote'}
                  </span>
                </div>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  Event Date: <strong>{order.fulfillment?.eventDate}</strong> (
                  {order.fulfillment?.mode}) • Qty: <strong>{order.quantity || 1}</strong>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 text-xs">
                <label htmlFor={`status-${order.orderId}`} className="font-semibold">
                  Status:
                </label>
                <select
                  id={`status-${order.orderId}`}
                  value={order.status || 'Pending Quote'}
                  onChange={(e) =>
                    handleUpdateCustomOrder(order.orderId, { status: e.target.value })
                  }
                  className="px-3 pr-8 py-1.5 rounded-full border font-bold cursor-pointer bg-white min-h-[44px] sm:min-h-[36px]"
                  style={{ borderColor: 'var(--border-selected)' }}
                >
                  {CUSTOM_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(order.orderId)}
                  className="px-3.5 py-1.5 rounded-full border text-xs font-semibold hover:bg-[#fef2f2] cursor-pointer min-h-[44px] sm:min-h-[36px]"
                  style={{
                    borderColor: '#f5b5b5',
                    color: 'var(--error-color)',
                  }}
                >
                  Delete
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
              {/* Selected Cake Blueprint Options */}
              <div
                className="lg:col-span-5 p-4 rounded-2xl border space-y-1.5"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-light)',
                }}
              >
                <h3 className="font-bold uppercase tracking-wider text-[10px] mb-1" style={{ color: 'var(--text-muted)' }}>
                  Bespoke Cake Blueprint
                </h3>
                <p>
                  <strong>Silhouette:</strong> {order.item?.size} ({order.item?.layers} Layers)
                </p>
                <p>
                  <strong>Heirloom Sponge:</strong> {order.item?.sponge}
                </p>
                <p>
                  <strong>Curated Fillings:</strong>{' '}
                  {Array.isArray(order.item?.fillings)
                    ? order.item.fillings.join(', ')
                    : order.item?.fillings}
                </p>
                <p>
                  <strong>Exterior Buttercream:</strong> {order.item?.exterior}
                </p>
                <p>
                  <strong>Plaque Inscription:</strong> &ldquo;{order.item?.inscription}&rdquo; (
                  {order.item?.letteringStyle})
                </p>
                <p className="pt-1 font-serif-editorial text-xl font-bold">
                  Quoted Total: ₹{Number(order.totalPrice || 0).toLocaleString('en-IN')}
                </p>
              </div>

              {/* Customer Details & Notes */}
              <div
                className="lg:col-span-4 p-4 rounded-2xl border space-y-1.5"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-light)',
                }}
              >
                <h3 className="font-bold uppercase tracking-wider text-[10px] mb-1" style={{ color: 'var(--text-muted)' }}>
                  Patron &amp; Dietary Notes
                </h3>
                <p className="font-bold">{order.customer?.name}</p>
                <p>{order.customer?.phone}</p>
                <p>{order.customer?.email}</p>
                <p style={{ color: 'var(--text-secondary)' }}>{order.customer?.address}</p>
                {order.customer?.note && (
                  <p
                    className="p-2.5 rounded-xl border mt-2 italic"
                    style={{
                      backgroundColor: 'var(--bg-card)',
                      borderColor: 'var(--border-card)',
                    }}
                  >
                    &ldquo;{order.customer.note}&rdquo;
                  </p>
                )}
              </div>

              {/* Design Idea Reference Images */}
              <div
                className="lg:col-span-3 p-4 rounded-2xl border flex flex-col justify-between"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-light)',
                }}
              >
                <div>
                  <h3 className="font-bold uppercase tracking-wider text-[10px] mb-2" style={{ color: 'var(--text-muted)' }}>
                    Design Idea References
                  </h3>
                  {Array.isArray(order.attachments) && order.attachments.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {order.attachments.map((att, idx) =>
                        att.startsWith('/') || att.startsWith('http') || att.startsWith('data:') ? (
                          <img
                            key={idx}
                            src={att}
                            alt={`Design reference ${idx + 1}`}
                            className="w-16 h-16 rounded-xl object-cover border"
                            style={{ borderColor: 'var(--border-card)' }}
                          />
                        ) : (
                          <span
                            key={idx}
                            className="px-2.5 py-1 rounded-lg border text-[11px] bg-white"
                          >
                            📎 {att}
                          </span>
                        )
                      )}
                    </div>
                  ) : (
                    <p style={{ color: 'var(--text-muted)' }}>
                      No reference images attached
                    </p>
                  )}
                </div>
              </div>
            </div>
          </article>
        ))
      )}

      {/* Confirmation Dialog before Delete */}
      {confirmDeleteId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Deletion"
        >
          <div
            className="fixed inset-0 bg-black/45 backdrop-blur-xs"
            onClick={() => setConfirmDeleteId(null)}
          />
          <div
            className="relative z-10 w-full max-w-sm rounded-3xl border p-6 text-center shadow-2xl space-y-4"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-card)',
            }}
          >
            <h3 className="font-serif-editorial text-2xl font-bold">
              Delete Custom Cake Request?
            </h3>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Are you sure you want to permanently delete request{' '}
              <strong>{confirmDeleteId}</strong>?
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="btn-pill-toggle min-h-[44px] px-5 py-2 text-xs font-semibold border cursor-pointer"
                style={{ borderColor: 'var(--border-input)' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleDeleteCustomOrder(confirmDeleteId)}
                className="px-5 py-2 min-h-[44px] rounded-full text-xs font-bold cursor-pointer"
                style={{
                  backgroundColor: 'var(--error-color)',
                  color: '#fff',
                }}
              >
                Yes, Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
