import { useState } from 'react'
import api from '../../services/api'
import { useShop } from '../../context/ShopContext'
import { CATEGORIES, OCCASIONS, DIETARY_TAGS } from '../../data/products'

const EMPTY_FORM = {
  name: '',
  category: 'Cakes',
  occasion: 'Birthday',
  price: 650,
  weight: '500g',
  description: '',
  image: '/products/belgian-truffle-cake.jpg',
  tags: ['Eggless'],
  badge: 'New',
  inStock: true,
}

export default function AdminProducts() {
  const { products, refreshProducts, showToast } = useShop()

  const [editingPrices, setEditingPrices] = useState({})
  const [modalOpen, setModalOpen] = useState(false)
  const [editingProductId, setEditingProductId] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [formErrors, setFormErrors] = useState({})
  const [isSaving, setIsSaving] = useState(false)
  const [isUploadingImage, setIsUploadingImage] = useState(false)
  const [confirmDeleteProduct, setConfirmDeleteProduct] = useState(null)

  const openAddModal = () => {
    setEditingProductId(null)
    setForm(EMPTY_FORM)
    setFormErrors({})
    setModalOpen(true)
  }

  const openEditModal = (product) => {
    setEditingProductId(product.id)
    setForm({
      name: product.name || '',
      category: product.category || 'Cakes',
      occasion: product.occasion || 'Birthday',
      price: product.price || 500,
      weight: product.weight || '500g',
      description: product.description || '',
      image: product.image || '/products/belgian-truffle-cake.jpg',
      tags: Array.isArray(product.tags) ? product.tags : ['Eggless'],
      badge: product.badge || '',
      inStock: product.inStock !== false,
    })
    setFormErrors({})
    setModalOpen(true)
  }

  const handleToggleStock = async (product) => {
    try {
      await api.patch(`/admin/products/${encodeURIComponent(product.id)}/stock`, {
        inStock: !product.inStock,
      })
      await refreshProducts()
      showToast(
        `"${product.name}" marked as ${!product.inStock ? 'In Stock' : 'Sold Out'}`
      )
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to update stock status.')
    }
  }

  const handleSaveInlinePrice = async (product) => {
    const rawVal = editingPrices[product.id]
    if (rawVal === undefined) return
    const numPrice = Number(rawVal)
    if (Number.isNaN(numPrice) || numPrice <= 0) {
      showToast('Please enter a valid positive price.')
      return
    }
    try {
      await api.patch(`/admin/products/${encodeURIComponent(product.id)}/price`, {
        price: numPrice,
      })
      await refreshProducts()
      setEditingPrices((prev) => {
        const copy = { ...prev }
        delete copy[product.id]
        return copy
      })
      showToast(`Updated "${product.name}" price to ₹${numPrice.toLocaleString('en-IN')}`)
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to update price.')
    }
  }

  const handleImageFileUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setFormErrors((prev) => ({
        ...prev,
        image: 'Only JPG, PNG, or WEBP images are allowed.',
      }))
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setFormErrors((prev) => ({
        ...prev,
        image: 'Image file size must be under 5MB.',
      }))
      return
    }

    setIsUploadingImage(true)
    const formData = new FormData()
    formData.append('image', file)
    try {
      const res = await api.post('/admin/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      if (res.data?.imageUrl) {
        setForm((prev) => ({ ...prev, image: res.data.imageUrl }))
        setFormErrors((prev) => ({ ...prev, image: undefined }))
        showToast('Product image uploaded!')
      }
    } catch (err) {
      setFormErrors((prev) => ({
        ...prev,
        image: err.response?.data?.message || 'Image upload failed.',
      }))
    } finally {
      setIsUploadingImage(false)
    }
  }

  const validateForm = () => {
    const errs = {}
    if (!form.name.trim() || form.name.trim().length < 2) {
      errs.name = 'Product name is required (min 2 characters).'
    }
    if (!form.price || Number(form.price) <= 0) {
      errs.price = 'Price must be greater than ₹0.'
    }
    if (!form.description.trim() || form.description.trim().length < 8) {
      errs.description = 'Short description is required (min 8 characters).'
    }
    setFormErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSaveProduct = async (e) => {
    e.preventDefault()
    if (!validateForm()) return

    setIsSaving(true)
    try {
      const payload = {
        ...form,
        price: Number(form.price),
        badge: form.badge || null,
      }
      if (editingProductId) {
        await api.put(
          `/admin/products/${encodeURIComponent(editingProductId)}`,
          payload
        )
        showToast(`Updated "${form.name}" in Shop catalog`)
      } else {
        await api.post('/admin/products', payload)
        showToast(`Added "${form.name}" to Shop catalog`)
      }
      await refreshProducts()
      setModalOpen(false)
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not save product.')
    } finally {
      setIsSaving(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!confirmDeleteProduct) return
    try {
      await api.delete(
        `/admin/products/${encodeURIComponent(confirmDeleteProduct.id)}`
      )
      await refreshProducts()
      showToast(`Deleted "${confirmDeleteProduct.name}"`)
      setConfirmDeleteProduct(null)
    } catch {
      showToast('Failed to delete product.')
    }
  }

  const toggleFormTag = (tag) => {
    setForm((prev) => ({
      ...prev,
      tags: prev.tags.includes(tag)
        ? prev.tags.filter((t) => t !== tag)
        : [...prev.tags, tag],
    }))
  }

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-serif-editorial text-2xl sm:text-3xl font-bold">
            Bakery Catalog ({products.length} items)
          </h2>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            Changes to prices, stock availability, and new items update the public Shop page
            immediately.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="btn-primary-atelier px-5 py-2.5 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <span>+ Add New Product</span>
        </button>
      </div>

      {/* Products Table */}
      <section className="atelier-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr
                className="border-b text-left"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-light)',
                  color: 'var(--text-muted)',
                }}
              >
                <th className="py-3 px-4 font-semibold">Product</th>
                <th className="py-3 px-4 font-semibold">Category</th>
                <th className="py-3 px-4 font-semibold">Dietary Tags</th>
                <th className="py-3 px-4 font-semibold">Price Editor (₹)</th>
                <th className="py-3 px-4 font-semibold">Availability</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => {
                const draftPrice =
                  editingPrices[product.id] !== undefined
                    ? editingPrices[product.id]
                    : product.price
                const priceChanged =
                  editingPrices[product.id] !== undefined &&
                  Number(editingPrices[product.id]) !== product.price

                return (
                  <tr
                    key={product.id}
                    className="border-b last:border-b-0 hover:bg-[#fdf6f2]"
                    style={{ borderColor: 'var(--border-light)' }}
                  >
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={product.image}
                          alt={product.name}
                          className="w-12 h-12 rounded-xl object-cover border shrink-0"
                          style={{ borderColor: 'var(--border-card)' }}
                        />
                        <div>
                          <p className="font-bold text-sm">{product.name}</p>
                          <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                            {product.weight}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 font-semibold">{product.category}</td>

                    <td className="py-3.5 px-4">
                      <div className="flex flex-wrap gap-1">
                        {product.tags?.map((tag) => (
                          <span
                            key={tag}
                            className="px-2 py-0.5 rounded-full text-[10px] font-semibold"
                            style={{
                              backgroundColor: 'var(--bg-pill)',
                              color: 'var(--accent-terracotta)',
                            }}
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-1.5">
                        <label htmlFor={`price-${product.id}`} className="sr-only">
                          Price for {product.name}
                        </label>
                        <input
                          id={`price-${product.id}`}
                          type="number"
                          min={1}
                          value={draftPrice}
                          onChange={(e) =>
                            setEditingPrices((prev) => ({
                              ...prev,
                              [product.id]: e.target.value,
                            }))
                          }
                          className="w-24 px-2.5 py-1.5 rounded-xl border text-xs font-bold bg-white min-h-[44px] sm:min-h-[34px]"
                          style={{ borderColor: 'var(--border-input)' }}
                        />
                        {priceChanged && (
                          <button
                            type="button"
                            onClick={() => handleSaveInlinePrice(product)}
                            className="px-3 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer min-h-[44px] sm:min-h-[34px]"
                            style={{
                              backgroundColor: 'var(--accent-brown)',
                              color: 'var(--text-on-dark)',
                            }}
                          >
                            Save
                          </button>
                        )}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <button
                        type="button"
                        onClick={() => handleToggleStock(product)}
                        aria-pressed={product.inStock}
                        className="px-3 py-1 rounded-full text-[11px] font-bold border cursor-pointer transition-colors whitespace-nowrap min-h-[44px] sm:min-h-[34px]"
                        style={{
                          backgroundColor: product.inStock
                            ? 'var(--success-bg)'
                            : 'var(--error-bg)',
                          borderColor: product.inStock ? '#b7dec0' : '#f5b5b5',
                          color: product.inStock
                            ? 'var(--success-color)'
                            : 'var(--error-color)',
                        }}
                      >
                        {product.inStock ? '✓ In Stock' : '✕ Sold Out'}
                      </button>
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(product)}
                          className="px-3.5 py-1.5 rounded-full text-xs font-bold border hover:bg-[#fceee6] cursor-pointer whitespace-nowrap min-h-[44px] sm:min-h-[34px]"
                          style={{
                            backgroundColor: 'var(--bg-card)',
                            borderColor: 'var(--border-selected)',
                            color: 'var(--accent-brown)',
                          }}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteProduct(product)}
                          className="px-3.5 py-1.5 rounded-full text-xs font-semibold border hover:bg-[#fef2f2] cursor-pointer whitespace-nowrap min-h-[44px] sm:min-h-[34px]"
                          style={{
                            borderColor: '#f5b5b5',
                            color: 'var(--error-color)',
                          }}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Add / Edit Product Modal with Image Upload & Live Preview */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="product-modal-title"
        >
          <div
            className="fixed inset-0 bg-black/45 backdrop-blur-xs"
            onClick={() => setModalOpen(false)}
          />
          <div
            className="relative z-10 w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl border p-6 shadow-2xl"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-card)',
            }}
          >
            <div
              className="flex items-center justify-between pb-4 mb-5 border-b"
              style={{ borderColor: 'var(--border-light)' }}
            >
              <h2
                id="product-modal-title"
                className="font-serif-editorial text-2xl font-bold"
              >
                {editingProductId ? 'Edit Bakery Product' : 'Add New Bakery Product'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-11 h-11 sm:w-8 sm:h-8 rounded-full border inline-flex items-center justify-center cursor-pointer shrink-0"
                style={{ borderColor: 'var(--border-input)' }}
                aria-label="Close modal"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveProduct} noValidate className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="prod-name" className="block font-semibold mb-1">
                    Product Name *
                  </label>
                  <input
                    id="prod-name"
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder="e.g. Sicilian Pistachio Cannoli"
                    className={`atelier-input ${formErrors.name ? 'has-error' : ''}`}
                  />
                  {formErrors.name && (
                    <p
                      role="alert"
                      className="text-xs mt-1"
                      style={{ color: 'var(--error-color)' }}
                    >
                      {formErrors.name}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="prod-price" className="block font-semibold mb-1">
                      Price (₹) *
                    </label>
                    <input
                      id="prod-price"
                      type="number"
                      min={1}
                      required
                      value={form.price}
                      onChange={(e) => setForm((p) => ({ ...p, price: e.target.value }))}
                      className={`atelier-input ${formErrors.price ? 'has-error' : ''}`}
                    />
                    {formErrors.price && (
                      <p
                        role="alert"
                        className="text-xs mt-1"
                        style={{ color: 'var(--error-color)' }}
                      >
                        {formErrors.price}
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="prod-weight" className="block font-semibold mb-1">
                      Weight / Serving
                    </label>
                    <input
                      id="prod-weight"
                      type="text"
                      value={form.weight}
                      onChange={(e) => setForm((p) => ({ ...p, weight: e.target.value }))}
                      placeholder="650g (Serves 6–8)"
                      className="atelier-input"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="prod-category" className="block font-semibold mb-1">
                    Category
                  </label>
                  <select
                    id="prod-category"
                    value={form.category}
                    onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                    className="atelier-input cursor-pointer"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="prod-occasion" className="block font-semibold mb-1">
                    Occasion
                  </label>
                  <select
                    id="prod-occasion"
                    value={form.occasion}
                    onChange={(e) => setForm((p) => ({ ...p, occasion: e.target.value }))}
                    className="atelier-input cursor-pointer"
                  >
                    {OCCASIONS.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="prod-badge" className="block font-semibold mb-1">
                    Highlight Badge
                  </label>
                  <select
                    id="prod-badge"
                    value={form.badge || ''}
                    onChange={(e) => setForm((p) => ({ ...p, badge: e.target.value }))}
                    className="atelier-input cursor-pointer"
                  >
                    <option value="">None</option>
                    <option value="Best Seller">Best Seller</option>
                    <option value="New">New</option>
                    <option value="Sold Out">Sold Out</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="prod-desc" className="block font-semibold mb-1">
                  Short Description *
                </label>
                <textarea
                  id="prod-desc"
                  rows={2}
                  required
                  value={form.description}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, description: e.target.value }))
                  }
                  placeholder="Describe flavors, flour provenance, and tasting notes..."
                  className={`atelier-textarea ${
                    formErrors.description ? 'has-error' : ''
                  }`}
                />
                {formErrors.description && (
                  <p
                    role="alert"
                    className="text-xs mt-1"
                    style={{ color: 'var(--error-color)' }}
                  >
                    {formErrors.description}
                  </p>
                )}
              </div>

              {/* Image Upload & Live Preview */}
              <div
                className="p-4 rounded-2xl border grid grid-cols-1 sm:grid-cols-12 gap-4 items-center"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-card)',
                }}
              >
                <div className="sm:col-span-4">
                  <div className="aspect-[4/3] rounded-xl overflow-hidden border bg-[#f3e3d8]">
                    <img
                      src={form.image}
                      alt="Product preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>

                <div className="sm:col-span-8 space-y-2">
                  <label htmlFor="prod-image-url" className="block font-semibold">
                    Product Image (Upload file or enter path/URL)
                  </label>
                  <input
                    id="prod-image-url"
                    type="text"
                    value={form.image}
                    onChange={(e) => setForm((p) => ({ ...p, image: e.target.value }))}
                    className="atelier-input"
                  />
                  <div className="flex items-center gap-3">
                    <label
                      htmlFor="prod-image-file"
                      className="btn-pill-toggle px-3.5 py-1.5 text-xs font-bold border inline-flex items-center cursor-pointer"
                      style={{
                        backgroundColor: 'var(--bg-card)',
                        borderColor: 'var(--border-selected)',
                      }}
                    >
                      {isUploadingImage ? 'Uploading...' : '↑ Upload Image (JPG/PNG/WEBP)'}
                    </label>
                    <input
                      id="prod-image-file"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleImageFileUpload}
                      className="sr-only"
                    />
                  </div>
                  {formErrors.image && (
                    <p
                      role="alert"
                      className="text-xs"
                      style={{ color: 'var(--error-color)' }}
                    >
                      {formErrors.image}
                    </p>
                  )}
                </div>
              </div>

              {/* Dietary Tags & Stock Checkbox */}
              <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-semibold mr-1">Dietary Tags:</span>
                  {DIETARY_TAGS.map((tag) => {
                    const active = form.tags.includes(tag)
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleFormTag(tag)}
                        className="px-3 py-1 rounded-full text-[11px] font-bold border cursor-pointer min-h-[44px] sm:min-h-[32px]"
                        style={{
                          backgroundColor: active
                            ? 'var(--accent-brown)'
                            : 'var(--bg-card)',
                          borderColor: active
                            ? 'var(--accent-brown)'
                            : 'var(--border-card)',
                          color: active ? 'var(--text-on-dark)' : 'var(--text-secondary)',
                        }}
                      >
                        {tag}
                      </button>
                    )
                  })}
                </div>

                <label className="inline-flex items-center gap-2 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.inStock}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, inStock: e.target.checked }))
                    }
                    className="w-4 h-4 shrink-0 rounded accent-[#4f2e1b]"
                  />
                  <span>In Stock &amp; Available</span>
                </label>
              </div>

              <div
                className="pt-4 border-t flex justify-end gap-3"
                style={{ borderColor: 'var(--border-light)' }}
              >
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="btn-pill-toggle min-h-[44px] px-5 py-2.5 text-xs font-semibold border cursor-pointer"
                  style={{ borderColor: 'var(--border-input)' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="btn-primary-atelier px-6 py-2.5 text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {isSaving
                    ? 'Saving...'
                    : editingProductId
                      ? 'Save Changes'
                      : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation Dialog before Deleting Product */}
      {confirmDeleteProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Product Deletion"
        >
          <div
            className="fixed inset-0 bg-black/45 backdrop-blur-xs"
            onClick={() => setConfirmDeleteProduct(null)}
          />
          <div
            className="relative z-10 w-full max-w-sm rounded-3xl border p-6 text-center shadow-2xl space-y-4"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-card)',
            }}
          >
            <h3 className="font-serif-editorial text-2xl font-bold">
              Delete Product?
            </h3>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Are you sure you want to remove{' '}
              <strong>{confirmDeleteProduct.name}</strong> from the Shop catalog?
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setConfirmDeleteProduct(null)}
                className="btn-pill-toggle min-h-[44px] px-5 py-2 text-xs font-semibold border cursor-pointer"
                style={{ borderColor: 'var(--border-input)' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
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
