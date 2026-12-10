import { useState, useEffect, useMemo } from 'react'
import api, { downloadOrderInvoicePdf } from '../../services/api'
import { useShop } from '../../context/ShopContext'
import {
  buildAdminWhatsAppNotifyUrl,
  formatEstimatedReadyNpt,
} from '../../config/trackingConfig'

const ORDER_STATUSES = [
  'Placed',
  'Confirmed',
  'Baking',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
]

const PAYMENT_STATUSES = [
  'Pending Payment',
  'Pay at Handover',
  'Paid',
  'Failed',
]

export default function AdminOrders() {
  const { showToast } = useShop()
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [paymentFilter, setPaymentFilter] = useState('All')
  const [selectedOrder, setSelectedOrder] = useState(null)
  const [updatingOrderId, setUpdatingOrderId] = useState(null)
  const [downloadingInvoiceId, setDownloadingInvoiceId] = useState(null)
  const [estimatedReadyInput, setEstimatedReadyInput] = useState('')

  const toDatetimeLocalValue = (iso) => {
    if (!iso) return ''
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return ''
    const pad = (n) => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
      d.getHours()
    )}:${pad(d.getMinutes())}`
  }

  const openOrderModal = (order) => {
    setSelectedOrder(order)
    setEstimatedReadyInput(toDatetimeLocalValue(order.estimatedReadyAt))
  }

  const handleNotifyWhatsApp = (order) => {
    const res = buildAdminWhatsAppNotifyUrl(order)
    if (!res.ok) {
      showToast(res.error)
      return
    }
    window.open(res.url, '_blank', 'noopener,noreferrer')
  }

  const handleDownloadInvoice = async (orderId) => {
    setDownloadingInvoiceId(orderId)
    try {
      await downloadOrderInvoicePdf(orderId, { isAdmin: true })
      showToast('Invoice PDF downloaded.', 'success')
    } catch (err) {
      showToast(err.message || 'Could not download invoice PDF.', 'error')
    } finally {
      setDownloadingInvoiceId(null)
    }
  }

  useEffect(() => {
    let active = true
    api
      .get('/admin/orders')
      .then((res) => {
        if (active && Array.isArray(res.data?.orders)) {
          setOrders(res.data.orders)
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

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase()
    return orders.filter((order) => {
      if (statusFilter !== 'All' && order.orderStatus !== statusFilter) {
        return false
      }
      if (paymentFilter !== 'All' && order.payment?.status !== paymentFilter) {
        return false
      }
      if (q) {
        const matchId = order.orderId.toLowerCase().includes(q)
        const matchTrackId = String(order.trackingId || '')
          .toLowerCase()
          .includes(q)
        const matchName = String(order.customer?.name || '')
          .toLowerCase()
          .includes(q)
        const matchPhone = String(order.customer?.phone || '')
          .toLowerCase()
          .includes(q)
        if (!matchId && !matchTrackId && !matchName && !matchPhone) return false
      }
      return true
    })
  }, [orders, search, statusFilter, paymentFilter])

  const handleStatusChange = async (
    orderId,
    nextOrderStatus,
    nextPaymentStatus,
    nextEstimatedReadyAt
  ) => {
    setUpdatingOrderId(orderId)
    const targetOrder =
      orders.find((o) => o.orderId === orderId) ||
      (selectedOrder?.orderId === orderId ? selectedOrder : null)

    try {
      const payload = {
        expectedVersion: targetOrder?.version,
        expectedUpdatedAt: targetOrder?.updatedAt,
      }
      if (nextOrderStatus !== undefined) payload.orderStatus = nextOrderStatus
      if (nextPaymentStatus !== undefined) payload.paymentStatus = nextPaymentStatus
      if (nextEstimatedReadyAt !== undefined) payload.estimatedReadyAt = nextEstimatedReadyAt

      const res = await api.patch(`/admin/orders/${encodeURIComponent(orderId)}/status`, payload)
      if (res.data?.order) {
        const updated = res.data.order
        setOrders((prev) =>
          prev.map((o) => (o.orderId === orderId ? updated : o))
        )
        if (selectedOrder?.orderId === orderId) {
          setSelectedOrder(updated)
          setEstimatedReadyInput(toDatetimeLocalValue(updated.estimatedReadyAt))
        }
        showToast(
          nextEstimatedReadyAt !== undefined && !nextOrderStatus && !nextPaymentStatus
            ? `Estimated ready time saved for ${orderId}`
            : `Order ${orderId} updated to "${updated.orderStatus}"`
        )
      }
    } catch (err) {
      if (err.response?.status === 409 && err.response?.data?.order) {
        const latest = err.response.data.order
        setOrders((prev) => prev.map((o) => (o.orderId === orderId ? latest : o)))
        if (selectedOrder?.orderId === orderId) {
          setSelectedOrder(latest)
        }
      }
      showToast(err.response?.data?.message || 'Failed to update order status.')
    } finally {
      setUpdatingOrderId(null)
    }
  }

  return (
    <div className="space-y-6">
      {/* Filter & Search Bar */}
      <section className="atelier-card p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex-1 max-w-md">
          <label htmlFor="admin-order-search" className="sr-only">
            Search orders by ID, customer name, or phone
          </label>
          <input
            id="admin-order-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Order ID (BD-...), customer name, or phone..."
            className="atelier-input text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center gap-1.5">
            <label htmlFor="admin-status-filter" className="font-semibold">
              Order Status:
            </label>
            <select
              id="admin-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 pr-8 py-2 rounded-full border text-xs font-semibold cursor-pointer bg-white min-h-[44px] sm:min-h-[36px]"
              style={{ borderColor: 'var(--border-input)' }}
            >
              <option value="All">All Statuses</option>
              {ORDER_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <label htmlFor="admin-payment-filter" className="font-semibold">
              Payment:
            </label>
            <select
              id="admin-payment-filter"
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value)}
              className="px-3 pr-8 py-2 rounded-full border text-xs font-semibold cursor-pointer bg-white min-h-[44px] sm:min-h-[36px]"
              style={{ borderColor: 'var(--border-input)' }}
            >
              <option value="All">All Payments</option>
              {PAYMENT_STATUSES.map((pst) => (
                <option key={pst} value={pst}>
                  {pst}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Orders Table */}
      <section className="atelier-card overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-xs">Loading orders&hellip;</div>
        ) : filteredOrders.length === 0 ? (
          <div className="p-10 text-center text-xs" style={{ color: 'var(--text-secondary)' }}>
            No orders match your current filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr
                  className="border-b text-left"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-light)',
                    color: 'var(--text-muted)',
                  }}
                >
                  <th className="py-3 px-4 font-semibold">Order ID</th>
                  <th className="py-3 px-4 font-semibold">Customer</th>
                  <th className="py-3 px-4 font-semibold">Handover Slot</th>
                  <th className="py-3 px-4 font-semibold">Payment</th>
                  <th className="py-3 px-4 font-semibold">Order Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Total</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((order) => (
                  <tr
                    key={order.orderId}
                    className="border-b last:border-b-0 hover:bg-[#fdf6f2]"
                    style={{ borderColor: 'var(--border-light)' }}
                  >
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <p className="font-bold">{order.orderId}</p>
                      {order.trackingId && (
                        <p className="text-[11px] font-semibold" style={{ color: 'var(--accent-brown)' }}>
                          Track: {order.trackingId}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-bold">{order.customer?.name}</p>
                      <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        {order.customer?.phone}
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold">{order.delivery?.date}</p>
                      <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        {order.delivery?.slot} (
                        {order.delivery?.method === 'pickup' ? 'Pickup' : 'Delivery'})
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <select
                        aria-label={`Payment status for ${order.orderId}`}
                        disabled={updatingOrderId === order.orderId}
                        value={order.payment?.status || 'Pay at Handover'}
                        onChange={(e) =>
                          handleStatusChange(order.orderId, undefined, e.target.value)
                        }
                        className="px-2.5 pr-7 py-1 rounded-full border text-[11px] font-bold cursor-pointer bg-white min-h-[44px] sm:min-h-[34px]"
                        style={{ borderColor: 'var(--border-input)' }}
                      >
                        {PAYMENT_STATUSES.map((pst) => (
                          <option key={pst} value={pst}>
                            {pst}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3.5 px-4">
                      <select
                        aria-label={`Order status for ${order.orderId}`}
                        disabled={updatingOrderId === order.orderId}
                        value={order.orderStatus}
                        onChange={(e) =>
                          handleStatusChange(order.orderId, e.target.value, undefined)
                        }
                        className="px-3 pr-7 py-1.5 rounded-full border text-xs font-bold cursor-pointer min-h-[44px] sm:min-h-[34px]"
                        style={{
                          backgroundColor:
                            order.orderStatus === 'Cancelled'
                              ? 'var(--error-bg)'
                              : 'var(--success-bg)',
                          borderColor:
                            order.orderStatus === 'Cancelled' ? '#f5b5b5' : '#b7dec0',
                          color:
                            order.orderStatus === 'Cancelled'
                              ? 'var(--error-color)'
                              : 'var(--success-color)',
                        }}
                      >
                        {ORDER_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <p className="font-serif-editorial text-lg font-bold">
                        ₹{Number(order.totals?.grandTotal || 0).toLocaleString('en-IN')}
                      </p>
                      {(order.couponCode || order.coupon?.code) && (
                        <p
                          className="text-[10px] font-bold whitespace-nowrap"
                          style={{ color: 'var(--success-color)' }}
                        >
                          {order.couponCode || order.coupon?.code} (&minus;₹
                          {Number(
                            order.discountAmount ||
                              order.coupon?.discountAmount ||
                              order.totals?.discount ||
                              0
                          ).toLocaleString('en-IN')}
                          )
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => handleNotifyWhatsApp(order)}
                          className="px-3 py-1.5 rounded-full text-xs font-bold border hover:bg-[#e1f5e7] cursor-pointer whitespace-nowrap min-h-[44px] sm:min-h-[34px]"
                          style={{
                            backgroundColor: '#eefaf1',
                            borderColor: '#9dd6ae',
                            color: '#1f5130',
                          }}
                          title="Notify customer on WhatsApp"
                        >
                          💬 WhatsApp
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadInvoice(order.orderId)}
                          disabled={downloadingInvoiceId === order.orderId}
                          className="px-3 py-1.5 rounded-full text-xs font-bold border hover:bg-[#fceee6] cursor-pointer whitespace-nowrap min-h-[44px] sm:min-h-[34px] disabled:opacity-60"
                          style={{
                            backgroundColor: 'var(--bg-pill)',
                            borderColor: 'var(--border-card)',
                            color: 'var(--accent-brown)',
                          }}
                        >
                          {downloadingInvoiceId === order.orderId ? 'PDF…' : '⬇ Invoice'}
                        </button>
                        <button
                          type="button"
                          onClick={() => openOrderModal(order)}
                          className="px-3.5 py-1.5 rounded-full text-xs font-bold border hover:bg-[#fceee6] cursor-pointer whitespace-nowrap min-h-[44px] sm:min-h-[34px]"
                          style={{
                            backgroundColor: 'var(--bg-card)',
                            borderColor: 'var(--border-selected)',
                            color: 'var(--accent-brown)',
                          }}
                        >
                          View Details
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Order Detail Modal */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="order-detail-title"
        >
          <div
            className="fixed inset-0 bg-black/45 backdrop-blur-xs"
            onClick={() => setSelectedOrder(null)}
          />
          <div
            className="relative z-10 w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl border p-6 shadow-2xl space-y-5"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-card)',
            }}
          >
            <div
              className="flex items-center justify-between pb-4 border-b"
              style={{ borderColor: 'var(--border-light)' }}
            >
              <div>
                <h2
                  id="order-detail-title"
                  className="font-serif-editorial text-2xl font-bold"
                >
                  Order {selectedOrder.orderId}
                </h2>
                {selectedOrder.trackingId && (
                  <p className="text-xs font-bold" style={{ color: 'var(--accent-brown)' }}>
                    Track ID: {selectedOrder.trackingId}
                  </p>
                )}
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Placed on{' '}
                  {new Date(
                    selectedOrder.createdAt || '2026-11-25T09:00:00.000Z'
                  ).toLocaleString('en-IN', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="w-11 h-11 sm:w-8 sm:h-8 rounded-full border inline-flex items-center justify-center cursor-pointer shrink-0"
                style={{ borderColor: 'var(--border-input)' }}
                aria-label="Close order details"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div
                className="p-3.5 rounded-2xl border"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-light)',
                }}
              >
                <p className="font-bold uppercase text-[10px] mb-1" style={{ color: 'var(--text-muted)' }}>
                  Customer
                </p>
                <p className="font-bold">{selectedOrder.customer?.name}</p>
                <p>{selectedOrder.customer?.phone}</p>
                <p>{selectedOrder.customer?.email}</p>
              </div>

              <div
                className="p-3.5 rounded-2xl border"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-light)',
                }}
              >
                <p className="font-bold uppercase text-[10px] mb-1" style={{ color: 'var(--text-muted)' }}>
                  Fulfillment ({selectedOrder.delivery?.method})
                </p>
                {selectedOrder.delivery?.method === 'pickup' ? (
                  <p className="font-semibold">Store Pickup at Baluwatar, Kathmandu Studio</p>
                ) : (
                  <p className="font-semibold">
                    {selectedOrder.delivery?.addressLine1},{' '}
                    {selectedOrder.delivery?.addressLine2
                      ? `${selectedOrder.delivery.addressLine2}, `
                      : ''}
                    {selectedOrder.delivery?.city} {selectedOrder.delivery?.postalCode}
                  </p>
                )}
                <p className="mt-1">
                  <strong>Slot:</strong> {selectedOrder.delivery?.date} •{' '}
                  {selectedOrder.delivery?.slot}
                </p>
              </div>
            </div>

            {/* Line Items */}
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Ordered Bakes
              </h3>
              <ul className="divide-y border rounded-2xl px-4" style={{ borderColor: 'var(--border-light)' }}>
                {selectedOrder.items?.map((item) => (
                  <li
                    key={item.id}
                    className="py-2.5 flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      {item.image && (
                        <img
                          src={item.image}
                          alt={item.name}
                          className="w-9 h-9 rounded-lg object-cover"
                        />
                      )}
                      <div>
                        <p className="font-bold">{item.name}</p>
                        <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                          Qty: {item.quantity} &times; ₹{item.price?.toLocaleString('en-IN')}
                        </p>
                      </div>
                    </div>
                    <span className="font-bold">
                      ₹{(item.lineTotal || item.price * item.quantity).toLocaleString('en-IN')}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Applied Coupon & Order Totals Breakdown */}
            <div
              className="p-3.5 rounded-2xl border text-xs space-y-1.5"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-light)',
              }}
            >
              <div className="flex justify-between">
                <span style={{ color: 'var(--text-muted)' }}>Subtotal</span>
                <span className="font-semibold">
                  ₹{Number(selectedOrder.totals?.subtotal || 0).toLocaleString('en-IN')}
                </span>
              </div>
              {(selectedOrder.couponCode || selectedOrder.coupon?.code) && (
                <div
                  className="flex justify-between font-bold"
                  style={{ color: 'var(--success-color)' }}
                >
                  <span>
                    Coupon ({selectedOrder.couponCode || selectedOrder.coupon?.code})
                  </span>
                  <span>
                    &minus;₹
                    {Number(
                      selectedOrder.discountAmount ||
                        selectedOrder.coupon?.discountAmount ||
                        selectedOrder.totals?.discount ||
                        0
                    ).toLocaleString('en-IN')}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span style={{ color: 'var(--text-muted)' }}>Delivery</span>
                <span className="font-semibold">
                  {Number(selectedOrder.totals?.deliveryFee || 0) === 0
                    ? 'FREE'
                    : `₹${Number(selectedOrder.totals?.deliveryFee).toLocaleString('en-IN')}`}
                </span>
              </div>
              <div className="flex justify-between">
                <span style={{ color: 'var(--text-muted)' }}>GST</span>
                <span className="font-semibold">
                  ₹{Number(selectedOrder.totals?.tax || 0).toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            {/* Estimated Ready Time Editor + Status History */}
            <div
              className="p-3.5 rounded-2xl border text-xs space-y-3"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-light)',
              }}
            >
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                <div className="flex-1">
                  <label htmlFor="modal-est-ready" className="block font-bold mb-1">
                    Estimated Ready Time (shown to customer)
                  </label>
                  <input
                    id="modal-est-ready"
                    type="datetime-local"
                    value={estimatedReadyInput}
                    onChange={(e) => setEstimatedReadyInput(e.target.value)}
                    className="w-full min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-xl border bg-white text-xs"
                    style={{ borderColor: 'var(--border-input)' }}
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={updatingOrderId === selectedOrder.orderId}
                    onClick={() =>
                      handleStatusChange(
                        selectedOrder.orderId,
                        undefined,
                        undefined,
                        estimatedReadyInput ? new Date(estimatedReadyInput).toISOString() : null
                      )
                    }
                    className="btn-primary-atelier min-h-[44px] sm:min-h-[36px] px-4 py-1.5 text-xs cursor-pointer disabled:opacity-60"
                  >
                    Save Estimate
                  </button>
                  {selectedOrder.estimatedReadyAt && (
                    <button
                      type="button"
                      disabled={updatingOrderId === selectedOrder.orderId}
                      onClick={() =>
                        handleStatusChange(selectedOrder.orderId, undefined, undefined, null)
                      }
                      className="btn-pill-toggle min-h-[44px] sm:min-h-[36px] px-3 py-1.5 text-xs border cursor-pointer"
                      style={{ borderColor: 'var(--border-card)', backgroundColor: '#fff' }}
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
              {selectedOrder.estimatedReadyAt && (
                <p className="text-[11px] font-semibold" style={{ color: 'var(--accent-brown)' }}>
                  Customer view: Estimated ready: {formatEstimatedReadyNpt(selectedOrder.estimatedReadyAt)}
                </p>
              )}

              {Array.isArray(selectedOrder.statusHistory) && selectedOrder.statusHistory.length > 0 && (
                <div className="pt-2 border-t" style={{ borderColor: 'var(--border-light)' }}>
                  <p className="font-bold uppercase text-[10px] mb-1.5" style={{ color: 'var(--text-muted)' }}>
                    Audit &amp; Status History
                  </p>
                  <ul className="space-y-1 text-[11px]">
                    {selectedOrder.statusHistory.map((h, i) => (
                      <li key={i} className="flex flex-wrap justify-between gap-2">
                        <span>
                          <strong>{h.field === 'paymentStatus' ? `Payment → ${h.status}` : h.status}</strong>{' '}
                          <span style={{ color: 'var(--text-muted)' }}>
                            ({h.changedBy || 'staff'})
                          </span>
                        </span>
                        <span style={{ color: 'var(--text-muted)' }}>
                          {new Date(h.changedAt || h.timestamp).toLocaleString('en-IN', {
                            timeZone: 'Asia/Kathmandu',
                            dateStyle: 'short',
                            timeStyle: 'short',
                          })}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Status Update inside Modal */}
            <div
              className="pt-4 border-t flex flex-wrap items-center justify-between gap-3 text-xs"
              style={{ borderColor: 'var(--border-light)' }}
            >
              <div className="flex items-center gap-2">
                <label htmlFor="modal-order-status" className="font-bold">
                  Update Timeline Status:
                </label>
                <select
                  id="modal-order-status"
                  disabled={updatingOrderId === selectedOrder.orderId}
                  value={selectedOrder.orderStatus}
                  onChange={(e) =>
                    handleStatusChange(selectedOrder.orderId, e.target.value, undefined)
                  }
                  className="px-3 pr-8 py-1.5 rounded-full border font-bold cursor-pointer bg-white min-h-[44px] sm:min-h-[36px] disabled:opacity-60"
                  style={{ borderColor: 'var(--border-selected)' }}
                >
                  {ORDER_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => handleNotifyWhatsApp(selectedOrder)}
                  className="btn-pill-toggle px-4 py-2 rounded-full text-xs font-bold border cursor-pointer min-h-[44px] sm:min-h-[36px]"
                  style={{
                    backgroundColor: '#eefaf1',
                    borderColor: '#9dd6ae',
                    color: '#1f5130',
                  }}
                >
                  💬 Notify customer on WhatsApp
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadInvoice(selectedOrder.orderId)}
                  disabled={downloadingInvoiceId === selectedOrder.orderId}
                  className="btn-pill-toggle px-4 py-2 rounded-full text-xs font-bold border cursor-pointer min-h-[44px] sm:min-h-[36px] disabled:opacity-60"
                  style={{
                    backgroundColor: 'var(--bg-pill)',
                    borderColor: 'var(--border-selected)',
                    color: 'var(--accent-brown)',
                  }}
                >
                  {downloadingInvoiceId === selectedOrder.orderId
                    ? 'Preparing PDF…'
                    : '⬇ Download Invoice'}
                </button>
                <span className="font-serif-editorial text-2xl font-bold">
                  Total: ₹{Number(selectedOrder.totals?.grandTotal || 0).toLocaleString('en-IN')}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
