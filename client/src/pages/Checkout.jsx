import { useState, useEffect, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useShop } from '../context/ShopContext'
import {
  paymentService,
  calculateOrderPricing,
  checkBackendHealth,
  MIN_LEAD_TIME_HOURS,
} from '../services/paymentService'
import Stepper from '../components/Stepper'
import OrderSummary from '../components/OrderSummary'
import PaymentMethodSelector from '../components/PaymentMethodSelector'
import CouponInput from '../components/CouponInput'
import Footer from '../components/Footer'

const CHECKOUT_STORAGE_KEY = 'bakersden_checkout_draft'

const DELIVERY_SLOTS = [
  {
    id: 'early-dawn',
    label: 'Early Dawn (07:30 – 09:00)',
    startHour: 7.5,
    isFull: true,
  },
  {
    id: 'morning',
    label: 'Morning (09:00 – 12:00)',
    startHour: 9,
    isFull: false,
  },
  {
    id: 'afternoon',
    label: 'Afternoon (13:00 – 16:00)',
    startHour: 13,
    isFull: false,
  },
  {
    id: 'evening',
    label: 'Evening (17:00 – 20:00)',
    startHour: 17,
    isFull: false,
  },
]

function formatNptDate(dateObj = new Date()) {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kathmandu',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(dateObj)
  } catch {
    return dateObj.toISOString().split('T')[0]
  }
}

function getDefaultDateString() {
  return formatNptDate(new Date(Date.now() + 86400000))
}

function getTodayDateString() {
  return formatNptDate(new Date())
}

function generateCryptoIdempotencyKey() {
  const bytes = new Uint8Array(8)
  window.crypto.getRandomValues(bytes)
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  return `idem-${Date.now()}-${hex}`
}

export default function Checkout() {
  const {
    products,
    refreshProducts,
    cartItems,
    removeFromCart,
    clearCart,
    savedProfile,
    saveCustomerProfile,
    saveOrderToHistory,
    showToast,
  } = useShop()

  const navigate = useNavigate()

  const [initialDraft] = useState(() => {
    try {
      const raw = localStorage.getItem(CHECKOUT_STORAGE_KEY)
      return raw ? JSON.parse(raw) : null
    } catch {
      return null
    }
  })

  const [currentStep, setCurrentStep] = useState(initialDraft?.currentStep || 1)
  const [maxCompletedStep, setMaxCompletedStep] = useState(
    initialDraft?.maxCompletedStep || 0
  )

  // Step 1: Customer details
  const [fullName, setFullName] = useState(
    initialDraft?.fullName ?? savedProfile?.name ?? 'Clara Montgomery'
  )
  const [phone, setPhone] = useState(
    initialDraft?.phone ?? savedProfile?.phone ?? '01-4511886'
  )
  const [email, setEmail] = useState(
    initialDraft?.email ?? savedProfile?.email ?? 'clara.m@designersguild.com'
  )
  const [saveDetailsForNextTime, setSaveDetailsForNextTime] = useState(
    initialDraft?.saveDetailsForNextTime ?? true
  )

  // Step 2: Delivery or Pickup + Gift options
  const [deliveryMethod, setDeliveryMethod] = useState(
    initialDraft?.deliveryMethod || 'delivery'
  )
  const [addressLine1, setAddressLine1] = useState(
    initialDraft?.addressLine1 ?? savedProfile?.addressLine1 ?? 'Baluwatar'
  )
  const [city, setCity] = useState(
    initialDraft?.city ?? savedProfile?.city ?? 'Kathmandu'
  )
  const [area, setArea] = useState(
    initialDraft?.area ?? savedProfile?.area ?? 'Baluwatar'
  )
  const [postalCode, setPostalCode] = useState(
    initialDraft?.postalCode ?? savedProfile?.postalCode ?? '44600'
  )
  const [deliveryNotes, setDeliveryNotes] = useState(initialDraft?.deliveryNotes || '')
  const [deliveryDate, setDeliveryDate] = useState(
    initialDraft?.deliveryDate || getDefaultDateString()
  )
  const [selectedSlot, setSelectedSlot] = useState(
    initialDraft?.selectedSlot || 'Morning (09:00 – 12:00)'
  )

  // Gift options
  const [isGift, setIsGift] = useState(initialDraft?.isGift || false)
  const [recipientName, setRecipientName] = useState(initialDraft?.recipientName || '')
  const [giftMessage, setGiftMessage] = useState(initialDraft?.giftMessage || '')
  const [hidePrices, setHidePrices] = useState(initialDraft?.hidePrices || false)

  // Step 3: Payment method & Coupon
  const [paymentMethod, setPaymentMethod] = useState(
    initialDraft?.paymentMethod || 'cod'
  )
  const [couponCode, setCouponCode] = useState(initialDraft?.couponCode || '')

  // Step 4: Terms & Submission
  const [agreedToTerms, setAgreedToTerms] = useState(true)
  const [errors, setErrors] = useState({})
  const [isBackendOnline, setIsBackendOnline] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [paymentError, setPaymentError] = useState(null)
  const [pendingOrder, setPendingOrder] = useState(null)
  const [demoModalSession, setDemoModalSession] = useState(null)
  const [orderCompletedRedirecting, setOrderCompletedRedirecting] = useState(false)

  const [idempotencyKey] = useState(
    () => initialDraft?.idempotencyKey || generateCryptoIdempotencyKey()
  )
  const formContainerRef = useRef(null)

  const todayStr = getTodayDateString()
  const localPricing = calculateOrderPricing(cartItems, deliveryMethod, couponCode, products)
  const [serverPricing, setServerPricing] = useState(null)
  const pricing = serverPricing || localPricing

  // Sync authoritative prices & coupon discount from server whenever cart, delivery, coupon, or customer changes
  useEffect(() => {
    if (cartItems.length === 0) return
    let active = true
    paymentService
      .fetchServerQuote({
        items: cartItems,
        deliveryMethod,
        couponCode,
        customer: { phone, email },
        catalogProducts: products,
      })
      .then((quote) => {
        if (!active) return
        setServerPricing(quote)
        if (quote?.couponError && couponCode) {
          setCouponCode('')
          showToast(quote.couponError)
        }
      })
    return () => {
      active = false
    }
  }, [cartItems, deliveryMethod, couponCode, phone, email, products, showToast])

  // Redirect to /cart if cart is empty (unless we just completed an order)
  useEffect(() => {
    if (cartItems.length === 0 && !orderCompletedRedirecting) {
      navigate('/cart?empty=1', { replace: true })
    }
  }, [cartItems.length, orderCompletedRedirecting, navigate])

  // Check backend status on mount
  useEffect(() => {
    let active = true
    checkBackendHealth().then((online) => {
      if (!active) return
      setIsBackendOnline(online)
      if (!online && paymentMethod !== 'cod') {
        setPaymentMethod('cod')
      }
    })
    return () => {
      active = false
    }
  }, [paymentMethod])

  // Persist checkout progress in localStorage so refresh does not lose form data
  useEffect(() => {
    try {
      localStorage.setItem(
        CHECKOUT_STORAGE_KEY,
        JSON.stringify({
          currentStep,
          maxCompletedStep,
          fullName,
          phone,
          email,
          saveDetailsForNextTime,
          deliveryMethod,
          addressLine1,
          city,
          area,
          postalCode,
          deliveryNotes,
          deliveryDate,
          selectedSlot,
          isGift,
          recipientName,
          giftMessage,
          hidePrices,
          paymentMethod,
          couponCode,
          idempotencyKey,
        })
      )
    } catch {
      // ignore storage errors
    }
  }, [
    currentStep,
    maxCompletedStep,
    fullName,
    phone,
    email,
    saveDetailsForNextTime,
    deliveryMethod,
    addressLine1,
    city,
    area,
    postalCode,
    deliveryNotes,
    deliveryDate,
    selectedSlot,
    isGift,
    recipientName,
    giftMessage,
    hidePrices,
    paymentMethod,
    couponCode,
    idempotencyKey,
  ])

  const isSlotBlockedByLeadTime = (slot) => {
    if (slot.isFull) return true
    if (deliveryDate !== todayStr) return false
    const now = new Date()
    const currentHourDecimal = now.getHours() + now.getMinutes() / 60
    return slot.startHour < currentHourDecimal + MIN_LEAD_TIME_HOURS
  }

  const focusFirstInvalidField = (errObj) => {
    const firstKey = Object.keys(errObj)[0]
    if (!firstKey || !formContainerRef.current) return
    const targetEl = formContainerRef.current.querySelector(`[name="${firstKey}"]`)
    if (targetEl && typeof targetEl.focus === 'function') {
      targetEl.focus()
    }
  }

  const validateStep1 = () => {
    const nextErr = {}
    if (!fullName.trim() || fullName.trim().length < 2) {
      nextErr.fullName = 'Please enter your full name (minimum 2 characters).'
    }
    const cleanPhone = phone.replace(/[\s()-]/g, '')
    if (!cleanPhone || !/^\+?[0-9]{8,15}$/.test(cleanPhone)) {
      nextErr.phone = 'Please enter a valid 8–15 digit phone number.'
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErr.email = 'Please enter a valid email address.'
    }
    setErrors(nextErr)
    if (Object.keys(nextErr).length > 0) {
      focusFirstInvalidField(nextErr)
      return false
    }
    if (saveDetailsForNextTime) {
      saveCustomerProfile({
        name: fullName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        addressLine1: addressLine1.trim(),
        city: city.trim(),
        area: area.trim(),
        postalCode: postalCode.trim(),
      })
    }
    return true
  }

  const validateStep2 = () => {
    const nextErr = {}
    if (deliveryMethod === 'delivery') {
      if (!addressLine1.trim() || addressLine1.trim().length < 4) {
        nextErr.addressLine1 = 'Please enter your street address / building name.'
      }
      if (!city.trim() || city.trim().length < 2) {
        nextErr.city = 'Please enter your city.'
      }
      if (!postalCode.trim() || !/^[0-9]{5,6}$/.test(postalCode.trim())) {
        nextErr.postalCode = 'Please enter a valid 5-digit Nepal postal code (e.g. 44600).'
      }
    }
    if (!deliveryDate || deliveryDate < todayStr) {
      nextErr.deliveryDate = 'Please select today or a future date.'
    }
    const matchingSlot = DELIVERY_SLOTS.find((s) => s.label === selectedSlot)
    if (!selectedSlot || (matchingSlot && isSlotBlockedByLeadTime(matchingSlot))) {
      nextErr.selectedSlot = `Please choose an available slot with at least ${MIN_LEAD_TIME_HOURS} hours lead time.`
    }
    if (isGift) {
      if (!recipientName.trim()) {
        nextErr.recipientName = "Please enter the gift recipient's name."
      }
      if (giftMessage.length > 150) {
        nextErr.giftMessage = 'Gift message cannot exceed 150 characters.'
      }
    }
    setErrors(nextErr)
    if (Object.keys(nextErr).length > 0) {
      focusFirstInvalidField(nextErr)
      return false
    }
    if (saveDetailsForNextTime) {
      saveCustomerProfile({
        name: fullName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        addressLine1: addressLine1.trim(),
        city: city.trim(),
        area: area.trim(),
        postalCode: postalCode.trim(),
      })
    }
    return true
  }

  const handleContinueFromStep = (stepNumber) => {
    if (stepNumber === 1) {
      if (!validateStep1()) return
      setMaxCompletedStep((prev) => Math.max(prev, 1))
      setCurrentStep(2)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } else if (stepNumber === 2) {
      if (!validateStep2()) return
      setMaxCompletedStep((prev) => Math.max(prev, 2))
      setCurrentStep(3)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } else if (stepNumber === 3) {
      setMaxCompletedStep((prev) => Math.max(prev, 3))
      setCurrentStep(4)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  const finalizeSuccessfulOrder = (confirmedOrder, submittedPhoneLast4 = '') => {
    const publicCode = confirmedOrder.trackingCode || confirmedOrder.trackingId
    const fallbackDigits = String(confirmedOrder.customer?.phone || '')
      .replace(/\D/g, '')
      .slice(-4)
    const last4 = submittedPhoneLast4 || fallbackDigits

    setOrderCompletedRedirecting(true)
    saveOrderToHistory(confirmedOrder)
    try {
      localStorage.removeItem(CHECKOUT_STORAGE_KEY)
    } catch {
      // ignore
    }
    clearCart()
    showToast(`Order ${publicCode} confirmed!`)
    navigate(`/order-success/${encodeURIComponent(publicCode)}`, {
      replace: true,
      state: { orderReceipt: confirmedOrder, phoneLast4: last4 },
    })
  }

  const handlePlaceOrder = async () => {
    setPaymentError(null)
    if (!validateStep1()) {
      setCurrentStep(1)
      return
    }
    if (!validateStep2()) {
      setCurrentStep(2)
      return
    }
    if (pricing.outOfStockItems.length > 0) {
      setPaymentError(
        `Please remove sold-out item(s) before placing your order: ${pricing.outOfStockItems
          .map((i) => i.name)
          .join(', ')}`
      )
      return
    }
    if (!agreedToTerms) {
      setErrors({ terms: 'Please accept the bakery order terms to continue.' })
      return
    }

    setIsSubmitting(true)

    const checkoutPayload = {
      idempotencyKey,
      items: pricing.lineItems.map((i) => ({
        id: i.id,
        name: i.name,
        quantity: i.quantity,
      })),
      customer: {
        name: fullName.trim(),
        phone: phone.trim(),
        email: email.trim(),
      },
      delivery: {
        method: deliveryMethod,
        addressLine1: addressLine1.trim(),
        city: city.trim(),
        area: area.trim(),
        postalCode: postalCode.trim(),
        notes: deliveryNotes.trim(),
        date: deliveryDate,
        slot: selectedSlot,
      },
      gift: {
        isGift,
        recipientName: isGift ? recipientName.trim() : '',
        message: isGift ? giftMessage.trim().slice(0, 150) : '',
        hidePrices: isGift ? hidePrices : false,
      },
      paymentMethod,
      couponCode: pricing.appliedCoupon?.code || '',
    }

    try {
      // 1. Create order on server (or reuse pendingOrder if retrying online payment)
      let activeOrder = pendingOrder
      if (!activeOrder) {
        try {
          const created = await paymentService.createOrderOnServer(checkoutPayload)
          activeOrder = created.order
          setPendingOrder(activeOrder)
        } catch (serverErr) {
          if (serverErr.response) {
            if (serverErr.response.status === 409) {
              refreshProducts?.()
            }
            setPaymentError(
              serverErr.response.data?.message ||
                'Unable to place your order on the server. Please try again.'
            )
            setIsSubmitting(false)
            return
          }
          // Slow network / timeout safety: retry once with identical idempotencyKey before falling back
          try {
            const retried = await paymentService.createOrderOnServer(checkoutPayload)
            activeOrder = retried.order
            setPendingOrder(activeOrder)
          } catch (retryErr) {
            if (retryErr.response) {
              if (retryErr.response.status === 409) {
                refreshProducts?.()
              }
              setPaymentError(
                retryErr.response.data?.message ||
                  'Unable to place your order on the server. Please try again.'
              )
              setIsSubmitting(false)
              return
            }

            const serverReachable = await checkBackendHealth()
            if (serverReachable) {
              setPaymentError(
                'Your request took too long, but the server is online. Click Place Order again to check status without duplicating your order.'
              )
              setIsSubmitting(false)
              return
            }

            // Graceful offline fallback ONLY when the backend server is confirmed unreachable
            if (paymentMethod === 'cod') {
              const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
              let suffix = ''
              while (!suffix || /^\d+$/.test(suffix)) {
                const bytes = new Uint8Array(6)
                window.crypto.getRandomValues(bytes)
                suffix = ''
                for (let i = 0; i < bytes.length; i += 1) {
                  suffix += alphabet[bytes[i] % alphabet.length]
                }
              }
              const fallbackCode = `BD-${suffix}`
              const offlineOrder = {
                trackingCode: fallbackCode,
                isOfflineFallback: true,
                createdAt: new Date().toISOString(),
                items: pricing.lineItems,
                customer: checkoutPayload.customer,
                delivery: checkoutPayload.delivery,
                gift: checkoutPayload.gift,
                payment: {
                  method: 'cod',
                  provider: 'cod',
                  status: 'Pay at Handover',
                  transactionId: `COD-${fallbackCode}`,
                },
                couponCode: pricing.appliedCoupon?.code || '',
                discountAmount: pricing.totals.discount,
                coupon: {
                  code: pricing.appliedCoupon?.code || '',
                  discountAmount: pricing.totals.discount,
                },
                totals: pricing.totals,
                orderStatus: 'Confirmed',
                statusHistory: [
                  {
                    status: 'Placed',
                    changedBy: 'customer',
                    changedAt: new Date().toISOString(),
                  },
                  {
                    status: 'Confirmed',
                    changedBy: 'system',
                    changedAt: new Date().toISOString(),
                  },
                ],
              }
              setIsSubmitting(false)
              finalizeSuccessfulOrder(offlineOrder)
              return
            }
            throw new Error(
              'Backend server is unreachable for online gateway payment. Please switch to Cash on Delivery / Pay at Pickup.'
            )
          }
        }
      }

      // 2. If COD, order is already confirmed
      if (paymentMethod === 'cod') {
        setIsSubmitting(false)
        finalizeSuccessfulOrder(activeOrder)
        return
      }

      // 3. Online Payment (UPI or Card): open Razorpay or interactive Demo Payment Modal
      const verification = await paymentService.processOnlinePayment({
        order: activeOrder,
        method: paymentMethod,
        onOpenDemoModal: ({ session, order }) =>
          new Promise((resolve, reject) => {
            setDemoModalSession({
              session,
              order,
              resolve,
              reject,
            })
          }),
      })

      setIsSubmitting(false)
      if (verification?.verified && verification?.order) {
        finalizeSuccessfulOrder(verification.order)
      }
    } catch (err) {
      setIsSubmitting(false)
      // Generate a fresh idempotency key for new order creations while keeping pendingOrder for retries
      setPaymentError(
        err.response?.data?.message ||
          err.message ||
          'Payment could not be completed. Your bag is intact—please retry.'
      )
    }
  }

  const handleDemoModalAction = async (outcome) => {
    if (!demoModalSession) return
    const { order, resolve, reject } = demoModalSession
    setDemoModalSession(null)

    if (outcome === 'cancel') {
      reject(
        new Error(
          'Demo payment was cancelled or timed out. Your cart is intact—click Retry Payment to try again.'
        )
      )
      return
    }

    try {
      const res = await paymentService.verifyPayment({
        method: paymentMethod,
        trackingCode: order.trackingCode || order.orderId,
        orderId: order.orderId,
        provider: 'demo',
        demoOutcome: outcome,
      })
      resolve(res)
    } catch (err) {
      reject(
        new Error(
          err.response?.data?.message ||
            'Simulated demo payment failed. Your bag is intact—you can retry payment.'
        )
      )
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Simplified Distraction-Free Checkout Subheader */}
      <div
        className="border-b py-3 px-4 sm:px-6 lg:px-10"
        style={{
          backgroundColor: 'var(--bg-subtle)',
          borderColor: 'var(--border-light)',
        }}
      >
        <div className="max-w-[1400px] mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span
              className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold"
              style={{
                backgroundColor: 'var(--bg-pill)',
                color: 'var(--accent-brown)',
              }}
              aria-hidden="true"
            >
              🔒
            </span>
            <span className="font-serif-editorial text-lg sm:text-xl font-bold">
              Secure Atelier Checkout
            </span>
          </div>
          <Link
            to="/cart"
            className="text-xs font-semibold underline inline-flex items-center gap-1"
            style={{ color: 'var(--accent-brown)' }}
          >
            <span>&larr; Back to Cart</span>
          </Link>
        </div>
      </div>

      <main className="flex-1 max-w-[1400px] w-full mx-auto px-4 sm:px-6 lg:px-10 pt-6 sm:pt-8 pb-16">
        <h1 className="sr-only">Baker&rsquo;s Den Checkout</h1>

        {/* Stepper: Details > Delivery > Payment > Review */}
        <Stepper
          currentStep={currentStep}
          maxCompletedStep={maxCompletedStep}
          onStepSelect={(stepId) => {
            setPaymentError(null)
            setCurrentStep(stepId)
          }}
        />

        {/* Payment Failure / Retry Alert */}
        {paymentError && (
          <div
            role="alert"
            aria-live="assertive"
            className="mb-6 p-4 sm:p-5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            style={{
              backgroundColor: 'var(--error-bg)',
              borderColor: '#f5b5b5',
              color: 'var(--error-color)',
            }}
          >
            <div>
              <h2 className="text-sm font-bold mb-0.5">Payment or Validation Issue</h2>
              <p className="text-xs">{paymentError}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {currentStep === 4 && (
                <button
                  type="button"
                  onClick={handlePlaceOrder}
                  disabled={isSubmitting}
                  className="btn-primary-atelier px-4 py-2 text-xs cursor-pointer"
                >
                  Retry Payment
                </button>
              )}
              <button
                type="button"
                onClick={() => setPaymentError(null)}
                className="text-xs underline px-2 py-1 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Two-Column Checkout Layout */}
        <div
          ref={formContainerRef}
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
        >
          {/* LEFT 7 COLUMNS: Active Step Form */}
          <div className="lg:col-span-7 space-y-6">
            {/* STEP 1: CUSTOMER DETAILS */}
            {currentStep === 1 && (
              <section
                aria-labelledby="step-1-heading"
                className="atelier-card p-6 sm:p-8 space-y-5"
              >
                <div>
                  <span
                    className="text-[11px] font-bold uppercase tracking-widest"
                    style={{ color: 'var(--accent-terracotta)' }}
                  >
                    Step 01 of 04
                  </span>
                  <h2
                    id="step-1-heading"
                    className="font-serif-editorial text-2xl sm:text-3xl font-bold mt-0.5"
                  >
                    Customer Details
                  </h2>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    We&rsquo;ll send your real-time oven status and courier updates here.
                  </p>
                </div>

                <div className="space-y-4">
                  <div>
                    <label
                      htmlFor="checkout-fullname"
                      className="block text-[11px] font-semibold mb-1.5"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      Full Name *
                    </label>
                    <input
                      id="checkout-fullname"
                      name="fullName"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => {
                        setFullName(e.target.value)
                        if (errors.fullName) {
                          setErrors((prev) => ({ ...prev, fullName: undefined }))
                        }
                      }}
                      placeholder="Clara Montgomery"
                      className={`atelier-input ${errors.fullName ? 'has-error' : ''}`}
                    />
                    {errors.fullName && (
                      <p
                        role="alert"
                        className="text-xs mt-1"
                        style={{ color: 'var(--error-color)' }}
                      >
                        {errors.fullName}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="checkout-phone"
                        className="block text-[11px] font-semibold mb-1.5"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        Phone Number (WhatsApp enabled) *
                      </label>
                      <input
                        id="checkout-phone"
                        name="phone"
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => {
                          setPhone(e.target.value)
                          if (errors.phone) {
                            setErrors((prev) => ({ ...prev, phone: undefined }))
                          }
                        }}
                        placeholder="+977 98012 34567"
                        className={`atelier-input ${errors.phone ? 'has-error' : ''}`}
                      />
                      {errors.phone && (
                        <p
                          role="alert"
                          className="text-xs mt-1"
                          style={{ color: 'var(--error-color)' }}
                        >
                          {errors.phone}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="checkout-email"
                        className="block text-[11px] font-semibold mb-1.5"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        Email Address *
                      </label>
                      <input
                        id="checkout-email"
                        name="email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value)
                          if (errors.email) {
                            setErrors((prev) => ({ ...prev, email: undefined }))
                          }
                        }}
                        placeholder="clara.m@designersguild.com"
                        className={`atelier-input ${errors.email ? 'has-error' : ''}`}
                      />
                      {errors.email && (
                        <p
                          role="alert"
                          className="text-xs mt-1"
                          style={{ color: 'var(--error-color)' }}
                        >
                          {errors.email}
                        </p>
                      )}
                    </div>
                  </div>

                  <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer select-none pt-1">
                    <input
                      type="checkbox"
                      checked={saveDetailsForNextTime}
                      onChange={(e) => setSaveDetailsForNextTime(e.target.checked)}
                      className="w-4 h-4 shrink-0 rounded accent-[#4f2e1b]"
                    />
                    <span>Save my details for next time on this device</span>
                  </label>
                </div>

                <div className="pt-3 flex justify-end">
                  <button
                    type="button"
                    onClick={() => handleContinueFromStep(1)}
                    className="btn-primary-atelier px-7 py-3 text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer"
                  >
                    <span>Continue to Delivery</span>
                    <span aria-hidden="true">&rarr;</span>
                  </button>
                </div>
              </section>
            )}

            {/* STEP 2: DELIVERY METHOD & GIFT OPTIONS */}
            {currentStep === 2 && (
              <section
                aria-labelledby="step-2-heading"
                className="atelier-card p-6 sm:p-8 space-y-6"
              >
                <div>
                  <span
                    className="text-[11px] font-bold uppercase tracking-widest"
                    style={{ color: 'var(--accent-terracotta)' }}
                  >
                    Step 02 of 04
                  </span>
                  <h2
                    id="step-2-heading"
                    className="font-serif-editorial text-2xl sm:text-3xl font-bold mt-0.5"
                  >
                    Delivery &amp; Gift Options
                  </h2>
                </div>

                {/* Delivery vs Store Pickup Selector */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setDeliveryMethod('delivery')}
                    aria-pressed={deliveryMethod === 'delivery'}
                    className={`option-card p-4 text-left cursor-pointer ${
                      deliveryMethod === 'delivery' ? 'is-selected' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-serif-editorial text-lg font-bold">
                        ⛟ Home Delivery
                      </span>
                      <span
                        className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                        style={{
                          backgroundColor: 'var(--bg-pill)',
                          color: 'var(--accent-terracotta)',
                        }}
                      >
                        Chilled Van
                      </span>
                    </div>
                    <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                      Temperature-controlled courier to your doorstep (Free above ₹1,500).
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDeliveryMethod('pickup')}
                    aria-pressed={deliveryMethod === 'pickup'}
                    className={`option-card p-4 text-left cursor-pointer ${
                      deliveryMethod === 'pickup' ? 'is-selected' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-serif-editorial text-lg font-bold">
                        ⌂ Store Pickup
                      </span>
                      <span
                        className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                        style={{
                          backgroundColor: 'var(--success-bg)',
                          color: 'var(--success-color)',
                        }}
                      >
                        FREE
                      </span>
                    </div>
                    <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                      Collect directly from Baluwatar, Kathmandu.
                    </p>
                  </button>
                </div>

                {/* Home Delivery Address Form */}
                {deliveryMethod === 'delivery' ? (
                  <div className="space-y-4">
                    <div>
                      <label
                        htmlFor="checkout-addr1"
                        className="block text-[11px] font-semibold mb-1.5"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        Address Line 1 (House / Building / Street) *
                      </label>
                      <input
                        id="checkout-addr1"
                        name="addressLine1"
                        type="text"
                        required
                        value={addressLine1}
                        onChange={(e) => {
                          setAddressLine1(e.target.value)
                          if (errors.addressLine1) {
                            setErrors((prev) => ({ ...prev, addressLine1: undefined }))
                          }
                        }}
                        placeholder="Baluwatar, Kathmandu"
                        className={`atelier-input ${errors.addressLine1 ? 'has-error' : ''}`}
                      />
                      {errors.addressLine1 && (
                        <p
                          role="alert"
                          className="text-xs mt-1"
                          style={{ color: 'var(--error-color)' }}
                        >
                          {errors.addressLine1}
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label
                          htmlFor="checkout-city"
                          className="block text-[11px] font-semibold mb-1.5"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          City *
                        </label>
                        <input
                          id="checkout-city"
                          name="city"
                          type="text"
                          required
                          value={city}
                          onChange={(e) => {
                            setCity(e.target.value)
                            if (errors.city) {
                              setErrors((prev) => ({ ...prev, city: undefined }))
                            }
                          }}
                          placeholder="Kathmandu"
                          className={`atelier-input ${errors.city ? 'has-error' : ''}`}
                        />
                        {errors.city && (
                          <p
                            role="alert"
                            className="text-xs mt-1"
                            style={{ color: 'var(--error-color)' }}
                          >
                            {errors.city}
                          </p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="checkout-area"
                          className="block text-[11px] font-semibold mb-1.5"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          Area / Landmark
                        </label>
                        <input
                          id="checkout-area"
                          name="area"
                          type="text"
                          value={area}
                          onChange={(e) => setArea(e.target.value)}
                          placeholder="Baluwatar / Lazimpat"
                          className="atelier-input"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="checkout-postal"
                          className="block text-[11px] font-semibold mb-1.5"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          Postal Code *
                        </label>
                        <input
                          id="checkout-postal"
                          name="postalCode"
                          type="text"
                          required
                          value={postalCode}
                          onChange={(e) => {
                            setPostalCode(e.target.value)
                            if (errors.postalCode) {
                              setErrors((prev) => ({ ...prev, postalCode: undefined }))
                            }
                          }}
                          placeholder="44600"
                          className={`atelier-input ${errors.postalCode ? 'has-error' : ''}`}
                        />
                        {errors.postalCode && (
                          <p
                            role="alert"
                            className="text-xs mt-1"
                            style={{ color: 'var(--error-color)' }}
                          >
                            {errors.postalCode}
                          </p>
                        )}
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="checkout-delivery-notes"
                        className="block text-[11px] font-semibold mb-1.5"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        Delivery Instructions / Gate Code (Optional)
                      </label>
                      <input
                        id="checkout-delivery-notes"
                        type="text"
                        value={deliveryNotes}
                        onChange={(e) => setDeliveryNotes(e.target.value)}
                        placeholder="e.g., Call upon arrival, do not ring bell..."
                        className="atelier-input"
                      />
                    </div>
                  </div>
                ) : (
                  <div
                    className="p-4 rounded-2xl border text-xs"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-card)',
                    }}
                  >
                    <p className="font-bold mb-1">
                      Pickup Location: Baker&rsquo;s Den Hearth &amp; Atelier
                    </p>
                    <p style={{ color: 'var(--text-secondary)' }}>
                      Baluwatar, Kathmandu • 01-4511886, 01-4516560 • Open Everyday (6:00 AM – 8:00 PM)
                    </p>
                  </div>
                )}

                {/* Date & Time Slot Picker */}
                <div className="pt-2 border-t space-y-4" style={{ borderColor: 'var(--border-light)' }}>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                    <div>
                      <label
                        htmlFor="checkout-date"
                        className="block text-[11px] font-semibold mb-1.5"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {deliveryMethod === 'pickup' ? 'Pickup Date *' : 'Delivery Date *'}
                      </label>
                      <input
                        id="checkout-date"
                        name="deliveryDate"
                        type="date"
                        min={todayStr}
                        value={deliveryDate}
                        onChange={(e) => {
                          setDeliveryDate(e.target.value)
                          if (errors.deliveryDate) {
                            setErrors((prev) => ({ ...prev, deliveryDate: undefined }))
                          }
                        }}
                        className={`atelier-input ${errors.deliveryDate ? 'has-error' : ''}`}
                      />
                      {errors.deliveryDate && (
                        <p
                          role="alert"
                          className="text-xs mt-1"
                          style={{ color: 'var(--error-color)' }}
                        >
                          {errors.deliveryDate}
                        </p>
                      )}
                    </div>

                    <div>
                      <span
                        className="block text-[11px] font-semibold mb-1.5"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        Time Slot (Min. {MIN_LEAD_TIME_HOURS}h Lead Time) *
                      </span>
                      <div className="space-y-2">
                        {DELIVERY_SLOTS.map((slot) => {
                          const blocked = isSlotBlockedByLeadTime(slot)
                          const active = selectedSlot === slot.label && !blocked
                          return (
                            <button
                              key={slot.id}
                              type="button"
                              disabled={blocked}
                              onClick={() => {
                                setSelectedSlot(slot.label)
                                if (errors.selectedSlot) {
                                  setErrors((prev) => ({ ...prev, selectedSlot: undefined }))
                                }
                              }}
                              className={`w-full px-3.5 py-2.5 rounded-xl border text-xs flex items-center justify-between transition-all ${
                                blocked
                                  ? 'opacity-45 cursor-not-allowed'
                                  : 'cursor-pointer'
                              }`}
                              style={{
                                backgroundColor: active
                                  ? 'var(--accent-brown)'
                                  : 'var(--bg-card)',
                                borderColor: active
                                  ? 'var(--accent-brown)'
                                  : 'var(--border-card)',
                                color: active
                                  ? 'var(--text-on-dark)'
                                  : 'var(--text-primary)',
                              }}
                            >
                              <span className="font-semibold">{slot.label}</span>
                              <span className="text-[10px] font-bold">
                                {slot.isFull
                                  ? 'Slot Full'
                                  : blocked
                                    ? 'Lead Time Passed'
                                    : active
                                      ? 'Selected ✓'
                                      : 'Available'}
                              </span>
                            </button>
                          )
                        })}
                      </div>
                      {errors.selectedSlot && (
                        <p
                          role="alert"
                          className="text-xs mt-1"
                          style={{ color: 'var(--error-color)' }}
                        >
                          {errors.selectedSlot}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Gift Options (Optional) */}
                <div
                  className="pt-4 border-t space-y-4"
                  style={{ borderColor: 'var(--border-light)' }}
                >
                  <label className="inline-flex items-center gap-2.5 text-xs sm:text-sm font-bold cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={isGift}
                      onChange={(e) => setIsGift(e.target.checked)}
                      className="rounded accent-[#4f2e1b] w-4 h-4"
                    />
                    <span>🎁 This order is a gift (Add complimentary gift card)</span>
                  </label>

                  {isGift && (
                    <div
                      className="p-4 rounded-2xl border space-y-3"
                      style={{
                        backgroundColor: 'var(--bg-subtle)',
                        borderColor: 'var(--border-card)',
                      }}
                    >
                      <div>
                        <label
                          htmlFor="gift-recipient"
                          className="block text-[11px] font-semibold mb-1"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          Recipient Name *
                        </label>
                        <input
                          id="gift-recipient"
                          name="recipientName"
                          type="text"
                          value={recipientName}
                          onChange={(e) => {
                            setRecipientName(e.target.value)
                            if (errors.recipientName) {
                              setErrors((prev) => ({ ...prev, recipientName: undefined }))
                            }
                          }}
                          placeholder="Eleanor Vance"
                          className={`atelier-input ${errors.recipientName ? 'has-error' : ''}`}
                        />
                        {errors.recipientName && (
                          <p
                            role="alert"
                            className="text-xs mt-1"
                            style={{ color: 'var(--error-color)' }}
                          >
                            {errors.recipientName}
                          </p>
                        )}
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label
                            htmlFor="gift-message"
                            className="text-[11px] font-semibold"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            Hand-Calligraphed Gift Message
                          </label>
                          <span
                            className="text-[10px]"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            {giftMessage.length}/150 chars
                          </span>
                        </div>
                        <textarea
                          id="gift-message"
                          name="giftMessage"
                          rows={2}
                          maxLength={150}
                          value={giftMessage}
                          onChange={(e) => setGiftMessage(e.target.value)}
                          placeholder="Write your warm wishes here..."
                          className="atelier-textarea"
                        />
                      </div>

                      <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={hidePrices}
                          onChange={(e) => setHidePrices(e.target.checked)}
                          className="w-4 h-4 shrink-0 rounded accent-[#4f2e1b]"
                        />
                        <span>Hide prices on the delivery packing slip</span>
                      </label>
                    </div>
                  )}
                </div>

                <div className="pt-2 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setCurrentStep(1)}
                    className="btn-pill-toggle min-h-[44px] px-5 py-2.5 text-xs font-semibold border cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-card)',
                      borderColor: 'var(--border-selected)',
                    }}
                  >
                    &larr; Back
                  </button>
                  <button
                    type="button"
                    onClick={() => handleContinueFromStep(2)}
                    className="btn-primary-atelier px-7 py-3 text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer"
                  >
                    <span>Continue to Payment</span>
                    <span aria-hidden="true">&rarr;</span>
                  </button>
                </div>
              </section>
            )}

            {/* STEP 3: PAYMENT METHOD */}
            {currentStep === 3 && (
              <section
                aria-labelledby="step-3-heading"
                className="atelier-card p-6 sm:p-8 space-y-6"
              >
                <div>
                  <span
                    className="text-[11px] font-bold uppercase tracking-widest"
                    style={{ color: 'var(--accent-terracotta)' }}
                  >
                    Step 03 of 04
                  </span>
                  <h2
                    id="step-3-heading"
                    className="font-serif-editorial text-2xl sm:text-3xl font-bold mt-0.5"
                  >
                    Payment Method
                  </h2>
                </div>

                <PaymentMethodSelector
                  selectedMethod={paymentMethod}
                  onSelectMethod={setPaymentMethod}
                  isBackendOnline={isBackendOnline}
                  hasRazorpayKey={Boolean(import.meta.env?.VITE_RAZORPAY_KEY_ID)}
                />

                {/* Mobile Promo / Daily Coupon Box alongside Payment Method */}
                <div
                  className="lg:hidden p-4 sm:p-5 rounded-2xl border"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-card)',
                  }}
                >
                  <CouponInput
                    inputId="payment-coupon-input"
                    subtotal={pricing.totals.subtotal}
                    cartItems={pricing.lineItems}
                    deliveryMethod={deliveryMethod}
                    customer={{ phone, email }}
                    appliedCoupon={pricing.appliedCoupon}
                    onApplyCoupon={setCouponCode}
                    onRemoveCoupon={() => setCouponCode('')}
                  />
                </div>

                <div className="pt-2 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setCurrentStep(2)}
                    className="btn-pill-toggle min-h-[44px] px-5 py-2.5 text-xs font-semibold border cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-card)',
                      borderColor: 'var(--border-selected)',
                    }}
                  >
                    &larr; Back
                  </button>
                  <button
                    type="button"
                    onClick={() => handleContinueFromStep(3)}
                    className="btn-primary-atelier px-7 py-3 text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer"
                  >
                    <span>Review Order</span>
                    <span aria-hidden="true">&rarr;</span>
                  </button>
                </div>
              </section>
            )}

            {/* STEP 4: REVIEW AND PLACE ORDER */}
            {currentStep === 4 && (
              <section
                aria-labelledby="step-4-heading"
                className="atelier-card p-6 sm:p-8 space-y-6"
              >
                <div>
                  <span
                    className="text-[11px] font-bold uppercase tracking-widest"
                    style={{ color: 'var(--accent-terracotta)' }}
                  >
                    Step 04 of 04
                  </span>
                  <h2
                    id="step-4-heading"
                    className="font-serif-editorial text-2xl sm:text-3xl font-bold mt-0.5"
                  >
                    Review &amp; Place Order
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Customer Card */}
                  <div
                    className="p-4 rounded-2xl border text-xs space-y-1"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-card)',
                    }}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold uppercase tracking-wider text-[10px]" style={{ color: 'var(--text-muted)' }}>
                        Customer Details
                      </span>
                      <button
                        type="button"
                        onClick={() => setCurrentStep(1)}
                        className="font-bold underline cursor-pointer px-2 py-1 -mr-2 min-h-[36px] inline-flex items-center"
                        style={{ color: 'var(--accent-terracotta)' }}
                      >
                        Edit
                      </button>
                    </div>
                    <p className="font-bold text-sm">{fullName}</p>
                    <p style={{ color: 'var(--text-secondary)' }}>{phone}</p>
                    <p style={{ color: 'var(--text-secondary)' }}>{email}</p>
                  </div>

                  {/* Delivery / Pickup Card */}
                  <div
                    className="p-4 rounded-2xl border text-xs space-y-1"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-card)',
                    }}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold uppercase tracking-wider text-[10px]" style={{ color: 'var(--text-muted)' }}>
                        {deliveryMethod === 'pickup' ? 'Store Pickup' : 'Home Delivery'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setCurrentStep(2)}
                        className="font-bold underline cursor-pointer px-2 py-1 -mr-2 min-h-[36px] inline-flex items-center"
                        style={{ color: 'var(--accent-terracotta)' }}
                      >
                        Edit
                      </button>
                    </div>
                    {deliveryMethod === 'pickup' ? (
                      <p className="font-semibold">Baluwatar, Kathmandu</p>
                    ) : (
                      <p className="font-semibold">
                        {addressLine1}, {area ? `${area}, ` : ''}
                        {city} {postalCode}
                      </p>
                    )}
                    <p style={{ color: 'var(--accent-brown)' }}>
                      <strong>Date:</strong> {deliveryDate} • <strong>{selectedSlot}</strong>
                    </p>
                  </div>

                  {/* Gift Card Summary */}
                  <div
                    className="p-4 rounded-2xl border text-xs space-y-1"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-card)',
                    }}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold uppercase tracking-wider text-[10px]" style={{ color: 'var(--text-muted)' }}>
                        Gift Options
                      </span>
                      <button
                        type="button"
                        onClick={() => setCurrentStep(2)}
                        className="font-bold underline cursor-pointer px-2 py-1 -mr-2 min-h-[36px] inline-flex items-center"
                        style={{ color: 'var(--accent-terracotta)' }}
                      >
                        Edit
                      </button>
                    </div>
                    {isGift ? (
                      <>
                        <p className="font-bold">For: {recipientName}</p>
                        {giftMessage && (
                          <p className="italic" style={{ color: 'var(--text-secondary)' }}>
                            &ldquo;{giftMessage}&rdquo;
                          </p>
                        )}
                        {hidePrices && (
                          <p className="text-[11px]" style={{ color: 'var(--accent-terracotta)' }}>
                            ✓ Prices hidden on slip
                          </p>
                        )}
                      </>
                    ) : (
                      <p style={{ color: 'var(--text-muted)' }}>No gift wrap selected</p>
                    )}
                  </div>

                  {/* Payment Summary */}
                  <div
                    className="p-4 rounded-2xl border text-xs space-y-1"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-card)',
                    }}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold uppercase tracking-wider text-[10px]" style={{ color: 'var(--text-muted)' }}>
                        Payment Method
                      </span>
                      <button
                        type="button"
                        onClick={() => setCurrentStep(3)}
                        className="font-bold underline cursor-pointer px-2 py-1 -mr-2 min-h-[36px] inline-flex items-center"
                        style={{ color: 'var(--accent-terracotta)' }}
                      >
                        Edit
                      </button>
                    </div>
                    <p className="font-bold text-sm">
                      {paymentMethod === 'cod'
                        ? 'Cash on Delivery / Pay at Pickup'
                        : paymentMethod === 'upi'
                          ? 'eSewa / Fonepay / Mobile Banking QR'
                          : 'Credit / Debit Card (Gateway)'}
                    </p>
                    <p style={{ color: 'var(--text-secondary)' }}>
                      Total Payable:{' '}
                      <strong>₹{pricing.totals.grandTotal.toLocaleString('en-IN')}</strong>
                    </p>
                  </div>
                </div>

                {/* Terms Checkbox */}
                <div className="pt-2">
                  <label className="inline-flex items-start gap-2.5 text-xs font-medium cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={agreedToTerms}
                      onChange={(e) => {
                        setAgreedToTerms(e.target.checked)
                        if (errors.terms) setErrors({})
                      }}
                      className="w-4 h-4 shrink-0 rounded accent-[#4f2e1b] mt-0.5"
                    />
                    <span>
                      I confirm my delivery details and agree to Baker&rsquo;s Den&rsquo;s
                      fresh-baked order terms &amp; allergen advisory.
                    </span>
                  </label>
                  {errors.terms && (
                    <p
                      role="alert"
                      className="text-xs mt-1"
                      style={{ color: 'var(--error-color)' }}
                    >
                      {errors.terms}
                    </p>
                  )}
                </div>

                <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setCurrentStep(3)}
                    className="btn-pill-toggle min-h-[44px] px-5 py-2.5 text-xs font-semibold border cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-card)',
                      borderColor: 'var(--border-selected)',
                    }}
                  >
                    &larr; Back
                  </button>

                  <button
                    type="button"
                    disabled={isSubmitting || pricing.outOfStockItems.length > 0}
                    onClick={handlePlaceOrder}
                    className="btn-primary-atelier px-8 py-4 text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <span aria-hidden="true">✦</span>
                    <span>
                      {isSubmitting
                        ? 'Processing Order...'
                        : `Place Order • ₹${pricing.totals.grandTotal.toLocaleString('en-IN')}`}
                    </span>
                  </button>
                </div>
              </section>
            )}
          </div>

          {/* RIGHT 5 COLUMNS: Sticky Order Summary */}
          <div className="lg:col-span-5 lg:sticky lg:top-24">
            <OrderSummary
              pricing={pricing}
              deliveryMethod={deliveryMethod}
              customer={{ phone, email }}
              onApplyCoupon={setCouponCode}
              onRemoveCoupon={() => setCouponCode('')}
              onRemoveOutOfStockItem={removeFromCart}
            />
          </div>
        </div>
      </main>

      {/* Mobile Sticky Bottom Place Order Bar */}
      <div
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 border-t px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border-card)',
          boxShadow: 'var(--shadow-sticky)',
        }}
      >
        <div className="max-w-[640px] mx-auto flex items-center justify-between gap-3">
          <div>
            <span className="block text-[10px]" style={{ color: 'var(--text-muted)' }}>
              Grand Total ({pricing.lineItems.length} items)
            </span>
            <span className="font-serif-editorial text-2xl font-bold leading-none">
              ₹{pricing.totals.grandTotal.toLocaleString('en-IN')}
            </span>
          </div>

          {currentStep < 4 ? (
            <button
              type="button"
              onClick={() => handleContinueFromStep(currentStep)}
              className="btn-primary-atelier px-6 py-3 text-xs font-bold cursor-pointer"
            >
              Next Step &rarr;
            </button>
          ) : (
            <button
              type="button"
              disabled={isSubmitting || pricing.outOfStockItems.length > 0}
              onClick={handlePlaceOrder}
              className="btn-primary-atelier px-6 py-3 text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? 'Processing...' : 'Place Order'}
            </button>
          )}
        </div>
      </div>

      {/* Interactive Demo Payment Gateway Modal (when Razorpay test keys are not set) */}
      {demoModalSession && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="demo-gateway-title"
        >
          <div
            className="fixed inset-0 bg-black/55 backdrop-blur-xs"
            onClick={() => handleDemoModalAction('cancel')}
          />

          <div
            className="relative z-10 w-full max-w-md max-h-[90vh] overflow-y-auto rounded-3xl border shadow-2xl"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-selected)',
            }}
          >
            <div
              className="p-5 flex items-center justify-between"
              style={{
                backgroundColor: 'var(--accent-brown)',
                color: 'var(--text-on-dark)',
              }}
            >
              <div className="flex items-center gap-2.5">
                <img
                  src="/logo.png"
                  alt="Baker's Den"
                  className="w-8 h-8 rounded-full object-contain bg-white p-0.5"
                />
                <div>
                  <span className="text-[10px] uppercase tracking-widest opacity-80 block">
                    Demo Payment Gateway
                  </span>
                  <h2 id="demo-gateway-title" className="font-serif-editorial text-xl font-bold">
                    Baker&rsquo;s Den Test Checkout
                  </h2>
                </div>
              </div>
              <span className="font-serif-editorial text-2xl font-bold">
                ₹{demoModalSession.order.totals.grandTotal.toLocaleString('en-IN')}
              </span>
            </div>

            <div className="p-6 space-y-4">
              <div
                className="p-3.5 rounded-2xl border text-xs space-y-1.5"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-light)',
                }}
              >
                <p>
                  <strong>Tracking Code:</strong>{' '}
                  {demoModalSession.order.trackingCode || demoModalSession.order.orderId}
                </p>
                <p>
                  <strong>Method:</strong>{' '}
                  {paymentMethod === 'upi'
                    ? 'eSewa / Fonepay / Mobile Banking Instant QR'
                    : 'Card Gateway Checkout'}
                </p>
                {paymentMethod === 'upi' && (
                  <div className="pt-2 flex flex-col items-center text-center">
                    <div className="p-2.5 rounded-2xl border-2 border-[#41a124] bg-white shadow-xs mb-2">
                      <div className="flex items-center justify-center gap-1.5 mb-1">
                        <span className="px-2 py-0.5 rounded text-[9px] font-bold bg-[#41a124] text-white">
                          eSewa
                        </span>
                        <span className="px-2 py-0.5 rounded text-[9px] font-bold bg-[#c82027] text-white">
                          Fonepay QR
                        </span>
                        <span className="px-2 py-0.5 rounded text-[9px] font-bold bg-[#5c2d91] text-white">
                          Banking QR
                        </span>
                      </div>
                      <svg
                        className="w-32 h-32 mx-auto"
                        viewBox="0 0 100 100"
                        fill="#231812"
                        role="img"
                        aria-label="eSewa and Fonepay QR Code"
                      >
                        <path d="M5,5 h28 v28 h-28 z M10,10 v18 h18 v-18 z M14,14 h10 v10 h-10 z" />
                        <path d="M67,5 h28 v28 h-28 z M72,10 v18 h18 v-18 z M76,14 h10 v10 h-10 z" />
                        <path d="M5,67 h28 v28 h-28 z M10,72 v18 h18 v-18 z M14,76 h10 v10 h-10 z" />
                        <rect x="38" y="8" width="6" height="6" />
                        <rect x="50" y="8" width="10" height="6" />
                        <rect x="38" y="20" width="12" height="6" />
                        <rect x="55" y="20" width="6" height="12" />
                        <rect x="8" y="38" width="12" height="6" />
                        <rect x="26" y="38" width="6" height="12" />
                        <rect x="38" y="38" width="24" height="24" rx="4" fill="#c82027" />
                        <text
                          x="50"
                          y="53"
                          textAnchor="middle"
                          fill="#ffffff"
                          fontSize="8"
                          fontWeight="bold"
                        >
                          PAY
                        </text>
                        <rect x="68" y="38" width="8" height="6" />
                        <rect x="82" y="38" width="12" height="6" />
                        <rect x="68" y="50" width="14" height="6" />
                        <rect x="86" y="50" width="8" height="14" />
                        <rect x="8" y="52" width="14" height="8" />
                        <rect x="38" y="68" width="10" height="8" />
                        <rect x="54" y="68" width="8" height="12" />
                        <rect x="68" y="68" width="12" height="6" />
                        <rect x="86" y="68" width="8" height="10" />
                        <rect x="38" y="82" width="14" height="12" />
                        <rect x="58" y="84" width="16" height="10" />
                        <rect x="80" y="82" width="14" height="12" />
                      </svg>
                      <p className="text-[10px] font-bold mt-1">
                        Baker&rsquo;s Den • Baluwatar, Kathmandu
                      </p>
                    </div>
                  </div>
                )}
                <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Scan with eSewa, Fonepay, Khalti, or Mobile Banking and click confirm below:
                </p>
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => handleDemoModalAction('success')}
                  className="w-full min-h-[44px] py-3 px-4 rounded-full text-xs font-bold cursor-pointer transition-transform active:scale-98"
                  style={{
                    backgroundColor: 'var(--success-color)',
                    color: '#fff',
                  }}
                >
                  ✓ I Have Scanned &amp; Paid (Confirm Payment)
                </button>

                <button
                  type="button"
                  onClick={() => handleDemoModalAction('fail')}
                  className="w-full min-h-[44px] py-3 px-4 rounded-full text-xs font-bold border cursor-pointer"
                  style={{
                    backgroundColor: 'var(--error-bg)',
                    borderColor: '#f5b5b5',
                    color: 'var(--error-color)',
                  }}
                >
                  ✕ Simulate Payment Failure (Test Retry Flow)
                </button>

                <button
                  type="button"
                  onClick={() => handleDemoModalAction('cancel')}
                  className="w-full min-h-[44px] py-2.5 px-4 rounded-full text-xs font-semibold border cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--border-input)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  Cancel / Close Gateway Window
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <Footer hasStickyMobileBar />
    </div>
  )
}
