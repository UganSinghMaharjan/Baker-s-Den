import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbFilePath = path.join(__dirname, 'db.json');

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
      phone: '+91 98204 44190',
      email: 'clara.m@designersguild.com',
    },
    delivery: {
      method: 'delivery',
      addressLine1: '14 Carmichael Road',
      addressLine2: 'Suite 4B',
      city: 'Mumbai',
      area: 'Pedder Road',
      postalCode: '400026',
      notes: 'Leave with concierge desk',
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
      phone: '+91 98112 33490',
      email: 'rohan.k@ateliermail.in',
    },
    delivery: {
      method: 'pickup',
      addressLine1: '',
      addressLine2: '',
      city: 'Mumbai',
      area: 'Pedder Road',
      postalCode: '400026',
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
      phone: '+91 98201 77420',
      email: 'ananya.s@mumbaiart.org',
      address: '14 Carmichael Road, Pedder Road, Mumbai 400026',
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
    phone: '+91 98330 11223',
    email: 'devika.sharma@weddinghouse.in',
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
    phone: '+91 98209 55110',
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

function loadStore() {
  if (fs.existsSync(dbFilePath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(dbFilePath, 'utf8'));
      return {
        products: Array.isArray(parsed.products) ? parsed.products : INITIAL_PRODUCTS,
        orders: Array.isArray(parsed.orders) ? parsed.orders : INITIAL_ORDERS,
        customOrders: Array.isArray(parsed.customOrders)
          ? parsed.customOrders
          : INITIAL_CUSTOM_ORDERS,
        messages: Array.isArray(parsed.messages) ? parsed.messages : INITIAL_MESSAGES,
        shopFreshConfig:
          parsed.shopFreshConfig && typeof parsed.shopFreshConfig === 'object'
            ? { ...INITIAL_SHOP_FRESH_CONFIG, ...parsed.shopFreshConfig }
            : { ...INITIAL_SHOP_FRESH_CONFIG },
        orderSequence: Number(parsed.orderSequence) || 20260015,
      };
    } catch {
      // Fall back to default
    }
  }
  const initial = {
    products: INITIAL_PRODUCTS,
    orders: INITIAL_ORDERS,
    customOrders: INITIAL_CUSTOM_ORDERS,
    messages: INITIAL_MESSAGES,
    shopFreshConfig: { ...INITIAL_SHOP_FRESH_CONFIG },
    orderSequence: 20260015,
  };
  saveStore(initial);
  return initial;
}

function saveStore(data) {
  try {
    fs.mkdirSync(__dirname, { recursive: true });
    fs.writeFileSync(dbFilePath, JSON.stringify(data, null, 2), 'utf8');
  } catch (err) {
    console.warn('Could not persist db.json:', err.message);
  }
}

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
    const clean = String(orderId || '').trim().toUpperCase();
    return state.orders.find((o) => o.orderId.toUpperCase() === clean) || null;
  },

  nextOrderId() {
    state.orderSequence += 1;
    saveStore(state);
    return `BD-${state.orderSequence}`;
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

  updateOrderStatus(orderId, newStatus, paymentStatus) {
    const order = this.getOrderById(orderId);
    if (!order) return null;
    if (newStatus) {
      order.orderStatus = newStatus;
      order.statusHistory = order.statusHistory || [];
      order.statusHistory.push({
        status: newStatus,
        timestamp: new Date().toISOString(),
        note: `Status updated to "${newStatus}" by Baker's Den staff.`,
      });
    }
    if (paymentStatus && order.payment) {
      order.payment.status = paymentStatus;
    }
    saveStore(state);
    return order;
  },

  getCustomOrders() {
    return state.customOrders;
  },

  addCustomOrder(payload) {
    const record = {
      ...payload,
      orderId: payload.orderId || `BD-${Math.floor(100000 + Math.random() * 900000)}`,
      status: payload.status || 'Pending Quote',
      createdAt: payload.createdAt || new Date().toISOString(),
    };
    state.customOrders.unshift(record);
    saveStore(state);
    return record;
  },

  updateCustomOrder(orderId, updates) {
    const idx = state.customOrders.findIndex((o) => o.orderId === orderId);
    if (idx === -1) return null;
    state.customOrders[idx] = { ...state.customOrders[idx], ...updates };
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
      enquiryId: payload.enquiryId || `ENQ-${Math.floor(10000 + Math.random() * 90000)}`,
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
