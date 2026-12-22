import { Link, useParams } from '@tanstack/react-router'
import { type FormEvent, useState } from 'react'
import { addAccount, addOrg, renameOrg, updateAccount, useAccounts, useOrgs, useStaffOrders } from '../../data/staff-api.ts'
import type { Organization, OrgAccount } from '../../data/store.ts'
import { CopyButton, date, Field } from '../../ui.tsx'
import { OrderTable } from './StaffOrderList.tsx'

/** 組織列表：上面是所有組織，點名稱進組織頁看帳戶和保修單；下面新增組織。每個組織一定有組織帳戶，所以新增時一起開通第一個 */
export function StaffOrgs() {
  const orgs = useOrgs()
  const orders = useStaffOrders()
  const accounts = useAccounts()
  const [name, setName] = useState('')
  const [draft, setDraft] = useState<Draft>(EMPTY)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const set = (k: keyof Draft) => (e: { target: { value: string } }) => setDraft({ ...draft, [k]: e.target.value })

  function submit(e: FormEvent) {
    e.preventDefault()
    const org = name.trim()
    const account = trimmed(draft)
    const errs = accountErrors(account, accounts)
    const orgError = orgNameError(org, orgs)
    if (orgError) errs.org = orgError
    setErrors(errs)
    if (Object.keys(errs).length) return
    addOrg(org, account)
    setName('')
    setDraft(EMPTY)
  }

  return (
    <div className="mx-auto grid max-w-5xl gap-4">
      <h1 className="text-lg font-semibold text-slate-900">組織列表</h1>
      <section className="card overflow-x-auto p-0">
        <table className="w-full text-left text-sm whitespace-nowrap">
          <thead className="border-b border-slate-200 text-slate-500">
            <tr>
              {['組織', '保修單', '組織帳戶', '建立'].map((h) => (
                <th key={h} className="px-4 py-3 font-normal">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {orgs.map((o) => (
              <tr key={o.id} className="hover:bg-slate-50">
                <td className="px-4 py-3">
                  <Link to="/staff/orgs/$orgId" params={{ orgId: o.id }} className="font-medium text-brand hover:underline">
                    {o.name}
                  </Link>
                </td>
                <td className="px-4 py-3 text-slate-700">{orders.filter((x) => x.order.orgId === o.id).length}</td>
                {/* 一個組織可能有好幾個帳戶，一行一個 */}
                <td className="px-4 py-2 text-slate-700">
                  {accounts
                    .filter((a) => a.orgId === o.id)
                    .map((a) => (
                      <p key={a.email}>
                        {a.email}
                        <CopyButton text={a.email} label="email" />
                      </p>
                    ))}
                </td>
                <td className="px-4 py-3 text-slate-500">{date(o.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <form noValidate onSubmit={submit} className="card grid gap-5">
        <h2 className="font-semibold text-slate-900">新增組織</h2>
        <Field label="組織名稱" required hint="用正式全名，例如「新北市政府消防局」" error={errors.org}>
          <input className="input" value={name} aria-invalid={!!errors.org} onChange={(e) => setName(e.target.value)} />
        </Field>
        <div className="grid gap-5 border-t border-slate-100 pt-4 sm:grid-cols-3 sm:items-start">
          <div className="sm:col-span-3">
            <h3 className="text-sm font-semibold text-slate-900">組織帳戶</h3>
            <p className="text-xs text-slate-500">跟組織一起開通，用這個 email 登入看得到組織所有的保修單；其他帳戶之後在組織頁開通</p>
          </div>
          <AccountFields draft={draft} set={set} errors={errors} />
        </div>
        <div className="flex justify-end">
          <button type="submit" className="btn btn-primary">
            新增
          </button>
        </div>
      </form>
    </div>
  )
}

type Draft = Pick<OrgAccount, 'email' | 'name' | 'phone'>
const EMPTY: Draft = { email: '', name: '', phone: '' }
const trimmed = (d: Draft): Draft => ({ email: d.email.trim(), name: d.name.trim(), phone: d.phone.trim() })

/** 組織帳戶三欄的檢查：都必填；email 是登入帳號，所有組織之間都不能重複，修改時 editing 是原本的 email */
function accountErrors(d: Draft, all: OrgAccount[], editing?: string) {
  const errs: Record<string, string> = {}
  if (!d.name) errs.name = '這一欄必填'
  if (!d.phone) errs.phone = '這一欄必填'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) errs.email = '請填寫有效的 email'
  else if (all.some((a) => a.email === d.email.toLowerCase() && a.email !== editing)) errs.email = '這個 email 已經開通'
  return errs
}

/** 組織帳戶的 email、聯絡人、聯絡電話：新增組織和組織頁的開通／修改共用 */
function AccountFields({
  draft,
  set,
  errors,
  editing,
}: {
  draft: Draft
  set: (k: keyof Draft) => (e: { target: { value: string } }) => void
  errors: Record<string, string>
  editing?: boolean
}) {
  return (
    <>
      <Field label="email" required hint={editing ? '改了之後要用新的 email 登入' : '用這個 email 登入、收驗證碼'} error={errors.email}>
        <input className="input" type="email" value={draft.email} aria-invalid={!!errors.email} onChange={set('email')} />
      </Field>
      <Field label="聯絡人" required error={errors.name}>
        <input className="input" value={draft.name} aria-invalid={!!errors.name} onChange={set('name')} />
      </Field>
      <Field label="聯絡電話" required error={errors.phone}>
        <input className="input" type="tel" value={draft.phone} aria-invalid={!!errors.phone} onChange={set('phone')} />
      </Field>
    </>
  )
}

/** 組織名稱檢查：必填、不能跟其他組織重複；改名時 self 是自己的 id */
function orgNameError(name: string, orgs: Organization[], self?: string) {
  if (!name) return '這一欄必填'
  if (orgs.some((o) => o.name === name && o.id !== self)) return '這個組織已經存在'
  return ''
}

/** 組織頁：組織名稱（可改名）、組織帳戶（開通和修改）、這個組織的保修單 */
export function StaffOrg() {
  const { orgId = '' } = useParams({ strict: false })
  const org = useOrgs().find((o) => o.id === orgId)
  const orders = useStaffOrders().filter((x) => x.order.orgId === orgId)
  if (!org) return <p className="card">查不到這個組織</p>
  return (
    <div className="mx-auto grid max-w-5xl gap-4">
      <Link to="/staff/orgs" className="text-sm text-slate-500 hover:text-slate-900">
        ← 組織列表
      </Link>
      <NameCard org={org} />
      <h2 className="mt-2 font-semibold text-slate-900">組織帳戶</h2>
      <Accounts orgId={org.id} />
      <h2 className="mt-2 font-semibold text-slate-900">保修單</h2>
      {orders.length ? <OrderTable rows={orders} showOrg={false} /> : <p className="card text-sm text-slate-500">還沒有保修單</p>}
    </div>
  )
}

/** 組織名稱：改名後這個組織所有的保修單、帳戶、報告都顯示新名稱 */
function NameCard({ org }: { org: Organization }) {
  const orgs = useOrgs()
  const [draft, setDraft] = useState<string>()
  const [error, setError] = useState('')

  function save(e: FormEvent) {
    e.preventDefault()
    const next = (draft ?? '').trim()
    const err = orgNameError(next, orgs, org.id)
    setError(err)
    if (err) return
    renameOrg(org.id, next)
    setDraft(undefined)
  }

  if (draft !== undefined) {
    return (
      <form noValidate onSubmit={save} className="card grid gap-4">
        <Field label="組織名稱" required hint="改名後，這個組織所有的保修單、帳戶和報告都顯示新名稱" error={error}>
          <input className="input" autoFocus value={draft} aria-invalid={!!error} onChange={(e) => (setDraft(e.target.value), setError(''))} />
        </Field>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn" onClick={() => (setDraft(undefined), setError(''))}>
            取消
          </button>
          <button type="submit" className="btn btn-primary">
            儲存
          </button>
        </div>
      </form>
    )
  }
  return (
    <section className="card flex flex-wrap items-center justify-between gap-3">
      <div>
        <p className="text-xs text-slate-500">組織</p>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">{org.name}</h1>
      </div>
      <button type="button" className="btn h-9" onClick={() => setDraft(org.name)}>
        改名
      </button>
    </section>
  )
}

/** 組織帳戶：客服開通 email、填聯絡人，用這個 email 登入就看得到這個組織所有的保修單。開通後每一欄都能改 */
function Accounts({ orgId }: { orgId: string }) {
  const all = useAccounts()
  const accounts = all.filter((a) => a.orgId === orgId)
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
    const next = trimmed(draft)
    const errs = accountErrors(next, all, editing)
    setErrors(errs)
    if (Object.keys(errs).length) return
    if (editing) updateAccount(editing, next)
    else addAccount({ ...next, orgId })
    reset()
  }

  return (
    <>
      <section className="card overflow-x-auto p-0">
        <table className="w-full text-left text-sm whitespace-nowrap">
          <thead className="border-b border-slate-200 text-slate-500">
            <tr>
              {['聯絡人', 'Email', '聯絡電話', '開通', ''].map((h) => (
                <th key={h} className="px-4 py-3 font-normal">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {accounts.map((a) => (
              <tr key={a.email} className={a.email === editing ? 'bg-brand/5' : 'hover:bg-slate-50'}>
                <td className="px-4 py-3 text-slate-900">{a.name}</td>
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
                      setDraft({ email: a.email, name: a.name, phone: a.phone })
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
      <form noValidate onSubmit={submit} className="card grid gap-5 sm:grid-cols-3 sm:items-start">
        <h3 className="font-semibold text-slate-900 sm:col-span-3">{editing ? `修改組織帳戶 ${editing}` : '開通組織帳戶'}</h3>
        <AccountFields draft={draft} set={set} errors={errors} editing={!!editing} />
        <div className="flex justify-end gap-2 sm:col-span-3">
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
    </>
  )
}
