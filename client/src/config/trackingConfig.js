// Editable WhatsApp notification templates for Baker's Den order updates
export const WHATSAPP_DEFAULT_COUNTRY_CODE = '977'

export const WHATSAPP_STATUS_TEMPLATES = {
  Placed:
    "Hello {name}! We have received your Baker's Den order ({code}). Track live progress anytime at {trackUrl}",
  Confirmed:
    "Hello {name}! Great news—your Baker's Den order ({code}) is confirmed.{readyLine} Track live at {trackUrl}",
  Baking:
    "Hello {name}! Our bakers are freshly preparing your order ({code}) right now.{readyLine} Watch live updates at {trackUrl}",
  'Ready for Pickup':
    "Hello {name}! Your Baker's Den order ({code}) is ready for pickup at Baluwatar, Kathmandu! Show your invoice or code at the counter. {trackUrl}",
  'Out for Delivery':
    "Hello {name}! Your Baker's Den order ({code}) is out for delivery with our chilled courier.{readyLine} Track live at {trackUrl}",
  Delivered:
    "Hello {name}! Your Baker's Den order ({code}) has been delivered. Thank you for celebrating with us! Receipt: {trackUrl}",
  Cancelled:
    "Hello {name}, your Baker's Den order ({code}) has been marked as cancelled. Please reply here if you have any questions. {trackUrl}",
}

/**
 * Normalizes a customer phone number into digits with Nepal country code (977) for https://wa.me/ links.
 * Returns null if the number is missing or malformed.
 */
export function formatNepalWhatsAppNumber(rawPhone) {
  let digits = String(rawPhone || '').replace(/\D/g, '')
  if (!digits) return null

  if (digits.startsWith('00')) {
    digits = digits.slice(2)
  }

  if (digits.startsWith('977')) {
    // Strip accidental extra 0 right after 977 (e.g. 977098...)
    if (digits.length === 14 && digits[3] === '0') {
      digits = `977${digits.slice(4)}`
    }
  } else if (digits.length === 11 && digits.startsWith('09')) {
    digits = `${WHATSAPP_DEFAULT_COUNTRY_CODE}${digits.slice(1)}`
  } else if (digits.length === 10 && digits.startsWith('9')) {
    digits = `${WHATSAPP_DEFAULT_COUNTRY_CODE}${digits}`
  } else if (digits.length >= 7 && digits.length <= 9 && digits.startsWith('01')) {
    digits = `${WHATSAPP_DEFAULT_COUNTRY_CODE}${digits.slice(1)}`
  } else if (digits.length >= 7 && digits.length <= 8) {
    digits = `${WHATSAPP_DEFAULT_COUNTRY_CODE}${digits}`
  }

  if (digits.length < 10 || digits.length > 15) {
    return null
  }
  return digits
}

export function formatEstimatedReadyNpt(iso) {
  if (!iso) return ''
  const target = new Date(iso)
  if (Number.isNaN(target.getTime())) return ''

  try {
    const nptDateFmt = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kathmandu',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
    const nptTimeStr = target.toLocaleTimeString('en-US', {
      timeZone: 'Asia/Kathmandu',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    })

    const now = new Date()
    const todayStr = nptDateFmt.format(now)
    const tomorrowStr = nptDateFmt.format(new Date(now.getTime() + 86400000))
    const targetDayStr = nptDateFmt.format(target)

    if (targetDayStr === todayStr) return `Today, ${nptTimeStr}`
    if (targetDayStr === tomorrowStr) return `Tomorrow, ${nptTimeStr}`

    const dateLabel = target.toLocaleDateString('en-US', {
      timeZone: 'Asia/Kathmandu',
      month: 'short',
      day: 'numeric',
    })
    return `${dateLabel}, ${nptTimeStr}`
  } catch {
    return ''
  }
}

export function buildCustomerWhatsAppTrackingUrl({ trackingCode, trackUrl }) {
  const text = `My Baker's Den order tracking code: ${trackingCode}\nTrack live status here: ${trackUrl}`
  return `https://wa.me/?text=${encodeURIComponent(text)}`
}

export function buildAdminWhatsAppNotifyUrl(order, origin) {
  const waDigits = formatNepalWhatsAppNumber(order?.customer?.phone)
  if (!waDigits) {
    return {
      ok: false,
      error: 'Customer phone number is missing or invalid for WhatsApp.',
    }
  }

  const code = order?.trackingId || order?.orderId || ''
  const baseOrigin =
    origin || (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173')
  const trackUrl = `${baseOrigin}/track?id=${encodeURIComponent(code)}`
  const firstName = String(order?.customer?.name || 'there')
    .trim()
    .split(/\s+/)[0]

  const isPickupReady =
    order?.delivery?.method === 'pickup' && order?.orderStatus === 'Out for Delivery'
  const templateKey = isPickupReady ? 'Ready for Pickup' : order?.orderStatus || 'Confirmed'
  const template =
    WHATSAPP_STATUS_TEMPLATES[templateKey] || WHATSAPP_STATUS_TEMPLATES.Confirmed

  const estText = formatEstimatedReadyNpt(order?.estimatedReadyAt)
  const readyLine = estText ? ` Estimated ready: ${estText}.` : ''

  const message = template
    .replaceAll('{name}', firstName || 'there')
    .replaceAll('{code}', code)
    .replaceAll('{trackUrl}', trackUrl)
    .replaceAll('{readyLine}', readyLine)

  return {
    ok: true,
    url: `https://wa.me/${waDigits}?text=${encodeURIComponent(message)}`,
  }
}
