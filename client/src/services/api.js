import axios from 'axios'

export function getApiBaseUrl() {
  const configured = import.meta.env?.VITE_API_URL?.trim()
  if (configured) {
    if (import.meta.env?.PROD && /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(configured)) {
      return '/api'
    }
    return configured.replace(/\/+$/, '')
  }
  return import.meta.env?.DEV ? 'http://localhost:5000/api' : '/api'
}

const api = axios.create({
  baseURL: getApiBaseUrl(),
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
})

export function getTrackUrl(orderId) {
  const clean = String(orderId || '').trim().toUpperCase()
  if (typeof window === 'undefined') return `/track?id=${encodeURIComponent(clean)}`
  return `${window.location.origin}/track?id=${encodeURIComponent(clean)}`
}

export async function copyTextToClipboard(text) {
  const value = String(text ?? '')
  if (!value) return false
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value)
      return true
    } catch {
      // Fallback below
    }
  }
  if (typeof document !== 'undefined') {
    const textarea = document.createElement('textarea')
    textarea.value = value
    textarea.setAttribute('readonly', '')
    textarea.style.position = 'fixed'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)
    textarea.select()
    try {
      const ok = document.execCommand('copy')
      document.body.removeChild(textarea)
      return ok
    } catch {
      document.body.removeChild(textarea)
      return false
    }
  }
  return false
}

export async function downloadOrderInvoicePdf(
  orderIdOrCode,
  { isAdmin = false, phoneLast4 = '' } = {}
) {
  const cleanId = String(orderIdOrCode || '').trim().toUpperCase()
  if (!cleanId) {
    throw new Error('Missing Tracking Code.')
  }

  try {
    const response = isAdmin
      ? await api.get(`/admin/orders/${encodeURIComponent(cleanId)}/invoice`, {
          responseType: 'blob',
        })
      : await api.post(
          '/orders/invoice',
          { code: cleanId, phoneLast4: String(phoneLast4 || '').trim() },
          { responseType: 'blob' }
        )

    const contentDisposition = response.headers?.['content-disposition'] || ''
    const match = contentDisposition.match(/filename="?([^"]+)"?/i)
    const filename = match?.[1] || `Invoice-${cleanId}.pdf`

    const blob = new Blob([response.data], { type: 'application/pdf' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
    return filename
  } catch (err) {
    if (err.response?.data instanceof Blob) {
      try {
        const text = await err.response.data.text()
        const parsed = JSON.parse(text)
        const error = new Error(parsed.message || parsed.error || 'Could not download invoice PDF.')
        error.status = err.response.status
        throw error
      } catch (parseErr) {
        if (parseErr?.status) throw parseErr
      }
    }
    const error = new Error(
      err.response?.data?.message || err.response?.data?.error || err.message || 'Could not download invoice PDF.'
    )
    error.status = err.response?.status
    throw error
  }
}

export default api
