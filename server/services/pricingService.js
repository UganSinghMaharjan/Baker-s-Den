import { store, getNptDateString } from '../data/store.js';
import { DAILY_COUPON_CONFIG } from '../config/dailyCouponConfig.js';

export const FREE_DELIVERY_THRESHOLD = 1500;
export const STANDARD_DELIVERY_FEE = 120;
export const TAX_RATE = 0.05; // 5% GST
export const MAX_QTY_PER_ITEM = 10;

export const COUPONS = {
  FRESH10: {
    code: 'FRESH10',
    type: 'percent',
    value: 10,
    maxDiscount: 350,
    minSubtotal: 400,
    description: '10% off (up to ₹350) on orders above ₹400',
  },
  WELCOME100: {
    code: 'WELCOME100',
    type: 'flat',
    value: 100,
    minSubtotal: 500,
    description: 'Flat ₹100 off on orders above ₹500',
  },
  ATELIER15: {
    code: 'ATELIER15',
    type: 'percent',
    value: 15,
    maxDiscount: 600,
    minSubtotal: 1500,
    description: '15% off (up to ₹600) on orders above ₹1,500',
  },
};

const CUSTOM_SIZES = [
  { id: 'bento-0.5lb', name: 'Bento Cake (0.5 lb)', pounds: 0.5, basePrice: 950, extraLayerPrice: 250, shape: 'round' },
  { id: '1-pound', name: '1 Pound Cake (1 lb)', pounds: 1, basePrice: 1650, extraLayerPrice: 400, shape: 'round' },
  { id: '2-pound-heart', name: '2 Pounds Heart Lambeth (2 lbs)', pounds: 2, basePrice: 3300, extraLayerPrice: 550, shape: 'heart' },
  { id: '3-pound', name: '3 Pounds Celebration (3 lbs)', pounds: 3, basePrice: 4800, extraLayerPrice: 750, shape: 'round' },
  { id: '5-pound-tier', name: '5 Pounds Two-Tier (5 lbs)', pounds: 5, basePrice: 7800, extraLayerPrice: 1100, shape: 'heart' },
  { id: '10-pound-grand', name: '10 Pounds Three-Tier (10 lbs)', pounds: 10, basePrice: 15000, extraLayerPrice: 2000, shape: 'round' },
  { id: '15-pound-banquet', name: '15 Pounds Banquet Slab (15 lbs)', pounds: 15, basePrice: 22000, extraLayerPrice: 2800, shape: 'rectangle' },
  { id: '20-pound-royal', name: '20 Pounds Royal Tier (20 lbs)', pounds: 20, basePrice: 29000, extraLayerPrice: 3500, shape: 'rectangle' },
];

const CUSTOM_SHAPES = {
  round: 'Classic Round',
  heart: 'Heart Lambeth',
  rectangle: 'Rectangle Slab',
};

const CUSTOM_SPONGES = [
  { id: 'vanilla', name: 'Tahitian Vanilla Bean', price: 0 },
  { id: 'valrhona', name: 'Valrhona 70% Dark', price: 350 },
  { id: 'apple', name: 'Spiced Apple & Ceylon', price: 300 },
  { id: 'espresso', name: 'Espresso & Hazelnut', price: 400 },
  { id: 'pistachio', name: 'Cardamom Pistachio', price: 450 },
  { id: 'frangipane', name: 'Almond Frangipane', price: 350 },
];

const CUSTOM_FILLINGS = [
  { id: 'strawberry-rose', name: 'Wild Strawberry & Rose Compote', price: 250 },
  { id: 'cherry-confit', name: 'Darjeeling Morello Cherry Confit', price: 300 },
  { id: 'lemon-curd', name: 'Meyer Lemon & Cardamom Curd', price: 200 },
  { id: 'pistachio-crunch', name: 'Roasted Pistachio Praline Crunch', price: 350 },
  { id: 'jaggery-caramel', name: 'Salted Jaggery Caramel', price: 200 },
  { id: 'dark-ganache', name: 'Valrhona 70% Dark Ganache', price: 300 },
  { id: 'pastry-cream', name: 'Tahitian Vanilla Pastry Cream', price: 150 },
];

const CUSTOM_EXTERIORS = [
  { id: 'bourbon-vanilla', name: 'Bourbon Vanilla Silk', price: 0 },
  { id: 'burnt-honey', name: 'Burnt Honey & Sea Salt', price: 200 },
  { id: 'swiss-espresso', name: 'Swiss Espresso', price: 250 },
  { id: 'chocolate-velvet', name: 'Chocolate Velvet', price: 250 },
  { id: 'pistachio-cream', name: 'Pistachio Cream', price: 350 },
  { id: 'rose-petal', name: 'Rose Petal Milk', price: 200 },
];

function computeCouponDiscount({ type, value, maxDiscount }, subtotal) {
  let discount = 0;
  if (type === 'flat' || type === 'fixed') {
    discount = Number(value) || 0;
  } else if (type === 'percent') {
    discount = Math.round((subtotal * (Number(value) || 0)) / 100);
    if (maxDiscount !== null && maxDiscount !== undefined && Number(maxDiscount) > 0) {
      discount = Math.min(discount, Number(maxDiscount));
    }
  }
  return Math.max(0, Math.min(discount, subtotal));
}

/**
 * Validates either a static promo coupon OR today's generated Daily Coupon
 * using Asia/Kathmandu timezone, slot availability, and per-customer limit.
 */
export function validateServerCoupon(rawCode, subtotal, options = {}) {
  const { customer = {}, excludeOrderId = '' } = options;
  const code = String(rawCode || '').trim().toUpperCase().slice(0, 32);
  if (!code) {
    return { valid: false, code: '', discount: 0, error: 'Please enter a coupon code.' };
  }

  // Ensure today's daily coupon exists lazily and expired reservations are freed
  const todayCoupon = store.getOrCreateDailyCoupon();
  const todayNpt = getNptDateString();

  // 1. Check Today's Daily Coupon match
  if (code === todayCoupon.code.toUpperCase()) {
    const isExpired =
      todayCoupon.date !== todayNpt || Date.now() > new Date(todayCoupon.expiresAt).getTime();

    if (isExpired) {
      return {
        valid: false,
        code,
        discount: 0,
        error: 'Invalid or expired coupon code.',
      };
    }

    if (store.hasCustomerRedeemedCoupon(todayCoupon.id, customer, excludeOrderId)) {
      return {
        valid: false,
        code,
        discount: 0,
        error: 'You have already redeemed today’s daily coupon.',
      };
    }

    const stats = store.getCouponStats(todayCoupon);
    if (stats.remaining <= 0) {
      return {
        valid: false,
        code,
        discount: 0,
        error: 'All slots for today’s daily coupon have been taken.',
      };
    }

    const minSub = Number(DAILY_COUPON_CONFIG.minSubtotal) || 0;
    if (subtotal < minSub) {
      return {
        valid: false,
        code,
        discount: 0,
        error: `Coupon ${code} requires a minimum subtotal of ₹${minSub.toLocaleString('en-IN')}.`,
      };
    }

    const discount = computeCouponDiscount(
      {
        type: todayCoupon.discountType,
        value: todayCoupon.discountValue,
        maxDiscount: todayCoupon.maxDiscount,
      },
      subtotal
    );

    const desc =
      todayCoupon.discountType === 'fixed'
        ? `Daily Drop: Flat ₹${todayCoupon.discountValue} off today`
        : `Daily Drop: ${todayCoupon.discountValue}% off today${
            todayCoupon.maxDiscount ? ` (up to ₹${todayCoupon.maxDiscount})` : ''
          }`;

    return {
      valid: true,
      isDailyCoupon: true,
      couponId: todayCoupon.id,
      code: todayCoupon.code,
      discount,
      description: desc,
      error: null,
    };
  }

  // 2. Check static storefront coupons
  const coupon = COUPONS[code];
  if (!coupon) {
    // Return generic error for wrong OR expired previous-day codes so old codes cannot be enumerated
    return {
      valid: false,
      code,
      discount: 0,
      error: 'Invalid or expired coupon code.',
    };
  }

  if (subtotal < coupon.minSubtotal) {
    return {
      valid: false,
      code,
      discount: 0,
      error: `Coupon ${code} requires a minimum subtotal of ₹${coupon.minSubtotal.toLocaleString('en-IN')}.`,
    };
  }

  const discount = computeCouponDiscount(coupon, subtotal);

  return {
    valid: true,
    isDailyCoupon: false,
    code,
    discount,
    description: coupon.description,
    error: null,
  };
}

/**
 * Deduplicates cart items by ID and recalculates line totals, delivery fee,
 * coupon discount, GST, and grand total strictly from server product records.
 */
export function calculateShopOrderPricing(
  rawItems,
  deliveryMethod = 'delivery',
  rawCouponCode = '',
  options = {}
) {
  const mergedQuantities = new Map();
  for (const raw of rawItems || []) {
    const id = String(raw?.id || '').trim();
    if (!id) continue;
    const requested = Math.max(1, Math.floor(Number(raw?.quantity) || 1));
    const current = mergedQuantities.get(id) || 0;
    mergedQuantities.set(id, Math.min(MAX_QTY_PER_ITEM, current + requested));
  }

  const outOfStockItems = [];
  const verifiedItems = [];

  for (const [id, quantity] of mergedQuantities.entries()) {
    const product = store.getProductById(id);
    if (!product) {
      outOfStockItems.push({
        id,
        name: 'Unavailable Item',
        reason: 'Unavailable',
      });
      continue;
    }
    if (!product.inStock) {
      outOfStockItems.push({ id: product.id, name: product.name, reason: 'Sold Out', available: 0 });
      continue;
    }
    if (typeof product.stockCount === 'number' && product.stockCount < quantity) {
      outOfStockItems.push({
        id: product.id,
        name: product.name,
        reason:
          product.stockCount <= 0
            ? 'Sold Out'
            : `Only ${product.stockCount} left in stock`,
        available: Math.max(0, product.stockCount),
      });
      continue;
    }
    verifiedItems.push({
      id: product.id,
      name: product.name,
      category: product.category,
      weight: product.weight,
      image: product.image,
      price: product.price,
      quantity,
      lineTotal: product.price * quantity,
    });
  }

  const subtotal = verifiedItems.reduce((sum, item) => sum + item.lineTotal, 0);
  const normalizedMethod = deliveryMethod === 'pickup' ? 'pickup' : 'delivery';
  const deliveryFee =
    normalizedMethod === 'pickup' || subtotal >= FREE_DELIVERY_THRESHOLD || subtotal === 0
      ? 0
      : STANDARD_DELIVERY_FEE;

  let couponResult = { valid: false, code: '', discount: 0, description: '', error: null };
  const cleanCoupon = String(rawCouponCode || '').trim().toUpperCase().slice(0, 32);
  if (cleanCoupon) {
    couponResult = validateServerCoupon(cleanCoupon, subtotal, options);
  }

  const discount = couponResult.valid ? couponResult.discount : 0;
  const taxableAmount = Math.max(0, subtotal - discount);
  const tax = Math.round(taxableAmount * TAX_RATE);
  const grandTotal = Math.max(0, taxableAmount + tax + deliveryFee);

  return {
    outOfStockItems,
    verifiedItems,
    appliedCoupon: couponResult.valid
      ? {
          isDailyCoupon: Boolean(couponResult.isDailyCoupon),
          couponId: couponResult.couponId || null,
          code: couponResult.code,
          discount: couponResult.discount,
          description: couponResult.description,
        }
      : null,
    couponError: cleanCoupon && !couponResult.valid ? couponResult.error : null,
    totals: {
      subtotal,
      deliveryFee,
      discount,
      tax,
      grandTotal,
    },
  };
}

/**
 * Recomputes unitPrice and totalPrice for Custom Cake Atelier orders
 * strictly from server pricing tables (ignoring client-sent unitPrice/totalPrice).
 */
export function calculateCustomCakePricing(payload = {}) {
  const rawItem = payload.item || {};
  const layers = Number(rawItem.layers) === 3 ? 3 : 2;
  const quantity = Math.max(1, Math.min(MAX_QTY_PER_ITEM, Math.floor(Number(payload.quantity) || 1)));

  const shapeKey = CUSTOM_SHAPES[rawItem.shape] ? rawItem.shape : null;
  const shapeLabel = shapeKey ? CUSTOM_SHAPES[shapeKey] : 'Heart Lambeth';

  let sizeSpec = null;
  if (rawItem.sizeId) {
    sizeSpec = CUSTOM_SIZES.find((s) => s.id === rawItem.sizeId) || null;
  }
  if (!sizeSpec && rawItem.size) {
    const rawSizeStr = String(rawItem.size).trim().toLowerCase();
    sizeSpec = CUSTOM_SIZES.find((s) => s.name.toLowerCase() === rawSizeStr) || null;
  }

  let resolvedSize;
  if (sizeSpec) {
    resolvedSize = {
      name: sizeSpec.name,
      basePrice: sizeSpec.basePrice,
      extraLayerPrice: sizeSpec.extraLayerPrice,
    };
  } else {
    const rawPounds = Number(rawItem.customPounds);
    const parsedMatch = String(rawItem.size || '').match(/(\d+(?:\.\d+)?)\s*(?:lb|pound)/i);
    const rawLbs = !Number.isNaN(rawPounds) && rawPounds > 0
      ? rawPounds
      : parsedMatch
        ? Number(parsedMatch[1])
        : 2;
    const clampedLbs =
      rawLbs <= 0.5 ? 0.5 : Math.max(1, Math.min(20, Math.round(rawLbs * 2) / 2));
    const presetForWeight = CUSTOM_SIZES.find((s) => s.pounds === clampedLbs);
    if (presetForWeight) {
      resolvedSize = {
        name: `${presetForWeight.pounds <= 0.5 ? 'Bento Cake (0.5 lb' : `${presetForWeight.pounds} ${presetForWeight.pounds === 1 ? 'Pound' : 'Pounds'} ${shapeLabel} (${presetForWeight.pounds} lbs`})`,
        basePrice: presetForWeight.basePrice,
        extraLayerPrice: presetForWeight.extraLayerPrice,
      };
    } else {
      const isBento = clampedLbs <= 0.5;
      resolvedSize = {
        name: isBento
          ? `Bento Cake (0.5 lb • ${shapeLabel})`
          : `${clampedLbs} Pounds ${shapeLabel} (${clampedLbs} lbs)`,
        basePrice: isBento ? 950 : Math.round(clampedLbs * 1500),
        extraLayerPrice: isBento ? 250 : Math.round(clampedLbs * 220),
      };
    }
  }

  const sponge =
    CUSTOM_SPONGES.find((sp) => sp.id === rawItem.spongeId) ||
    CUSTOM_SPONGES.find(
      (sp) => sp.name.toLowerCase() === String(rawItem.sponge || '').trim().toLowerCase()
    ) ||
    CUSTOM_SPONGES[0];

  const fillingCandidates = Array.isArray(rawItem.fillingIds) && rawItem.fillingIds.length > 0
    ? rawItem.fillingIds
    : Array.isArray(rawItem.fillings)
      ? rawItem.fillings
      : [];

  const matchedFillings = [];
  for (const candidate of fillingCandidates) {
    if (matchedFillings.length >= 2) break;
    const key = String(candidate || '').trim().toLowerCase();
    const found =
      CUSTOM_FILLINGS.find((f) => f.id === key) ||
      CUSTOM_FILLINGS.find((f) => f.name.toLowerCase() === key);
    if (found && !matchedFillings.some((m) => m.id === found.id)) {
      matchedFillings.push(found);
    }
  }
  if (matchedFillings.length === 0) {
    matchedFillings.push(CUSTOM_FILLINGS[0]);
  }

  const exterior =
    CUSTOM_EXTERIORS.find((ext) => ext.id === rawItem.exteriorId) ||
    CUSTOM_EXTERIORS.find(
      (ext) => ext.name.toLowerCase() === String(rawItem.exterior || '').trim().toLowerCase()
    ) ||
    CUSTOM_EXTERIORS[0];

  const sizeCost =
    resolvedSize.basePrice + (layers === 3 ? resolvedSize.extraLayerPrice : 0);
  const fillingsCost = matchedFillings.reduce((sum, f) => sum + f.price, 0);
  const unitPrice = sizeCost + sponge.price + fillingsCost + exterior.price;
  const totalPrice = unitPrice * quantity;

  return {
    quantity,
    unitPrice,
    totalPrice,
    item: {
      size: String(rawItem.size || resolvedSize.name).slice(0, 100),
      layers,
      sponge: sponge.name,
      fillings: matchedFillings.map((f) => f.name),
      exterior: exterior.name,
      inscription: String(rawItem.inscription || 'None').trim().slice(0, 32) || 'None',
      letteringStyle: String(rawItem.letteringStyle || 'Vintage Lambeth Script').slice(0, 60),
    },
  };
}
