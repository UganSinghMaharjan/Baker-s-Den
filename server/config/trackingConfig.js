export const TRACKING_CONFIG = {
  // Public tracking details (items, amounts, timeline, masked info) stop showing this many days after delivery
  retentionDaysAfterDelivery: 30,

  // Rate limits & lockouts for public tracking and invoice endpoints
  ipWindowMs: 60 * 1000,
  ipMaxAttempts: 10,
  codeLockoutMaxFailedAttempts: 5,
  codeLockoutDurationMs: 15 * 60 * 1000,

  // Central list of order & payment statuses across admin + customer Stepper
  orderStatuses: [
    'Placed',
    'Confirmed',
    'Baking',
    'Out for Delivery',
    'Delivered',
    'Cancelled',
  ],
  paymentStatuses: [
    'Pending Payment',
    'Pay at Handover',
    'Paid',
    'Failed',
  ],

  // Allowed state-machine transitions for orderStatus (same-status allowed as no-op)
  orderAllowedTransitions: {
    Placed: ['Confirmed', 'Baking', 'Out for Delivery', 'Delivered', 'Cancelled'],
    Confirmed: ['Baking', 'Out for Delivery', 'Delivered', 'Cancelled'],
    Baking: ['Out for Delivery', 'Delivered', 'Cancelled'],
    'Out for Delivery': ['Delivered', 'Cancelled'],
    Delivered: [],
    Cancelled: [],
  },

  // Staff reversal allowed across payment states
  paymentAllowedTransitions: {
    'Pending Payment': ['Pay at Handover', 'Paid', 'Failed'],
    'Pay at Handover': ['Pending Payment', 'Paid', 'Failed'],
    Paid: ['Failed', 'Pending Payment', 'Pay at Handover'],
    Failed: ['Pending Payment', 'Pay at Handover', 'Paid'],
  },

  // Fallback behavior for pickup/custom orders with < 4 phone digits on record
  allowTrackingWithoutPhone: false,
};
