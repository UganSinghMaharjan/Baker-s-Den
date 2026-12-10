import { useState, useEffect, useCallback, useRef } from 'react'
import { Link, useParams, useSearchParams, useNavigate } from 'react-router-dom'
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
import { formatEstimatedReadyNpt } from '../config/trackingConfig'
import Stepper from '../components/Stepper'
import Footer from '../components/Footer'

const POLL_INTERVAL_MS = 30000

const GENERIC_NOT_FOUND_MESSAGE =
  "We couldn't find an order with those details. Please check your invoice."

function normalizeTrackingInput(value) {
  return String(value || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '')
}

function isLegacyOrderOrTrackFormat(raw) {
  const clean = normalizeTrackingInput(raw)
  return /^TRK-?/i.test(clean) || /^BD-?\d{6,}$/i.test(clean)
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
  const { orderId: routeCode } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const {
    ordersHistory,
    saveOrderToHistory,
    removeOrderFromDevice,
    reorderItems,
    showToast,
  } = useShop()

  const initialCode = routeCode || searchParams.get('id') || searchParams.get('orderId') || ''

  const [codeInput, setCodeInput] = useState(initialCode)
  const [phoneLast4Input, setPhoneLast4Input] = useState('')
  const [verifiedCredentials, setVerifiedCredentials] = useState(null) // { code, phoneLast4 }
  const [trackedOrder, setTrackedOrder] = useState(null)
  const [loading, setLoading] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [errorState, setErrorState] = useState(null)
  const [legacyUrlWarning, setLegacyUrlWarning] = useState(() =>
    isLegacyOrderOrTrackFormat(initialCode)
  )
  const [downloadingPdf, setDownloadingPdf] = useState(false)
  const [lastSyncedAt, setLastSyncedAt] = useState(null)
  const [reorderNote, setReorderNote] = useState('')

  const phoneLast4Ref = useRef(null)

  useEffect(() => {
    const paramId = routeCode || searchParams.get('id') || searchParams.get('orderId') || ''
    if (paramId) {
      setCodeInput(paramId)
      setLegacyUrlWarning(isLegacyOrderOrTrackFormat(paramId))
      // Move focus to the 4-digit phone field when link/QR prefills tracking code
      window.setTimeout(() => phoneLast4Ref.current?.focus(), 60)
    }
  }, [routeCode, searchParams])

  const performTrackLookup = useCallback(
    async (rawCode, rawPhone4, { isPoll = false, updateUrl = false } = {}) => {
      const normalizedCode = normalizeTrackingInput(rawCode)
      const cleanLast4 = String(rawPhone4 || '').replace(/\D/g, '').slice(0, 4)

      if (!normalizedCode) {
        setErrorState({
          type: 'validation',
          message: 'Please enter the tracking code printed on your invoice.',
        })
        return
      }

      if (!/^\d{4}$/.test(cleanLast4)) {
        setErrorState({
          type: 'validation',
          message: 'Please enter the last 4 digits of the phone number used at checkout.',
        })
        return
      }

      if (!isPoll) {
        setLoading(true)
        setErrorState(null)
        setReorderNote('')
      } else {
        setRefreshing(true)
      }

      try {
        const res = await api.post(
          '/orders/track',
          { code: normalizedCode, phoneLast4: cleanLast4 },
          { timeout: 8000 }
        )
        if (res.data?.order) {
          const order = res.data.order
          const canonicalCode = order.trackingCode
          setTrackedOrder(order)
          setVerifiedCredentials({ code: canonicalCode, phoneLast4: cleanLast4 })
          setCodeInput(canonicalCode)
          setLegacyUrlWarning(false)
          saveOrderToHistory(order)
          setErrorState(null)
          setLastSyncedAt(new Date())

          if (updateUrl && !routeCode) {
            setSearchParams({ id: canonicalCode }, { replace: true })
          }
        }
      } catch (err) {
        const status = err.response?.status

        if (!err.response) {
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
            setTrackedOrder(null)
            setErrorState({
              type: 'rate_limit',
              message:
                err.response?.data?.message ||
                'Too many verification attempts. Please wait before trying again.',
            })
          }
          return
        }

        if (status === 404 || status === 400) {
          setTrackedOrder(null)
          setVerifiedCredentials(null)
          setLegacyUrlWarning(isLegacyOrderOrTrackFormat(normalizedCode))
          setErrorState({
            type: 'not_found',
            message: err.response?.data?.message || GENERIC_NOT_FOUND_MESSAGE,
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
    [routeCode, saveOrderToHistory, setSearchParams]
  )

  // Live 30s polling: stops for Delivered/Cancelled/expired and pauses while browser tab is hidden
  useEffect(() => {
    if (
      !trackedOrder?.trackingCode ||
      !verifiedCredentials ||
      trackedOrder.retentionExpired ||
      isTerminalOrderStatus(trackedOrder.orderStatus)
    ) {
      return undefined
    }

    let timer = null

    const runPoll = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        return
      }
      performTrackLookup(verifiedCredentials.code, verifiedCredentials.phoneLast4, {
        isPoll: true,
        updateUrl: false,
      })
    }

    timer = window.setInterval(runPoll, POLL_INTERVAL_MS)

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        runPoll()
      }
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      if (timer) window.clearInterval(timer)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [
    trackedOrder?.trackingCode,
    trackedOrder?.orderStatus,
    trackedOrder?.retentionExpired,
    verifiedCredentials,
    performTrackLookup,
  ])

  const handleSubmit = (e) => {
    e.preventDefault()
    performTrackLookup(codeInput, phoneLast4Input, { isPoll: false, updateUrl: true })
  }

  const handleQuickPick = (code) => {
    setCodeInput(code)
    setLegacyUrlWarning(false)
    setErrorState(null)
    if (/^\d{4}$/.test(phoneLast4Input)) {
      performTrackLookup(code, phoneLast4Input, { isPoll: false, updateUrl: true })
    } else {
      phoneLast4Ref.current?.focus()
    }
  }

  const handleDownloadPdf = async () => {
    if (!verifiedCredentials) return
    setDownloadingPdf(true)
    try {
      await downloadOrderInvoicePdf(verifiedCredentials.code, {
        phoneLast4: verifiedCredentials.phoneLast4,
      })
      showToast?.('Invoice PDF downloaded.')
    } catch (err) {
      showToast?.(err.message || 'Could not download invoice PDF.')
    } finally {
      setDownloadingPdf(false)
    }
  }

  const handleCopyCode = async () => {
    if (!trackedOrder?.trackingCode) return
    const ok = await copyTextToClipboard(trackedOrder.trackingCode)
    showToast?.(ok ? 'Tracking code copied!' : 'Unable to copy tracking code.')
  }

  const handleCopyLink = async () => {
    if (!trackedOrder?.trackingCode) return
    const ok = await copyTextToClipboard(getTrackUrl(trackedOrder.trackingCode))
    showToast?.(ok ? 'Tracking link copied!' : 'Unable to copy tracking link.')
  }

  const handleReorder = () => {
    if (!trackedOrder?.items) return
    const { addedCount, skippedNames } = reorderItems(trackedOrder.items)
    if (skippedNames.length > 0 && addedCount > 0) {
      setReorderNote(
        `Added ${addedCount} item(s) to your bag. Skipped out-of-stock/unavailable: ${skippedNames.join(', ')}.`
      )
    } else if (skippedNames.length > 0) {
      setReorderNote(
        `None of the items could be re-added (out of stock or unavailable): ${skippedNames.join(', ')}.`
      )
    } else if (addedCount > 0) {
      navigate('/cart')
    }
  }

  const steps = getOrderTrackingSteps(trackedOrder?.delivery?.method)
  const isCancelled =
    String(trackedOrder?.orderStatus || '').trim().toLowerCase() === 'cancelled'
  const currentStep = mapOrderStatusToStep(trackedOrder?.orderStatus)
  const stepTimestamps = extractStepTimestamps(trackedOrder)
  const estimatedReadyText = formatEstimatedReadyNpt(trackedOrder?.estimatedReadyAt)

  return (
    <div className="min-h-screen flex flex-col">
      <main className="flex-1 max-w-[960px] w-full mx-auto px-4 sm:px-6 lg:px-10 pt-6 sm:pt-10 pb-16">
        <div className="mb-6 sm:mb-8">
          <span
            className="text-[11px] font-bold uppercase tracking-widest"
            style={{ color: 'var(--accent-terracotta)' }}
          >
            Verified Guest Order Status
          </span>
          <h1 className="font-serif-editorial text-3xl sm:text-5xl font-bold mt-0.5">
            Track Your Order
          </h1>
          <p className="text-xs sm:text-sm mt-1.5" style={{ color: 'var(--text-secondary)' }}>
            Enter your tracking code and the last 4 digits of your checkout phone number to view
            live kitchen progress.
          </p>
        </div>

        {/* Verified Two-Field Lookup Form */}
        <form
          onSubmit={handleSubmit}
          className="atelier-card p-5 sm:p-6 mb-6"
          aria-label="Track order verification form"
        >
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-6">
              <label
                htmlFor="track-code-input"
                className="block text-xs font-bold mb-1.5"
                style={{ color: 'var(--text-primary)' }}
              >
                Tracking Code
              </label>
              <input
                id="track-code-input"
                name="code"
                type="text"
                autoComplete="off"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                placeholder="e.g. BD-7K3Q9X"
                aria-describedby="track-order-hint"
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border text-sm uppercase tracking-wider font-semibold"
                style={{
                  backgroundColor: '#fff',
                  borderColor: 'var(--border-card)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>

            <div className="sm:col-span-3">
              <label
                htmlFor="track-phone4-input"
                className="block text-xs font-bold mb-1.5"
                style={{ color: 'var(--text-primary)' }}
              >
                Phone Last 4 Digits
              </label>
              <input
                ref={phoneLast4Ref}
                id="track-phone4-input"
                name="phoneLast4"
                type="text"
                inputMode="numeric"
                maxLength={4}
                autoComplete="off"
                value={phoneLast4Input}
                onChange={(e) =>
                  setPhoneLast4Input(e.target.value.replace(/\D/g, '').slice(0, 4))
                }
                placeholder="e.g. 4567"
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border text-sm tracking-widest font-bold text-center"
                style={{
                  backgroundColor: '#fff',
                  borderColor: 'var(--border-card)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>

            <div className="sm:col-span-3">
              <button
                type="submit"
                disabled={loading}
                className="btn-primary-atelier w-full min-h-[44px] px-5 py-2.5 text-sm inline-flex items-center justify-center cursor-pointer disabled:opacity-60"
              >
                {loading ? 'Checking…' : 'Track Order'}
              </button>
            </div>
          </div>

          <p
            id="track-order-hint"
            className="text-xs mt-2"
            style={{ color: 'var(--text-muted)' }}
          >
            Your tracking code (e.g. <strong>BD-7K3Q9X</strong>) is printed on your invoice or
            confirmation page.
          </p>

          {ordersHistory.length > 0 && (
            <div
              className="mt-4 pt-3.5 border-t flex flex-wrap items-center gap-2"
              style={{ borderColor: 'var(--border-light)' }}
            >
              <span className="text-[11px] font-bold" style={{ color: 'var(--text-secondary)' }}>
                Saved on this device:
              </span>
              {ordersHistory.slice(0, 5).map((entry) => (
                <div
                  key={entry.trackingCode}
                  className="inline-flex items-center rounded-full border overflow-hidden"
                  style={{
                    backgroundColor:
                      trackedOrder?.trackingCode === entry.trackingCode
                        ? 'var(--bg-card-selected)'
                        : 'var(--bg-pill)',
                    borderColor:
                      trackedOrder?.trackingCode === entry.trackingCode
                        ? 'var(--border-selected)'
                        : 'var(--border-card)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => handleQuickPick(entry.trackingCode)}
                    className="min-h-[44px] sm:min-h-[34px] pl-3 pr-2 py-1 text-[11px] font-bold cursor-pointer"
                    style={{ color: 'var(--accent-brown)' }}
                  >
                    {entry.trackingCode}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      removeOrderFromDevice(entry.trackingCode)
                      showToast(`Removed ${entry.trackingCode} from this device.`)
                    }}
                    aria-label={`Remove ${entry.trackingCode} from this device`}
                    title="Remove from this device"
                    className="min-h-[44px] sm:min-h-[34px] min-w-[36px] px-2 text-xs font-bold cursor-pointer hover:bg-[#f7d8c9]"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          )}

          {legacyUrlWarning && !trackedOrder && (
            <div
              role="note"
              className="mt-4 px-4 py-3 rounded-xl border text-xs"
              style={{
                backgroundColor: '#fef7ea',
                borderColor: '#f3d7a4',
                color: '#92400e',
              }}
            >
              It looks like you opened or entered an older order/QR format. Please enter the new{' '}
              <strong>BD-XXXXXX</strong> tracking code printed on your latest Baker&rsquo;s Den
              invoice.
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

        {/* Loading Skeleton */}
        {loading && !trackedOrder && (
          <div className="atelier-card p-8 text-center" aria-live="polite">
            <p className="font-serif-editorial text-2xl font-bold animate-pulse">
              Verifying and loading your order&hellip;
            </p>
          </div>
        )}

        {/* Retention Expired (> 30 days after delivery) */}
        {trackedOrder?.retentionExpired && (
          <section className="atelier-card p-6 sm:p-8 text-center space-y-3">
            <span
              className="inline-block px-3.5 py-1 rounded-full text-xs font-bold"
              style={{ backgroundColor: 'var(--success-bg)', color: 'var(--success-color)' }}
            >
              Delivered
            </span>
            <h2 className="font-serif-editorial text-3xl font-bold">
              {trackedOrder.trackingCode}
            </h2>
            <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
              This order was delivered on{' '}
              <strong>{formatDateNpt(trackedOrder.deliveredAt)} NPT</strong>. Detailed item and
              delivery information is automatically archived after{' '}
              {trackedOrder.retentionDays || 30} days for customer privacy.
            </p>
            <div className="pt-2">
              <Link
                to="/contact"
                className="btn-pill-toggle min-h-[44px] px-5 py-2.5 text-xs font-bold border inline-flex items-center justify-center"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--border-selected)',
                  color: 'var(--accent-brown)',
                }}
              >
                Need help? Contact us &rarr;
              </Link>
            </div>
          </section>
        )}

        {/* Full Live Tracking View */}
        {trackedOrder && !trackedOrder.retentionExpired && (
          <div className="space-y-6">
            {/* Header Card */}
            <section className="atelier-card p-5 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <span
                      className="inline-block px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider"
                      style={{
                        backgroundColor: isCancelled ? '#fdf2f2' : 'var(--bg-pill)',
                        color: isCancelled ? 'var(--error-color)' : 'var(--accent-brown)',
                      }}
                    >
                      Order: {trackedOrder.orderStatus}
                    </span>
                    <span
                      className="inline-block px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider"
                      style={{
                        backgroundColor:
                          trackedOrder.payment?.status === 'Paid'
                            ? 'var(--success-bg)'
                            : trackedOrder.payment?.status === 'Failed'
                              ? '#fdf2f2'
                              : '#fef7ea',
                        color:
                          trackedOrder.payment?.status === 'Paid'
                            ? 'var(--success-color)'
                            : trackedOrder.payment?.status === 'Failed'
                              ? 'var(--error-color)'
                              : '#92400e',
                      }}
                    >
                      Payment: {trackedOrder.payment?.status || 'Pay at Handover'}
                    </span>
                  </div>

                  <h2 className="font-serif-editorial text-2xl sm:text-3xl font-bold break-all">
                    {trackedOrder.trackingCode}
                  </h2>
                  <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                    Ordered on {formatDateNpt(trackedOrder.createdAt)} NPT
                  </p>
                  {!isTerminalOrderStatus(trackedOrder.orderStatus) && (
                    <p className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>
                      {refreshing
                        ? 'Refreshing live status…'
                        : `Auto-updates every 30s while this tab is active${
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
                    onClick={handleCopyCode}
                    className="btn-pill-toggle min-h-[44px] px-3.5 py-2 text-xs font-bold border inline-flex items-center justify-center cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-card)',
                      borderColor: 'var(--border-selected)',
                      color: 'var(--accent-brown)',
                    }}
                  >
                    Copy Code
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
                  {trackedOrder.orderStatus === 'Delivered' && (
                    <button
                      type="button"
                      onClick={handleReorder}
                      className="btn-pill-toggle min-h-[44px] px-4 py-2 text-xs font-bold border inline-flex items-center justify-center cursor-pointer"
                      style={{
                        backgroundColor: 'var(--bg-pill)',
                        borderColor: 'var(--border-selected)',
                        color: 'var(--accent-brown)',
                      }}
                    >
                      ↻ Reorder
                    </button>
                  )}
                </div>
              </div>

              {estimatedReadyText && !isCancelled && trackedOrder.orderStatus !== 'Delivered' && (
                <div
                  className="px-4 py-3 rounded-2xl border text-xs font-semibold flex items-center gap-2"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-selected)',
                    color: 'var(--accent-brown)',
                  }}
                >
                  <span aria-hidden="true">🕒</span>
                  <span>
                    Estimated ready: <strong>{estimatedReadyText}</strong> (Nepal Time)
                  </span>
                </div>
              )}

              {trackedOrder.payment?.status === 'Failed' && (
                <div
                  role="alert"
                  className="px-4 py-3 rounded-2xl border text-xs font-semibold"
                  style={{
                    backgroundColor: '#fdf2f2',
                    borderColor: '#f1c4c4',
                    color: 'var(--error-color)',
                  }}
                >
                  Payment is currently marked as Failed. Please settle at handover or contact our
                  bakery desk if you believe this is an error.
                </div>
              )}

              {reorderNote && (
                <div
                  role="status"
                  className="px-4 py-3 rounded-2xl border text-xs font-semibold"
                  style={{
                    backgroundColor: '#fef7ea',
                    borderColor: '#f3d7a4',
                    color: '#92400e',
                  }}
                >
                  {reorderNote}{' '}
                  <Link to="/cart" className="underline font-bold">
                    View Bag &rarr;
                  </Link>
                </div>
              )}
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
                    {trackedOrder.delivery?.areaSummary || '—'}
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
                          item.lineTotal ?? Number(item.price || 0) * Number(item.quantity || 1)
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
