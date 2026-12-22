import { type FormEvent, useState } from 'react'
import type { EnterpriseAccount } from '../../data/store.ts'
import { addAccount, updateAccount, useAccounts, useStaffOrders } from '../../data/staff-api.ts'
import { CopyButton, date, Field } from '../../ui.tsx'

type Draft = Omit<EnterpriseAccount, 'createdAt'>
const EMPTY: Draft = { org: '', email: '', name: '', phone: '' }

/** 企業帳戶：客服幫組織開通 email、填聯絡人，用這個 email 登入就看得到這個組織所有的保修單。開通後每一欄都能改 */
export function StaffAccounts() {
  const accounts = useAccounts()
  const orgs = [...new Set(useStaffOrders().map((x) => x.order.org))]
  const [draft, setDraft] = useState<Draft>(EMPTY)
  // 正在改的帳號原本的 email；沒有就是開通新帳號
  const [editing, setEditing] = useState<string>()
  const [errors, setErrors] = useState<Record<string, string>>({})
  const set = (k: keyof Draft) => (e: { target: { value: string } }) => setDraft({ ...draft, [k]: e.target.value })

  function reset() {
    setDraft(EMPTY)
    setEditing(undefined)
    setErrors({})
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    const next = { org: draft.org.trim(), email: draft.email.trim(), name: draft.name.trim(), phone: draft.phone.trim() }
    const errs: Record<string, string> = {}
    if (!next.org) errs.org = '這一欄必填'
    if (!next.name) errs.name = '這一欄必填'
    if (!next.phone) errs.phone = '這一欄必填'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next.email)) errs.email = '請填寫有效的 email'
    else if (accounts.some((a) => a.email === next.email.toLowerCase() && a.email !== editing)) errs.email = '這個 email 已經開通'
    setErrors(errs)
    if (Object.keys(errs).length) return
    if (editing) updateAccount(editing, next)
    else addAccount(next)
    reset()
  }

  return (
    <div className="mx-auto grid max-w-5xl gap-4">
      <h1 className="text-lg font-semibold text-slate-900">企業帳戶</h1>
      <section className="card overflow-x-auto p-0">
        <table className="w-full text-left text-sm whitespace-nowrap">
          <thead className="border-b border-slate-200 text-slate-500">
            <tr>
              {['組織', '聯絡人', 'Email', '聯絡電話', '開通', ''].map((h) => (
                <th key={h} className="px-4 py-3 font-normal">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {/* 同組織排在一起 */}
            {[...accounts]
              .sort((x, y) => x.org.localeCompare(y.org, 'zh-Hant'))
              .map((a) => (
                <tr key={a.email} className={a.email === editing ? 'bg-brand/5' : 'hover:bg-slate-50'}>
                  <td className="px-4 py-3 text-slate-900">{a.org}</td>
                  <td className="px-4 py-3 text-slate-700">{a.name}</td>
                  <td className="px-4 py-2 text-slate-700">
                    {a.email}
                    <CopyButton text={a.email} label="email" />
                  </td>
                  <td className="px-4 py-3 text-slate-700">{a.phone}</td>
                  <td className="px-4 py-3 text-slate-500">{date(a.createdAt)}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      className="font-medium text-brand hover:underline"
                      onClick={() => {
                        setDraft({ org: a.org, email: a.email, name: a.name, phone: a.phone })
                        setEditing(a.email)
                        setErrors({})
                      }}
                    >
                      編輯
                    </button>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </section>
      <form noValidate onSubmit={submit} className="card grid gap-5 sm:grid-cols-2 sm:items-end">
        <h2 className="font-semibold text-slate-900 sm:col-span-2">{editing ? `修改企業帳戶 ${editing}` : '開通企業帳戶'}</h2>
        <Field label="組織" required hint="名稱要跟保修單上的組織完全一樣" error={errors.org}>
          <input className="input" list="account-orgs" aria-label="組織" value={draft.org} aria-invalid={!!errors.org} onChange={set('org')} />
          <datalist id="account-orgs">
            {orgs.map((o) => (
              <option key={o} value={o} />
            ))}
          </datalist>
        </Field>
        <Field label="email" required hint={editing ? '改了之後要用新的 email 登入' : '用這個 email 登入、收驗證碼'} error={errors.email}>
          <input className="input" type="email" value={draft.email} aria-invalid={!!errors.email} onChange={set('email')} />
        </Field>
        <Field label="聯絡人" required error={errors.name}>
          <input className="input" value={draft.name} aria-invalid={!!errors.name} onChange={set('name')} />
        </Field>
        <Field label="聯絡電話" required error={errors.phone}>
          <input className="input" type="tel" value={draft.phone} aria-invalid={!!errors.phone} onChange={set('phone')} />
        </Field>
        <div className="flex justify-end gap-2 sm:col-span-2">
          {editing && (
            <button type="button" className="btn" onClick={reset}>
              取消
            </button>
          )}
          <button type="submit" className="btn btn-primary">
            {editing ? '儲存' : '開通'}
          </button>
        </div>
      </form>
    </div>
  )
}
