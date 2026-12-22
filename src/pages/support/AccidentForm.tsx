/**
 * 飛航事故報告：報修資料回答「發生飛航事故」才要填，每一欄都必填，跟保修團隊 Google 表單一樣。欄位定義在 ACCIDENT_SECTIONS。
 * 客戶在報修資料的「事故報告」分頁跟報修資料一起送；後台修改用這裡的 AccidentForm。
 */
import { type FormEvent, useState } from 'react'
import type { AccidentField, AccidentReport } from '../../domain/order.ts'
import { ACCIDENT_SECTIONS, addDays, missingAccident } from '../../domain/order.ts'
import { SAMPLE_ACCIDENT } from '../../domain/seed.ts'
import { Choice, Field, fileInput, Row } from '../../ui.tsx'
import { useDemoFill } from '../DemoToolbar.tsx'

/** 上傳檔案或貼連結二選一，跟報修資料的附件欄一樣；存檔名或網址 */
function FileOrLink({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [mode, setMode] = useState<'file' | 'link'>(/^https?:\/\//.test(value) ? 'link' : 'file')
  return (
    <div className="grid gap-2">
      <Choice
        options={[
          ['file', '上傳檔案'],
          ['link', '貼連結'],
        ]}
        value={mode}
        onChange={(v) => {
          setMode(v)
          onChange('')
        }}
      />
      {mode === 'link' ? (
        <input className="input" type="url" placeholder="https://" aria-label={`${label}連結`} value={value} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <>
          <input type="file" accept="image/*,video/*" aria-label={label} className={fileInput} onChange={(e) => onChange(e.target.files?.[0]?.name ?? '')} />
          {value && <p className="text-xs text-slate-500">已選：{value}</p>}
        </>
      )}
    </div>
  )
}

function Input({ f, value, invalid, onChange }: { f: AccidentField; value: string; invalid: boolean; onChange: (v: string) => void }) {
  if (f.type === 'file') return <FileOrLink label={f.label} value={value} onChange={onChange} />
  const common = { className: 'input', 'aria-label': f.label, 'aria-invalid': invalid, value, onChange: (e: { target: { value: string } }) => onChange(e.target.value) }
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

/** 事故報告的三段欄位，報修資料的分頁和後台修改的表單共用 */
export function AccidentFields({
  value,
  errors = {},
  onChange,
}: {
  value: AccidentReport
  errors?: Record<string, string>
  onChange: (key: string, v: string) => void
}) {
  return ACCIDENT_SECTIONS.map((s) => (
    // 說明在標題下，同一排一邊有說明、一邊沒有時，輸入框靠底對齊
    <fieldset key={s.title} className="grid gap-4 border-t border-slate-100 pt-5 first-of-type:border-0 first-of-type:pt-0 sm:grid-cols-2 sm:items-end">
      <legend className="mb-1 text-base font-semibold text-slate-900">{s.title}</legend>
      {s.fields.map((f) => (
        <Field key={f.key} label={f.label} hint={f.hint} required error={errors[f.key]} className={f.type === 'textarea' ? 'sm:col-span-2' : ''}>
          <Input f={f} value={value[f.key] ?? ''} invalid={!!errors[f.key]} onChange={(v) => onChange(f.key, v)} />
        </Field>
      ))}
    </fieldset>
  ))
}

/** 後台修改事故報告：跟客戶填的時候一樣，每一欄都要填 */
export function AccidentForm({ initial, onSubmit }: { initial: AccidentReport; onSubmit: (r: AccidentReport) => void }) {
  const [r, setR] = useState(initial)
  const [errors, setErrors] = useState<Record<string, string>>({})
  useDemoFill(() => {
    const day = addDays(new Date(), -1)
    // 已經帶入或填過的欄位（例如報修資料的序號）保留，其餘照範例報告填，事故日期改成昨天
    setR((x) => ({
      ...SAMPLE_ACCIDENT,
      takeoffAt: `${day}T09:30`,
      occurredAt: `${day}T09:42`,
      ...Object.fromEntries(Object.entries(x).filter(([, v]) => v.trim())),
    }))
    setErrors({})
  })

  function submit(e: FormEvent) {
    e.preventDefault()
    const missing = missingAccident(r)
    if (missing.length) return setErrors(Object.fromEntries(missing.map((k) => [k, '這一欄必填'])))
    onSubmit(Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v.trim()])))
  }
  const missingCount = Object.keys(errors).length

  return (
    <form noValidate onSubmit={submit} className="grid gap-6">
      <AccidentFields
        value={r}
        errors={errors}
        onChange={(key, v) => {
          setR((x) => ({ ...x, [key]: v }))
          setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => k !== key)))
        }}
      />
      <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-5">
        <button type="submit" className="btn btn-primary">
          儲存修改
        </button>
        {missingCount > 0 && <p className="text-sm text-rose-600">還有 {missingCount} 個欄位要處理</p>}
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
                {f.type === 'datetime' ? report[f.key]?.replace('T', ' ').replaceAll('-', '/') : report[f.key]}
              </Row>
            ))}
          </dl>
        </section>
      ))}
    </div>
  )
}
