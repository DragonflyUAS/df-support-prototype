/**
 * 前台的示範信箱：prototype 不真的寄信，做成信箱的樣子展示客戶會收到哪些 email。
 * 從示範工具另開分頁，展示時不用切到後台。
 */
import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { useCustomerOrder, useInbox } from '../data/customer-api.ts'
import { useAccounts } from '../data/staff-api.ts'
import type { Notification } from '../data/store.ts'
import { CopyButton, dateTime, itemOf, LINE_URL } from '../ui.tsx'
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
          {/* 閱讀區是一整張白底版面：主旨、寄件者列，信件本文直接接在下面，跟寄件者名稱對齊 */}
          <article className="overflow-y-auto bg-white px-4 py-5 sm:px-8 sm:py-6">
            <h2 className="text-2xl text-slate-900">{open.subject}</h2>
            <div className="mt-5 flex gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand font-semibold text-white">翔</span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 text-sm">
                  <p className="min-w-0 truncate">
                    <span className="font-semibold text-slate-900">{SENDER}</span> <span className="text-xs text-slate-500">&lt;{FROM}&gt;</span>
                  </p>
                  <span className="shrink-0 text-xs text-slate-500">{dateTime(open.at)}</span>
                </div>
                <p className="truncate text-xs text-slate-500">寄給 {open.to}</p>
                <MailBody mail={open} />
              </div>
            </div>
          </article>
        </div>
      )}
    </div>
  )
}

/**
 * 信件本文，照正式系統通知信的版型：logo、稱呼、標題、內文、驗證碼或保修單摘要和按鈕、頁尾聯絡資訊。
 * 直接排在閱讀區裡，不包成卡片，看起來像信箱打開的一封信。
 * 稱呼和摘要用現在的保修單資料（示範夠用；正式信是寄出當下產生的）。
 */
function MailBody({ mail }: { mail: Notification }) {
  const view = useCustomerOrder(mail.orderNo ?? '')
  const account = useAccounts().find((a) => a.email === mail.to)
  const name = view?.info?.name ?? account?.name
  // 標題：驗證碼信是「登入驗證碼」，其他是主旨冒號後面那句（最新的進度或待辦），內文就不再重複這句
  const heading = mail.code ? '登入驗證碼' : (mail.subject.split('：')[1] ?? mail.subject)
  const lines = mail.lines.filter((l) => l !== heading)

  return (
    <div className="mt-6 max-w-xl">
      <img src={LOGO} alt="Dragonfly UAS" className="h-7" />
      <div className="mt-6 grid gap-4 text-sm leading-relaxed text-slate-700">
        {/* 信裡其他句子都用「你」，稱呼跟著用「你好」 */}
        <p>{name ? `${name} 你好，` : '你好，'}</p>
        <h3 className="text-lg font-semibold text-slate-900">{heading}</h3>
        {lines.map((l) => (
          <p key={l}>{l}</p>
        ))}
        {mail.code && (
          <p className="flex items-center justify-center gap-1 rounded-lg bg-slate-50 py-4 font-mono text-3xl font-semibold tracking-[0.3em] text-slate-900">
            {mail.code}
            <CopyButton text={mail.code} label="驗證碼" />
          </p>
        )}
        {view && (
          <dl className="grid grid-cols-[5rem_1fr] gap-x-3 gap-y-1.5 rounded-lg bg-slate-50 px-4 py-3">
            <dt className="text-slate-500">保修單號</dt>
            <dd className="font-medium text-slate-900">{view.orderNo}</dd>
            <dt className="text-slate-500">組織</dt>
            <dd className="text-slate-900">{view.org}</dd>
            {view.info && (
              <>
                <dt className="text-slate-500">送修項目</dt>
                <dd className="text-slate-900">{itemOf(view)}</dd>
              </>
            )}
          </dl>
        )}
        {/* 像點信裡的連結一樣開新分頁；還沒登入會先到登入頁，單號已帶好 */}
        {!mail.code && mail.orderNo && (
          <div>
            <Link to="/support/orders/$orderNo" params={{ orderNo: mail.orderNo }} target="_blank" className="btn btn-primary">
              打開保修單
            </Link>
          </div>
        )}
      </div>
      <div className="mt-8 grid gap-1 border-t border-slate-200 pt-4 text-xs leading-relaxed text-slate-500">
        <p>
          這是系統自動寄出的信，請不要直接回覆。有問題請透過{' '}
          <a href={LINE_URL} target="_blank" rel="noreferrer" className="underline">
            LINE
          </a>{' '}
          聯繫客服。
        </p>
        <p>翔隆航太 DragonFly UAS｜248022 新北市新莊區五權一路1號5樓之4</p>
      </div>
    </div>
  )
}
