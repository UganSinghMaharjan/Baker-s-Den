import { useState } from 'react'
import { useShop } from '../context/ShopContext'

const DIETARY_COLORS = {
  Eggless: { bg: '#e8f5e9', text: '#2e6b34', dot: '#2e6b34' },
  Vegan: { bg: '#e6f4ea', text: '#1e5e2f', dot: '#1e5e2f' },
  'Sugar-free': { bg: '#fef3e2', text: '#8c5338', dot: '#8c5338' },
  'Gluten-free': { bg: '#f4e8ff', text: '#5b3285', dot: '#5b3285' },
}

export default function ProductCard({ product, onQuickView }) {
  const { addToCart, toggleWishlist, isWishlisted } = useShop()
  const [justAdded, setJustAdded] = useState(false)

  const wishlisted = isWishlisted(product.id)

  const handleAdd = () => {
    if (!product.inStock) return
    addToCart(product, 1)
    setJustAdded(true)
    setTimeout(() => setJustAdded(false), 1200)
  }

  return (
    <article
      className="group atelier-card overflow-hidden flex flex-col justify-between transition-all duration-200 hover:-translate-y-1 hover:shadow-lg"
      style={{
        borderColor: 'var(--border-card)',
        opacity: product.inStock ? 1 : 0.88,
      }}
    >
      <div>
        {/* Image Container with Hover Zoom, Badges, Wishlist & Quick View */}
        <div className="relative aspect-[4/3] overflow-hidden bg-[#f3e3d8]">
          <img
            src={product.image}
            alt={product.name}
            loading="lazy"
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          />

          {/* Status Badge (Best Seller, New, Sold Out) */}
          {product.badge && (
            <span
              className="absolute top-3 left-3 px-2.5 py-1 rounded-full text-[10px] font-bold tracking-wide uppercase shadow-xs"
              style={{
                backgroundColor:
                  product.badge === 'Sold Out'
                    ? '#4b423f'
                    : product.badge === 'New'
                      ? 'var(--accent-terracotta)'
                      : 'var(--accent-brown)',
                color: '#fff9f5',
              }}
            >
              {product.badge}
            </span>
          )}

          {/* Action Buttons: Wishlist Heart & Quick View */}
          <div className="absolute top-3 right-3 flex flex-col gap-1.5">
            <button
              type="button"
              onClick={() => toggleWishlist(product.id)}
              aria-pressed={wishlisted}
              aria-label={
                wishlisted
                  ? `Remove ${product.name} from wishlist`
                  : `Add ${product.name} to wishlist`
              }
              className="w-11 h-11 sm:w-9 sm:h-9 rounded-full flex items-center justify-center shadow-sm transition-transform active:scale-90 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8c5338]"
              style={{
                backgroundColor: 'rgba(255, 255, 255, 0.92)',
                color: wishlisted ? '#c83e31' : 'var(--text-primary)',
              }}
            >
              <svg
                className="w-4 h-4"
                viewBox="0 0 24 24"
                fill={wishlisted ? 'currentColor' : 'none'}
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
              </svg>
            </button>

            <button
              type="button"
              onClick={() => onQuickView && onQuickView(product)}
              aria-label={`Quick view ${product.name}`}
              className="w-11 h-11 sm:w-9 sm:h-9 rounded-full flex items-center justify-center shadow-sm transition-transform hover:scale-105 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8c5338]"
              style={{
                backgroundColor: 'rgba(255, 255, 255, 0.92)',
                color: 'var(--text-primary)',
              }}
            >
              <svg
                className="w-4 h-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            </button>
          </div>

          {/* Bottom-left Quick View Pill on Hover */}
          <button
            type="button"
            onClick={() => onQuickView && onQuickView(product)}
            className="opacity-0 group-hover:opacity-100 transition-opacity absolute bottom-2.5 left-3 px-3 py-1 rounded-full text-[10px] font-semibold shadow-xs cursor-pointer"
            style={{
              backgroundColor: 'rgba(255, 249, 245, 0.94)',
              color: 'var(--text-primary)',
            }}
          >
            Quick View
          </button>
        </div>

        {/* Card Content */}
        <div className="p-4">
          {/* Category + Rating Row */}
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span
              className="text-[10px] font-bold uppercase tracking-wider"
              style={{ color: 'var(--accent-terracotta)' }}
            >
              {product.category}
            </span>
            <div
              className="inline-flex items-center gap-1 text-xs font-semibold"
              aria-label={`Rated ${product.rating} out of 5 stars from ${product.reviewsCount} reviews`}
            >
              <span style={{ color: '#d97706' }} aria-hidden="true">
                ★
              </span>
              <span>{product.rating.toFixed(1)}</span>
              <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                ({product.reviewsCount})
              </span>
            </div>
          </div>

          {/* Product Title */}
          <h3 className="font-serif-editorial text-lg font-bold leading-snug mb-1">
            <button
              type="button"
              onClick={() => onQuickView && onQuickView(product)}
              className="text-left hover:underline cursor-pointer focus:outline-none"
            >
              {product.name}
            </button>
          </h3>

          {/* Short Description */}
          <p
            className="text-xs leading-relaxed line-clamp-2 mb-3"
            style={{ color: 'var(--text-secondary)' }}
          >
            {product.description}
          </p>

          {/* Dietary Badges */}
          <div className="flex flex-wrap items-center gap-1.5 mb-2">
            {product.tags.map((tag) => {
              const palette = DIETARY_COLORS[tag] || {
                bg: 'var(--bg-pill)',
                text: 'var(--accent-terracotta)',
                dot: 'var(--accent-terracotta)',
              }
              return (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold"
                  style={{
                    backgroundColor: palette.bg,
                    color: palette.text,
                  }}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: palette.dot }}
                    aria-hidden="true"
                  />
                  <span>{tag}</span>
                </span>
              )
            })}
            {product.weight && (
              <span className="text-[10px] ml-auto" style={{ color: 'var(--text-muted)' }}>
                {product.weight}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Card Footer: Price & Add to Cart */}
      <div
        className="px-4 pb-4 pt-2.5 border-t flex items-center justify-between gap-2"
        style={{ borderColor: 'var(--border-light)' }}
      >
        <div className="min-w-0">
          <span className="block text-[10px]" style={{ color: 'var(--text-muted)' }}>
            Price
          </span>
          <span className="font-serif-editorial text-xl font-bold whitespace-nowrap">
            ₹{product.price.toLocaleString('en-IN')}
          </span>
        </div>

        <button
          type="button"
          onClick={handleAdd}
          disabled={!product.inStock}
          className={`px-3.5 sm:px-4 py-2 rounded-full text-xs font-semibold min-h-[44px] sm:min-h-[40px] inline-flex items-center justify-center gap-1.5 transition-all shrink-0 whitespace-nowrap ${
            product.inStock ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'
          }`}
          style={{
            backgroundColor: !product.inStock
              ? '#e5d8d0'
              : justAdded
                ? 'var(--success-color)'
                : 'var(--accent-brown)',
            color: !product.inStock ? 'var(--text-secondary)' : 'var(--text-on-dark)',
          }}
        >
          {!product.inStock ? (
            <span>Sold Out</span>
          ) : justAdded ? (
            <>
              <span aria-hidden="true">✓</span>
              <span>Added</span>
            </>
          ) : (
            <>
              <span aria-hidden="true">+</span>
              <span>Add to Cart</span>
            </>
          )}
        </button>
      </div>
    </article>
  )
}
