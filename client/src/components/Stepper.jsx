const DEFAULT_STEPS = [
  { id: 1, key: 'details', label: 'Details' },
  { id: 2, key: 'delivery', label: 'Delivery' },
  { id: 3, key: 'payment', label: 'Payment' },
  { id: 4, key: 'review', label: 'Review' },
]

function formatStepTimestamp(ts) {
  if (!ts) return ''
  try {
    return new Date(ts).toLocaleString('en-IN', {
      timeZone: 'Asia/Kathmandu',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return ''
  }
}

export default function Stepper({
  currentStep,
  maxCompletedStep = 0,
  onStepSelect,
  steps = DEFAULT_STEPS,
  ariaLabel = 'Checkout Progress',
  interactive = true,
  verticalOnMobile = false,
  timestamps = {},
  isCancelled = false,
}) {
  const listLayoutClass = verticalOnMobile
    ? `flex flex-col md:grid gap-2.5 md:gap-3`
    : 'grid grid-cols-4 gap-1 sm:gap-3'

  const gridStyle = verticalOnMobile
    ? { gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }
    : undefined

  return (
    <nav aria-label={ariaLabel} className="atelier-card p-3.5 sm:p-5 mb-6">
      {isCancelled && (
        <div
          role="status"
          className="mb-4 px-4 py-3 rounded-2xl border flex items-center gap-3 text-xs font-semibold"
          style={{
            backgroundColor: '#fdf2f2',
            borderColor: '#f1c4c4',
            color: 'var(--error-color)',
          }}
        >
          <span
            className="w-6 h-6 rounded-full flex items-center justify-center text-white font-bold shrink-0"
            style={{ backgroundColor: 'var(--error-color)' }}
            aria-hidden="true"
          >
            ✕
          </span>
          <span>
            This order has been cancelled. If you believe this was a mistake, please contact our
            bakery desk.
          </span>
        </div>
      )}

      <ol className={listLayoutClass} style={gridStyle}>
        {steps.map((step, index) => {
          const isFinalComplete =
            !interactive && !isCancelled && step.id === steps.length && currentStep >= steps.length
          const isCurrent = !isCancelled && !isFinalComplete && currentStep === step.id
          const isCompleted =
            !isCancelled && (isFinalComplete || step.id < currentStep || step.id <= maxCompletedStep)
          const isClickable =
            interactive && step.id <= Math.max(currentStep, maxCompletedStep + 1)
          const stepTime = formatStepTimestamp(timestamps?.[step.id])

          const cardClassName = verticalOnMobile
            ? 'w-full min-h-[52px] md:min-h-[68px] flex flex-row md:flex-col items-center md:items-start justify-start gap-3 md:gap-1.5 px-3.5 py-2.5 md:p-3 rounded-2xl border text-left transition-all'
            : `w-full min-h-[58px] sm:min-h-[44px] flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-1 sm:gap-2.5 px-1 py-2 sm:px-3.5 sm:py-2.5 rounded-2xl border text-center sm:text-left transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8c5338] ${
                isClickable ? 'cursor-pointer' : 'cursor-not-allowed opacity-50'
              }`

          const cardStyle = {
            backgroundColor: isCurrent
              ? 'var(--bg-card-selected)'
              : isCompleted
                ? 'var(--bg-pill)'
                : 'var(--bg-card)',
            borderColor: isCurrent
              ? 'var(--border-selected)'
              : isCompleted
                ? '#e5c9b8'
                : 'var(--border-light)',
            borderWidth: isCurrent ? '1.5px' : '1px',
            opacity: interactive && !isClickable ? 0.5 : isCancelled ? 0.65 : 1,
          }

          const content = (
            <>
              <span
                className="w-6 h-6 sm:w-7 sm:h-7 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: isCurrent
                    ? 'var(--accent-brown)'
                    : isCompleted
                      ? 'var(--accent-terracotta)'
                      : '#efe0d6',
                  color:
                    isCurrent || isCompleted ? 'var(--text-on-dark)' : 'var(--text-secondary)',
                }}
                aria-hidden="true"
              >
                {isCompleted && !isCurrent ? '✓' : `0${index + 1}`}
              </span>
              <div className="min-w-0 flex-1">
                <span
                  className={`block font-bold leading-tight ${
                    verticalOnMobile ? 'text-xs' : 'text-[10px] sm:text-xs'
                  }`}
                  style={{
                    color: isCurrent ? 'var(--text-primary)' : 'var(--text-secondary)',
                  }}
                >
                  {step.label}
                </span>
                {verticalOnMobile && stepTime && (isCompleted || isCurrent) && (
                  <span
                    className="block text-[10px] mt-0.5 leading-tight"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {stepTime}
                  </span>
                )}
              </div>
            </>
          )

          return (
            <li key={step.key || step.id} className="flex items-stretch">
              {interactive ? (
                <button
                  type="button"
                  disabled={!isClickable}
                  onClick={() => isClickable && onStepSelect?.(step.id)}
                  aria-current={isCurrent ? 'step' : undefined}
                  className={cardClassName}
                  style={cardStyle}
                >
                  {content}
                </button>
              ) : (
                <div
                  aria-current={isCurrent ? 'step' : undefined}
                  className={cardClassName}
                  style={cardStyle}
                >
                  {content}
                </div>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
