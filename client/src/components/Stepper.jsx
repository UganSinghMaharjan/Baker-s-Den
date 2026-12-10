const STEPS = [
  { id: 1, key: 'details', label: 'Details' },
  { id: 2, key: 'delivery', label: 'Delivery' },
  { id: 3, key: 'payment', label: 'Payment' },
  { id: 4, key: 'review', label: 'Review' },
]

export default function Stepper({ currentStep, maxCompletedStep, onStepSelect }) {
  return (
    <nav aria-label="Checkout Progress" className="atelier-card p-3.5 sm:p-5 mb-6">
      <ol className="grid grid-cols-4 gap-1 sm:gap-3">
        {STEPS.map((step, index) => {
          const isCurrent = currentStep === step.id
          const isCompleted = step.id < currentStep || step.id <= maxCompletedStep
          const isClickable = step.id <= Math.max(currentStep, maxCompletedStep + 1)

          return (
            <li key={step.key} className="flex items-center">
              <button
                type="button"
                disabled={!isClickable}
                onClick={() => isClickable && onStepSelect(step.id)}
                aria-current={isCurrent ? 'step' : undefined}
                className={`w-full min-h-[58px] sm:min-h-[44px] flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-1 sm:gap-2.5 px-1 py-2 sm:px-3.5 sm:py-2.5 rounded-2xl border text-center sm:text-left transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8c5338] ${
                  isClickable ? 'cursor-pointer' : 'cursor-not-allowed opacity-50'
                }`}
                style={{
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
                }}
              >
                <span
                  className="w-6 h-6 sm:w-7 sm:h-7 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: isCurrent
                      ? 'var(--accent-brown)'
                      : isCompleted
                        ? 'var(--accent-terracotta)'
                        : '#efe0d6',
                    color: isCurrent || isCompleted ? 'var(--text-on-dark)' : 'var(--text-secondary)',
                  }}
                  aria-hidden="true"
                >
                  {isCompleted && !isCurrent ? '✓' : `0${index + 1}`}
                </span>
                <div className="min-w-0">
                  <span
                    className="block text-[10px] sm:text-xs font-bold leading-tight"
                    style={{
                      color: isCurrent ? 'var(--text-primary)' : 'var(--text-secondary)',
                    }}
                  >
                    {step.label}
                  </span>
                </div>
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
