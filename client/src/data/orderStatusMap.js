export const ADMIN_ORDER_STATUSES = [
  'Placed',
  'Confirmed',
  'Baking',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
]

export const ORDER_TRACKING_STEPS = [
  { id: 1, status: 'Placed', key: 'placed', label: 'Order Placed' },
  { id: 2, status: 'Confirmed', key: 'confirmed', label: 'Confirmed' },
  { id: 3, status: 'Baking', key: 'preparing', label: 'Preparing' },
  { id: 4, status: 'Out for Delivery', key: 'dispatch', label: 'Ready / Out for Delivery' },
  { id: 5, status: 'Delivered', key: 'delivered', label: 'Delivered' },
]

const STATUS_TO_STEP = {
  placed: 1,
  confirmed: 2,
  baking: 3,
  preparing: 3,
  'out for delivery': 4,
  'ready for pickup': 4,
  ready: 4,
  delivered: 5,
  completed: 5,
  cancelled: -1,
}

export function getOrderTrackingSteps(fulfillmentType) {
  if (fulfillmentType === 'pickup') {
    return ORDER_TRACKING_STEPS.map((step) =>
      step.id === 4 ? { ...step, label: 'Ready for Pickup' } : step
    )
  }
  return ORDER_TRACKING_STEPS
}

export function mapOrderStatusToStep(status) {
  if (!status) return 1
  const normalized = String(status).trim().toLowerCase()
  return STATUS_TO_STEP[normalized] ?? 1
}

export function isTerminalOrderStatus(status) {
  const normalized = String(status || '').trim().toLowerCase()
  return normalized === 'delivered' || normalized === 'cancelled' || normalized === 'completed'
}

export function extractStepTimestamps(order) {
  const timestamps = {}
  if (!order) return timestamps

  if (order.createdAt) {
    timestamps[1] = order.createdAt
  }

  const history = Array.isArray(order.statusHistory) ? order.statusHistory : []
  for (const entry of history) {
    if (!entry) continue
    if (entry.field && entry.field !== 'orderStatus') continue
    const targetStatus = entry.to || entry.status
    const stepId = mapOrderStatusToStep(targetStatus)
    const ts = entry.changedAt || entry.timestamp || entry.at
    if (stepId > 0 && ts) {
      timestamps[stepId] = ts
    }
  }

  // Fallback for current active step if server recorded updatedAt without statusHistory
  const currentStep = mapOrderStatusToStep(order.orderStatus)
  if (currentStep > 1 && !timestamps[currentStep] && order.updatedAt) {
    timestamps[currentStep] = order.updatedAt
  }

  return timestamps
}
