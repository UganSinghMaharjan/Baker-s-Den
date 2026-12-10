import { Link, useSearchParams } from 'react-router-dom'
import { useShop } from '../context/ShopContext'
import {
  calculateOrderPricing,
  FREE_DELIVERY_THRESHOLD,
  MAX_QTY_PER_ITEM,
} from '../services/paymentService'
import Footer from '../components/Footer'

export default function Cart() {
  const {
    products,
    cartItems,
    updateCartItemQuantity,
    removeFromCart,
    clearCart,
  } = useShop()
  const [searchParams] = useSearchParams()
  const redirectedFromEmptyCheckout = searchParams.get('empty') === '1'

  const pricing = calculateOrderPricing(cartItems, 'delivery', '', products)
  const { lineItems, outOfStockItems, totals } = pricing
  const amountToFreeDelivery = Math.max(0, FREE_DELIVERY_THRESHOLD - totals.subtotal)

  return (
    <div className="min-h-screen flex flex-col">
      <main className="flex-1 max-w-[1400px] w-full mx-auto px-4 sm:px-6 lg:px-10 pt-6 sm:pt-9 pb-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-7">
          <div>
            <span
              className="text-[11px] font-bold uppercase tracking-widest"
              style={{ color: 'var(--accent-terracotta)' }}
            >
              Baker&rsquo;s Den Bag
            </span>
            <h1 className="font-serif-editorial text-3xl sm:text-5xl font-bold mt-0.5">
              Your Bakery Bag
            </h1>
          </div>
          <Link
            to="/shop"
            className="text-xs font-semibold underline inline-flex items-center gap-1 min-h-[44px] sm:min-h-0"
            style={{ color: 'var(--accent-brown)' }}
          >
            <span>&larr; Continue Shopping</span>
          </Link>
        </div>

        {redirectedFromEmptyCheckout && cartItems.length === 0 && (
          <div
            role="status"
            aria-live="polite"
            className="mb-6 p-4 rounded-2xl border text-xs font-medium"
            style={{
              backgroundColor: 'var(--bg-pill)',
              borderColor: 'var(--border-selected)',
              color: 'var(--accent-brown)',
            }}
          >
            Your bakery bag is currently empty. Add fresh oven bakes below before proceeding
            to checkout.
          </div>
        )}

        {cartItems.length === 0 ? (
          <section className="atelier-card p-10 sm:p-16 text-center max-w-xl mx-auto my-6">
            <div
              className="w-16 h-16 rounded-full mx-auto mb-4 flex items-center justify-center text-3xl"
              style={{
                backgroundColor: 'var(--bg-pill)',
                color: 'var(--accent-terracotta)',
              }}
              aria-hidden="true"
            >
              🧺
            </div>
            <h2 className="font-serif-editorial text-2xl sm:text-3xl font-bold mb-2">
              Your bakery bag is empty
            </h2>
            <p
              className="text-xs sm:text-sm leading-relaxed mb-6"
              style={{ color: 'var(--text-secondary)' }}
            >
              Explore our morning sourdough loaves, laminated croissants, and signature
              entremet cakes—or craft a bespoke celebration centerpiece.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link
                to="/shop"
                className="btn-primary-atelier px-7 py-3 text-xs sm:text-sm inline-flex items-center justify-center w-full sm:w-auto"
              >
                Browse Ready-Made Shop
              </Link>
              <Link
                to="/custom-cakes"
                className="btn-pill-toggle min-h-[44px] px-6 py-3 text-xs sm:text-sm font-bold border inline-flex items-center justify-center w-full sm:w-auto"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--border-selected)',
                  color: 'var(--accent-brown)',
                }}
              >
                ✦ Design a Custom Cake
              </Link>
            </div>
          </section>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left 8 Columns: Line Items */}
            <section aria-label="Cart Items" className="lg:col-span-8 space-y-4">
              {outOfStockItems.length > 0 && (
                <div
                  role="alert"
                  className="p-4 rounded-2xl border text-xs"
                  style={{
                    backgroundColor: 'var(--error-bg)',
                    borderColor: '#f5b5b5',
                    color: 'var(--error-color)',
                  }}
                >
                  <strong>Stock Notice:</strong> One or more items in your bag are sold out.
                  Please remove them before proceeding to checkout.
                </div>
              )}

              <div className="atelier-card divide-y" style={{ borderColor: 'var(--border-light)' }}>
                {lineItems.map((item) => (
                  <article
                    key={item.id}
                    className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-4">
                      <img
                        src={item.image}
                        alt={item.name}
                        className="w-20 h-20 rounded-2xl object-cover border shrink-0"
                        style={{ borderColor: 'var(--border-card)' }}
                      />
                      <div>
                        <span
                          className="text-[10px] font-bold uppercase tracking-wider"
                          style={{ color: 'var(--accent-terracotta)' }}
                        >
                          {item.category}
                        </span>
                        <h2 className="font-serif-editorial text-xl font-bold leading-snug">
                          {item.name}
                        </h2>
                        {item.weight && (
                          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                            {item.weight}
                          </p>
                        )}
                        <p className="text-xs font-semibold mt-1">
                          ₹{item.price.toLocaleString('en-IN')} each
                        </p>
                        {!item.inStock && (
                          <span
                            className="inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-bold"
                            style={{
                              backgroundColor: 'var(--error-bg)',
                              color: 'var(--error-color)',
                            }}
                          >
                            Currently Sold Out
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-5 pt-2 sm:pt-0 border-t sm:border-t-0" style={{ borderColor: 'var(--border-light)' }}>
                      <div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => updateCartItemQuantity(item.id, -1)}
                            aria-label={`Decrease quantity of ${item.name}`}
                            className="w-11 h-11 sm:w-9 sm:h-9 rounded-full border text-sm font-bold inline-flex items-center justify-center cursor-pointer"
                            style={{
                              borderColor: 'var(--border-selected)',
                              backgroundColor: 'var(--bg-pill)',
                            }}
                          >
                            &minus;
                          </button>
                          <span
                            className="w-7 text-center text-xs font-bold"
                            aria-live="polite"
                          >
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateCartItemQuantity(item.id, 1)}
                            aria-label={`Increase quantity of ${item.name}`}
                            className="w-11 h-11 sm:w-9 sm:h-9 rounded-full border text-sm font-bold inline-flex items-center justify-center cursor-pointer"
                            style={{
                              borderColor: 'var(--border-selected)',
                              backgroundColor: 'var(--bg-pill)',
                            }}
                          >
                            +
                          </button>
                        </div>
                        {item.quantity >= MAX_QTY_PER_ITEM && (
                          <p
                            className="text-[10px] text-center mt-1"
                            style={{ color: 'var(--accent-terracotta)' }}
                          >
                            Max {MAX_QTY_PER_ITEM} per item
                          </p>
                        )}
                      </div>

                      <div className="text-right min-w-[80px]">
                        <span className="block text-[10px]" style={{ color: 'var(--text-muted)' }}>
                          Line Total
                        </span>
                        <span className="font-serif-editorial text-xl font-bold">
                          ₹{item.lineTotal.toLocaleString('en-IN')}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeFromCart(item.id)}
                        aria-label={`Remove ${item.name} from bag`}
                        className="w-11 h-11 sm:w-9 sm:h-9 rounded-full border inline-flex items-center justify-center text-xs hover:bg-[#fceee6] cursor-pointer shrink-0"
                        style={{ borderColor: 'var(--border-input)' }}
                      >
                        ✕
                      </button>
                    </div>
                  </article>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <Link
                  to="/shop"
                  className="btn-pill-toggle min-h-[44px] px-5 py-2.5 text-xs font-semibold border inline-flex items-center gap-1.5"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--border-selected)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <span>&larr; Continue Shopping</span>
                </Link>
                <button
                  type="button"
                  onClick={clearCart}
                  className="text-xs underline cursor-pointer min-h-[44px] sm:min-h-0 px-2 inline-flex items-center"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Clear Entire Bag
                </button>
              </div>
            </section>

            {/* Right 4 Columns: Bag Summary */}
            <aside className="lg:col-span-4 atelier-card p-6 space-y-4 lg:sticky lg:top-24">
              <h2 className="font-serif-editorial text-2xl font-bold pb-3 border-b" style={{ borderColor: 'var(--border-light)' }}>
                Bag Summary
              </h2>

              {amountToFreeDelivery > 0 ? (
                <div
                  className="p-3 rounded-xl text-xs"
                  style={{
                    backgroundColor: 'var(--bg-pill)',
                    color: 'var(--accent-brown)',
                  }}
                >
                  Add <strong>₹{amountToFreeDelivery.toLocaleString('en-IN')}</strong> more to
                  unlock <strong>FREE Chilled Van Delivery</strong>!
                </div>
              ) : (
                <div
                  className="p-3 rounded-xl text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--success-bg)',
                    color: 'var(--success-color)',
                  }}
                >
                  ✓ Your order qualifies for FREE Chilled Van Delivery!
                </div>
              )}

              <dl className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <dt style={{ color: 'var(--text-muted)' }}>Subtotal</dt>
                  <dd className="font-semibold">
                    ₹{totals.subtotal.toLocaleString('en-IN')}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt style={{ color: 'var(--text-muted)' }}>Estimated Delivery</dt>
                  <dd className="font-semibold">
                    {totals.deliveryFee === 0
                      ? 'FREE'
                      : `₹${totals.deliveryFee.toLocaleString('en-IN')}`}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt style={{ color: 'var(--text-muted)' }}>Estimated GST (5%)</dt>
                  <dd className="font-semibold">₹{totals.tax.toLocaleString('en-IN')}</dd>
                </div>
                <div
                  className="pt-3 border-t flex items-baseline justify-between"
                  style={{ borderColor: 'var(--border-light)' }}
                >
                  <dt className="text-sm font-bold">Estimated Total</dt>
                  <dd className="font-serif-editorial text-3xl font-bold">
                    ₹{totals.grandTotal.toLocaleString('en-IN')}
                  </dd>
                </div>
              </dl>

              <Link
                to="/checkout"
                className="btn-primary-atelier w-full py-3.5 px-6 text-xs sm:text-sm inline-flex items-center justify-center gap-2"
              >
                <span>Proceed to Checkout</span>
                <span aria-hidden="true">&rarr;</span>
              </Link>

              <p className="text-[11px] text-center" style={{ color: 'var(--text-muted)' }}>
                Coupons, gift notes &amp; store pickup options available at checkout.
              </p>
            </aside>
          </div>
        )}
      </main>
      <Footer />
    </div>
  )
}
