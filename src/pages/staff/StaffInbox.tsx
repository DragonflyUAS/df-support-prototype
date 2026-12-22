import { Link } from '@tanstack/react-router'
import { useInbox } from '../../data/customer-api.ts'
import { CopyButton, DemoNote, dateTime } from '../../ui.tsx'

/** 後台的示範信箱分頁：prototype 不真的寄信，系統寄給客戶的 email 都收在這裡 */
export function StaffInbox() {
  const notifications = useInbox()
  return (
    <div className="mx-auto grid max-w-3xl gap-4">
      <h1 className="text-lg font-semibold text-slate-900">示範信箱</h1>
      <DemoNote>這裡列出系統寄給客戶的 email，所有客戶的信都在這裡。信裡的連結會打開保修單頁，還沒登入的話要先用驗證碼登入。</DemoNote>
      {notifications.length === 0 && <p className="muted">還沒有信。登入時寄出的驗證碼、後台推進保修單狀態的通知，都會寄到這裡。</p>}
      {[...notifications].reverse().map((n) => (
        <article key={n.id} className="card">
          <p className="text-xs text-slate-500">
            {dateTime(n.at)}・寄給 {n.to}
          </p>
          <p className="mt-1 font-semibold text-slate-900">{n.subject}</p>
          <ul className="mt-2 space-y-0.5 text-sm text-slate-700">
            {n.lines.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
          {n.code && (
            <p className="mt-3 flex items-center gap-1 font-mono text-2xl font-semibold tracking-[0.3em] text-slate-900">
              {n.code}
              <CopyButton text={n.code} label="驗證碼" />
            </p>
          )}
          {/* 像點信裡的連結一樣開新分頁，後台留在原地；驗證碼的信沒有連結 */}
          {!n.code && n.orderNo && (
            <Link to="/support/orders/$orderNo" params={{ orderNo: n.orderNo }} target="_blank" className="btn mt-3">
              打開保修單
            </Link>
          )}
        </article>
      ))}
    </div>
  )
}
