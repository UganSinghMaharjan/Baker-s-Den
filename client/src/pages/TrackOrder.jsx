import { useState, useEffect } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import axios from 'axios'
import { useShop } from '../context/ShopContext'
import Footer from '../components/Footer'

const TIMELINE_STEPS = [
  {
    status: 'Placed',
    title: 'Order Placed',
    desc: 'Order received at Baker’s Den Hearth & Atelier.',
  },
  {
    status: 'Confirmed',
    title: 'Confirmed',
    desc: 'Payment or handover verified and oven slot reserved.',
  },
  {
    status: 'Baking',
    title: 'In the Hearth (Baking & Frosting)',
    desc: 'Slow-baking heirloom sponge and layering fresh compote.',
  },
  {
    status: 'Out for Delivery',
    title: 'Out for Delivery / Ready for Pickup',
    desc: 'Dispatched via chilled van or ready at our Carmichael Road counter.',
  },
  {
    status: 'Delivered',
    title: 'Delivered',
    desc: 'Handed over fresh and ready to celebrate.',
  },
]

export default function TrackOrder() {
  const { ordersHistory } = useShop()
  const [searchParams] = useSearchParams()

  const initialOrderId = searchParams.get('orderId') || ordersHistory[0]?.orderId || ''
  const initialPhone = searchParams.get('phone') || ordersHistory[0]?.customer?.phone || ''

  const [orderIdInput, setOrderIdInput] = useState(initialOrderId)
  const [phoneInput, setPhoneInput] = useState(initialPhone)
  const [matchedOrder, setMatchedOrder] = useState(null)
  const [errorMsg, setErrorMsg] = useState(null)
  const [isSearching, setIsSearching] = useState(false)

  const performLookup = async (targetId, targetPhone) => {
    setErrorMsg(null)
    const cleanId = String(targetId || '').trim().toUpperCase()
    const cleanPhone = String(targetPhone || '').replace(/[\s()-]/g, '')

    if (!cleanId && !cleanPhone) {
      setErrorMsg('Please enter your Order ID (e.g. BD-20260008) or phone number.')
      return
    }

    setIsSearching(true)

    // 1. Check localStorage order history first
    const localMatch = ordersHistory.find((o) => {
      const idMatches = cleanId && o.orderId.toUpperCase() === cleanId
      const oPhone = String(o.customer?.phone || '').replace(/[\s()-]/g, '')
      const phoneMatches =
        cleanPhone && (oPhone.includes(cleanPhone) || cleanPhone.includes(oPhone))
      if (cleanId && cleanPhone) return idMatches || phoneMatches
      return idMatches || phoneMatches
    })

    if (localMatch) {
      setMatchedOrder(localMatch)
      setIsSearching(false)
      return
    }

    // 2. Query backend API if not in localStorage
    const apiBase =
      (import.meta.env && import.meta.env.VITE_API_URL) || 'http://localhost:5000/api'
    try {
      if (cleanId) {
        const res = await axios.get(`${apiBase}/orders/${encodeURIComponent(cleanId)}`, {
          timeout: 2500,
        })
        if (res.data?.order) {
          setMatchedOrder(res.data.order)
          setIsSearching(false)
          return
        }
      }
      if (cleanPhone) {
        const res = await axios.get(
          `${apiBase}/orders?phone=${encodeURIComponent(cleanPhone)}`,
          { timeout: 2500 }
        )
        if (res.data?.orders?.length > 0) {
          setMatchedOrder(res.data.orders[0])
          setIsSearching(false)
          return
        }
      }
    } catch {
      // Not found on server
    }

    setMatchedOrder(null)
    setErrorMsg(
      'No order matched that Order ID or phone number. Try BD-20260008 or select one of your recent orders below.'
    )
    setIsSearching(false)
  }

  useEffect(() => {
    if (initialOrderId) {
      performLookup(initialOrderId, initialPhone)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const currentStageIndex = matchedOrder
    ? Math.max(
        0,
        TIMELINE_STEPS.findIndex((s) => s.status === matchedOrder.orderStatus)
      )
    : -1

  return (
    <div className="min-h-screen flex flex-col">
      <main className="flex-1 max-w-[1100px] w-full mx-auto px-4 sm:px-6 lg:px-10 pt-6 sm:pt-9 pb-16 space-y-8">
        {/* Hero & Lookup Form */}
        <section className="atelier-card p-6 sm:p-10">
          <div className="max-w-2xl mx-auto text-center mb-6">
            <span
              className="text-[11px] font-bold uppercase tracking-widest"
              style={{ color: 'var(--accent-terracotta)' }}
            >
              Live Hearth &amp; Courier Tracker
            </span>
            <h1 className="font-serif-editorial text-3xl sm:text-5xl font-bold mt-1 mb-2">
              Track Your Order
            </h1>
            <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
              Enter your Order ID and phone number to view real-time oven proofing,
              frosting, and chilled van dispatch progress.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              performLookup(orderIdInput, phoneInput)
            }}
            className="max-w-2xl mx-auto grid grid-cols-1 sm:grid-cols-12 gap-3"
          >
            <div className="sm:col-span-5">
              <label htmlFor="track-order-id" className="sr-only">
                Order ID
              </label>
              <input
                id="track-order-id"
                type="text"
                value={orderIdInput}
                onChange={(e) => setOrderIdInput(e.target.value.toUpperCase())}
                placeholder="Order ID (e.g. BD-20260008)"
                className="atelier-input uppercase"
              />
            </div>

            <div className="sm:col-span-5">
              <label htmlFor="track-phone" className="sr-only">
                Phone Number
              </label>
              <input
                id="track-phone"
                type="tel"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="Phone (+91 98204 44190)"
                className="atelier-input"
              />
            </div>

            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={isSearching}
                className="btn-primary-atelier w-full h-full min-h-[44px] px-4 text-xs font-bold cursor-pointer"
              >
                {isSearching ? '...' : 'Track'}
              </button>
            </div>
          </form>

          {/* Quick-Select Chips from Saved Orders */}
          {ordersHistory.length > 0 && (
            <div className="max-w-2xl mx-auto mt-4 flex flex-wrap items-center justify-center gap-2 text-xs">
              <span style={{ color: 'var(--text-muted)' }}>Your recent orders:</span>
              {ordersHistory.slice(0, 4).map((o) => (
                <button
                  key={o.orderId}
                  type="button"
                  onClick={() => {
                    setOrderIdInput(o.orderId)
                    setPhoneInput(o.customer?.phone || '')
                    performLookup(o.orderId, o.customer?.phone || '')
                  }}
                  className="px-3 py-1 rounded-full text-xs font-bold border hover:bg-[#fceee6] cursor-pointer min-h-[44px] sm:min-h-[32px] inline-flex items-center"
                  style={{
                    backgroundColor:
                      matchedOrder?.orderId === o.orderId
                        ? 'var(--accent-brown)'
                        : 'var(--bg-card)',
                    borderColor: 'var(--border-selected)',
                    color:
                      matchedOrder?.orderId === o.orderId
                        ? 'var(--text-on-dark)'
                        : 'var(--accent-brown)',
                  }}
                >
                  {o.orderId}
                </button>
              ))}
            </div>
          )}

          {errorMsg && (
            <p
              role="alert"
              className="text-xs text-center mt-4 font-semibold"
              style={{ color: 'var(--error-color)' }}
            >
              {errorMsg}
            </p>
          )}
        </section>

        {/* Status Timeline Result */}
        {matchedOrder && (
          <section
            aria-label={`Order ${matchedOrder.orderId} Status Timeline`}
            className="atelier-card p-6 sm:p-10 space-y-8"
          >
            <div
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b"
              style={{ borderColor: 'var(--border-light)' }}
            >
              <div>
                <div className="flex items-center gap-2.5 mb-1">
                  <h2 className="font-serif-editorial text-2xl sm:text-3xl font-bold">
                    Order {matchedOrder.orderId}
                  </h2>
                  <span
                    className="px-3 py-0.5 rounded-full text-xs font-bold"
                    style={{
                      backgroundColor: 'var(--success-bg)',
                      color: 'var(--success-color)',
                    }}
                  >
                    {matchedOrder.orderStatus}
                  </span>
                </div>
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  Scheduled for{' '}
                  <strong>
                    {matchedOrder.delivery.date} • {matchedOrder.delivery.slot}
                  </strong>{' '}
                  ({matchedOrder.delivery.method === 'pickup' ? 'Store Pickup' : 'Chilled Van'})
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <Link
                  to={`/order-success/${matchedOrder.orderId}`}
                  className="btn-pill-toggle min-h-[44px] px-4 py-2 text-xs font-semibold border inline-flex items-center justify-center"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--border-selected)',
                  }}
                >
                  View Full Invoice
                </Link>
                <Link
                  to="/orders"
                  className="btn-pill-toggle min-h-[44px] px-4 py-2 text-xs font-semibold border inline-flex items-center justify-center"
                  style={{
                    backgroundColor: 'var(--bg-pill)',
                    borderColor: 'var(--border-card)',
                  }}
                >
                  All Orders
                </Link>
              </div>
            </div>

            {/* 5-Stage Timeline Stepper */}
            <ol className="relative space-y-6 before:content-[''] before:absolute before:top-3 before:bottom-3 before:left-4 before:w-0.5 before:bg-[#e5cfc3]">
              {TIMELINE_STEPS.map((stage, idx) => {
                const isCompleted = idx <= currentStageIndex
                const isCurrent = idx === currentStageIndex
                const historyEntry = matchedOrder.statusHistory?.find(
                  (h) => h.status === stage.status
                )

                return (
                  <li key={stage.status} className="relative flex items-start gap-4 pl-0">
                    <span
                      className="relative z-10 w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 shadow-xs"
                      style={{
                        backgroundColor: isCurrent
                          ? 'var(--accent-brown)'
                          : isCompleted
                            ? 'var(--success-color)'
                            : '#f0dfd6',
                        color: isCompleted ? '#fff' : 'var(--text-muted)',
                      }}
                      aria-hidden="true"
                    >
                      {isCompleted ? '✓' : idx + 1}
                    </span>

                    <div
                      className="flex-1 p-4 rounded-2xl border"
                      style={{
                        backgroundColor: isCurrent
                          ? 'var(--bg-card-selected)'
                          : isCompleted
                            ? 'var(--bg-subtle)'
                            : 'var(--bg-card)',
                        borderColor: isCurrent
                          ? 'var(--border-selected)'
                          : 'var(--border-light)',
                      }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                        <h3 className="font-serif-editorial text-lg font-bold">
                          {stage.title}
                        </h3>
                        {historyEntry?.timestamp && (
                          <span
                            className="text-[11px] font-medium"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            {new Date(historyEntry.timestamp).toLocaleString('en-IN', {
                              dateStyle: 'medium',
                              timeStyle: 'short',
                            })}
                          </span>
                        )}
                      </div>
                      <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                        {historyEntry?.note || stage.desc}
                      </p>
                    </div>
                  </li>
                )
              })}
            </ol>
          </section>
        )}
      </main>
      <Footer />
    </div>
  )
}
