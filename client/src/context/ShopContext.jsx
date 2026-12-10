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

const SAMPLE_PAST_ORDER = {
  orderId: 'BD-20260008',
  createdAt: '2026-11-18T09:15:00.000Z',
  items: [
    {
      id: 'prod-2',
      name: 'Tahitian Vanilla & Strawberry Chantilly',
      category: 'Cakes',
      weight: '700g (Serves 6–8)',
      image: '/products/strawberry-chantilly-cake.jpg',
      price: 1850,
      quantity: 1,
      lineTotal: 1850,
    },
    {
      id: 'prod-7',
      name: 'Fleur de Sel Dark Chocolate Chunk Cookies',
      category: 'Cookies',
      weight: '360g (Box of 6)',
      image: '/products/sea-salt-choco-cookie.jpg',
      price: 580,
      quantity: 1,
      lineTotal: 580,
    },
  ],
  customer: {
    name: 'Clara Montgomery',
    phone: '+977 98012 34567',
    email: 'clara.m@designersguild.com',
  },
  delivery: {
    method: 'delivery',
    addressLine1: 'Baluwatar Road',
    addressLine2: '',
    city: 'Kathmandu',
    area: 'Baluwatar',
    postalCode: '44600',
    notes: 'Call upon arrival near Baluwatar Chowk',
    date: '2026-11-20',
    slot: 'Morning (09:00 – 12:00)',
  },
  gift: {
    isGift: true,
    recipientName: 'Eleanor Vance',
    message: 'Warmest birthday wishes with fresh bakes from the hearth!',
    hidePrices: true,
  },
  payment: {
    method: 'upi',
    provider: 'demo',
    status: 'Paid',
    transactionId: 'pay_demo_849201',
  },
  coupon: {
    code: 'WELCOME100',
    discountAmount: 100,
  },
  totals: {
    subtotal: 2430,
    deliveryFee: 0,
    discount: 100,
    tax: 117,
    grandTotal: 2447,
  },
  orderStatus: 'Out for Delivery',
  statusHistory: [
    {
      status: 'Placed',
      timestamp: '2026-11-18T09:15:00.000Z',
      note: 'Order received at Baker’s Den Atelier.',
    },
    {
      status: 'Confirmed',
      timestamp: '2026-11-18T09:16:00.000Z',
      note: 'Payment verified and bakery slot reserved.',
    },
    {
      status: 'Baking',
      timestamp: '2026-11-20T06:00:00.000Z',
      note: 'Heirloom sponge layered with fresh strawberry compote.',
    },
    {
      status: 'Out for Delivery',
      timestamp: '2026-11-20T09:10:00.000Z',
      note: 'Dispatched via temperature-controlled chilled van.',
    },
  ],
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
      const saved = localStorage.getItem('bakersden_orders')
      if (saved) {
        const parsed = JSON.parse(saved)
        return Array.isArray(parsed) && parsed.length > 0 ? parsed : [SAMPLE_PAST_ORDER]
      }
      return [SAMPLE_PAST_ORDER]
    } catch {
      return [SAMPLE_PAST_ORDER]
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
      localStorage.setItem('bakersden_orders', JSON.stringify(ordersHistory))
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

  const saveOrderToHistory = (orderObj) => {
    if (!orderObj || !orderObj.orderId) return
    setOrdersHistory((prev) => {
      const exists = prev.some((o) => o.orderId === orderObj.orderId)
      if (exists) {
        return prev.map((o) => (o.orderId === orderObj.orderId ? orderObj : o))
      }
      return [orderObj, ...prev]
    })
  }

  const getOrderById = (orderId) => {
    const clean = String(orderId || '').trim().toUpperCase()
    return ordersHistory.find((o) => o.orderId.toUpperCase() === clean) || null
  }

  const reorderItems = (orderObj) => {
    if (!orderObj || !Array.isArray(orderObj.items)) return 0
    let addedCount = 0
    orderObj.items.forEach((lineItem) => {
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
      }
    })
    if (addedCount > 0) {
      showToast(
        `Re-added ${addedCount} ${addedCount === 1 ? 'item' : 'items'} from ${
          orderObj.orderId
        } to your bag!`
      )
    } else {
      showToast('Items from that order are currently sold out.')
    }
    return addedCount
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
