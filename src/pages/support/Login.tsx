import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { type FormEvent, useEffect, useRef, useState } from 'react'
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

/**
 * 支援服務登入：輸入保修單號或企業帳戶（email）→ 寄驗證碼 → 驗證通過。
 * 單號登入進那張保修單頁，企業帳戶進申請歷史。
 */
export function SupportLogin() {
  const navigate = useNavigate()
  // 從信裡的保修單連結過來時，單號已經帶好
  const { orderNo: fromLink } = useSearch({ strict: false })
  const [input, setInput] = useState(fromLink ?? '')
  // 驗證碼綁定寄出當下的單號或帳號：輸入一改就作廢，要重新寄碼，不能拿這組碼登入別的
  const [pending, setPending] = useState<{ id: string; email: string; sentAt: number; resent?: boolean }>()
  const [codeOpen, setCodeOpen] = useState(false)
  const [code, setCode] = useState('')
  const codeInput = useRef<HTMLInputElement>(null)
  const [error, setError] = useState('')
  const [now, setNow] = useState(Date.now)

  // 對話框開著時每秒更新，重新寄送的倒數才會動
  useEffect(() => {
    if (!codeOpen) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [codeOpen])
  const wait = pending ? Math.max(0, Math.ceil((pending.sentAt + RESEND_COOLDOWN - now) / 1000)) : 0

  function startCode(sent: { email: string }, id: string, resent?: boolean) {
    const at = Date.now()
    setPending({ id, email: sent.email, sentAt: at, resent })
    setNow(at)
    setCode('')
    setError('')
    setCodeOpen(true)
  }

  function sendCode(e: FormEvent) {
    e.preventDefault()
    const no = loginId(input)
    if (!no) {
      setError('請輸入 email 或保修單號')
      return
    }
    // 關掉對話框再按送出：還在倒數就不重寄，打開對話框繼續輸入同一組碼
    if (pending?.id === no && Date.now() - pending.sentAt < RESEND_COOLDOWN) {
      setError('')
      setNow(Date.now())
      setCodeOpen(true)
      return
    }
    // 打錯單號、帳號沒開通都是同一句，不透露是哪一種
    const sent = requestOtp(no)
    if (!sent) {
      setError('查無此帳號或保修單')
      return
    }
    // 單號沒改、再按一次送出，等於重新寄送
    startCode(sent, no, pending?.id === no)
  }

  function submitCode(code: string) {
    if (!pending) return
    if (code.length < 6) {
      setError('請輸入 6 位數驗證碼')
      return
    }
    if (!verifyOtp(pending.id, code)) {
      setError('驗證碼不正確，請再確認一次')
      // 選取打錯的碼，直接重打就會蓋掉
      codeInput.current?.select()
      return
    }
    if (isAccountId(pending.id)) navigate({ to: '/support/orders' })
    else navigate({ to: '/support/orders/$orderNo', params: { orderNo: pending.id } })
  }

  // 錯誤訊息跟著目前在填的框：對話框開著是驗證碼，否則是單號
  const errorProps = { 'aria-invalid': !!error, 'aria-describedby': error ? 'login-error' : undefined }
  const errorText = error && (
    <p id="login-error" role="alert" className="mt-3 text-sm text-rose-300">
      {error}
    </p>
  )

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
              placeholder="輸入 email 或保修單號"
              autoComplete="username"
              autoCapitalize="characters"
              spellCheck={false}
              value={input}
              {...(!codeOpen && errorProps)}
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
          {!codeOpen && errorText}
        </form>

        {pending && codeOpen && (
          // 原生 <dialog> 的 modal：背景不能點、Esc 關閉、關掉後焦點回到送出鈕
          <dialog
            ref={(el) => {
              if (el && !el.open) {
                el.showModal()
                codeInput.current?.focus()
              }
            }}
            aria-labelledby="otp-title"
            aria-describedby="otp-sent"
            className="m-auto w-[calc(100%-3rem)] max-w-md border-0 bg-transparent p-0 backdrop:bg-slate-950/50"
            onClose={() => {
              setCodeOpen(false)
              setError('')
            }}
          >
            {/* 毛玻璃放在內層：dialog 本身有 backdrop-filter 的話，裡面的示範工具按鈕會以 dialog 為定位基準，到不了畫面右下角 */}
            <div className="rounded-lg border border-white/50 bg-[#f9faf9]/85 p-5 text-slate-800 shadow-[4px_4px_16px_#0000001f] backdrop-blur-[40px]">
            <div className="flex items-center justify-between gap-4">
              <h2 id="otp-title" className="text-lg font-semibold text-slate-900">
                輸入驗證碼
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
            <p id="otp-sent" className="mt-1 text-sm text-slate-600">
              {pending.resent ? '新的驗證碼已寄到' : '驗證碼已寄到'} <span className="font-medium text-slate-900">{pending.email}</span>
            </p>

            {/* 打滿 6 位就自動送出，所以沒有送出鈕（按 Enter 也會送出） */}
            <form
              noValidate
              className="mt-4"
              onSubmit={(e) => {
                e.preventDefault()
                submitCode(code)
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
                  ref={codeInput}
                  id="login-code"
                  aria-label="驗證碼"
                  className="absolute inset-0 size-full bg-transparent text-base text-transparent caret-transparent outline-none selection:bg-transparent"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={code}
                  {...errorProps}
                  onChange={(e) => {
                    const next = e.target.value.replace(/\D/g, '').slice(0, 6)
                    setCode(next)
                    setError('')
                    if (next.length === 6) submitCode(next)
                  }}
                />
              </div>
              {error && (
                <p id="login-error" role="alert" className="mt-2 text-sm text-rose-600">
                  {error}
                </p>
              )}
            </form>

            <p className="mt-6 text-sm text-slate-600">
              沒收到信？
              <button
                type="button"
                disabled={wait > 0}
                className="font-medium text-brand tabular-nums enabled:hover:underline disabled:text-slate-400"
                onClick={() => {
                  const sent = requestOtp(pending.id)
                  if (sent) startCode(sent, pending.id, true)
                  codeInput.current?.focus()
                }}
              >
                {wait > 0 ? `重新寄送（${Math.floor(wait / 60)}:${String(wait % 60).padStart(2, '0')}）` : '重新寄送'}
              </button>
            </p>
            </div>
            {/* modal 開著時 dialog 外面的東西都點不到、也被背景蓋住，示範工具要在 dialog 裡再放一份 */}
            <DemoToolbar />
          </dialog>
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
