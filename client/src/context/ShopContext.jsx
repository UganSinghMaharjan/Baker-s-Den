import {
  createContext,
  useContext,
  useState,
  useEffect,
  useMemo,
  useCallback,
} from 'react'
import { PRODUCTS as FALLBACK_PRODUCTS } from '../data/products'
import { MAX_QTY_PER_ITEM } from '../services/paymentService'
import api from '../services/api'

const ShopContext = createContext(null)

export const DEFAULT_SHOP_FRESH_CONFIG = {
  navBadgeText: 'Fresh',
  showNavBadge: true,
  heroBadgeText: 'Daily Hearth & Patisserie Drops',
  heroTitleLead: 'Fresh from Our',
  heroTitleAccent: 'Oven.',
  heroSubtitle:
    'Small-batch signature cakes, 48-hour laminated pastries, and wild-fermented sourdough loaves crafted fresh every morning for same-day pickup or chilled courier delivery.',
  heroCtaText: 'Order a Custom Cake',
  announcementText: '',
  showAnnouncement: false,
  defaultSort: 'popular',
  bottomBannerEyebrow: 'Bespoke Cake Atelier',
  bottomBannerTitle: "Can't find what you want? Order a custom cake.",
  bottomBannerSubtitle:
    'Design your celebration centerpiece from scratch—choose round, heart Lambeth, or banquet rectangle silhouettes, heirloom sponges, botanical compotes, and hand-piped inscriptions.',
  bottomBannerCtaText: 'Build Your Custom Cake',
}

const INITIAL_CART = [
  {
    id: 'prod-5',
    name: 'Cultured Butter Artisan Croissant',
    price: 240,
    weight: '95g (Single)',
    image: '/products/classic-butter-croissant.jpg',
    category: 'Pastries',
    quantity: 1,
  },
  {
    id: 'prod-1',
    name: 'Valrhona Belgian Truffle Cake',
    price: 1650,
    weight: '650g (Serves 6–8)',
    image: '/products/belgian-truffle-cake.jpg',
    category: 'Cakes',
    quantity: 1,
  },
]

const TRACKING_CODE_PATTERN = /^BD[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6,8}$/

// Stores strictly non-PII summary metadata in localStorage (never name, phone, address, or email)
function sanitizeMinimalOrderEntry(entry) {
  if (!entry || typeof entry !== 'object') return null
  const rawCode = entry.trackingCode || entry.trackingId || ''
  const normCode = String(rawCode).replace(/[\s-]+/g, '').toUpperCase().trim()
  if (!TRACKING_CODE_PATTERN.test(normCode) || /^BD\d+$/.test(normCode)) {
    return null
  }
  const formattedCode = `BD-${normCode.slice(2)}`
  const total = Number(entry.grandTotal ?? entry.total ?? entry.totals?.grandTotal ?? 0)
  return {
    trackingCode: formattedCode,
    createdAt: entry.createdAt || new Date().toISOString(),
    statusSnapshot: String(entry.statusSnapshot || entry.orderStatus || 'Placed'),
    grandTotal: Number.isFinite(total) ? total : 0,
  }
}

function sanitizeMinimalOrdersList(list) {
  if (!Array.isArray(list)) return []
  const seen = new Set()
  const out = []
  for (const item of list) {
    const clean = sanitizeMinimalOrderEntry(item)
    if (clean && !seen.has(clean.trackingCode)) {
      seen.add(clean.trackingCode)
      out.push(clean)
    }
  }
  return out.slice(0, 20)
}

export function ShopProvider({ children }) {
  const [products, setProducts] = useState(FALLBACK_PRODUCTS)
  const [shopFreshConfig, setShopFreshConfig] = useState(DEFAULT_SHOP_FRESH_CONFIG)

  const refreshProducts = useCallback(async () => {
    try {
      const res = await api.get('/products', { timeout: 2500 })
      if (Array.isArray(res.data?.products) && res.data.products.length > 0) {
        setProducts(res.data.products)
        return res.data.products
      }
    } catch {
      // Fallback to local products.js when API is down
    }
    return FALLBACK_PRODUCTS
  }, [])

  const refreshShopFresh = useCallback(async () => {
    try {
      const res = await api.get('/shop-fresh', { timeout: 2500 })
      if (res.data?.config && typeof res.data.config === 'object') {
        const merged = { ...DEFAULT_SHOP_FRESH_CONFIG, ...res.data.config }
        setShopFreshConfig(merged)
        return merged
      }
    } catch {
      // Fallback to defaults when API is down
    }
    return DEFAULT_SHOP_FRESH_CONFIG
  }, [])

  useEffect(() => {
    refreshProducts()
    refreshShopFresh()
  }, [refreshProducts, refreshShopFresh])

  const [cartItems, setCartItems] = useState(() => {
    try {
      const saved = localStorage.getItem('bakersden_cart')
      return saved ? JSON.parse(saved) : INITIAL_CART
    } catch {
      return INITIAL_CART
    }
  })

  const [wishlistIds, setWishlistIds] = useState(() => {
    try {
      const saved = localStorage.getItem('bakersden_wishlist')
      return saved ? JSON.parse(saved) : ['prod-2']
    } catch {
      return ['prod-2']
    }
  })

  const [ordersHistory, setOrdersHistory] = useState(() => {
    try {
      // Remove legacy recent-track-ids key from older builds
      localStorage.removeItem('bakersden_recent_track_ids')
      const saved = localStorage.getItem('bakersden_orders')
      if (saved) {
        const parsed = JSON.parse(saved)
        const sanitized = sanitizeMinimalOrdersList(parsed)
        // Migrate existing full-PII entries immediately in storage
        localStorage.setItem('bakersden_orders', JSON.stringify(sanitized))
        return sanitized
      }
      return []
    } catch {
      return []
    }
  })

  const [savedProfile, setSavedProfile] = useState(() => {
    try {
      const saved = localStorage.getItem('bakersden_customer_profile')
      return saved
        ? JSON.parse(saved)
        : {
            name: 'Clara Montgomery',
            phone: '+977 98012 34567',
            email: 'clara.m@designersguild.com',
            addressLine1: 'Baluwatar Road',
            city: 'Kathmandu',
            area: 'Baluwatar',
            postalCode: '44600',
          }
    } catch {
      return null
    }
  })

  const [searchQuery, setSearchQuery] = useState('')
  const [isCartOpen, setIsCartOpen] = useState(false)
  const [toast, setToast] = useState(null)

  useEffect(() => {
    try {
      localStorage.setItem('bakersden_cart', JSON.stringify(cartItems))
    } catch {
      // ignore storage errors
    }
  }, [cartItems])

  useEffect(() => {
    try {
      localStorage.setItem('bakersden_wishlist', JSON.stringify(wishlistIds))
    } catch {
      // ignore storage errors
    }
  }, [wishlistIds])

  useEffect(() => {
    try {
      localStorage.setItem(
        'bakersden_orders',
        JSON.stringify(sanitizeMinimalOrdersList(ordersHistory))
      )
    } catch {
      // ignore storage errors
    }
  }, [ordersHistory])

  // Synchronize cart, wishlist, and order history across multiple open browser tabs
  useEffect(() => {
    const handleStorageSync = (e) => {
      if (!e.key || e.newValue === null) return
      try {
        if (e.key === 'bakersden_cart') {
          const parsed = JSON.parse(e.newValue)
          if (Array.isArray(parsed)) setCartItems(parsed)
        } else if (e.key === 'bakersden_wishlist') {
          const parsed = JSON.parse(e.newValue)
          if (Array.isArray(parsed)) setWishlistIds(parsed)
        } else if (e.key === 'bakersden_orders') {
          const parsed = JSON.parse(e.newValue)
          if (Array.isArray(parsed)) setOrdersHistory(parsed)
        }
      } catch {
        // ignore malformed cross-tab payload
      }
    }
    window.addEventListener('storage', handleStorageSync)
    return () => window.removeEventListener('storage', handleStorageSync)
  }, [])

  const showToast = (message) => {
    setToast(message)
    setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev))
    }, 2800)
  }

  const addToCart = (product, qty = 1) => {
    if (!product || product.inStock === false) return
    let limitReached = false

    setCartItems((prev) => {
      const existing = prev.find((item) => item.id === product.id)
      if (existing) {
        if (existing.quantity + qty > MAX_QTY_PER_ITEM) {
          limitReached = true
        }
        const nextQty = Math.min(MAX_QTY_PER_ITEM, existing.quantity + qty)
        return prev.map((item) =>
          item.id === product.id
            ? { ...item, price: product.price, quantity: nextQty }
            : item
        )
      }
      const nextQty = Math.min(MAX_QTY_PER_ITEM, Math.max(1, qty))
      if (qty > MAX_QTY_PER_ITEM) limitReached = true
      return [
        ...prev,
        {
          id: product.id,
          name: product.name,
          price: product.price,
          weight: product.weight || '',
          image: product.image,
          category: product.category,
          quantity: nextQty,
        },
      ]
    })

    if (limitReached) {
      showToast(
        `Maximum limit of ${MAX_QTY_PER_ITEM} per item reached for "${product.name}"`
      )
    } else {
      showToast(`Added "${product.name}" to your bag`)
    }
  }

  const updateCartItemQuantity = (id, delta) => {
    let limitHit = false
    setCartItems((prev) =>
      prev
        .map((item) => {
          if (item.id !== id) return item
          const target = item.quantity + delta
          if (target > MAX_QTY_PER_ITEM) {
            limitHit = true
            return { ...item, quantity: MAX_QTY_PER_ITEM }
          }
          return { ...item, quantity: Math.max(0, target) }
        })
        .filter((item) => item.quantity > 0)
    )
    if (limitHit) {
      showToast(`Maximum ${MAX_QTY_PER_ITEM} units allowed per item.`)
    }
  }

  const setCartItemDirectQuantity = (id, nextQty) => {
    const numeric = Number(nextQty)
    if (Number.isNaN(numeric) || numeric < 1) {
      setCartItems((prev) => prev.filter((item) => item.id !== id))
      return
    }
    if (numeric > MAX_QTY_PER_ITEM) {
      showToast(`Maximum ${MAX_QTY_PER_ITEM} units allowed per item.`)
    }
    const clamped = Math.min(MAX_QTY_PER_ITEM, Math.max(1, numeric))
    setCartItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, quantity: clamped } : item))
    )
  }

  const removeFromCart = (id) => {
    setCartItems((prev) => prev.filter((item) => item.id !== id))
  }

  const clearCart = () => setCartItems([])

  const saveCustomerProfile = (profileData) => {
    setSavedProfile(profileData)
    try {
      localStorage.setItem('bakersden_customer_profile', JSON.stringify(profileData))
    } catch {
      // ignore
    }
  }

  const saveOrderToHistory = useCallback((orderObj) => {
    const clean = sanitizeMinimalOrderEntry(orderObj)
    if (!clean) return
    setOrdersHistory((prev) => {
      const filtered = prev.filter((o) => o.trackingCode !== clean.trackingCode)
      return [clean, ...filtered].slice(0, 20)
    })
  }, [])

  const removeOrderFromDevice = useCallback((trackingCode) => {
    const norm = String(trackingCode || '').replace(/[\s-]+/g, '').toUpperCase().trim()
    const target = norm.startsWith('BD') ? `BD-${norm.slice(2)}` : norm
    setOrdersHistory((prev) => prev.filter((o) => o.trackingCode !== target))
  }, [])

  const getOrderById = useCallback(
    (trackingCode) => {
      const norm = String(trackingCode || '').replace(/[\s-]+/g, '').toUpperCase().trim()
      const target = norm.startsWith('BD') ? `BD-${norm.slice(2)}` : norm
      return ordersHistory.find((o) => o.trackingCode === target) || null
    },
    [ordersHistory]
  )

  const reorderItems = (orderOrItems) => {
    const items = Array.isArray(orderOrItems) ? orderOrItems : orderOrItems?.items
    if (!Array.isArray(items) || items.length === 0) {
      return { addedCount: 0, skippedNames: [] }
    }
    let addedCount = 0
    const skippedNames = []

    items.forEach((lineItem) => {
      const canonical = products.find((p) => p.id === lineItem.id)
      if (canonical && canonical.inStock) {
        addedCount += 1
        setCartItems((prev) => {
          const existing = prev.find((i) => i.id === canonical.id)
          if (existing) {
            return prev.map((i) =>
              i.id === canonical.id
                ? {
                    ...i,
                    price: canonical.price,
                    quantity: Math.min(
                      MAX_QTY_PER_ITEM,
                      i.quantity + (lineItem.quantity || 1)
                    ),
                  }
                : i
            )
          }
          return [
            ...prev,
            {
              id: canonical.id,
              name: canonical.name,
              price: canonical.price,
              weight: canonical.weight || '',
              image: canonical.image,
              category: canonical.category,
              quantity: Math.min(MAX_QTY_PER_ITEM, lineItem.quantity || 1),
            },
          ]
        })
      } else {
        skippedNames.push(lineItem.name || 'Item')
      }
    })

    if (addedCount > 0 && skippedNames.length > 0) {
      showToast(
        `Added ${addedCount} available item(s). Skipped unavailable/out-of-stock: ${skippedNames.join(', ')}`
      )
    } else if (addedCount > 0) {
      showToast(`Added ${addedCount} ${addedCount === 1 ? 'item' : 'items'} back to your bag!`)
    } else {
      showToast(
        skippedNames.length > 0
          ? `Could not reorder—out of stock or unavailable: ${skippedNames.join(', ')}`
          : 'Items from that order are currently sold out.'
      )
    }
    return { addedCount, skippedNames }
  }

  const toggleWishlist = (productId) => {
    const product = products.find((p) => p.id === productId)
    setWishlistIds((prev) => {
      const exists = prev.includes(productId)
      if (exists) {
        showToast(
          product ? `Removed "${product.name}" from wishlist` : 'Removed from wishlist'
        )
        return prev.filter((id) => id !== productId)
      }
      showToast(product ? `Saved "${product.name}" to wishlist` : 'Saved to wishlist')
      return [...prev, productId]
    })
  }

  const isWishlisted = (productId) => wishlistIds.includes(productId)

  const cartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.quantity, 0),
    [cartItems]
  )

  const cartSubtotal = useMemo(
    () =>
      cartItems.reduce((sum, item) => {
        const liveProd = products.find((p) => p.id === item.id)
        const unitPrice = liveProd ? liveProd.price : item.price
        return sum + unitPrice * item.quantity
      }, 0),
    [cartItems, products]
  )

  const value = {
    products,
    refreshProducts,
    shopFreshConfig,
    setShopFreshConfig,
    refreshShopFresh,
    cartItems,
    cartCount,
    cartSubtotal,
    addToCart,
    updateCartItemQuantity,
    setCartItemDirectQuantity,
    removeFromCart,
    clearCart,
    wishlistIds,
    toggleWishlist,
    isWishlisted,
    ordersHistory,
    saveOrderToHistory,
    removeOrderFromDevice,
    getOrderById,
    reorderItems,
    savedProfile,
    saveCustomerProfile,
    searchQuery,
    setSearchQuery,
    isCartOpen,
    setIsCartOpen,
    toast,
    showToast,
  }

  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useShop() {
  const ctx = useContext(ShopContext)
  if (!ctx) {
    throw new Error('useShop must be used within a ShopProvider')
  }
  return ctx
}
