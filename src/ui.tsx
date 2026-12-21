import { isValidElement, type ReactNode, useId } from 'react'
import { CUSTOMER_STATUS_LABEL, CUSTOMER_STEPS, type CustomerStatus } from './domain/order-view.ts'

export const LINE_URL = 'https://line.me/R/ti/p/@dragonflyuas'

export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString('zh-TW', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
export const date = (iso: string) => new Date(iso).toLocaleDateString('sv-SE')

export function Field({
  label,
  hint,
  error,
  optional,
  children,
  className = '',
}: {
  label: string
  hint?: ReactNode
  error?: string
  optional?: boolean
  children: ReactNode
  className?: string
}) {
  const id = useId()
  // 單一原生輸入框用 <label> 包起來就有名稱；選項按鈕組不能這樣包（點標題會按到第一個選項），改用 group 加 aria-labelledby
  const Tag = isValidElement(children) && ['input', 'textarea', 'select'].includes(children.type as string) ? 'label' : 'div'
  return (
    <Tag className={`block ${className}`} {...(Tag === 'div' && { role: 'group', 'aria-labelledby': id })}>
      <span id={id} className="label">
        {label}
        {optional && <span className="ml-1 font-normal text-slate-400">（選填）</span>}
      </span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
      {error && <span className="mt-1 block text-xs text-rose-600">{error}</span>}
    </Tag>
  )
}

/** 唯讀資料的一列 */
export function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[8rem_1fr] gap-3 py-2 text-sm">
      <dt className="text-slate-500">{label}</dt>
      <dd className="whitespace-pre-line text-slate-900">{children || '—'}</dd>
    </div>
  )
}

/** 一組互斥選項，用按鈕排成一列 */
export function Choice<T extends string>({
  options,
  value,
  onChange,
  invalid,
}: {
  options: readonly (readonly [T, string])[]
  value: T | undefined
  onChange: (v: T) => void
  invalid?: boolean
}) {
  return (
    <div role="radiogroup" className="flex flex-wrap gap-2">
      {options.map(([v, label]) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={value === v}
          onClick={() => onChange(v)}
          className={`h-10 rounded-lg border px-4 text-sm font-medium transition ${
            value === v ? 'border-brand bg-brand/5 text-brand' : `bg-white text-slate-700 hover:bg-slate-50 ${invalid ? 'border-rose-400' : 'border-slate-300'}`
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

export const YES_NO = [
  ['yes', '是'],
  ['no', '否'],
] as const

export function StatusSteps({ status }: { status: CustomerStatus }) {
  if (status === 'cancelled') return null
  const at = CUSTOMER_STEPS.indexOf(status)
  return (
    <ol className="grid grid-cols-4 gap-1.5 text-xs">
      {CUSTOMER_STEPS.map((s, i) => (
        <li key={s}>
          <div className={`h-1.5 rounded-full ${i <= at ? 'bg-brand' : 'bg-slate-200'}`} />
          <p className={`mt-2 ${i === at ? 'font-semibold text-slate-900' : i < at ? 'text-slate-500' : 'text-slate-400'}`}>
            {CUSTOMER_STATUS_LABEL[s]}
          </p>
        </li>
      ))}
    </ol>
  )
}

export function DemoNote({ children }: { children: ReactNode }) {
  return <p className="rounded-lg border border-dashed border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-800">{children}</p>
}

const svg = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

export const CheckIcon = () => (
  <svg {...svg} aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="m8.5 12 2.5 2.5 4.5-5" />
  </svg>
)
export const EditIcon = () => (
  <svg {...svg} aria-hidden="true">
    <path d="M4 20h4L18.5 9.5a2.1 2.1 0 0 0-4-4L4 16v4Z" />
  </svg>
)
export const ClockIcon = () => (
  <svg {...svg} aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </svg>
)
export const LockIcon = () => (
  <svg {...svg} aria-hidden="true">
    <rect x="5" y="11" width="14" height="9" rx="2" />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </svg>
)
export const ChevronIcon = ({ open }: { open: boolean }) => (
  <svg {...svg} aria-hidden="true" className={`transition-transform ${open ? 'rotate-180' : ''}`}>
    <path d="m6 9 6 6 6-6" />
  </svg>
)
