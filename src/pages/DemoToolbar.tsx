/**
 * 示範工具列：貼在畫面右緣，滑鼠移過去才展開。放 prototype 才有的東西（最新驗證碼、一鍵填表、另開後台和客戶端、重設資料），
 * 讓客戶端畫面保持正式版的樣子。
 */
import { Link } from '@tanstack/react-router'
import { useEffect } from 'react'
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
  // 驗證碼信只在登入時寄出，信箱是依寄出順序存的，最後一封就是最新的
  const otp = useInbox().findLast((n) => n.code)
  return (
    // 平常只露出右緣一條細邊；hover 或鍵盤聚焦時整個滑出來
    <aside className="group fixed top-1/2 right-0 z-50 -translate-y-1/2 translate-x-[calc(100%-6px)] transition-transform duration-200 hover:translate-x-0 focus-within:translate-x-0">
      <div className="absolute inset-y-6 left-0 w-1.5 rounded-l bg-slate-400/60 group-hover:opacity-0" />
      <nav aria-label="示範工具" className="grid w-40 gap-0.5 rounded-l-xl border border-r-0 border-slate-200 bg-white p-2 shadow-lg">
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
        {/* 開新分頁：登入頁等驗證碼時不能離開，否則輸入到一半的狀態會不見；驗證碼在後台的示範信箱 */}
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
      </nav>
    </aside>
  )
}
