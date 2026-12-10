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

  // Fallback behavior for pickup/custom orders with < 4 phone digits on record
  allowTrackingWithoutPhone: false,
};
