import { useState, useEffect, useRef } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { CATEGORIES, OCCASIONS } from '../data/products'
import { useShop } from '../context/ShopContext'

export default function Navbar({ customCartCount }) {
  const {
    cartItems,
    cartCount,
    cartSubtotal,
    updateCartItemQuantity,
    removeFromCart,
    wishlistIds,
    shopFreshConfig,
    searchQuery,
    setSearchQuery,
    isCartOpen,
    setIsCartOpen,
    toast,
  } = useShop()

  const [isScrolled, setIsScrolled] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [openDropdown, setOpenDropdown] = useState(null)
  const [mobileAccordion, setMobileAccordion] = useState(null)
  const [searchBarOpen, setSearchBarOpen] = useState(false)

  const location = useLocation()
  const navigate = useNavigate()
  const navRef = useRef(null)
  const searchInputRef = useRef(null)

  const effectiveCartCount =
    typeof customCartCount === 'number' && customCartCount > cartCount
      ? customCartCount
      : cartCount

  useEffect(() => {
    const onScroll = () => {
      setIsScrolled(window.scrollY > 10)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (navRef.current && !navRef.current.contains(e.target)) {
        setOpenDropdown(null)
      }
    }
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setOpenDropdown(null)
        setMobileMenuOpen(false)
        setSearchBarOpen(false)
        setIsCartOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [setIsCartOpen])

  useEffect(() => {
    if (searchBarOpen && searchInputRef.current) {
      searchInputRef.current.focus()
    }
  }, [searchBarOpen])

  const handleSearchSubmit = (e) => {
    e.preventDefault()
    setSearchBarOpen(false)
    if (location.pathname !== '/shop') {
      navigate('/shop')
    }
  }

  const isPathActive = (path) => {
    if (path === '/') return location.pathname === '/'
    if (path === '/track') {
      return (
        location.pathname.startsWith('/track') ||
        location.pathname.startsWith('/track-order')
      )
    }
    return location.pathname.startsWith(path)
  }

  return (
    <>
      <header
        ref={navRef}
        className={`sticky top-0 z-40 border-b transition-shadow duration-200 print:hidden ${
          isScrolled ? 'shadow-md' : ''
        }`}
        style={{
          backgroundColor: 'var(--bg-nav)',
          borderColor: 'var(--border-light)',
          boxShadow: isScrolled ? '0 8px 28px rgba(59, 33, 21, 0.08)' : 'none',
        }}
      >
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-10 h-16 sm:h-[70px] flex items-center justify-between gap-3">
          {/* Brand Logo (Logo Only) */}
          <div className="flex items-center shrink-0">
            <Link
              to="/"
              className="inline-flex items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8c5338] rounded-full"
              aria-label="Baker's Den Home"
            >
              <img
                src="/logo.png"
                alt="Baker's Den Logo"
                className="w-11 h-11 sm:w-12 sm:h-12 rounded-full object-contain shrink-0 transition-transform hover:scale-105"
              />
            </Link>
          </div>

          {/* Desktop Navigation Links in Exact Requested Order */}
          <nav
            className="hidden xl:flex items-center gap-1.5 2xl:gap-2"
            aria-label="Main Customer Navigation"
          >
            {/* 1. Home */}
            <Link
              to="/"
              className="px-3 py-2 rounded-full text-xs font-semibold tracking-wide transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8c5338]"
              style={{
                backgroundColor: isPathActive('/') ? 'var(--bg-pill)' : 'transparent',
                color: isPathActive('/') ? 'var(--text-primary)' : 'var(--text-secondary)',
              }}
              aria-current={isPathActive('/') ? 'page' : undefined}
            >
              Home
            </Link>

            {/* 2. Shop (ready-made items) - highlighted */}
            <Link
              to="/shop"
              className="px-3.5 py-2 rounded-full text-xs font-bold tracking-wide transition-all inline-flex items-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8c5338]"
              style={{
                backgroundColor: isPathActive('/shop') ? '#f4dfd2' : 'var(--bg-pill)',
                color: 'var(--accent-brown)',
                border: isPathActive('/shop')
                  ? '1.5px solid var(--border-selected)'
                  : '1px solid var(--border-card)',
              }}
              aria-current={isPathActive('/shop') ? 'page' : undefined}
            >
              <span>Shop</span>
              {shopFreshConfig?.showNavBadge !== false && (
                <span
                  className="px-1.5 py-0.2 rounded-full text-[9px] uppercase tracking-wider font-bold"
                  style={{
                    backgroundColor: 'var(--accent-terracotta)',
                    color: '#fff',
                  }}
                >
                  {shopFreshConfig?.navBadgeText || 'Fresh'}
                </span>
              )}
            </Link>

            {/* 3. Custom Cakes (highlighted pill button) */}
            <Link
              to="/custom-cakes"
              className="px-4 py-2 rounded-full text-xs font-bold tracking-wide transition-all inline-flex items-center gap-1.5 shadow-2xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8c5338]"
              style={{
                backgroundColor: 'var(--accent-brown)',
                color: 'var(--text-on-dark)',
                boxShadow: isPathActive('/custom-cakes')
                  ? '0 0 0 2px #fff8f5, 0 0 0 4px var(--accent-terracotta)'
                  : undefined,
              }}
              aria-current={isPathActive('/custom-cakes') ? 'page' : undefined}
            >
              <span aria-hidden="true">✦</span>
              <span>Custom Cakes</span>
            </Link>

            {/* 4. Categories (Dropdown) */}
            <div
              className="relative"
              onMouseEnter={() => setOpenDropdown('categories')}
              onMouseLeave={() => setOpenDropdown(null)}
            >
              <button
                type="button"
                onClick={() =>
                  setOpenDropdown((prev) => (prev === 'categories' ? null : 'categories'))
                }
                aria-expanded={openDropdown === 'categories'}
                aria-haspopup="true"
                className="px-3 py-2 rounded-full text-xs font-semibold tracking-wide inline-flex items-center gap-1 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8c5338]"
                style={{
                  color:
                    openDropdown === 'categories'
                      ? 'var(--text-primary)'
                      : 'var(--text-secondary)',
                }}
              >
                <span>Categories</span>
                <svg
                  className={`w-3.5 h-3.5 transition-transform ${
                    openDropdown === 'categories' ? 'rotate-180' : ''
                  }`}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>

              {openDropdown === 'categories' && (
                <div
                  role="menu"
                  aria-label="Bakery Categories"
                  className="absolute left-0 top-full pt-1.5 w-52 z-50"
                >
                  <div
                    className="rounded-2xl border p-2 shadow-lg"
                    style={{
                      backgroundColor: 'var(--bg-card)',
                      borderColor: 'var(--border-card)',
                    }}
                  >
                    <Link
                      to="/shop"
                      role="menuitem"
                      className="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold hover:bg-[#fceee6] transition-colors"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      <span>All Ready-Made Bakes</span>
                      <span aria-hidden="true">&rarr;</span>
                    </Link>
                    <div
                      className="my-1 border-t"
                      style={{ borderColor: 'var(--border-light)' }}
                    />
                    {CATEGORIES.map((cat) => (
                      <Link
                        key={cat}
                        to={`/shop?category=${encodeURIComponent(cat)}`}
                        role="menuitem"
                        className="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium hover:bg-[#fceee6] transition-colors"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        <span>{cat}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* 5. Gift Boxes / Occasions (Dropdown) */}
            <div
              className="relative"
              onMouseEnter={() => setOpenDropdown('occasions')}
              onMouseLeave={() => setOpenDropdown(null)}
            >
              <button
                type="button"
                onClick={() =>
                  setOpenDropdown((prev) => (prev === 'occasions' ? null : 'occasions'))
                }
                aria-expanded={openDropdown === 'occasions'}
                aria-haspopup="true"
                className="px-3 py-2 rounded-full text-xs font-semibold tracking-wide inline-flex items-center gap-1 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8c5338]"
                style={{
                  color:
                    openDropdown === 'occasions'
                      ? 'var(--text-primary)'
                      : 'var(--text-secondary)',
                }}
              >
                <span>Gift Boxes / Occasions</span>
                <svg
                  className={`w-3.5 h-3.5 transition-transform ${
                    openDropdown === 'occasions' ? 'rotate-180' : ''
                  }`}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>

              {openDropdown === 'occasions' && (
                <div
                  role="menu"
                  aria-label="Gift Boxes and Occasions"
                  className="absolute left-0 top-full pt-1.5 w-56 z-50"
                >
                  <div
                    className="rounded-2xl border p-2 shadow-lg"
                    style={{
                      backgroundColor: 'var(--bg-card)',
                      borderColor: 'var(--border-card)',
                    }}
                  >
                    {OCCASIONS.map((occ) => (
                      <Link
                        key={occ}
                        to={`/shop?occasion=${encodeURIComponent(occ)}`}
                        role="menuitem"
                        className="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium hover:bg-[#fceee6] transition-colors"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        <span>{occ === 'Gift Boxes' ? 'Assorted Gift Boxes' : `${occ} Cakes & Gifts`}</span>
                      </Link>
                    ))}
                    <div
                      className="my-1 border-t"
                      style={{ borderColor: 'var(--border-light)' }}
                    />
                    <Link
                      to="/custom-cakes"
                      role="menuitem"
                      className="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold hover:bg-[#fceee6] transition-colors"
                      style={{ color: 'var(--accent-terracotta)' }}
                    >
                      <span>Bespoke Celebration Cake</span>
                      <span aria-hidden="true">✦</span>
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* 6. About Us */}
            <Link
              to="/about"
              className="px-3.5 py-2 rounded-full text-xs tracking-wide transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8c5338]"
              style={{
                backgroundColor: isPathActive('/about') ? '#f4dfd2' : 'transparent',
                color: isPathActive('/about') ? 'var(--accent-brown)' : 'var(--text-secondary)',
                fontWeight: isPathActive('/about') ? 700 : 600,
                border: isPathActive('/about')
                  ? '1.5px solid var(--border-selected)'
                  : '1.5px solid transparent',
              }}
              aria-current={isPathActive('/about') ? 'page' : undefined}
            >
              About Us
            </Link>

            {/* 7. Contact */}
            <Link
              to="/contact"
              className="px-3.5 py-2 rounded-full text-xs tracking-wide transition-all whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8c5338]"
              style={{
                backgroundColor: isPathActive('/contact') ? '#f4dfd2' : 'transparent',
                color: isPathActive('/contact') ? 'var(--accent-brown)' : 'var(--text-secondary)',
                fontWeight: isPathActive('/contact') ? 700 : 600,
                border: isPathActive('/contact')
                  ? '1.5px solid var(--border-selected)'
                  : '1.5px solid transparent',
              }}
              aria-current={isPathActive('/contact') ? 'page' : undefined}
            >
              Contact
            </Link>

            {/* 8. Track Order */}
            <Link
              to="/track"
              className="px-3.5 py-2 rounded-full text-xs tracking-wide transition-all whitespace-nowrap inline-flex items-center gap-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8c5338]"
              style={{
                backgroundColor: isPathActive('/track') ? '#f4dfd2' : 'var(--bg-pill)',
                color: 'var(--accent-brown)',
                fontWeight: 700,
                border: isPathActive('/track')
                  ? '1.5px solid var(--accent-brown)'
                  : '1.5px solid var(--border-selected)',
              }}
              aria-current={isPathActive('/track') ? 'page' : undefined}
            >
              Track Order
            </Link>
          </nav>

          {/* Right Side Icons: Search, Wishlist, Cart with Badge, Login/Account, Mobile Hamburger */}
          <div className="flex items-center gap-1.5 sm:gap-2.5">
            {/* Search Icon */}
            <button
              type="button"
              onClick={() => setSearchBarOpen((prev) => !prev)}
              className="relative inline-flex items-center justify-center w-11 h-11 sm:w-10 sm:h-10 rounded-full border transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8c5338]"
              style={{
                backgroundColor: searchBarOpen ? 'var(--bg-pill)' : 'var(--bg-card)',
                borderColor: 'var(--border-input)',
                color: 'var(--text-primary)',
              }}
              aria-label="Toggle product search"
              aria-expanded={searchBarOpen}
            >
              <svg
                className="w-4 h-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
            </button>

            {/* Wishlist Icon */}
            <Link
              to="/shop?wishlist=true"
              className="relative inline-flex items-center justify-center w-11 h-11 sm:w-10 sm:h-10 rounded-full border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8c5338]"
              style={{
                backgroundColor:
                  location.search.includes('wishlist=true') ? 'var(--bg-pill)' : 'var(--bg-card)',
                borderColor: 'var(--border-input)',
                color: 'var(--text-primary)',
              }}
              aria-label={`Wishlist (${wishlistIds.length} saved items)`}
            >
              <svg
                className="w-4 h-4"
                viewBox="0 0 24 24"
                fill={wishlistIds.length > 0 ? 'var(--accent-terracotta)' : 'none'}
                stroke={wishlistIds.length > 0 ? 'var(--accent-terracotta)' : 'currentColor'}
                strokeWidth="2"
                aria-hidden="true"
              >
                <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
              </svg>
              {wishlistIds.length > 0 && (
                <span
                  className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full text-[9px] font-bold flex items-center justify-center"
                  style={{
                    backgroundColor: 'var(--accent-terracotta)',
                    color: '#fff',
                  }}
                >
                  {wishlistIds.length}
                </span>
              )}
            </Link>

            {/* Cart Icon with Item-Count Badge */}
            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              className="relative inline-flex items-center justify-center w-11 h-11 sm:w-10 sm:h-10 rounded-full border transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8c5338]"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-input)',
                color: 'var(--text-primary)',
              }}
              aria-label={`Shopping cart with ${effectiveCartCount} items`}
            >
              <svg
                className="w-4 h-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                aria-hidden="true"
              >
                <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
                <path d="M3 6h18" />
                <path d="M16 10a4 4 0 0 1-8 0" />
              </svg>
              <span
                className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center"
                style={{
                  backgroundColor: 'var(--accent-brown)',
                  color: 'var(--text-on-dark)',
                }}
              >
                {effectiveCartCount}
              </span>
            </button>

            {/* Mobile Hamburger Button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="xl:hidden inline-flex items-center justify-center w-11 h-11 rounded-full border focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8c5338]"
              style={{
                borderColor: 'var(--border-input)',
                backgroundColor: 'var(--bg-card)',
                color: 'var(--text-primary)',
              }}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-slide-drawer"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? (
                <svg
                  className="w-5 h-5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              ) : (
                <svg
                  className="w-5 h-5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="M4 7h16M4 12h16M4 17h16" />
                </svg>
              )}
            </button>
          </div>
        </div>

        {/* Expandable Search Bar Drawer */}
        {searchBarOpen && (
          <div
            className="border-t px-4 sm:px-6 lg:px-10 py-3"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-light)',
            }}
          >
            <form
              onSubmit={handleSearchSubmit}
              className="max-w-[720px] mx-auto flex items-center gap-2"
            >
              <label htmlFor="global-search-input" className="sr-only">
                Search cakes, pastries, sourdough, or dietary tags
              </label>
              <input
                ref={searchInputRef}
                id="global-search-input"
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value)
                  if (location.pathname !== '/shop') {
                    navigate('/shop')
                  }
                }}
                placeholder="Search ready-made cakes, croissants, sourdough, vegan..."
                className="atelier-input flex-1 text-xs sm:text-sm"
              />
              <button
                type="submit"
                className="btn-primary-atelier px-4 sm:px-5 py-2.5 text-xs cursor-pointer shrink-0 whitespace-nowrap"
              >
                <span className="sm:hidden">Search</span>
                <span className="hidden sm:inline">Search Shop</span>
              </button>
            </form>
          </div>
        )}
      </header>

      {/* Mobile Slide-In Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          className="xl:hidden fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation Drawer"
        >
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />

          {/* Slide-in Panel */}
          <div
            id="mobile-slide-drawer"
            className="relative z-10 w-full max-w-[330px] h-full overflow-y-auto p-5 flex flex-col justify-between border-l shadow-2xl"
            style={{
              backgroundColor: 'var(--bg-nav)',
              borderColor: 'var(--border-light)',
            }}
          >
            <div>
              <div className="flex items-center justify-between pb-4 mb-4 border-b" style={{ borderColor: 'var(--border-light)' }}>
                <Link
                  to="/"
                  onClick={() => setMobileMenuOpen(false)}
                  className="inline-flex items-center"
                  aria-label="Baker's Den Home"
                >
                  <img
                    src="/logo.png"
                    alt="Baker's Den"
                    className="w-10 h-10 rounded-full object-contain"
                  />
                </Link>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-11 h-11 sm:w-10 sm:h-10 rounded-full border inline-flex items-center justify-center"
                  style={{
                    borderColor: 'var(--border-input)',
                    backgroundColor: 'var(--bg-card)',
                  }}
                  aria-label="Close navigation menu"
                >
                  ✕
                </button>
              </div>

              {/* Mobile Search */}
              <form onSubmit={handleSearchSubmit} className="mb-4">
                <label htmlFor="mobile-drawer-search" className="sr-only">
                  Search baked goods
                </label>
                <input
                  id="mobile-drawer-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value)
                    if (location.pathname !== '/shop') navigate('/shop')
                  }}
                  placeholder="Search cakes, pastries, cookies..."
                  className="atelier-input text-xs"
                />
              </form>

              <nav className="flex flex-col space-y-1.5" aria-label="Mobile Navigation">
                <Link
                  to="/"
                  className="flex items-center px-3.5 py-2.5 rounded-xl text-sm font-semibold min-h-[44px]"
                  style={{
                    backgroundColor: isPathActive('/') ? 'var(--bg-pill)' : 'transparent',
                    color: 'var(--text-primary)',
                  }}
                >
                  Home
                </Link>

                <Link
                  to="/shop"
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-bold min-h-[44px]"
                  style={{
                    backgroundColor: 'var(--bg-pill)',
                    color: 'var(--accent-brown)',
                    border: '1px solid var(--border-card)',
                  }}
                >
                  <span>Shop (Ready-Made)</span>
                  {shopFreshConfig?.showNavBadge !== false && (
                    <span
                      className="px-2 py-0.5 rounded-full text-[10px] uppercase"
                      style={{ backgroundColor: 'var(--accent-terracotta)', color: '#fff' }}
                    >
                      {shopFreshConfig?.navBadgeText || 'Fresh'}
                    </span>
                  )}
                </Link>

                <Link
                  to="/custom-cakes"
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-bold min-h-[44px]"
                  style={{
                    backgroundColor: 'var(--accent-brown)',
                    color: 'var(--text-on-dark)',
                  }}
                >
                  <span>✦ Custom Cakes</span>
                  <span aria-hidden="true">&rarr;</span>
                </Link>

                {/* Mobile Categories Accordion */}
                <div>
                  <button
                    type="button"
                    onClick={() =>
                      setMobileAccordion((prev) =>
                        prev === 'categories' ? null : 'categories'
                      )
                    }
                    aria-expanded={mobileAccordion === 'categories'}
                    className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold min-h-[44px]"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    <span>Categories</span>
                    <span>{mobileAccordion === 'categories' ? '−' : '+'}</span>
                  </button>
                  {mobileAccordion === 'categories' && (
                    <div className="pl-4 pr-2 py-1 space-y-1">
                      {CATEGORIES.map((cat) => (
                        <Link
                          key={cat}
                          to={`/shop?category=${encodeURIComponent(cat)}`}
                          className="px-3 py-2 rounded-lg text-xs font-medium min-h-[44px] flex items-center"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {cat}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>

                {/* Mobile Gift Boxes / Occasions Accordion */}
                <div>
                  <button
                    type="button"
                    onClick={() =>
                      setMobileAccordion((prev) =>
                        prev === 'occasions' ? null : 'occasions'
                      )
                    }
                    aria-expanded={mobileAccordion === 'occasions'}
                    className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold min-h-[44px]"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    <span>Gift Boxes / Occasions</span>
                    <span>{mobileAccordion === 'occasions' ? '−' : '+'}</span>
                  </button>
                  {mobileAccordion === 'occasions' && (
                    <div className="pl-4 pr-2 py-1 space-y-1">
                      {OCCASIONS.map((occ) => (
                        <Link
                          key={occ}
                          to={`/shop?occasion=${encodeURIComponent(occ)}`}
                          className="px-3 py-2 rounded-lg text-xs font-medium min-h-[44px] flex items-center"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {occ}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>

                <Link
                  to="/about"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-current={isPathActive('/about') ? 'page' : undefined}
                  className="flex items-center px-3.5 py-2.5 rounded-xl text-sm font-semibold min-h-[44px]"
                  style={{
                    backgroundColor: isPathActive('/about') ? '#f4dfd2' : 'transparent',
                    color: 'var(--text-primary)',
                    border: isPathActive('/about')
                      ? '1px solid var(--border-selected)'
                      : '1px solid transparent',
                  }}
                >
                  About Us
                </Link>

                <Link
                  to="/contact"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-current={isPathActive('/contact') ? 'page' : undefined}
                  className="flex items-center px-3.5 py-2.5 rounded-xl text-sm font-semibold min-h-[44px]"
                  style={{
                    backgroundColor: isPathActive('/contact') ? '#f4dfd2' : 'transparent',
                    color: 'var(--text-primary)',
                    border: isPathActive('/contact')
                      ? '1px solid var(--border-selected)'
                      : '1px solid transparent',
                  }}
                >
                  Contact
                </Link>

                <Link
                  to="/track"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-current={isPathActive('/track') ? 'page' : undefined}
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-bold min-h-[44px]"
                  style={{
                    backgroundColor: isPathActive('/track') ? '#f4dfd2' : 'var(--bg-pill)',
                    color: 'var(--accent-brown)',
                    border: '1px solid var(--border-selected)',
                  }}
                >
                  <span>Track Order</span>
                  <span aria-hidden="true">&rarr;</span>
                </Link>
              </nav>
            </div>

            <div className="pt-4 mt-6 border-t text-xs" style={{ borderColor: 'var(--border-light)', color: 'var(--text-muted)' }}>
              <p>Fresh oven drops daily at 08:30 AM</p>
            </div>
          </div>
        </div>
      )}

      {/* Slide-Over Cart Drawer */}
      {isCartOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Your Bakery Bag"
        >
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
            onClick={() => setIsCartOpen(false)}
          />
          <div
            className="relative z-10 w-full max-w-[390px] h-full flex flex-col justify-between p-5 border-l shadow-2xl"
            style={{
              backgroundColor: 'var(--bg-page)',
              borderColor: 'var(--border-light)',
            }}
          >
            <div className="flex items-center justify-between pb-4 border-b" style={{ borderColor: 'var(--border-light)' }}>
              <div>
                <h2 className="font-serif-editorial text-2xl font-bold">Your Bakery Bag</h2>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  {cartCount} {cartCount === 1 ? 'item' : 'items'} selected
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsCartOpen(false)}
                className="w-11 h-11 sm:w-9 sm:h-9 rounded-full border inline-flex items-center justify-center cursor-pointer shrink-0"
                style={{
                  borderColor: 'var(--border-input)',
                  backgroundColor: 'var(--bg-card)',
                }}
                aria-label="Close bag"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-3">
              {cartItems.length === 0 ? (
                <div className="text-center py-12">
                  <p className="font-serif-editorial text-xl mb-1">Your bag is empty</p>
                  <p className="text-xs mb-4" style={{ color: 'var(--text-muted)' }}>
                    Explore our daily oven drops or craft a custom celebration cake.
                  </p>
                  <Link
                    to="/shop"
                    onClick={() => setIsCartOpen(false)}
                    className="btn-primary-atelier px-5 py-2.5 text-xs inline-flex items-center justify-center"
                  >
                    Browse Ready-Made Shop
                  </Link>
                </div>
              ) : (
                cartItems.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-2xl border flex items-center gap-3"
                    style={{
                      backgroundColor: 'var(--bg-card)',
                      borderColor: 'var(--border-card)',
                    }}
                  >
                    <img
                      src={item.image}
                      alt={item.name}
                      className="w-16 h-16 rounded-xl object-cover shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <h3 className="text-xs font-bold truncate">{item.name}</h3>
                      <p className="text-[11px] mb-1.5" style={{ color: 'var(--accent-terracotta)' }}>
                        ₹{item.price.toLocaleString('en-IN')}
                      </p>
                      <div className="flex items-center gap-1.5 sm:gap-2">
                        <button
                          type="button"
                          onClick={() => updateCartItemQuantity(item.id, -1)}
                          className="w-11 h-11 sm:w-7 sm:h-7 rounded-full border text-xs font-bold inline-flex items-center justify-center cursor-pointer"
                          style={{
                            borderColor: 'var(--border-selected)',
                            backgroundColor: 'var(--bg-pill)',
                          }}
                          aria-label={`Decrease ${item.name} quantity`}
                        >
                          &minus;
                        </button>
                        <span className="text-xs font-bold min-w-[18px] text-center">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCartItemQuantity(item.id, 1)}
                          className="w-11 h-11 sm:w-7 sm:h-7 rounded-full border text-xs font-bold inline-flex items-center justify-center cursor-pointer"
                          style={{
                            borderColor: 'var(--border-selected)',
                            backgroundColor: 'var(--bg-pill)',
                          }}
                          aria-label={`Increase ${item.name} quantity`}
                        >
                          +
                        </button>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.id)}
                      className="w-11 h-11 sm:w-8 sm:h-8 rounded-full inline-flex items-center justify-center text-xs opacity-65 hover:opacity-100 cursor-pointer shrink-0"
                      aria-label={`Remove ${item.name}`}
                    >
                      ✕
                    </button>
                  </div>
                ))
              )}
            </div>

            {cartItems.length > 0 && (
              <div className="pt-4 border-t space-y-2.5" style={{ borderColor: 'var(--border-light)' }}>
                <div className="flex items-baseline justify-between">
                  <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    Subtotal
                  </span>
                  <span className="font-serif-editorial text-2xl font-bold">
                    ₹{cartSubtotal.toLocaleString('en-IN')}
                  </span>
                </div>
                <Link
                  to="/checkout"
                  onClick={() => setIsCartOpen(false)}
                  className="btn-primary-atelier w-full py-3 text-xs inline-flex items-center justify-center gap-2"
                >
                  <span>Checkout</span>
                  <span aria-hidden="true">&rarr;</span>
                </Link>
                <Link
                  to="/cart"
                  onClick={() => setIsCartOpen(false)}
                  className="btn-pill-toggle w-full min-h-[44px] py-2.5 text-xs font-semibold border inline-flex items-center justify-center"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--border-selected)',
                    color: 'var(--text-primary)',
                  }}
                >
                  View Full Bag &amp; Edit Items
                </Link>
                <div className="flex items-center justify-between pt-1 text-[11px]">
                  <Link
                    to="/track-order"
                    onClick={() => setIsCartOpen(false)}
                    className="underline font-medium"
                    style={{ color: 'var(--accent-terracotta)' }}
                  >
                    Track an Order
                  </Link>
                  <Link
                    to="/orders"
                    onClick={() => setIsCartOpen(false)}
                    className="underline font-medium"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    Guest Order History
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Live Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 lg:bottom-6 right-4 left-4 sm:left-auto sm:max-w-sm z-50 px-4 py-2.5 rounded-full text-xs font-semibold shadow-lg flex items-center justify-center sm:justify-start gap-2"
          style={{
            backgroundColor: 'var(--accent-brown)',
            color: 'var(--text-on-dark)',
          }}
        >
          <span>✦</span>
          <span>{toast}</span>
        </div>
      )}
    </>
  )
}
