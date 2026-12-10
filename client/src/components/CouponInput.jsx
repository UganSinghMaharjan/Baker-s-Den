import { useState } from 'react'
import { COUPONS_LIST, paymentService } from '../services/paymentService'

export default function CouponInput({
  subtotal,
  cartItems = [],
  deliveryMethod = 'delivery',
  customer = {},
  appliedCoupon,
  onApplyCoupon,
  onRemoveCoupon,
  inputId = 'checkout-coupon-input',
}) {
  const [inputCode, setInputCode] = useState(appliedCoupon?.code || '')
  const [feedback, setFeedback] = useState(null)
  const [isValidating, setIsValidating] = useState(false)

  const handleApply = async (codeToTest) => {
    const targetCode = typeof codeToTest === 'string' ? codeToTest : inputCode
    setIsValidating(true)
    const result = await paymentService.validateCouponOnServer({
      couponCode: targetCode,
      items: cartItems,
      deliveryMethod,
      customer,
      fallbackSubtotal: subtotal,
    })
    setIsValidating(false)

    if (!result.valid) {
      setFeedback({ type: 'error', message: result.error })
      return
    }
    setInputCode(result.code)
    setFeedback({
      type: 'success',
      message: `Applied ${result.code} — You saved ₹${result.discount.toLocaleString('en-IN')}!`,
    })
    onApplyCoupon(result.code)
  }

  const handleRemove = () => {
    setInputCode('')
    setFeedback(null)
    onRemoveCoupon()
  }

  return (
    <div className="space-y-2.5">
      <label
        htmlFor={inputId}
        className="block text-[11px] font-bold uppercase tracking-wider"
        style={{ color: 'var(--text-muted)' }}
      >
        Atelier Coupon Code
      </label>

      {appliedCoupon ? (
        <div
          className="p-3 rounded-2xl border flex items-center justify-between gap-2"
          style={{
            backgroundColor: 'var(--success-bg)',
            borderColor: '#b7dec0',
          }}
        >
          <div>
            <span
              className="inline-flex items-center gap-1.5 text-xs font-bold"
              style={{ color: 'var(--success-color)' }}
            >
              <span>✓</span>
              <span>{appliedCoupon.code} Applied</span>
            </span>
            <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              {appliedCoupon.description} (&minus;₹{appliedCoupon.discount.toLocaleString('en-IN')})
            </p>
          </div>
          <button
            type="button"
            onClick={handleRemove}
            className="text-xs font-semibold underline px-2 py-1 cursor-pointer"
            style={{ color: 'var(--text-secondary)' }}
          >
            Remove
          </button>
        </div>
      ) : (
        <>
          <div className="flex items-center gap-2">
            <input
              id={inputId}
              type="text"
              value={inputCode}
              onChange={(e) => {
                setInputCode(e.target.value.toUpperCase())
                if (feedback) setFeedback(null)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  handleApply()
                }
              }}
              placeholder="Enter FRESH10 or WELCOME100"
              className="atelier-input flex-1 text-xs uppercase py-2 min-h-[44px] sm:min-h-[38px]"
            />
            <button
              type="button"
              disabled={isValidating}
              onClick={() => handleApply()}
              className="btn-primary-atelier px-4 py-2 text-xs min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center cursor-pointer shrink-0 disabled:opacity-60"
            >
              {isValidating ? 'Checking...' : 'Apply'}
            </button>
          </div>

          {/* Quick-apply available coupons */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
              Available:
            </span>
            {Object.values(COUPONS_LIST).map((c) => (
              <button
                key={c.code}
                type="button"
                onClick={() => handleApply(c.code)}
                className="px-3 py-1 rounded-full text-[10px] font-bold border transition-colors hover:bg-[#fceee6] cursor-pointer min-h-[44px] sm:min-h-[28px] inline-flex items-center"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--border-card)',
                  color: 'var(--accent-terracotta)',
                }}
                title={c.description}
              >
                {c.code}
              </button>
            ))}
          </div>
        </>
      )}

      {feedback && !appliedCoupon && (
        <p
          role="alert"
          aria-live="polite"
          className="text-xs font-medium"
          style={{
            color:
              feedback.type === 'error' ? 'var(--error-color)' : 'var(--success-color)',
          }}
        >
          {feedback.message}
        </p>
      )}
    </div>
  )
}
