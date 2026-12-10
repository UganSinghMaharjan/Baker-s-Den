import { useState } from 'react'
import { Link, useParams, useLocation } from 'react-router-dom'
import { useShop } from '../context/ShopContext'
import { BRAND_CONTACT } from '../data/siteContent'
import api, {
  downloadOrderInvoicePdf,
  copyTextToClipboard,
  getTrackUrl,
} from '../services/api'
import { buildCustomerWhatsAppTrackingUrl } from '../config/trackingConfig'
import Footer from '../components/Footer'

const CONFETTI_PIECES = [
  { left: '12%', delay: '0s', symbol: '✦', color: '#8c5338' },
  { left: '24%', delay: '0.2s', symbol: '♥', color: '#d97706' },
  { left: '38%', delay: '0.4s', symbol: '✦', color: '#4f2e1b' },
  { left: '52%', delay: '0.1s', symbol: '★', color: '#8c5338' },
  { left: '66%', delay: '0.3s', symbol: '✦', color: '#2e5a36' },
  { left: '78%', delay: '0.5s', symbol: '♥', color: '#8c5338' },
  { left: '89%', delay: '0.15s', symbol: '✦', color: '#d97706' },
]

const escapeHtml = (val) =>
  String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

function buildMobileInvoiceHtml(order, trackingCode) {
  const deliveryAddr =
    order.delivery?.method === 'pickup'
      ? "Baker's Den Studio, Baluwatar, Kathmandu"
      : order.delivery?.areaSummary ||
        `${order.delivery?.addressLine1 || ''}${
          order.delivery?.area ? `, ${order.delivery.area}` : ''
        }, ${order.delivery?.city || 'Kathmandu'} ${order.delivery?.postalCode || ''}`

  const couponCode = order.couponCode || order.coupon?.code || ''
  const discountAmt = Number(
    order.discountAmount || order.coupon?.discountAmount || order.totals?.discount || 0
  )

  const itemsHtml = (order.items || [])
    .map(
      (item) => `
      <tr>
        <td style="padding:8px 0;border-bottom:1px solid #f0dfd6;">
          <strong>${escapeHtml(item.name)}</strong>
          ${
            item.weight
              ? `<div style="font-size:11px;color:#987b6c;">${escapeHtml(item.weight)}</div>`
              : ''
          }
        </td>
        <td style="padding:8px 6px;text-align:center;border-bottom:1px solid #f0dfd6;">${Number(item.quantity)}</td>
        <td style="padding:8px 0;text-align:right;font-weight:700;border-bottom:1px solid #f0dfd6;">
          ${
            order.gift?.hidePrices
              ? 'Gift'
              : `₹${Number(item.lineTotal || item.price * item.quantity).toLocaleString('en-IN')}`
          }
        </td>
      </tr>`
    )
    .join('')

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>Baker's Den Invoice - ${escapeHtml(trackingCode)}</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; padding: 16px; background: #fff8f5; color: #3b2115; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }
    .sheet { max-width: 420px; margin: 0 auto; background: #ffffff; border: 1px solid #eddcd2; border-radius: 18px; padding: 18px; }
    .badge { display:inline-block; background:#fceee6; color:#4f2e1b; font-size:11px; font-weight:700; padding:4px 10px; border-radius:999px; }
    .box { background:#fdf5f0; border:1px solid #f0dfd6; border-radius:12px; padding:10px 12px; margin-bottom:10px; font-size:12px; }
    .lbl { font-size:10px; text-transform:uppercase; letter-spacing:0.06em; color:#987b6c; font-weight:700; margin-bottom:3px; }
    table { width:100%; border-collapse:collapse; font-size:12px; margin:10px 0; }
    .row { display:flex; justify-content:space-between; font-size:12px; margin-bottom:5px; }
    .total { display:flex; justify-content:space-between; border-top:1px solid #f0dfd6; padding-top:8px; margin-top:8px; font-size:16px; font-weight:800; }
  </style>
</head>
<body>
  <div class="sheet">
    <div style="text-align:center;border-bottom:1px solid #f0dfd6;padding-bottom:12px;margin-bottom:12px;">
      <h1 style="margin:0 0 2px;font-size:22px;color:#4f2e1b;">Baker's Den Invoice</h1>
      <div style="font-size:11px;color:#6e5244;">Baluwatar, Kathmandu • 01-4511886, 01-4516560</div>
      <div style="margin-top:8px;"><span class="badge">Tracking Code: ${escapeHtml(trackingCode)} • ${escapeHtml(order.payment?.status || 'Confirmed')}</span></div>
    </div>
    <div class="box">
      <div class="lbl">Customer &amp; Delivery</div>
      <div><strong>${escapeHtml(order.customer?.name || 'Guest')}</strong> (${escapeHtml(order.customer?.phone || order.customer?.maskedPhone || '')})</div>
      <div style="margin-top:2px;color:#6e5244;">${escapeHtml(deliveryAddr)}</div>
      <div style="margin-top:4px;color:#4f2e1b;"><strong>Handover:</strong> ${escapeHtml(order.delivery?.date || '')} • ${escapeHtml(order.delivery?.slot || '')}</div>
    </div>
    <table>
      <thead>
        <tr style="border-bottom:1px solid #eddcd2;color:#987b6c;text-align:left;font-size:11px;">
          <th style="padding-bottom:6px;">Item</th>
          <th style="padding-bottom:6px;text-align:center;">Qty</th>
          <th style="padding-bottom:6px;text-align:right;">Total</th>
        </tr>
      </thead>
      <tbody>${itemsHtml}</tbody>
    </table>
    <div style="padding-top:8px;border-top:1px solid #f0dfd6;">
      <div class="row"><span>Subtotal</span><span>₹${Number(order.totals?.subtotal || 0).toLocaleString('en-IN')}</span></div>
      <div class="row"><span>Delivery Fee</span><span>${Number(order.totals?.deliveryFee || 0) === 0 ? 'FREE' : `₹${Number(order.totals?.deliveryFee).toLocaleString('en-IN')}`}</span></div>
      ${couponCode && discountAmt > 0 ? `<div class="row" style="color:#2e5a36;font-weight:700;"><span>Coupon (${escapeHtml(couponCode)})</span><span>-₹${discountAmt.toLocaleString('en-IN')}</span></div>` : ''}
      <div class="row"><span>GST (5%)</span><span>₹${Number(order.totals?.tax || 0).toLocaleString('en-IN')}</span></div>
      <div class="total"><span>Grand Total</span><span>₹${Number(order.totals?.grandTotal || 0).toLocaleString('en-IN')}</span></div>
    </div>
    <p style="margin:12px 0 0;text-align:center;font-size:11px;color:#987b6c;">Please present this invoice during delivery or store pickup.</p>
  </div>
</body>
</html>`
}

export default function OrderSuccess() {
  const { orderId: routeTrackingCode } = useParams()
  const location = useLocation()
  const { showToast } = useShop()

  const initialReceipt = location.state?.orderReceipt || location.state?.order || null
  const [order, setOrder] = useState(initialReceipt)
  const [phoneLast4, setPhoneLast4] = useState(() => location.state?.phoneLast4 || '')
  const [unlockPhone4, setUnlockPhone4] = useState('')
  const [unlockError, setUnlockError] = useState('')
  const [unlockLoading, setUnlockLoading] = useState(false)
  const [downloadingPdf, setDownloadingPdf] = useState(false)

  const trackingCode = String(
    order?.trackingCode || order?.trackingId || routeTrackingCode || ''
  )
    .trim()
    .toUpperCase()

  const handleUnlockReceipt = async (e) => {
    e.preventDefault()
    const clean4 = unlockPhone4.replace(/\D/g, '')
    if (!/^\d{4}$/.test(clean4)) {
      setUnlockError('Enter the last 4 digits of the phone number used for this order.')
      return
    }
    setUnlockLoading(true)
    setUnlockError('')
    try {
      const res = await api.post('/orders/track', {
        code: trackingCode,
        phoneLast4: clean4,
      })
      if (res.data?.order) {
        setOrder(res.data.order)
        setPhoneLast4(clean4)
      }
    } catch (err) {
      setUnlockError(
        err.response?.data?.message ||
          "We couldn't find an order with those details. Please check your invoice."
      )
    } finally {
      setUnlockLoading(false)
    }
  }

  // After a page reload without router state, ask for phone last-4 instead of exposing full PII from localStorage
  if (!order) {
    return (
      <div className="min-h-screen flex flex-col">
        <main className="flex-1 max-w-xl mx-auto px-4 py-14 text-center">
          <div className="atelier-card p-6 sm:p-10 space-y-4">
            <h1 className="font-serif-editorial text-3xl font-bold">
              Verify to View Your Receipt
            </h1>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              For your privacy, receipts are not stored in browser storage. Enter the last 4 digits
              of your phone number to load receipt <strong>{trackingCode}</strong>.
            </p>
            <form onSubmit={handleUnlockReceipt} className="space-y-3 text-left max-w-xs mx-auto">
              <div>
                <label
                  htmlFor="receipt-phone4"
                  className="block text-xs font-bold mb-1"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Last 4 Digits of Phone
                </label>
                <input
                  id="receipt-phone4"
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  value={unlockPhone4}
                  onChange={(e) => setUnlockPhone4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="e.g. 4567"
                  className="w-full min-h-[44px] px-4 py-2 rounded-xl border text-sm font-bold tracking-widest text-center bg-white"
                  style={{ borderColor: 'var(--border-card)' }}
                />
              </div>
              {unlockError && (
                <p role="alert" className="text-xs font-semibold" style={{ color: 'var(--error-color)' }}>
                  {unlockError}
                </p>
              )}
              <button
                type="submit"
                disabled={unlockLoading}
                className="btn-primary-atelier w-full min-h-[44px] py-2.5 text-xs cursor-pointer disabled:opacity-60"
              >
                {unlockLoading ? 'Verifying…' : 'Load Receipt & Invoice'}
              </button>
            </form>
            <div className="pt-2 flex flex-col sm:flex-row justify-center gap-3">
              <Link
                to={`/track?id=${encodeURIComponent(trackingCode)}`}
                className="btn-pill-toggle min-h-[44px] px-5 py-2.5 text-xs font-semibold border inline-flex items-center justify-center"
                style={{ borderColor: 'var(--border-selected)', color: 'var(--accent-brown)' }}
              >
                Go to Track Order
              </Link>
              <Link
                to="/shop"
                className="btn-pill-toggle min-h-[44px] px-5 py-2.5 text-xs border inline-flex items-center justify-center"
                style={{ borderColor: 'var(--border-card)' }}
              >
                Back to Shop
              </Link>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    )
  }

  const trackUrl = getTrackUrl(trackingCode)
  const customerWaShareUrl = buildCustomerWhatsAppTrackingUrl({
    trackingCode,
    trackUrl,
  })

  const itemsList = (order.items || []).map((i) => `${i.quantity}x ${i.name}`).join(', ')
  const summaryText =
    `Hello Baker's Den Atelier! Tracking Code ${trackingCode}:\n` +
    `• Items: ${itemsList}\n` +
    `• Total: ₹${Number(order.totals?.grandTotal || 0).toLocaleString('en-IN')} (${order.payment?.status || 'Confirmed'})\n` +
    `• Fulfillment: ${order.delivery?.method === 'pickup' ? 'Store Pickup' : 'Chilled Van Delivery'} on ${order.delivery?.date || ''} (${order.delivery?.slot || ''})\n` +
    `• Track Live: ${trackUrl}`

  const whatsappUrl = `https://wa.me/${BRAND_CONTACT.whatsappNumber}?text=${encodeURIComponent(
    summaryText
  )}`
  const mailtoUrl = `mailto:${BRAND_CONTACT.email}?subject=${encodeURIComponent(
    `Order Confirmation ${trackingCode} — Baker's Den`
  )}&body=${encodeURIComponent(summaryText)}`

  const handleDownloadMobileInvoice = () => {
    const html = buildMobileInvoiceHtml(order, trackingCode)
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `BakersDen-Invoice-${trackingCode}.html`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const handleDownloadServerPdf = async () => {
    if (order.isOfflineFallback) {
      handleDownloadMobileInvoice()
      showToast('Order was saved offline—downloaded Mobile Receipt instead.')
      return
    }
    if (!/^\d{4}$/.test(phoneLast4)) {
      showToast('Please verify your 4-digit phone suffix on Track Order to download the PDF.')
      return
    }
    setDownloadingPdf(true)
    try {
      await downloadOrderInvoicePdf(trackingCode, { phoneLast4 })
      showToast('Invoice PDF downloaded.')
    } catch (err) {
      showToast(
        err.message || 'Server PDF unavailable offline. Use Print / Save 1-Page PDF instead.'
      )
    } finally {
      setDownloadingPdf(false)
    }
  }

  const handleCopyTrackCode = async () => {
    const ok = await copyTextToClipboard(trackingCode)
    showToast(ok ? 'Tracking code copied!' : 'Unable to copy tracking code.')
  }

  const handleCopyTrackLink = async () => {
    const ok = await copyTextToClipboard(trackUrl)
    showToast(ok ? 'Tracking link copied!' : 'Unable to copy tracking link.')
  }

  return (
    <div className="min-h-screen flex flex-col">
      <main className="flex-1 max-w-[1000px] print:max-w-[440px] w-full mx-auto px-4 sm:px-6 lg:px-10 print:px-0 pt-6 sm:pt-10 print:pt-0 pb-16 print:pb-0">
        {/* Confetti / Celebratory Hero Card (Hidden when printing 1-page invoice) */}
        <section
          className="relative atelier-card overflow-hidden p-6 sm:p-10 text-center mb-8 print:hidden"
          style={{
            background:
              'linear-gradient(135deg, rgba(239, 248, 241, 0.96) 0%, rgba(255, 248, 245, 0.96) 100%)',
            borderColor: '#b7dec0',
          }}
        >
          <div
            className="pointer-events-none absolute inset-x-0 top-2 flex justify-around opacity-75 print:hidden"
            aria-hidden="true"
          >
            {CONFETTI_PIECES.map((piece, idx) => (
              <span
                key={idx}
                className="text-base sm:text-lg animate-bounce"
                style={{
                  color: piece.color,
                  animationDelay: piece.delay,
                  animationDuration: '2.2s',
                }}
              >
                {piece.symbol}
              </span>
            ))}
          </div>

          <div
            className="w-14 h-14 rounded-full mx-auto mb-3 flex items-center justify-center text-2xl font-bold shadow-sm"
            style={{
              backgroundColor: 'var(--success-color)',
              color: '#fff',
            }}
            aria-hidden="true"
          >
            ✓
          </div>

          <span
            className="inline-block px-3 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-widest mb-2"
            style={{
              backgroundColor: '#d9f0df',
              color: 'var(--success-color)',
            }}
          >
            Order Confirmed • {order.orderStatus}
          </span>

          <h1 className="font-serif-editorial text-3xl sm:text-5xl font-bold mb-2">
            Thank you, {order.customer?.name || 'Guest'}!
          </h1>

          <p
            className="text-xs sm:text-sm max-w-lg mx-auto mb-3"
            style={{ color: 'var(--text-secondary)' }}
          >
            Your tracking code is <strong>{trackingCode}</strong>. Every item is baked fresh for your{' '}
            <strong>
              {order.delivery?.date} ({order.delivery?.slot})
            </strong>{' '}
            handover window.
          </p>

          <div
            className="inline-flex flex-wrap items-center justify-center gap-2 px-5 py-2 rounded-full border mb-4 text-xs"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-selected)',
            }}
          >
            <span style={{ color: 'var(--text-muted)' }}>Tracking Code:</span>
            <strong className="font-bold text-sm tracking-wider" style={{ color: 'var(--accent-brown)' }}>
              {trackingCode}
            </strong>
          </div>

          <div
            className="max-w-lg mx-auto mb-5 px-4 py-3 rounded-2xl border text-xs leading-relaxed text-left flex items-start gap-2.5"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-selected)',
              color: 'var(--text-primary)',
            }}
          >
            <span aria-hidden="true" className="text-sm shrink-0">
              📄
            </span>
            <p>
              <strong>Important for Delivery &amp; Pickup:</strong> Download your PDF invoice or send
              your tracking link to WhatsApp below—you&rsquo;ll use this tracking code plus the last
              4 digits of your phone to check live updates anytime.
            </p>
          </div>

          {order.isOfflineFallback && (
            <div
              role="status"
              className="max-w-lg mx-auto mb-5 px-4 py-3 rounded-2xl border text-xs leading-relaxed text-left"
              style={{
                backgroundColor: '#fef7ea',
                borderColor: '#f3d7a4',
                color: '#92400e',
              }}
            >
              <strong>Saved Offline on This Device:</strong> Our server could not be reached when
              placing this order, so please keep the Mobile HTML Receipt or Print 1-Page PDF
              below.
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-center gap-2.5 print:hidden">
            <Link
              to={`/track?id=${encodeURIComponent(trackingCode)}`}
              className="btn-primary-atelier min-h-[44px] px-5 py-2.5 text-xs inline-flex items-center justify-center gap-1.5"
            >
              <span>Track Order</span>
              <span aria-hidden="true">&rarr;</span>
            </Link>

            <a
              href={customerWaShareUrl}
              target="_blank"
              rel="noreferrer"
              className="btn-pill-toggle min-h-[44px] px-5 py-2.5 text-xs font-bold border inline-flex items-center justify-center gap-1.5"
              style={{
                backgroundColor: '#e9f7ed',
                borderColor: '#9dd6ae',
                color: '#1f5130',
              }}
            >
              <span>💬 Send my tracking link to WhatsApp</span>
            </a>

            <button
              type="button"
              onClick={handleDownloadServerPdf}
              disabled={downloadingPdf}
              className="btn-pill-toggle min-h-[44px] px-5 py-2.5 text-xs font-bold border inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              style={{
                backgroundColor: 'var(--bg-pill)',
                borderColor: 'var(--border-selected)',
                color: 'var(--accent-brown)',
              }}
            >
              <span>{downloadingPdf ? 'Generating PDF…' : '⬇ Download Invoice (PDF)'}</span>
            </button>

            <button
              type="button"
              onClick={handleCopyTrackCode}
              className="btn-pill-toggle min-h-[44px] px-4 py-2.5 text-xs font-bold border inline-flex items-center justify-center gap-1.5 cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-selected)',
                color: 'var(--accent-brown)',
              }}
            >
              <span>Copy Tracking Code</span>
            </button>

            <button
              type="button"
              onClick={handleCopyTrackLink}
              className="btn-pill-toggle min-h-[44px] px-4 py-2.5 text-xs font-bold border inline-flex items-center justify-center gap-1.5 cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-selected)',
                color: 'var(--accent-brown)',
              }}
            >
              <span>Copy Tracking Link</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadMobileInvoice}
              className="btn-pill-toggle min-h-[44px] px-4 py-2.5 text-xs font-semibold border inline-flex items-center justify-center gap-1.5 cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-card)',
                color: 'var(--text-primary)',
              }}
            >
              <span>Mobile HTML Receipt</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="btn-pill-toggle min-h-[44px] px-4 py-2.5 text-xs font-semibold border inline-flex items-center justify-center gap-1.5 cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-card)',
                color: 'var(--text-primary)',
              }}
            >
              <span>🖨 Print / 1-Page PDF</span>
            </button>

            <Link
              to="/shop"
              className="btn-pill-toggle min-h-[44px] px-5 py-2.5 text-xs font-semibold border inline-flex items-center justify-center"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-card)',
                color: 'var(--text-primary)',
              }}
            >
              Continue Shopping
            </Link>
          </div>
        </section>

        {/* Print-Friendly Invoice Summary Card */}
        <section
          aria-labelledby="invoice-heading"
          className="atelier-card p-6 sm:p-10 print:p-4 space-y-6 print:space-y-3 print:rounded-2xl"
        >
          <div
            className="flex flex-col sm:flex-row print:flex-col sm:items-center print:items-start justify-between gap-4 print:gap-2 pb-5 print:pb-3 border-b"
            style={{ borderColor: 'var(--border-light)' }}
          >
            <div className="flex items-center gap-3">
              <img
                src="/logo.png"
                alt="Baker's Den Logo"
                className="w-12 h-12 rounded-full object-contain"
              />
              <div>
                <h2
                  id="invoice-heading"
                  className="font-serif-editorial text-2xl font-bold"
                >
                  Baker&rsquo;s Den Tax Invoice &amp; Summary
                </h2>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Baluwatar, Kathmandu • 01-4511886, 01-4516560
                </p>
              </div>
            </div>

            <div className="sm:text-right print:text-left text-xs">
              <p className="font-bold text-sm" style={{ color: 'var(--accent-brown)' }}>
                Tracking Code: {trackingCode}
              </p>
              <p style={{ color: 'var(--text-muted)' }}>
                Placed:{' '}
                {order.createdAt
                  ? new Date(order.createdAt).toLocaleString('en-IN', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })
                  : 'Just now'}
              </p>
              <span
                className="inline-block mt-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold"
                style={{
                  backgroundColor:
                    order.payment?.status === 'Paid' ? 'var(--success-bg)' : 'var(--bg-pill)',
                  color:
                    order.payment?.status === 'Paid'
                      ? 'var(--success-color)'
                      : 'var(--accent-brown)',
                }}
              >
                Payment: {order.payment?.status || 'Confirmed'} (
                {String(order.payment?.method || 'cod').toUpperCase()})
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 print:grid-cols-1 gap-4 print:gap-2 text-xs">
            <div
              className="p-4 rounded-2xl border"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-light)',
              }}
            >
              <h3 className="font-bold uppercase tracking-wider text-[10px] mb-1.5" style={{ color: 'var(--text-muted)' }}>
                Billed To
              </h3>
              <p className="font-bold">{order.customer?.name || 'Guest'}</p>
              <p style={{ color: 'var(--text-secondary)' }}>
                {order.customer?.phone || order.customer?.maskedPhone || ''}
              </p>
              {order.customer?.email && (
                <p style={{ color: 'var(--text-secondary)' }}>{order.customer.email}</p>
              )}
            </div>

            <div
              className="p-4 rounded-2xl border"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-light)',
              }}
            >
              <h3 className="font-bold uppercase tracking-wider text-[10px] mb-1.5" style={{ color: 'var(--text-muted)' }}>
                {order.delivery?.method === 'pickup' ? 'Store Pickup' : 'Delivery Address'}
              </h3>
              {order.delivery?.method === 'pickup' ? (
                <p className="font-semibold">
                  Baker&rsquo;s Den Studio, Baluwatar, Kathmandu
                </p>
              ) : order.delivery?.areaSummary ? (
                <p className="font-semibold">{order.delivery.areaSummary}</p>
              ) : (
                <p className="font-semibold">
                  {order.delivery?.addressLine1}
                  {order.delivery?.area ? `, ${order.delivery.area}` : ''},{' '}
                  {order.delivery?.city} {order.delivery?.postalCode}
                </p>
              )}
              <p className="mt-1" style={{ color: 'var(--accent-brown)' }}>
                <strong>Slot:</strong> {order.delivery?.date} • {order.delivery?.slot}
              </p>
            </div>

            <div
              className="p-4 rounded-2xl border"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-light)',
              }}
            >
              <h3 className="font-bold uppercase tracking-wider text-[10px] mb-1.5" style={{ color: 'var(--text-muted)' }}>
                Payment &amp; Gift Info
              </h3>
              <p>
                <strong>Method:</strong> {String(order.payment?.method || 'cod').toUpperCase()}
              </p>
              {order.payment?.transactionId && (
                <p style={{ color: 'var(--text-secondary)' }}>
                  <strong>Ref:</strong> {order.payment.transactionId}
                </p>
              )}
              {(order.couponCode || order.coupon?.code) && (
                <p className="mt-1 font-semibold" style={{ color: 'var(--success-color)' }}>
                  ✦ Coupon {order.couponCode || order.coupon?.code} (&minus;₹
                  {Number(
                    order.discountAmount ||
                      order.coupon?.discountAmount ||
                      order.totals?.discount ||
                      0
                  ).toLocaleString('en-IN')}
                  )
                </p>
              )}
              {order.gift?.isGift ? (
                <p className="mt-1" style={{ color: 'var(--accent-terracotta)' }}>
                  🎁 Gift for <strong>{order.gift.recipientName}</strong>
                </p>
              ) : (
                <p className="mt-1" style={{ color: 'var(--text-muted)' }}>
                  Standard packaging
                </p>
              )}
            </div>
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
                  <th className="py-2.5 font-semibold">Bakery Creation</th>
                  <th className="py-2.5 font-semibold text-center">Qty</th>
                  <th className="py-2.5 font-semibold text-right">Unit Price</th>
                  <th className="py-2.5 font-semibold text-right">Line Total</th>
                </tr>
              </thead>
              <tbody>
                {(order.items || []).map((item, idx) => (
                  <tr
                    key={item.id || idx}
                    className="border-b"
                    style={{ borderColor: 'var(--border-light)' }}
                  >
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-3">
                        {item.image && (
                          <img
                            src={item.image}
                            alt={item.name}
                            className="w-10 h-10 rounded-lg object-cover print:hidden"
                          />
                        )}
                        <div>
                          <p className="font-bold">{item.name}</p>
                          {item.weight && (
                            <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                              {item.weight}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 text-center font-semibold">{item.quantity}</td>
                    <td className="py-3 text-right">
                      {order.gift?.hidePrices
                        ? 'Gift'
                        : `₹${Number(item.price || 0).toLocaleString('en-IN')}`}
                    </td>
                    <td className="py-3 text-right font-bold">
                      {order.gift?.hidePrices
                        ? 'Gift'
                        : `₹${Number(item.lineTotal || item.price * item.quantity || 0).toLocaleString('en-IN')}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col sm:flex-row print:flex-col sm:items-end justify-between gap-6 pt-2">
            <div className="space-y-2 print:hidden">
              <p className="text-xs font-bold">Send Order Summary to Bakery Concierge:</p>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-primary-atelier min-h-[44px] px-4 py-2 text-xs inline-flex items-center gap-1.5"
                >
                  <span>💬 Send via WhatsApp</span>
                </a>
                <a
                  href={mailtoUrl}
                  className="btn-pill-toggle min-h-[44px] px-4 py-2 text-xs border inline-flex items-center justify-center gap-1.5"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--border-selected)',
                  }}
                >
                  <span>✉ Email Receipt Copy</span>
                </a>
              </div>
            </div>

            <dl className="w-full sm:w-64 print:w-full space-y-2 print:space-y-1 text-xs">
              <div className="flex justify-between">
                <dt style={{ color: 'var(--text-muted)' }}>Subtotal</dt>
                <dd className="font-semibold">
                  ₹{Number(order.totals?.subtotal || 0).toLocaleString('en-IN')}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt style={{ color: 'var(--text-muted)' }}>Delivery Fee</dt>
                <dd className="font-semibold">
                  {Number(order.totals?.deliveryFee || 0) === 0
                    ? 'FREE'
                    : `₹${Number(order.totals?.deliveryFee).toLocaleString('en-IN')}`}
                </dd>
              </div>
              {Number(order.totals?.discount || 0) > 0 && (
                <div
                  className="flex justify-between"
                  style={{ color: 'var(--success-color)' }}
                >
                  <dt>Coupon ({order.couponCode || order.coupon?.code})</dt>
                  <dd className="font-bold">
                    &minus;₹{Number(order.totals.discount).toLocaleString('en-IN')}
                  </dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt style={{ color: 'var(--text-muted)' }}>GST (5%)</dt>
                <dd className="font-semibold">
                  ₹{Number(order.totals?.tax || 0).toLocaleString('en-IN')}
                </dd>
              </div>
              <div
                className="pt-2.5 border-t flex items-baseline justify-between"
                style={{ borderColor: 'var(--border-light)' }}
              >
                <dt className="text-sm font-bold">Grand Total</dt>
                <dd className="font-serif-editorial text-2xl font-bold">
                  ₹{Number(order.totals?.grandTotal || 0).toLocaleString('en-IN')}
                </dd>
              </div>
            </dl>
          </div>
        </section>
      </main>

      <div className="print:hidden">
        <Footer />
      </div>
    </div>
  )
}
