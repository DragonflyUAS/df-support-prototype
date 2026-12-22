import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { type FormEvent, type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { isAccountId, loginId, requestOtp, verifyOtp } from '../../data/customer-api.ts'
import { LINE_URL } from '../../ui.tsx'
import { DemoToolbar } from '../DemoToolbar.tsx'
import { LOGO_WHITE } from '../site/OfficialHome.tsx'

const RESEND_COOLDOWN = 3 * 60_000

// 照片來自 Unsplash（unsplash.com/photos/L38ViU2lFG8），Unsplash License 可免費商用、不需標示
const BACKGROUND = 'https://images.unsplash.com/photo-1724406096713-faf40489b99e?auto=format&fit=crop&w=2400&q=80'

const textLink = 'font-medium text-white underline underline-offset-4 hover:text-white/75'

const STEPS = [
  {
    title: 'LINE 聯繫客服',
    text: (
      <>
        {/* 留著 ID：在電腦上看這頁的人，要在手機的 LINE 搜尋這個 ID 加好友 */}
        加入官方 LINE{' '}
        <a href={LINE_URL} target="_blank" rel="noreferrer" className={textLink}>
          @315wouhs
        </a>
        ，告訴客服設備型號、異常狀況和你的 email。
      </>
    ),
  },
  { title: '取得保修單號', text: '客服確認後建立保修單，在 LINE 把單號傳給你。' },
  { title: '填寫報修資料', text: '登入填完送出，之後在這裡查詢維修進度。' },
]

type Sent = { id: string; email: string; sentAt: number; resent?: boolean }

/**
 * 支援服務登入：一個輸入框收保修單號或組織 email，寄驗證碼後跳出對話框輸入。
 * 單號驗證後進那張保修單頁，組織 email 驗證後進申請歷史。
 */
export function SupportLogin() {
  const navigate = useNavigate()
  // 從信裡的保修單連結過來時，單號已經帶好
  const { orderNo: fromLink } = useSearch({ strict: false })
  const [input, setInput] = useState(fromLink ?? '')
  // 驗證碼綁定寄出當下的單號：輸入一改就作廢，要重新寄碼，不能拿這組碼登入別張單
  const [pending, setPending] = useState<Sent>()
  const [codeOpen, setCodeOpen] = useState(false)
  const [error, setError] = useState('')

  function sendCode(e: FormEvent) {
    e.preventDefault()
    const id = loginId(input)
    if (!id) return setError('請輸入保修單號或組織 email')
    setError('')
    // 關掉對話框再按送出：還在倒數就不重寄，打開對話框輸入同一組碼
    if (pending?.id === id && Date.now() - pending.sentAt < RESEND_COOLDOWN) return setCodeOpen(true)
    const sent = requestOtp(id)
    // 填單人輸入自己的 email 會走到這裡：他沒有組織帳戶，要用保修單號
    if (!sent) return setError(isAccountId(id) ? '查無此組織帳號，若要查詢報修進度請輸入保修單號' : '查無此保修單')
    // 內容沒改、再按一次送出，等於重新寄送
    setPending({ id, email: sent.email, sentAt: Date.now(), resent: pending?.id === id })
    setCodeOpen(true)
  }

  return (
    <div className="relative isolate min-h-dvh overflow-hidden bg-slate-950 text-white">
      <img src={BACKGROUND} alt="" className="absolute inset-0 -z-10 size-full object-cover object-[75%_50%]" />
      {/* 整片壓暗：內容置中疊在照片上，白字要讀得清楚 */}
      <div className="absolute inset-0 -z-10 bg-slate-950/60" />

      <header className="px-6 py-[clamp(1rem,3vh,1.5rem)] sm:px-12">
        <Link to="/" title="回官網" className="inline-block">
          <img src={LOGO_WHITE} alt="Dragonfly UAS" className="h-9" />
        </Link>
      </header>

      {/* 間距跟著視窗高度縮放，一般筆電螢幕不用捲動；矮到放不下才捲 */}
      <main className="mx-auto max-w-2xl px-6 pt-8 pb-[clamp(1rem,4vh,2rem)] sm:pt-[7vh]">
        <h1 className="text-4xl font-bold tracking-tight sm:text-6xl">支援服務</h1>

        <form noValidate onSubmit={sendCode} className="mt-[clamp(1.25rem,3.5vh,2rem)]">
          <label htmlFor="login-id" className="mb-3 block text-white/85">
            登入查詢保修進度
          </label>
          {/* 霧化底參考官網首頁的頂部導覽列 */}
          <div className="flex h-14 items-center gap-2 rounded-full border border-white/50 bg-[#f9faf9]/75 pr-1.5 pl-6 shadow-[4px_4px_16px_#0000001f] backdrop-blur-[40px] focus-within:ring-3 focus-within:ring-white/40">
            <input
              id="login-id"
              className="h-full min-w-0 flex-1 bg-transparent text-base text-slate-900 placeholder:text-slate-500 focus:outline-none"
              placeholder="輸入保修單號或組織 email"
              autoComplete="username"
              // 單號會自動轉大寫、email 轉小寫，手機鍵盤不用自動切大寫
              autoCapitalize="none"
              spellCheck={false}
              value={input}
              aria-invalid={!!error}
              aria-describedby={error ? 'login-error' : undefined}
              onChange={(e) => {
                setInput(e.target.value)
                setPending(undefined)
                setError('')
              }}
            />
            <button
              type="submit"
              aria-label="寄送驗證碼"
              className="grid size-11 shrink-0 place-items-center rounded-full bg-brand text-white transition hover:bg-brand-dark"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" className="size-5" aria-hidden="true">
                <path d="M4 4l16 8-16 8 3-8-3-8zM7 12h13" />
              </svg>
            </button>
          </div>
          {error && (
            <p id="login-error" role="alert" className="mt-3 text-sm text-rose-300">
              {error}
            </p>
          )}
        </form>

        {pending && codeOpen && (
          <LoginDialog title="輸入驗證碼" onClose={() => setCodeOpen(false)}>
            <CodeStep
              sent={pending}
              onResent={setPending}
              onVerified={() =>
                isAccountId(pending.id) ? navigate({ to: '/support/orders' }) : navigate({ to: '/support/orders/$orderNo', params: { orderNo: pending.id } })
              }
            />
          </LoginDialog>
        )}

        <div className="my-[clamp(1.25rem,4vh,2.5rem)] flex items-center gap-4 text-sm text-white/70">
          <span className="h-px flex-1 bg-white/25" />或<span className="h-px flex-1 bg-white/25" />
        </div>

        <section>
          <h2 className="text-lg font-semibold">請求新的保修</h2>
          <ol className="mt-[clamp(1rem,2.5vh,1.5rem)] grid gap-[clamp(1rem,2.5vh,1.75rem)]">
            {STEPS.map((step, n) => (
              <li key={step.title} className="flex items-center gap-5">
                <span className="grid size-11 shrink-0 place-items-center rounded-full text-lg font-semibold ring-1 ring-white/70">{n + 1}</span>
                <div>
                  <h3 className="text-lg font-semibold">{step.title}</h3>
                  <p className="mt-1 leading-relaxed text-white/80">{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </main>
    </div>
  )
}

/** 原生 <dialog> 的 modal：背景不能點、Esc 關閉、關掉後焦點回到打開它的按鈕 */
function LoginDialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const titleId = useId()
  return (
    <dialog
      ref={(el) => {
        if (el && !el.open) {
          el.showModal()
          // showModal 會把焦點放在第一個可聚焦的元素（關閉鈕），改放到輸入框
          el.querySelector('input')?.focus()
        }
      }}
      aria-labelledby={titleId}
      className="m-auto w-[calc(100%-3rem)] max-w-md border-0 bg-transparent p-0 backdrop:bg-slate-950/50"
      onClose={onClose}
    >
      {/* 毛玻璃放在內層：dialog 本身有 backdrop-filter 的話，裡面的示範工具按鈕會以 dialog 為定位基準，到不了畫面角落 */}
      <div className="rounded-lg border border-white/50 bg-[#f9faf9]/85 p-5 text-slate-800 shadow-[4px_4px_16px_#0000001f] backdrop-blur-[40px]">
        <div className="flex items-center justify-between gap-4">
          <h2 id={titleId} className="text-lg font-semibold text-slate-900">
            {title}
          </h2>
          <button
            type="button"
            aria-label="關閉"
            className="grid size-8 place-items-center rounded-full text-slate-500 hover:bg-slate-900/5 hover:text-slate-900"
            onClick={(e) => e.currentTarget.closest('dialog')?.close()}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="size-5" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        {children}
      </div>
      {/* modal 開著時 dialog 外面的東西都點不到、也被背景蓋住，示範工具要在 dialog 裡再放一份 */}
      <DemoToolbar />
    </dialog>
  )
}

/** 驗證碼這一步：六格輸入、打錯提示、重新寄送倒數 */
function CodeStep({ sent, onResent, onVerified }: { sent: Sent; onResent: (s: Sent) => void; onVerified: () => void }) {
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const errorId = useId()
  const input = useRef<HTMLInputElement>(null)
  const [now, setNow] = useState(Date.now)
  // 每秒更新，重新寄送的倒數才會動
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  const wait = Math.max(0, Math.ceil((sent.sentAt + RESEND_COOLDOWN - now) / 1000))

  function submit(code: string) {
    if (code.length < 6) return setError('請輸入 6 位數驗證碼')
    if (!verifyOtp(sent.id, code)) {
      setError('驗證碼不正確，請再確認一次')
      // 選取打錯的碼，直接重打就會蓋掉
      input.current?.select()
      return
    }
    onVerified()
  }

  function resend() {
    const s = requestOtp(sent.id)
    if (s) {
      onResent({ id: sent.id, email: s.email, sentAt: Date.now(), resent: true })
      setNow(Date.now())
      setCode('')
      setError('')
    }
    input.current?.focus()
  }

  return (
    <>
      <p className="mt-1 text-sm text-slate-600">
        {sent.resent ? '新的驗證碼已寄到' : '驗證碼已寄到'} <span className="font-medium text-slate-900">{sent.email}</span>
      </p>
      {/* 打滿 6 位就自動送出，所以沒有送出鈕（按 Enter 也會送出） */}
      <form
        noValidate
        className="mt-4"
        onSubmit={(e) => {
          e.preventDefault()
          submit(code)
        }}
      >
        {/* 一個透明輸入框疊在六格上：打字、貼上、刪除、手機自動填入驗證碼都交給原生輸入框，六格只負責顯示 */}
        <div className="group relative grid grid-cols-6 gap-2">
          {Array.from({ length: 6 }, (_, i) => (
            <span
              key={i}
              aria-hidden="true"
              className={`grid aspect-square place-items-center rounded-md border bg-white font-mono text-2xl font-semibold text-slate-900 ${
                error ? 'border-rose-500' : i === Math.min(code.length, 5) ? 'border-slate-300 group-focus-within:border-brand group-focus-within:ring-3 group-focus-within:ring-brand/20' : 'border-slate-300'
              }`}
            >
              {code[i]}
            </span>
          ))}
          <input
            ref={input}
            aria-label="驗證碼"
            className="absolute inset-0 size-full bg-transparent text-base text-transparent caret-transparent outline-none selection:bg-transparent"
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            maxLength={6}
            value={code}
            aria-invalid={!!error}
            aria-describedby={error ? errorId : undefined}
            onChange={(e) => {
              const next = e.target.value.replace(/\D/g, '').slice(0, 6)
              setCode(next)
              setError('')
              if (next.length === 6) submit(next)
            }}
          />
        </div>
        {error && (
          <p id={errorId} role="alert" className="mt-2 text-sm text-rose-600">
            {error}
          </p>
        )}
      </form>
      <p className="mt-6 text-sm text-slate-600">
        沒收到信？
        <button type="button" disabled={wait > 0} className="font-medium text-brand tabular-nums enabled:hover:underline disabled:text-slate-400" onClick={resend}>
          {wait > 0 ? `重新寄送（${Math.floor(wait / 60)}:${String(wait % 60).padStart(2, '0')}）` : '重新寄送'}
        </button>
      </p>
    </>
  )
}
