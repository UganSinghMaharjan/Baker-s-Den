import { useState } from 'react'
import { Link } from 'react-router-dom'

export default function Footer({ hasStickyMobileBar = false }) {
  const [newsletterEmail, setNewsletterEmail] = useState('')
  const [newsletterJoined, setNewsletterJoined] = useState(false)

  return (
    <footer
      id="footer"
      className={`border-t pt-12 ${
        hasStickyMobileBar ? 'pb-28 lg:pb-10' : 'pb-10'
      }`}
      style={{
        backgroundColor: 'var(--bg-footer)',
        borderColor: 'var(--border-light)',
      }}
    >
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-10">
        <div
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 pb-10 border-b"
          style={{ borderColor: '#eed8cc' }}
        >
          <div>
            <div className="flex items-center gap-2.5 mb-2.5">
              <img
                src="/logo.png"
                alt="Baker's Den Logo"
                loading="lazy"
                className="w-8 h-8 rounded-full object-contain shrink-0"
              />
              <h2 className="font-serif-editorial text-xl font-bold">Baker&rsquo;s Den</h2>
            </div>
            <p
              className="text-xs leading-relaxed mb-3"
              style={{ color: 'var(--text-secondary)' }}
            >
              Artisanal slow-bakery crafting wild-fermented breads, heritage grains, and
              bespoke celebratory confections.
            </p>
            <p
              className="font-serif-editorial italic text-xs"
              style={{ color: 'var(--accent-terracotta)' }}
            >
              Warmly baked in small batches daily.
            </p>
          </div>

          <div>
            <h3 className="text-[11px] font-bold uppercase tracking-wider mb-3">
              Bakery Opening Hours
            </h3>
            <ul className="space-y-1.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
              <li>Monday – Sunday: 6:00 AM – 8:00 PM</li>
              <li>Open Everyday (7 Days a Week)</li>
              <li className="pt-1 font-medium" style={{ color: 'var(--accent-terracotta)' }}>
                Fresh Oven Bakes drop from 6:00 AM
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-[11px] font-bold uppercase tracking-wider mb-3">The Den</h3>
            <ul className="space-y-1.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
              <li>
                <Link to="/shop" className="hover:underline">
                  Ready-Made Daily Shop
                </Link>
              </li>
              <li>
                <Link to="/custom-cakes" className="hover:underline">
                  Bespoke Cake Atelier
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:underline">
                  Flour Provenance &amp; Story
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:underline">
                  Boutique Pickup &amp; Courier Zones
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-[11px] font-bold uppercase tracking-wider mb-2.5">
              Fresh From The Hearth
            </h3>
            <p
              className="text-xs leading-relaxed mb-3"
              style={{ color: 'var(--text-secondary)' }}
            >
              Receive Sunday morning bake drop schedules and seasonal pastry reservations.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (newsletterEmail.trim()) {
                  setNewsletterJoined(true)
                  setNewsletterEmail('')
                }
              }}
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
            >
              <label htmlFor="footer-newsletter-email" className="sr-only">
                Your email address
              </label>
              <input
                id="footer-newsletter-email"
                type="email"
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder="Your email address"
                className="px-3.5 py-2 rounded-full border text-xs flex-1 min-h-[44px] sm:min-h-[40px] bg-white"
                style={{ borderColor: 'var(--border-input)' }}
              />
              <button
                type="submit"
                className="btn-primary-atelier px-4 py-2 text-xs min-h-[44px] sm:min-h-[40px] shrink-0 cursor-pointer inline-flex items-center justify-center"
              >
                {newsletterJoined ? 'Joined' : 'Join'}
              </button>
            </form>
          </div>
        </div>

        <div
          className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px]"
          style={{ color: 'var(--text-muted)' }}
        >
          <p className="text-center sm:text-left">
            &copy; 2026 Baker&rsquo;s Den Hand-Baking Co. Handcrafted with reverence.
          </p>
          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-x-5 gap-y-2">
            <Link to="/track-order" className="hover:underline">
              Track Order
            </Link>
            <Link to="/about" className="hover:underline">
              Allergen Advisory
            </Link>
            <Link to="/custom-cakes" className="hover:underline">
              Order Terms
            </Link>
            <Link to="/contact" className="hover:underline">
              Privacy Policy
            </Link>
            <Link
              to="/admin/login"
              className="hover:underline opacity-70 hover:opacity-100"
            >
              Staff Login
            </Link>
          </div>
        </div>
      </div>
    </footer>
  )
}

