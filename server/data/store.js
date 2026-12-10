import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { DAILY_COUPON_CONFIG } from '../config/dailyCouponConfig.js';
import { TRACKING_CONFIG } from '../config/trackingConfig.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbFilePath = path.join(__dirname, 'db.json');
const lockoutsFilePath = path.join(__dirname, 'tracking-lockouts.json');
const backupsDirPath = path.join(__dirname, 'backups');
const MAX_STARTUP_BACKUPS = 5;

// Safe uppercase alphabet excluding look-alike chars (0/O, 1/I/L)
const SAFE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function normalizeOrderId(raw) {
  return String(raw || '')
    .replace(/[\s-]+/g, '')
    .toUpperCase()
    .trim();
}

export function normalizeTrackingCodeInput(raw) {
  return String(raw || '')
    .replace(/[\s-]+/g, '')
    .toUpperCase()
    .trim();
}

export function isValidOrderIdFormat(raw) {
  const str = String(raw || '').trim();
  if (!/^[A-Za-z0-9\s-]{5,28}$/.test(str)) return false;
  const norm = normalizeOrderId(str);
  return /^[A-Z0-9]{6,16}$/.test(norm);
}

// Public customer tracking code format: BD-XXXXXX (8 to 10 normalized alphanumeric chars, never all-digits after BD)
export function isValidPublicTrackingCode(raw) {
  const str = String(raw || '').trim();
  if (!/^[A-Za-z0-9\s-]{7,18}$/.test(str)) return false;
  const norm = normalizeTrackingCodeInput(str);
  if (!/^BD[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6,8}$/.test(norm)) return false;
  // Reject sequential numeric orderIds like BD20260017
  if (/^BD\d+$/.test(norm)) return false;
  return true;
}

export function generateCryptoSuffix(len = 6) {
  let out = '';
  for (let i = 0; i < len; i += 1) {
    out += SAFE_ALPHABET[crypto.randomInt(0, SAFE_ALPHABET.length)];
  }
  return out;
}

export function extractPhoneLast4(rawPhone) {
  let digits = String(rawPhone || '').replace(/\D/g, '');
  if (digits.startsWith('00977') && digits.length > 10) {
    digits = digits.slice(5);
  } else if (digits.startsWith('977') && digits.length > 10) {
    digits = digits.slice(3);
  }
  digits = digits.replace(/^0+/, '') || digits;
  if (digits.length < 4) return null;
  return digits.slice(-4);
}

export function timingSafePhoneLast4Match(order, rawLast4) {
  const provided = String(rawLast4 || '').trim();
  if (!/^\d{4}$/.test(provided)) return false;
  const expected = extractPhoneLast4(order?.customer?.phone);
  const candidate = expected || '____';
  const bufA = Buffer.from(candidate, 'utf8');
  const bufB = Buffer.from(provided, 'utf8');
  if (bufA.length !== bufB.length) return false;
  const equal = crypto.timingSafeEqual(bufA, bufB);
  return Boolean(expected) && equal;
}

// In-process async mutex queue to serialize read-check-write coupon reservations
let storeQueue = Promise.resolve();
export function withStoreLock(fn) {
  const run = storeQueue.then(
    () => fn(),
    () => fn()
  );
  storeQueue = run.catch(() => {});
  return run;
}

export function getNptDateString(dateObj = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: DAILY_COUPON_CONFIG.timezone || 'Asia/Kathmandu',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(dateObj);
}

export function getNptBoundsIso(dateStr) {
  return {
    startsAt: new Date(`${dateStr}T00:00:00.000+05:45`).toISOString(),
    expiresAt: new Date(`${dateStr}T23:59:59.999+05:45`).toISOString(),
  };
}

export function normalizeCustomerContact(customer = {}) {
  const rawPhone = String(customer.phone || '').replace(/[^0-9]/g, '');
  // Match last 10 digits when country prefix (+977 / +91) varies, else cleaned digits
  const normalizedPhone = rawPhone.length > 10 ? rawPhone.slice(-10) : rawPhone;
  const normalizedEmail = String(customer.email || '').trim().toLowerCase();
  const parts = [];
  if (normalizedPhone) parts.push(`p:${normalizedPhone}`);
  if (normalizedEmail) parts.push(`e:${normalizedEmail}`);
  return {
    normalizedPhone,
    normalizedEmail,
    customerKey: parts.join('|') || 'guest',
  };
}

function generateReadableCode(existingCodesSet) {
  const prefix = String(DAILY_COUPON_CONFIG.prefix || 'BAKE').toUpperCase();
  for (let attempt = 0; attempt < 25; attempt += 1) {
    const candidate = `${prefix}-${generateCryptoSuffix(4)}`;
    if (!existingCodesSet.has(candidate)) {
      return candidate;
    }
  }
  return `${prefix}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
}

const INITIAL_PRODUCTS = [
  {
    id: 'prod-1',
    name: 'Valrhona Belgian Truffle Cake',
    category: 'Cakes',
    occasion: 'Birthday',
    price: 1650,
    description: '70% dark Guanaja ganache layered over moist espresso-soaked chocolate sponge.',
    longDescription:
      'Handcrafted with single-origin 70% Valrhona chocolate, cultured French butter, and organic stoneground flour. Finished with glossy dark cocoa mirror glaze and toasted cacao nibs.',
    image: '/products/belgian-truffle-cake.jpg',
    rating: 4.9,
    reviewsCount: 128,
    tags: ['Eggless'],
    badge: 'Best Seller',
    inStock: true,
    stockCount: 14,
    isNew: false,
    popularity: 99,
    weight: '650g (Serves 6–8)',
  },
  {
    id: 'prod-2',
    name: 'Tahitian Vanilla & Strawberry Chantilly',
    category: 'Cakes',
    occasion: 'Anniversary',
    price: 1850,
    description: 'Light vanilla bean chiffon layered with Mahabaleshwar strawberry compote & cream.',
    longDescription:
      'Airy heritage sponge infused with whole Tahitian vanilla pods, folded with whipped mascarpone Chantilly and slow-simmered rose-strawberry reduction.',
    image: '/products/strawberry-chantilly-cake.jpg',
    rating: 4.8,
    reviewsCount: 94,
    tags: ['Eggless'],
    badge: 'Best Seller',
    inStock: true,
    stockCount: 9,
    isNew: false,
    popularity: 95,
    weight: '700g (Serves 6–8)',
  },
  {
    id: 'prod-3',
    name: 'Iranian Pistachio & Rose Entremet',
    category: 'Cakes',
    occasion: 'Wedding',
    price: 2200,
    description: 'Roasted pistachio praline mousse with Damascus rose petal jelly & almond dacquoise.',
    longDescription:
      'A celebration centerpiece featuring stoneground green pistachio praline, gluten-free almond dacquoise layers, and delicate botanical rose infusion.',
    image: '/products/pistachio-rose-entremet.jpg',
    rating: 5.0,
    reviewsCount: 67,
    tags: ['Gluten-free', 'Eggless'],
    badge: 'New',
    inStock: true,
    stockCount: 3,
    isNew: true,
    popularity: 91,
    weight: '750g (Serves 8–10)',
  },
  {
    id: 'prod-4',
    name: 'Normandy Almond Frangipane Tart',
    category: 'Pastries',
    occasion: 'Gift Boxes',
    price: 420,
    description: 'Crisp shortcrust pastry filled with brown-butter almond cream & poached pears.',
    longDescription:
      'Baked golden in fluted brass rings with roasted California almond meal, orange blossom water, and spiced Himalayan pear slices.',
    image: '/products/almond-frangipane-tart.jpg',
    rating: 4.7,
    reviewsCount: 53,
    tags: ['Sugar-free'],
    badge: null,
    inStock: true,
    stockCount: 11,
    isNew: false,
    popularity: 82,
    weight: '180g (Individual)',
  },
  {
    id: 'prod-5',
    name: 'Cultured Butter Artisan Croissant',
    category: 'Pastries',
    occasion: 'Gift Boxes',
    price: 240,
    description: '27-layer honeycomb-crumb viennoiserie laminated with grass-fed cultured butter.',
    longDescription:
      'Slow-fermented for 48 hours using wild levain and organic winter wheat for a shatteringly crisp, caramelized crust and tender interior.',
    image: '/products/classic-butter-croissant.jpg',
    rating: 4.9,
    reviewsCount: 210,
    tags: ['Eggless'],
    badge: 'Best Seller',
    inStock: true,
    stockCount: 22,
    isNew: false,
    popularity: 98,
    weight: '95g (Single)',
  },
  {
    id: 'prod-6',
    name: 'Hazelnut Praline Pain au Chocolat',
    category: 'Pastries',
    occasion: 'Birthday',
    price: 290,
    description: 'Flaky laminated pastry wrapped around dark chocolate batons & Piedmont gianduja.',
    longDescription:
      'Twice-baked viennoiserie filled with roasted hazelnut praline paste, two Valrhona 66% dark batons, and topped with crushed toasted hazelnuts.',
    image: '/products/pain-au-chocolat.jpg',
    rating: 4.8,
    reviewsCount: 112,
    tags: ['Eggless'],
    badge: 'New',
    inStock: true,
    stockCount: 4,
    isNew: true,
    popularity: 89,
    weight: '115g (Single)',
  },
  {
    id: 'prod-7',
    name: 'Fleur de Sel Dark Chocolate Chunk Cookies',
    category: 'Cookies',
    occasion: 'Gift Boxes',
    price: 580,
    description: 'Box of 6 brown-butter puddles loaded with 70% dark chocolate chunks & sea salt.',
    longDescription:
      'Crisp caramelized edges with a gooey fudge center, crafted with organic jaggery, toasted milk solids, and flaky Maldon sea salt.',
    image: '/products/sea-salt-choco-cookie.jpg',
    rating: 4.9,
    reviewsCount: 176,
    tags: ['Eggless', 'Vegan'],
    badge: 'Best Seller',
    inStock: true,
    stockCount: 16,
    isNew: false,
    popularity: 96,
    weight: '360g (Box of 6)',
  },
  {
    id: 'prod-8',
    name: 'Cardamom Pistachio & Cranberry Biscotti',
    category: 'Cookies',
    occasion: 'Anniversary',
    price: 520,
    description: 'Twice-baked millet & almond cantucci studded with green pistachios and tart berries.',
    longDescription:
      'Naturally sweetened and gluten-free teatime crunch crafted with roasted almond flour, freshly ground Malabar cardamom, and ruby cranberries.',
    image: '/products/pistachio-cranberry-biscotti.jpg',
    rating: 4.6,
    reviewsCount: 44,
    tags: ['Gluten-free', 'Sugar-free', 'Vegan'],
    badge: null,
    inStock: true,
    stockCount: 8,
    isNew: false,
    popularity: 76,
    weight: '250g (Jar of 12)',
  },
  {
    id: 'prod-9',
    name: 'Heritage Country Sourdough Boule',
    category: 'Breads',
    occasion: 'Gift Boxes',
    price: 380,
    description: '36-hour cold-retarded wild-yeast loaf milled from organic Emmer & Sharbati wheat.',
    longDescription:
      'Hearth-baked on volcanic stone for a blistered mahogany crust, open custard crumb, and gentle lactic tang.',
    image: '/products/country-sourdough-boule.jpg',
    rating: 4.9,
    reviewsCount: 189,
    tags: ['Eggless', 'Vegan', 'Sugar-free'],
    badge: 'Best Seller',
    inStock: true,
    stockCount: 12,
    isNew: false,
    popularity: 94,
    weight: '750g (Whole Loaf)',
  },
  {
    id: 'prod-10',
    name: 'Confit Garlic & Garden Rosemary Focaccia',
    category: 'Breads',
    occasion: 'Birthday',
    price: 410,
    description: 'High-hydration olive oil slab bread dimpled with slow-roasted garlic & sea salt.',
    longDescription:
      'Fermented with extra-virgin cold-pressed olive oil, topped with fresh rosemary needles, confit garlic cloves, and flaky sea salt.',
    image: '/products/rosemary-focaccia.jpg',
    rating: 4.8,
    reviewsCount: 83,
    tags: ['Eggless', 'Vegan', 'Sugar-free'],
    badge: 'New',
    inStock: true,
    stockCount: 7,
    isNew: true,
    popularity: 85,
    weight: '500g (Half Tray)',
  },
  {
    id: 'prod-11',
    name: 'Bourbon Vanilla Silk Cupcakes (Box of 4)',
    category: 'Cupcakes',
    occasion: 'Birthday',
    price: 640,
    description: 'Moist vanilla bean crumb crowned with hand-piped Lambeth Swiss buttercream.',
    longDescription:
      'Four vintage-piped cupcakes filled with wild strawberry-rose compote and finished with Madagascar vanilla bean buttercream swirls.',
    image: '/products/vanilla-bean-cupcake.jpg',
    rating: 4.8,
    reviewsCount: 72,
    tags: ['Eggless'],
    badge: null,
    inStock: true,
    stockCount: 10,
    isNew: false,
    popularity: 84,
    weight: '380g (Box of 4)',
  },
  {
    id: 'prod-12',
    name: 'Salted Jaggery Caramel & Mocha Cupcakes',
    category: 'Cupcakes',
    occasion: 'Anniversary',
    price: 680,
    description: 'Single-estate Arabica chocolate cupcakes with molten jaggery caramel cores.',
    longDescription:
      'Topped with whipped espresso mascarpone frosting, dark chocolate curls, and a drizzle of house-cooked salted palm jaggery caramel.',
    image: '/products/salted-caramel-mocha-cupcake.jpg',
    rating: 4.7,
    reviewsCount: 61,
    tags: ['Gluten-free'],
    badge: 'Sold Out',
    inStock: false,
    stockCount: 0,
    isNew: false,
    popularity: 79,
    weight: '400g (Box of 4)',
  },
  {
    id: 'prod-13',
    name: 'Artisanal Mascarpone Tiramisu Glass Jar',
    category: 'Desserts',
    occasion: 'Anniversary',
    price: 490,
    description: 'House-baked savoiardi drenched in Chikmagalur espresso with zabaglione cream.',
    longDescription:
      'Layered in a reusable glass apothecary jar with velvety mascarpone mousse, dark rum-espresso soak, and Valrhona cocoa dusting.',
    image: '/products/tiramisu-jar.jpg',
    rating: 4.9,
    reviewsCount: 140,
    tags: ['Eggless'],
    badge: 'Best Seller',
    inStock: true,
    stockCount: 15,
    isNew: false,
    popularity: 93,
    weight: '240g (Glass Jar)',
  },
  {
    id: 'prod-14',
    name: 'San Sebastián Burnt Basque Cheesecake',
    category: 'Desserts',
    occasion: 'Wedding',
    price: 1450,
    description: 'Caramelized high-heat crust giving way to a custardy, soufflé-soft cream center.',
    longDescription:
      'Baked in parchment at high heat for a deep amber top and creamy vanilla-bean heart. Served with seasonal berry compote on the side.',
    image: '/products/burnt-basque-cheesecake.jpg',
    rating: 4.9,
    reviewsCount: 105,
    tags: ['Gluten-free'],
    badge: 'New',
    inStock: true,
    stockCount: 3,
    isNew: true,
    popularity: 92,
    weight: '600g (6-inch Round)',
  },
  {
    id: 'prod-15',
    name: 'Grand Wedding & Celebration Tasting Box',
    category: 'Cakes',
    occasion: 'Wedding',
    price: 1950,
    description: 'Curated 6-flavor heirloom sponge & compote flight for wedding cake consultations.',
    longDescription:
      'Includes generous tasting squares of all six signature Baker’s Den heirloom sponges paired with our botanical compotes and Swiss meringue frostings.',
    image: '/products/royal-wedding-tasting-box.jpg',
    rating: 5.0,
    reviewsCount: 49,
    tags: ['Eggless'],
    badge: 'New',
    inStock: true,
    stockCount: 6,
    isNew: true,
    popularity: 90,
    weight: '850g (6 Tasting Portions)',
  },
  {
    id: 'prod-16',
    name: 'Heritage Anniversary Praline & Pastry Hamper',
    category: 'Desserts',
    occasion: 'Anniversary',
    price: 2450,
    description: 'Luxury ribboned gift box of macarons, almond tarts, choco chunk cookies & truffles.',
    longDescription:
      'Presented in a keepsake linen-bound Baker’s Den box with hand-calligraphed gift card—ideal for milestone anniversaries and festive gifting.',
    image: '/products/anniversary-praline-giftbox.jpg',
    rating: 4.9,
    reviewsCount: 64,
    tags: ['Eggless', 'Gluten-free'],
    badge: 'Sold Out',
    inStock: false,
    stockCount: 0,
    isNew: false,
    popularity: 88,
    weight: '1.1kg (Assorted Gift Box)',
  },
];

const INITIAL_ORDERS = [
  {
    orderId: 'BD-20260008',
    createdAt: new Date().toISOString(),
    items: [
      {
        id: 'prod-2',
        name: 'Tahitian Vanilla & Strawberry Chantilly',
        category: 'Cakes',
        weight: '700g (Serves 6–8)',
        image: '/products/strawberry-chantilly-cake.jpg',
        price: 1850,
        quantity: 1,
        lineTotal: 1850,
      },
      {
        id: 'prod-7',
        name: 'Fleur de Sel Dark Chocolate Chunk Cookies',
        category: 'Cookies',
        weight: '360g (Box of 6)',
        image: '/products/sea-salt-choco-cookie.jpg',
        price: 580,
        quantity: 1,
        lineTotal: 580,
      },
    ],
    customer: {
      name: 'Clara Montgomery',
      phone: '+977 98012 34567',
      email: 'clara.m@designersguild.com',
    },
    delivery: {
      method: 'delivery',
      addressLine1: 'Baluwatar Road',
      addressLine2: '',
      city: 'Kathmandu',
      area: 'Baluwatar',
      postalCode: '44600',
      notes: 'Leave with reception desk',
      date: '2026-11-26',
      slot: 'Morning (09:00 – 12:00)',
    },
    gift: {
      isGift: true,
      recipientName: 'Eleanor Vance',
      message: 'Warmest birthday wishes with fresh bakes from the hearth!',
      hidePrices: true,
    },
    payment: {
      method: 'upi',
      provider: 'demo',
      status: 'Paid',
      transactionId: 'pay_demo_849201',
    },
    coupon: {
      code: 'WELCOME100',
      discountAmount: 100,
    },
    totals: {
      subtotal: 2430,
      deliveryFee: 0,
      discount: 100,
      tax: 117,
      grandTotal: 2447,
    },
    orderStatus: 'Baking',
    statusHistory: [
      {
        status: 'Placed',
        timestamp: new Date(Date.now() - 7200000).toISOString(),
        note: 'Order received at Baker’s Den Atelier.',
      },
      {
        status: 'Confirmed',
        timestamp: new Date(Date.now() - 6900000).toISOString(),
        note: 'Payment verified and bakery slot reserved.',
      },
      {
        status: 'Baking',
        timestamp: new Date(Date.now() - 3600000).toISOString(),
        note: 'Heirloom sponge layered with fresh strawberry compote.',
      },
    ],
  },
  {
    orderId: 'BD-20260011',
    createdAt: new Date().toISOString(),
    items: [
      {
        id: 'prod-1',
        name: 'Valrhona Belgian Truffle Cake',
        category: 'Cakes',
        weight: '650g (Serves 6–8)',
        image: '/products/belgian-truffle-cake.jpg',
        price: 1650,
        quantity: 1,
        lineTotal: 1650,
      },
    ],
    customer: {
      name: 'Rohan Kapoor',
      phone: '+977 98112 33490',
      email: 'rohan.k@ateliermail.np',
    },
    delivery: {
      method: 'pickup',
      addressLine1: '',
      addressLine2: '',
      city: 'Kathmandu',
      area: 'Baluwatar',
      postalCode: '44600',
      notes: '',
      date: '2026-11-26',
      slot: 'Afternoon (13:00 – 16:00)',
    },
    gift: { isGift: false, recipientName: '', message: '', hidePrices: false },
    payment: {
      method: 'cod',
      provider: 'cod',
      status: 'Pay at Handover',
      transactionId: 'COD-BD-20260011',
    },
    coupon: { code: '', discountAmount: 0 },
    totals: {
      subtotal: 1650,
      deliveryFee: 0,
      discount: 0,
      tax: 83,
      grandTotal: 1733,
    },
    orderStatus: 'Confirmed',
    statusHistory: [
      {
        status: 'Placed',
        timestamp: new Date(Date.now() - 3600000).toISOString(),
        note: 'Order received at Baker’s Den Atelier.',
      },
      {
        status: 'Confirmed',
        timestamp: new Date(Date.now() - 3500000).toISOString(),
        note: 'Confirmed for Studio Pickup.',
      },
    ],
  },
];

const INITIAL_CUSTOM_ORDERS = [
  {
    orderId: 'BD-841920',
    createdAt: new Date().toISOString(),
    status: 'Pending Quote',
    item: {
      size: '6" Heart Lambeth',
      layers: 2,
      sponge: 'Tahitian Vanilla Bean',
      fillings: ['Wild Strawberry & Rose Compote', 'Salted Jaggery Caramel'],
      exterior: 'Bourbon Vanilla Silk',
      inscription: 'Joyeux Anniversaire',
      letteringStyle: 'Vintage Lambeth Script',
    },
    quantity: 1,
    unitPrice: 3750,
    totalPrice: 3750,
    fulfillment: {
      eventDate: '11/28/2026',
      mode: 'Studio Pickup',
    },
    customer: {
      name: 'Ananya Singhania',
      phone: '+977 98201 77420',
      email: 'ananya.s@kathmanduart.org',
      address: 'Baluwatar, Kathmandu 44600',
      note: 'Blush rose piping along the base edge, strictly eggless.',
      preferredChannel: 'whatsapp',
    },
    attachments: ['/products/strawberry-chantilly-cake.jpg'],
  },
];

const INITIAL_MESSAGES = [
  {
    id: 'MSG-1001',
    enquiryId: 'ENQ-48201',
    name: 'Devika Sharma',
    phone: '+977 98330 11223',
    email: 'devika.sharma@weddinghouse.np',
    subject: 'Bulk/Event Order',
    message:
      'We are hosting a 60-guest wedding brunch in December and would love 60 mini almond frangipane tarts and a 2-tier pistachio entremet.',
    isRead: false,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'MSG-1002',
    enquiryId: 'ENQ-48202',
    name: 'Siddharth Rao',
    phone: '+977 98209 55110',
    email: 'siddharth.rao@studio.co',
    subject: 'General Question',
    message:
      'Do you reserve country sourdough boules for 11:00 AM Saturday pickup if paid in advance?',
    isRead: true,
    createdAt: new Date(Date.now() - 86400000).toISOString(),
  },
];

const INITIAL_SHOP_FRESH_CONFIG = {
  navBadgeText: 'Fresh',
  showNavBadge: true,
  heroBadgeText: 'Daily Hearth & Patisserie Drops',
  heroTitleLead: 'Fresh from Our',
  heroTitleAccent: 'Oven.',
  heroSubtitle:
    'Small-batch signature cakes, 48-hour laminated pastries, and wild-fermented sourdough loaves crafted fresh every morning for same-day pickup or chilled courier delivery.',
  heroCtaText: 'Order a Custom Cake',
  announcementText: '',
  showAnnouncement: false,
  defaultSort: 'popular',
  bottomBannerEyebrow: 'Bespoke Cake Atelier',
  bottomBannerTitle: "Can't find what you want? Order a custom cake.",
  bottomBannerSubtitle:
    'Design your celebration centerpiece from scratch—choose round, heart Lambeth, or banquet rectangle silhouettes, heirloom sponges, botanical compotes, and hand-piped inscriptions.',
  bottomBannerCtaText: 'Build Your Custom Cake',
};

function sanitizeCoupons(list) {
  if (!Array.isArray(list)) return [];
  return list.filter(
    (c) =>
      c &&
      typeof c === 'object' &&
      typeof c.id === 'string' &&
      typeof c.code === 'string' &&
      typeof c.date === 'string' &&
      Number(c.usageLimit) > 0
  );
}

function sanitizeRedemptions(list) {
  if (!Array.isArray(list)) return [];
  return list.filter(
    (r) =>
      r &&
      typeof r === 'object' &&
      typeof r.id === 'string' &&
      typeof r.couponId === 'string' &&
      ['reserved', 'confirmed', 'released'].includes(r.status)
  );
}

function createStartupBackupIfNeeded(rawJson) {
  try {
    fs.mkdirSync(backupsDirPath, { recursive: true });
    const existingFiles = fs
      .readdirSync(backupsDirPath)
      .filter((f) => f.startsWith('db.backup-') && f.endsWith('.json'))
      .sort();
    // Skip writing a new startup backup if the latest backup already matches rawJson byte-for-byte
    if (existingFiles.length > 0) {
      const latestPath = path.join(backupsDirPath, existingFiles[existingFiles.length - 1]);
      try {
        const latestRaw = fs.readFileSync(latestPath, 'utf8');
        if (latestRaw === rawJson) {
          return;
        }
      } catch {
        // continue and create a fresh backup
      }
    }

    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupFile = path.join(backupsDirPath, `db.backup-${stamp}.json`);
    fs.writeFileSync(backupFile, rawJson, 'utf8');
    const files = fs
      .readdirSync(backupsDirPath)
      .filter((f) => f.startsWith('db.backup-') && f.endsWith('.json'))
      .sort();
    while (files.length > MAX_STARTUP_BACKUPS) {
      const oldest = files.shift();
      try {
        fs.unlinkSync(path.join(backupsDirPath, oldest));
      } catch {
        // ignore
      }
    }
  } catch (err) {
    console.warn('Could not create startup db backup:', err.message);
  }
}

function loadLockoutsFile() {
  try {
    if (fs.existsSync(lockoutsFilePath)) {
      const parsed = JSON.parse(fs.readFileSync(lockoutsFilePath, 'utf8'));
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // ignore corrupted lockout file
  }
  return {};
}

function saveLockoutsFile(lockouts) {
  fs.mkdirSync(__dirname, { recursive: true });
  const tmpPath = `${lockoutsFilePath}.tmp-${process.pid}-${crypto.randomBytes(4).toString('hex')}`;
  try {
    fs.writeFileSync(tmpPath, JSON.stringify(lockouts, null, 2), 'utf8');
    fs.renameSync(tmpPath, lockoutsFilePath);
  } catch (err) {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch {
      // ignore
    }
    throw new Error(`Could not persist tracking lockouts: ${err.message}`);
  }
}

function loadStore() {
  if (fs.existsSync(dbFilePath)) {
    try {
      const raw = fs.readFileSync(dbFilePath, 'utf8');
      createStartupBackupIfNeeded(raw);
      const parsed = JSON.parse(raw);
      return {
        products: Array.isArray(parsed.products) ? parsed.products : INITIAL_PRODUCTS,
        orders: Array.isArray(parsed.orders) ? parsed.orders : INITIAL_ORDERS,
        customOrders: Array.isArray(parsed.customOrders)
          ? parsed.customOrders
          : INITIAL_CUSTOM_ORDERS,
        messages: Array.isArray(parsed.messages) ? parsed.messages : INITIAL_MESSAGES,
        coupons: sanitizeCoupons(parsed.coupons),
        couponRedemptions: sanitizeRedemptions(parsed.couponRedemptions),
        trackingLockouts:
          parsed.trackingLockouts && typeof parsed.trackingLockouts === 'object'
            ? parsed.trackingLockouts
            : {},
        shopFreshConfig:
          parsed.shopFreshConfig && typeof parsed.shopFreshConfig === 'object'
            ? { ...INITIAL_SHOP_FRESH_CONFIG, ...parsed.shopFreshConfig }
            : { ...INITIAL_SHOP_FRESH_CONFIG },
        orderSequence: Number(parsed.orderSequence) || 20260015,
      };
    } catch {
      // Fall back to default if db.json is corrupted
    }
  }
  const initial = {
    products: INITIAL_PRODUCTS,
    orders: INITIAL_ORDERS,
    customOrders: INITIAL_CUSTOM_ORDERS,
    messages: INITIAL_MESSAGES,
    coupons: [],
    couponRedemptions: [],
    trackingLockouts: {},
    shopFreshConfig: { ...INITIAL_SHOP_FRESH_CONFIG },
    orderSequence: 20260015,
  };
  saveStore(initial);
  return initial;
}

function saveStore(data) {
  fs.mkdirSync(__dirname, { recursive: true });
  const tmpFilePath = `${dbFilePath}.tmp-${process.pid}-${crypto.randomBytes(4).toString('hex')}`;
  try {
    fs.writeFileSync(tmpFilePath, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmpFilePath, dbFilePath);
  } catch (err) {
    try {
      if (fs.existsSync(tmpFilePath)) fs.unlinkSync(tmpFilePath);
    } catch {
      // ignore cleanup error
    }
    throw new Error(`Failed to persist db.json atomically: ${err.message}`);
  }
}

let trackingLockouts = loadLockoutsFile();
const state = loadStore();

export const store = {
  getProducts() {
    return state.products;
  },

  getProductById(id) {
    return state.products.find((p) => p.id === id) || null;
  },

  addProduct(productData) {
    const newProd = {
      id: `prod-${Date.now()}`,
      name: String(productData.name || '').trim(),
      category: String(productData.category || 'Cakes').trim(),
      occasion: String(productData.occasion || 'Birthday').trim(),
      price: Math.max(1, Number(productData.price) || 350),
      description: String(productData.description || '').trim(),
      longDescription: String(
        productData.longDescription || productData.description || ''
      ).trim(),
      image: String(productData.image || '/products/belgian-truffle-cake.jpg').trim(),
      rating: Number(productData.rating) || 4.9,
      reviewsCount: Number(productData.reviewsCount) || 12,
      tags: Array.isArray(productData.tags) ? productData.tags : ['Eggless'],
      badge: productData.badge || 'New',
      inStock: productData.inStock !== false,
      stockCount:
        typeof productData.stockCount === 'number'
          ? productData.stockCount
          : productData.inStock === false
            ? 0
            : 10,
      isNew: true,
      popularity: 90,
      weight: String(productData.weight || '500g').trim(),
    };
    state.products.unshift(newProd);
    saveStore(state);
    return newProd;
  },

  updateProduct(id, updates) {
    const idx = state.products.findIndex((p) => p.id === id);
    if (idx === -1) return null;
    const current = state.products[idx];
    const inStock =
      typeof updates.inStock === 'boolean' ? updates.inStock : current.inStock;
    const updated = {
      ...current,
      ...updates,
      id: current.id,
      price:
        updates.price !== undefined
          ? Math.max(1, Number(updates.price))
          : current.price,
      inStock,
      badge:
        !inStock
          ? 'Sold Out'
          : current.badge === 'Sold Out'
            ? null
            : updates.badge !== undefined
              ? updates.badge
              : current.badge,
    };
    state.products[idx] = updated;
    saveStore(state);
    return updated;
  },

  deleteProduct(id) {
    const idx = state.products.findIndex((p) => p.id === id);
    if (idx === -1) return false;
    state.products.splice(idx, 1);
    saveStore(state);
    return true;
  },

  getOrders() {
    return state.orders;
  },

  getOrderById(orderId) {
    if (!isValidOrderIdFormat(orderId)) return null;
    const targetNorm = normalizeOrderId(orderId);
    return (
      state.orders.find((o) => normalizeOrderId(o.orderId) === targetNorm) || null
    );
  },

  // Strict public lookup by customer-facing tracking code (BD-XXXXXX) ONLY — never matches sequential orderId
  getOrderByTrackingCode(rawCode) {
    if (!isValidPublicTrackingCode(rawCode)) return null;
    const targetNorm = normalizeTrackingCodeInput(rawCode);
    return (
      state.orders.find((o) => {
        if (!o.trackingId) return false;
        return (
          isValidPublicTrackingCode(o.trackingId) &&
          normalizeTrackingCodeInput(o.trackingId) === targetNorm
        );
      }) || null
    );
  },

  nextOrderId() {
    const existingNorms = new Set(state.orders.map((o) => normalizeOrderId(o.orderId)));
    let maxSeq = Number(state.orderSequence) || 20260015;
    for (const o of state.orders) {
      const m = String(o.orderId || '').match(/^BD-(\d{6,10})$/i);
      if (m) {
        const parsed = Number(m[1]);
        if (parsed > maxSeq) maxSeq = parsed;
      }
    }
    state.orderSequence = maxSeq + 1;
    while (existingNorms.has(normalizeOrderId(`BD-${state.orderSequence}`))) {
      state.orderSequence += 1;
    }
    return `BD-${state.orderSequence}`;
  },

  nextTrackingCode() {
    const existingNorms = new Set(
      state.orders
        .flatMap((o) => [o.trackingId, o.orderId])
        .filter(Boolean)
        .map((id) => normalizeTrackingCodeInput(id))
    );
    for (let attempt = 0; attempt < 40; attempt += 1) {
      const suffix = generateCryptoSuffix(6);
      if (/^\d+$/.test(suffix)) continue;
      const candidate = `BD-${suffix}`;
      if (!existingNorms.has(normalizeTrackingCodeInput(candidate))) {
        return candidate;
      }
    }
    return `BD-${generateCryptoSuffix(7)}A`;
  },

  saveOrder(orderObj) {
    const idx = state.orders.findIndex((o) => o.orderId === orderObj.orderId);
    if (idx > -1) {
      state.orders[idx] = orderObj;
    } else {
      state.orders.unshift(orderObj);
    }
    saveStore(state);
    return orderObj;
  },

  validateOrderStock(items = []) {
    const insufficient = [];
    for (const item of items) {
      const prod = state.products.find((p) => p.id === item.id);
      const qty = Math.max(1, Number(item.quantity) || 1);
      if (!prod || !prod.inStock) {
        insufficient.push({
          id: item.id,
          name: prod?.name || item.name || 'Item',
          reason: 'Sold Out',
          available: 0,
        });
      } else if (typeof prod.stockCount === 'number' && prod.stockCount < qty) {
        insufficient.push({
          id: prod.id,
          name: prod.name,
          reason:
            prod.stockCount <= 0 ? 'Sold Out' : `Only ${prod.stockCount} left in stock`,
          available: Math.max(0, prod.stockCount),
        });
      }
    }
    return insufficient;
  },

  deductStockForOrderInMemory(order) {
    if (!order || order.stockDeducted) return { ok: true };
    const insufficient = this.validateOrderStock(order.items || []);
    if (insufficient.length > 0) {
      return { ok: false, outOfStockItems: insufficient };
    }
    for (const item of order.items || []) {
      const prod = state.products.find((p) => p.id === item.id);
      if (!prod) continue;
      const qty = Math.max(1, Number(item.quantity) || 1);
      if (typeof prod.stockCount === 'number') {
        prod.stockCount = Math.max(0, prod.stockCount - qty);
        prod.inStock = prod.stockCount > 0;
        if (!prod.inStock) {
          prod.badge = 'Sold Out';
        }
      }
    }
    order.stockDeducted = true;
    return { ok: true };
  },

  restoreStockForOrderInMemory(order) {
    if (!order || !order.stockDeducted) return false;
    for (const item of order.items || []) {
      const prod = state.products.find((p) => p.id === item.id);
      if (!prod) continue;
      const qty = Math.max(1, Number(item.quantity) || 1);
      if (typeof prod.stockCount === 'number') {
        prod.stockCount = prod.stockCount + qty;
        prod.inStock = prod.stockCount > 0;
        if (prod.inStock && prod.badge === 'Sold Out') {
          prod.badge = null;
        }
      }
    }
    order.stockDeducted = false;
    return true;
  },

  commitCheckoutOrder({ newOrder, dailyCoupon = null, isCod = true }) {
    this.expireStaleCouponReservations();
    const prevSnapshot = JSON.stringify({
      products: state.products,
      orders: state.orders,
      couponRedemptions: state.couponRedemptions,
      orderSequence: state.orderSequence,
    });

    try {
      const stockRes = this.deductStockForOrderInMemory(newOrder);
      if (!stockRes.ok) {
        return {
          ok: false,
          status: 409,
          code: 'OUT_OF_STOCK',
          outOfStockItems: stockRes.outOfStockItems,
        };
      }

      if (dailyCoupon?.isDailyCoupon && dailyCoupon.couponId) {
        const couponRes = this.reserveDailyCouponSlot({
          couponId: dailyCoupon.couponId,
          orderId: newOrder.orderId,
          customer: newOrder.customer,
          status: isCod ? 'confirmed' : 'reserved',
          skipSave: true,
        });
        if (!couponRes.ok) {
          Object.assign(state, JSON.parse(prevSnapshot));
          return {
            ok: false,
            status: 400,
            code: 'COUPON_UNAVAILABLE',
            error: couponRes.error,
          };
        }
      }

      newOrder.version = 1;
      newOrder.updatedAt = newOrder.updatedAt || newOrder.createdAt || new Date().toISOString();
      state.orders.unshift(newOrder);
      saveStore(state);
      return { ok: true, order: newOrder };
    } catch (err) {
      Object.assign(state, JSON.parse(prevSnapshot));
      throw err;
    }
  },

  // Persisted per-code lockout checks (stored in tracking-lockouts.json, survives server restarts)
  checkTrackingCodeLockout(rawCode, now = Date.now()) {
    const normCode = normalizeTrackingCodeInput(rawCode);
    if (!normCode) return { locked: false };
    const entry = trackingLockouts[normCode];
    if (!entry) return { locked: false };
    if (entry.lockedUntil && now < entry.lockedUntil) {
      const minutesLeft = Math.max(1, Math.ceil((entry.lockedUntil - now) / 60000));
      return { locked: true, minutesLeft };
    }
    if (entry.lockedUntil && now >= entry.lockedUntil) {
      delete trackingLockouts[normCode];
      try {
        saveLockoutsFile(trackingLockouts);
      } catch {
        // ignore cleanup failure
      }
    }
    return { locked: false };
  },

  recordTrackingCodeFailure(rawCode, now = Date.now()) {
    const normCode = normalizeTrackingCodeInput(rawCode);
    if (!normCode) return { locked: false };
    const windowMs = TRACKING_CONFIG.codeLockoutDurationMs;
    const prev = trackingLockouts[normCode];
    const withinWindow = prev && now - (prev.firstFailedAt || now) <= windowMs;
    const nextCount = withinWindow ? (prev.failedCount || 0) + 1 : 1;
    const nextEntry = {
      failedCount: nextCount,
      firstFailedAt: withinWindow ? prev.firstFailedAt : now,
      lockedUntil:
        nextCount >= TRACKING_CONFIG.codeLockoutMaxFailedAttempts
          ? now + windowMs
          : null,
    };
    trackingLockouts[normCode] = nextEntry;
    for (const [k, v] of Object.entries(trackingLockouts)) {
      if (v.lockedUntil && now >= v.lockedUntil) {
        delete trackingLockouts[k];
      }
    }
    saveLockoutsFile(trackingLockouts);
    if (nextEntry.lockedUntil) {
      return {
        locked: true,
        minutesLeft: Math.ceil(TRACKING_CONFIG.codeLockoutDurationMs / 60000),
      };
    }
    return { locked: false };
  },

  clearTrackingCodeFailures(rawCode) {
    const normCode = normalizeTrackingCodeInput(rawCode);
    if (normCode && trackingLockouts[normCode]) {
      delete trackingLockouts[normCode];
      saveLockoutsFile(trackingLockouts);
    }
  },

  // Single centralized status, payment & estimate change function with state-machine & optimistic lock checks
  changeOrderStatus(
    orderIdOrCode,
    {
      orderStatus,
      paymentStatus,
      estimatedReadyAt,
      changedBy = 'staff',
      expectedVersion,
      expectedUpdatedAt,
      forceTransition = false,
    } = {}
  ) {
    const order =
      this.getOrderById(orderIdOrCode) || this.getOrderByTrackingCode(orderIdOrCode);
    if (!order) return { ok: false, notFound: true };

    const currentVersion = Number(order.version) || 1;
    if (
      expectedVersion !== undefined &&
      expectedVersion !== null &&
      Number(expectedVersion) !== currentVersion
    ) {
      return {
        ok: false,
        conflict: true,
        order,
        message:
          'This order was updated by another staff member. Refreshing latest order details.',
      };
    }
    if (
      expectedUpdatedAt &&
      order.updatedAt &&
      expectedUpdatedAt !== order.updatedAt
    ) {
      return {
        ok: false,
        conflict: true,
        order,
        message:
          'This order was updated by another staff member. Refreshing latest order details.',
      };
    }

    if (orderStatus && orderStatus !== order.orderStatus) {
      if (!TRACKING_CONFIG.orderStatuses.includes(orderStatus)) {
        return { ok: false, invalidTransition: true, message: 'Invalid order status value.' };
      }
      const allowed = TRACKING_CONFIG.orderAllowedTransitions?.[order.orderStatus] || [];
      if (!forceTransition && !allowed.includes(orderStatus)) {
        return {
          ok: false,
          invalidTransition: true,
          message: `Cannot transition order from "${order.orderStatus}" to "${orderStatus}".`,
        };
      }
    }

    if (paymentStatus && order.payment && paymentStatus !== order.payment.status) {
      if (!TRACKING_CONFIG.paymentStatuses.includes(paymentStatus)) {
        return { ok: false, invalidTransition: true, message: 'Invalid payment status value.' };
      }
      const allowedPay =
        TRACKING_CONFIG.paymentAllowedTransitions?.[order.payment.status] || [];
      if (!forceTransition && !allowedPay.includes(paymentStatus)) {
        return {
          ok: false,
          invalidTransition: true,
          message: `Cannot change payment status from "${order.payment.status}" to "${paymentStatus}".`,
        };
      }
    }

    const prevSnapshot = JSON.stringify({
      products: state.products,
      orders: state.orders,
      couponRedemptions: state.couponRedemptions,
    });

    try {
      const nowIso = new Date().toISOString();
      order.statusHistory = Array.isArray(order.statusHistory) ? order.statusHistory : [];

      if (orderStatus && orderStatus !== order.orderStatus) {
        order.orderStatus = orderStatus;
        order.statusHistory.push({
          status: orderStatus,
          changedBy,
          changedAt: nowIso,
          timestamp: nowIso,
        });
        if (orderStatus === 'Cancelled') {
          this.releaseCouponRedemptionForOrder(order.orderId, 'Order cancelled by staff', {
            skipSave: true,
          });
          this.restoreStockForOrderInMemory(order);
        }
      }

      if (paymentStatus && order.payment && order.payment.status !== paymentStatus) {
        order.payment.status = paymentStatus;
        order.statusHistory.push({
          field: 'paymentStatus',
          status: paymentStatus,
          changedBy,
          changedAt: nowIso,
          timestamp: nowIso,
        });
        if (paymentStatus === 'Failed') {
          this.releaseCouponRedemptionForOrder(order.orderId, 'Payment marked failed', {
            skipSave: true,
          });
          this.restoreStockForOrderInMemory(order);
        } else if (paymentStatus === 'Paid') {
          if (!order.stockDeducted && order.orderStatus !== 'Cancelled') {
            const reDeduct = this.deductStockForOrderInMemory(order);
            if (!reDeduct.ok) {
              Object.assign(state, JSON.parse(prevSnapshot));
              return {
                ok: false,
                outOfStock: true,
                outOfStockItems: reDeduct.outOfStockItems,
                message: 'Cannot mark Paid: item(s) sold out since payment failed.',
              };
            }
          }
          this.confirmCouponRedemptionForOrder(order.orderId, { skipSave: true });
        }
      }

      if (estimatedReadyAt !== undefined) {
        if (!estimatedReadyAt) {
          order.estimatedReadyAt = null;
        } else {
          const parsed = new Date(estimatedReadyAt);
          if (!Number.isNaN(parsed.getTime())) {
            order.estimatedReadyAt = parsed.toISOString();
          }
        }
      }

      order.version = currentVersion + 1;
      order.updatedAt = nowIso;
      saveStore(state);
      return { ok: true, order };
    } catch (err) {
      Object.assign(state, JSON.parse(prevSnapshot));
      throw err;
    }
  },

  // Backward-compatible wrapper calling the single centralized status-change helper
  updateOrderStatus(orderId, newStatus, paymentStatus, changedBy = 'staff') {
    const res = this.changeOrderStatus(orderId, {
      orderStatus: newStatus,
      paymentStatus,
      changedBy,
    });
    return res.ok ? res.order : null;
  },

  // --- DAILY COUPON PERSISTENCE & REDEMPTIONS ---
  expireStaleCouponReservations() {
    const timeoutMs =
      (Number(DAILY_COUPON_CONFIG.reservationTimeoutMinutes) || 15) * 60 * 1000;
    const now = Date.now();
    let changed = false;

    for (const red of state.couponRedemptions) {
      if (red.status !== 'reserved') continue;
      const linkedOrder = this.getOrderById(red.orderId);
      const isPaidOrConfirmed =
        linkedOrder?.payment?.status === 'Paid' ||
        linkedOrder?.orderStatus === 'Confirmed' ||
        linkedOrder?.orderStatus === 'Baking' ||
        linkedOrder?.orderStatus === 'Out for Delivery' ||
        linkedOrder?.orderStatus === 'Delivered';

      if (isPaidOrConfirmed) continue;

      const createdMs = new Date(red.createdAt).getTime();
      const isCancelled = linkedOrder?.orderStatus === 'Cancelled';
      const isFailed = linkedOrder?.payment?.status === 'Failed';
      if (isCancelled || isFailed || (!Number.isNaN(createdMs) && now - createdMs >= timeoutMs)) {
        red.status = 'released';
        red.updatedAt = new Date().toISOString();
        red.releaseReason = isCancelled
          ? 'Order cancelled'
          : isFailed
            ? 'Payment failed'
            : 'Reservation timeout';
        changed = true;
      }
    }

    if (changed) {
      saveStore(state);
    }
    return changed;
  },

  getOrCreateDailyCoupon(now = new Date()) {
    this.expireStaleCouponReservations();
    const todayNpt = getNptDateString(now);
    const existing = state.coupons.find((c) => c.date === todayNpt);
    if (existing) return existing;

    const minLim = Math.max(1, Number(DAILY_COUPON_CONFIG.minUsageLimit) || 3);
    const maxLim = Math.max(minLim, Number(DAILY_COUPON_CONFIG.maxUsageLimit) || 5);
    const usageLimit = crypto.randomInt(minLim, maxLim + 1);
    const existingCodes = new Set(state.coupons.map((c) => c.code.toUpperCase()));
    const code = generateReadableCode(existingCodes);
    const { expiresAt } = getNptBoundsIso(todayNpt);

    const newCoupon = {
      id: `cpn-${todayNpt}-${crypto.randomBytes(3).toString('hex')}`,
      code,
      date: todayNpt,
      discountType: DAILY_COUPON_CONFIG.discountType === 'fixed' ? 'fixed' : 'percent',
      discountValue: Number(DAILY_COUPON_CONFIG.discountValue) || 10,
      maxDiscount:
        DAILY_COUPON_CONFIG.maxDiscount !== null &&
        DAILY_COUPON_CONFIG.maxDiscount !== undefined
          ? Number(DAILY_COUPON_CONFIG.maxDiscount)
          : null,
      usageLimit,
      createdAt: now.toISOString(),
      expiresAt,
    };

    state.coupons.unshift(newCoupon);
    saveStore(state);
    return newCoupon;
  },

  regenerateTodayDailyCoupon(now = new Date()) {
    this.expireStaleCouponReservations();
    const todayNpt = getNptDateString(now);
    let coupon = this.getOrCreateDailyCoupon(now);
    const activeRedemptions = state.couponRedemptions.filter(
      (r) => r.couponId === coupon.id && (r.status === 'reserved' || r.status === 'confirmed')
    );

    if (activeRedemptions.length > 0) {
      return {
        ok: false,
        reason: 'Cannot regenerate today’s coupon because slots have already been reserved or used.',
      };
    }

    const existingCodes = new Set(state.coupons.map((c) => c.code.toUpperCase()));
    const minLim = Math.max(1, Number(DAILY_COUPON_CONFIG.minUsageLimit) || 3);
    const maxLim = Math.max(minLim, Number(DAILY_COUPON_CONFIG.maxUsageLimit) || 5);
    const { expiresAt } = getNptBoundsIso(todayNpt);

    const idx = state.coupons.findIndex((c) => c.id === coupon.id);
    const regenerated = {
      id: `cpn-${todayNpt}-${crypto.randomBytes(3).toString('hex')}`,
      code: generateReadableCode(existingCodes),
      date: todayNpt,
      discountType: DAILY_COUPON_CONFIG.discountType === 'fixed' ? 'fixed' : 'percent',
      discountValue: Number(DAILY_COUPON_CONFIG.discountValue) || 10,
      maxDiscount:
        DAILY_COUPON_CONFIG.maxDiscount !== null &&
        DAILY_COUPON_CONFIG.maxDiscount !== undefined
          ? Number(DAILY_COUPON_CONFIG.maxDiscount)
          : null,
      usageLimit: crypto.randomInt(minLim, maxLim + 1),
      createdAt: now.toISOString(),
      expiresAt,
    };

    if (idx > -1) {
      state.coupons[idx] = regenerated;
    } else {
      state.coupons.unshift(regenerated);
    }
    saveStore(state);
    return { ok: true, coupon: regenerated };
  },

  getCouponByCode(rawCode) {
    const clean = String(rawCode || '').trim().toUpperCase();
    if (!clean) return null;
    return state.coupons.find((c) => c.code.toUpperCase() === clean) || null;
  },

  getCouponStats(coupon) {
    this.expireStaleCouponReservations();
    const todayNpt = getNptDateString();
    const redemptions = state.couponRedemptions.filter((r) => r.couponId === coupon.id);
    const confirmedCount = redemptions.filter((r) => r.status === 'confirmed').length;
    const reservedCount = redemptions.filter((r) => r.status === 'reserved').length;
    const activeCount = confirmedCount + reservedCount;
    const remaining = Math.max(0, coupon.usageLimit - activeCount);
    const isExpired =
      coupon.date < todayNpt || Date.now() > new Date(coupon.expiresAt).getTime();

    let status = 'Active';
    if (isExpired) {
      status = 'Expired';
    } else if (remaining <= 0) {
      status = 'Fully Used';
    }

    return {
      ...coupon,
      confirmedCount,
      reservedCount,
      usedCount: activeCount,
      remaining,
      status,
    };
  },

  getDailyCouponAdminSummary() {
    const todayCoupon = this.getOrCreateDailyCoupon();
    const sorted = [...state.coupons].sort((a, b) => (a.date < b.date ? 1 : -1));
    const history = sorted.map((c) => this.getCouponStats(c));
    return {
      todayCoupon: this.getCouponStats(todayCoupon),
      history: history.slice(0, 30),
    };
  },

  hasCustomerRedeemedCoupon(couponId, customer = {}, excludeOrderId = '') {
    this.expireStaleCouponReservations();
    const { normalizedPhone, normalizedEmail } = normalizeCustomerContact(customer);
    if (!normalizedPhone && !normalizedEmail) return false;

    return state.couponRedemptions.some((r) => {
      if (r.couponId !== couponId) return false;
      if (r.status !== 'reserved' && r.status !== 'confirmed') return false;
      if (excludeOrderId && r.orderId === excludeOrderId) return false;
      const phoneMatch = Boolean(normalizedPhone && r.normalizedPhone === normalizedPhone);
      const emailMatch = Boolean(normalizedEmail && r.normalizedEmail === normalizedEmail);
      return phoneMatch || emailMatch;
    });
  },

  reserveDailyCouponSlot({
    couponId,
    orderId,
    customer = {},
    status = 'reserved',
    skipSave = false,
  }) {
    this.expireStaleCouponReservations();
    const coupon = state.coupons.find((c) => c.id === couponId);
    if (!coupon) {
      return { ok: false, error: 'This coupon code is invalid or has expired.' };
    }

    const todayNpt = getNptDateString();
    if (coupon.date !== todayNpt || Date.now() > new Date(coupon.expiresAt).getTime()) {
      return { ok: false, error: 'This coupon code is invalid or has expired.' };
    }

    const existingForOrder = state.couponRedemptions.find(
      (r) =>
        r.couponId === couponId &&
        r.orderId === orderId &&
        (r.status === 'reserved' || r.status === 'confirmed')
    );
    if (existingForOrder) {
      if (status === 'confirmed' && existingForOrder.status !== 'confirmed') {
        existingForOrder.status = 'confirmed';
        existingForOrder.updatedAt = new Date().toISOString();
        if (!skipSave) saveStore(state);
      }
      return { ok: true, redemption: existingForOrder };
    }

    if (this.hasCustomerRedeemedCoupon(couponId, customer, orderId)) {
      return {
        ok: false,
        error: 'You have already redeemed today’s daily coupon on another order.',
      };
    }

    const stats = this.getCouponStats(coupon);
    if (stats.remaining <= 0) {
      return {
        ok: false,
        error: 'All daily coupon slots have been claimed for today.',
      };
    }

    const contact = normalizeCustomerContact(customer);
    const redemption = {
      id: `red-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      couponId,
      orderId,
      customerKey: contact.customerKey,
      normalizedPhone: contact.normalizedPhone,
      normalizedEmail: contact.normalizedEmail,
      status: status === 'confirmed' ? 'confirmed' : 'reserved',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    state.couponRedemptions.unshift(redemption);
    if (!skipSave) saveStore(state);
    return { ok: true, redemption };
  },

  confirmCouponRedemptionForOrder(orderId, { skipSave = false } = {}) {
    let changed = false;
    for (const r of state.couponRedemptions) {
      if (r.orderId === orderId && r.status === 'reserved') {
        r.status = 'confirmed';
        r.updatedAt = new Date().toISOString();
        changed = true;
      }
    }
    if (changed && !skipSave) saveStore(state);
    return changed;
  },

  releaseCouponRedemptionForOrder(orderId, reason = 'Released', { skipSave = false } = {}) {
    let changed = false;
    for (const r of state.couponRedemptions) {
      if (r.orderId === orderId && (r.status === 'reserved' || r.status === 'confirmed')) {
        r.status = 'released';
        r.releaseReason = reason;
        r.updatedAt = new Date().toISOString();
        changed = true;
      }
    }
    if (changed && !skipSave) saveStore(state);
    return changed;
  },

  getCouponRedemptionByOrderId(orderId) {
    return state.couponRedemptions.find((r) => r.orderId === orderId) || null;
  },

  getCustomOrders() {
    return state.customOrders;
  },

  addCustomOrder(payload) {
    const existingIds = new Set(state.customOrders.map((c) => c.orderId));
    let cid = `BD-${crypto.randomInt(100000, 1000000)}`;
    while (existingIds.has(cid)) {
      cid = `BD-${crypto.randomInt(100000, 1000000)}`;
    }
    const nowIso = new Date().toISOString();
    const record = {
      ...payload,
      orderId: payload.orderId || cid,
      status: payload.status || 'Pending Quote',
      statusHistory: [{ status: payload.status || 'Pending Quote', changedBy: 'customer', changedAt: nowIso }],
      createdAt: payload.createdAt || nowIso,
      updatedAt: nowIso,
    };
    state.customOrders.unshift(record);
    saveStore(state);
    return record;
  },

  updateCustomOrder(orderId, updates, changedBy = 'staff') {
    const idx = state.customOrders.findIndex((o) => o.orderId === orderId);
    if (idx === -1) return null;
    const prev = state.customOrders[idx];
    const nowIso = new Date().toISOString();
    const history = Array.isArray(prev.statusHistory) ? [...prev.statusHistory] : [];
    if (updates.status && updates.status !== prev.status) {
      history.push({ status: updates.status, changedBy, changedAt: nowIso });
    }
    state.customOrders[idx] = {
      ...prev,
      ...updates,
      statusHistory: history,
      updatedAt: nowIso,
    };
    saveStore(state);
    return state.customOrders[idx];
  },

  deleteCustomOrder(orderId) {
    const idx = state.customOrders.findIndex((o) => o.orderId === orderId);
    if (idx === -1) return false;
    state.customOrders.splice(idx, 1);
    saveStore(state);
    return true;
  },

  getMessages() {
    return state.messages;
  },

  addMessage(payload) {
    const msg = {
      id: `MSG-${Date.now()}`,
      enquiryId: payload.enquiryId || `ENQ-${crypto.randomInt(10000, 100000)}`,
      name: String(payload.name || '').trim(),
      phone: String(payload.phone || '').trim(),
      email: String(payload.email || '').trim(),
      subject: String(payload.subject || 'General Question').trim(),
      message: String(payload.message || '').trim(),
      isRead: false,
      createdAt: new Date().toISOString(),
    };
    state.messages.unshift(msg);
    saveStore(state);
    return msg;
  },

  updateMessageRead(id, isRead) {
    const msg = state.messages.find((m) => m.id === id);
    if (!msg) return null;
    msg.isRead = Boolean(isRead);
    saveStore(state);
    return msg;
  },

  deleteMessage(id) {
    const idx = state.messages.findIndex((m) => m.id === id);
    if (idx === -1) return false;
    state.messages.splice(idx, 1);
    saveStore(state);
    return true;
  },

  getShopFreshConfig() {
    return state.shopFreshConfig || { ...INITIAL_SHOP_FRESH_CONFIG };
  },

  updateShopFreshConfig(updates) {
    state.shopFreshConfig = {
      ...(state.shopFreshConfig || INITIAL_SHOP_FRESH_CONFIG),
      ...updates,
    };
    saveStore(state);
    return state.shopFreshConfig;
  },

  resetShopFreshConfig() {
    state.shopFreshConfig = { ...INITIAL_SHOP_FRESH_CONFIG };
    saveStore(state);
    return state.shopFreshConfig;
  },
};
