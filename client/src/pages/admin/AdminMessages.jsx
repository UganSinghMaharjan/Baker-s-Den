import { useState, useEffect } from 'react'
import api from '../../services/api'
import { useShop } from '../../context/ShopContext'

export default function AdminMessages() {
  const { showToast } = useShop()
  const [messages, setMessages] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')
  const [confirmDeleteId, setConfirmDeleteId] = useState(null)

  useEffect(() => {
    let active = true
    api
      .get('/admin/messages')
      .then((res) => {
        if (active && Array.isArray(res.data?.messages)) {
          setMessages(res.data.messages)
        }
      })
      .catch(() => {
        // handled by interceptor
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const handleToggleRead = async (msg) => {
    try {
      const res = await api.patch(`/admin/messages/${encodeURIComponent(msg.id)}/read`, {
        isRead: !msg.isRead,
      })
      if (res.data?.message) {
        setMessages((prev) =>
          prev.map((m) => (m.id === msg.id ? res.data.message : m))
        )
        showToast(
          `Marked message from ${msg.name} as ${!msg.isRead ? 'Read' : 'Unread'}`
        )
      }
    } catch {
      showToast('Failed to update message status.')
    }
  }

  const handleDeleteMessage = async (id) => {
    try {
      await api.delete(`/admin/messages/${encodeURIComponent(id)}`)
      setMessages((prev) => prev.filter((m) => m.id !== id))
      setConfirmDeleteId(null)
      showToast('Message deleted')
    } catch {
      showToast('Failed to delete message.')
    }
  }

  const filteredMessages = messages.filter((m) => {
    if (filter === 'unread') return !m.isRead
    if (filter === 'read') return m.isRead
    return true
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif-editorial text-2xl sm:text-3xl font-bold">
            Concierge Enquiries ({messages.length})
          </h2>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            Customer questions, bulk event requests, and order help submissions
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          {['all', 'unread', 'read'].map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className="px-3.5 py-1.5 rounded-full font-bold capitalize cursor-pointer min-h-[44px] sm:min-h-[34px]"
              style={{
                backgroundColor:
                  filter === f ? 'var(--accent-brown)' : 'var(--bg-card)',
                color: filter === f ? 'var(--text-on-dark)' : 'var(--text-secondary)',
                border: '1px solid var(--border-card)',
              }}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="atelier-card p-10 text-center text-xs">Loading messages&hellip;</div>
      ) : filteredMessages.length === 0 ? (
        <div className="atelier-card p-12 text-center text-xs" style={{ color: 'var(--text-secondary)' }}>
          No messages in this view.
        </div>
      ) : (
        <div className="space-y-4">
          {filteredMessages.map((msg) => (
            <article
              key={msg.id}
              className="atelier-card p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
              style={{
                borderLeft: msg.isRead
                  ? '1px solid var(--border-light)'
                  : '4px solid var(--accent-terracotta)',
              }}
            >
              <div className="space-y-1.5 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase"
                    style={{
                      backgroundColor: msg.isRead
                        ? 'var(--bg-pill)'
                        : 'var(--accent-terracotta)',
                      color: msg.isRead ? 'var(--text-secondary)' : '#fff',
                    }}
                  >
                    {msg.isRead ? 'Read' : 'Unread'}
                  </span>
                  <span className="text-xs font-bold">{msg.subject}</span>
                  <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    • {msg.enquiryId} •{' '}
                    {new Date(
                      msg.createdAt || '2026-11-25T09:00:00.000Z'
                    ).toLocaleString('en-IN', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </span>
                </div>

                <h3 className="font-serif-editorial text-xl font-bold">
                  {msg.name}{' '}
                  <span className="font-sans-body text-xs font-normal" style={{ color: 'var(--text-secondary)' }}>
                    ({msg.email} • {msg.phone})
                  </span>
                </h3>

                <p
                  className="text-xs sm:text-sm leading-relaxed pt-1"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {msg.message}
                </p>
              </div>

              <div className="flex sm:flex-col items-center sm:items-end gap-2 shrink-0 text-xs">
                <button
                  type="button"
                  onClick={() => handleToggleRead(msg)}
                  className="px-3.5 py-1.5 rounded-full border font-bold hover:bg-[#fceee6] cursor-pointer whitespace-nowrap min-h-[44px] sm:min-h-[34px]"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--border-selected)',
                    color: 'var(--accent-brown)',
                  }}
                >
                  Mark as {msg.isRead ? 'Unread' : 'Read'}
                </button>

                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(msg.id)}
                  className="px-3.5 py-1.5 rounded-full border font-semibold hover:bg-[#fef2f2] cursor-pointer whitespace-nowrap min-h-[44px] sm:min-h-[34px]"
                  style={{
                    borderColor: '#f5b5b5',
                    color: 'var(--error-color)',
                  }}
                >
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Confirmation Dialog before Deleting Message */}
      {confirmDeleteId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Message Deletion"
        >
          <div
            className="fixed inset-0 bg-black/45 backdrop-blur-xs"
            onClick={() => setConfirmDeleteId(null)}
          />
          <div
            className="relative z-10 w-full max-w-sm rounded-3xl border p-6 text-center shadow-2xl space-y-4"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-card)',
            }}
          >
            <h3 className="font-serif-editorial text-2xl font-bold">
              Delete Enquiry?
            </h3>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Are you sure you want to permanently delete this customer message?
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="btn-pill-toggle min-h-[44px] px-5 py-2 text-xs font-semibold border cursor-pointer"
                style={{ borderColor: 'var(--border-input)' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleDeleteMessage(confirmDeleteId)}
                className="px-5 py-2 min-h-[44px] rounded-full text-xs font-bold cursor-pointer"
                style={{
                  backgroundColor: 'var(--error-color)',
                  color: '#fff',
                }}
              >
                Yes, Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
