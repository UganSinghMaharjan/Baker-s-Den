import { useState } from 'react'
import { Link } from 'react-router-dom'
import { FREE_DELIVERY_THRESHOLD } from '../services/paymentService'
import CouponInput from './CouponInput'

export default function OrderSummary({
  pricing,
  deliveryMethod,
  customer = {},
  onApplyCoupon,
  onRemoveCoupon,
  onRemoveOutOfStockItem,
  editableLink = true,
}) {
  const [mobileExpanded, setMobileExpanded] = useState(false)
  const { lineItems, outOfStockItems, appliedCoupon, totals } = pricing

  const amountToFreeDelivery = Math.max(0, FREE_DELIVERY_THRESHOLD - totals.subtotal)

  return (
    <aside aria-label="Order Summary" className="atelier-card p-5 sm:p-6">
      {/* Mobile Collapsible Header */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b lg:pb-4" style={{ borderColor: 'var(--border-light)' }}>
        <div>
          <h2 className="font-serif-editorial text-xl sm:text-2xl font-bold">
            Order Summary
          </h2>
          <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            {lineItems.reduce((acc, i) => acc + i.quantity, 0)} items in your bakery bag
          </p>
        </div>

        <div className="flex items-center gap-3">
          {editableLink && (
            <Link
              to="/cart"
              className="text-xs font-semibold underline"
              style={{ color: 'var(--accent-terracotta)' }}
            >
              Edit Bag
            </Link>
          )}
          <button
            type="button"
            onClick={() => setMobileExpanded((prev) => !prev)}
            aria-expanded={mobileExpanded}
            className="lg:hidden px-3.5 py-2 min-h-[44px] rounded-full text-xs font-bold border cursor-pointer whitespace-nowrap"
            style={{
              backgroundColor: 'var(--bg-pill)',
              borderColor: 'var(--border-card)',
              color: 'var(--accent-brown)',
            }}
          >
            {mobileExpanded ? 'Hide' : `Show • ₹${totals.grandTotal.toLocaleString('en-IN')}`}
          </button>
        </div>
      </div>

      {/* Out-of-stock alert if any item in cart went out of stock */}
      {outOfStockItems.length > 0 && (
        <div
          role="alert"
          className="mt-4 p-3.5 rounded-2xl border text-xs space-y-2"
          style={{
            backgroundColor: 'var(--error-bg)',
            borderColor: '#f5b5b5',
            color: 'var(--error-color)',
          }}
        >
          <p className="font-bold">
            An item in your bag is currently sold out. Please remove it to proceed:
          </p>
          {outOfStockItems.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-2">
              <span className="font-medium">{item.name}</span>
              {onRemoveOutOfStockItem && (
                <button
                  type="button"
                  onClick={() => onRemoveOutOfStockItem(item.id)}
                  className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-white border cursor-pointer"
                  style={{ borderColor: 'var(--error-color)', color: 'var(--error-color)' }}
                >
                  Remove
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Collapsible body on mobile, always visible on desktop (lg:block) */}
      <div className={`${mobileExpanded ? 'block' : 'hidden'} lg:block mt-4 space-y-4`}>
        {/* Line Items */}
        <ul className="space-y-3 max-h-[280px] overflow-y-auto pr-1">
          {lineItems.map((item) => (
            <li
              key={item.id}
              className="flex items-center justify-between gap-3 pb-3 border-b last:border-b-0"
              style={{ borderColor: 'var(--border-light)' }}
            >
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={item.image}
                  alt={item.name}
                  className="w-12 h-12 rounded-xl object-cover shrink-0 border"
                  style={{ borderColor: 'var(--border-card)' }}
                />
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate">{item.name}</p>
                  {item.weight && (
                    <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                      {item.weight}
                    </p>
                  )}
                  <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                    ₹{item.price.toLocaleString('en-IN')} &times; {item.quantity}
                  </p>
                </div>
              </div>
              <span className="text-xs font-bold shrink-0">
                ₹{item.lineTotal.toLocaleString('en-IN')}
              </span>
            </li>
          ))}
        </ul>

        {/* Free Delivery Progress Note */}
        {deliveryMethod === 'delivery' && amountToFreeDelivery > 0 && (
          <div
            className="p-2.5 rounded-xl text-[11px] text-center"
            style={{
              backgroundColor: 'var(--bg-pill)',
              color: 'var(--accent-brown)',
            }}
          >
            Add <strong>₹{amountToFreeDelivery.toLocaleString('en-IN')}</strong> more for{' '}
            <strong>FREE chilled van delivery</strong> (free above ₹
            {FREE_DELIVERY_THRESHOLD.toLocaleString('en-IN')})
          </div>
        )}

        {/* Coupon Input */}
        <div
          className="pt-3 border-t"
          style={{ borderColor: 'var(--border-light)' }}
        >
          <CouponInput
            subtotal={totals.subtotal}
            cartItems={lineItems}
            deliveryMethod={deliveryMethod}
            customer={customer}
            appliedCoupon={appliedCoupon}
            onApplyCoupon={onApplyCoupon}
            onRemoveCoupon={onRemoveCoupon}
          />
        </div>

        {/* Totals Breakdown */}
        <dl
          className="pt-3 border-t space-y-2 text-xs"
          style={{ borderColor: 'var(--border-light)' }}
        >
          <div className="flex items-center justify-between">
            <dt style={{ color: 'var(--text-muted)' }}>Subtotal</dt>
            <dd className="font-semibold">₹{totals.subtotal.toLocaleString('en-IN')}</dd>
          </div>

          <div className="flex items-center justify-between">
            <dt style={{ color: 'var(--text-muted)' }}>
              {deliveryMethod === 'pickup' ? 'Store Pickup' : 'Chilled Van Delivery'}
            </dt>
            <dd className="font-semibold">
              {totals.deliveryFee === 0 ? (
                <span style={{ color: 'var(--success-color)' }}>FREE</span>
              ) : (
                `₹${totals.deliveryFee.toLocaleString('en-IN')}`
              )}
            </dd>
          </div>

          {totals.discount > 0 && (
            <div
              className="flex items-center justify-between"
              style={{ color: 'var(--success-color)' }}
            >
              <dt>Coupon Discount ({appliedCoupon?.code})</dt>
              <dd className="font-bold">&minus;₹{totals.discount.toLocaleString('en-IN')}</dd>
            </div>
          )}

          <div className="flex items-center justify-between">
            <dt style={{ color: 'var(--text-muted)' }}>Estimated GST (5%)</dt>
            <dd className="font-semibold">₹{totals.tax.toLocaleString('en-IN')}</dd>
          </div>

          <div
            className="pt-3 border-t flex items-baseline justify-between"
            style={{ borderColor: 'var(--border-light)' }}
          >
            <dt className="text-sm font-bold">Grand Total</dt>
            <dd
              className="font-serif-editorial text-3xl font-bold"
              aria-live="polite"
            >
              ₹{totals.grandTotal.toLocaleString('en-IN')}
            </dd>
          </div>
        </dl>
      </div>
    </aside>
  )
}
