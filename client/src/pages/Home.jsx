import { useState, useMemo, useRef } from 'react'
import axios from 'axios'
import PaymentMethodSelector from '../components/PaymentMethodSelector'
import Footer from '../components/Footer'

const ALL_POUND_OPTIONS = [
  0.5, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20,
]

const SIZES = [
  {
    id: 'bento-0.5lb',
    name: 'Bento Cake (0.5 lb)',
    pounds: 0.5,
    subtitle: 'Serves 1–2 • Petite lunchbox cake',
    basePrice: 950,
    extraLayerPrice: 250,
    frillLabel: 'Petite Bento',
    shape: 'round',
  },
  {
    id: '1-pound',
    name: '1 Pound Cake (1 lb)',
    pounds: 1,
    subtitle: 'Serves 4–6 • Intimate celebration',
    basePrice: 1650,
    extraLayerPrice: 400,
    frillLabel: '1 lb Classic',
    shape: 'round',
  },
  {
    id: '2-pound-heart',
    name: '2 Pounds Heart Lambeth (2 lbs)',
    pounds: 2,
    subtitle: 'Serves 8–12 • Vintage ruffled frills',
    basePrice: 3300,
    extraLayerPrice: 550,
    frillLabel: '2 lbs Heart Frills',
    shape: 'heart',
  },
  {
    id: '3-pound',
    name: '3 Pounds Celebration (3 lbs)',
    pounds: 3,
    subtitle: 'Serves 15–20 • Generous gathering',
    basePrice: 4800,
    extraLayerPrice: 750,
    frillLabel: '3 lbs Atelier',
    shape: 'round',
  },
  {
    id: '5-pound-tier',
    name: '5 Pounds Two-Tier (5 lbs)',
    pounds: 5,
    subtitle: 'Serves 25–35 • Two-tier centerpiece',
    basePrice: 7800,
    extraLayerPrice: 1100,
    frillLabel: '5 lbs Two-Tier',
    shape: 'heart',
  },
  {
    id: '10-pound-grand',
    name: '10 Pounds Three-Tier (10 lbs)',
    pounds: 10,
    subtitle: 'Serves 55–70 • Grand milestone tier',
    basePrice: 15000,
    extraLayerPrice: 2000,
    frillLabel: '10 lbs 3-Tier',
    shape: 'round',
  },
  {
    id: '15-pound-banquet',
    name: '15 Pounds Banquet Slab (15 lbs)',
    pounds: 15,
    subtitle: 'Serves 85–105 • Gala & reception centerpiece',
    basePrice: 22000,
    extraLayerPrice: 2800,
    frillLabel: '15 lbs Banquet',
    shape: 'rectangle',
  },
  {
    id: '20-pound-royal',
    name: '20 Pounds Royal Tier (20 lbs)',
    pounds: 20,
    subtitle: 'Serves 120–150 • Grand wedding & royal banquet',
    basePrice: 29000,
    extraLayerPrice: 3500,
    frillLabel: '20 lbs Royal Showstopper',
    shape: 'rectangle',
  },
]

const SHAPE_OPTIONS = [
  { id: 'round', label: 'Classic Round', symbol: '◯' },
  { id: 'heart', label: 'Heart Lambeth', symbol: '♡' },
  { id: 'rectangle', label: 'Rectangle Slab', symbol: '▭' },
]

const SPONGES = [
  {
    id: 'vanilla',
    name: 'Tahitian Vanilla Bean',
    shortName: 'Tahitian Vanilla Bean',
    price: 0,
    badge: "Chef's Pick",
    desc: 'Single-origin & cold-churned butter crumb',
    tags: ['FLORAL', 'LIGHT', 'DAIRY'],
    image: '/sponges/vanilla.jpg',
  },
  {
    id: 'valrhona',
    name: 'Valrhona 70% Dark',
    shortName: 'Valrhona 70% Dark',
    price: 350,
    badge: null,
    desc: 'Guanaja chocolate & espresso infusion',
    tags: ['INTENSE', 'RICH', 'DARK'],
    image: '/sponges/valrhona.jpg',
  },
  {
    id: 'apple',
    name: 'Spiced Apple & Ceylon',
    shortName: 'Spiced Apple & Ceylon',
    price: 300,
    badge: 'Autumn Drop',
    desc: 'Slow-caramelized Himalayan apples',
    tags: ['SPICED', 'TART'],
    image: '/sponges/apple.jpg',
  },
  {
    id: 'espresso',
    name: 'Espresso & Hazelnut',
    shortName: 'Espresso & Hazelnut',
    price: 400,
    badge: null,
    desc: 'Single-estate Arabica & Piedmont praline',
    tags: ['ROASTED', 'WARM'],
    image: '/sponges/espresso.jpg',
  },
  {
    id: 'pistachio',
    name: 'Cardamom Pistachio',
    shortName: 'Cardamom Pistachio',
    price: 450,
    badge: null,
    desc: 'Sicilian pistachio & almond meal',
    tags: ['HERBACEOUS', 'NUT-HEAVY'],
    image: '/sponges/pistachio.jpg',
  },
  {
    id: 'frangipane',
    name: 'Almond Frangipane',
    shortName: 'Almond Frangipane',
    price: 350,
    badge: null,
    desc: 'Orange blossom water & crushed marzipan',
    tags: ['NUTTY', 'TENDER'],
    image: '/sponges/frangipane.jpg',
  },
]

const FILLINGS = [
  {
    id: 'strawberry-rose',
    name: 'Wild Strawberry & Rose Compote',
    shortName: 'Wild Strawberry Compote',
    price: 250,
  },
  {
    id: 'cherry-confit',
    name: 'Darjeeling Morello Cherry Confit',
    shortName: 'Morello Cherry Confit',
    price: 300,
  },
  {
    id: 'lemon-curd',
    name: 'Meyer Lemon & Cardamom Curd',
    shortName: 'Meyer Lemon Curd',
    price: 200,
  },
  {
    id: 'pistachio-crunch',
    name: 'Roasted Pistachio Praline Crunch',
    shortName: 'Pistachio Praline Crunch',
    price: 350,
  },
  {
    id: 'jaggery-caramel',
    name: 'Salted Jaggery Caramel',
    shortName: 'Salted Jaggery Caramel',
    price: 200,
  },
  {
    id: 'dark-ganache',
    name: 'Valrhona 70% Dark Ganache',
    shortName: 'Valrhona Dark Ganache',
    price: 300,
  },
  {
    id: 'pastry-cream',
    name: 'Tahitian Vanilla Pastry Cream',
    shortName: 'Vanilla Pastry Cream',
    price: 150,
  },
]

const EXTERIORS = [
  { id: 'bourbon-vanilla', name: 'Bourbon Vanilla Silk', price: 0 },
  { id: 'burnt-honey', name: 'Burnt Honey & Sea Salt', price: 200 },
  { id: 'swiss-espresso', name: 'Swiss Espresso', price: 250 },
  { id: 'chocolate-velvet', name: 'Chocolate Velvet', price: 250 },
  { id: 'pistachio-cream', name: 'Pistachio Cream', price: 350 },
  { id: 'rose-petal', name: 'Rose Petal Milk', price: 200 },
]

const LETTERING_STYLES = [
  'Vintage Lambeth Script',
  'Calligraphic Cursive',
  'Minimalist Block',
]

const CONSULTATION_CHANNELS = [
  { id: 'whatsapp', label: 'WhatsApp Message' },
  { id: 'email', label: 'Email Thread' },
  { id: 'phone', label: 'Atelier Phone Call' },
]

function formatINR(amount) {
  return `₹${amount.toLocaleString('en-IN')}`
}

function formatDisplayDate(raw) {
  if (!raw) return 'Nov 15, 2026'
  const parts = raw.split('/')
  if (parts.length === 3) {
    const [m, d, y] = parts
    const dateObj = new Date(Number(y), Number(m) - 1, Number(d))
    if (!Number.isNaN(dateObj.getTime())) {
      return dateObj.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    }
  }
  return raw
}

export default function Home({ onQuantityChange }) {
  const [selectedSizeId, setSelectedSizeId] = useState('2-pound-heart')
  const [customPounds, setCustomPounds] = useState(null)
  const [selectedShape, setSelectedShape] = useState('heart')
  const [layersBySize, setLayersBySize] = useState({
    'bento-0.5lb': 2,
    '1-pound': 2,
    '2-pound-heart': 2,
    '3-pound': 2,
    '5-pound-tier': 2,
    '10-pound-grand': 2,
    '15-pound-banquet': 2,
    '20-pound-royal': 2,
    custom: 2,
  })
  const [selectedSpongeId, setSelectedSpongeId] = useState('vanilla')
  const [selectedFillingIds, setSelectedFillingIds] = useState([
    'strawberry-rose',
    'jaggery-caramel',
  ])
  const [selectedExteriorId, setSelectedExteriorId] = useState('bourbon-vanilla')
  const [inscription, setInscription] = useState('Joyeux Anniversaire')
  const [letteringStyle, setLetteringStyle] = useState('Vintage Lambeth Script')
  const [uploadedFiles, setUploadedFiles] = useState([])
  const [designIdeaUrl, setDesignIdeaUrl] = useState('')
  const [isDraggingFiles, setIsDraggingFiles] = useState(false)
  const [note, setNote] = useState('')
  const [eventDate, setEventDate] = useState('11/15/2026')
  const [fulfillmentMode, setFulfillmentMode] = useState('pickup')
  const [fullName, setFullName] = useState('Clara Montgomery')
  const [phone, setPhone] = useState('01-4511886')
  const [email, setEmail] = useState('clara.m@designersguild.com')
  const [address, setAddress] = useState('Baluwatar, Kathmandu')
  const [channel, setChannel] = useState('whatsapp')
  const [customPaymentMethod, setCustomPaymentMethod] = useState('upi')
  const [quantity, setQuantity] = useState(1)

  const [errors, setErrors] = useState({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submittedOrder, setSubmittedOrder] = useState(null)

  const fileInputRef = useRef(null)
  const formStartRef = useRef(null)

  const selectedSize = useMemo(() => {
    const preset = SIZES.find((s) => s.id === selectedSizeId) || SIZES[2]
    const shapeLabel =
      SHAPE_OPTIONS.find((sh) => sh.id === selectedShape)?.label || 'Heart Lambeth'
    if (customPounds !== null) {
      const lbs = Number(customPounds)
      const isBento = lbs <= 0.5
      const basePrice = isBento ? 950 : Math.round(lbs * 1500)
      const extraLayerPrice = isBento ? 250 : Math.round(lbs * 220)
      const minServes = isBento ? 1 : Math.round(lbs * 5)
      const maxServes = isBento ? 2 : Math.round(lbs * 7)
      return {
        id: 'custom',
        name: isBento
          ? `Bento Cake (0.5 lb • ${shapeLabel})`
          : `${lbs} ${lbs === 1 ? 'Pound' : 'Pounds'} ${shapeLabel} (${lbs} lbs)`,
        pounds: lbs,
        subtitle: `Serves ${minServes}–${maxServes} • Custom weight`,
        basePrice,
        extraLayerPrice,
        frillLabel: `${isBento ? '0.5 lb Bento' : `${lbs} lbs`} • ${shapeLabel}`,
        shape: selectedShape,
      }
    }
    return {
      ...preset,
      shape: selectedShape || preset.shape,
      frillLabel: `${preset.pounds === 0.5 ? 'Bento 0.5 lb' : `${preset.pounds} lbs`} • ${shapeLabel}`,
    }
  }, [selectedSizeId, customPounds, selectedShape])
  const activeLayers =
    customPounds !== null
      ? layersBySize.custom || 2
      : layersBySize[selectedSizeId] || 2
  const selectedSponge = useMemo(
    () => SPONGES.find((s) => s.id === selectedSpongeId) || SPONGES[0],
    [selectedSpongeId]
  )
  const selectedFillings = useMemo(
    () => FILLINGS.filter((f) => selectedFillingIds.includes(f.id)),
    [selectedFillingIds]
  )
  const selectedExterior = useMemo(
    () => EXTERIORS.find((e) => e.id === selectedExteriorId) || EXTERIORS[0],
    [selectedExteriorId]
  )

  const unitTotal = useMemo(() => {
    const sizeCost =
      selectedSize.basePrice + (activeLayers === 3 ? selectedSize.extraLayerPrice : 0)
    const spongeCost = selectedSponge.price
    const fillingsCost = selectedFillings.reduce((acc, item) => acc + item.price, 0)
    const exteriorCost = selectedExterior.price
    return sizeCost + spongeCost + fillingsCost + exteriorCost
  }, [selectedSize, activeLayers, selectedSponge, selectedFillings, selectedExterior])

  const liveTotal = unitTotal * quantity

  const handleQuantityStep = (delta) => {
    setQuantity((prev) => {
      const next = Math.max(1, Math.min(10, prev + delta))
      if (onQuantityChange) onQuantityChange(next + 1)
      return next
    })
  }

  const handleSelectLayer = (sizeId, layerCount) => {
    setCustomPounds(null)
    setSelectedSizeId(sizeId)
    const preset = SIZES.find((s) => s.id === sizeId)
    if (preset) setSelectedShape(preset.shape)
    setLayersBySize((prev) => ({ ...prev, [sizeId]: layerCount }))
  }

  const handleToggleFilling = (fillingId) => {
    setSelectedFillingIds((prev) => {
      if (prev.includes(fillingId)) {
        if (prev.length === 1) return prev
        return prev.filter((id) => id !== fillingId)
      }
      if (prev.length >= 2) {
        return [prev[1], fillingId]
      }
      return [...prev, fillingId]
    })
  }

  const processSelectedFiles = (fileList) => {
    const validFiles = Array.from(fileList || []).filter((f) =>
      f.type.startsWith('image/')
    )
    if (validFiles.length === 0) return

    validFiles.forEach((file) => {
      const reader = new FileReader()
      reader.onload = () => {
        setUploadedFiles((prev) => {
          if (prev.length >= 4) return prev
          return [
            ...prev,
            {
              id: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              name: file.name,
              sizeKB: Math.round(file.size / 1024),
              previewUrl: reader.result,
            },
          ]
        })
      }
      reader.readAsDataURL(file)
    })
  }

  const handleFileSelect = (e) => {
    processSelectedFiles(e.target.files)
    e.target.value = ''
  }

  const handleRemoveUploadedFile = (id) => {
    setUploadedFiles((prev) => prev.filter((item) => item.id !== id))
  }

  const handleAddDesignUrl = () => {
    const trimmed = designIdeaUrl.trim()
    if (!trimmed) return
    setUploadedFiles((prev) => {
      if (prev.length >= 4) return prev
      return [
        ...prev,
        {
          id: `url-${Date.now()}`,
          name: 'Reference Link',
          sizeKB: null,
          previewUrl: trimmed,
        },
      ]
    })
    setDesignIdeaUrl('')
  }

  const validateForm = () => {
    const nextErrors = {}
    if (!fullName.trim() || fullName.trim().length < 2) {
      nextErrors.fullName = 'Please enter your full name for the atelier reservation.'
    }
    const cleanedPhone = phone.replace(/[\s()-]/g, '')
    if (!cleanedPhone || !/^\+?[0-9]{8,15}$/.test(cleanedPhone)) {
      nextErrors.phone = 'Please provide a valid WhatsApp-enabled phone number.'
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = 'Please enter a valid email address.'
    }
    if (!address.trim() || address.trim().length < 5) {
      nextErrors.address = 'Please enter a valid handover or delivery address.'
    }
    if (!eventDate.trim()) {
      nextErrors.eventDate = 'Please select your celebration date (min. 3 days notice).'
    }
    if (inscription.length > 28) {
      nextErrors.inscription = 'Plaque inscription cannot exceed 28 characters.'
    }
    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const handleSubmitOrder = async (e) => {
    if (e) e.preventDefault()
    if (!validateForm()) {
      const contactEl = document.getElementById('contact-section')
      if (contactEl) contactEl.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }

    setIsSubmitting(true)
    const payload = {
      orderId: `BD-${Math.floor(100000 + Math.random() * 900000)}`,
      item: {
        size: selectedSize.name,
        sizeId: customPounds === null ? selectedSize.id : 'custom',
        customPounds,
        shape: selectedShape,
        layers: activeLayers,
        sponge: selectedSponge.name,
        spongeId: selectedSponge.id,
        fillings: selectedFillings.map((f) => f.name),
        fillingIds: selectedFillings.map((f) => f.id),
        exterior: selectedExterior.name,
        exteriorId: selectedExterior.id,
        inscription: inscription.trim() || 'None',
        letteringStyle,
      },
      quantity,
      fulfillment: {
        eventDate,
        mode: fulfillmentMode === 'pickup' ? 'Studio Pickup' : 'Chilled Van',
      },
      customer: {
        name: fullName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        address: address.trim(),
        note: note.trim(),
        preferredChannel: channel,
      },
      attachments: uploadedFiles.map((f) => f.name),
      createdAt: new Date().toISOString(),
    }

    const apiUrl =
      (import.meta.env && import.meta.env.VITE_API_URL) || 'http://localhost:5000/api'

    const minLoaderDelay = new Promise((resolve) => setTimeout(resolve, 1100))

    let serverOrder = null
    try {
      const [apiRes] = await Promise.all([
        axios.post(`${apiUrl}/orders`, payload, { timeout: 2000 }).catch(() => null),
        minLoaderDelay,
      ])
      if (apiRes?.data?.order) {
        serverOrder = apiRes.data.order
      }
    } catch {
      // Fallback: keep order in memory when placeholder API is offline
    }

    const authoritativeOrder = serverOrder || {
      ...payload,
      unitPrice: unitTotal,
      totalPrice: liveTotal,
    }

    const waText = encodeURIComponent(
      `Hello Baker's Den Atelier! I'd like to reserve order ${authoritativeOrder.orderId}:\n` +
        `• Cake: ${authoritativeOrder.item.size} (${authoritativeOrder.item.layers} Layers)\n` +
        `• Sponge: ${authoritativeOrder.item.sponge}\n` +
        `• Fillings: ${authoritativeOrder.item.fillings.join(', ')}\n` +
        `• Exterior: ${authoritativeOrder.item.exterior}\n` +
        `• Inscription: "${authoritativeOrder.item.inscription}"\n` +
        `• Qty: ${authoritativeOrder.quantity} | Total: ${formatINR(authoritativeOrder.totalPrice)}\n` +
        `• Date: ${authoritativeOrder.fulfillment.eventDate} (${authoritativeOrder.fulfillment.mode})\n` +
        `• Name: ${authoritativeOrder.customer.name} | Phone: ${authoritativeOrder.customer.phone}\n` +
        `• Address: ${authoritativeOrder.customer.address}` +
        (authoritativeOrder.customer.note ? `\n• Notes: ${authoritativeOrder.customer.note}` : '')
    )

    setSubmittedOrder({
      ...authoritativeOrder,
      whatsappUrl: `https://wa.me/97714511886?text=${waText}`,
      mailtoUrl: `mailto:concierge@bakersden.atelier?subject=${encodeURIComponent(
        `Atelier Cake Quote ${authoritativeOrder.orderId} — ${authoritativeOrder.customer.name}`
      )}&body=${waText}`,
    })
    setIsSubmitting(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Big Logo Processing Loader when Submitting Custom Cake Order */}
      {isSubmitting && (
        <div
          role="status"
          aria-live="polite"
          aria-label="Processing Custom Cake Order"
          className="fixed inset-0 z-50 flex flex-col items-center justify-center px-4 text-center"
          style={{
            backgroundColor: 'rgba(255, 248, 245, 0.96)',
            backdropFilter: 'blur(6px)',
          }}
        >
          <div className="relative flex items-center justify-center">
            <span
              className="w-52 h-52 sm:w-68 sm:h-68 rounded-full border-4 border-dashed animate-spin"
              style={{
                borderColor: 'var(--accent-terracotta)',
                animationDuration: '4s',
              }}
              aria-hidden="true"
            />
            <img
              src="/logo.png"
              alt="Baker's Den Processing"
              className="w-40 h-40 sm:w-52 sm:h-52 rounded-full object-contain absolute animate-pulse drop-shadow-xl"
            />
          </div>
          <p
            className="font-serif-editorial italic text-xl sm:text-2xl font-semibold mt-6 tracking-wide"
            style={{ color: 'var(--accent-brown)' }}
          >
            Crafting your bespoke cake blueprint &amp; processing reservation&hellip;
          </p>
        </div>
      )}

      <main className="flex-1 max-w-[1400px] w-full mx-auto px-4 sm:px-6 lg:px-10 pt-7 sm:pt-10 pb-14">
        {/* Hero Header */}
        <section className="text-center max-w-2xl mx-auto mb-8 sm:mb-10">
          <div
            className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-[0.14em] mb-3"
            style={{
              backgroundColor: '#f6e3d8',
              color: 'var(--accent-terracotta)',
            }}
          >
            <span aria-hidden="true">✦</span>
            <span>Bespoke Cake Atelier</span>
          </div>
          <h1
            className="font-serif-editorial text-4xl sm:text-5xl font-bold tracking-tight leading-tight mb-3"
            style={{ color: 'var(--text-primary)' }}
          >
            Build your{' '}
            <span className="italic font-normal" style={{ color: 'var(--accent-terracotta)' }}>
              cake.
            </span>
          </h1>
          <p
            className="text-xs sm:text-sm leading-relaxed max-w-xl mx-auto"
            style={{ color: 'var(--text-secondary)' }}
          >
            Slow-baked with heritage whole grains, cultured cold-churned butter, and fragrant
            botanical compotes. Customize every layer from crumb to hand-piped ribbon.
          </p>
        </section>

        {/* Success Message Banner when Order is Submitted */}
        {submittedOrder && (
          <section
            role="status"
            aria-live="polite"
            className="mb-8 p-5 sm:p-6 rounded-2xl border"
            style={{
              backgroundColor: 'var(--success-bg)',
              borderColor: '#b7dec0',
              color: 'var(--text-primary)',
            }}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span
                    className="inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold"
                    style={{ backgroundColor: 'var(--success-color)', color: '#fff' }}
                  >
                    ✓
                  </span>
                  <h2 className="font-serif-editorial text-xl sm:text-2xl font-bold">
                    Atelier Reservation Received ({submittedOrder.orderId})
                  </h2>
                </div>
                <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
                  Thank you, <strong>{submittedOrder.customer.name}</strong>. Your bespoke quote for{' '}
                  <strong>
                    {submittedOrder.quantity} &times; {submittedOrder.item.size} (
                    {submittedOrder.item.layers} Layers)
                  </strong>{' '}
                  totaling <strong>{formatINR(submittedOrder.totalPrice)}</strong> has been queued
                  for our pastry concierge.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
                <a
                  href={submittedOrder.whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-primary-atelier px-4 py-2.5 text-xs inline-flex items-center justify-center gap-1.5 text-center"
                >
                  <span>Confirm via WhatsApp</span>
                </a>
                <a
                  href={submittedOrder.mailtoUrl}
                  className="btn-pill-toggle min-h-[44px] px-4 py-2.5 text-xs border inline-flex items-center justify-center text-center"
                  style={{
                    borderColor: 'var(--border-selected)',
                    backgroundColor: 'var(--bg-card)',
                    color: 'var(--text-primary)',
                  }}
                >
                  Email Quote Copy
                </a>
                <button
                  type="button"
                  onClick={() => setSubmittedOrder(null)}
                  className="text-xs underline px-2 py-2 min-h-[44px] sm:min-h-0"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Dismiss
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Main Two-Column Builder Grid */}
        <form ref={formStartRef} onSubmit={handleSubmitOrder} noValidate className="builder-layout">
          {/* LEFT COLUMN: 01 - 08 Customization & Order Form Sections */}
          <div className="space-y-5">
            {/* 01 Size & Servings (Bento 0.5 lb to 20 Pounds) */}
            <section id="size-section" className="atelier-card p-5 sm:p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
                <h2 className="font-serif-editorial text-lg sm:text-xl font-bold flex items-baseline gap-2">
                  <span className="italic font-normal" style={{ color: 'var(--text-muted)' }}>
                    01
                  </span>
                  <span>Size &amp; Weight (Bento to 20 Pounds)</span>
                </h2>
                <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  0.5 lb Bento up to 20 lbs Royal Banquet
                </span>
              </div>

              {/* Silhouette Shape Selector (Round, Heart, Rectangle) */}
              <div
                className="p-3 rounded-2xl border mb-4 flex flex-wrap items-center justify-between gap-2"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-light)',
                }}
              >
                <span className="text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>
                  Cake Shape Silhouette:
                </span>
                <div className="flex flex-wrap gap-2">
                  {SHAPE_OPTIONS.map((sh) => {
                    const active = selectedShape === sh.id
                    return (
                      <button
                        key={sh.id}
                        type="button"
                        onClick={() => setSelectedShape(sh.id)}
                        aria-pressed={active}
                        className="px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[34px]"
                        style={{
                          backgroundColor: active
                            ? 'var(--accent-brown)'
                            : 'var(--bg-card)',
                          borderColor: active
                            ? 'var(--accent-brown)'
                            : 'var(--border-card)',
                          color: active ? 'var(--text-on-dark)' : 'var(--text-primary)',
                        }}
                      >
                        <span aria-hidden="true">{sh.symbol}</span>
                        <span>{sh.label}</span>
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="grid-2-responsive">
                {SIZES.map((size) => {
                  const isSelected =
                    customPounds === null && selectedSizeId === size.id
                  const currentLayers = layersBySize[size.id] || 2
                  const shapeSymbol =
                    size.shape === 'heart' ? '♡' : size.shape === 'rectangle' ? '▭' : '◯'
                  return (
                    <div
                      key={size.id}
                      onClick={() => {
                        setCustomPounds(null)
                        setSelectedSizeId(size.id)
                        setSelectedShape(size.shape)
                      }}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          setCustomPounds(null)
                          setSelectedSizeId(size.id)
                          setSelectedShape(size.shape)
                        }
                      }}
                      aria-pressed={isSelected}
                      className={`option-card p-4 cursor-pointer text-left ${
                        isSelected ? 'is-selected' : ''
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2 mb-0.5">
                        <span className="font-serif-editorial text-base sm:text-[17px] font-bold flex items-center gap-1.5">
                          <span>{size.name}</span>
                          <span
                            className="text-xs font-normal"
                            style={{ color: 'var(--accent-terracotta)' }}
                            aria-hidden="true"
                          >
                            {shapeSymbol}
                          </span>
                        </span>
                        <span
                          className="text-[11px] font-semibold shrink-0"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          From {formatINR(size.basePrice)}
                        </span>
                      </div>
                      <p className="text-[11px] mb-3" style={{ color: 'var(--text-muted)' }}>
                        {size.subtitle}
                      </p>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            handleSelectLayer(size.id, 2)
                          }}
                          className="btn-pill-toggle text-[11px] px-3 py-1.5 text-center w-full"
                          style={{
                            backgroundColor:
                              isSelected && currentLayers === 2
                                ? 'var(--accent-brown)'
                                : 'var(--bg-pill)',
                            color:
                              isSelected && currentLayers === 2
                                ? 'var(--text-on-dark)'
                                : 'var(--text-secondary)',
                          }}
                        >
                          2 Layers
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            handleSelectLayer(size.id, 3)
                          }}
                          className="btn-pill-toggle text-[11px] px-2.5 py-1.5 text-center w-full"
                          style={{
                            backgroundColor:
                              isSelected && currentLayers === 3
                                ? 'var(--accent-brown)'
                                : 'var(--bg-pill)',
                            color:
                              isSelected && currentLayers === 3
                                ? 'var(--text-on-dark)'
                                : 'var(--text-secondary)',
                          }}
                        >
                          3 Layers (+{formatINR(size.extraLayerPrice)})
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* Exact Custom Pound Slider (Bento 0.5 lb to 20 Pounds) */}
              <div
                className="mt-4 p-4 rounded-2xl border space-y-2.5"
                style={{
                  backgroundColor:
                    customPounds !== null ? 'var(--bg-card-selected)' : 'var(--bg-subtle)',
                  borderColor:
                    customPounds !== null
                      ? 'var(--border-selected)'
                      : 'var(--border-light)',
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <label htmlFor="custom-pound-slider" className="font-bold">
                    Or Dial Any Exact Pound Weight (Bento 0.5 lb – 20 lbs):
                  </label>
                  <span
                    className="px-3 py-0.5 rounded-full font-bold"
                    style={{
                      backgroundColor: 'var(--accent-brown)',
                      color: 'var(--text-on-dark)',
                    }}
                  >
                    {selectedSize.pounds === 0.5
                      ? 'Bento (0.5 lb)'
                      : `${selectedSize.pounds} ${
                          selectedSize.pounds === 1 ? 'Pound' : 'Pounds'
                        }`}{' '}
                    • {formatINR(selectedSize.basePrice)}
                  </span>
                </div>

                <input
                  id="custom-pound-slider"
                  type="range"
                  min={0.5}
                  max={20}
                  step={0.5}
                  value={selectedSize.pounds}
                  onChange={(e) => {
                    const val = Number(e.target.value)
                    const matchingPreset = SIZES.find((s) => s.pounds === val)
                    if (matchingPreset) {
                      setCustomPounds(null)
                      setSelectedSizeId(matchingPreset.id)
                    } else {
                      setCustomPounds(val)
                    }
                  }}
                  className="w-full accent-[#4f2e1b] cursor-pointer"
                />

                <div
                  className="flex items-center justify-between text-[10px] font-semibold"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <span>Bento (0.5 lb)</span>
                  <span>2 lbs</span>
                  <span>5 lbs</span>
                  <span>10 lbs</span>
                  <span>15 lbs</span>
                  <span>20 Pounds</span>
                </div>

                {/* Direct Quick-Select Pills for All Weights from Bento (0.5 lb) to 20 Pounds */}
                <div className="pt-2 border-t" style={{ borderColor: 'var(--border-light)' }}>
                  <span
                    className="block text-[10px] font-bold uppercase tracking-wider mb-2"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Quick Select Weight (Bento to 20 Pounds):
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {ALL_POUND_OPTIONS.map((lb) => {
                      const active = selectedSize.pounds === lb
                      return (
                        <button
                          key={lb}
                          type="button"
                          onClick={() => {
                            const matchingPreset = SIZES.find((s) => s.pounds === lb)
                            if (matchingPreset) {
                              setCustomPounds(null)
                              setSelectedSizeId(matchingPreset.id)
                            } else {
                              setCustomPounds(lb)
                            }
                          }}
                          className="px-3 py-1 rounded-full text-[11px] font-bold border transition-all cursor-pointer min-h-[44px] sm:min-h-[32px] inline-flex items-center justify-center"
                          style={{
                            backgroundColor: active
                              ? 'var(--accent-brown)'
                              : 'var(--bg-card)',
                            borderColor: active
                              ? 'var(--accent-brown)'
                              : 'var(--border-card)',
                            color: active
                              ? 'var(--text-on-dark)'
                              : 'var(--text-secondary)',
                          }}
                        >
                          {lb === 0.5 ? 'Bento (0.5 lb)' : `${lb} lb${lb > 1 ? 's' : ''}`}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>
            </section>

            {/* 02 Choose the Heirloom Sponge */}
            <section id="sponge-section" className="atelier-card p-5 sm:p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
                <h2 className="font-serif-editorial text-lg sm:text-xl font-bold flex items-baseline gap-2">
                  <span className="italic font-normal" style={{ color: 'var(--text-muted)' }}>
                    02
                  </span>
                  <span>Choose the Heirloom Sponge</span>
                </h2>
                <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Select one crumb
                </span>
              </div>

              <div className="grid-3-responsive">
                {SPONGES.map((sponge) => {
                  const isSelected = selectedSpongeId === sponge.id
                  return (
                    <button
                      key={sponge.id}
                      type="button"
                      onClick={() => setSelectedSpongeId(sponge.id)}
                      aria-pressed={isSelected}
                      className={`option-card p-2.5 text-left flex flex-col justify-between w-full ${
                        isSelected ? 'is-selected' : ''
                      }`}
                    >
                      <div>
                        <div className="relative rounded-xl overflow-hidden mb-2.5 aspect-[16/10] bg-[#f3e3d8]">
                          <img
                            src={sponge.image}
                            alt={sponge.name}
                            className="w-full h-full object-cover"
                          />
                          {sponge.badge && (
                            <span
                              className="absolute top-2 left-2 px-2 py-0.5 rounded-full text-[9px] font-semibold tracking-wide"
                              style={{
                                backgroundColor: 'rgba(255, 249, 245, 0.92)',
                                color: 'var(--text-primary)',
                              }}
                            >
                              {sponge.badge}
                            </span>
                          )}
                        </div>

                        <div className="flex items-start justify-between gap-1.5 mb-1">
                          <span className="text-xs font-bold leading-snug">{sponge.name}</span>
                          <span
                            className="text-[10px] font-semibold shrink-0"
                            style={{ color: 'var(--accent-terracotta)' }}
                          >
                            {sponge.price === 0 ? 'Included' : `+${formatINR(sponge.price)}`}
                          </span>
                        </div>
                        <p
                          className="text-[10px] leading-snug mb-2.5 line-clamp-1"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {sponge.desc}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-1">
                        {sponge.tags.map((tag) => (
                          <span
                            key={tag}
                            className="px-1.5 py-0.5 rounded text-[8px] font-bold tracking-wider uppercase"
                            style={{
                              backgroundColor: 'var(--bg-pill)',
                              color: 'var(--accent-terracotta)',
                            }}
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </button>
                  )
                })}
              </div>
            </section>

            {/* 03 Curated Fillings */}
            <section id="fillings-section" className="atelier-card p-5 sm:p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
                <h2 className="font-serif-editorial text-lg sm:text-xl font-bold flex items-baseline gap-2">
                  <span className="italic font-normal" style={{ color: 'var(--text-muted)' }}>
                    03
                  </span>
                  <span>Curated Fillings</span>
                </h2>
                <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Select up to 2 fillings
                </span>
              </div>

              <div className="flex flex-wrap gap-2.5">
                {FILLINGS.map((filling) => {
                  const isSelected = selectedFillingIds.includes(filling.id)
                  return (
                    <button
                      key={filling.id}
                      type="button"
                      onClick={() => handleToggleFilling(filling.id)}
                      aria-pressed={isSelected}
                      className="btn-pill-toggle inline-flex items-center justify-between sm:justify-start gap-2 px-3.5 py-2 text-xs border w-full sm:w-auto"
                      style={{
                        backgroundColor: isSelected ? 'var(--bg-card-selected)' : 'var(--bg-card)',
                        borderColor: isSelected ? 'var(--border-selected)' : 'var(--border-card)',
                        borderWidth: isSelected ? '1.5px' : '1px',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <span className="inline-flex items-center gap-2">
                        <span
                          className="w-3.5 h-3.5 rounded-full border inline-flex items-center justify-center text-[9px]"
                          style={{
                            borderColor: isSelected
                              ? 'var(--accent-brown)'
                              : 'var(--text-muted)',
                            backgroundColor: isSelected ? 'var(--accent-brown)' : 'transparent',
                            color: isSelected ? '#fff' : 'transparent',
                          }}
                          aria-hidden="true"
                        >
                          ✓
                        </span>
                        <span className="font-medium">{filling.name}</span>
                      </span>
                      <span
                        className="text-[11px] font-semibold"
                        style={{ color: 'var(--accent-terracotta)' }}
                      >
                        +{formatINR(filling.price)}
                      </span>
                    </button>
                  )
                })}
              </div>
            </section>

            {/* 04 Whipped Buttercream Exterior */}
            <section id="exterior-section" className="atelier-card p-5 sm:p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
                <h2 className="font-serif-editorial text-lg sm:text-xl font-bold flex items-baseline gap-2">
                  <span className="italic font-normal" style={{ color: 'var(--text-muted)' }}>
                    04
                  </span>
                  <span>Whipped Buttercream Exterior</span>
                </h2>
                <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Velvety Swiss Meringue
                </span>
              </div>

              <div className="grid-3-responsive">
                {EXTERIORS.map((ext) => {
                  const isSelected = selectedExteriorId === ext.id
                  return (
                    <button
                      key={ext.id}
                      type="button"
                      onClick={() => setSelectedExteriorId(ext.id)}
                      aria-pressed={isSelected}
                      className={`option-card px-3.5 py-3 flex items-center justify-between gap-2 text-left min-h-[48px] w-full ${
                        isSelected ? 'is-selected' : ''
                      }`}
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <span
                          className="w-3.5 h-3.5 rounded-full border flex items-center justify-center shrink-0"
                          style={{
                            borderColor: isSelected
                              ? 'var(--accent-brown)'
                              : 'var(--text-muted)',
                          }}
                          aria-hidden="true"
                        >
                          {isSelected && (
                            <span
                              className="w-2 h-2 rounded-full"
                              style={{ backgroundColor: 'var(--accent-brown)' }}
                            />
                          )}
                        </span>
                        <span className="text-xs font-semibold leading-snug">{ext.name}</span>
                      </span>
                      <span
                        className="text-[10px] font-semibold shrink-0"
                        style={{ color: 'var(--accent-terracotta)' }}
                      >
                        {ext.price === 0 ? 'Included' : `+${formatINR(ext.price)}`}
                      </span>
                    </button>
                  )
                })}
              </div>
            </section>

            {/* 05 Hand-Piped Plaque Inscription */}
            <section id="inscription-section" className="atelier-card p-5 sm:p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3.5">
                <h2 className="font-serif-editorial text-lg sm:text-xl font-bold flex items-baseline gap-2">
                  <span className="italic font-normal" style={{ color: 'var(--text-muted)' }}>
                    05
                  </span>
                  <span>Hand-Piped Plaque Inscription</span>
                </h2>
                <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Optional • Complimentary
                </span>
              </div>

              <div>
                <label htmlFor="plaque-inscription" className="sr-only">
                  Hand-Piped Plaque Inscription
                </label>
                <input
                  id="plaque-inscription"
                  type="text"
                  maxLength={32}
                  value={inscription}
                  onChange={(e) => {
                    setInscription(e.target.value)
                    if (errors.inscription) {
                      setErrors((prev) => ({ ...prev, inscription: undefined }))
                    }
                  }}
                  placeholder="e.g., Joyeux Anniversaire"
                  className={`atelier-input italic ${errors.inscription ? 'has-error' : ''}`}
                />
                {errors.inscription && (
                  <p role="alert" className="text-xs mt-1.5" style={{ color: 'var(--error-color)' }}>
                    {errors.inscription}
                  </p>
                )}
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mt-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] mr-1" style={{ color: 'var(--text-muted)' }}>
                    Lettering Style:
                  </span>
                  {LETTERING_STYLES.map((styleName) => {
                    const active = letteringStyle === styleName
                    return (
                      <button
                        key={styleName}
                        type="button"
                        onClick={() => setLetteringStyle(styleName)}
                        className="btn-pill-toggle px-3 py-1 text-[10px] w-full sm:w-auto"
                        style={{
                          backgroundColor: active ? 'var(--accent-brown)' : 'var(--bg-pill)',
                          color: active ? 'var(--text-on-dark)' : 'var(--text-secondary)',
                        }}
                      >
                        {styleName}
                      </button>
                    )
                  })}
                </div>
                <span className="text-[10px] shrink-0" style={{ color: 'var(--text-muted)' }}>
                  Max 28 chars ({inscription.length}/28)
                </span>
              </div>
            </section>

            {/* 06 Design Idea Images & Dietary Notes (Optional) */}
            <section id="notes-section" className="atelier-card p-5 sm:p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
                <h2 className="font-serif-editorial text-lg sm:text-xl font-bold flex items-baseline gap-2">
                  <span className="italic font-normal" style={{ color: 'var(--text-muted)' }}>
                    06
                  </span>
                  <span>Design Idea Images &amp; Dietary Notes</span>
                </h2>
                <span
                  className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold"
                  style={{
                    backgroundColor: 'var(--bg-pill)',
                    color: 'var(--accent-terracotta)',
                  }}
                >
                  Optional • Not Compulsory
                </span>
              </div>

              {/* Drag-and-Drop / Click Design Idea Image Uploader */}
              <div
                onDragOver={(e) => {
                  e.preventDefault()
                  setIsDraggingFiles(true)
                }}
                onDragLeave={() => setIsDraggingFiles(false)}
                onDrop={(e) => {
                  e.preventDefault()
                  setIsDraggingFiles(false)
                  processSelectedFiles(e.dataTransfer.files)
                }}
                className="rounded-2xl border-2 border-dashed p-5 text-center mb-4 transition-colors"
                style={{
                  backgroundColor: isDraggingFiles ? '#fceee6' : 'var(--bg-subtle)',
                  borderColor: isDraggingFiles
                    ? 'var(--border-selected)'
                    : 'var(--border-input)',
                }}
              >
                <div
                  className="w-10 h-10 rounded-full mx-auto mb-2 flex items-center justify-center"
                  style={{
                    backgroundColor: 'var(--bg-pill)',
                    color: 'var(--accent-terracotta)',
                  }}
                  aria-hidden="true"
                >
                  <svg
                    className="w-5 h-5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                  >
                    <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
                    <circle cx="9" cy="9" r="2" />
                    <path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21" />
                  </svg>
                </div>
                <p className="text-xs sm:text-sm font-bold mb-0.5">
                  Upload Your Cake Design Idea Images (Optional)
                </p>
                <p className="text-[11px] mb-3" style={{ color: 'var(--text-muted)' }}>
                  Drag &amp; drop or browse up to 4 inspiration photos, sketches, or moodboards
                  (PNG, JPG, WEBP)
                </p>
                <input
                  ref={fileInputRef}
                  id="moodboard-upload"
                  type="file"
                  multiple
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleFileSelect}
                  className="sr-only"
                />
                <div className="flex flex-col sm:flex-row items-center justify-center gap-2 max-w-md mx-auto">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current && fileInputRef.current.click()}
                    className="btn-pill-toggle px-4 py-2 text-xs font-semibold border cursor-pointer w-full sm:w-auto"
                    style={{
                      backgroundColor: 'var(--bg-card)',
                      borderColor: 'var(--border-selected)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    + Choose Design Images
                  </button>
                  <div className="flex items-center gap-1.5 w-full sm:flex-1">
                    <label htmlFor="design-idea-url" className="sr-only">
                      Or paste an inspiration image URL (Optional)
                    </label>
                    <input
                      id="design-idea-url"
                      type="url"
                      value={designIdeaUrl}
                      onChange={(e) => setDesignIdeaUrl(e.target.value)}
                      placeholder="Or paste image URL (optional)..."
                      className="px-3.5 py-2 rounded-full border text-xs flex-1 bg-white min-h-[44px] sm:min-h-[36px]"
                      style={{ borderColor: 'var(--border-input)' }}
                    />
                    {designIdeaUrl.trim() && (
                      <button
                        type="button"
                        onClick={handleAddDesignUrl}
                        className="px-4 py-2 rounded-full text-xs font-semibold cursor-pointer min-h-[44px] sm:min-h-[36px] shrink-0"
                        style={{
                          backgroundColor: 'var(--accent-brown)',
                          color: 'var(--text-on-dark)',
                        }}
                      >
                        Add
                      </button>
                    )}
                  </div>
                </div>

                {/* Live Thumbnail Previews of Uploaded Design Ideas */}
                {uploadedFiles.length > 0 && (
                  <div className="mt-4 pt-4 border-t text-left" style={{ borderColor: 'var(--border-light)' }}>
                    <p
                      className="text-[11px] font-semibold mb-2.5"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      Attached Design Idea References ({uploadedFiles.length}/4):
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {uploadedFiles.map((file) => (
                        <div
                          key={file.id}
                          className="relative group rounded-xl border overflow-hidden bg-white p-1.5 shadow-2xs"
                          style={{ borderColor: 'var(--border-card)' }}
                        >
                          <div className="aspect-[4/3] rounded-lg overflow-hidden bg-[#f3e3d8] mb-1">
                            <img
                              src={file.previewUrl}
                              alt={file.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <p className="text-[10px] font-medium truncate px-0.5">
                            {file.name}
                          </p>
                          {file.sizeKB && (
                            <p
                              className="text-[9px] px-0.5"
                              style={{ color: 'var(--text-muted)' }}
                            >
                              {file.sizeKB} KB
                            </p>
                          )}
                          <button
                            type="button"
                            onClick={() => handleRemoveUploadedFile(file.id)}
                            aria-label={`Remove ${file.name}`}
                            className="absolute top-1 right-1 sm:top-2.5 sm:right-2.5 w-11 h-11 sm:w-6 sm:h-6 rounded-full text-xs sm:text-[10px] font-bold flex items-center justify-center shadow-sm cursor-pointer"
                            style={{
                              backgroundColor: 'rgba(59, 33, 21, 0.85)',
                              color: '#fff',
                            }}
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label
                  htmlFor="dietary-note"
                  className="block text-[11px] font-semibold mb-1.5"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Specific Allergen Precautions / Design &amp; Color Notes (Optional)
                </label>
                <textarea
                  id="dietary-note"
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Describe palette preferences, piping details from your reference image, floral placements, or specific nut/gluten precautions..."
                  className="atelier-textarea"
                />
              </div>
            </section>

            {/* 07 Celebration Date & Handover */}
            <section id="handover-section" className="atelier-card p-5 sm:p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3.5">
                <h2 className="font-serif-editorial text-lg sm:text-xl font-bold flex items-baseline gap-2">
                  <span className="italic font-normal" style={{ color: 'var(--text-muted)' }}>
                    07
                  </span>
                  <span>Celebration Date &amp; Handover</span>
                </h2>
                <span
                  className="text-[11px] font-semibold"
                  style={{ color: 'var(--accent-terracotta)' }}
                >
                  Min. 3 Days Notice
                </span>
              </div>

              <div
                className="rounded-xl p-3.5 mb-4 flex items-start gap-2.5 text-[11px] leading-relaxed"
                style={{
                  backgroundColor: 'var(--bg-pill)',
                  color: 'var(--text-secondary)',
                }}
              >
                <span
                  className="inline-flex items-center justify-center w-4 h-4 rounded-full shrink-0 mt-0.5 text-[10px]"
                  style={{
                    backgroundColor: '#f2d5c4',
                    color: 'var(--accent-brown)',
                  }}
                  aria-hidden="true"
                >
                  i
                </span>
                <p>
                  Every bespoke confection undergoes 48-hour slow proofing, sponge resting, and
                  chilled Swiss meringue stabilization.{' '}
                  <strong style={{ color: 'var(--text-primary)' }}>
                    Earliest reservation available: Friday, Nov 13.
                  </strong>
                </p>
              </div>

              <div className="grid-2-responsive items-start">
                <div>
                  <label
                    htmlFor="celebration-date"
                    className="block text-[11px] font-semibold mb-1.5"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    Celebration / Event Date
                  </label>
                  <div className="relative">
                    <input
                      id="celebration-date"
                      type="text"
                      value={eventDate}
                      onChange={(e) => {
                        setEventDate(e.target.value)
                        if (errors.eventDate) {
                          setErrors((prev) => ({ ...prev, eventDate: undefined }))
                        }
                      }}
                      placeholder="MM/DD/YYYY"
                      className={`atelier-input pr-10 ${errors.eventDate ? 'has-error' : ''}`}
                    />
                    <svg
                      className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      style={{ color: 'var(--text-muted)' }}
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      aria-hidden="true"
                    >
                      <rect width="18" height="18" x="3" y="4" rx="2" />
                      <path d="M16 2v4M8 2v4M3 10h18" />
                    </svg>
                  </div>
                  {errors.eventDate && (
                    <p role="alert" className="text-xs mt-1" style={{ color: 'var(--error-color)' }}>
                      {errors.eventDate}
                    </p>
                  )}
                </div>

                <div>
                  <span
                    className="block text-[11px] font-semibold mb-1.5"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    Fulfillment Mode
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setFulfillmentMode('pickup')}
                      aria-pressed={fulfillmentMode === 'pickup'}
                      className="btn-pill-toggle px-3.5 py-2.5 text-xs inline-flex items-center justify-center gap-1.5 min-h-[44px] w-full"
                      style={{
                        backgroundColor:
                          fulfillmentMode === 'pickup' ? 'var(--accent-brown)' : 'var(--bg-pill)',
                        color:
                          fulfillmentMode === 'pickup'
                            ? 'var(--text-on-dark)'
                            : 'var(--text-secondary)',
                      }}
                    >
                      <span aria-hidden="true">⌂</span>
                      <span>Studio Pickup</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setFulfillmentMode('delivery')}
                      aria-pressed={fulfillmentMode === 'delivery'}
                      className="btn-pill-toggle px-3.5 py-2.5 text-xs inline-flex items-center justify-center gap-1.5 min-h-[44px] w-full"
                      style={{
                        backgroundColor:
                          fulfillmentMode === 'delivery' ? 'var(--accent-brown)' : 'var(--bg-pill)',
                        color:
                          fulfillmentMode === 'delivery'
                            ? 'var(--text-on-dark)'
                            : 'var(--text-secondary)',
                      }}
                    >
                      <span aria-hidden="true">⛟</span>
                      <span>Chilled Van</span>
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* 08 Your Contact Details */}
            <section id="contact-section" className="atelier-card p-5 sm:p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
                <h2 className="font-serif-editorial text-lg sm:text-xl font-bold flex items-baseline gap-2">
                  <span className="italic font-normal" style={{ color: 'var(--text-muted)' }}>
                    08
                  </span>
                  <span>Your Contact Details</span>
                </h2>
                <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  For Atelier Concierge
                </span>
              </div>

              <div className="grid-2-responsive mb-3.5">
                <div>
                  <label
                    htmlFor="customer-name"
                    className="block text-[11px] font-semibold mb-1.5"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    Full Name
                  </label>
                  <input
                    id="customer-name"
                    name="name"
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
                    <p role="alert" className="text-xs mt-1" style={{ color: 'var(--error-color)' }}>
                      {errors.fullName}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="customer-phone"
                    className="block text-[11px] font-semibold mb-1.5"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    Phone (WhatsApp enabled)
                  </label>
                  <input
                    id="customer-phone"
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
                    <p role="alert" className="text-xs mt-1" style={{ color: 'var(--error-color)' }}>
                      {errors.phone}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid-2-responsive mb-4">
                <div>
                  <label
                    htmlFor="customer-email"
                    className="block text-[11px] font-semibold mb-1.5"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    Email Address
                  </label>
                  <input
                    id="customer-email"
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
                    <p role="alert" className="text-xs mt-1" style={{ color: 'var(--error-color)' }}>
                      {errors.email}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="customer-address"
                    className="block text-[11px] font-semibold mb-1.5"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    Delivery / Handover Address
                  </label>
                  <input
                    id="customer-address"
                    name="address"
                    type="text"
                    required
                    value={address}
                    onChange={(e) => {
                      setAddress(e.target.value)
                      if (errors.address) {
                        setErrors((prev) => ({ ...prev, address: undefined }))
                      }
                    }}
                    placeholder="Street, tole, city & postal code (e.g. Baluwatar, Kathmandu 44600)"
                    className={`atelier-input ${errors.address ? 'has-error' : ''}`}
                  />
                  {errors.address && (
                    <p role="alert" className="text-xs mt-1" style={{ color: 'var(--error-color)' }}>
                      {errors.address}
                    </p>
                  )}
                </div>
              </div>

              <div className="mb-5">
                <span
                  className="block text-[11px] font-semibold mb-2"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Preferred Consultation Channel
                </span>
                <div className="flex flex-col sm:flex-row flex-wrap gap-2">
                  {CONSULTATION_CHANNELS.map((ch) => {
                    const active = channel === ch.id
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => setChannel(ch.id)}
                        aria-pressed={active}
                        className="btn-pill-toggle px-3.5 py-2 text-xs inline-flex items-center justify-center gap-1.5 w-full sm:w-auto"
                        style={{
                          backgroundColor: active ? 'var(--accent-brown)' : 'var(--bg-pill)',
                          color: active ? 'var(--text-on-dark)' : 'var(--text-secondary)',
                        }}
                      >
                        <span aria-hidden="true">
                          {ch.id === 'whatsapp' ? '💬' : ch.id === 'email' ? '✉' : '✆'}
                        </span>
                        <span>{ch.label}</span>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Payment & Advance QR Option inside Custom Cake Builder */}
              <div
                className="pt-4 border-t"
                style={{ borderColor: 'var(--border-light)' }}
              >
                <span
                  className="block text-xs font-bold mb-2.5"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Payment &amp; Advance Deposit Method (eSewa / Fonepay / Mobile Banking QR)
                </span>
                <PaymentMethodSelector
                  selectedMethod={customPaymentMethod}
                  onSelectMethod={setCustomPaymentMethod}
                  isBackendOnline={true}
                  hasRazorpayKey={false}
                />
              </div>
            </section>
          </div>

          {/* RIGHT STICKY SIDEBAR: Your Cake Blueprint */}
          <aside id="blueprint-card" className="lg:sticky lg:top-20 space-y-4">
            <div className="atelier-card p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2 mb-4">
                <h2 className="font-serif-editorial text-xl font-bold">
                  Your Cake{' '}
                  <span className="italic font-normal" style={{ color: 'var(--accent-terracotta)' }}>
                    Blueprint
                  </span>
                </h2>
                <span
                  className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold"
                  style={{
                    backgroundColor: '#f9e1d2',
                    color: 'var(--accent-terracotta)',
                  }}
                >
                  Live Preview
                </span>
              </div>

              {/* Cake Schematic Illustration Box */}
              <div
                className="relative rounded-2xl p-5 mb-4 flex flex-col items-center justify-center min-h-[240px] overflow-hidden"
                style={{ backgroundColor: 'var(--bg-blueprint-preview)' }}
              >
                {/* Top Row inside Preview: Shape Silhouette Pill (Heart vs Circle vs Rectangle) + Sponge Swatch */}
                <div className="w-full flex flex-wrap items-center justify-between gap-2 mb-3 z-10">
                  <span
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold shadow-2xs max-w-full"
                    style={{
                      backgroundColor: 'rgba(255, 255, 255, 0.9)',
                      color: 'var(--accent-brown)',
                      border: '1px solid #edd3c4',
                    }}
                  >
                    {selectedSize.shape === 'heart' ? (
                      <svg
                        className="w-3.5 h-3.5"
                        style={{ color: 'var(--accent-terracotta)' }}
                        viewBox="0 0 24 24"
                        fill="currentColor"
                        aria-hidden="true"
                      >
                        <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                      </svg>
                    ) : selectedSize.shape === 'rectangle' ? (
                      <svg
                        className="w-3.5 h-3.5"
                        style={{ color: 'var(--accent-terracotta)' }}
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        aria-hidden="true"
                      >
                        <rect x="2.5" y="5.5" width="19" height="13" rx="2" />
                        <rect x="6" y="8.5" width="12" height="7" rx="1" fill="currentColor" />
                      </svg>
                    ) : (
                      <svg
                        className="w-3.5 h-3.5"
                        style={{ color: 'var(--accent-terracotta)' }}
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.4"
                        aria-hidden="true"
                      >
                        <circle cx="12" cy="12" r="8" />
                        <circle cx="12" cy="12" r="3" fill="currentColor" />
                      </svg>
                    )}
                    <span>{selectedSize.name}</span>
                  </span>

                  <span
                    className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[9px] font-medium max-w-full"
                    style={{
                      backgroundColor: 'rgba(255, 255, 255, 0.85)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <img
                      src={selectedSponge.image}
                      alt=""
                      className="w-3.5 h-3.5 rounded-full object-cover shrink-0"
                    />
                    <span className="truncate">{selectedExterior.name}</span>
                  </span>
                </div>

                {/* Background Watermark Shape: Large Subtle Heart, Rectangle, or Circle */}
                <div
                  className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-15"
                  aria-hidden="true"
                >
                  {selectedSize.shape === 'heart' ? (
                    <svg
                      className="w-44 h-44"
                      style={{ color: 'var(--accent-terracotta)' }}
                      viewBox="0 0 24 24"
                      fill="currentColor"
                    >
                      <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                    </svg>
                  ) : selectedSize.shape === 'rectangle' ? (
                    <svg
                      className="w-48 h-44"
                      style={{ color: 'var(--accent-terracotta)' }}
                      viewBox="0 0 28 22"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.4"
                    >
                      <rect
                        x="2"
                        y="3"
                        width="24"
                        height="16"
                        rx="2.5"
                        fill="currentColor"
                        fillOpacity="0.35"
                      />
                      <rect x="2" y="3" width="24" height="16" rx="2.5" />
                      <rect
                        x="4.5"
                        y="5.5"
                        width="19"
                        height="11"
                        rx="1.5"
                        strokeDasharray="2 2"
                      />
                    </svg>
                  ) : (
                    <svg
                      className="w-44 h-44"
                      style={{ color: 'var(--accent-terracotta)' }}
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                    >
                      <circle cx="12" cy="12" r="9.5" fill="currentColor" fillOpacity="0.35" />
                      <circle cx="12" cy="12" r="9.5" />
                      <circle cx="12" cy="12" r="6.5" strokeDasharray="2 2" />
                    </svg>
                  )}
                </div>

                {/* Top Piped Toppers: Hearts for Heart, Square Rosettes for Rectangle, Pearls for Round */}
                <div className="flex items-center gap-2.5 mb-1 z-10" aria-hidden="true">
                  {selectedSize.shape === 'heart' ? (
                    <>
                      <span
                        className="text-xs leading-none"
                        style={{ color: 'var(--accent-terracotta)' }}
                      >
                        ♥
                      </span>
                      <span
                        className="text-sm leading-none"
                        style={{ color: 'var(--accent-brown)' }}
                      >
                        ♥
                      </span>
                      <span
                        className="text-xs leading-none"
                        style={{ color: 'var(--accent-terracotta)' }}
                      >
                        ♥
                      </span>
                    </>
                  ) : selectedSize.shape === 'rectangle' ? (
                    <>
                      <span
                        className="w-2.5 h-2 rounded-xs"
                        style={{ backgroundColor: 'var(--accent-terracotta)' }}
                      />
                      <span
                        className="w-3 h-2.5 rounded-xs"
                        style={{ backgroundColor: 'var(--accent-brown)' }}
                      />
                      <span
                        className="w-3 h-2.5 rounded-xs"
                        style={{ backgroundColor: 'var(--accent-brown)' }}
                      />
                      <span
                        className="w-2.5 h-2 rounded-xs"
                        style={{ backgroundColor: 'var(--accent-terracotta)' }}
                      />
                    </>
                  ) : (
                    <>
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: 'var(--accent-terracotta)' }}
                      />
                      <span
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: 'var(--accent-brown)' }}
                      />
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: 'var(--accent-terracotta)' }}
                      />
                    </>
                  )}
                </div>

                {/* Cake Layers Stack */}
                <div
                  className={`w-full ${
                    selectedSize.shape === 'rectangle'
                      ? 'max-w-[235px]'
                      : selectedSize.pounds >= 5
                        ? 'max-w-[215px]'
                        : 'max-w-[185px]'
                  } flex flex-col items-center z-10 transition-all duration-200`}
                >
                  {/* Top Plaque / Frosting Crown */}
                  <div
                    className={`w-[86%] py-1 px-2.5 ${
                      selectedSize.shape === 'rectangle' ? 'rounded-t-md' : 'rounded-t-2xl'
                    } text-center text-[9px] italic truncate border-b flex items-center justify-center gap-1`}
                    style={{
                      backgroundColor: '#f8d2bf',
                      borderColor: '#e7b9a3',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <span
                      className="not-italic text-[9px]"
                      style={{ color: 'var(--accent-terracotta)' }}
                      aria-hidden="true"
                    >
                      {selectedSize.shape === 'heart'
                        ? '♥'
                        : selectedSize.shape === 'rectangle'
                          ? '▭'
                          : '◯'}
                    </span>
                    <span className="truncate">&ldquo;{inscription || 'Atelier Bake'}&rdquo;</span>
                    <span
                      className="not-italic text-[9px]"
                      style={{ color: 'var(--accent-terracotta)' }}
                      aria-hidden="true"
                    >
                      {selectedSize.shape === 'heart'
                        ? '♥'
                        : selectedSize.shape === 'rectangle'
                          ? '▭'
                          : '◯'}
                    </span>
                  </div>

                  {/* Layer 1 */}
                  <div
                    className={`w-[94%] py-2 px-2.5 text-center text-[9px] font-semibold shadow-xs relative ${
                      selectedSize.shape === 'heart'
                        ? 'rounded-2xl border border-[#ebbfa8]'
                        : selectedSize.shape === 'rectangle'
                          ? 'rounded-xs border border-[#e7b89e]'
                          : 'rounded-lg'
                    }`}
                    style={{
                      backgroundColor: '#f6c7b0',
                      color: 'var(--text-primary)',
                    }}
                  >
                    {selectedSponge.shortName}
                  </div>

                  {/* Filling Ribbon 1 */}
                  <div
                    className="w-[88%] py-0.5 px-2 text-center text-[8px] font-medium truncate"
                    style={{
                      backgroundColor: '#eab096',
                      color: 'var(--accent-brown)',
                    }}
                  >
                    {selectedFillings[0]?.shortName || 'Artisan Compote'}
                  </div>

                  {/* Layer 2 */}
                  <div
                    className={`w-[98%] py-2 px-2.5 text-center text-[9px] font-semibold shadow-xs ${
                      selectedSize.shape === 'heart'
                        ? 'rounded-2xl border border-[#ebbfa8]'
                        : selectedSize.shape === 'rectangle'
                          ? 'rounded-xs border border-[#e7b89e]'
                          : 'rounded-lg'
                    }`}
                    style={{
                      backgroundColor: '#f6c7b0',
                      color: 'var(--text-primary)',
                    }}
                  >
                    {selectedSponge.shortName}
                  </div>

                  {/* Optional Layer 3 */}
                  {activeLayers === 3 && (
                    <>
                      <div
                        className="w-[90%] py-0.5 px-2 text-center text-[8px] font-medium truncate"
                        style={{
                          backgroundColor: '#eab096',
                          color: 'var(--accent-brown)',
                        }}
                      >
                        {selectedFillings[1]?.shortName ||
                          selectedFillings[0]?.shortName ||
                          'Artisan Filling'}
                      </div>
                      <div
                        className={`w-full py-2 px-2.5 text-center text-[9px] font-semibold shadow-xs ${
                          selectedSize.shape === 'heart'
                            ? 'rounded-2xl border border-[#ebbfa8]'
                            : selectedSize.shape === 'rectangle'
                              ? 'rounded-xs border border-[#e7b89e]'
                              : 'rounded-lg'
                        }`}
                        style={{
                          backgroundColor: '#f6c7b0',
                          color: 'var(--text-primary)',
                        }}
                      >
                        {selectedSponge.shortName}
                      </div>
                    </>
                  )}

                  {/* Cake Pedestal Base */}
                  <div
                    className="w-full h-1.5 rounded-full mt-1"
                    style={{ backgroundColor: '#ecc5b2' }}
                  />
                </div>

                {/* Bottom Right Layer & Shape Badge */}
                <span
                  className="mt-3 self-end px-2.5 py-0.5 rounded-full text-[9px] font-medium inline-flex items-center gap-1 z-10"
                  style={{
                    backgroundColor: 'rgba(255, 255, 255, 0.85)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <span aria-hidden="true">
                    {selectedSize.shape === 'heart'
                      ? '♥'
                      : selectedSize.shape === 'rectangle'
                        ? '▭'
                        : '◯'}
                  </span>
                  <span>
                    Layers: {activeLayers} • {selectedSize.frillLabel}
                  </span>
                </span>
              </div>

              {/* Blueprint Summary Key-Value List */}
              <dl className="space-y-2.5 text-xs mb-4">
                <div
                  className="flex items-start justify-between gap-3 pb-2 border-b"
                  style={{ borderColor: 'var(--border-light)' }}
                >
                  <dt style={{ color: 'var(--text-muted)' }}>Silhouette</dt>
                  <dd className="font-semibold text-right">
                    {selectedSize.name} ({activeLayers} Layers)
                  </dd>
                </div>

                <div
                  className="flex items-start justify-between gap-3 pb-2 border-b"
                  style={{ borderColor: 'var(--border-light)' }}
                >
                  <dt style={{ color: 'var(--text-muted)' }}>Sponge Profile</dt>
                  <dd className="font-semibold text-right">{selectedSponge.name}</dd>
                </div>

                <div
                  className="flex items-start justify-between gap-3 pb-2 border-b"
                  style={{ borderColor: 'var(--border-light)' }}
                >
                  <dt style={{ color: 'var(--text-muted)' }}>Artisan Fillings</dt>
                  <dd className="font-semibold text-right max-w-[180px]">
                    {selectedFillings.map((f) => f.shortName).join(', ')}
                  </dd>
                </div>

                <div
                  className="flex items-start justify-between gap-3 pb-2 border-b"
                  style={{ borderColor: 'var(--border-light)' }}
                >
                  <dt style={{ color: 'var(--text-muted)' }}>Exterior Finish</dt>
                  <dd className="font-semibold text-right">{selectedExterior.name}</dd>
                </div>

                <div
                  className="flex items-start justify-between gap-3 pb-2 border-b"
                  style={{ borderColor: 'var(--border-light)' }}
                >
                  <dt style={{ color: 'var(--text-muted)' }}>Target Date</dt>
                  <dd className="font-semibold text-right">{formatDisplayDate(eventDate)}</dd>
                </div>

                <div
                  className="flex items-start justify-between gap-3 pb-2 border-b"
                  style={{ borderColor: 'var(--border-light)' }}
                >
                  <dt style={{ color: 'var(--text-muted)' }}>Payment Method</dt>
                  <dd className="font-semibold text-right">
                    {customPaymentMethod === 'upi'
                      ? 'eSewa / Fonepay / Banking QR'
                      : customPaymentMethod === 'cod'
                        ? 'Cash / Pay at Pickup'
                        : 'Card Gateway'}
                  </dd>
                </div>

                <div
                  className="flex items-center justify-between gap-3 pb-2 border-b"
                  style={{ borderColor: 'var(--border-light)' }}
                >
                  <dt style={{ color: 'var(--text-muted)' }}>Design Images</dt>
                  <dd className="font-semibold text-right flex items-center gap-1.5">
                    {uploadedFiles.length > 0 ? (
                      <>
                        <div className="flex -space-x-1.5">
                          {uploadedFiles.slice(0, 3).map((f) => (
                            <img
                              key={f.id}
                              src={f.previewUrl}
                              alt={f.name}
                              className="w-5 h-5 rounded-full object-cover border border-white"
                            />
                          ))}
                        </div>
                        <span>
                          {uploadedFiles.length}{' '}
                          {uploadedFiles.length === 1 ? 'image' : 'images'}
                        </span>
                      </>
                    ) : (
                      <span className="font-normal" style={{ color: 'var(--text-muted)' }}>
                        Optional (None)
                      </span>
                    )}
                  </dd>
                </div>

                {/* Quantity +/- Control */}
                <div
                  className="flex items-center justify-between gap-3 pt-0.5 pb-2 border-b"
                  style={{ borderColor: 'var(--border-light)' }}
                >
                  <dt style={{ color: 'var(--text-muted)' }}>Quantity</dt>
                  <dd className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleQuantityStep(-1)}
                      disabled={quantity <= 1}
                      aria-label="Decrease cake quantity"
                      className="w-11 h-11 sm:w-7 sm:h-7 rounded-full border inline-flex items-center justify-center text-sm font-bold disabled:opacity-40"
                      style={{
                        borderColor: 'var(--border-selected)',
                        backgroundColor: 'var(--bg-pill)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      &minus;
                    </button>
                    <span
                      className="min-w-[24px] text-center font-bold text-xs"
                      aria-live="polite"
                    >
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleQuantityStep(1)}
                      aria-label="Increase cake quantity"
                      className="w-11 h-11 sm:w-7 sm:h-7 rounded-full border inline-flex items-center justify-center text-sm font-bold"
                      style={{
                        borderColor: 'var(--border-selected)',
                        backgroundColor: 'var(--bg-pill)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      +
                    </button>
                  </dd>
                </div>
              </dl>

              {/* Estimated Total */}
              <div className="flex items-end justify-between gap-2 mb-4">
                <div>
                  <span className="block text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    Estimated Total
                  </span>
                  <span className="block text-[10px]" style={{ color: 'var(--text-muted)' }}>
                    Tax inclusive
                  </span>
                </div>
                <span
                  className="font-serif-editorial text-3xl sm:text-4xl font-bold tracking-tight"
                  style={{ color: 'var(--text-primary)' }}
                  aria-live="polite"
                >
                  {formatINR(liveTotal)}
                </span>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isSubmitting}
                className="btn-primary-atelier w-full py-3.5 px-5 text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer"
              >
                <span aria-hidden="true">✦</span>
                <span>
                  {isSubmitting
                    ? 'Sending Atelier Request...'
                    : 'Reserve Bake & Request Atelier Quote'}
                </span>
              </button>

              <p
                className="text-[10px] text-center mt-2.5 leading-normal"
                style={{ color: 'var(--text-muted)' }}
              >
                Final bespoke quote confirmed via WhatsApp within 2 hours of submission.
              </p>
            </div>

            {/* The Baker's Den Standard Callout Card */}
            <div
              className="rounded-2xl p-4 sm:p-5 border flex items-start gap-3"
              style={{
                backgroundColor: 'var(--bg-callout)',
                borderColor: '#f1d8c9',
              }}
            >
              <span
                className="inline-flex items-center justify-center w-5 h-5 rounded-full text-[10px] font-bold shrink-0 mt-0.5"
                style={{
                  backgroundColor: '#f3d2be',
                  color: 'var(--accent-brown)',
                }}
                aria-hidden="true"
              >
                ✓
              </span>
              <div>
                <h3 className="text-xs font-bold mb-1" style={{ color: 'var(--text-primary)' }}>
                  The Baker&rsquo;s Den Standard
                </h3>
                <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  Every sponge is fermented with organic stoneground wheat, layered with pure
                  butter, and naturally colored using botanical reductions. No artificial fondants.
                </p>
              </div>
            </div>
          </aside>
        </form>
      </main>

      {/* Mobile Sticky Bottom Order Bar (< 1024px) */}
      <div
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 border-t px-3 sm:px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border-card)',
          boxShadow: 'var(--shadow-sticky)',
        }}
      >
        <div className="max-w-[640px] mx-auto flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <div className="min-w-0">
              <span
                className="block text-[10px] truncate max-w-[105px] sm:max-w-[180px]"
                style={{ color: 'var(--text-muted)' }}
              >
                {selectedSize.name} ({activeLayers}L)
              </span>
              <span className="font-serif-editorial text-lg sm:text-xl font-bold leading-none whitespace-nowrap">
                {formatINR(liveTotal)}
              </span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => handleQuantityStep(-1)}
                disabled={quantity <= 1}
                aria-label="Decrease quantity"
                className="w-11 h-11 rounded-full border inline-flex items-center justify-center text-sm font-bold disabled:opacity-40"
                style={{
                  borderColor: 'var(--border-selected)',
                  backgroundColor: 'var(--bg-pill)',
                }}
              >
                &minus;
              </button>
              <span className="w-5 sm:w-6 text-center text-xs font-bold">{quantity}</span>
              <button
                type="button"
                onClick={() => handleQuantityStep(1)}
                aria-label="Increase quantity"
                className="w-11 h-11 rounded-full border inline-flex items-center justify-center text-sm font-bold"
                style={{
                  borderColor: 'var(--border-selected)',
                  backgroundColor: 'var(--bg-pill)',
                }}
              >
                +
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSubmitOrder}
            className="btn-primary-atelier px-3.5 sm:px-5 py-2.5 text-xs flex-1 max-w-[165px] sm:max-w-[200px] text-center whitespace-nowrap"
          >
            Reserve Bake
          </button>
        </div>
      </div>

      {/* Shared Footer with Sticky Bar Clearance on Mobile */}
      <Footer hasStickyMobileBar />
    </div>
  )
}
