/**
 * 申請歷史：用企業帳戶登入後的首頁。最上面是帳戶資料，接著是進行中的保修單卡片，最下面是已結束的保修單表格。
 * 點卡片或單號打開保修單頁，不用再收驗證碼。
 */
import { Link } from '@tanstack/react-router'
import { type FormEvent, useState } from 'react'
import { updateMyAccount, useAccountOrders } from '../../data/customer-api.ts'
import type { EnterpriseAccount } from '../../data/store.ts'
import type { CustomerOrderView } from '../../domain/order-view.ts'
import { date, Field, StatusTag, SupportFooter } from '../../ui.tsx'

// 沒填報修資料就取消的單，狀態寫已取消就夠了，不再提醒填寫
const itemOf = (v: CustomerOrderView) =>
  v.info ? `${v.info.model}・${v.info.kind === 'kit' ? '整箱送回' : v.info.part}` : v.phase === 'cancelled' ? '' : '尚未填寫報修資料'

export function SupportHistory() {
  const data = useAccountOrders()
  if (!data) {
    return (
      <div className="card mx-auto mt-10 max-w-md text-center">
        <p className="text-slate-700">請先用企業帳戶登入，才能查看申請歷史。</p>
        <Link to="/support" className="btn btn-primary mt-4">
          前往登入
        </Link>
      </div>
    )
  }
  const { account } = data
  const active = data.orders.filter((v) => v.phase === 'filling' || v.phase === 'active')
  const ended = data.orders.filter((v) => v.phase === 'done' || v.phase === 'cancelled')
  // 頂部 header 高 57px；內容少時 footer 也待在最底下
  return (
    <div className="flex min-h-[calc(100dvh_-_57px)] flex-col">
      <div className="mx-auto grid w-full max-w-5xl flex-1 content-start gap-6 px-4 py-6">
        <ProfileCard account={account} />
        <section aria-label="進行中">
          <h2 className="mb-3 text-sm font-semibold text-slate-500">進行中</h2>
          {active.length ? (
            <ul className="grid gap-3 sm:grid-cols-3">
              {active.map((v) => (
                <li key={v.orderNo}>
                  <OrderCard view={v} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">目前沒有</p>
          )}
        </section>
        {/* min-w-0：不然表格會撐寬整欄，手機上變成整頁縮小，而不是表格自己左右捲 */}
        <section aria-label="已結束" className="min-w-0">
          <h2 className="mb-3 text-sm font-semibold text-slate-500">已結束</h2>
          {ended.length ? (
            <div className="card overflow-x-auto p-0">
              <table className="w-full text-left text-sm whitespace-nowrap">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    {['保修單號', '狀態', '送修項目', '序號', '建單'].map((h) => (
                      <th key={h} className="px-4 py-3 font-normal">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ended.map((v) => (
                    <tr key={v.orderNo} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <Link to="/support/orders/$orderNo" params={{ orderNo: v.orderNo }} className="font-medium text-brand hover:underline">
                          {v.orderNo}
                        </Link>
                      </td>
                      <td className="px-4 py-2">
                        <StatusTag view={v} />
                      </td>
                      <td className="px-4 py-3 text-slate-700">{itemOf(v) || '—'}</td>
                      <td className="px-4 py-3 font-mono text-slate-700">{v.info?.serial || '—'}</td>
                      <td className="px-4 py-3 text-slate-500">{date(v.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-slate-500">目前沒有</p>
          )}
        </section>
      </div>
      <SupportFooter>要申請新的保修或有問題，請透過 LINE 聯繫客服</SupportFooter>
    </div>
  )
}

/** 帳戶資料：聯絡人和電話客戶可以自己改，組織和 email 唯讀 */
function ProfileCard({ account }: { account: EnterpriseAccount }) {
  const [draft, setDraft] = useState<{ name: string; phone: string }>()
  const [errors, setErrors] = useState<Record<string, string>>({})

  function save(e: FormEvent) {
    e.preventDefault()
    if (!draft) return
    const next = { name: draft.name.trim(), phone: draft.phone.trim() }
    const errs: Record<string, string> = {}
    if (!next.name) errs.name = '這一欄必填'
    if (!next.phone) errs.phone = '這一欄必填'
    setErrors(errs)
    if (Object.keys(errs).length) return
    updateMyAccount(next)
    setDraft(undefined)
  }

  const org = (
    <div>
      <p className="text-xs text-slate-500">組織</p>
      <h1 className="text-xl font-bold tracking-tight text-slate-900">{account.org}</h1>
    </div>
  )

  if (draft) {
    return (
      // 按鈕放在底部窄條，尺寸和上下留白跟報修申請的「繼續」一樣
      <form noValidate onSubmit={save} className="card p-0">
        <div className="grid gap-4 p-5">
          {org}
          <div className="grid gap-4 sm:grid-cols-3 sm:items-end">
            <Field label="聯絡人" required error={errors.name}>
              <input className="input" value={draft.name} aria-invalid={!!errors.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </Field>
            <Field label="聯絡電話" required error={errors.phone}>
              <input className="input" type="tel" value={draft.phone} aria-invalid={!!errors.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} />
            </Field>
            <Field label="Email" hint="Email 是登入帳號，要更換請透過 LINE 聯繫客服">
              <input className="input" value={account.email} disabled />
            </Field>
          </div>
        </div>
        <div className="flex justify-end gap-3 border-t border-slate-100 px-5 py-1.5">
          <button type="button" className="btn h-9" onClick={() => (setDraft(undefined), setErrors({}))}>
            取消
          </button>
          <button type="submit" className="btn btn-primary h-9">
            儲存
          </button>
        </div>
      </form>
    )
  }

  return (
    <section className="card flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
      {org}
      <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
        <dl className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
          {[
            ['聯絡人', account.name],
            ['聯絡電話', account.phone],
            ['Email', account.email],
          ].map(([k, v]) => (
            <div key={k}>
              <dt className="text-xs text-slate-500">{k}</dt>
              <dd className="text-slate-900">{v}</dd>
            </div>
          ))}
        </dl>
        <button type="button" className="btn h-9" onClick={() => setDraft({ name: account.name, phone: account.phone })}>
          編輯
        </button>
      </div>
    </section>
  )
}

function OrderCard({ view: v }: { view: CustomerOrderView }) {
  const item = itemOf(v)
  return (
    // 一列三張時卡片是 2:1 橫式（內容放不下時照內容長高）；手機一列一張，維持內容高度
    <Link
      to="/support/orders/$orderNo"
      params={{ orderNo: v.orderNo }}
      className="card flex flex-col items-start p-4 transition hover:border-brand/40 hover:shadow-sm sm:aspect-[2/1]"
    >
      {/* 卡片太窄放不下時，狀態換到單號下一行 */}
      <div className="flex w-full flex-wrap items-start justify-between gap-2">
        <span className="font-semibold tracking-wide text-slate-900">{v.orderNo}</span>
        <StatusTag view={v} />
      </div>
      <div className="mt-auto pt-4">
        {item && <p className="text-sm text-slate-700">{item}</p>}
        {v.info?.serial && (
          <p className="text-sm text-slate-500">
            序號 <span className="font-mono text-slate-700">{v.info.serial}</span>
          </p>
        )}
        <p className="mt-1 text-xs text-slate-500">建單 {date(v.createdAt)}</p>
      </div>
    </Link>
  )
}
