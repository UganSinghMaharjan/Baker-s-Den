import axios from 'axios'
import { PRODUCTS } from '../data/products'

export const FREE_DELIVERY_THRESHOLD = 1500
export const STANDARD_DELIVERY_FEE = 120
export const TAX_RATE = 0.05 // 5% GST
export const MIN_LEAD_TIME_HOURS = 3
export const MAX_QTY_PER_ITEM = 10

export const COUPONS_LIST = {
  FRESH10: {
    code: 'FRESH10',
    type: 'percent',
    value: 10,
    maxDiscount: 350,
    minSubtotal: 400,
    description: '10% off (up to ₹350) on orders above ₹400',
  },
  WELCOME100: {
    code: 'WELCOME100',
    type: 'flat',
    value: 100,
    minSubtotal: 500,
    description: 'Flat ₹100 off on orders above ₹500',
  },
  ATELIER15: {
    code: 'ATELIER15',
    type: 'percent',
    value: 15,
    maxDiscount: 600,
    minSubtotal: 1500,
    description: '15% off (up to ₹600) on orders above ₹1,500',
  },
}

const getApiBase = () =>
  (import.meta.env && import.meta.env.VITE_API_URL) || 'http://localhost:5000/api'

export function validateCouponCode(rawCode, subtotal) {
  const code = String(rawCode || '').trim().toUpperCase()
  if (!code) {
    return { valid: false, error: 'Please enter a coupon code.' }
  }
  const coupon = COUPONS_LIST[code]
  if (!coupon) {
    return {
      valid: false,
      error: `Invalid coupon "${code}". Try FRESH10, WELCOME100, or ATELIER15.`,
    }
  }
  if (subtotal < coupon.minSubtotal) {
    return {
      valid: false,
      error: `Coupon ${code} requires a minimum subtotal of ₹${coupon.minSubtotal.toLocaleString('en-IN')}.`,
    }
  }

  let discount = 0
  if (coupon.type === 'flat') {
    discount = coupon.value
  } else if (coupon.type === 'percent') {
    discount = Math.round((subtotal * coupon.value) / 100)
    if (coupon.maxDiscount) discount = Math.min(discount, coupon.maxDiscount)
  }
  discount = Math.min(discount, subtotal)

  return {
    valid: true,
    code,
    discount,
    description: coupon.description,
  }
}

export function calculateOrderPricing(
  cartItems,
  deliveryMethod = 'delivery',
  couponCode = '',
  catalogProducts = PRODUCTS
) {
  const productList =
    Array.isArray(catalogProducts) && catalogProducts.length > 0
      ? catalogProducts
      : PRODUCTS
  const lineItems = (cartItems || []).map((item) => {
    const canonical = productList.find((p) => p.id === item.id)
    const price = canonical ? canonical.price : item.price
    const weight = canonical ? canonical.weight : item.weight || ''
    const inStock = canonical ? canonical.inStock : item.inStock !== false
    const quantity = Math.max(1, Math.min(MAX_QTY_PER_ITEM, Number(item.quantity) || 1))
    return {
      ...item,
      price,
      weight,
      inStock,
      quantity,
      lineTotal: price * quantity,
    }
  })

  const outOfStockItems = lineItems.filter((i) => !i.inStock)
  const subtotal = lineItems.reduce((sum, i) => sum + i.lineTotal, 0)
  const deliveryFee =
    deliveryMethod === 'pickup' || subtotal >= FREE_DELIVERY_THRESHOLD || subtotal === 0
      ? 0
      : STANDARD_DELIVERY_FEE

  let discount = 0
  let appliedCoupon = null
  if (couponCode) {
    const res = validateCouponCode(couponCode, subtotal)
    if (res.valid) {
      discount = res.discount
      appliedCoupon = res
    }
  }

  const taxableAmount = Math.max(0, subtotal - discount)
  const tax = Math.round(taxableAmount * TAX_RATE)
  const grandTotal = taxableAmount + tax + deliveryFee

  return {
    lineItems,
    outOfStockItems,
    appliedCoupon,
    totals: {
      subtotal,
      deliveryFee,
      discount,
      tax,
      grandTotal,
    },
  }
}

export async function checkBackendHealth() {
  try {
    const rootUrl = getApiBase().replace(/\/api\/?$/, '')
    const res = await axios.get(rootUrl, { timeout: 1800 })
    return res.data?.status === 'ok'
  } catch {
    return false
  }
}

function loadRazorpaySdk() {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true)
      return
    }
    const script = document.createElement('script')
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.onload = () => resolve(true)
    script.onerror = () => resolve(false)
    document.body.appendChild(script)
  })
}

// Adapter 1: Cash on Delivery / Pay at Pickup
const codAdapter = {
  async createPayment({ order }) {
    return {
      provider: 'cod',
      orderId: order.orderId,
      status: 'Pay at Handover',
    }
  },
  async verifyPayment({ order }) {
    return {
      verified: true,
      order,
    }
  },
}

// Adapter 2: Razorpay Online Payment (UPI / Card via Razorpay Gateway Checkout)
const razorpayAdapter = {
  async createPayment({ trackingCode, orderId, method }) {
    const res = await axios.post(
      `${getApiBase()}/payments/create`,
      { trackingCode: trackingCode || orderId, orderId, method },
      { timeout: 10000 }
    )
    return res.data
  },

  async verifyPayment(verificationPayload) {
    const res = await axios.post(
      `${getApiBase()}/payments/verify`,
      verificationPayload,
      { timeout: 10000 }
    )
    return res.data
  },

  async openCheckoutModal({ session, order, onOpenDemoModal }) {
    // If server returned demo provider because RAZORPAY_KEY_ID is not set, use interactive Demo Payment modal
    if (session.provider === 'demo') {
      return onOpenDemoModal({ session, order })
    }

    const sdkReady = await loadRazorpaySdk()
    if (!sdkReady) {
      return onOpenDemoModal({ session: { ...session, provider: 'demo' }, order })
    }

    return new Promise((resolve, reject) => {
      const rzp = new window.Razorpay({
        key: session.keyId || import.meta.env.VITE_RAZORPAY_KEY_ID,
        amount: session.amount,
        currency: session.currency || 'INR',
        name: "Baker's Den Atelier",
        description: `Order ${order.trackingCode || order.orderId}`,
        order_id: session.gatewayOrderId,
        prefill: {
          name: order.customer.name,
          email: order.customer.email,
          contact: order.customer.phone,
        },
        theme: { color: '#4f2e1b' },
        handler: async (response) => {
          try {
            const verified = await razorpayAdapter.verifyPayment({
              trackingCode: order.trackingCode,
              orderId: order.orderId,
              provider: 'razorpay',
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            })
            resolve(verified)
          } catch (err) {
            reject(
              new Error(
                err.response?.data?.message || 'Payment verification failed. Please retry.'
              )
            )
          }
        },
        modal: {
          ondismiss: () => {
            reject(
              new Error('Payment window was closed before completion. You can retry payment.')
            )
          },
        },
      })

      rzp.on('payment.failed', (resp) => {
        reject(
          new Error(
            resp?.error?.description || 'Payment declined by bank/gateway. Please retry.'
          )
        )
      })

      rzp.open()
    })
  },
}

const ADAPTERS = {
  cod: codAdapter,
  upi: razorpayAdapter,
  card: razorpayAdapter,
}

export const paymentService = {
  getAdapter(method) {
    return ADAPTERS[method] || codAdapter
  },

  async validateCouponOnServer({
    couponCode,
    items = [],
    deliveryMethod = 'delivery',
    customer = {},
    fallbackSubtotal = 0,
  }) {
    const cleanCode = String(couponCode || '').trim().toUpperCase()
    if (!cleanCode) {
      return { valid: false, error: 'Please enter a coupon code.' }
    }
    try {
      const res = await axios.post(
        `${getApiBase()}/coupons/validate`,
        {
          couponCode: cleanCode,
          items: items.map((i) => ({ id: i.id, quantity: i.quantity })),
          deliveryMethod,
          customer: {
            phone: customer?.phone || '',
            email: customer?.email || '',
          },
          subtotal: fallbackSubtotal,
        },
        { timeout: 2500 }
      )
      return { ...res.data, source: 'server' }
    } catch (err) {
      if (err.response && (err.response.status === 400 || err.response.status === 429)) {
        return {
          valid: false,
          code: cleanCode,
          error: err.response.data?.error || 'Invalid or expired coupon code.',
          source: 'server',
        }
      }
      // Graceful offline fallback when backend is unreachable
      return { ...validateCouponCode(cleanCode, fallbackSubtotal), source: 'local' }
    }
  },

  async fetchServerQuote({
    items = [],
    deliveryMethod = 'delivery',
    couponCode = '',
    customer = {},
    catalogProducts = PRODUCTS,
  }) {
    if (!Array.isArray(items) || items.length === 0) {
      return {
        ...calculateOrderPricing([], deliveryMethod, couponCode, catalogProducts),
        source: 'local',
      }
    }
    try {
      const res = await axios.post(
        `${getApiBase()}/orders/quote`,
        {
          items: items.map((i) => ({ id: i.id, quantity: i.quantity })),
          deliveryMethod,
          couponCode,
          customer: {
            phone: customer?.phone || '',
            email: customer?.email || '',
          },
        },
        { timeout: 2500 }
      )
      if (res.data?.totals) {
        return { ...res.data, source: 'server' }
      }
    } catch {
      // Fallback to local pricing when backend is unreachable
    }
    return {
      ...calculateOrderPricing(items, deliveryMethod, couponCode, catalogProducts),
      source: 'local',
    }
  },

  async createOrderOnServer(checkoutPayload) {
    const res = await axios.post(`${getApiBase()}/orders/checkout`, checkoutPayload, {
      timeout: 15000,
    })
    return res.data
  },

  async createPayment({ trackingCode, orderId, order, method }) {
    const adapter = this.getAdapter(method)
    return adapter.createPayment({ trackingCode, orderId, order, method })
  },

  async verifyPayment({ method, ...payload }) {
    const adapter = this.getAdapter(method)
    return adapter.verifyPayment(payload)
  },

  async processOnlinePayment({ order, method, onOpenDemoModal }) {
    const adapter = this.getAdapter(method)
    const session = await adapter.createPayment({
      trackingCode: order.trackingCode,
      orderId: order.orderId,
      order,
      method,
    })
    return adapter.openCheckoutModal({ session, order, onOpenDemoModal })
  },
}
