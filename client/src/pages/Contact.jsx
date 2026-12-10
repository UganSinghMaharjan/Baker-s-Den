import { useState } from 'react'
import { Link } from 'react-router-dom'
import axios from 'axios'
import {
  BRAND_CONTACT,
  CONTACT_SUBJECTS,
  OPENING_HOURS,
  CONTACT_FAQS,
} from '../data/siteContent'
import { useShop } from '../context/ShopContext'
import Footer from '../components/Footer'

export default function Contact() {
  const { showToast } = useShop()

  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [subject, setSubject] = useState(CONTACT_SUBJECTS[0])
  const [message, setMessage] = useState('')

  const [errors, setErrors] = useState({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submittedEnquiry, setSubmittedEnquiry] = useState(null)
  const [openFaqId, setOpenFaqId] = useState(CONTACT_FAQS[0].id)

  // Live "Open now / Closed" status based on visitor's current local day & time
  const [liveStatus] = useState(() => {
    const now = new Date()
    const currentDay = now.getDay()
    const currentMinutes = now.getHours() * 60 + now.getMinutes()
    const todaySchedule = OPENING_HOURS.find((item) => item.dayIndex === currentDay)

    const isOpenNow =
      Boolean(todaySchedule?.isOpen) &&
      currentMinutes >= todaySchedule.openMin &&
      currentMinutes < todaySchedule.closeMin

    return {
      isOpenNow,
      currentDayIndex: currentDay,
      label: isOpenNow ? 'Open now' : 'Closed now',
      detail: todaySchedule
        ? `Today (${todaySchedule.day}): ${todaySchedule.hoursText}`
        : 'Boutique Hours',
    }
  })

  const validateForm = () => {
    const nextErrors = {}
    if (!name.trim() || name.trim().length < 2) {
      nextErrors.name = 'Please enter your full name.'
    }
    const cleanedPhone = phone.replace(/[\s()-]/g, '')
    if (!cleanedPhone || !/^\+?[0-9]{8,15}$/.test(cleanedPhone)) {
      nextErrors.phone = 'Please enter a valid phone number (8–15 digits).'
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = 'Please enter a valid email address.'
    }
    if (!subject) {
      nextErrors.subject = 'Please choose a subject.'
    }
    if (!message.trim() || message.trim().length < 10) {
      nextErrors.message = 'Please enter a message of at least 10 characters.'
    }
    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!validateForm()) return

    setIsSubmitting(true)
    const payload = {
      enquiryId: `ENQ-${Math.floor(10000 + Math.random() * 90000)}`,
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim(),
      subject,
      message: message.trim(),
      createdAt: new Date().toISOString(),
    }

    const apiUrl =
      (import.meta.env && import.meta.env.VITE_API_URL) || 'http://localhost:5000/api'

    try {
      await axios.post(`${apiUrl}/contact`, payload, { timeout: 1800 })
    } catch {
      // Fallback to in-memory confirmation with WhatsApp/mailto links when backend is offline
    }

    const encodedBody = encodeURIComponent(
      `Hello Baker's Den Atelier! (${payload.enquiryId})\n` +
        `• Subject: ${payload.subject}\n` +
        `• Name: ${payload.name}\n` +
        `• Phone: ${payload.phone}\n` +
        `• Email: ${payload.email}\n` +
        `• Message: ${payload.message}`
    )

    setSubmittedEnquiry({
      ...payload,
      whatsappUrl: `https://wa.me/${BRAND_CONTACT.whatsappNumber}?text=${encodedBody}`,
      mailtoUrl: `mailto:${BRAND_CONTACT.email}?subject=${encodeURIComponent(
        `[${payload.subject}] ${payload.name} (${payload.enquiryId})`
      )}&body=${encodedBody}`,
    })

    showToast('Message received! Our atelier concierge will reply shortly.')
    setName('')
    setPhone('')
    setEmail('')
    setSubject(CONTACT_SUBJECTS[0])
    setMessage('')
    setErrors({})
    setIsSubmitting(false)
  }

  const contactCards = [
    {
      id: 'phone',
      icon: '✆',
      title: 'Phone',
      value: BRAND_CONTACT.phoneDisplay,
      subtitle: 'Open every day, 6:00 AM – 8:00 PM',
      actionLabel: 'Call Studio',
      href: BRAND_CONTACT.phoneHref,
      external: false,
    },
    {
      id: 'whatsapp',
      icon: '💬',
      title: 'WhatsApp Concierge',
      value: BRAND_CONTACT.phoneDisplay,
      subtitle: 'Replies within 2 hours for cake quotes',
      actionLabel: 'Chat on WhatsApp',
      href: BRAND_CONTACT.whatsappHref,
      external: true,
    },
    {
      id: 'email',
      icon: '✉',
      title: 'Email',
      value: BRAND_CONTACT.email,
      subtitle: 'For weddings, tastings & corporate hampers',
      actionLabel: 'Send Email',
      href: BRAND_CONTACT.emailHref,
      external: false,
    },
    {
      id: 'address',
      icon: '⌂',
      title: 'Atelier & Boutique',
      value: BRAND_CONTACT.address,
      subtitle: 'Morning oven drops daily at 08:30',
      actionLabel: 'Get Directions',
      href: BRAND_CONTACT.directionsHref,
      external: true,
    },
  ]

  return (
    <div className="min-h-screen flex flex-col">
      <main className="flex-1 max-w-[1400px] w-full mx-auto px-4 sm:px-6 lg:px-10 pt-6 sm:pt-9 pb-16 space-y-12">
        {/* 1. HERO SECTION */}
        <section
          className="rounded-3xl border p-8 sm:p-12 text-center"
          style={{
            background:
              'linear-gradient(135deg, rgba(253, 236, 226, 0.96) 0%, rgba(255, 248, 245, 0.96) 100%)',
            borderColor: 'var(--border-card)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <div className="max-w-2xl mx-auto">
            <div
              className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-[0.14em] mb-3"
              style={{
                backgroundColor: '#f5dac9',
                color: 'var(--accent-brown)',
              }}
            >
              <span aria-hidden="true">✦</span>
              <span>Atelier Concierge &amp; Bakery Desk</span>
            </div>
            <h1
              className="font-serif-editorial text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-none mb-3"
              style={{ color: 'var(--text-primary)' }}
            >
              Get in{' '}
              <span
                className="italic font-normal"
                style={{ color: 'var(--accent-terracotta)' }}
              >
                Touch.
              </span>
            </h1>
            <p
              className="text-xs sm:text-sm leading-relaxed max-w-xl mx-auto"
              style={{ color: 'var(--text-secondary)' }}
            >
              Whether you have a question about today&rsquo;s sourdough bake drop, need help with
              an order, or are planning a wedding tasting box, our pastry concierge is here to
              assist.
            </p>
          </div>
        </section>

        {/* 2. CONTACT INFO CARDS */}
        <section aria-label="Direct Contact Channels">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {contactCards.map((card) => (
              <article
                key={card.id}
                className="atelier-card p-5 flex flex-col justify-between transition-all duration-200 hover:-translate-y-1 hover:shadow-md"
              >
                <div>
                  <div
                    className="w-10 h-10 rounded-2xl flex items-center justify-center text-base mb-3.5"
                    style={{
                      backgroundColor: 'var(--bg-pill)',
                      color: 'var(--accent-terracotta)',
                    }}
                    aria-hidden="true"
                  >
                    {card.icon}
                  </div>
                  <h2 className="font-serif-editorial text-xl font-bold mb-1">
                    {card.title}
                  </h2>
                  <p className="text-xs font-bold mb-1 break-words">{card.value}</p>
                  <p className="text-[11px] mb-4" style={{ color: 'var(--text-muted)' }}>
                    {card.subtitle}
                  </p>
                </div>

                <a
                  href={card.href}
                  target={card.external ? '_blank' : undefined}
                  rel={card.external ? 'noreferrer' : undefined}
                  className="btn-pill-toggle min-h-[44px] px-4 py-2 text-xs font-semibold border inline-flex items-center justify-center gap-1.5 w-full"
                  style={{
                    backgroundColor: 'var(--bg-card-selected)',
                    borderColor: 'var(--border-selected)',
                    color: 'var(--accent-brown)',
                  }}
                >
                  <span>{card.actionLabel}</span>
                  <span aria-hidden="true">&rarr;</span>
                </a>
              </article>
            ))}
          </div>
        </section>

        {/* 3. CONTACT FORM + 4. OPENING HOURS + 5. MAP */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Contact Form (Left 7 Columns) */}
          <section
            aria-labelledby="contact-form-heading"
            className="lg:col-span-7 atelier-card p-6 sm:p-8"
          >
            <div className="mb-5">
              <span
                className="text-[11px] font-bold uppercase tracking-widest"
                style={{ color: 'var(--accent-terracotta)' }}
              >
                Send a Note
              </span>
              <h2
                id="contact-form-heading"
                className="font-serif-editorial text-2xl sm:text-3xl font-bold mt-0.5"
              >
                Write to Our Concierge
              </h2>
            </div>

            {/* Success Confirmation Banner */}
            {submittedEnquiry && (
              <div
                role="status"
                aria-live="polite"
                className="mb-6 p-5 rounded-2xl border"
                style={{
                  backgroundColor: 'var(--success-bg)',
                  borderColor: '#b7dec0',
                  color: 'var(--text-primary)',
                }}
              >
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold shrink-0"
                      style={{ backgroundColor: 'var(--success-color)', color: '#fff' }}
                    >
                      ✓
                    </span>
                    <h3 className="font-serif-editorial text-xl font-bold">
                      Enquiry Logged ({submittedEnquiry.enquiryId})
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSubmittedEnquiry(null)}
                    className="text-xs underline cursor-pointer"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    Dismiss
                  </button>
                </div>
                <p className="text-xs leading-relaxed mb-3" style={{ color: 'var(--text-secondary)' }}>
                  Thank you, <strong>{submittedEnquiry.name}</strong>. We have logged your{' '}
                  <strong>{submittedEnquiry.subject}</strong> message and will reply to{' '}
                  <strong>{submittedEnquiry.email}</strong> within 2 business hours. You may also
                  forward a direct copy via WhatsApp or Email below:
                </p>
                <div className="flex flex-wrap items-center gap-2.5">
                  <a
                    href={submittedEnquiry.whatsappUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-primary-atelier px-4 py-2 text-xs inline-flex items-center justify-center"
                  >
                    Send Copy via WhatsApp
                  </a>
                  <a
                    href={submittedEnquiry.mailtoUrl}
                    className="btn-pill-toggle min-h-[44px] px-4 py-2 text-xs border inline-flex items-center justify-center"
                    style={{
                      backgroundColor: 'var(--bg-card)',
                      borderColor: 'var(--border-selected)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    Open in Email App
                  </a>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="contact-name"
                    className="block text-[11px] font-semibold mb-1.5"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    Full Name *
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value)
                      if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }))
                    }}
                    placeholder="Clara Montgomery"
                    className={`atelier-input ${errors.name ? 'has-error' : ''}`}
                  />
                  {errors.name && (
                    <p
                      role="alert"
                      className="text-xs mt-1"
                      style={{ color: 'var(--error-color)' }}
                    >
                      {errors.name}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="contact-phone"
                    className="block text-[11px] font-semibold mb-1.5"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    Phone Number *
                  </label>
                  <input
                    id="contact-phone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value)
                      if (errors.phone) setErrors((prev) => ({ ...prev, phone: undefined }))
                    }}
                    placeholder="01-4511886"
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
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="contact-email"
                    className="block text-[11px] font-semibold mb-1.5"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    Email Address *
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value)
                      if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }))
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

                <div>
                  <label
                    htmlFor="contact-subject"
                    className="block text-[11px] font-semibold mb-1.5"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    Subject *
                  </label>
                  <select
                    id="contact-subject"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="atelier-input cursor-pointer"
                  >
                    {CONTACT_SUBJECTS.map((subj) => (
                      <option key={subj} value={subj}>
                        {subj}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="contact-message"
                  className="block text-[11px] font-semibold mb-1.5"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Message *
                </label>
                <textarea
                  id="contact-message"
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => {
                    setMessage(e.target.value)
                    if (errors.message) {
                      setErrors((prev) => ({ ...prev, message: undefined }))
                    }
                  }}
                  placeholder="Tell us about your event date, dietary requirements, or order reference..."
                  className={`atelier-textarea ${errors.message ? 'has-error' : ''}`}
                />
                {errors.message && (
                  <p
                    role="alert"
                    className="text-xs mt-1"
                    style={{ color: 'var(--error-color)' }}
                  >
                    {errors.message}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="btn-primary-atelier w-full sm:w-auto px-8 py-3.5 text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <span aria-hidden="true">✦</span>
                <span>{isSubmitting ? 'Sending Message...' : 'Send Message'}</span>
              </button>
            </form>
          </section>

          {/* Right 5 Columns: 4. Opening Hours Table + 5. Map Block */}
          <div className="lg:col-span-5 space-y-6">
            {/* 4. OPENING HOURS */}
            <section
              aria-labelledby="hours-heading"
              className="atelier-card p-6"
            >
              <div className="flex items-center justify-between gap-2 mb-4">
                <div>
                  <h2
                    id="hours-heading"
                    className="font-serif-editorial text-2xl font-bold"
                  >
                    Bakery Opening Hours
                  </h2>
                  <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    Open Everyday • 6:00 AM – 8:00 PM
                  </p>
                </div>

                {/* Live Open / Closed Badge */}
                <span
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold"
                  style={{
                    backgroundColor: liveStatus.isOpenNow ? '#e7f6ea' : '#fceee6',
                    color: liveStatus.isOpenNow ? '#2e6b34' : 'var(--accent-terracotta)',
                  }}
                >
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{
                      backgroundColor: liveStatus.isOpenNow
                        ? '#2e6b34'
                        : 'var(--accent-terracotta)',
                    }}
                    aria-hidden="true"
                  />
                  <span>{liveStatus.label}</span>
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr
                      className="border-b text-left"
                      style={{
                        borderColor: 'var(--border-light)',
                        color: 'var(--text-muted)',
                      }}
                    >
                      <th className="py-2 font-semibold">Day</th>
                      <th className="py-2 font-semibold text-right">Hours</th>
                    </tr>
                  </thead>
                  <tbody>
                    {OPENING_HOURS.map((row) => {
                      const isToday = row.dayIndex === liveStatus.currentDayIndex
                      return (
                        <tr
                          key={row.day}
                          className="border-b last:border-b-0"
                          style={{
                            borderColor: 'var(--border-light)',
                            backgroundColor: isToday ? 'var(--bg-pill)' : 'transparent',
                          }}
                        >
                          <td className="py-2.5 px-2 font-semibold rounded-l-lg">
                            <span>{row.day}</span>
                            {isToday && (
                              <span
                                className="ml-1.5 px-1.5 py-0.5 rounded text-[9px] uppercase font-bold"
                                style={{
                                  backgroundColor: 'var(--accent-brown)',
                                  color: 'var(--text-on-dark)',
                                }}
                              >
                                Today
                              </span>
                            )}
                          </td>
                          <td
                            className="py-2.5 px-2 text-right font-medium rounded-r-lg"
                            style={{
                              color: row.isOpen
                                ? 'var(--text-primary)'
                                : 'var(--accent-terracotta)',
                            }}
                          >
                            {row.hoursText}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            {/* 5. MAP PLACEHOLDER WITH GET DIRECTIONS */}
            <section
              aria-labelledby="map-heading"
              className="atelier-card overflow-hidden"
            >
              <div
                className="relative p-6 min-h-[210px] flex flex-col justify-between"
                style={{
                  background:
                    'radial-gradient(circle at 70% 35%, #f8d9c6 0%, #fdece2 55%, #f6dfd1 100%)',
                }}
              >
                {/* Stylized Map Roads & Pin Illustration */}
                <svg
                  className="absolute inset-0 w-full h-full opacity-30 pointer-events-none"
                  viewBox="0 0 400 220"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M0 60 Q140 90 260 50 T400 80"
                    stroke="#8c5338"
                    strokeWidth="6"
                  />
                  <path
                    d="M60 0 Q110 110 95 220"
                    stroke="#8c5338"
                    strokeWidth="4"
                  />
                  <path
                    d="M250 0 Q220 120 270 220"
                    stroke="#8c5338"
                    strokeWidth="8"
                  />
                  <path
                    d="M0 165 L400 135"
                    stroke="#8c5338"
                    strokeWidth="3"
                    strokeDasharray="6 6"
                  />
                </svg>

                <div className="relative z-10 flex items-center justify-between">
                  <span
                    className="px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider"
                    style={{
                      backgroundColor: 'rgba(255, 255, 255, 0.92)',
                      color: 'var(--accent-brown)',
                    }}
                  >
                    Baluwatar, Kathmandu Studio
                  </span>
                  <span
                    className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold shadow-md"
                    style={{
                      backgroundColor: 'var(--accent-brown)',
                      color: 'var(--text-on-dark)',
                    }}
                    aria-hidden="true"
                  >
                    ⌖
                  </span>
                </div>

                <div
                  className="relative z-10 mt-8 p-4 rounded-2xl border"
                  style={{
                    backgroundColor: 'rgba(255, 255, 255, 0.94)',
                    borderColor: 'var(--border-card)',
                  }}
                >
                  <h2
                    id="map-heading"
                    className="font-serif-editorial text-lg font-bold mb-0.5"
                  >
                    Baker&rsquo;s Den Hearth &amp; Atelier
                  </h2>
                  <p className="text-xs mb-3" style={{ color: 'var(--text-secondary)' }}>
                    {BRAND_CONTACT.address}
                  </p>
                  <a
                    href={BRAND_CONTACT.directionsHref}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-primary-atelier px-4 py-2 text-xs inline-flex items-center justify-center gap-1.5 w-full"
                  >
                    <span>Get Directions</span>
                    <span aria-hidden="true">&rarr;</span>
                  </a>
                </div>
              </div>
            </section>
          </div>
        </div>

        {/* 6. FAQ ACCORDION */}
        <section aria-labelledby="faq-heading" className="max-w-3xl mx-auto">
          <div className="text-center mb-8">
            <span
              className="text-[11px] font-bold uppercase tracking-widest"
              style={{ color: 'var(--accent-terracotta)' }}
            >
              Common Questions
            </span>
            <h2
              id="faq-heading"
              className="font-serif-editorial text-3xl sm:text-4xl font-bold mt-1"
            >
              Frequently Asked Questions
            </h2>
          </div>

          <div className="space-y-3">
            {CONTACT_FAQS.map((faq) => {
              const isOpen = openFaqId === faq.id
              return (
                <div key={faq.id} className="atelier-card overflow-hidden">
                  <h3>
                    <button
                      type="button"
                      onClick={() =>
                        setOpenFaqId((prev) => (prev === faq.id ? null : faq.id))
                      }
                      aria-expanded={isOpen}
                      aria-controls={`panel-${faq.id}`}
                      id={`btn-${faq.id}`}
                      className="w-full px-5 py-4 min-h-[56px] text-left flex items-center justify-between gap-4 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8c5338]"
                    >
                      <span className="font-serif-editorial text-lg sm:text-xl font-bold">
                        {faq.question}
                      </span>
                      <span
                        className="w-7 h-7 rounded-full flex items-center justify-center text-sm font-bold shrink-0"
                        style={{
                          backgroundColor: isOpen
                            ? 'var(--accent-brown)'
                            : 'var(--bg-pill)',
                          color: isOpen
                            ? 'var(--text-on-dark)'
                            : 'var(--text-primary)',
                        }}
                        aria-hidden="true"
                      >
                        {isOpen ? '−' : '+'}
                      </span>
                    </button>
                  </h3>
                  {isOpen && (
                    <div
                      id={`panel-${faq.id}`}
                      role="region"
                      aria-labelledby={`btn-${faq.id}`}
                      className="px-5 pb-5 pt-1 text-xs sm:text-sm leading-relaxed border-t"
                      style={{
                        borderColor: 'var(--border-light)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      {faq.answer}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </section>

        {/* 7. CUSTOM CAKES SHORTCUT BANNER */}
        <section
          className="rounded-3xl border p-6 sm:p-10 flex flex-col sm:flex-row items-center justify-between gap-6"
          style={{
            backgroundColor: 'var(--bg-callout)',
            borderColor: '#edd0be',
          }}
        >
          <div className="text-center sm:text-left">
            <span
              className="inline-block text-[10px] font-bold uppercase tracking-widest mb-1"
              style={{ color: 'var(--accent-terracotta)' }}
            >
              Bespoke Cake Atelier
            </span>
            <h2 className="font-serif-editorial text-2xl sm:text-3xl font-bold mb-1">
              Planning a special cake? Start designing.
            </h2>
            <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
              Customize your size, heirloom sponge, botanical fillings, and hand-piped plaque
              with an instant live blueprint quote.
            </p>
          </div>
          <Link
            to="/custom-cakes"
            className="btn-primary-atelier px-7 py-3.5 text-xs sm:text-sm inline-flex items-center justify-center gap-2 shrink-0 w-full sm:w-auto"
          >
            <span aria-hidden="true">✦</span>
            <span>Start Designing</span>
          </Link>
        </section>
      </main>

      <Footer />
    </div>
  )
}
