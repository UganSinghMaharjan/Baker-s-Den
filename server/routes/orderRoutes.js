import express from 'express';
import crypto from 'crypto';
import {
  store,
  withStoreLock,
  isValidPublicTrackingCode,
  timingSafePhoneLast4Match,
} from '../data/store.js';
import { TRACKING_CONFIG } from '../config/trackingConfig.js';
import { couponRateLimiter, trackAndInvoiceRateLimiter } from '../middleware/auth.js';
import { generateOrderInvoicePdf } from '../services/invoiceService.js';
import {
  FREE_DELIVERY_THRESHOLD,
  STANDARD_DELIVERY_FEE,
  TAX_RATE,
  calculateShopOrderPricing,
  calculateCustomCakePricing,
  validateServerCoupon,
} from '../services/pricingService.js';

const router = express.Router();

export { FREE_DELIVERY_THRESHOLD, STANDARD_DELIVERY_FEE, TAX_RATE };

function saveOrderRecord(orderData) {
  return store.saveOrder(orderData);
}

function findOrderForPayment(idOrCode) {
  return store.getOrderByTrackingCode(idOrCode) || store.getOrderById(idOrCode);
}

function maskPhoneNumber(rawPhone) {
  const cleaned = String(rawPhone || '').trim();
  const digits = cleaned.replace(/[^0-9]/g, '');
  if (digits.length < 4) return '******';
  return `${digits.slice(0, 2)}${'*'.repeat(Math.max(4, digits.length - 4))}${digits.slice(-2)}`;
}

function maskCustomerDisplayName(rawName) {
  const parts = String(rawName || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'Guest';
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}

function maskDeliveryLocation(delivery = {}) {
  if (delivery.method === 'pickup') {
    return 'Store Pickup — Baluwatar, Kathmandu';
  }
  const area = String(delivery.area || '').trim();
  const city = String(delivery.city || 'Kathmandu').trim();
  return [area, city].filter(Boolean).join(', ') || 'Kathmandu Valley';
}

function toCheckoutReceiptOrder(order) {
  return {
    trackingCode: order.trackingId,
    createdAt: order.createdAt,
    estimatedReadyAt: order.estimatedReadyAt || null,
    items: order.items,
    customer: order.customer,
    delivery: order.delivery,
    gift: order.gift,
    payment: {
      method: order.payment?.method || 'cod',
      provider: order.payment?.provider || 'cod',
      status: order.payment?.status || 'Pending Payment',
      gatewayOrderId: order.payment?.gatewayOrderId || '',
      transactionId: order.payment?.transactionId || '',
    },
    couponCode: order.couponCode || '',
    discountAmount: Number(order.discountAmount || 0),
    coupon: order.coupon || { code: '', discountAmount: 0 },
    totals: order.totals,
    orderStatus: order.orderStatus || 'Placed',
    statusHistory: (order.statusHistory || [])
      .filter((e) => !e.field || e.field === 'orderStatus')
      .map((entry) => ({
        status: entry.to || entry.status || '',
        changedBy: entry.changedBy || 'system',
        changedAt: entry.changedAt || entry.timestamp || null,
      })),
  };
}

function getDeliveredTimestamp(order) {
  const history = Array.isArray(order.statusHistory) ? order.statusHistory : [];
  for (let i = history.length - 1; i >= 0; i -= 1) {
    const entry = history[i];
    if ((!entry.field || entry.field === 'orderStatus') && (entry.status || entry.to) === 'Delivered') {
      return entry.changedAt || entry.timestamp || order.updatedAt || order.createdAt;
    }
  }
  return order.updatedAt || order.createdAt;
}

function toPublicTrackOrder(order) {
  const retentionDays = Number(TRACKING_CONFIG.retentionDaysAfterDelivery) || 30;
  if (order.orderStatus === 'Delivered') {
    const deliveredIso = getDeliveredTimestamp(order);
    const deliveredMs = new Date(deliveredIso).getTime();
    if (!Number.isNaN(deliveredMs) && Date.now() - deliveredMs > retentionDays * 86400000) {
      return {
        trackingCode: order.trackingId,
        orderStatus: 'Delivered',
        deliveredAt: deliveredIso,
        retentionExpired: true,
        retentionDays,
      };
    }
  }

  return {
    trackingCode: order.trackingId,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt || order.createdAt,
    orderStatus: order.orderStatus || 'Placed',
    estimatedReadyAt: order.estimatedReadyAt || null,
    retentionExpired: false,
    customer: {
      name: maskCustomerDisplayName(order.customer?.name),
      maskedPhone: maskPhoneNumber(order.customer?.phone),
    },
    delivery: {
      method: order.delivery?.method || 'delivery',
      areaSummary: maskDeliveryLocation(order.delivery),
      date: order.delivery?.date || '',
      slot: order.delivery?.slot || '',
    },
    items: (order.items || []).map((i) => ({
      id: i.id,
      name: i.name,
      weight: i.weight || '',
      quantity: Number(i.quantity) || 1,
      price: Number(i.price) || 0,
      lineTotal: Number(i.lineTotal || i.price * i.quantity) || 0,
      image: i.image || '',
    })),
    couponCode: order.couponCode || order.coupon?.code || '',
    discountAmount: Number(
      order.discountAmount ?? order.coupon?.discountAmount ?? order.totals?.discount ?? 0
    ),
    totals: {
      subtotal: Number(order.totals?.subtotal || 0),
      deliveryFee: Number(order.totals?.deliveryFee || 0),
      discount: Number(order.totals?.discount || 0),
      tax: Number(order.totals?.tax || 0),
      grandTotal: Number(order.totals?.grandTotal || 0),
    },
    payment: {
      method: order.payment?.method || 'cod',
      status: order.payment?.status || 'Pending Payment',
    },
    statusHistory: (order.statusHistory || [])
      .filter((entry) => !entry.field || entry.field === 'orderStatus')
      .map((entry) => ({
        status: entry.to || entry.status || '',
        changedBy: entry.changedBy || 'staff',
        changedAt: entry.changedAt || entry.timestamp || null,
      })),
  };
}

// GET /api/products (Public storefront catalog)
router.get('/products', (_req, res) => {
  return res.json({ products: store.getProducts() });
});

// GET /api/shop-fresh (Public Shop Fresh page configuration)
router.get('/shop-fresh', (_req, res) => {
  return res.json({ config: store.getShopFreshConfig() });
});

// POST /api/coupons/validate (Rate-limited, server-side coupon verification; never leaks active daily codes)
router.post('/coupons/validate', couponRateLimiter, (req, res) => {
  const { couponCode, items, deliveryMethod, customer, subtotal } = req.body || {};

  if (Array.isArray(items) && items.length > 0) {
    const pricing = calculateShopOrderPricing(items, deliveryMethod || 'delivery', couponCode, {
      customer: customer || {},
    });
    const couponCheck = validateServerCoupon(couponCode, pricing.totals.subtotal, {
      customer: customer || {},
    });
    return res.status(couponCheck.valid ? 200 : 400).json({
      valid: couponCheck.valid,
      code: couponCheck.code,
      discount: couponCheck.discount,
      description: couponCheck.description || '',
      error: couponCheck.error,
      subtotal: pricing.totals.subtotal,
      totals: pricing.totals,
    });
  }

  const numericSubtotal = Math.max(0, Number(subtotal) || 0);
  const couponCheck = validateServerCoupon(couponCode, numericSubtotal, {
    customer: customer || {},
  });
  return res.status(couponCheck.valid ? 200 : 400).json({
    valid: couponCheck.valid,
    code: couponCheck.code,
    discount: couponCheck.discount,
    description: couponCheck.description || '',
    error: couponCheck.error,
    subtotal: numericSubtotal,
  });
});

// POST /api/orders/quote (Authoritative server pricing calculation for cart & checkout summary)
router.post('/orders/quote', (req, res) => {
  const { items, deliveryMethod, couponCode, customer } = req.body || {};
  const pricing = calculateShopOrderPricing(
    Array.isArray(items) ? items : [],
    deliveryMethod || 'delivery',
    couponCode || '',
    { customer: customer || {} }
  );

  return res.json({
    lineItems: pricing.verifiedItems,
    outOfStockItems: pricing.outOfStockItems,
    appliedCoupon: pricing.appliedCoupon
      ? {
          code: pricing.appliedCoupon.code,
          discount: pricing.appliedCoupon.discount,
          description: pricing.appliedCoupon.description,
        }
      : null,
    couponError: pricing.couponError,
    totals: pricing.totals,
  });
});

// POST /api/orders (Public custom cake reservation — serialized & prices recalculated on server)
router.post('/orders', async (req, res) => {
  try {
    return await withStoreLock(() => {
      const body = req.body || {};
      const recalculated = calculateCustomCakePricing(body);
      const customOrder = store.addCustomOrder({
        ...body,
        item: recalculated.item,
        quantity: recalculated.quantity,
        unitPrice: recalculated.unitPrice,
        totalPrice: recalculated.totalPrice,
      });
      return res.status(201).json({ order: customOrder });
    });
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Could not save custom order.' });
  }
});

// POST /api/contact (Public contact form submission — serialized lock)
router.post('/contact', async (req, res) => {
  try {
    return await withStoreLock(() => {
      const { name, phone, email, subject, message, enquiryId } = req.body || {};
      if (!name || !email || !message) {
        return res.status(400).json({ message: 'Name, email, and message are required.' });
      }
      const saved = store.addMessage({ name, phone, email, subject, message, enquiryId });
      return res.status(201).json({ messageRecord: saved });
    });
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Could not submit inquiry.' });
  }
});

// POST /api/orders/checkout (Serialized lock to prevent concurrent coupon last-slot race conditions)
router.post('/orders/checkout', async (req, res) => {
  try {
    const {
      idempotencyKey,
      items,
      customer,
      delivery,
      gift,
      paymentMethod,
      couponCode,
    } = req.body || {};

    return await withStoreLock(async () => {
      if (idempotencyKey) {
        for (const existing of store.getOrders()) {
          if (existing.idempotencyKey === idempotencyKey) {
            return res
              .status(200)
              .json({ trackingCode: existing.trackingId, order: toCheckoutReceiptOrder(existing) });
          }
        }
      }

      if (!Array.isArray(items) || items.length === 0) {
        return res
          .status(400)
          .json({ message: 'Your cart is empty. Please add items before checking out.' });
      }

      const fieldErrors = {};
      if (!customer?.name || String(customer.name).trim().length < 2) {
        fieldErrors.name = 'Please enter your full name (at least 2 characters).';
      }
      const cleanPhone = String(customer?.phone || '').replace(/[\s()-]/g, '');
      if (!/^\+?[0-9]{8,15}$/.test(cleanPhone)) {
        fieldErrors.phone = 'Please enter a valid phone number (8–15 digits).';
      }
      if (
        !customer?.email ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(customer.email).trim())
      ) {
        fieldErrors.email = 'Please enter a valid email address.';
      }

      if (!delivery?.method || !['delivery', 'pickup'].includes(delivery.method)) {
        fieldErrors.deliveryMethod = 'Please choose Home Delivery or Store Pickup.';
      } else if (delivery.method === 'delivery') {
        if (!delivery.addressLine1 || String(delivery.addressLine1).trim().length < 4) {
          fieldErrors.addressLine1 = 'Street address line 1 is required.';
        }
        if (!delivery.city || String(delivery.city).trim().length < 2) {
          fieldErrors.city = 'City is required.';
        }
        if (
          !delivery.postalCode ||
          !/^[0-9]{5,6}$/.test(String(delivery.postalCode).trim())
        ) {
          fieldErrors.postalCode = 'Please enter a valid 5-digit Nepal postal code (e.g. 44600).';
        }
      }

      if (!delivery?.date) {
        fieldErrors.date = 'Please choose a delivery or pickup date.';
      }
      if (!delivery?.slot) {
        fieldErrors.slot = 'Please choose a time slot.';
      }

      if (gift?.isGift && gift?.message && String(gift.message).length > 150) {
        fieldErrors.giftMessage = 'Gift message cannot exceed 150 characters.';
      }

      if (Object.keys(fieldErrors).length > 0) {
        return res.status(400).json({
          code: 'VALIDATION_ERROR',
          message: 'Please check the highlighted fields and try again.',
          errors: fieldErrors,
        });
      }

      const { outOfStockItems, verifiedItems, appliedCoupon, couponError, totals } =
        calculateShopOrderPricing(items, delivery.method, couponCode, { customer });

      if (outOfStockItems.length > 0) {
        return res.status(409).json({
          code: 'OUT_OF_STOCK',
          message: `Some items in your bag just sold out: ${outOfStockItems
            .map((i) => i.name)
            .join(', ')}`,
          outOfStockItems,
        });
      }

      if (couponError) {
        return res.status(400).json({
          code: 'INVALID_COUPON',
          message: couponError,
        });
      }

      const orderId = store.nextOrderId();
      const trackingId = store.nextTrackingCode();
      const isCod = paymentMethod === 'cod';
      const nowIso = new Date().toISOString();
      const hasRazorpayKeys = Boolean(
        process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET
      );

      const newOrder = {
        orderId,
        trackingId,
        idempotencyKey: idempotencyKey || `${orderId}-${Date.now()}`,
        items: verifiedItems,
        customer: {
          name: String(customer.name).trim(),
          phone: String(customer.phone).trim(),
          email: String(customer.email).trim(),
        },
        delivery: {
          method: delivery.method,
          addressLine1: String(delivery.addressLine1 || '').trim(),
          addressLine2: String(delivery.addressLine2 || '').trim(),
          city: String(delivery.city || 'Kathmandu').trim(),
          area: String(delivery.area || '').trim(),
          postalCode: String(delivery.postalCode || '').trim(),
          notes: String(delivery.notes || '').trim(),
          date: String(delivery.date).trim(),
          slot: String(delivery.slot).trim(),
        },
        gift: {
          isGift: Boolean(gift?.isGift),
          recipientName: String(gift?.recipientName || '').trim(),
          message: String(gift?.message || '').trim().slice(0, 150),
          hidePrices: Boolean(gift?.hidePrices),
        },
        payment: {
          method: paymentMethod || 'cod',
          provider: isCod ? 'cod' : hasRazorpayKeys ? 'razorpay' : 'demo',
          status: isCod ? 'Pay at Handover' : 'Pending Payment',
          gatewayOrderId: '',
          transactionId: isCod ? `COD-${trackingId}` : '',
        },
        couponCode: appliedCoupon?.code || '',
        discountAmount: totals.discount,
        coupon: {
          code: appliedCoupon?.code || '',
          discountAmount: totals.discount,
        },
        totals,
        estimatedReadyAt: null,
        orderStatus: isCod ? 'Confirmed' : 'Placed',
        statusHistory: [
          {
            status: 'Placed',
            changedBy: 'customer',
            changedAt: nowIso,
            timestamp: nowIso,
            note: 'Order received at Baker’s Den Atelier.',
          },
          ...(isCod
            ? [
                {
                  status: 'Confirmed',
                  changedBy: 'system',
                  changedAt: nowIso,
                  timestamp: nowIso,
                  note: 'Confirmed for Cash on Delivery / Pay at Pickup.',
                },
              ]
            : []),
        ],
        createdAt: nowIso,
      };

      const commit = store.commitCheckoutOrder({
        newOrder,
        dailyCoupon: appliedCoupon,
        isCod,
      });

      if (!commit.ok) {
        return res.status(commit.status).json({
          code: commit.code,
          message:
            commit.code === 'OUT_OF_STOCK'
              ? `Some items in your bag are out of stock or exceed remaining quantity: ${commit.outOfStockItems
                  .map((i) => `${i.name} (${i.reason})`)
                  .join(', ')}`
              : commit.error,
          outOfStockItems: commit.outOfStockItems,
        });
      }

      return res
        .status(201)
        .json({ trackingCode: trackingId, order: toCheckoutReceiptOrder(commit.order) });
    });
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Failed to create order.' });
  }
});

// POST /api/payments/create
router.post('/payments/create', async (req, res) => {
  try {
    return await withStoreLock(async () => {
      const { orderId, trackingCode, method } = req.body || {};
      const order = findOrderForPayment(trackingCode || orderId);
      if (!order) {
        return res
          .status(404)
          .json({ message: 'Order not found for payment initialization.' });
      }

      // Re-verify live product prices, stock, and coupon validity (including timed-out daily reservations)
      if (order.payment?.status !== 'Paid') {
        const appliedCode = order.couponCode || order.coupon?.code || '';
        const verified = calculateShopOrderPricing(
          order.items,
          order.delivery?.method || 'delivery',
          appliedCode,
          { customer: order.customer, excludeOrderId: order.orderId }
        );
        if (verified.outOfStockItems.length > 0) {
          return res.status(409).json({
            code: 'OUT_OF_STOCK',
            message: `Cannot initiate payment because items sold out: ${verified.outOfStockItems
              .map((i) => i.name)
              .join(', ')}`,
          });
        }
        if (verified.couponError) {
          store.releaseCouponRedemptionForOrder(order.orderId, verified.couponError);
          return res.status(400).json({
            code: 'COUPON_UNAVAILABLE',
            message: verified.couponError,
          });
        }
        if (verified.appliedCoupon?.isDailyCoupon && verified.appliedCoupon.couponId) {
          const reserveCheck = store.reserveDailyCouponSlot({
            couponId: verified.appliedCoupon.couponId,
            orderId: order.orderId,
            customer: order.customer,
            status: 'reserved',
          });
          if (!reserveCheck.ok) {
            return res.status(400).json({
              code: 'COUPON_UNAVAILABLE',
              message: reserveCheck.error,
            });
          }
        }
        order.items = verified.verifiedItems;
        order.totals = verified.totals;
        order.couponCode = verified.appliedCoupon?.code || '';
        order.discountAmount = verified.totals.discount;
        order.coupon = {
          code: verified.appliedCoupon?.code || '',
          discountAmount: verified.totals.discount,
        };
        await saveOrderRecord(order);
      }

      const keyId = process.env.RAZORPAY_KEY_ID;
      const keySecret = process.env.RAZORPAY_KEY_SECRET;
      const amountPaise = Math.round(order.totals.grandTotal * 100);

      if (keyId && keySecret) {
        try {
          const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
          const rpRes = await fetch('https://api.razorpay.com/v1/orders', {
            method: 'POST',
            headers: {
              Authorization: `Basic ${auth}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              amount: amountPaise,
              currency: 'INR',
              receipt: order.orderId,
            }),
          });
          if (rpRes.ok) {
            const rpOrder = await rpRes.json();
            order.payment.provider = 'razorpay';
            order.payment.gatewayOrderId = rpOrder.id;
            await saveOrderRecord(order);
            return res.json({
              provider: 'razorpay',
              keyId,
              gatewayOrderId: rpOrder.id,
              amount: amountPaise,
              currency: 'INR',
              trackingCode: order.trackingId,
              method: method || order.payment.method,
            });
          }
        } catch {
          // Fall through to demo payment if offline
        }
      }

      const demoGatewayOrderId = `order_demo_${order.trackingId}_${Date.now()}`;
      order.payment.provider = 'demo';
      order.payment.gatewayOrderId = demoGatewayOrderId;
      saveOrderRecord(order);

      return res.json({
        provider: 'demo',
        gatewayOrderId: demoGatewayOrderId,
        amount: amountPaise,
        currency: 'INR',
        trackingCode: order.trackingId,
        method: method || order.payment.method,
      });
    });
  } catch (err) {
    return res
      .status(500)
      .json({ message: err.message || 'Could not initialize payment.' });
  }
});

// POST /api/payments/verify (Idempotent, blocks demo bypass when Razorpay configured)
router.post('/payments/verify', async (req, res) => {
  try {
    return await withStoreLock(() => {
      const {
        orderId,
        trackingCode,
        provider,
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature,
        demoOutcome,
      } = req.body || {};

      const order = findOrderForPayment(trackingCode || orderId);
      if (!order) {
        return res
          .status(404)
          .json({ message: 'Order not found for payment verification.' });
      }

      // Idempotency guard: duplicate callback or webhook must NOT re-mark or revert orderStatus
      if (order.payment?.status === 'Paid') {
        return res.json({
          verified: true,
          alreadyPaid: true,
          order: toCheckoutReceiptOrder(order),
        });
      }

      const hasRazorpayKeys = Boolean(
        process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET
      );
      if (hasRazorpayKeys && provider !== 'razorpay') {
        return res.status(403).json({
          verified: false,
          message: 'Live Razorpay verification is required; demo mode is disabled.',
        });
      }

      if (hasRazorpayKeys && provider === 'razorpay') {
        const expectedSig = crypto
          .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
          .update(`${razorpay_order_id}|${razorpay_payment_id}`)
          .digest('hex');

        const bufExpected = Buffer.from(expectedSig, 'utf8');
        const bufActual = Buffer.from(String(razorpay_signature || ''), 'utf8');
        const sigValid =
          bufExpected.length === bufActual.length &&
          crypto.timingSafeEqual(bufExpected, bufActual);

        if (!sigValid) {
          store.changeOrderStatus(order.orderId, {
            paymentStatus: 'Failed',
            changedBy: 'payment-gateway',
            forceTransition: true,
          });
          return res.status(400).json({
            verified: false,
            message: 'Payment signature verification failed. Please retry.',
            order: toCheckoutReceiptOrder(order),
          });
        }

        order.payment.transactionId = razorpay_payment_id;
        const paidRes = store.changeOrderStatus(order.orderId, {
          orderStatus: order.orderStatus === 'Placed' ? 'Confirmed' : undefined,
          paymentStatus: 'Paid',
          changedBy: 'payment-gateway',
          forceTransition: true,
        });
        if (paidRes.outOfStock) {
          return res.status(409).json({
            verified: false,
            code: 'OUT_OF_STOCK',
            message: paidRes.message,
          });
        }
        return res.json({ verified: true, order: toCheckoutReceiptOrder(paidRes.order) });
      }

      if (demoOutcome === 'fail') {
        store.changeOrderStatus(order.orderId, {
          paymentStatus: 'Failed',
          changedBy: 'demo-gateway',
          forceTransition: true,
        });
        return res.status(400).json({
          verified: false,
          message:
            'Simulated demo payment failure. Your bag is intact—you can retry payment.',
          order: toCheckoutReceiptOrder(order),
        });
      }

      const demoTxnId = `pay_demo_${crypto.randomInt(100000, 1000000)}`;
      order.payment.transactionId = demoTxnId;
      const demoRes = store.changeOrderStatus(order.orderId, {
        orderStatus: order.orderStatus === 'Placed' ? 'Confirmed' : undefined,
        paymentStatus: 'Paid',
        changedBy: 'demo-gateway',
        forceTransition: true,
      });
      if (demoRes.outOfStock) {
        return res.status(409).json({
          verified: false,
          code: 'OUT_OF_STOCK',
          message: demoRes.message,
        });
      }
      return res.json({ verified: true, order: toCheckoutReceiptOrder(demoRes.order) });
    });
  } catch (err) {
    return res
      .status(500)
      .json({ message: err.message || 'Payment verification error.' });
  }
});

// POST /api/payments/webhook (Server-to-server Razorpay webhook for browser-closed reliability)
router.post('/payments/webhook', async (req, res) => {
  try {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!webhookSecret) {
      return res.status(503).json({ message: 'Webhook secret not configured.' });
    }
    const sigHeader = String(req.headers['x-razorpay-signature'] || '');
    const rawBody = req.rawBody || Buffer.from(JSON.stringify(req.body || {}), 'utf8');
    const expectedSig = crypto
      .createHmac('sha256', webhookSecret)
      .update(rawBody)
      .digest('hex');

    const bufA = Buffer.from(expectedSig, 'utf8');
    const bufB = Buffer.from(sigHeader, 'utf8');
    if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
      return res.status(400).json({ message: 'Invalid webhook signature.' });
    }

    const event = req.body?.event || '';
    const paymentEntity = req.body?.payload?.payment?.entity;
    const gatewayOrderId = paymentEntity?.order_id;
    const receiptOrderId = paymentEntity?.notes?.orderId;

    return await withStoreLock(() => {
      const order =
        store.getOrders().find(
          (o) =>
            (gatewayOrderId && o.payment?.gatewayOrderId === gatewayOrderId) ||
            (receiptOrderId && o.orderId === receiptOrderId)
        ) || null;

      if (!order) {
        return res.status(200).json({ received: true, matched: false });
      }

      if (event === 'payment.captured' || event === 'order.paid') {
        if (order.payment?.status === 'Paid') {
          return res.status(200).json({ received: true, alreadyPaid: true });
        }
        order.payment.transactionId = paymentEntity?.id || order.payment.transactionId;
        store.changeOrderStatus(order.orderId, {
          orderStatus: order.orderStatus === 'Placed' ? 'Confirmed' : undefined,
          paymentStatus: 'Paid',
          changedBy: 'razorpay-webhook',
          forceTransition: true,
        });
      } else if (event === 'payment.failed' && order.payment?.status !== 'Paid') {
        store.changeOrderStatus(order.orderId, {
          paymentStatus: 'Failed',
          changedBy: 'razorpay-webhook',
          forceTransition: true,
        });
      }

      return res.status(200).json({ received: true, matched: true });
    });
  } catch {
    return res.status(500).json({ message: 'Webhook processing error.' });
  }
});

const GENERIC_TRACK_NOT_FOUND =
  "We couldn't find an order with those details. Please check your invoice.";

async function verifyPublicOrderAccess(code, phoneLast4) {
  const lockState = store.checkTrackingCodeLockout(code);
  if (lockState.locked) {
    return {
      status: 429,
      message: `Too many failed verification attempts for this code. Please wait ${lockState.minutesLeft} minute(s) before trying again.`,
    };
  }

  const order = isValidPublicTrackingCode(code) ? store.getOrderByTrackingCode(code) : null;
  const phoneValid = Boolean(order) && timingSafePhoneLast4Match(order, phoneLast4);

  if (!order || !phoneValid) {
    const failRes = await withStoreLock(() => store.recordTrackingCodeFailure(code));
    if (failRes.locked) {
      return {
        status: 429,
        message: `Too many failed verification attempts for this code. Please wait ${failRes.minutesLeft} minute(s) before trying again.`,
      };
    }
    return { status: 404, message: GENERIC_TRACK_NOT_FOUND };
  }

  await withStoreLock(() => store.clearTrackingCodeFailures(code));
  return { status: 200, order };
}

// POST /api/orders/track (Public guest tracking: random BD-XXXXXX code + phone last 4, timing-safe + dual rate limit)
router.post('/orders/track', trackAndInvoiceRateLimiter, async (req, res) => {
  try {
    const { code, phoneLast4 } = req.body || {};
    const verified = await verifyPublicOrderAccess(code, phoneLast4);
    if (verified.status !== 200) {
      return res.status(verified.status).json({ message: verified.message });
    }
    return res.json({ order: toPublicTrackOrder(verified.order) });
  } catch {
    return res.status(500).json({ message: 'Unable to check order status right now.' });
  }
});

// POST /api/orders/invoice (Public PDF download with identical tracking code + phone last 4 verification)
router.post('/orders/invoice', trackAndInvoiceRateLimiter, async (req, res) => {
  try {
    const { code, phoneLast4 } = req.body || {};
    const verified = await verifyPublicOrderAccess(code, phoneLast4);
    if (verified.status !== 200) {
      return res.status(verified.status).json({ message: verified.message });
    }
    const order = verified.order;
    const originHeader = req.get('origin') || process.env.CLIENT_ORIGIN || 'http://localhost:5173';
    const pdfBuffer = await generateOrderInvoicePdf(order, { clientOrigin: originHeader });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="Invoice-${order.trackingId}.pdf"`);
    res.setHeader('Cache-Control', 'no-store');
    return res.send(pdfBuffer);
  } catch {
    return res.status(500).json({ message: 'Could not generate invoice PDF.' });
  }
});

// Reject unverified GET tracking / invoice / orderId endpoints with generic 404
router.get('/orders/track/:orderId', trackAndInvoiceRateLimiter, (_req, res) => {
  return res.status(404).json({ message: GENERIC_TRACK_NOT_FOUND });
});

router.get('/orders/:orderId/invoice', trackAndInvoiceRateLimiter, (_req, res) => {
  return res.status(404).json({ message: GENERIC_TRACK_NOT_FOUND });
});

router.get('/orders/:orderId', trackAndInvoiceRateLimiter, (_req, res) => {
  return res.status(404).json({ message: GENERIC_TRACK_NOT_FOUND });
});

// Public listing/searching of orders is disabled for privacy
router.get('/orders', (_req, res) => {
  return res.status(403).json({
    message: 'Public order search is disabled. Please enter your tracking details on the Track page.',
  });
});

export default router;
