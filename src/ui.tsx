import { isValidElement, type ReactNode, useId, useState } from 'react'
import type { CustomerOrderView } from './domain/order-view.ts'

export const LINE_URL = 'https://page.line.me/315wouhs'

const PHASE_COLOR: Record<CustomerOrderView['phase'], string> = {
  filling: 'bg-amber-100 text-amber-800',
  active: 'bg-brand/10 text-brand',
  done: 'bg-emerald-100 text-emerald-800',
  cancelled: 'bg-slate-100 text-slate-500',
}

/** 支援服務頁底部的黑底窄條：溝通一律回到 LINE OA */
export const SupportFooter = ({ children }: { children: ReactNode }) => (
  <footer className="bg-slate-950">
    <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-2.5">
      <p className="text-sm text-slate-300">{children}</p>
      <a href={LINE_URL} target="_blank" rel="noreferrer" className="btn h-8 border-[#06C755] bg-transparent text-[#06C755] hover:bg-[#06C755]/10">
        LINE 聯繫客服
      </a>
    </div>
  </footer>
)

/** 客戶看到的目前進度，做成膠囊：申請歷史的卡片和報修進度分頁共用，顏色跟著處理階段 */
export const StatusTag = ({ view }: { view: Pick<CustomerOrderView, 'phase' | 'headline'> }) => (
  <span className={`shrink-0 rounded-full px-3 py-1 text-sm font-medium ${PHASE_COLOR[view.phase]}`}>{view.headline}</span>
)

/** 送修項目：型號加「整箱送回」或配件名稱，申請歷史和報告頁共用。沒填報修資料就取消的單回空字串，狀態寫已取消就夠了，不再提醒填寫 */
export const itemOf = (v: Pick<CustomerOrderView, 'info' | 'phase'>) =>
  v.info ? `${v.info.model}・${v.info.kind === 'kit' ? '整箱送回' : v.info.part}` : v.phase === 'cancelled' ? '' : '尚未填寫報修資料'

/** 日期一律 年/月/日，例如 2026/12/22 14:30 */
export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString('zh-TW', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
export const date = (iso: string) => new Date(iso).toLocaleDateString('zh-TW', { year: 'numeric', month: '2-digit', day: '2-digit' })

export function Field({
  label,
  hint,
  error,
  required,
  children,
  className = '',
}: {
  label: string
  hint?: ReactNode
  error?: string
  /** 標題旁加星號；選填的欄位什麼都不加 */
  required?: boolean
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
        {required && (
          <>
            <span aria-hidden="true" className="ml-0.5 text-rose-600">
              *
            </span>
            <span className="sr-only">（必填）</span>
          </>
        )}
      </span>
      {/* 說明放在標題下、輸入框上，填之前先看到；錯誤訊息留在輸入框下面 */}
      {hint && <span className="-mt-1 mb-1.5 block text-xs text-slate-500">{hint}</span>}
      {children}
      {error && <span className="mt-1 block text-xs text-rose-600">{error}</span>}
    </Tag>
  )
}

/** 唯讀資料的一列 */
export function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    // 網址這類不能斷行的長字串會把 1fr 欄撐寬、擠出卡片，所以欄寬下限設 0、字串可以任意處斷行
    <div className="grid grid-cols-[8rem_minmax(0,1fr)] gap-3 py-2 text-sm">
      <dt className="text-slate-500">{label}</dt>
      <dd className="whitespace-pre-line wrap-anywhere text-slate-900">{children || '—'}</dd>
    </div>
  )
}

/** 一組互斥選項，用按鈕排成一列 */
export function Choice<T extends string>({
  options,
  value,
  onChange,
  invalid,
  disabled,
}: {
  options: readonly (readonly [T, string])[]
  value: T | undefined
  onChange: (v: T) => void
  invalid?: boolean
  /** 客服已指定這類不能改的選項：全部不能點，選中的那個仍標示選中 */
  disabled?: boolean
}) {
  return (
    <div role="radiogroup" className="flex flex-wrap gap-2">
      {options.map(([v, label]) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={value === v}
          disabled={disabled}
          onClick={() => onChange(v)}
          className={`h-10 rounded-lg border px-4 text-sm font-medium transition disabled:cursor-not-allowed ${
            value === v
              ? disabled
                ? 'border-brand/40 bg-brand/5 text-brand/70'
                : 'border-brand bg-brand/5 text-brand'
              : disabled
                ? 'border-slate-200 bg-slate-50 text-slate-400'
                : `bg-white text-slate-700 hover:bg-slate-50 ${invalid ? 'border-rose-400' : 'border-slate-300'}`
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

export const fileInput =
  'block w-full text-sm text-slate-600 file:mr-3 file:h-10 file:rounded-lg file:border-0 file:bg-slate-100 file:px-4 file:text-sm file:font-medium file:text-slate-700 hover:file:bg-slate-200'

export const YES_NO = [
  ['yes', '是'],
  ['no', '否'],
] as const

/** 複製鈕：email、驗證碼、保修單號常要貼到另一個視窗（登入頁、LINE）。複製後打勾 1.5 秒 */
export function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      aria-label={copied ? '已複製' : `複製${label}`}
      title={copied ? '已複製' : `複製${label}`}
      className={`inline-grid size-7 shrink-0 place-items-center rounded-md align-middle hover:bg-slate-100 ${copied ? 'text-emerald-600' : 'text-slate-400 hover:text-slate-700'}`}
      onClick={() =>
        navigator.clipboard.writeText(text).then(() => {
          setCopied(true)
          setTimeout(() => setCopied(false), 1500)
        })
      }
    >
      <svg {...svg} width={16} height={16} aria-hidden="true">
        {copied ? (
          <path d="m5 12 5 5 9-10" />
        ) : (
          <>
            <rect x="9" y="9" width="11" height="11" rx="2" />
            <path d="M5 15V6a2 2 0 0 1 2-2h9" />
          </>
        )}
      </svg>
    </button>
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
