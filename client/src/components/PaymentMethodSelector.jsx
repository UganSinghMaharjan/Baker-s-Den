import { useState } from 'react'
import { Link } from 'react-router-dom'

const PAYMENT_OPTIONS = [
  {
    id: 'cod',
    title: 'Cash on Delivery / Pay at Pickup',
    badge: 'Always Available',
    description:
      'Pay via cash or Fonepay / eSewa QR directly upon chilled van doorstep delivery or at our Baluwatar, Kathmandu pickup desk.',
    requiresOnline: false,
    icon: '₹',
  },
  {
    id: 'upi',
    title: 'eSewa / Fonepay / Mobile Banking QR',
    badge: 'eSewa • Fonepay • Khalti • Banking QR',
    description:
      'Instant digital payment via eSewa, Fonepay QR, Khalti, ConnectIPS, or any Nepal Mobile Banking app.',
    requiresOnline: true,
    icon: '⚡',
  },
  {
    id: 'card',
    title: 'Credit / Debit Card (Gateway Checkout)',
    badge: 'Visa • Mastercard • SCT',
    description:
      'Processed securely inside the encrypted payment gateway modal. We never collect or store raw card numbers on our servers.',
    requiresOnline: true,
    icon: '💳',
  },
]

const QR_PROVIDERS = [
  {
    id: 'esewa',
    name: 'eSewa Wallet / QR',
    accent: '#41a124',
    bg: '#eef9eb',
    merchantId: '9801-BAKERSDEN-ESEWA',
    instruction: 'Open eSewa App → Scan QR or pay to Baker’s Den Atelier',
  },
  {
    id: 'fonepay',
    name: 'Fonepay Instant QR',
    accent: '#c82027',
    bg: '#fdf0f0',
    merchantId: 'FONEPAY-KTM-014511886',
    instruction: 'Scan with any Fonepay-enabled Mobile Banking app or wallet',
  },
  {
    id: 'khalti',
    name: 'Khalti / Banking QR',
    accent: '#5c2d91',
    bg: '#f4effa',
    merchantId: 'KHALTI-BAKERSDEN-KTM',
    instruction: 'Open Khalti, ConnectIPS, or your bank’s mobile app to scan',
  },
]

export default function PaymentMethodSelector({
  selectedMethod,
  onSelectMethod,
  isBackendOnline = true,
  hasRazorpayKey = false,
}) {
  const [activeQrProvider, setActiveQrProvider] = useState('esewa')
  const currentQr =
    QR_PROVIDERS.find((p) => p.id === activeQrProvider) || QR_PROVIDERS[0]

  return (
    <div className="space-y-4">
      {!isBackendOnline && (
        <div
          role="status"
          aria-live="polite"
          className="p-3.5 rounded-2xl border text-xs leading-relaxed"
          style={{
            backgroundColor: '#fef6ee',
            borderColor: '#f0cdb0',
            color: 'var(--text-primary)',
          }}
        >
          <strong>Offline / Local Mode Active:</strong> The backend payment server is
          currently not running, so online gateway payments (eSewa / Fonepay QR &amp; Card)
          are disabled. You can complete your order immediately using{' '}
          <strong>Cash on Delivery / Pay at Pickup</strong>.
        </div>
      )}

      {isBackendOnline && !hasRazorpayKey && (
        <div
          className="p-3.5 rounded-2xl border text-xs leading-relaxed flex items-start gap-2.5"
          style={{
            backgroundColor: 'var(--bg-pill)',
            borderColor: 'var(--border-card)',
            color: 'var(--text-secondary)',
          }}
        >
          <span className="font-bold" style={{ color: 'var(--accent-terracotta)' }}>
            ✦
          </span>
          <p>
            <strong>eSewa / Fonepay / Banking QR Active:</strong> Select{' '}
            <strong>eSewa / Fonepay / Mobile Banking QR</strong> below to preview the
            merchant QR code and verify payment at checkout.
          </p>
        </div>
      )}

      <div className="space-y-3" role="radiogroup" aria-label="Select Payment Method">
        {PAYMENT_OPTIONS.map((option) => {
          const isDisabled = option.requiresOnline && !isBackendOnline
          const isSelected = selectedMethod === option.id

          return (
            <div key={option.id} className="space-y-2.5">
              <button
                type="button"
                role="radio"
                aria-checked={isSelected}
                disabled={isDisabled}
                onClick={() => !isDisabled && onSelectMethod(option.id)}
                className={`option-card w-full p-4 text-left flex items-start gap-3.5 transition-all ${
                  isSelected ? 'is-selected' : ''
                } ${isDisabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
              >
                <span
                  className="w-5 h-5 rounded-full border flex items-center justify-center mt-0.5 shrink-0"
                  style={{
                    borderColor: isSelected ? 'var(--accent-brown)' : 'var(--text-muted)',
                  }}
                  aria-hidden="true"
                >
                  {isSelected && (
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: 'var(--accent-brown)' }}
                    />
                  )}
                </span>

                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                    <span className="font-serif-editorial text-lg font-bold flex items-center gap-2">
                      <span aria-hidden="true">{option.icon}</span>
                      <span>{option.title}</span>
                    </span>
                    <span
                      className="px-2.5 py-0.5 rounded-full text-[10px] font-bold"
                      style={{
                        backgroundColor: isSelected
                          ? 'var(--accent-brown)'
                          : 'var(--bg-pill)',
                        color: isSelected
                          ? 'var(--text-on-dark)'
                          : 'var(--accent-terracotta)',
                      }}
                    >
                      {isDisabled ? 'Requires Server' : option.badge}
                    </span>
                  </div>
                  <p
                    className="text-xs leading-relaxed"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {option.description}
                  </p>
                </div>
              </button>

              {/* Expandable eSewa / Fonepay / Mobile Banking QR Panel when selected */}
              {option.id === 'upi' && isSelected && !isDisabled && (
                <div
                  className="p-4 sm:p-5 rounded-2xl border space-y-4"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-selected)',
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold">
                      Choose QR / Digital Wallet Provider:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {QR_PROVIDERS.map((prov) => {
                        const active = activeQrProvider === prov.id
                        return (
                          <button
                            key={prov.id}
                            type="button"
                            onClick={() => setActiveQrProvider(prov.id)}
                            className="px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all cursor-pointer min-h-[44px] sm:min-h-[32px] inline-flex items-center justify-center"
                            style={{
                              backgroundColor: active ? prov.accent : 'var(--bg-card)',
                              borderColor: active ? prov.accent : 'var(--border-card)',
                              color: active ? '#fff' : 'var(--text-primary)',
                            }}
                          >
                            {prov.name}
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row items-center gap-4 p-4 rounded-2xl border bg-white" style={{ borderColor: 'var(--border-card)' }}>
                    {/* Stylized Scannable Merchant QR Matrix */}
                    <div
                      className="p-2.5 rounded-2xl border-2 shrink-0 flex flex-col items-center"
                      style={{
                        borderColor: currentQr.accent,
                        backgroundColor: currentQr.bg,
                      }}
                    >
                      <span
                        className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full mb-1.5"
                        style={{ backgroundColor: currentQr.accent, color: '#fff' }}
                      >
                        {currentQr.name}
                      </span>
                      <svg
                        className="w-28 h-28 bg-white p-1.5 rounded-lg"
                        viewBox="0 0 100 100"
                        fill="#231812"
                        role="img"
                        aria-label={`${currentQr.name} QR Code for Baker's Den`}
                      >
                        {/* Top-left finder pattern */}
                        <path d="M5,5 h28 v28 h-28 z M10,10 v18 h18 v-18 z M14,14 h10 v10 h-10 z" />
                        {/* Top-right finder pattern */}
                        <path d="M67,5 h28 v28 h-28 z M72,10 v18 h18 v-18 z M76,14 h10 v10 h-10 z" />
                        {/* Bottom-left finder pattern */}
                        <path d="M5,67 h28 v28 h-28 z M10,72 v18 h18 v-18 z M14,76 h10 v10 h-10 z" />
                        {/* Data modules */}
                        <rect x="38" y="8" width="6" height="6" />
                        <rect x="50" y="8" width="10" height="6" />
                        <rect x="38" y="20" width="12" height="6" />
                        <rect x="55" y="20" width="6" height="12" />
                        <rect x="8" y="38" width="12" height="6" />
                        <rect x="26" y="38" width="6" height="12" />
                        <rect x="38" y="38" width="24" height="24" rx="4" fill={currentQr.accent} />
                        <text
                          x="50"
                          y="53"
                          textAnchor="middle"
                          fill="#ffffff"
                          fontSize="9"
                          fontWeight="bold"
                        >
                          QR
                        </text>
                        <rect x="68" y="38" width="8" height="6" />
                        <rect x="82" y="38" width="12" height="6" />
                        <rect x="68" y="50" width="14" height="6" />
                        <rect x="86" y="50" width="8" height="14" />
                        <rect x="8" y="52" width="14" height="8" />
                        <rect x="38" y="68" width="10" height="8" />
                        <rect x="54" y="68" width="8" height="12" />
                        <rect x="68" y="68" width="12" height="6" />
                        <rect x="86" y="68" width="8" height="10" />
                        <rect x="38" y="82" width="14" height="12" />
                        <rect x="58" y="84" width="16" height="10" />
                        <rect x="80" y="82" width="14" height="12" />
                      </svg>
                    </div>

                    <div className="space-y-1.5 text-xs text-center sm:text-left flex-1 min-w-0">
                      <p className="font-serif-editorial text-lg font-bold">
                        Baker&rsquo;s Den Atelier — Baluwatar, Kathmandu
                      </p>
                      <p className="text-[11px] font-semibold" style={{ color: currentQr.accent }}>
                        Merchant ID: {currentQr.merchantId}
                      </p>
                      <p style={{ color: 'var(--text-secondary)' }}>
                        {currentQr.instruction}. You will confirm the QR scan in the next
                        step when placing your order.
                      </p>
                      <div className="flex flex-wrap justify-center sm:justify-start gap-1.5 pt-1">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#eef9eb] text-[#41a124]">
                          eSewa
                        </span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#fdf0f0] text-[#c82027]">
                          Fonepay
                        </span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#f4effa] text-[#5c2d91]">
                          Khalti
                        </span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#eef4fb] text-[#1e4e8c]">
                          ConnectIPS / Mobile Banking
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>

      {/* Trust Cues near Payment Step */}
      <div
        className="mt-5 p-4 rounded-2xl border grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs"
        style={{
          backgroundColor: 'var(--bg-subtle)',
          borderColor: 'var(--border-light)',
        }}
      >
        <div className="flex items-start gap-2">
          <span
            className="w-6 h-6 rounded-full flex items-center justify-center text-xs shrink-0"
            style={{ backgroundColor: 'var(--bg-pill)', color: 'var(--accent-brown)' }}
            aria-hidden="true"
          >
            🔒
          </span>
          <div>
            <p className="font-bold text-[11px]">Verified Nepal QR &amp; Gateway</p>
            <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
              eSewa, Fonepay &amp; Mobile Banking supported
            </p>
          </div>
        </div>

        <div className="flex items-start gap-2">
          <span
            className="w-6 h-6 rounded-full flex items-center justify-center text-xs shrink-0"
            style={{ backgroundColor: 'var(--bg-pill)', color: 'var(--accent-brown)' }}
            aria-hidden="true"
          >
            ☀
          </span>
          <div>
            <p className="font-bold text-[11px]">Baked Fresh Promise</p>
            <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
              Small-batch morning hearth bakes
            </p>
          </div>
        </div>

        <div className="flex items-start gap-2">
          <span
            className="w-6 h-6 rounded-full flex items-center justify-center text-xs shrink-0"
            style={{ backgroundColor: 'var(--bg-pill)', color: 'var(--accent-brown)' }}
            aria-hidden="true"
          >
            💬
          </span>
          <div>
            <p className="font-bold text-[11px]">Need Assistance?</p>
            <Link
              to="/contact"
              className="text-[10px] underline font-semibold"
              style={{ color: 'var(--accent-terracotta)' }}
            >
              Call 01-4511886 / 01-4516560
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
