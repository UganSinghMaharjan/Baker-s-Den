import { useState, useEffect, useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CATEGORIES, OCCASIONS } from '../data/products'
import { useShop } from '../context/ShopContext'
import ProductCard from '../components/ProductCard'
import FilterBar from '../components/FilterBar'
import QuickViewModal from '../components/QuickViewModal'
import Footer from '../components/Footer'

const INITIAL_VISIBLE_COUNT = 8

export default function Shop() {
  const {
    products,
    refreshProducts,
    shopFreshConfig,
    refreshShopFresh,
    searchQuery,
    setSearchQuery,
    wishlistIds,
  } = useShop()
  const [searchParams, setSearchParams] = useSearchParams()

  const [maxPrice, setMaxPrice] = useState(3500)
  const [selectedTags, setSelectedTags] = useState([])
  const [inStockOnly, setInStockOnly] = useState(false)
  const [userSortBy, setUserSortBy] = useState(null)
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_COUNT)
  const [isLoading, setIsLoading] = useState(true)
  const [quickViewProduct, setQuickViewProduct] = useState(null)

  const sortBy = userSortBy || shopFreshConfig?.defaultSort || 'popular'

  const catParam = searchParams.get('category')
  const occParam = searchParams.get('occasion')
  const wishParam = searchParams.get('wishlist')

  const selectedCategory =
    catParam && CATEGORIES.includes(catParam) ? catParam : 'All'
  const selectedOccasion =
    occParam && OCCASIONS.includes(occParam) ? occParam : 'All'
  const wishlistOnly = wishParam === 'true'

  // Sync latest products & Shop Fresh settings from backend API on mount
  useEffect(() => {
    let active = true
    Promise.all([refreshProducts(), refreshShopFresh()]).finally(() => {
      if (active) setIsLoading(false)
    })
    return () => {
      active = false
    }
  }, [refreshProducts, refreshShopFresh])

  const handleCategoryChange = (cat) => {
    setVisibleCount(INITIAL_VISIBLE_COUNT)
    const next = new URLSearchParams(searchParams)
    if (cat === 'All') next.delete('category')
    else next.set('category', cat)
    setSearchParams(next, { replace: true })
  }

  const handleOccasionChange = (occ) => {
    setVisibleCount(INITIAL_VISIBLE_COUNT)
    const next = new URLSearchParams(searchParams)
    if (occ === 'All') next.delete('occasion')
    else next.set('occasion', occ)
    setSearchParams(next, { replace: true })
  }

  const handleWishlistOnlyChange = (checked) => {
    setVisibleCount(INITIAL_VISIBLE_COUNT)
    const next = new URLSearchParams(searchParams)
    if (!checked) next.delete('wishlist')
    else next.set('wishlist', 'true')
    setSearchParams(next, { replace: true })
  }

  const handleToggleTag = (tag) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    )
    setVisibleCount(INITIAL_VISIBLE_COUNT)
  }

  const handleResetFilters = () => {
    setMaxPrice(3500)
    setSelectedTags([])
    setInStockOnly(false)
    setUserSortBy(null)
    setSearchQuery('')
    setVisibleCount(INITIAL_VISIBLE_COUNT)
    setSearchParams({}, { replace: true })
  }

  const filteredAndSortedProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()

    const filtered = products.filter((product) => {
      if (selectedCategory !== 'All' && product.category !== selectedCategory) {
        return false
      }
      if (selectedOccasion !== 'All' && product.occasion !== selectedOccasion) {
        return false
      }
      if (product.price > maxPrice) {
        return false
      }
      if (inStockOnly && !product.inStock) {
        return false
      }
      if (wishlistOnly && !wishlistIds.includes(product.id)) {
        return false
      }
      if (
        selectedTags.length > 0 &&
        !selectedTags.every((tag) => product.tags.includes(tag))
      ) {
        return false
      }
      if (q) {
        const matchName = product.name.toLowerCase().includes(q)
        const matchDesc = product.description.toLowerCase().includes(q)
        const matchCat = product.category.toLowerCase().includes(q)
        const matchTag = product.tags.some((t) => t.toLowerCase().includes(q))
        if (!matchName && !matchDesc && !matchCat && !matchTag) {
          return false
        }
      }
      return true
    })

    return [...filtered].sort((a, b) => {
      if (sortBy === 'price-asc') return a.price - b.price
      if (sortBy === 'price-desc') return b.price - a.price
      if (sortBy === 'newest') return Number(b.isNew) - Number(a.isNew)
      return b.popularity - a.popularity
    })
  }, [
    products,
    selectedCategory,
    selectedOccasion,
    maxPrice,
    inStockOnly,
    wishlistOnly,
    wishlistIds,
    selectedTags,
    searchQuery,
    sortBy,
  ])

  const visibleProducts = filteredAndSortedProducts.slice(0, visibleCount)
  const hasMore = visibleCount < filteredAndSortedProducts.length

  return (
    <div className="min-h-screen flex flex-col">
      <main className="flex-1 max-w-[1400px] w-full mx-auto px-4 sm:px-6 lg:px-10 pt-6 sm:pt-9 pb-16">
        {/* Optional Admin Announcement Strip */}
        {shopFreshConfig?.showAnnouncement && shopFreshConfig?.announcementText && (
          <div
            role="status"
            aria-live="polite"
            className="mb-5 px-4 py-2.5 rounded-2xl border text-xs sm:text-sm font-semibold text-center"
            style={{
              backgroundColor: 'var(--accent-brown)',
              borderColor: 'var(--accent-brown)',
              color: 'var(--text-on-dark)',
            }}
          >
            <span aria-hidden="true" className="mr-1.5">✦</span>
            <span>{shopFreshConfig.announcementText}</span>
          </div>
        )}

        {/* Hero Banner */}
        <section
          className="relative rounded-3xl border overflow-hidden p-6 sm:p-10 lg:p-12 mb-8 flex flex-col lg:flex-row items-center justify-between gap-6"
          style={{
            background:
              'linear-gradient(135deg, rgba(253, 236, 226, 0.96) 0%, rgba(255, 248, 245, 0.96) 100%)',
            borderColor: 'var(--border-card)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <div className="max-w-2xl text-center lg:text-left">
            {shopFreshConfig?.heroBadgeText && (
              <div
                className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-[0.14em] mb-3"
                style={{
                  backgroundColor: '#f5dac9',
                  color: 'var(--accent-brown)',
                }}
              >
                <span aria-hidden="true">✦</span>
                <span>{shopFreshConfig.heroBadgeText}</span>
              </div>
            )}
            <h1
              className="font-serif-editorial text-4xl sm:text-5xl lg:text-[54px] font-bold tracking-tight leading-none mb-3"
              style={{ color: 'var(--text-primary)' }}
            >
              {shopFreshConfig?.heroTitleLead || 'Fresh from Our'}{' '}
              <span
                className="italic font-normal"
                style={{ color: 'var(--accent-terracotta)' }}
              >
                {shopFreshConfig?.heroTitleAccent || 'Oven.'}
              </span>
            </h1>
            <p
              className="text-xs sm:text-sm leading-relaxed"
              style={{ color: 'var(--text-secondary)' }}
            >
              {shopFreshConfig?.heroSubtitle}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-3 shrink-0 w-full sm:w-auto">
            <Link
              to="/custom-cakes"
              className="btn-primary-atelier px-6 py-3.5 text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-sm w-full sm:w-auto"
            >
              <span aria-hidden="true">✦</span>
              <span>{shopFreshConfig?.heroCtaText || 'Order a Custom Cake'}</span>
            </Link>
          </div>
        </section>

        {/* Filter Bar & Sort Controls */}
        <FilterBar
          selectedCategory={selectedCategory}
          onCategoryChange={handleCategoryChange}
          selectedOccasion={selectedOccasion}
          onOccasionChange={handleOccasionChange}
          maxPrice={maxPrice}
          onMaxPriceChange={(val) => {
            setMaxPrice(val)
            setVisibleCount(INITIAL_VISIBLE_COUNT)
          }}
          selectedTags={selectedTags}
          onToggleTag={handleToggleTag}
          inStockOnly={inStockOnly}
          onInStockChange={(val) => {
            setInStockOnly(val)
            setVisibleCount(INITIAL_VISIBLE_COUNT)
          }}
          wishlistOnly={wishlistOnly}
          onWishlistOnlyChange={handleWishlistOnlyChange}
          sortBy={sortBy}
          onSortChange={setUserSortBy}
          searchQuery={searchQuery}
          onSearchChange={(val) => {
            setSearchQuery(val)
            setVisibleCount(INITIAL_VISIBLE_COUNT)
          }}
          totalMatches={filteredAndSortedProducts.length}
          onResetFilters={handleResetFilters}
        />

        {/* Loading Skeletons */}
        {isLoading ? (
          <div
            aria-label="Loading bakery products"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5"
          >
            {Array.from({ length: 8 }).map((_, idx) => (
              <div
                key={idx}
                className="atelier-card overflow-hidden p-4 animate-pulse space-y-3"
              >
                <div className="aspect-[4/3] rounded-xl bg-[#f2dfd3]" />
                <div className="h-3 w-20 rounded bg-[#f2dfd3]" />
                <div className="h-5 w-3/4 rounded bg-[#ebd4c5]" />
                <div className="h-3 w-full rounded bg-[#f2dfd3]" />
                <div className="h-3 w-2/3 rounded bg-[#f2dfd3]" />
                <div className="pt-3 flex items-center justify-between">
                  <div className="h-6 w-16 rounded bg-[#ebd4c5]" />
                  <div className="h-9 w-28 rounded-full bg-[#ebd4c5]" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredAndSortedProducts.length === 0 ? (
          /* Empty State when no products match filters */
          <section
            aria-live="polite"
            className="atelier-card p-10 sm:p-14 text-center max-w-xl mx-auto my-6"
          >
            <div
              className="w-14 h-14 rounded-full mx-auto mb-4 flex items-center justify-center text-2xl"
              style={{
                backgroundColor: 'var(--bg-pill)',
                color: 'var(--accent-terracotta)',
              }}
              aria-hidden="true"
            >
              🥐
            </div>
            <h2 className="font-serif-editorial text-2xl sm:text-3xl font-bold mb-2">
              No bakes match your current filters
            </h2>
            <p
              className="text-xs sm:text-sm mb-6 leading-relaxed"
              style={{ color: 'var(--text-secondary)' }}
            >
              Try broadening your price range, clearing dietary tags, or commission a bespoke
              creation tailored to your exact dietary and flavor preferences.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleResetFilters}
                className="btn-primary-atelier px-6 py-2.5 text-xs cursor-pointer w-full sm:w-auto"
              >
                Reset All Filters
              </button>
              <Link
                to="/custom-cakes"
                className="btn-pill-toggle min-h-[44px] px-5 py-2.5 text-xs border inline-flex items-center justify-center w-full sm:w-auto"
                style={{
                  borderColor: 'var(--border-selected)',
                  backgroundColor: 'var(--bg-card)',
                  color: 'var(--text-primary)',
                }}
              >
                Order a Custom Cake &rarr;
              </Link>
            </div>
          </section>
        ) : (
          /* Product Grid: 4 cols desktop xl, 3 cols lg (1024px), 2 cols tablet, 1 col mobile */
          <div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {visibleProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onQuickView={setQuickViewProduct}
                />
              ))}
            </div>

            {/* Pagination / Load More Button */}
            <div className="mt-10 text-center space-y-3">
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Showing <strong>{visibleProducts.length}</strong> of{' '}
                <strong>{filteredAndSortedProducts.length}</strong> artisanal bakes
              </p>
              {hasMore && (
                <button
                  type="button"
                  onClick={() =>
                    setVisibleCount((prev) =>
                      Math.min(filteredAndSortedProducts.length, prev + 8)
                    )
                  }
                  className="px-7 py-3 rounded-full text-xs font-bold border transition-all hover:bg-[#fceee6] cursor-pointer min-h-[44px]"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--border-selected)',
                    color: 'var(--accent-brown)',
                  }}
                >
                  Load More Oven Drops ({filteredAndSortedProducts.length - visibleCount}{' '}
                  remaining)
                </button>
              )}
            </div>
          </div>
        )}

        {/* Bottom Custom Cake CTA Banner */}
        <section
          className="mt-14 rounded-3xl border p-6 sm:p-10 flex flex-col lg:flex-row items-center justify-between gap-6"
          style={{
            backgroundColor: 'var(--bg-callout)',
            borderColor: '#edd0be',
          }}
        >
          <div className="max-w-xl text-center lg:text-left">
            <span
              className="inline-block text-[10px] font-bold uppercase tracking-widest mb-1.5"
              style={{ color: 'var(--accent-terracotta)' }}
            >
              {shopFreshConfig?.bottomBannerEyebrow || 'Bespoke Cake Atelier'}
            </span>
            <h2 className="font-serif-editorial text-2xl sm:text-3xl font-bold mb-2">
              {shopFreshConfig?.bottomBannerTitle ||
                "Can't find what you want? Order a custom cake."}
            </h2>
            <p
              className="text-xs sm:text-sm leading-relaxed"
              style={{ color: 'var(--text-secondary)' }}
            >
              {shopFreshConfig?.bottomBannerSubtitle}
            </p>
          </div>
          <Link
            to="/custom-cakes"
            className="btn-primary-atelier px-7 py-3.5 text-xs sm:text-sm inline-flex items-center justify-center gap-2 shrink-0 w-full sm:w-auto"
          >
            <span aria-hidden="true">✦</span>
            <span>{shopFreshConfig?.bottomBannerCtaText || 'Build Your Custom Cake'}</span>
          </Link>
        </section>
      </main>

      {/* Quick View Modal */}
      <QuickViewModal
        product={quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
      />

      {/* Shared Footer */}
      <Footer />
    </div>
  )
}
