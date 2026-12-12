import axios from 'axios'
import { PRODUCTS } from '../data/products'

export const FREE_DELIVERY_THRESHOLD = 1500
export const STANDARD_DELIVERY_FEE = 120
export const TAX_RATE = 0.05 // 5% GST
export const MIN_LEAD_TIME_HOURS = 3
export const MAX_QTY_PER_ITEM = 10

const getApiBase = () =>
  (import.meta.env && import.meta.env.VITE_API_URL) || 'http://localhost:5000/api'

export function calculateOrderPricing(
  cartItems,
  deliveryMethod = 'delivery',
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

  const discount = 0
  const tax = Math.round(subtotal * TAX_RATE)
  const grandTotal = subtotal + tax + deliveryFee

  return {
    lineItems,
    outOfStockItems,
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

  async fetchServerQuote({
    items = [],
    deliveryMethod = 'delivery',
    catalogProducts = PRODUCTS,
  }) {
    if (!Array.isArray(items) || items.length === 0) {
      return {
        ...calculateOrderPricing([], deliveryMethod, catalogProducts),
        source: 'local',
      }
    }
    try {
      const res = await axios.post(
        `${getApiBase()}/orders/quote`,
        {
          items: items.map((i) => ({ id: i.id, quantity: i.quantity })),
          deliveryMethod,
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
      ...calculateOrderPricing(items, deliveryMethod, catalogProducts),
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
