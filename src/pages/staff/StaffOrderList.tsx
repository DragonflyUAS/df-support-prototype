import { Link } from '@tanstack/react-router'
import { type FormEvent, useState } from 'react'
import { addOrder, useOrgs, useStaffOrders } from '../../data/staff-api.ts'
import { INTERNAL_STATUS_LABEL } from '../../domain/order.ts'
import { CopyButton, date, Field } from '../../ui.tsx'

/** 保修單列表：上面建單，下面是所有保修單，新的在前。剛建的那張在列表裡標底色 */
export function StaffOrderList() {
  const rows = useStaffOrders()
  const [created, setCreated] = useState<string>()
  return (
    <div className="grid gap-4">
      <h1 className="text-lg font-semibold text-slate-900">保修單</h1>
      <NewOrderForm created={created} onCreated={setCreated} />
      <OrderTable rows={rows} created={created} />
    </div>
  )
}

/** 保修單表格：保修單列表和組織頁共用；組織頁不顯示組織欄 */
export function OrderTable({ rows, created, showOrg = true }: { rows: ReturnType<typeof useStaffOrders>; created?: string; showOrg?: boolean }) {
  return (
    <section className="card overflow-x-auto p-0">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-slate-200 text-slate-500">
          <tr>
            {['保修單號', ...(showOrg ? ['組織'] : []), '後台狀態', '客戶看到的', '待客戶處理', '建單'].map((h) => (
              <th key={h} className="px-4 py-3 font-normal">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map(({ order: o, view }) => (
            <tr key={o.orderNo} className={o.orderNo === created ? 'bg-brand/5' : 'hover:bg-slate-50'}>
              <td className="px-4 py-2">
                <Link to="/staff/orders/$orderNo" params={{ orderNo: o.orderNo }} className="font-medium text-brand hover:underline">
                  {o.orderNo}
                </Link>
                <CopyButton text={o.orderNo} label="保修單號" />
              </td>
              {showOrg && (
                <td className="px-4 py-3 text-slate-700">
                  <Link to="/staff/orgs/$orgId" params={{ orgId: o.orgId }} className="hover:text-brand hover:underline">
                    {view.org}
                  </Link>
                </td>
              )}
              <td className="px-4 py-3 text-slate-700">{INTERNAL_STATUS_LABEL[o.status]}</td>
              <td className="px-4 py-3 text-slate-700">{view.headline}</td>
              <td className="px-4 py-3 text-slate-700">{view.todos.join('、') || '—'}</td>
              <td className="px-4 py-3 text-slate-500">{date(o.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

/** 建單：客服在 LINE OA 跟客戶確認狀況後選組織、填客戶 email，其他資料由客戶在保修單頁自己填。組織只能選既有的，新組織先到組織列表建立 */
function NewOrderForm({ created, onCreated }: { created?: string; onCreated: (orderNo: string) => void }) {
  const orgs = useOrgs()
  const [orgId, setOrgId] = useState('')
  const [email, setEmail] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})

  function submit(e: FormEvent) {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (!orgId) errs.org = '請選擇組織'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errs.email = '請填寫有效的 email'
    setErrors(errs)
    if (Object.keys(errs).length) return
    onCreated(addOrder({ orgId, email: email.trim() }))
    setOrgId('')
    setEmail('')
  }

  return (
    <form noValidate onSubmit={submit} className="card grid gap-4">
      <h2 className="font-semibold text-slate-900">建立保修單</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="組織"
          required
          hint={
            <>
              新組織要先到
              <Link to="/staff/orgs" className="text-brand hover:underline">
                組織列表
              </Link>
              建立
            </>
          }
          error={errors.org}
        >
          <select className="input" value={orgId} aria-invalid={!!errors.org} onChange={(e) => setOrgId(e.target.value)}>
            <option value="" disabled>
              選擇組織
            </option>
            {orgs.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="客戶 email" required hint="客戶用這個 email 收驗證碼和通知" error={errors.email}>
          <input className="input" type="email" value={email} aria-invalid={!!errors.email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
      </div>
      <div className="flex justify-end">
        <button type="submit" className="btn btn-primary">
          建立
        </button>
      </div>
      {created && (
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg bg-emerald-50 px-4 py-2.5 text-sm text-emerald-900">
          已建立保修單
          <span className="flex items-center font-semibold tracking-wide">
            {created}
            <CopyButton text={created} label="保修單號" />
          </span>
          <span>在 LINE 把單號給客戶；系統也寄了建單通知到客戶 email。</span>
          <Link to="/staff/orders/$orderNo" params={{ orderNo: created }} className="font-medium text-brand hover:underline">
            打開保修單
          </Link>
        </p>
      )}
    </form>
  )
}
