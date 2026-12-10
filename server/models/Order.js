import mongoose from 'mongoose';

const orderItemSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    category: { type: String, default: 'Bakery' },
    weight: { type: String, default: '' },
    image: { type: String, default: '' },
    price: { type: Number, required: true },
    quantity: { type: Number, required: true, min: 1, max: 10 },
    lineTotal: { type: Number, required: true },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderId: { type: String, required: true, unique: true, index: true },
    trackingId: { type: String, unique: true, sparse: true, index: true },
    idempotencyKey: { type: String, index: true },
    items: { type: [orderItemSchema], required: true },
    customer: {
      name: { type: String, required: true },
      phone: { type: String, required: true, index: true },
      email: { type: String, required: true },
    },
    delivery: {
      method: { type: String, enum: ['delivery', 'pickup'], required: true },
      addressLine1: { type: String, default: '' },
      addressLine2: { type: String, default: '' },
      city: { type: String, default: '' },
      area: { type: String, default: '' },
      postalCode: { type: String, default: '' },
      notes: { type: String, default: '' },
      date: { type: String, required: true },
      slot: { type: String, required: true },
    },
    gift: {
      isGift: { type: Boolean, default: false },
      recipientName: { type: String, default: '' },
      message: { type: String, default: '' },
      hidePrices: { type: Boolean, default: false },
    },
    payment: {
      method: { type: String, enum: ['cod', 'upi', 'card'], required: true },
      provider: { type: String, enum: ['cod', 'razorpay', 'demo'], default: 'cod' },
      status: {
        type: String,
        enum: ['Pending Payment', 'Pay at Handover', 'Paid', 'Failed'],
        default: 'Pending Payment',
      },
      gatewayOrderId: { type: String, default: '' },
      transactionId: { type: String, default: '' },
    },
    couponCode: { type: String, default: '' },
    discountAmount: { type: Number, default: 0 },
    coupon: {
      code: { type: String, default: '' },
      discountAmount: { type: Number, default: 0 },
    },
    totals: {
      subtotal: { type: Number, required: true },
      deliveryFee: { type: Number, required: true },
      discount: { type: Number, required: true },
      tax: { type: Number, required: true },
      grandTotal: { type: Number, required: true },
    },
    orderStatus: {
      type: String,
      enum: ['Placed', 'Confirmed', 'Baking', 'Out for Delivery', 'Delivered', 'Cancelled'],
      default: 'Placed',
    },
    statusHistory: [
      {
        status: { type: String, required: true },
        timestamp: { type: Date, default: Date.now },
        note: { type: String, default: '' },
      },
    ],
  },
  { timestamps: true }
);

export default mongoose.model('Order', orderSchema);
