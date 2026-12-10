/**
 * Centralized configuration for Baker's Den Daily Coupon system.
 * Change discount type, value, cap, slot limits, or reservation timeout here.
 */
export const DAILY_COUPON_CONFIG = {
  prefix: 'BAKE',
  timezone: 'Asia/Kathmandu',
  discountType: 'percent', // 'percent' | 'fixed'
  discountValue: 10,       // 10% off when 'percent', or flat ₹ amount when 'fixed'
  maxDiscount: null,       // Optional max discount cap in ₹ for percentage coupons (e.g. 500 or null)
  minSubtotal: 0,          // Minimum item subtotal required (0 = applies to any order)
  minUsageLimit: 3,        // Random daily slot minimum (inclusive)
  maxUsageLimit: 5,        // Random daily slot maximum (inclusive)
  reservationTimeoutMinutes: 15, // Auto-release unpaid online payment reservations after 15 mins
};
