/**
 * 示範工具：畫面左下角的浮動小按鈕，點了才打開選單。放 prototype 才有的東西（最新驗證碼、一鍵填表、示範信箱、另開後台和客戶端、重設資料），
 * 讓客戶端畫面保持正式版的樣子。
 */
import { Link } from '@tanstack/react-router'
import { useEffect, useId } from 'react'
import { useInbox } from '../data/customer-api.ts'
import { resetDemo } from '../data/store.ts'
import { CopyButton } from '../ui.tsx'

const DEMO_FILL = 'demo:fill'

/** 表單訂閱「一鍵填表」：按下時把示範資料填進目前畫面上的表單（不送出） */
export function useDemoFill(fill: () => void) {
  useEffect(() => {
    window.addEventListener(DEMO_FILL, fill)
    return () => window.removeEventListener(DEMO_FILL, fill)
  }, [fill])
}

const item = 'block w-full rounded-lg px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-100'

export function DemoToolbar() {
  const id = useId()
  // 驗證碼信只在登入時寄出，信箱是依寄出順序存的，最後一封就是最新的
  const otp = useInbox().findLast((n) => n.code)
  return (
    <>
      {/* 左下角半透明的小按鈕，不搶畫面；點了才打開選單（原生 popover：點外面或按 Esc 關閉）。
          放左邊是因為右下角有「繼續」和底部黑條的「LINE 聯繫客服」；放在左下角，左邊和下方留一樣的距離 */}
      <button
        type="button"
        popoverTarget={id}
        aria-label="示範工具"
        title="示範工具"
        className="fixed bottom-3 left-3 z-50 grid size-7 print:hidden place-items-center rounded-full bg-slate-900/60 text-white opacity-20 transition-opacity hover:opacity-100 focus-visible:opacity-100"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-4" aria-hidden="true">
          <path d="M9 3h6M10 3v6l-5.4 9.1A1.3 1.3 0 0 0 5.7 20h12.6a1.3 1.3 0 0 0 1.1-1.9L14 9V3M7.5 15h9" />
        </svg>
      </button>
      {/* popover 本身不能設 display，否則關著也會顯示；排版放在內層 */}
      <nav id={id} popover="auto" aria-label="示範工具" className="inset-auto bottom-12 left-3 m-0 w-48 rounded-xl border border-slate-200 bg-white p-2 shadow-lg">
        <div className="grid gap-0.5">
          <p className="px-3 pt-1 pb-1.5 text-xs font-medium text-slate-400">示範工具</p>
          <div className="mb-1 min-w-0 border-b border-slate-100 px-3 pb-2">
            <p className="text-xs text-slate-500">最新驗證碼</p>
            {otp?.code ? (
              <>
                <p className="flex items-center gap-1 font-mono text-base text-slate-900">
                  {otp.code}
                  <CopyButton text={otp.code} label="驗證碼" />
                </p>
                <p className="truncate text-xs text-slate-500" title={otp.to}>
                  {otp.to}
                </p>
              </>
            ) : (
              <p className="text-sm text-slate-400">還沒有</p>
            )}
          </div>
          <button type="button" className={item} onClick={() => window.dispatchEvent(new Event(DEMO_FILL))}>
            一鍵填表
          </button>
          {/* 開新分頁：登入頁等驗證碼時不能離開，否則輸入到一半的狀態會不見 */}
          <Link to="/mail" target="_blank" className={item}>
            示範信箱
          </Link>
          <Link to="/staff" target="_blank" className={item}>
            另開後台
          </Link>
          <Link to="/support" target="_blank" className={item}>
            另開客戶端
          </Link>
          <button
            type="button"
            className={`${item} text-rose-700`}
            onClick={() => confirm('重設後所有保修單和通知會回到初始的示範資料，確定？') && resetDemo()}
          >
            重設示範資料
          </button>
        </div>
      </nav>
    </>
  )
}
