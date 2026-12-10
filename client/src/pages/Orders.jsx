import { Link } from 'react-router-dom'
import { useShop } from '../context/ShopContext'
import { copyTextToClipboard, getTrackUrl } from '../services/api'
import Footer from '../components/Footer'

export default function Orders() {
  const { ordersHistory, removeOrderFromDevice, showToast } = useShop()

  const handleCopyCode = async (trackingCode) => {
    const ok = await copyTextToClipboard(trackingCode)
    showToast(ok ? 'Tracking code copied!' : 'Unable to copy tracking code.')
  }

  const handleCopyLink = async (trackingCode) => {
    const ok = await copyTextToClipboard(getTrackUrl(trackingCode))
    showToast(ok ? 'Tracking link copied!' : 'Unable to copy tracking link.')
  }

  return (
    <div className="min-h-screen flex flex-col">
      <main className="flex-1 max-w-[1200px] w-full mx-auto px-4 sm:px-6 lg:px-10 pt-6 sm:pt-9 pb-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <span
              className="text-[11px] font-bold uppercase tracking-widest"
              style={{ color: 'var(--accent-terracotta)' }}
            >
              Privacy-First Device History
            </span>
            <h1 className="font-serif-editorial text-3xl sm:text-5xl font-bold mt-0.5">
              Your Recent Orders
            </h1>
            <p className="text-xs sm:text-sm mt-1.5" style={{ color: 'var(--text-secondary)' }}>
              For your privacy, this browser stores only your tracking code, date, status snapshot,
              and total—never your name, phone, address, or email.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/track"
              className="btn-pill-toggle min-h-[44px] px-4 py-2 text-xs font-bold border inline-flex items-center justify-center"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-selected)',
                color: 'var(--accent-brown)',
              }}
            >
              Track an Order
            </Link>
            <Link
              to="/shop"
              className="btn-primary-atelier min-h-[44px] px-5 py-2.5 text-xs inline-flex items-center justify-center"
            >
              Browse Shop
            </Link>
          </div>
        </div>

        {ordersHistory.length === 0 ? (
          <section className="atelier-card p-10 sm:p-14 text-center max-w-xl mx-auto">
            <p className="text-3xl mb-3" aria-hidden="true">
              🧁
            </p>
            <h2 className="font-serif-editorial text-3xl font-bold mb-2">
              No saved orders on this device
            </h2>
            <p className="text-xs sm:text-sm mb-6" style={{ color: 'var(--text-secondary)' }}>
              Orders placed from this browser appear here automatically, or you can track any order
              using the tracking code on your invoice.
            </p>
            <div className="flex flex-col sm:flex-row justify-center gap-2.5">
              <Link
                to="/track"
                className="btn-pill-toggle min-h-[44px] px-5 py-2.5 text-xs font-bold border inline-flex items-center justify-center"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--border-selected)',
                  color: 'var(--accent-brown)',
                }}
              >
                Track with Invoice Code
              </Link>
              <Link to="/shop" className="btn-primary-atelier min-h-[44px] px-6 py-2.5 text-xs inline-flex items-center justify-center">
                Explore Fresh Bakes
              </Link>
            </div>
          </section>
        ) : (
          <div className="space-y-4">
            {ordersHistory.map((entry) => (
              <article
                key={entry.trackingCode}
                className="atelier-card p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="font-serif-editorial text-2xl font-bold tracking-wide">
                      {entry.trackingCode}
                    </h2>
                    <span
                      className="px-3 py-0.5 rounded-full text-[11px] font-bold"
                      style={{
                        backgroundColor:
                          entry.statusSnapshot === 'Cancelled'
                            ? 'var(--error-bg)'
                            : 'var(--success-bg)',
                        color:
                          entry.statusSnapshot === 'Cancelled'
                            ? 'var(--error-color)'
                            : 'var(--success-color)',
                      }}
                    >
                      {entry.statusSnapshot}
                    </span>
                  </div>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    Ordered{' '}
                    <strong>
                      {entry.createdAt
                        ? new Date(entry.createdAt).toLocaleDateString('en-IN', {
                            timeZone: 'Asia/Kathmandu',
                            dateStyle: 'medium',
                          })
                        : '—'}
                    </strong>
                    {' • '}
                    Total:{' '}
                    <strong style={{ color: 'var(--text-primary)' }}>
                      ₹{Number(entry.grandTotal || 0).toLocaleString('en-IN')}
                    </strong>
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2 shrink-0">
                  <Link
                    to={`/track?id=${encodeURIComponent(entry.trackingCode)}`}
                    className="btn-primary-atelier min-h-[44px] px-5 py-2.5 text-xs inline-flex items-center justify-center"
                  >
                    Track &amp; View Details &rarr;
                  </Link>

                  <button
                    type="button"
                    onClick={() => handleCopyCode(entry.trackingCode)}
                    className="btn-pill-toggle min-h-[44px] px-3.5 py-2.5 text-xs font-semibold border inline-flex items-center justify-center cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-card)',
                      borderColor: 'var(--border-card)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    Copy Code
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCopyLink(entry.trackingCode)}
                    className="btn-pill-toggle min-h-[44px] px-3.5 py-2.5 text-xs font-semibold border inline-flex items-center justify-center cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-card)',
                      borderColor: 'var(--border-card)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    Copy Tracking Link
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      removeOrderFromDevice(entry.trackingCode)
                      showToast(`Removed ${entry.trackingCode} from this device.`)
                    }}
                    className="btn-pill-toggle min-h-[44px] px-3.5 py-2.5 text-xs font-semibold border inline-flex items-center justify-center cursor-pointer"
                    style={{
                      backgroundColor: '#fdf2f2',
                      borderColor: '#f1c4c4',
                      color: 'var(--error-color)',
                    }}
                  >
                    Remove from this device
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
      <Footer />
    </div>
  )
}
