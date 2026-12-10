export const BRAND_CONTACT = {
  phoneDisplay: '01-4511886, 01-4516560',
  phoneHref: 'tel:+97714511886',
  whatsappNumber: '97714511886',
  whatsappHref:
    'https://wa.me/97714511886?text=Hello%20Baker%27s%20Den%20Atelier!%20I%20have%20an%20enquiry.',
  email: 'concierge@bakersden.atelier',
  emailHref: 'mailto:concierge@bakersden.atelier',
  address: 'Baluwatar, Kathmandu, Nepal',
  directionsHref:
    'https://www.google.com/maps/search/?api=1&query=Baluwatar+Kathmandu+Nepal',
}

export const ABOUT_VALUES = [
  {
    id: 'fresh-daily',
    icon: '☀',
    title: 'Fresh Daily',
    description:
      'Every sourdough boule, laminated croissant, and heirloom sponge is baked fresh each morning—never frozen or held overnight.',
  },
  {
    id: 'quality-ingredients',
    icon: '🌾',
    title: 'Quality Ingredients',
    description:
      'We mill organic stoneground Emmer and Sharbati wheat, churn grass-fed cultured butter, and source single-origin Valrhona cacao.',
  },
  {
    id: 'made-with-love',
    icon: '♥',
    title: 'Made With Love',
    description:
      'From 48-hour slow-proofed doughs to hand-simmered orchard fruit compotes, patience and human craft guide every batch.',
  },
  {
    id: 'custom-creations',
    icon: '✦',
    title: 'Custom Creations',
    description:
      'Our Bespoke Cake Atelier brings vintage Lambeth piping, botanical palettes, and tailored dietary adaptations to your table.',
  },
]

export const BAKERS_TEAM = [
  {
    id: 'baker-1',
    name: 'Aarav Mehta',
    role: 'Founder & Head Viennoiserie Chef',
    bio: 'Trained in Lyon, Aarav oversees our 36-hour wild-levain fermentation and laminated pastry program.',
    image: '/team/baker-1.jpg',
  },
  {
    id: 'baker-2',
    name: 'Meera Krishnan',
    role: 'Lead Cake Architect & Lambeth Specialist',
    bio: 'Meera crafts our bespoke tiered confections using botanical reductions and silky Swiss meringue buttercream.',
    image: '/team/baker-2.jpg',
  },
  {
    id: 'baker-3',
    name: 'Kabir Deshmukh',
    role: 'Master Boulanger & Grain Miller',
    bio: 'Kabir partners directly with heritage farms to stone-mill ancient grains for our daily hearth loaves.',
    image: '/team/baker-3.jpg',
  },
]

export const NUMBERS_STRIP = [
  { id: 'years', value: '8+', label: 'Years Baking' },
  { id: 'customers', value: '14,500+', label: 'Happy Customers' },
  { id: 'cakes', value: '6,200+', label: 'Cakes Delivered' },
  { id: 'flavours', value: '32', label: 'Heirloom Flavours' },
]

export const BAKING_PROCESS = [
  {
    step: '01',
    title: 'Choose',
    description:
      'Select a daily oven drop from our Shop or configure your silhouette, crumb, and fillings in the Custom Cake Atelier.',
  },
  {
    step: '02',
    title: 'Bake',
    description:
      'We slow-bake your sponge with stoneground heritage flour, cultured butter, and organic farm-fresh dairy or vegan alternatives.',
  },
  {
    step: '03',
    title: 'Decorate',
    description:
      'Each cake is layered with botanical fruit compotes, crumb-coated in Swiss meringue, and hand-piped to order.',
  },
  {
    step: '04',
    title: 'Deliver',
    description:
      'Collect directly from our Baluwatar, Kathmandu studio or receive your cake via our temperature-controlled chilled van.',
  },
]

export const TESTIMONIALS = [
  {
    id: 'rev-1',
    name: 'Ananya Singhania',
    occasion: 'Anniversary Heart Lambeth Cake',
    rating: 5,
    quote:
      'The 6" Heart Lambeth with Tahitian Vanilla Bean and Wild Strawberry Compote was breathtaking. Not overly sweet, and the buttercream was pure silk.',
  },
  {
    id: 'rev-2',
    name: 'Rohan & Devika Kapoor',
    occasion: 'Wedding Tasting Box & Tiered Cake',
    rating: 5,
    quote:
      'From the 6-flavor wedding tasting flight to the final three-tier pistachio and rose centerpiece, Baker’s Den made our reception unforgettable.',
  },
  {
    id: 'rev-3',
    name: 'Siddharth Rao',
    occasion: 'Weekly Sourdough & Croissant Patron',
    rating: 5,
    quote:
      'Their 08:30 morning bake drop is a weekend ritual in our home. The country sourdough boule and hazelnut pain au chocolat rival any Parisian bakery.',
  },
]

export const CONTACT_SUBJECTS = [
  'General Question',
  'Order Help',
  'Custom Cake Enquiry',
  'Feedback',
  'Bulk/Event Order',
]

// dayIndex matches JavaScript Date.prototype.getDay() (0 = Sunday ... 6 = Saturday)
export const OPENING_HOURS = [
  {
    day: 'Monday',
    dayIndex: 1,
    hoursText: '6:00 AM – 8:00 PM',
    isOpen: true,
    openMin: 6 * 60,
    closeMin: 20 * 60,
  },
  {
    day: 'Tuesday',
    dayIndex: 2,
    hoursText: '6:00 AM – 8:00 PM',
    isOpen: true,
    openMin: 6 * 60,
    closeMin: 20 * 60,
  },
  {
    day: 'Wednesday',
    dayIndex: 3,
    hoursText: '6:00 AM – 8:00 PM',
    isOpen: true,
    openMin: 6 * 60,
    closeMin: 20 * 60,
  },
  {
    day: 'Thursday',
    dayIndex: 4,
    hoursText: '6:00 AM – 8:00 PM',
    isOpen: true,
    openMin: 6 * 60,
    closeMin: 20 * 60,
  },
  {
    day: 'Friday',
    dayIndex: 5,
    hoursText: '6:00 AM – 8:00 PM',
    isOpen: true,
    openMin: 6 * 60,
    closeMin: 20 * 60,
  },
  {
    day: 'Saturday',
    dayIndex: 6,
    hoursText: '6:00 AM – 8:00 PM',
    isOpen: true,
    openMin: 6 * 60,
    closeMin: 20 * 60,
  },
  {
    day: 'Sunday',
    dayIndex: 0,
    hoursText: '6:00 AM – 8:00 PM',
    isOpen: true,
    openMin: 6 * 60,
    closeMin: 20 * 60,
  },
]

export const CONTACT_FAQS = [
  {
    id: 'faq-delivery',
    question: 'What areas do you cover for chilled van delivery?',
    answer:
      'Our temperature-controlled chilled van delivers across Kathmandu Valley (Baluwatar, Maharajgunj, Lazimpat, Jhamsikhel, Patan, and surrounding areas). Studio pickup is also available at our Baluwatar, Kathmandu boutique.',
  },
  {
    id: 'faq-lead-time',
    question: 'How far in advance should I reserve a custom cake?',
    answer:
      'Every bespoke cake undergoes 48-hour slow proofing, sponge resting, and chilled Swiss meringue stabilization. We require a minimum of 3 days notice for custom cakes and 14 days for multi-tier wedding creations.',
  },
  {
    id: 'faq-payments',
    question: 'What payment methods do you accept?',
    answer:
      'We accept eSewa, Fonepay QR, Khalti, ConnectIPS, all Nepal Mobile Banking QR scans, major credit/debit cards, and Cash on Delivery / Pay at Pickup.',
  },
  {
    id: 'faq-allergies',
    question: 'Can you accommodate eggless, vegan, gluten-free, or nut-free requests?',
    answer:
      'Yes! Many of our ready-made and custom sponges are available in 100% eggless, vegan, refined sugar-free, and gluten-free formulations. Please note that our kitchen handles tree nuts and stoneground wheat.',
  },
  {
    id: 'faq-cancellations',
    question: 'What is your rescheduling or cancellation policy?',
    answer:
      'Orders can be rescheduled or canceled for a full refund up to 72 hours prior to your scheduled handover date. Within 72 hours, ingredients are already in fermentation and prep.',
  },
  {
    id: 'faq-bulk',
    question: 'Do you take bulk corporate or celebratory gifting orders?',
    answer:
      'Absolutely. We curate custom-ribboned praline hampers, tasting boxes, and pastry platters for corporate milestones, baby announcements, and wedding favors. Select "Bulk/Event Order" in the contact form above.',
  },
]

