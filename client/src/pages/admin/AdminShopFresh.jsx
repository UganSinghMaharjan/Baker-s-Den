import { useState, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import api from '../../services/api'
import { useShop } from '../../context/ShopContext'
import { DEFAULT_SHOP_FRESH_CONFIG } from '../../data/shopFreshDefaults'
import { CATEGORIES } from '../../data/products'

const TABS = [
  { id: 'banner', step: '1', label: 'Top Banner & Notice' },
  { id: 'items', step: '2', label: "Today's Items & Stock" },
  { id: 'bottom', step: '3', label: 'Bottom Banner & Order' },
]

export default function AdminShopFresh() {
  const {
    shopFreshConfig,
    setShopFreshConfig,
    refreshShopFresh,
    products,
    refreshProducts,
    showToast,
  } = useShop()

  const [form, setForm] = useState(shopFreshConfig || DEFAULT_SHOP_FRESH_CONFIG)
  const [savedSnapshot, setSavedSnapshot] = useState(
    JSON.stringify(shopFreshConfig || DEFAULT_SHOP_FRESH_CONFIG)
  )
  const [activeTab, setActiveTab] = useState('banner')
  const [loading, setLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [confirmResetOpen, setConfirmResetOpen] = useState(false)
  const [updatingProductId, setUpdatingProductId] = useState(null)

  // Quick filter for Today's Items tab
  const [itemSearch, setItemSearch] = useState('')
  const [itemCategory, setItemCategory] = useState('All')

  useEffect(() => {
    let active = true
    api
      .get('/admin/shop-fresh')
      .then((res) => {
        if (active && res.data?.config) {
          const merged = { ...DEFAULT_SHOP_FRESH_CONFIG, ...res.data.config }
          setForm(merged)
          setSavedSnapshot(JSON.stringify(merged))
          setShopFreshConfig(merged)
        }
      })
      .catch(() => {
        // handled by interceptor
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [setShopFreshConfig])

  const hasUnsavedChanges = useMemo(
    () => JSON.stringify(form) !== savedSnapshot,
    [form, savedSnapshot]
  )

  const filteredProducts = useMemo(() => {
    const q = itemSearch.trim().toLowerCase()
    return products.filter((p) => {
      if (itemCategory !== 'All' && p.category !== itemCategory) return false
      if (q && !p.name.toLowerCase().includes(q) && !p.category.toLowerCase().includes(q)) {
        return false
      }
      return true
    })
  }, [products, itemSearch, itemCategory])

  const inStockCount = useMemo(
    () => products.filter((p) => p.inStock).length,
    [products]
  )

  const handleSave = async (e) => {
    if (e) e.preventDefault()
    if (!form.heroTitleLead.trim() && !form.heroTitleAccent.trim()) {
      showToast('Please enter a headline for the Shop page.')
      setActiveTab('banner')
      return
    }
    setIsSaving(true)
    try {
      const res = await api.put('/admin/shop-fresh', form)
      if (res.data?.config) {
        setForm(res.data.config)
        setSavedSnapshot(JSON.stringify(res.data.config))
        setShopFreshConfig(res.data.config)
        await refreshShopFresh()
        showToast('Saved! Customers now see your updated Shop Fresh page.')
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to save Shop Fresh settings.')
    } finally {
      setIsSaving(false)
    }
  }

  const handleResetDefaults = async () => {
    setConfirmResetOpen(false)
    setIsSaving(true)
    try {
      const res = await api.post('/admin/shop-fresh/reset')
      if (res.data?.config) {
        setForm(res.data.config)
        setSavedSnapshot(JSON.stringify(res.data.config))
        setShopFreshConfig(res.data.config)
        await refreshShopFresh()
        showToast('Restored default Shop Fresh page.')
      }
    } catch {
      showToast('Failed to reset Shop Fresh settings.')
    } finally {
      setIsSaving(false)
    }
  }

  const handleQuickBadgeToggle = async (product, nextBadge) => {
    setUpdatingProductId(product.id)
    try {
      await api.put(`/admin/products/${encodeURIComponent(product.id)}`, {
        badge: nextBadge,
        isNew: nextBadge === 'New',
      })
      await refreshProducts()
      showToast(
        nextBadge
          ? `"${product.name}" marked as "${nextBadge}"`
          : `Cleared tag on "${product.name}"`
      )
    } catch {
      showToast('Failed to update product tag.')
    } finally {
      setUpdatingProductId(null)
    }
  }

  const handleQuickStockToggle = async (product) => {
    setUpdatingProductId(product.id)
    try {
      await api.patch(`/admin/products/${encodeURIComponent(product.id)}/stock`, {
        inStock: !product.inStock,
      })
      await refreshProducts()
      showToast(
        `"${product.name}" is now ${!product.inStock ? 'Available (In Stock)' : 'Sold Out'}`
      )
    } catch {
      showToast('Failed to update stock status.')
    } finally {
      setUpdatingProductId(null)
    }
  }

  if (loading) {
    return (
      <div className="atelier-card p-10 text-center text-xs">
        Loading Shop Fresh editor&hellip;
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Simple Header Strip */}
      <div className="atelier-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <h2 className="font-serif-editorial text-2xl sm:text-3xl font-bold">
              Edit &ldquo;Shop Fresh&rdquo; Page
            </h2>
            {hasUnsavedChanges ? (
              <span
                className="px-2.5 py-0.5 rounded-full text-[10px] font-bold"
                style={{ backgroundColor: '#fef3e2', color: '#9a4d10' }}
              >
                ● Unsaved Changes
              </span>
            ) : (
              <span
                className="px-2.5 py-0.5 rounded-full text-[10px] font-bold"
                style={{
                  backgroundColor: 'var(--success-bg)',
                  color: 'var(--success-color)',
                }}
              >
                ✓ Published Live
              </span>
            )}
          </div>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            Pick a section below, change the text or items, and watch the preview update
            before saving.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            to="/shop"
            className="btn-pill-toggle min-h-[44px] px-4 py-2 text-xs font-bold border inline-flex items-center justify-center gap-1.5"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-selected)',
              color: 'var(--accent-brown)',
            }}
          >
            <span>View Live Shop</span>
            <span aria-hidden="true">&rarr;</span>
          </Link>

          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="btn-primary-atelier px-5 py-2 text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            {isSaving ? 'Saving...' : 'Save & Publish'}
          </button>
        </div>
      </div>

      {/* Clear 3-Step Section Tabs */}
      <div
        role="tablist"
        aria-label="Shop Fresh Editor Sections"
        className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
      >
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className="p-3.5 rounded-2xl border text-left flex items-center gap-3 transition-all cursor-pointer"
              style={{
                backgroundColor: isActive ? 'var(--accent-brown)' : 'var(--bg-card)',
                borderColor: isActive ? 'var(--accent-brown)' : 'var(--border-card)',
                color: isActive ? 'var(--text-on-dark)' : 'var(--text-primary)',
                boxShadow: isActive ? 'var(--shadow-selected)' : 'none',
              }}
            >
              <span
                className="w-7 h-7 rounded-full text-xs font-bold flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: isActive ? 'rgba(255,255,255,0.2)' : 'var(--bg-pill)',
                  color: isActive ? '#fff' : 'var(--accent-brown)',
                }}
              >
                {tab.step}
              </span>
              <span className="text-xs sm:text-sm font-bold">{tab.label}</span>
            </button>
          )
        })}
      </div>

      {/* Main Split View: Left 7 Cols Editor, Right 5 Cols Sticky Live Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT EDITOR COLUMN */}
        <div className="xl:col-span-7 space-y-5">
          {/* TAB 1: TOP BANNER & NOTICE */}
          {activeTab === 'banner' && (
            <form onSubmit={handleSave} className="space-y-5 text-xs">
              {/* Card A: Top Menu Pill & Daily Notice */}
              <section className="atelier-card p-5 sm:p-6 space-y-4">
                <div>
                  <h3 className="font-serif-editorial text-xl font-bold">
                    Top Menu Tag &amp; Daily Notice
                  </h3>
                  <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    Controls the small tag next to &ldquo;Shop&rdquo; in the top menu and an
                    optional notice bar at the very top of the Shop page.
                  </p>
                </div>

                <div
                  className="p-4 rounded-2xl border space-y-3"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-light)',
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label htmlFor="sf-nav-badge" className="font-bold">
                      Small Tag on &ldquo;Shop&rdquo; Menu Button
                    </label>
                    <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.showNavBadge}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, showNavBadge: e.target.checked }))
                        }
                        className="w-4 h-4 shrink-0 rounded accent-[#4f2e1b]"
                      />
                      <span>Show tag</span>
                    </label>
                  </div>
                  <input
                    id="sf-nav-badge"
                    type="text"
                    maxLength={24}
                    disabled={!form.showNavBadge}
                    value={form.navBadgeText}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, navBadgeText: e.target.value }))
                    }
                    placeholder="Fresh"
                    className="atelier-input bg-white disabled:opacity-50"
                  />
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                      Quick ideas:
                    </span>
                    {['Fresh', 'New', 'Open', 'Hot'].map((word) => (
                      <button
                        key={word}
                        type="button"
                        onClick={() =>
                          setForm((p) => ({
                            ...p,
                            showNavBadge: true,
                            navBadgeText: word,
                          }))
                        }
                        className="px-3 py-1 rounded-full text-[10px] font-bold border bg-white hover:bg-[#fceee6] cursor-pointer min-h-[44px] sm:min-h-[28px]"
                        style={{ borderColor: 'var(--border-card)' }}
                      >
                        {word}
                      </button>
                    ))}
                  </div>
                </div>

                <div
                  className="p-4 rounded-2xl border space-y-3"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-light)',
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label htmlFor="sf-announcement" className="font-bold">
                      Top Announcement Bar (Optional)
                    </label>
                    <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.showAnnouncement}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, showAnnouncement: e.target.checked }))
                        }
                        className="w-4 h-4 shrink-0 rounded accent-[#4f2e1b]"
                      />
                      <span>Turn on</span>
                    </label>
                  </div>
                  <input
                    id="sf-announcement"
                    type="text"
                    maxLength={240}
                    value={form.announcementText}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, announcementText: e.target.value }))
                    }
                    placeholder="Example: Hot croissants out at 8:30 AM! Free chilled delivery on orders over ₹1,500."
                    className="atelier-input bg-white"
                  />
                </div>
              </section>

              {/* Card B: Main Welcome Banner */}
              <section className="atelier-card p-5 sm:p-6 space-y-4">
                <div>
                  <h3 className="font-serif-editorial text-xl font-bold">
                    Main Welcome Banner
                  </h3>
                  <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    The big warm welcome box customers see first when opening the Shop page.
                  </p>
                </div>

                <div>
                  <label htmlFor="sf-hero-badge" className="block font-bold mb-1">
                    Small Label Above Headline
                  </label>
                  <input
                    id="sf-hero-badge"
                    type="text"
                    maxLength={80}
                    value={form.heroBadgeText}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, heroBadgeText: e.target.value }))
                    }
                    placeholder="Daily Hearth & Patisserie Drops"
                    className="atelier-input"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="sf-hero-lead" className="block font-bold mb-1">
                      Big Headline (First Part)
                    </label>
                    <input
                      id="sf-hero-lead"
                      type="text"
                      maxLength={80}
                      value={form.heroTitleLead}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, heroTitleLead: e.target.value }))
                      }
                      placeholder="Fresh from Our"
                      className="atelier-input"
                    />
                  </div>
                  <div>
                    <label htmlFor="sf-hero-accent" className="block font-bold mb-1">
                      Highlighted Word (Italic)
                    </label>
                    <input
                      id="sf-hero-accent"
                      type="text"
                      maxLength={60}
                      value={form.heroTitleAccent}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, heroTitleAccent: e.target.value }))
                      }
                      placeholder="Oven."
                      className="atelier-input"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="sf-hero-sub" className="block font-bold mb-1">
                    Short Welcome Description
                  </label>
                  <textarea
                    id="sf-hero-sub"
                    rows={3}
                    maxLength={400}
                    value={form.heroSubtitle}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, heroSubtitle: e.target.value }))
                    }
                    className="atelier-textarea"
                  />
                </div>

                <div>
                  <label htmlFor="sf-hero-cta" className="block font-bold mb-1">
                    Button Text (Links to Custom Cakes)
                  </label>
                  <input
                    id="sf-hero-cta"
                    type="text"
                    maxLength={60}
                    value={form.heroCtaText}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, heroCtaText: e.target.value }))
                    }
                    placeholder="Order a Custom Cake"
                    className="atelier-input"
                  />
                </div>
              </section>
            </form>
          )}

          {/* TAB 2: TODAY'S ITEMS & STOCK */}
          {activeTab === 'items' && (
            <section className="atelier-card p-5 sm:p-6 space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-serif-editorial text-xl font-bold">
                    Today&rsquo;s Bakery Items ({inStockCount} of {products.length} in stock)
                  </h3>
                  <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    Turn items In Stock / Sold Out or highlight them as &ldquo;New / Fresh&rdquo;.
                    Changes save right away.
                  </p>
                </div>
                <Link
                  to="/admin/products"
                  className="btn-pill-toggle min-h-[44px] sm:min-h-[36px] px-3.5 py-1.5 text-xs font-bold border inline-flex items-center"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--border-selected)',
                    color: 'var(--accent-brown)',
                  }}
                >
                  + Add / Edit Photos
                </Link>
              </div>

              {/* Search & Category Filter */}
              <div className="space-y-2.5">
                <label htmlFor="sf-item-search" className="sr-only">
                  Search bakery items
                </label>
                <input
                  id="sf-item-search"
                  type="search"
                  value={itemSearch}
                  onChange={(e) => setItemSearch(e.target.value)}
                  placeholder="Find a cake, croissant, bread, or cookie..."
                  className="atelier-input"
                />
                <div className="flex flex-wrap gap-1.5">
                  {['All', ...CATEGORIES].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setItemCategory(cat)}
                      className="px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer min-h-[44px] sm:min-h-[30px]"
                      style={{
                        backgroundColor:
                          itemCategory === cat ? 'var(--accent-brown)' : 'var(--bg-pill)',
                        color:
                          itemCategory === cat
                            ? 'var(--text-on-dark)'
                            : 'var(--text-secondary)',
                      }}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Clean Item Rows */}
              <div className="divide-y border rounded-2xl overflow-hidden" style={{ borderColor: 'var(--border-light)' }}>
                {filteredProducts.length === 0 ? (
                  <p className="p-6 text-center" style={{ color: 'var(--text-muted)' }}>
                    No items match your search.
                  </p>
                ) : (
                  filteredProducts.map((product) => (
                    <div
                      key={product.id}
                      className="p-3.5 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={product.image}
                          alt={product.name}
                          className="w-12 h-12 rounded-xl object-cover shrink-0 border"
                          style={{ borderColor: 'var(--border-light)' }}
                        />
                        <div className="min-w-0">
                          <p className="font-bold text-sm truncate">{product.name}</p>
                          <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                            {product.category} • ₹{product.price.toLocaleString('en-IN')}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <select
                          aria-label={`Tag for ${product.name}`}
                          disabled={updatingProductId === product.id}
                          value={product.badge || ''}
                          onChange={(e) =>
                            handleQuickBadgeToggle(product, e.target.value)
                          }
                          className="px-3 pr-7 py-1.5 rounded-full border text-[11px] font-bold bg-white cursor-pointer min-h-[44px] sm:min-h-[34px]"
                          style={{ borderColor: 'var(--border-input)' }}
                        >
                          <option value="">No Tag</option>
                          <option value="New">Fresh / New</option>
                          <option value="Best Seller">Best Seller</option>
                          <option value="Sold Out">Sold Out</option>
                        </select>

                        <button
                          type="button"
                          disabled={updatingProductId === product.id}
                          onClick={() => handleQuickStockToggle(product)}
                          className="px-3.5 py-1.5 rounded-full text-[11px] font-bold border cursor-pointer min-w-[92px] min-h-[44px] sm:min-h-[34px]"
                          style={{
                            backgroundColor: product.inStock
                              ? 'var(--success-bg)'
                              : 'var(--error-bg)',
                            borderColor: product.inStock ? '#b7dec0' : '#f5b5b5',
                            color: product.inStock
                              ? 'var(--success-color)'
                              : 'var(--error-color)',
                          }}
                        >
                          {product.inStock ? '✓ In Stock' : '✕ Sold Out'}
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          )}

          {/* TAB 3: BOTTOM BANNER & SORT ORDER */}
          {activeTab === 'bottom' && (
            <form onSubmit={handleSave} className="space-y-5 text-xs">
              <section className="atelier-card p-5 sm:p-6 space-y-4">
                <div>
                  <h3 className="font-serif-editorial text-xl font-bold">
                    Default Product Order
                  </h3>
                  <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    Choose which items appear first when a customer opens the Shop page.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {[
                    { id: 'popular', title: 'Most Popular', desc: 'Best sellers at the top' },
                    { id: 'newest', title: 'Fresh / Newest First', desc: 'Items tagged New/Fresh first' },
                    { id: 'price-asc', title: 'Lowest Price First', desc: 'Budget-friendly pastries first' },
                    { id: 'price-desc', title: 'Highest Price First', desc: 'Signature cakes at the top' },
                  ].map((opt) => {
                    const active = form.defaultSort === opt.id
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setForm((p) => ({ ...p, defaultSort: opt.id }))}
                        className={`option-card p-3.5 text-left cursor-pointer ${
                          active ? 'is-selected' : ''
                        }`}
                      >
                        <p className="font-bold text-xs">{opt.title}</p>
                        <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                          {opt.desc}
                        </p>
                      </button>
                    )
                  })}
                </div>
              </section>

              <section className="atelier-card p-5 sm:p-6 space-y-4">
                <div>
                  <h3 className="font-serif-editorial text-xl font-bold">
                    Bottom Custom Cake Callout
                  </h3>
                  <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    The invitation box at the bottom of the Shop page for custom cake orders.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="sf-bot-eyebrow" className="block font-bold mb-1">
                      Small Eyebrow Label
                    </label>
                    <input
                      id="sf-bot-eyebrow"
                      type="text"
                      maxLength={60}
                      value={form.bottomBannerEyebrow}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, bottomBannerEyebrow: e.target.value }))
                      }
                      className="atelier-input"
                    />
                  </div>
                  <div>
                    <label htmlFor="sf-bot-cta" className="block font-bold mb-1">
                      Button Text
                    </label>
                    <input
                      id="sf-bot-cta"
                      type="text"
                      maxLength={60}
                      value={form.bottomBannerCtaText}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, bottomBannerCtaText: e.target.value }))
                      }
                      className="atelier-input"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="sf-bot-title" className="block font-bold mb-1">
                    Callout Headline
                  </label>
                  <input
                    id="sf-bot-title"
                    type="text"
                    maxLength={140}
                    value={form.bottomBannerTitle}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, bottomBannerTitle: e.target.value }))
                    }
                    className="atelier-input"
                  />
                </div>

                <div>
                  <label htmlFor="sf-bot-sub" className="block font-bold mb-1">
                    Short Description
                  </label>
                  <textarea
                    id="sf-bot-sub"
                    rows={2}
                    maxLength={400}
                    value={form.bottomBannerSubtitle}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, bottomBannerSubtitle: e.target.value }))
                    }
                    className="atelier-textarea"
                  />
                </div>
              </section>
            </form>
          )}
        </div>

        {/* RIGHT STICKY LIVE PREVIEW COLUMN */}
        <aside
          aria-label="Live Shop Page Preview"
          className="xl:col-span-5 xl:sticky xl:top-20 space-y-4"
        >
          <div className="atelier-card p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span
                className="text-[11px] font-bold uppercase tracking-widest"
                style={{ color: 'var(--accent-terracotta)' }}
              >
                Live Customer Preview
              </span>
              <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                Updates as you type
              </span>
            </div>

            {/* Mini Storefront Frame */}
            <div
              className="rounded-2xl border overflow-hidden"
              style={{
                backgroundColor: 'var(--bg-page)',
                borderColor: 'var(--border-card)',
              }}
            >
              {/* Mini Navbar Preview */}
              <div
                className="px-3.5 py-2.5 border-b flex items-center justify-between"
                style={{
                  backgroundColor: 'var(--bg-nav)',
                  borderColor: 'var(--border-light)',
                }}
              >
                <img
                  src="/logo.png"
                  alt="Baker's Den"
                  className="w-6 h-6 rounded-full object-contain"
                />
                <span
                  className="px-3 py-1 rounded-full text-[11px] font-bold inline-flex items-center gap-1.5 border"
                  style={{
                    backgroundColor: '#f4dfd2',
                    color: 'var(--accent-brown)',
                    borderColor: 'var(--border-selected)',
                  }}
                >
                  <span>Shop</span>
                  {form.showNavBadge && (
                    <span
                      className="px-1.5 py-0.2 rounded-full text-[8px] uppercase font-bold"
                      style={{
                        backgroundColor: 'var(--accent-terracotta)',
                        color: '#fff',
                      }}
                    >
                      {form.navBadgeText || 'Fresh'}
                    </span>
                  )}
                </span>
                <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                  Menu
                </span>
              </div>

              <div className="p-3.5 space-y-3">
                {/* Optional Announcement Strip */}
                {form.showAnnouncement && form.announcementText && (
                  <div
                    className="px-3 py-1.5 rounded-xl text-[10px] font-semibold text-center"
                    style={{
                      backgroundColor: 'var(--accent-brown)',
                      color: 'var(--text-on-dark)',
                    }}
                  >
                    ✦ {form.announcementText}
                  </div>
                )}

                {/* Mini Hero Banner */}
                <div
                  className="rounded-xl border p-4 space-y-2"
                  style={{
                    background:
                      'linear-gradient(135deg, rgba(253, 236, 226, 0.96) 0%, rgba(255, 248, 245, 0.96) 100%)',
                    borderColor: 'var(--border-card)',
                  }}
                >
                  {form.heroBadgeText && (
                    <span
                      className="inline-block px-2.5 py-0.5 rounded-full text-[8px] font-bold uppercase tracking-wider"
                      style={{
                        backgroundColor: '#f5dac9',
                        color: 'var(--accent-brown)',
                      }}
                    >
                      ✦ {form.heroBadgeText}
                    </span>
                  )}
                  <h4 className="font-serif-editorial text-2xl font-bold leading-none">
                    {form.heroTitleLead}{' '}
                    <span
                      className="italic font-normal"
                      style={{ color: 'var(--accent-terracotta)' }}
                    >
                      {form.heroTitleAccent}
                    </span>
                  </h4>
                  <p
                    className="text-[10px] leading-relaxed line-clamp-3"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {form.heroSubtitle}
                  </p>
                  <span className="btn-primary-atelier px-3.5 py-1.5 text-[10px] inline-flex items-center gap-1 min-h-0">
                    <span>✦</span>
                    <span>{form.heroCtaText || 'Order a Custom Cake'}</span>
                  </span>
                </div>

                {/* Mini Sample Products Row */}
                <div className="grid grid-cols-2 gap-2">
                  {products.slice(0, 2).map((p) => (
                    <div
                      key={p.id}
                      className="p-2 rounded-xl border bg-white text-[10px]"
                      style={{ borderColor: 'var(--border-light)' }}
                    >
                      <div className="relative aspect-[16/10] rounded-lg overflow-hidden mb-1.5 bg-[#f3e3d8]">
                        <img
                          src={p.image}
                          alt={p.name}
                          className="w-full h-full object-cover"
                        />
                        {p.badge && (
                          <span
                            className="absolute top-1 left-1 px-1.5 py-0.2 rounded-full text-[8px] font-bold"
                            style={{
                              backgroundColor: 'var(--accent-brown)',
                              color: '#fff',
                            }}
                          >
                            {p.badge}
                          </span>
                        )}
                      </div>
                      <p className="font-bold truncate">{p.name}</p>
                      <p style={{ color: 'var(--accent-terracotta)' }}>
                        ₹{p.price.toLocaleString('en-IN')} •{' '}
                        {p.inStock ? 'In Stock' : 'Sold Out'}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Mini Bottom Banner */}
                <div
                  className="rounded-xl border p-3 text-center space-y-1"
                  style={{
                    backgroundColor: 'var(--bg-callout)',
                    borderColor: '#edd0be',
                  }}
                >
                  <span
                    className="block text-[8px] font-bold uppercase tracking-wider"
                    style={{ color: 'var(--accent-terracotta)' }}
                  >
                    {form.bottomBannerEyebrow}
                  </span>
                  <p className="font-serif-editorial text-sm font-bold leading-snug">
                    {form.bottomBannerTitle}
                  </p>
                  <span className="btn-primary-atelier px-3 py-1 text-[9px] inline-block min-h-0">
                    {form.bottomBannerCtaText}
                  </span>
                </div>
              </div>
            </div>

            {/* Save & Reset Controls inside Sticky Card */}
            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(true)}
                disabled={isSaving}
                className="text-xs font-semibold underline px-2 py-1 cursor-pointer min-h-[44px] inline-flex items-center"
                style={{ color: 'var(--text-muted)' }}
              >
                Reset Defaults
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={isSaving}
                className="btn-primary-atelier px-6 py-2.5 text-xs font-bold cursor-pointer disabled:opacity-60 inline-flex items-center justify-center"
              >
                {isSaving ? 'Saving...' : 'Save & Publish Changes'}
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* Reset Confirmation Modal */}
      {confirmResetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Reset"
        >
          <div
            className="fixed inset-0 bg-black/45 backdrop-blur-xs"
            onClick={() => setConfirmResetOpen(false)}
          />
          <div
            className="relative z-10 w-full max-w-sm rounded-3xl border p-6 text-center shadow-2xl space-y-4"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-card)',
            }}
          >
            <h3 className="font-serif-editorial text-2xl font-bold">
              Reset Shop Fresh Page?
            </h3>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              This will restore the default welcome text, top menu tag, and banners.
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="btn-pill-toggle min-h-[44px] px-5 py-2 text-xs font-semibold border cursor-pointer"
                style={{ borderColor: 'var(--border-input)' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleResetDefaults}
                className="btn-primary-atelier px-5 py-2 text-xs font-bold cursor-pointer inline-flex items-center justify-center"
              >
                Yes, Reset
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
