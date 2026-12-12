import { Link } from 'react-router-dom'
import Footer from '../components/Footer'

export default function NotFound() {
  return (
    <div className="min-h-screen bakery-watermark-bg flex flex-col justify-between">
      <main className="flex-1 flex items-center justify-center px-4 py-16">
        <section className="atelier-card p-8 sm:p-10 max-w-md w-full text-center space-y-4">
          <span
            className="inline-block px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-widest"
            style={{
              backgroundColor: 'var(--bg-pill)',
              color: 'var(--accent-terracotta)',
            }}
          >
            404 • Page Not Found
          </span>
          <h1 className="font-serif-editorial text-4xl font-bold">
            Nothing baking here.
          </h1>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
            The page you&rsquo;re looking for may have moved or sold out. Explore our
            daily bake drop or design a bespoke cake instead.
          </p>
          <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
            <Link
              to="/shop"
              className="btn-primary-atelier px-6 py-3 text-xs font-bold inline-flex items-center justify-center"
            >
              Browse Shop Fresh
            </Link>
            <Link
              to="/custom-cakes"
              className="btn-pill-toggle min-h-[44px] px-6 py-3 text-xs font-semibold border inline-flex items-center justify-center"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-selected)',
              }}
            >
              Custom Cakes
            </Link>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  )
}
