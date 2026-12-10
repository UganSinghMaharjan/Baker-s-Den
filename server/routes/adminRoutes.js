import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import {
  ADMIN_COOKIE_NAME,
  TOKEN_TTL_SECONDS,
  getConfiguredAdminCredentials,
  loginRateLimiter,
  recordFailedLoginAttempt,
  clearFailedLoginAttempts,
  requireAdmin,
} from '../middleware/auth.js';
import { store, withStoreLock } from '../data/store.js';
import { TRACKING_CONFIG } from '../config/trackingConfig.js';
import { generateOrderInvoicePdf } from '../services/invoiceService.js';

const router = express.Router();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uploadsDir = path.resolve(__dirname, '../uploads');
fs.mkdirSync(uploadsDir, { recursive: true });

// Multer setup restricted to images only (max 5MB)
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    const safeExt = ['.jpg', '.jpeg', '.png', '.webp'].includes(ext) ? ext : '.jpg';
    cb(null, `product-${Date.now()}-${Math.random().toString(36).slice(2, 7)}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.mimetype)) {
      return cb(new Error('Only JPG, PNG, and WEBP image files are allowed.'));
    }
    cb(null, true);
  },
});

function sanitizeText(str, maxLen = 500) {
  return String(str || '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLen);
}

// POST /api/admin/login
router.post('/login', loginRateLimiter, async (req, res) => {
  try {
    const rawEmail = String(req.body?.email || '').trim().toLowerCase();
    const rawPassword = String(req.body?.password || '');

    if (!rawEmail || !rawPassword) {
      recordFailedLoginAttempt(req, rawEmail);
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const adminCreds = getConfiguredAdminCredentials();
    if (!adminCreds) {
      console.error(
        '[SECURITY] Admin login attempted but ADMIN_EMAIL / ADMIN_PASSWORD_HASH are not configured.'
      );
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const emailMatch = rawEmail === adminCreds.email;
    const passwordMatch = emailMatch
      ? await bcrypt.compare(rawPassword, adminCreds.passwordHash)
      : false;

    if (!emailMatch || !passwordMatch) {
      recordFailedLoginAttempt(req, rawEmail);
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    clearFailedLoginAttempts(req);

    const token = jwt.sign(
      { email: adminCreds.email, role: 'admin' },
      process.env.JWT_SECRET || 'bakersden_fallback_secret',
      { expiresIn: TOKEN_TTL_SECONDS }
    );

    const isProd = process.env.NODE_ENV === 'production';
    res.cookie(ADMIN_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'strict',
      secure: isProd,
      maxAge: TOKEN_TTL_SECONDS * 1000,
      path: '/',
    });

    return res.json({
      admin: {
        email: adminCreds.email,
        role: 'admin',
      },
    });
  } catch {
    return res.status(500).json({ message: 'Authentication error' });
  }
});

// POST /api/admin/logout
router.post('/logout', (_req, res) => {
  res.clearCookie(ADMIN_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'strict',
    path: '/',
  });
  return res.json({ message: 'Signed out' });
});

// GET /api/admin/me
router.get('/me', requireAdmin, (req, res) => {
  return res.json({ admin: req.admin });
});

// All routes below require valid admin cookie session
router.use(requireAdmin);

// GET /api/admin/dashboard
router.get('/dashboard', (_req, res) => {
  const orders = store.getOrders();
  const customOrders = store.getCustomOrders();
  const products = store.getProducts();
  const messages = store.getMessages();

  const todayPrefix = new Date().toISOString().slice(0, 10);
  const todaysOrders = orders.filter((o) =>
    String(o.createdAt || '').startsWith(todayPrefix)
  );
  const pendingOrders = orders.filter((o) =>
    ['Placed', 'Confirmed', 'Baking', 'Out for Delivery'].includes(o.orderStatus)
  );
  const totalRevenue = orders
    .filter((o) => o.orderStatus !== 'Cancelled')
    .reduce((sum, o) => sum + (Number(o.totals?.grandTotal) || 0), 0);

  const lowStockProducts = products.filter(
    (p) => !p.inStock || (typeof p.stockCount === 'number' && p.stockCount <= 4)
  );

  return res.json({
    metrics: {
      todaysOrdersCount: todaysOrders.length,
      pendingOrdersCount: pendingOrders.length,
      totalRevenue,
      lowStockCount: lowStockProducts.length,
      unreadMessagesCount: messages.filter((m) => !m.isRead).length,
      pendingCustomOrdersCount: customOrders.filter(
        (c) => c.status === 'Pending Quote'
      ).length,
    },
    dailyCouponSummary: store.getDailyCouponAdminSummary(),
    lowStockProducts,
    recentOrders: orders.slice(0, 6),
  });
});

// GET /api/admin/daily-coupon
router.get('/daily-coupon', (_req, res) => {
  return res.json(store.getDailyCouponAdminSummary());
});

// POST /api/admin/daily-coupon/regenerate (Allowed only while 0 active redemptions exist)
router.post('/daily-coupon/regenerate', async (_req, res) => {
  const result = await withStoreLock(() => store.regenerateTodayDailyCoupon());
  if (!result.ok) {
    return res.status(400).json({ message: result.reason });
  }
  return res.json(store.getDailyCouponAdminSummary());
});

// GET /api/admin/orders
router.get('/orders', (_req, res) => {
  return res.json({ orders: store.getOrders() });
});

// GET /api/admin/orders/:orderId/invoice (Protected staff PDF invoice download)
router.get('/orders/:orderId/invoice', async (req, res) => {
  try {
    const order = store.getOrderById(req.params.orderId);
    if (!order) {
      return res.status(404).json({ message: 'Order not found.' });
    }
    const originHeader = req.get('origin') || process.env.CLIENT_ORIGIN || 'http://localhost:5173';
    const pdfBuffer = await generateOrderInvoicePdf(order, { clientOrigin: originHeader });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="Invoice-${order.trackingId || order.orderId}.pdf"`
    );
    res.setHeader('Cache-Control', 'no-store');
    return res.send(pdfBuffer);
  } catch {
    return res.status(500).json({ message: 'Could not generate invoice PDF.' });
  }
});

// PATCH /api/admin/orders/:orderId/status
router.patch('/orders/:orderId/status', async (req, res) => {
  const { orderStatus, paymentStatus, estimatedReadyAt } = req.body || {};
  if (orderStatus && !TRACKING_CONFIG.orderStatuses.includes(orderStatus)) {
    return res.status(400).json({ message: 'Invalid order status value.' });
  }
  if (paymentStatus && !TRACKING_CONFIG.paymentStatuses.includes(paymentStatus)) {
    return res.status(400).json({ message: 'Invalid payment status value.' });
  }
  if (estimatedReadyAt !== undefined && estimatedReadyAt !== null && estimatedReadyAt !== '') {
    const parsed = new Date(estimatedReadyAt);
    if (Number.isNaN(parsed.getTime())) {
      return res.status(400).json({ message: 'Invalid estimatedReadyAt date/time.' });
    }
  }
  const updated = await withStoreLock(() =>
    store.changeOrderStatus(req.params.orderId, {
      orderStatus,
      paymentStatus,
      estimatedReadyAt,
      changedBy: req.admin?.email || 'staff',
    })
  );
  if (!updated) {
    return res.status(404).json({ message: 'Order not found.' });
  }
  return res.json({ order: updated });
});

// GET /api/admin/custom-orders
router.get('/custom-orders', (_req, res) => {
  return res.json({ customOrders: store.getCustomOrders() });
});

// PATCH /api/admin/custom-orders/:orderId
router.patch('/custom-orders/:orderId', (req, res) => {
  const { status, quotedPrice, adminNote } = req.body || {};
  const updates = {};
  if (status) updates.status = sanitizeText(status, 40);
  if (quotedPrice !== undefined) updates.totalPrice = Math.max(0, Number(quotedPrice));
  if (adminNote !== undefined) updates.adminNote = sanitizeText(adminNote, 300);

  const updated = store.updateCustomOrder(req.params.orderId, updates);
  if (!updated) {
    return res.status(404).json({ message: 'Custom cake order not found.' });
  }
  return res.json({ customOrder: updated });
});

// DELETE /api/admin/custom-orders/:orderId
router.delete('/custom-orders/:orderId', (req, res) => {
  const ok = store.deleteCustomOrder(req.params.orderId);
  if (!ok) return res.status(404).json({ message: 'Custom cake order not found.' });
  return res.json({ deleted: true });
});

// POST /api/admin/upload (Image upload)
router.post('/upload', (req, res) => {
  upload.single('image')(req, res, (err) => {
    if (err) {
      return res.status(400).json({ message: err.message || 'Image upload failed.' });
    }
    if (!req.file) {
      return res.status(400).json({ message: 'No image file provided.' });
    }
    const hostUrl = `${req.protocol}://${req.get('host')}`;
    return res.json({
      imageUrl: `${hostUrl}/uploads/${req.file.filename}`,
    });
  });
});

// POST /api/admin/products
router.post('/products', (req, res) => {
  const { name, category, occasion, price, description, weight, image, tags, badge, inStock } =
    req.body || {};
  const cleanName = sanitizeText(name, 120);
  const numPrice = Number(price);

  if (!cleanName || cleanName.length < 2) {
    return res.status(400).json({ message: 'Product name is required (min 2 chars).' });
  }
  if (Number.isNaN(numPrice) || numPrice <= 0) {
    return res.status(400).json({ message: 'Valid product price greater than 0 is required.' });
  }

  const created = store.addProduct({
    name: cleanName,
    category: sanitizeText(category || 'Cakes', 40),
    occasion: sanitizeText(occasion || 'Birthday', 40),
    price: numPrice,
    description: sanitizeText(description, 400),
    weight: sanitizeText(weight || '500g', 60),
    image: sanitizeText(image || '/products/belgian-truffle-cake.jpg', 300),
    tags: Array.isArray(tags) ? tags.map((t) => sanitizeText(t, 30)) : ['Eggless'],
    badge: badge ? sanitizeText(badge, 30) : null,
    inStock: inStock !== false,
  });

  return res.status(201).json({ product: created });
});

// PUT /api/admin/products/:id
router.put('/products/:id', (req, res) => {
  const { name, category, occasion, price, description, weight, image, tags, badge, inStock } =
    req.body || {};
  const updates = {};
  if (name !== undefined) updates.name = sanitizeText(name, 120);
  if (category !== undefined) updates.category = sanitizeText(category, 40);
  if (occasion !== undefined) updates.occasion = sanitizeText(occasion, 40);
  if (price !== undefined) {
    const numPrice = Number(price);
    if (Number.isNaN(numPrice) || numPrice <= 0) {
      return res.status(400).json({ message: 'Price must be greater than 0.' });
    }
    updates.price = numPrice;
  }
  if (description !== undefined) {
    updates.description = sanitizeText(description, 400);
    updates.longDescription = updates.description;
  }
  if (weight !== undefined) updates.weight = sanitizeText(weight, 60);
  if (image !== undefined) updates.image = sanitizeText(image, 300);
  if (Array.isArray(tags)) updates.tags = tags.map((t) => sanitizeText(t, 30));
  if (badge !== undefined) updates.badge = badge ? sanitizeText(badge, 30) : null;
  if (typeof inStock === 'boolean') updates.inStock = inStock;

  const updated = store.updateProduct(req.params.id, updates);
  if (!updated) {
    return res.status(404).json({ message: 'Product not found.' });
  }
  return res.json({ product: updated });
});

// PATCH /api/admin/products/:id/stock
router.patch('/products/:id/stock', (req, res) => {
  const { inStock } = req.body || {};
  const updated = store.updateProduct(req.params.id, {
    inStock: Boolean(inStock),
    stockCount: inStock ? 10 : 0,
  });
  if (!updated) return res.status(404).json({ message: 'Product not found.' });
  return res.json({ product: updated });
});

// PATCH /api/admin/products/:id/price
router.patch('/products/:id/price', (req, res) => {
  const numPrice = Number(req.body?.price);
  if (Number.isNaN(numPrice) || numPrice <= 0) {
    return res.status(400).json({ message: 'Please provide a valid positive price.' });
  }
  const updated = store.updateProduct(req.params.id, { price: numPrice });
  if (!updated) return res.status(404).json({ message: 'Product not found.' });
  return res.json({ product: updated });
});

// DELETE /api/admin/products/:id
router.delete('/products/:id', (req, res) => {
  const ok = store.deleteProduct(req.params.id);
  if (!ok) return res.status(404).json({ message: 'Product not found.' });
  return res.json({ deleted: true });
});

// GET /api/admin/messages
router.get('/messages', (_req, res) => {
  return res.json({ messages: store.getMessages() });
});

// PATCH /api/admin/messages/:id/read
router.patch('/messages/:id/read', (req, res) => {
  const updated = store.updateMessageRead(req.params.id, req.body?.isRead);
  if (!updated) return res.status(404).json({ message: 'Message not found.' });
  return res.json({ message: updated });
});

// DELETE /api/admin/messages/:id
router.delete('/messages/:id', (req, res) => {
  const ok = store.deleteMessage(req.params.id);
  if (!ok) return res.status(404).json({ message: 'Message not found.' });
  return res.json({ deleted: true });
});

// GET /api/admin/shop-fresh
router.get('/shop-fresh', (_req, res) => {
  return res.json({ config: store.getShopFreshConfig() });
});

// PUT /api/admin/shop-fresh
router.put('/shop-fresh', (req, res) => {
  const body = req.body || {};
  const allowedSorts = ['popular', 'newest', 'price-asc', 'price-desc'];
  const updates = {
    navBadgeText: sanitizeText(body.navBadgeText || 'Fresh', 24) || 'Fresh',
    showNavBadge: Boolean(body.showNavBadge),
    heroBadgeText: sanitizeText(body.heroBadgeText, 80),
    heroTitleLead: sanitizeText(body.heroTitleLead, 80),
    heroTitleAccent: sanitizeText(body.heroTitleAccent, 60),
    heroSubtitle: sanitizeText(body.heroSubtitle, 400),
    heroCtaText: sanitizeText(body.heroCtaText, 60),
    announcementText: sanitizeText(body.announcementText, 240),
    showAnnouncement: Boolean(body.showAnnouncement),
    defaultSort: allowedSorts.includes(body.defaultSort)
      ? body.defaultSort
      : 'popular',
    bottomBannerEyebrow: sanitizeText(body.bottomBannerEyebrow, 60),
    bottomBannerTitle: sanitizeText(body.bottomBannerTitle, 140),
    bottomBannerSubtitle: sanitizeText(body.bottomBannerSubtitle, 400),
    bottomBannerCtaText: sanitizeText(body.bottomBannerCtaText, 60),
  };

  if (!updates.heroTitleLead && !updates.heroTitleAccent) {
    return res
      .status(400)
      .json({ message: 'Hero title cannot be completely empty.' });
  }

  const config = store.updateShopFreshConfig(updates);
  return res.json({ config });
});

// POST /api/admin/shop-fresh/reset
router.post('/shop-fresh/reset', (_req, res) => {
  const config = store.resetShopFreshConfig();
  return res.json({ config });
});

export default router;
