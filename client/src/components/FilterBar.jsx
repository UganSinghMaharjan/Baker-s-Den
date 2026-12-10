import { CATEGORIES, OCCASIONS, DIETARY_TAGS } from '../data/products'

export default function FilterBar({
  selectedCategory,
  onCategoryChange,
  selectedOccasion,
  onOccasionChange,
  maxPrice,
  onMaxPriceChange,
  selectedTags,
  onToggleTag,
  inStockOnly,
  onInStockChange,
  wishlistOnly,
  onWishlistOnlyChange,
  sortBy,
  onSortChange,
  searchQuery,
  onSearchChange,
  totalMatches,
  onResetFilters,
}) {
  const hasActiveFilters =
    selectedCategory !== 'All' ||
    selectedOccasion !== 'All' ||
    maxPrice < 2500 ||
    selectedTags.length > 0 ||
    inStockOnly ||
    wishlistOnly ||
    searchQuery.trim() !== ''

  return (
    <section
      aria-label="Product Filters and Sorting"
      className="atelier-card p-4 sm:p-6 mb-7 space-y-4"
    >
      {/* Top Row: Search, Sort Dropdown, Result Count */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b" style={{ borderColor: 'var(--border-light)' }}>
        {/* Search Input */}
        <div className="relative flex-1 max-w-md">
          <label htmlFor="shop-filter-search" className="sr-only">
            Search bakery products
          </label>
          <svg
            className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--text-muted)' }}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            id="shop-filter-search"
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search by name, ingredient, or flavor..."
            className="atelier-input pl-10 text-xs sm:text-sm"
          />
        </div>

        {/* Right Controls: Availability, Wishlist, Sort */}
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            Showing <strong style={{ color: 'var(--text-primary)' }}>{totalMatches}</strong>{' '}
            {totalMatches === 1 ? 'creation' : 'creations'}
          </span>

          <div className="flex items-center gap-2 ml-auto sm:ml-0">
            <label
              htmlFor="shop-sort-select"
              className="text-xs font-semibold shrink-0"
              style={{ color: 'var(--text-secondary)' }}
            >
              Sort by:
            </label>
            <select
              id="shop-sort-select"
              value={sortBy}
              onChange={(e) => onSortChange(e.target.value)}
              className="px-3.5 pr-8 py-2 rounded-full border text-xs font-semibold cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8c5338] min-h-[44px] sm:min-h-[40px]"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-input)',
                color: 'var(--text-primary)',
              }}
            >
              <option value="popular">Popular</option>
              <option value="newest">Newest</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
            </select>
          </div>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        <span
          className="text-[11px] font-bold uppercase tracking-wider mr-1"
          style={{ color: 'var(--text-muted)' }}
        >
          Category:
        </span>
        {['All', ...CATEGORIES].map((cat) => {
          const active = selectedCategory === cat
          return (
            <button
              key={cat}
              type="button"
              onClick={() => onCategoryChange(cat)}
              aria-pressed={active}
              className="px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer min-h-[44px] sm:min-h-[36px]"
              style={{
                backgroundColor: active ? 'var(--accent-brown)' : 'var(--bg-pill)',
                color: active ? 'var(--text-on-dark)' : 'var(--text-secondary)',
              }}
            >
              {cat}
            </button>
          )
        })}
      </div>

      {/* Bottom Filter Controls: Occasions, Dietary Tags, Price Range, Availability */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4 pt-2 items-center">
        {/* Dietary Tags */}
        <div className="md:col-span-2 lg:col-span-5 flex flex-wrap items-center gap-1.5">
          <span
            className="text-[11px] font-bold uppercase tracking-wider mr-1"
            style={{ color: 'var(--text-muted)' }}
          >
            Dietary:
          </span>
          {DIETARY_TAGS.map((tag) => {
            const active = selectedTags.includes(tag)
            return (
              <button
                key={tag}
                type="button"
                onClick={() => onToggleTag(tag)}
                aria-pressed={active}
                className="px-3 py-1 rounded-full text-[11px] font-semibold border transition-all cursor-pointer inline-flex items-center gap-1 min-h-[44px] sm:min-h-[32px]"
                style={{
                  backgroundColor: active ? '#f6e3d8' : 'var(--bg-card)',
                  borderColor: active ? 'var(--border-selected)' : 'var(--border-card)',
                  color: active ? 'var(--accent-brown)' : 'var(--text-secondary)',
                }}
              >
                <span>{active ? '✓' : '+'}</span>
                <span>{tag}</span>
              </button>
            )
          })}
        </div>

        {/* Occasion Dropdown + Price Range Slider */}
        <div className="md:col-span-1 lg:col-span-4 flex flex-col sm:flex-row md:flex-wrap xl:flex-nowrap sm:items-center gap-3">
          <div className="flex items-center gap-1.5">
            <label
              htmlFor="occasion-filter"
              className="text-[11px] font-bold uppercase tracking-wider shrink-0"
              style={{ color: 'var(--text-muted)' }}
            >
              Occasion:
            </label>
            <select
              id="occasion-filter"
              value={selectedOccasion}
              onChange={(e) => onOccasionChange(e.target.value)}
              className="px-3 pr-8 py-1.5 rounded-full border text-xs font-medium cursor-pointer min-h-[44px] sm:min-h-[36px]"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-input)',
                color: 'var(--text-primary)',
              }}
            >
              <option value="All">All Occasions</option>
              {OCCASIONS.map((occ) => (
                <option key={occ} value={occ}>
                  {occ}
                </option>
              ))}
            </select>
          </div>

          <div className="flex-1 min-w-[140px]">
            <div className="flex items-center justify-between text-[11px] mb-0.5">
              <label htmlFor="price-range-slider" style={{ color: 'var(--text-muted)' }}>
                Max Price:
              </label>
              <span className="font-bold" style={{ color: 'var(--text-primary)' }}>
                ₹{maxPrice.toLocaleString('en-IN')}
              </span>
            </div>
            <input
              id="price-range-slider"
              type="range"
              min={250}
              max={2500}
              step={50}
              value={maxPrice}
              onChange={(e) => onMaxPriceChange(Number(e.target.value))}
              className="w-full accent-[#4f2e1b] cursor-pointer"
            />
          </div>
        </div>

        {/* Availability, Wishlist & Reset */}
        <div className="md:col-span-1 lg:col-span-3 flex flex-wrap items-center justify-start md:justify-end gap-3">
          <label className="inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer select-none min-h-[44px] sm:min-h-[32px]">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => onInStockChange(e.target.checked)}
              className="w-4 h-4 shrink-0 rounded accent-[#4f2e1b]"
            />
            <span>In Stock</span>
          </label>

          <label className="inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer select-none min-h-[44px] sm:min-h-[32px]">
            <input
              type="checkbox"
              checked={wishlistOnly}
              onChange={(e) => onWishlistOnlyChange(e.target.checked)}
              className="w-4 h-4 shrink-0 rounded accent-[#8c5338]"
            />
            <span>Wishlist</span>
          </label>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="text-xs font-semibold underline ml-1 cursor-pointer min-h-[44px] sm:min-h-[32px] inline-flex items-center"
              style={{ color: 'var(--accent-terracotta)' }}
            >
              Reset
            </button>
          )}
        </div>
      </div>
    </section>
  )
}
