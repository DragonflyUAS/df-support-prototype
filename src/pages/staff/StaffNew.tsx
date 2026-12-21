import { Link } from '@tanstack/react-router'
import { type FormEvent, useState } from 'react'
import { addOrder, useStaffOrders } from '../../data/staff-api.ts'
import type { ReturnMethod, SendMethod } from '../../domain/order.ts'
import { RETURN_METHOD_LABEL, SEND_METHOD_LABEL } from '../../domain/order.ts'
import { Choice, Field } from '../../ui.tsx'

const UNSET = 'unset'

/** 客服在 LINE OA 跟客戶確認狀況後建單；其他資料由客戶在保修單頁自己填 */
export function StaffNew() {
  const orgs = [...new Set(useStaffOrders().map((x) => x.order.org))]
  const [org, setOrg] = useState('')
  const [email, setEmail] = useState('')
  const [send, setSend] = useState<SendMethod | typeof UNSET>(UNSET)
  const [ret, setRet] = useState<ReturnMethod | typeof UNSET>(UNSET)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [created, setCreated] = useState<string>()

  function submit(e: FormEvent) {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (!org.trim()) errs.org = '這一欄必填'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errs.email = '請填寫有效的 email'
    setErrors(errs)
    if (Object.keys(errs).length) return
    setCreated(
      addOrder({
        org: org.trim(),
        email: email.trim(),
        sendMethod: send === UNSET ? undefined : send,
        returnMethod: ret === UNSET ? undefined : ret,
      }),
    )
  }

  if (created) {
    return (
      <section className="card mx-auto grid max-w-xl gap-3">
        <p className="text-sm text-slate-500">已建立保修單</p>
        <p className="text-3xl font-bold tracking-wide text-slate-900">{created}</p>
        <p className="text-sm text-slate-600">在 LINE 把單號給客戶，請客戶到支援服務用單號登入、填寫報修資料。系統也寄了一封建單通知到客戶 email。</p>
        <div className="flex gap-2">
          <Link to="/staff/orders/$orderNo" params={{ orderNo: created }} className="btn btn-primary">
            打開保修單
          </Link>
          <button type="button" className="btn" onClick={() => (setCreated(undefined), setOrg(''), setEmail(''), setSend(UNSET), setRet(UNSET))}>
            再建一張
          </button>
        </div>
      </section>
    )
  }

  return (
    <form noValidate onSubmit={submit} className="card mx-auto grid max-w-xl gap-5">
      <h1 className="text-lg font-semibold text-slate-900">建立保修單</h1>
      <Field label="組織" hint="選既有的組織，或輸入新的" error={errors.org}>
        <input className="input" list="orgs" aria-label="組織" value={org} aria-invalid={!!errors.org} onChange={(e) => setOrg(e.target.value)} />
        <datalist id="orgs">
          {orgs.map((o) => (
            <option key={o} value={o} />
          ))}
        </datalist>
      </Field>
      <Field label="客戶 email" hint="客戶用這個 email 收驗證碼和通知" error={errors.email}>
        <input className="input" type="email" value={email} aria-invalid={!!errors.email} onChange={(e) => setEmail(e.target.value)} />
      </Field>
      <Field label="送修方式" hint="不指定就由客戶在報修資料選">
        <Choice options={[[UNSET, '不指定'], ...(Object.entries(SEND_METHOD_LABEL) as [SendMethod, string][])]} value={send} onChange={setSend} />
      </Field>
      <Field label="交還方式" hint="不指定就由客戶在報修資料選">
        <Choice options={[[UNSET, '不指定'], ...(Object.entries(RETURN_METHOD_LABEL) as [ReturnMethod, string][])]} value={ret} onChange={setRet} />
      </Field>
      <div>
        <button type="submit" className="btn btn-primary">
          建立保修單
        </button>
      </div>
    </form>
  )
}
