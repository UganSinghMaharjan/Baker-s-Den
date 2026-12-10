import express from 'express';
import crypto from 'crypto';
import mongoose from 'mongoose';
import Order from '../models/Order.js';
import { store } from '../data/store.js';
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

function isMongoConnected() {
  return mongoose.connection.readyState === 1;
}

async function saveOrderRecord(orderData) {
  store.saveOrder(orderData);
  if (isMongoConnected()) {
    try {
      await Order.findOneAndUpdate({ orderId: orderData.orderId }, orderData, {
        upsert: true,
        new: true,
      });
    } catch {
      // keep in store on DB error
    }
  }
  return orderData;
}

async function findOrderById(orderId) {
  const fromStore = store.getOrderById(orderId);
  if (fromStore) return fromStore;
  if (isMongoConnected()) {
    try {
      const cleanId = String(orderId || '').trim().toUpperCase();
      const doc = await Order.findOne({ orderId: cleanId }).lean();
      if (doc) {
        store.saveOrder(doc);
        return doc;
      }
    } catch {
      // ignore
    }
  }
  return null;
}

// GET /api/products (Public storefront catalog)
router.get('/products', (_req, res) => {
  return res.json({ products: store.getProducts() });
});

// GET /api/shop-fresh (Public Shop Fresh page configuration)
router.get('/shop-fresh', (_req, res) => {
  return res.json({ config: store.getShopFreshConfig() });
});

// POST /api/coupons/validate (Server-side coupon verification against live catalog prices)
router.post('/coupons/validate', (req, res) => {
  const { couponCode, items, deliveryMethod, subtotal } = req.body || {};

  if (Array.isArray(items) && items.length > 0) {
    const pricing = calculateShopOrderPricing(items, deliveryMethod || 'delivery', couponCode);
    const couponCheck = validateServerCoupon(couponCode, pricing.totals.subtotal);
    return res.status(couponCheck.valid ? 200 : 400).json({
      ...couponCheck,
      subtotal: pricing.totals.subtotal,
      totals: pricing.totals,
    });
  }

  const numericSubtotal = Math.max(0, Number(subtotal) || 0);
  const couponCheck = validateServerCoupon(couponCode, numericSubtotal);
  return res.status(couponCheck.valid ? 200 : 400).json({
    ...couponCheck,
    subtotal: numericSubtotal,
  });
});

// POST /api/orders/quote (Authoritative server pricing calculation for cart & checkout summary)
router.post('/orders/quote', (req, res) => {
  const { items, deliveryMethod, couponCode } = req.body || {};
  const pricing = calculateShopOrderPricing(
    Array.isArray(items) ? items : [],
    deliveryMethod || 'delivery',
    couponCode || ''
  );

  return res.json({
    lineItems: pricing.verifiedItems,
    outOfStockItems: pricing.outOfStockItems,
    appliedCoupon: pricing.appliedCoupon,
    couponError: pricing.couponError,
    totals: pricing.totals,
  });
});

// POST /api/orders (Public custom cake reservation — prices recalculated strictly on server)
router.post('/orders', (req, res) => {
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

// POST /api/contact (Public contact form submission)
router.post('/contact', (req, res) => {
  const { name, phone, email, subject, message, enquiryId } = req.body || {};
  if (!name || !email || !message) {
    return res.status(400).json({ message: 'Name, email, and message are required.' });
  }
  const saved = store.addMessage({ name, phone, email, subject, message, enquiryId });
  return res.status(201).json({ messageRecord: saved });
});

// POST /api/orders/checkout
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

    if (idempotencyKey) {
      for (const existing of store.getOrders()) {
        if (existing.idempotencyKey === idempotencyKey) {
          return res.status(200).json({ orderId: existing.orderId, order: existing });
        }
      }
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res
        .status(400)
        .json({ message: 'Your cart is empty. Please add items before checking out.' });
    }

    const { outOfStockItems, verifiedItems, appliedCoupon, couponError, totals } =
      calculateShopOrderPricing(items, delivery?.method || 'delivery', couponCode);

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
        fieldErrors.postalCode = 'Please enter a valid 6-digit PIN / postal code.';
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

    const orderId = store.nextOrderId();
    const isCod = paymentMethod === 'cod';
    const hasRazorpayKeys = Boolean(
      process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET
    );

    const newOrder = {
      orderId,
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
        city: String(delivery.city || 'Mumbai').trim(),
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
        transactionId: isCod ? `COD-${orderId}` : '',
      },
      coupon: {
        code: appliedCoupon?.code || '',
        discountAmount: totals.discount,
      },
      totals,
      orderStatus: isCod ? 'Confirmed' : 'Placed',
      statusHistory: [
        {
          status: 'Placed',
          timestamp: new Date().toISOString(),
          note: 'Order received at Baker’s Den Atelier.',
        },
        ...(isCod
          ? [
              {
                status: 'Confirmed',
                timestamp: new Date().toISOString(),
                note: 'Confirmed for Cash on Delivery / Pay at Pickup.',
              },
            ]
          : []),
      ],
      createdAt: new Date().toISOString(),
    };

    await saveOrderRecord(newOrder);
    return res.status(201).json({ orderId, order: newOrder });
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Failed to create order.' });
  }
});

// POST /api/payments/create
router.post('/payments/create', async (req, res) => {
  try {
    const { orderId, method } = req.body || {};
    const order = await findOrderById(orderId);
    if (!order) {
      return res
        .status(404)
        .json({ message: 'Order not found for payment initialization.' });
    }

    // Re-verify live product prices, stock, and coupon discounts on the server before charging
    if (order.payment?.status !== 'Paid') {
      const verified = calculateShopOrderPricing(
        order.items,
        order.delivery?.method || 'delivery',
        order.coupon?.code || ''
      );
      if (verified.outOfStockItems.length > 0) {
        return res.status(409).json({
          code: 'OUT_OF_STOCK',
          message: `Cannot initiate payment because items sold out: ${verified.outOfStockItems
            .map((i) => i.name)
            .join(', ')}`,
        });
      }
      order.items = verified.verifiedItems;
      order.totals = verified.totals;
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
            orderId: order.orderId,
            method: method || order.payment.method,
          });
        }
      } catch {
        // Fall through to demo payment if offline
      }
    }

    const demoGatewayOrderId = `order_demo_${order.orderId}_${Date.now()}`;
    order.payment.provider = 'demo';
    order.payment.gatewayOrderId = demoGatewayOrderId;
    await saveOrderRecord(order);

    return res.json({
      provider: 'demo',
      gatewayOrderId: demoGatewayOrderId,
      amount: amountPaise,
      currency: 'INR',
      orderId: order.orderId,
      method: method || order.payment.method,
    });
  } catch (err) {
    return res
      .status(500)
      .json({ message: err.message || 'Could not initialize payment.' });
  }
});

// POST /api/payments/verify
router.post('/payments/verify', async (req, res) => {
  try {
    const {
      orderId,
      provider,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      demoOutcome,
    } = req.body || {};

    const order = await findOrderById(orderId);
    if (!order) {
      return res
        .status(404)
        .json({ message: 'Order not found for payment verification.' });
    }

    if (provider === 'razorpay' && process.env.RAZORPAY_KEY_SECRET) {
      const expectedSig = crypto
        .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest('hex');

      if (expectedSig !== razorpay_signature) {
        order.payment.status = 'Failed';
        await saveOrderRecord(order);
        return res.status(400).json({
          verified: false,
          message: 'Payment signature verification failed. Please retry.',
          order,
        });
      }

      order.payment.status = 'Paid';
      order.payment.transactionId = razorpay_payment_id;
      order.orderStatus = 'Confirmed';
      order.statusHistory.push({
        status: 'Confirmed',
        timestamp: new Date().toISOString(),
        note: `Online payment verified (${razorpay_payment_id}).`,
      });
      await saveOrderRecord(order);
      return res.json({ verified: true, order });
    }

    if (demoOutcome === 'fail') {
      order.payment.status = 'Failed';
      await saveOrderRecord(order);
      return res.status(400).json({
        verified: false,
        message:
          'Simulated demo payment failure. Your bag is intact—you can retry payment.',
        order,
      });
    }

    const demoTxnId = `pay_demo_${Math.floor(100000 + Math.random() * 900000)}`;
    order.payment.status = 'Paid';
    order.payment.transactionId = demoTxnId;
    order.orderStatus = 'Confirmed';
    order.statusHistory.push({
      status: 'Confirmed',
      timestamp: new Date().toISOString(),
      note: `Demo payment confirmed (${demoTxnId}).`,
    });
    await saveOrderRecord(order);
    return res.json({ verified: true, order });
  } catch (err) {
    return res
      .status(500)
      .json({ message: err.message || 'Payment verification error.' });
  }
});

// GET /api/orders/:orderId
router.get('/orders/:orderId', async (req, res) => {
  const order = await findOrderById(req.params.orderId);
  if (!order) {
    return res.status(404).json({ message: 'No order found with that Order ID.' });
  }
  return res.json({ order });
});

// GET /api/orders?phone=... (Require phone query for guest tracking; never dump all orders publicly)
router.get('/orders', (req, res) => {
  const rawPhone = String(req.query.phone || '').replace(/[\s()-]/g, '');
  if (!rawPhone || rawPhone.length < 6) {
    return res.status(400).json({
      message: 'Please provide your phone number or Order ID to look up an order.',
    });
  }
  const matches = store.getOrders().filter((o) => {
    const p = String(o.customer?.phone || '').replace(/[\s()-]/g, '');
    return p.includes(rawPhone) || rawPhone.includes(p);
  });
  return res.json({ orders: matches });
});

export default router;
