import { useNavigate } from '@tanstack/react-router'
import { useInbox } from '../../data/customer-api.ts'
import { DemoNote, dateTime } from '../../ui.tsx'

export function Inbox() {
  const notifications = useInbox()
  const navigate = useNavigate()
  return (
    <div className="mx-auto grid max-w-3xl gap-4 px-4 py-8">
      <h1 className="text-xl font-semibold text-slate-900">示範信箱</h1>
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
          {n.code ? (
            <p className="mt-3 font-mono text-2xl font-semibold tracking-[0.3em] text-slate-900">{n.code}</p>
          ) : (
            <button
              type="button"
              className="btn mt-3"
              onClick={() => navigate({ to: '/support/orders/$orderNo', params: { orderNo: n.orderNo } })}
            >
              打開保修單
            </button>
          )}
        </article>
      ))}
    </div>
  )
}
