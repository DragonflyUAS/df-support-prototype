/**
 * 前台的示範信箱：prototype 不真的寄信，做成信箱的樣子展示客戶會收到哪些 email。
 * 從示範工具另開分頁，展示時不用切到後台；後台另有一份列表式的示範信箱。
 */
import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { useInbox } from '../data/customer-api.ts'
import { CopyButton, dateTime, LINE_URL } from '../ui.tsx'
import { LOGO } from './site/OfficialHome.tsx'

const SENDER = '翔隆航太支援服務'
const FROM = 'no-reply@example.com'

export function DemoMail() {
  const all = useInbox()
  const [to, setTo] = useState('')
  const [openId, setOpenId] = useState<string>()
  const recipients = [...new Set(all.map((n) => n.to))].sort()
  const mails = all.filter((n) => !to || n.to === to).reverse()
  // 沒點過哪一封就打開最新的，新信寄到時會跟著換
  const open = mails.find((n) => n.id === openId) ?? mails[0]

  return (
    <div className="flex h-dvh flex-col bg-white text-slate-800">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-slate-200 px-4 py-3">
        <h1 className="font-semibold text-slate-900">示範信箱</h1>
        <span className="text-xs text-slate-500">客戶會收到的 email，示範用，不會真的寄出</span>
        <select className="input ml-auto w-auto" aria-label="收件者" value={to} onChange={(e) => setTo(e.target.value)}>
          <option value="">全部收件者</option>
          {recipients.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
      </header>
      {!open ? (
        <p className="p-6 text-sm text-slate-500">還沒有信。客服建單、登入寄驗證碼、後台更新保修單進度時，都會寄信到這裡。</p>
      ) : (
        <div className="grid min-h-0 flex-1 max-md:grid-rows-[minmax(0,2fr)_minmax(0,3fr)] md:grid-cols-[22rem_minmax(0,1fr)]">
          <ul className="overflow-y-auto border-slate-200 max-md:border-b md:border-r">
            {mails.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  aria-current={n === open}
                  onClick={() => setOpenId(n.id)}
                  className={`block w-full border-b border-slate-100 px-4 py-3 text-left ${n === open ? 'bg-brand/5' : 'hover:bg-slate-50'}`}
                >
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-medium text-slate-900">{SENDER}</span>
                    <span className="shrink-0 text-xs text-slate-400">{dateTime(n.at)}</span>
                  </span>
                  <span className="block truncate text-sm text-slate-700">{n.subject}</span>
                  <span className="block truncate text-xs text-slate-400">寄給 {n.to}</span>
                </button>
              </li>
            ))}
          </ul>
          <article className="overflow-y-auto bg-slate-50 p-4 sm:p-6">
            <h2 className="text-xl font-semibold text-slate-900">{open.subject}</h2>
            <div className="mt-3 flex items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand font-semibold text-white">翔</span>
              <div className="min-w-0 text-sm">
                <p className="truncate">
                  <span className="font-medium text-slate-900">{SENDER}</span> <span className="text-slate-500">&lt;{FROM}&gt;</span>
                </p>
                <p className="truncate text-slate-500">
                  寄給 {open.to}・{dateTime(open.at)}
                </p>
              </div>
            </div>
            {/* 信件本文：照正式信的版型，頂部 logo、內容、底部說明 */}
            <div className="mt-6 max-w-xl rounded-xl border border-slate-200 bg-white p-6">
              <img src={LOGO} alt="Dragonfly UAS" className="h-7" />
              <div className="mt-6 grid gap-3 text-sm leading-relaxed text-slate-700">
                {open.lines.map((l) => (
                  <p key={l}>{l}</p>
                ))}
              </div>
              {open.code && (
                <p className="mt-4 flex items-center gap-1 font-mono text-3xl font-semibold tracking-[0.3em] text-slate-900">
                  {open.code}
                  <CopyButton text={open.code} label="驗證碼" />
                </p>
              )}
              {/* 像點信裡的連結一樣開新分頁；還沒登入會先到登入頁，單號已帶好 */}
              {!open.code && open.orderNo && (
                <Link to="/support/orders/$orderNo" params={{ orderNo: open.orderNo }} target="_blank" className="btn btn-primary mt-6">
                  打開保修單
                </Link>
              )}
              <p className="mt-8 border-t border-slate-100 pt-4 text-xs text-slate-400">
                這是系統自動寄出的信，請不要直接回覆。有問題請透過{' '}
                <a href={LINE_URL} target="_blank" rel="noreferrer" className="underline">
                  LINE
                </a>{' '}
                聯繫客服。
              </p>
            </div>
          </article>
        </div>
      )}
    </div>
  )
}
