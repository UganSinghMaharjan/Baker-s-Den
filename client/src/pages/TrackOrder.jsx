import { useState, useEffect, useCallback, useRef } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import api, {
  downloadOrderInvoicePdf,
  copyTextToClipboard,
  getTrackUrl,
} from '../services/api'
import { useShop } from '../context/ShopContext'
import {
  getOrderTrackingSteps,
  mapOrderStatusToStep,
  extractStepTimestamps,
  isTerminalOrderStatus,
} from '../data/orderStatusMap'
import Stepper from '../components/Stepper'
import Footer from '../components/Footer'

const RECENT_TRACK_IDS_KEY = 'bakersden_recent_track_ids'
const POLL_INTERVAL_MS = 30000

const NOT_FOUND_MESSAGE =
  "We couldn't find an order with that ID or Track ID. Please check your invoice."

function normalizeInputOrderId(value) {
  return String(value || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '')
}

function normalizeTrackShortCode(value) {
  const norm = normalizeInputOrderId(value).replace(/-/g, '')
  return norm.startsWith('TRK') && norm.length > 6 ? norm.slice(3) : norm
}

function readRecentTrackIds() {
  try {
    const raw = window.localStorage.getItem(RECENT_TRACK_IDS_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed)
      ? parsed.map((id) => normalizeInputOrderId(id)).filter(Boolean).slice(0, 6)
      : []
  } catch {
    return []
  }
}

function saveRecentTrackId(orderId) {
  const clean = normalizeInputOrderId(orderId)
  if (!clean) return []
  const existing = readRecentTrackIds().filter((id) => id !== clean)
  const next = [clean, ...existing].slice(0, 6)
  try {
    window.localStorage.setItem(RECENT_TRACK_IDS_KEY, JSON.stringify(next))
  } catch {
    // Ignore storage quota / privacy mode errors
  }
  return next
}

function formatDateNpt(iso) {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleString('en-IN', {
      timeZone: 'Asia/Kathmandu',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return String(iso)
  }
}

export default function TrackOrder() {
  const { orderId: routeOrderId } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const { ordersHistory, showToast } = useShop()

  const initialQueryId =
    routeOrderId || searchParams.get('id') || searchParams.get('orderId') || ''

  const [orderIdInput, setOrderIdInput] = useState(initialQueryId)
  const [trackedOrder, setTrackedOrder] = useState(null)
  const [loading, setLoading] = useState(Boolean(initialQueryId))
  const [refreshing, setRefreshing] = useState(false)
  const [errorState, setErrorState] = useState(null) // { type: 'not_found' | 'rate_limit' | 'server' | 'validation', message: string }
  const [downloadingPdf, setDownloadingPdf] = useState(false)
  const [recentIds, setRecentIds] = useState(() => readRecentTrackIds())
  const [lastSyncedAt, setLastSyncedAt] = useState(null)

  const activeTrackedIdRef = useRef('')

  const maskFallbackOrder = useCallback((localOrder) => {
    const rawPhone = String(localOrder?.customer?.phone || '').replace(/\D/g, '')
    const maskedPhone =
      rawPhone.length >= 4
        ? `${rawPhone.slice(0, 2)}${'*'.repeat(Math.max(4, rawPhone.length - 4))}${rawPhone.slice(-2)}`
        : '—'
    return {
      orderId: localOrder.orderId,
      trackingId: localOrder.trackingId || localOrder.orderId,
      createdAt: localOrder.createdAt,
      updatedAt: localOrder.updatedAt || localOrder.createdAt,
      orderStatus: localOrder.orderStatus || 'Placed',
      statusHistory: Array.isArray(localOrder.statusHistory) ? localOrder.statusHistory : [],
      items: Array.isArray(localOrder.items) ? localOrder.items : [],
      totals: localOrder.totals || { subtotal: 0, deliveryFee: 0, discount: 0, tax: 0, grandTotal: 0 },
      couponCode: localOrder.couponCode || localOrder.coupon?.code || '',
      discountAmount: Number(
        localOrder.discountAmount ?? localOrder.coupon?.discountAmount ?? localOrder.totals?.discount ?? 0
      ),
      payment: {
        method: localOrder.payment?.method || 'cod',
        status: localOrder.payment?.status || 'Pay at Handover',
      },
      delivery: {
        method: localOrder.delivery?.method || 'delivery',
        date: localOrder.delivery?.date || '',
        slot: localOrder.delivery?.slot || '',
        areaSummary:
          localOrder.delivery?.method === 'pickup'
            ? "Store Pickup — Baker's Den, Baluwatar, Kathmandu"
            : [localOrder.delivery?.area, localOrder.delivery?.city || 'Kathmandu']
                .filter(Boolean)
                .join(', '),
      },
      customer: {
        name: localOrder.customer?.name
          ? String(localOrder.customer.name).trim().split(/\s+/)[0]
          : 'Guest',
        maskedPhone,
      },
      isOfflinePreview: true,
    }
  }, [])

  const fetchTrackedOrder = useCallback(
    async (rawId, { isPoll = false, updateUrl = false } = {}) => {
      const normalizedId = normalizeInputOrderId(rawId)
      if (!normalizedId) {
        setErrorState({
          type: 'validation',
          message: 'Please enter the Track ID printed on your invoice (e.g. TRK-7K3Q9X).',
        })
        return
      }

      if (!isPoll) {
        setLoading(true)
        setErrorState(null)
      } else {
        setRefreshing(true)
      }

      try {
        const res = await api.get(`/orders/track/${encodeURIComponent(normalizedId)}`, {
          timeout: 6000,
        })
        if (res.data?.order) {
          const order = res.data.order
          const canonicalTrackId = order.trackingId || order.orderId
          setTrackedOrder(order)
          activeTrackedIdRef.current = canonicalTrackId
          setOrderIdInput(canonicalTrackId)
          setRecentIds(saveRecentTrackId(canonicalTrackId))
          setErrorState(null)
          setLastSyncedAt(new Date())

          if (updateUrl && !routeOrderId) {
            setSearchParams({ id: canonicalTrackId }, { replace: true })
          }
        }
      } catch (err) {
        const status = err.response?.status

        // Network offline fallback ONLY for local offline COD receipts already on this browser
        if (!err.response) {
          const inputCode = normalizeTrackShortCode(normalizedId)
          const localMatch = ordersHistory.find((o) => {
            const trackMatch =
              o.trackingId &&
              (normalizeInputOrderId(o.trackingId) === normalizedId ||
                normalizeTrackShortCode(o.trackingId) === inputCode)
            const orderMatch = normalizeInputOrderId(o.orderId) === normalizedId
            return trackMatch || orderMatch
          })
          if (localMatch) {
            const masked = maskFallbackOrder(localMatch)
            const canonicalTrackId = masked.trackingId || masked.orderId
            setTrackedOrder(masked)
            activeTrackedIdRef.current = canonicalTrackId
            setRecentIds(saveRecentTrackId(canonicalTrackId))
            setErrorState(null)
            setLastSyncedAt(new Date())
            return
          }
          if (!isPoll) {
            setTrackedOrder(null)
            setErrorState({
              type: 'server',
              message:
                'Unable to reach our order tracking server right now. Please try again shortly.',
            })
          }
          return
        }

        if (status === 429) {
          if (!isPoll) {
            setErrorState({
              type: 'rate_limit',
              message:
                err.response?.data?.message ||
                err.response?.data?.error ||
                'Too many tracking requests. Please wait a minute before trying again.',
            })
          }
          return
        }

        if (status === 404 || status === 400) {
          const inputCode = normalizeTrackShortCode(normalizedId)
          const offlineLocalMatch = ordersHistory.find((o) => {
            if (!o.isOfflineFallback) return false
            const trackMatch =
              o.trackingId &&
              (normalizeInputOrderId(o.trackingId) === normalizedId ||
                normalizeTrackShortCode(o.trackingId) === inputCode)
            const orderMatch = normalizeInputOrderId(o.orderId) === normalizedId
            return trackMatch || orderMatch
          })
          if (offlineLocalMatch) {
            const masked = maskFallbackOrder(offlineLocalMatch)
            const canonicalTrackId = masked.trackingId || masked.orderId
            setTrackedOrder(masked)
            activeTrackedIdRef.current = canonicalTrackId
            setRecentIds(saveRecentTrackId(canonicalTrackId))
            setErrorState(null)
            setLastSyncedAt(new Date())
            return
          }

          setTrackedOrder(null)
          activeTrackedIdRef.current = ''
          setErrorState({
            type: 'not_found',
            message: NOT_FOUND_MESSAGE,
          })
          return
        }

        if (!isPoll) {
          setTrackedOrder(null)
          setErrorState({
            type: 'server',
            message: 'Something went wrong while checking your order. Please try again.',
          })
        }
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [ordersHistory, maskFallbackOrder, routeOrderId, setSearchParams]
  )

  // Auto-load when URL has /track/:orderId or /track?id=...
  useEffect(() => {
    const paramId =
      routeOrderId || searchParams.get('id') || searchParams.get('orderId') || ''
    if (paramId && normalizeInputOrderId(paramId) !== activeTrackedIdRef.current) {
      setOrderIdInput(paramId)
      fetchTrackedOrder(paramId, { isPoll: false, updateUrl: false })
    }
  }, [routeOrderId, searchParams, fetchTrackedOrder])

  // Poll every 30s while viewing an active (non-Delivered, non-Cancelled) order
  useEffect(() => {
    const activeCode = trackedOrder?.trackingId || trackedOrder?.orderId
    if (!activeCode || isTerminalOrderStatus(trackedOrder.orderStatus)) {
      return undefined
    }
    const timer = window.setInterval(() => {
      fetchTrackedOrder(activeCode, { isPoll: true, updateUrl: false })
    }, POLL_INTERVAL_MS)
    return () => window.clearInterval(timer)
  }, [trackedOrder?.trackingId, trackedOrder?.orderId, trackedOrder?.orderStatus, fetchTrackedOrder])

  const handleSubmit = (e) => {
    e.preventDefault()
    fetchTrackedOrder(orderIdInput, { isPoll: false, updateUrl: true })
  }

  const handleQuickPick = (id) => {
    setOrderIdInput(id)
    fetchTrackedOrder(id, { isPoll: false, updateUrl: true })
  }

  const handleDownloadPdf = async () => {
    const activeCode = trackedOrder?.trackingId || trackedOrder?.orderId
    if (!activeCode) return
    setDownloadingPdf(true)
    try {
      await downloadOrderInvoicePdf(activeCode)
      showToast?.('Invoice PDF downloaded.', 'success')
    } catch (err) {
      showToast?.(err.message || 'Could not download invoice PDF.', 'error')
    } finally {
      setDownloadingPdf(false)
    }
  }

  const handleCopyId = async () => {
    const activeCode = trackedOrder?.trackingId || trackedOrder?.orderId
    if (!activeCode) return
    const ok = await copyTextToClipboard(activeCode)
    showToast?.(ok ? 'Track ID copied!' : 'Unable to copy Track ID.', ok ? 'success' : 'error')
  }

  const handleCopyLink = async () => {
    const activeCode = trackedOrder?.trackingId || trackedOrder?.orderId
    if (!activeCode) return
    const ok = await copyTextToClipboard(getTrackUrl(activeCode))
    showToast?.(ok ? 'Tracking link copied!' : 'Unable to copy link.', ok ? 'success' : 'error')
  }

  const steps = getOrderTrackingSteps(trackedOrder?.delivery?.method)
  const isCancelled =
    String(trackedOrder?.orderStatus || '').trim().toLowerCase() === 'cancelled'
  const currentStep = mapOrderStatusToStep(trackedOrder?.orderStatus)
  const stepTimestamps = extractStepTimestamps(trackedOrder)

  const combinedQuickIds = Array.from(
    new Set([
      ...recentIds,
      ...ordersHistory
        .map((o) => normalizeInputOrderId(o.trackingId || o.orderId))
        .filter(Boolean),
    ])
  ).slice(0, 5)

  return (
    <div className="min-h-screen flex flex-col">
      <main className="flex-1 max-w-[960px] w-full mx-auto px-4 sm:px-6 lg:px-10 pt-6 sm:pt-10 pb-16">
        <div className="mb-6 sm:mb-8">
          <span
            className="text-[11px] font-bold uppercase tracking-widest"
            style={{ color: 'var(--accent-terracotta)' }}
          >
            Live Atelier Kitchen Status
          </span>
          <h1 className="font-serif-editorial text-3xl sm:text-5xl font-bold mt-0.5">
            Track Your Order
          </h1>
          <p className="text-xs sm:text-sm mt-1.5" style={{ color: 'var(--text-secondary)' }}>
            Enter your short Track ID (or Order ID) from your Baker&apos;s Den invoice to view
            real-time kitchen and delivery progress.
          </p>
        </div>

        {/* Lookup Form */}
        <form
          onSubmit={handleSubmit}
          className="atelier-card p-5 sm:p-6 mb-6"
          aria-label="Track order lookup form"
        >
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
            <div className="flex-1">
              <label
                htmlFor="track-order-id"
                className="block text-xs font-bold mb-1.5"
                style={{ color: 'var(--text-primary)' }}
              >
                Track ID or Order ID
              </label>
              <input
                id="track-order-id"
                name="trackId"
                type="text"
                autoComplete="off"
                value={orderIdInput}
                onChange={(e) => setOrderIdInput(e.target.value)}
                placeholder="e.g. TRK-7K3Q9X, 7K3Q9X, or BD-20260017"
                aria-describedby="track-order-hint"
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border text-sm uppercase tracking-wider font-semibold"
                style={{
                  backgroundColor: '#fff',
                  borderColor: 'var(--border-card)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary-atelier min-h-[44px] px-7 py-2.5 text-sm inline-flex items-center justify-center cursor-pointer disabled:opacity-60 shrink-0"
            >
              {loading ? 'Checking…' : 'Track Order'}
            </button>
          </div>

          <p
            id="track-order-hint"
            className="text-xs mt-2"
            style={{ color: 'var(--text-muted)' }}
          >
            Your Track ID (e.g. <strong>TRK-7K3Q9X</strong> or just <strong>7K3Q9X</strong>) and
            Order ID are printed on your invoice.
          </p>

          {combinedQuickIds.length > 0 && (
            <div className="mt-4 pt-3.5 border-t flex flex-wrap items-center gap-2" style={{ borderColor: 'var(--border-light)' }}>
              <span className="text-[11px] font-bold" style={{ color: 'var(--text-secondary)' }}>
                Your recent orders:
              </span>
              {combinedQuickIds.map((recentId) => (
                <button
                  key={recentId}
                  type="button"
                  onClick={() => handleQuickPick(recentId)}
                  className="btn-pill-toggle min-h-[44px] sm:min-h-[34px] px-3 py-1.5 text-[11px] font-bold border cursor-pointer"
                  style={{
                    backgroundColor:
                      (trackedOrder?.trackingId || trackedOrder?.orderId) === recentId
                        ? 'var(--bg-card-selected)'
                        : 'var(--bg-pill)',
                    borderColor:
                      (trackedOrder?.trackingId || trackedOrder?.orderId) === recentId
                        ? 'var(--border-selected)'
                        : 'var(--border-card)',
                    color: 'var(--accent-brown)',
                  }}
                >
                  {recentId}
                </button>
              ))}
            </div>
          )}

          {errorState && (
            <div
              role="alert"
              aria-live="polite"
              className="mt-4 px-4 py-3 rounded-xl border text-xs font-semibold"
              style={{
                backgroundColor: errorState.type === 'rate_limit' ? '#fef7ea' : '#fdf2f2',
                borderColor: errorState.type === 'rate_limit' ? '#f3d7a4' : '#f1c4c4',
                color: errorState.type === 'rate_limit' ? '#92400e' : 'var(--error-color)',
              }}
            >
              {errorState.message}
            </div>
          )}
        </form>

        {/* Loading State */}
        {loading && !trackedOrder && (
          <div className="atelier-card p-8 text-center" aria-live="polite">
            <p className="font-serif-editorial text-2xl font-bold animate-pulse">
              Looking up your order&hellip;
            </p>
          </div>
        )}

        {/* Order Details & Live Stepper */}
        {trackedOrder && (
          <div className="space-y-6">
            {/* Header Card */}
            <section className="atelier-card p-5 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div>
                  <span
                    className="inline-block px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider mb-2"
                    style={{
                      backgroundColor: isCancelled ? '#fdf2f2' : 'var(--bg-pill)',
                      color: isCancelled ? 'var(--error-color)' : 'var(--accent-brown)',
                    }}
                  >
                    {trackedOrder.orderStatus}
                  </span>
                  <h2 className="font-serif-editorial text-2xl sm:text-3xl font-bold break-all">
                    {trackedOrder.trackingId || trackedOrder.orderId}
                  </h2>
                  <p className="text-xs font-semibold mt-0.5" style={{ color: 'var(--accent-brown)' }}>
                    Order ID: {trackedOrder.orderId}
                  </p>
                  <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                    Ordered on {formatDateNpt(trackedOrder.createdAt)} NPT
                  </p>
                  {!isTerminalOrderStatus(trackedOrder.orderStatus) && (
                    <p className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>
                      {refreshing
                        ? 'Refreshing live status…'
                        : `Auto-updates every 30s${
                            lastSyncedAt
                              ? ` • Last checked ${lastSyncedAt.toLocaleTimeString('en-IN', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}`
                              : ''
                          }`}
                    </p>
                  )}
                </div>

                {/* Action buttons */}
                <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadPdf}
                    disabled={downloadingPdf}
                    className="btn-primary-atelier min-h-[44px] px-4 py-2 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <span>{downloadingPdf ? 'Preparing PDF…' : '⬇ Download Invoice'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyId}
                    className="btn-pill-toggle min-h-[44px] px-3.5 py-2 text-xs font-bold border inline-flex items-center justify-center cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-card)',
                      borderColor: 'var(--border-selected)',
                      color: 'var(--accent-brown)',
                    }}
                  >
                    Copy Track ID
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="btn-pill-toggle min-h-[44px] px-3.5 py-2 text-xs font-bold border inline-flex items-center justify-center cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-card)',
                      borderColor: 'var(--border-selected)',
                      color: 'var(--accent-brown)',
                    }}
                  >
                    Copy Tracking Link
                  </button>
                </div>
              </div>
            </section>

            {/* Progress Tracker via Stepper.jsx */}
            <Stepper
              steps={steps}
              currentStep={currentStep}
              maxCompletedStep={isCancelled ? 0 : currentStep === 5 ? 5 : currentStep - 1}
              interactive={false}
              verticalOnMobile={true}
              timestamps={stepTimestamps}
              isCancelled={isCancelled}
              ariaLabel="Order Delivery Progress"
            />

            {/* Handover & Privacy-Masked Details + Items */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <section className="atelier-card p-5 sm:p-6 space-y-3 text-xs">
                <h3 className="font-serif-editorial text-xl font-bold">Handover &amp; Payment</h3>
                <div className="space-y-2" style={{ color: 'var(--text-secondary)' }}>
                  <p>
                    <strong style={{ color: 'var(--text-primary)' }}>Method:</strong>{' '}
                    {trackedOrder.delivery?.method === 'pickup'
                      ? 'Store Pickup'
                      : 'Chilled Van Delivery'}
                  </p>
                  <p>
                    <strong style={{ color: 'var(--text-primary)' }}>Window:</strong>{' '}
                    {trackedOrder.delivery?.date || '—'} ({trackedOrder.delivery?.slot || '—'})
                  </p>
                  <p>
                    <strong style={{ color: 'var(--text-primary)' }}>Location:</strong>{' '}
                    {trackedOrder.delivery?.areaSummary || trackedOrder.delivery?.locationSummary || '—'}
                  </p>
                  <p>
                    <strong style={{ color: 'var(--text-primary)' }}>Customer:</strong>{' '}
                    {trackedOrder.customer?.name || 'Guest'} ({trackedOrder.customer?.maskedPhone || '—'})
                  </p>
                  <p>
                    <strong style={{ color: 'var(--text-primary)' }}>Payment:</strong>{' '}
                    <span className="uppercase font-semibold">
                      {trackedOrder.payment?.method || 'cod'}
                    </span>{' '}
                    —{' '}
                    <span
                      className="font-bold"
                      style={{
                        color:
                          trackedOrder.payment?.status === 'Paid'
                            ? 'var(--success-color)'
                            : trackedOrder.payment?.status === 'Failed'
                              ? 'var(--error-color)'
                              : 'var(--accent-brown)',
                      }}
                    >
                      {trackedOrder.payment?.status || 'Pay at Handover'}
                    </span>
                  </p>
                </div>
              </section>

              <section className="atelier-card p-5 sm:p-6 space-y-3 text-xs">
                <h3 className="font-serif-editorial text-xl font-bold">Order Items</h3>
                <ul className="space-y-2 divide-y" style={{ borderColor: 'var(--border-light)' }}>
                  {(trackedOrder.items || []).map((item, idx) => (
                    <li key={idx} className="pt-2 first:pt-0 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-bold" style={{ color: 'var(--text-primary)' }}>
                          {item.quantity} &times; {item.name}
                        </p>
                        {item.weight && (
                          <p style={{ color: 'var(--text-muted)' }}>{item.weight}</p>
                        )}
                      </div>
                      <span className="font-bold shrink-0">
                        ₹
                        {Number(
                          item.lineTotal ?? Number(item.unitPrice || 0) * Number(item.quantity || 1)
                        ).toLocaleString('en-IN')}
                      </span>
                    </li>
                  ))}
                </ul>

                <div
                  className="pt-3 border-t space-y-1.5"
                  style={{ borderColor: 'var(--border-light)' }}
                >
                  <div className="flex justify-between">
                    <span style={{ color: 'var(--text-secondary)' }}>Subtotal</span>
                    <span className="font-semibold">
                      ₹{Number(trackedOrder.totals?.subtotal || 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span style={{ color: 'var(--text-secondary)' }}>Delivery Fee</span>
                    <span className="font-semibold">
                      {Number(trackedOrder.totals?.deliveryFee || 0) === 0
                        ? 'FREE'
                        : `₹${Number(trackedOrder.totals?.deliveryFee).toLocaleString('en-IN')}`}
                    </span>
                  </div>
                  {Number(trackedOrder.discountAmount || trackedOrder.totals?.discount || 0) >
                    0 && (
                    <div
                      className="flex justify-between font-bold"
                      style={{ color: 'var(--success-color)' }}
                    >
                      <span>
                        Discount{trackedOrder.couponCode ? ` (${trackedOrder.couponCode})` : ''}
                      </span>
                      <span>
                        &minus;₹
                        {Number(
                          trackedOrder.discountAmount || trackedOrder.totals?.discount || 0
                        ).toLocaleString('en-IN')}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span style={{ color: 'var(--text-secondary)' }}>Tax (5% GST)</span>
                    <span className="font-semibold">
                      ₹{Number(trackedOrder.totals?.tax || 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div
                    className="flex justify-between pt-2 border-t text-sm font-bold"
                    style={{ borderColor: 'var(--border-light)' }}
                  >
                    <span>Grand Total</span>
                    <span className="font-serif-editorial text-xl">
                      ₹{Number(trackedOrder.totals?.grandTotal || 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              </section>
            </div>

            <div className="atelier-card p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
              <p style={{ color: 'var(--text-secondary)' }}>
                Questions about delivery timing or cake care instructions?
              </p>
              <Link
                to="/contact"
                className="btn-pill-toggle min-h-[44px] px-5 py-2 font-bold border inline-flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--border-selected)',
                  color: 'var(--accent-brown)',
                }}
              >
                Need help? Contact us &rarr;
              </Link>
            </div>
          </div>
        )}
      </main>
      <Footer />
    </div>
  )
}
