/**
 * 飛航事故報告：報修資料裡回答「發生飛航事故」才出現。欄位定義在 ACCIDENT_SECTIONS，表單和唯讀共用。
 */
import { type FormEvent, useState } from 'react'
import type { AccidentField, AccidentReport } from '../../domain/order.ts'
import { ACCIDENT_SECTIONS, addDays } from '../../domain/order.ts'
import { Field, Row } from '../../ui.tsx'
import { useDemoFill } from '../DemoToolbar.tsx'

function Input({ f, value, invalid, onChange }: { f: AccidentField; value: string; invalid: boolean; onChange: (v: string) => void }) {
  const common = { className: 'input', 'aria-label': f.label, value, 'aria-invalid': invalid, onChange: (e: { target: { value: string } }) => onChange(e.target.value) }
  if (f.options) {
    return (
      <select {...common}>
        <option value="">請選擇</option>
        {f.options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    )
  }
  if (f.type === 'textarea') return <textarea {...common} rows={3} />
  return (
    <input
      {...common}
      type={f.type === 'datetime' ? 'datetime-local' : f.type === 'number' ? 'number' : 'text'}
      inputMode={f.type === 'number' ? 'decimal' : undefined}
      placeholder={f.placeholder}
    />
  )
}

export function AccidentForm({ initial, staff = false, onSubmit }: { initial: AccidentReport; staff?: boolean; onSubmit: (r: AccidentReport) => void }) {
  const [r, setR] = useState(initial)
  const [errors, setErrors] = useState<string[]>([])
  useDemoFill(() => {
    const day = addDays(new Date(), -1)
    setR((x) =>
      Object.fromEntries(
        ACCIDENT_SECTIONS.flatMap((s) => s.fields).map((f) => [
          f.key,
          x[f.key] ||
            f.placeholder ||
            (f.options?.[0] ?? (f.type === 'datetime' ? `${day}T09:30` : f.type === 'number' ? '35' : f.hint?.includes('「無」') ? '無' : `示範：${f.label}`)),
        ]),
      ),
    )
    setErrors([])
  })

  function submit(e: FormEvent) {
    e.preventDefault()
    const missing = ACCIDENT_SECTIONS.flatMap((s) => s.fields).flatMap((f) => (r[f.key]?.trim() ? [] : [f.key]))
    setErrors(missing)
    if (missing.length === 0) onSubmit(r)
  }

  return (
    <form noValidate onSubmit={submit} className="grid gap-6">
      {ACCIDENT_SECTIONS.map((s) => (
        <fieldset key={s.title} className="grid gap-4 border-t border-slate-100 pt-5 first:border-0 first:pt-0 sm:grid-cols-2">
          <legend className="mb-1 text-base font-semibold text-slate-900">{s.title}</legend>
          {s.fields.map((f) => (
            <Field
              key={f.key}
              label={f.label}
              hint={f.hint}
              error={errors.includes(f.key) ? '這一欄必填' : undefined}
              className={f.type === 'textarea' ? 'sm:col-span-2' : ''}
            >
              <Input
                f={f}
                value={r[f.key] ?? ''}
                invalid={errors.includes(f.key)}
                onChange={(v) => {
                  setR((x) => ({ ...x, [f.key]: v }))
                  setErrors((x) => x.filter((k) => k !== f.key))
                }}
              />
            </Field>
          ))}
        </fieldset>
      ))}
      <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-5">
        <button type="submit" className="btn btn-primary">
          {staff ? '儲存修改' : '送出飛航事故報告'}
        </button>
        {errors.length > 0 ? (
          <p className="text-sm text-rose-600">還有 {errors.length} 個欄位要處理</p>
        ) : (
          !staff && <p className="text-sm text-slate-500">送出後就不能修改，要更正請透過 LINE 聯繫客服</p>
        )}
      </div>
    </form>
  )
}

export function AccidentView({ report }: { report: AccidentReport }) {
  return (
    <div className="grid gap-4">
      {ACCIDENT_SECTIONS.map((s) => (
        <section key={s.title}>
          <h4 className="text-sm font-semibold text-slate-900">{s.title}</h4>
          <dl className="divide-y divide-slate-100">
            {s.fields.map((f) => (
              <Row key={f.key} label={f.label}>
                {f.type === 'datetime' ? report[f.key]?.replace('T', ' ') : report[f.key]}
              </Row>
            ))}
          </dl>
        </section>
      ))}
    </div>
  )
}
