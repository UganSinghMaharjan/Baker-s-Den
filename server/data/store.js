import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import mongoose from 'mongoose';
import { fileURLToPath } from 'url';
import connectDB from '../config/db.js';
import { TRACKING_CONFIG } from '../config/trackingConfig.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const isServerlessRuntime = Boolean(
  process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.NOW_REGION
);
const seedDbFilePath = path.join(__dirname, 'db.json');
const writableDataDir = isServerlessRuntime ? '/tmp/bakersden-data' : __dirname;
const dbFilePath = isServerlessRuntime
  ? path.join(writableDataDir, 'db.json')
  : seedDbFilePath;
const lockoutsFilePath = path.join(writableDataDir, 'tracking-lockouts.json');
const backupsDirPath = path.join(__dirname, 'backups');
const MAX_STARTUP_BACKUPS = 5;

const storeSnapshotSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    revision: { type: Number, default: 1 },
    state: { type: mongoose.Schema.Types.Mixed, required: true },
    lockouts: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

const StoreSnapshot =
  mongoose.models.StoreSnapshot || mongoose.model('StoreSnapshot', storeSnapshotSchema);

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

// In-process async mutex queue + revision-guarded MongoDB sync for multi-instance serverless safety
let storeQueue = Promise.resolve();
let mongoLoaded = false;
let loadedRevision = 1;
let storeDirty = false;
let lockoutsDirty = false;

async function syncFromRemote({ checkRemote = false } = {}) {
  if (!process.env.MONGO_URI) {
    mongoLoaded = true;
    return;
  }
  const connected = await connectDB();
  if (!connected) {
    mongoLoaded = true;
    return;
  }

  if (mongoLoaded && checkRemote) {
    const meta = await StoreSnapshot.findOne(
      { key: 'bakersden_store' },
      { revision: 1 }
    ).lean();
    const remoteRev = Number(meta?.revision) || 1;
    if (meta && remoteRev === loadedRevision) {
      return;
    }
  }

  const doc = await StoreSnapshot.findOne({ key: 'bakersden_store' }).lean();
  if (doc?.state && typeof doc.state === 'object') {
    Object.assign(state, doc.state);
    if (doc.lockouts && typeof doc.lockouts === 'object') {
      trackingLockouts = doc.lockouts;
    }
    loadedRevision = Number(doc.revision) || 1;
  } else {
    const created = await StoreSnapshot.findOneAndUpdate(
      { key: 'bakersden_store' },
      { $setOnInsert: { key: 'bakersden_store', revision: 1, state, lockouts: trackingLockouts } },
      { upsert: true, new: true }
    ).lean();
    if (created?.state && typeof created.state === 'object') {
      Object.assign(state, created.state);
      loadedRevision = Number(created.revision) || 1;
    }
  }
  mongoLoaded = true;
}

async function flushRemoteStoreIfNeeded() {
  if (!storeDirty && !lockoutsDirty) return;
  if (!process.env.MONGO_URI) {
    storeDirty = false;
    lockoutsDirty = false;
    return;
  }
  const connected = await connectDB();
  if (!connected) return;

  const updated = await StoreSnapshot.findOneAndUpdate(
    { key: 'bakersden_store', revision: loadedRevision },
    { $set: { state, lockouts: trackingLockouts }, $inc: { revision: 1 } },
    { new: true }
  ).lean();

  if (!updated) {
    await syncFromRemote({ checkRemote: false });
    const err = new Error('Concurrent storefront update detected; please retry.');
    err.status = 409;
    err.code = 'CONCURRENT_STORE_UPDATE';
    throw err;
  }

  loadedRevision = Number(updated.revision) || loadedRevision + 1;
  storeDirty = false;
  lockoutsDirty = false;
}

export function withStoreLock(fn) {
  const execute = async () => {
    await syncFromRemote({ checkRemote: true });
    const res = await fn();
    await flushRemoteStoreIfNeeded();
    return res;
  };
  const run = storeQueue.then(execute, execute);
  storeQueue = run.catch(() => {});
  return run;
}

export function getNptDateString(dateObj = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kathmandu',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(dateObj);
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
    totals: {
      subtotal: 2430,
      deliveryFee: 0,
      discount: 0,
      tax: 122,
      grandTotal: 2552,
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
  lockoutsDirty = true;
  fs.mkdirSync(writableDataDir, { recursive: true });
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
    if (!isServerlessRuntime) {
      throw new Error(`Could not persist tracking lockouts: ${err.message}`);
    }
  }
}

function parseStorePayload(raw) {
  const parsed = JSON.parse(raw);
  return {
    products: Array.isArray(parsed.products) ? parsed.products : INITIAL_PRODUCTS,
    orders: Array.isArray(parsed.orders) ? parsed.orders : INITIAL_ORDERS,
    customOrders: Array.isArray(parsed.customOrders)
      ? parsed.customOrders
      : INITIAL_CUSTOM_ORDERS,
    messages: Array.isArray(parsed.messages) ? parsed.messages : INITIAL_MESSAGES,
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
}

function loadStore() {
  const readSourcePath = fs.existsSync(dbFilePath)
    ? dbFilePath
    : fs.existsSync(seedDbFilePath)
      ? seedDbFilePath
      : null;

  if (readSourcePath) {
    try {
      const raw = fs.readFileSync(readSourcePath, 'utf8');
      if (!isServerlessRuntime) {
        createStartupBackupIfNeeded(raw);
      }
      const parsed = parseStorePayload(raw);
      if (isServerlessRuntime && readSourcePath !== dbFilePath) {
        saveStore(parsed);
      }
      return parsed;
    } catch {
      // Fall back to default if db.json is corrupted
    }
  }
  const initial = {
    products: INITIAL_PRODUCTS,
    orders: INITIAL_ORDERS,
    customOrders: INITIAL_CUSTOM_ORDERS,
    messages: INITIAL_MESSAGES,
    trackingLockouts: {},
    shopFreshConfig: { ...INITIAL_SHOP_FRESH_CONFIG },
    orderSequence: 20260015,
  };
  saveStore(initial);
  return initial;
}

function saveStore(data) {
  storeDirty = true;
  fs.mkdirSync(writableDataDir, { recursive: true });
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
    if (!isServerlessRuntime) {
      throw new Error(`Failed to persist db.json atomically: ${err.message}`);
    }
  }
}

let trackingLockouts = loadLockoutsFile();
const state = loadStore();
storeDirty = false;
lockoutsDirty = false;

export const store = {
  async ensureLoaded(options = {}) {
    try {
      await syncFromRemote({ checkRemote: Boolean(options.checkRemote) });
    } catch (err) {
      console.warn('Remote store hydration skipped:', err.message);
    }
  },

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

  commitCheckoutOrder({ newOrder }) {
    const prevSnapshot = JSON.stringify({
      products: state.products,
      orders: state.orders,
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
