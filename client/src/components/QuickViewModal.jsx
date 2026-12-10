import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useShop } from '../context/ShopContext'

export default function QuickViewModal({ product, onClose }) {
  const { addToCart, toggleWishlist, isWishlisted } = useShop()
  const [qty, setQty] = useState(1)

  if (!product) return null

  const wishlisted = isWishlisted(product.id)

  const handleAdd = () => {
    if (!product.inStock) return
    addToCart(product, qty)
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quickview-title"
    >
      <div
        className="fixed inset-0 bg-black/45 backdrop-blur-xs"
        onClick={onClose}
      />

      <div
        className="relative z-10 w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl border shadow-2xl grid grid-cols-1 sm:grid-cols-2"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border-card)',
        }}
      >
        {/* Left Image */}
        <div className="relative bg-[#f3e3d8] min-h-[200px] max-h-[260px] sm:max-h-none sm:min-h-full">
          <img
            src={product.image}
            alt={product.name}
            className="w-full h-full object-cover"
          />
          {product.badge && (
            <span
              className="absolute top-3 left-3 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider"
              style={{
                backgroundColor:
                  product.badge === 'Sold Out' ? '#4b423f' : 'var(--accent-brown)',
                color: '#fff9f5',
              }}
            >
              {product.badge}
            </span>
          )}
        </div>

        {/* Right Details */}
        <div className="p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <span
                className="text-[11px] font-bold uppercase tracking-wider"
                style={{ color: 'var(--accent-terracotta)' }}
              >
                {product.category} • {product.occasion}
              </span>
              <button
                type="button"
                onClick={onClose}
                className="w-11 h-11 sm:w-8 sm:h-8 rounded-full border inline-flex items-center justify-center cursor-pointer shrink-0"
                style={{ borderColor: 'var(--border-input)' }}
                aria-label="Close quick view"
              >
                ✕
              </button>
            </div>

            <h2
              id="quickview-title"
              className="font-serif-editorial text-2xl font-bold leading-snug mb-1.5"
            >
              {product.name}
            </h2>

            <div className="flex items-center gap-2 text-xs mb-3">
              <span style={{ color: '#d97706' }}>★ {product.rating.toFixed(1)}</span>
              <span style={{ color: 'var(--text-muted)' }}>
                ({product.reviewsCount} verified reviews)
              </span>
              {product.weight && (
                <span
                  className="px-2 py-0.5 rounded-full text-[10px] font-medium"
                  style={{ backgroundColor: 'var(--bg-pill)', color: 'var(--text-secondary)' }}
                >
                  {product.weight}
                </span>
              )}
            </div>

            <p
              className="text-xs leading-relaxed mb-4"
              style={{ color: 'var(--text-secondary)' }}
            >
              {product.longDescription || product.description}
            </p>

            <div className="flex flex-wrap gap-1.5 mb-5">
              {product.tags.map((tag) => (
                <span
                  key={tag}
                  className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold"
                  style={{
                    backgroundColor: 'var(--bg-pill)',
                    color: 'var(--accent-terracotta)',
                  }}
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t space-y-3" style={{ borderColor: 'var(--border-light)' }}>
            <div className="flex items-center justify-between">
              <div>
                <span className="block text-[10px]" style={{ color: 'var(--text-muted)' }}>
                  Total Price
                </span>
                <span className="font-serif-editorial text-2xl font-bold">
                  ₹{(product.price * qty).toLocaleString('en-IN')}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="w-11 h-11 sm:w-8 sm:h-8 rounded-full border text-sm font-bold inline-flex items-center justify-center cursor-pointer"
                  style={{
                    borderColor: 'var(--border-selected)',
                    backgroundColor: 'var(--bg-pill)',
                  }}
                  aria-label="Decrease quantity"
                >
                  &minus;
                </button>
                <span className="w-6 text-center text-xs font-bold">{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.min(12, q + 1))}
                  className="w-11 h-11 sm:w-8 sm:h-8 rounded-full border text-sm font-bold inline-flex items-center justify-center cursor-pointer"
                  style={{
                    borderColor: 'var(--border-selected)',
                    backgroundColor: 'var(--bg-pill)',
                  }}
                  aria-label="Increase quantity"
                >
                  +
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleAdd}
                disabled={!product.inStock}
                className="btn-primary-atelier flex-1 min-h-[44px] py-2.5 px-4 text-xs inline-flex items-center justify-center cursor-pointer disabled:opacity-50"
              >
                {product.inStock ? 'Add to Cart' : 'Currently Sold Out'}
              </button>
              <button
                type="button"
                onClick={() => toggleWishlist(product.id)}
                className="w-11 h-11 rounded-full border inline-flex items-center justify-center cursor-pointer"
                style={{
                  borderColor: 'var(--border-selected)',
                  backgroundColor: wishlisted ? '#fceee6' : 'var(--bg-card)',
                  color: wishlisted ? '#c83e31' : 'var(--text-primary)',
                }}
                aria-label="Toggle wishlist"
              >
                ♥
              </button>
            </div>

            <Link
              to="/custom-cakes"
              onClick={onClose}
              className="block text-center text-[11px] font-semibold underline pt-1"
              style={{ color: 'var(--accent-terracotta)' }}
            >
              Want to customize this flavor or inscription? Visit Custom Cakes &rarr;
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
