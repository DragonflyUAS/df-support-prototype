/**
 * 報修資料：客戶在保修單頁填寫，後台修改時共用同一份表單。欄位來源是保修團隊現用的 Google 表單。
 * 客戶填的時候一個群組一頁：聯絡資料、送修項目、異常說明、事故報告（選填）、同意聲明，對應報修申請分頁左側清單，最後一頁一次送出。
 * 哪一頁由保修單頁決定（step / onStep），表單自己保留填到一半的內容。後台修改只有前三個群組，排在同一頁。
 * 「本次是否發生飛航事故」客戶端放在事故報告頁的第一題，後台放在異常說明裡。
 */
import { type FormEvent, type ReactNode, useEffect, useState } from 'react'
import type { AccidentReport, RepairInfo } from '../../domain/order.ts'
import { ACCIDENT_FIELDS, accidentPrefill, addDays, MODELS, missingAccident, OTHER, PARTS, STANDARD_KIT, serialGuide } from '../../domain/order.ts'
import { SAMPLE_ACCIDENT } from '../../domain/seed.ts'
import { Choice, Field, fileInput, Row, YES_NO } from '../../ui.tsx'
import { useDemoFill } from '../DemoToolbar.tsx'
import { AccidentFields } from './AccidentForm.tsx'

type YesNo = 'yes' | 'no'

export type InfoStep = 'contact' | 'item' | 'issue' | 'accident' | 'consent'
const STEPS: InfoStep[] = ['contact', 'item', 'issue', 'accident', 'consent']
// 送出時有錯，跳到第一個有錯的頁
const STEP_OF: Record<string, InfoStep> = {
  name: 'contact',
  phone: 'contact',
  address: 'contact',
  holidayReceive: 'contact',
  model: 'item',
  serial: 'item',
  kitItems: 'item',
  part: 'item',
  description: 'issue',
  attachment: 'issue',
  inFlight: 'issue',
  accident: 'accident',
  agreed: 'consent',
  ...Object.fromEntries(ACCIDENT_FIELDS.map((f) => [f.key, 'accident'])),
}

// 文字照保修團隊 Google 表單。填表聲明原本在表單開頭寫「以下述所填資料」，這裡放在最後，改成「所填資料」
export const AGREEMENTS: { title: string; body?: string; label: string }[] = [
  { title: '填表聲明', label: '本人確認所填資料均為真實，若提供資料不實，致使影響維修進度或結果，願自行負擔相關責任。' },
  {
    title: '個資蒐集使用同意授權',
    body: [
      '翔隆航太股份有限公司之客戶因維修服務、技術支援等必要而提供相關個人資料，本公司將依誠實及信用方法蒐集、處理及利用所提供之個人資料直至蒐集目的消失為止。',
      '個人資料可能提供予設備原廠、物流公司、代理商或授權維修中心等單位，以利維修處理作業。',
      '客戶得依《個人資料保護法第3條》，向本公司請求行使相關權利。',
      '若不同意相關個人資料之蒐集、利用及處理，本公司將無法受理異常維修服務案件。',
    ].join('\n'),
    label: '本人已充分理解上述內容，並願意提供個人資料予翔隆航太股份有限公司使用。',
  },
  {
    title: '媒體檔案備份',
    body: '在設備異常排錯或送修前，請務必先將重要媒體檔案進行備份，以避免處理過程中導致檔案遺失。',
    label: '已瞭解上述媒體檔案備份說明。',
  },
  {
    title: '韌體更新說明',
    body: '為排除因舊版韌體版本落差所造成之異常問題，翔隆航太將對設備執行韌體更新，以進一步釐清異常原因或確保設備運作正常。',
    label: '已瞭解上述韌體更新說明。',
  },
]

interface Draft {
  unit: string
  name: string
  phone: string
  address: string
  holidayReceive?: YesNo
  model: string
  customModel: string
  kind: 'kit' | 'part'
  serial: string
  kitItems: string[]
  kitText: string
  part: string
  customPart: string
  description: string
  attachMode: 'file' | 'link'
  attachment: string
  inFlight?: YesNo
  flightLog: string
  accident?: YesNo
  agreed: boolean[]
}

const yn = (b: boolean): YesNo => (b ? 'yes' : 'no')

function toDraft(info: RepairInfo | undefined): Draft {
  const agreed = AGREEMENTS.map(() => !!info)
  if (!info) {
    return {
      // 型號預設 Skydio X10，配備清單跟換型號時一樣帶入
      unit: '', name: '', phone: '', address: '', model: 'Skydio X10', customModel: '', kind: 'kit', serial: '',
      kitItems: STANDARD_KIT['Skydio X10'], kitText: '', part: '', customPart: '', description: '', attachMode: 'file', attachment: '', flightLog: '', agreed,
    }
  }
  const knownModel = MODELS.includes(info.model)
  const knownPart = !info.part || PARTS.includes(info.part)
  return {
    ...info,
    holidayReceive: yn(info.holidayReceive),
    inFlight: yn(info.inFlight),
    accident: info.inFlight ? yn(info.accident) : undefined,
    model: knownModel ? info.model : OTHER,
    customModel: knownModel ? '' : info.model,
    kitText: knownModel ? '' : info.kitItems.join('\n'),
    part: knownPart ? info.part : OTHER,
    customPart: knownPart ? '' : info.part,
    attachMode: /^https?:\/\//.test(info.attachment) ? 'link' : 'file',
    agreed,
  }
}

function validate(d: Draft, staff: boolean, report: AccidentReport) {
  const e: Record<string, string> = {}
  const need = (key: string, ok: unknown, msg = '這一欄必填') => {
    if (!ok) e[key] = msg
  }
  need('name', d.name.trim())
  need('phone', d.phone.trim())
  need('address', d.address.trim())
  need('holidayReceive', d.holidayReceive, '請選擇')
  need('model', d.model && (d.model !== OTHER || d.customModel.trim()), d.model ? '請填寫型號' : '請選擇')
  need('serial', d.serial.trim())
  if (d.kind === 'kit') need('kitItems', d.model === OTHER ? d.kitText.trim() : d.kitItems.length, '請列出箱內有哪些東西')
  else need('part', d.part && (d.part !== OTHER || d.customPart.trim()), d.part ? '請填寫是哪一種配件' : '請選擇')
  need('description', d.description.trim())
  need('attachment', d.attachment.trim(), '請上傳檔案或貼上連結')
  need('inFlight', d.inFlight, '請選擇')
  // 飛行中還沒回答時事故報告頁照常顯示，這一題一樣要答
  if (d.inFlight !== 'no') need('accident', d.accident, '請選擇')
  // 事故報告客戶端才在這份表單裡填；後台另外修改
  if (!staff && d.inFlight !== 'no' && d.accident === 'yes') for (const k of missingAccident(report)) e[k] = '這一欄必填'
  if (!staff) need('agreed', d.agreed.every(Boolean), '全部勾選才能送出')
  return e
}

function toInfo(d: Draft): RepairInfo {
  const model = d.model === OTHER ? d.customModel.trim() : d.model
  const inFlight = d.inFlight === 'yes'
  return {
    unit: d.unit.trim(),
    name: d.name.trim(),
    phone: d.phone.trim(),
    address: d.address.trim(),
    holidayReceive: d.holidayReceive === 'yes',
    model,
    kind: d.kind,
    serial: d.serial.trim(),
    kitItems:
      d.kind !== 'kit'
        ? []
        : d.model === OTHER
          ? d.kitText.split('\n').map((s) => s.trim()).filter(Boolean)
          : d.kitItems,
    part: d.kind === 'part' ? (d.part === OTHER ? d.customPart.trim() : d.part) : '',
    description: d.description.trim(),
    attachment: d.attachment.trim(),
    inFlight,
    flightLog: inFlight ? d.flightLog : '',
    accident: inFlight && d.accident === 'yes',
  }
}

const ERROR_KEY: Record<string, string> = { customModel: 'model', kitText: 'kitItems', customPart: 'part' }


function Section({ title, hideTitle, children }: { title: string; hideTitle: boolean; children: ReactNode }) {
  return (
    <fieldset className="grid gap-4 border-t border-slate-100 pt-5 first:border-0 first:pt-0">
      {/* 客戶端一個群組一頁，頁面標題已經是群組名稱 */}
      <legend className={hideTitle ? 'sr-only' : 'mb-1 text-base font-semibold text-slate-900'}>{title}</legend>
      {children}
    </fieldset>
  )
}

export function RepairInfoForm({
  org,
  email,
  initial,
  staff = false,
  step = 'contact',
  onStep = () => {},
  onSkipAccident,
  onFilled,
  onSubmit,
}: {
  org: string
  email: string
  initial?: RepairInfo
  /** 後台修改：不用勾送出前確認 */
  staff?: boolean
  /** 客戶填寫時目前在哪一步，和換步的方法 */
  step?: InfoStep
  onStep?: (s: InfoStep) => void
  /** 客戶答「異常沒有發生在飛行中」時用不到事故報告，保修單頁據此把清單裡的事故報告變灰 */
  onSkipAccident?: (skip: boolean) => void
  /** 客戶填寫時，必填都填好的頁；保修單頁據此在清單打勾 */
  onFilled?: (steps: InfoStep[]) => void
  onSubmit: (info: RepairInfo, accident?: AccidentReport) => void
}) {
  const [d, setD] = useState(() => toDraft(initial))
  // 事故報告只記客戶自己填的；序號欄沒動過時，顯示報修資料當下填的序號
  const [acc, setAcc] = useState<AccidentReport>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const set = (patch: Partial<Draft>) => {
    setD((x) => ({ ...x, ...patch }))
    // 「其他」的文字欄改了，錯誤訊息記在對應的選項欄上
    const cleared = Object.keys(patch).map((k) => ERROR_KEY[k] ?? k)
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !cleared.includes(k))))
  }
  // 一鍵填表走「發生飛航事故」這條路，連事故報告一起填；飛行器序號留給報修資料帶入
  useDemoFill(() => {
    const day = addDays(new Date(), -1)
    const sample: AccidentReport = { ...SAMPLE_ACCIDENT, takeoffAt: `${day}T09:30`, occurredAt: `${day}T09:42` }
    delete sample.aircraftSerial
    setAcc(sample)
    setD((x) => ({
      ...x,
      unit: '特種搜救大隊',
      name: '黃柏翰',
      phone: '0912-345-678',
      address: '新北市板橋區南雅南路二段 15 號',
      holidayReceive: 'no',
      model: 'Skydio X10',
      kind: 'kit',
      serial: 'SkydioX10-2468',
      kitItems: STANDARD_KIT['Skydio X10'],
      description: '山區搜索訓練時出現 GPS 訊號弱警示，機體偏移後失去影像，返航途中墜地，右前機臂斷裂。',
      attachMode: 'link',
      attachment: 'https://drive.google.com/file/d/1Qx7mK2vR9tLp4WcZ8nHs3YbE6uJd0aFg/view',
      inFlight: 'yes',
      flightLog: 'IMG_2481.jpg',
      accident: 'yes',
      agreed: x.agreed.map(() => true),
    }))
    setErrors({})
  })
  const text = (key: 'unit' | 'name' | 'phone' | 'address' | 'customModel' | 'serial' | 'customPart' | 'description' | 'attachment' | 'kitText') => ({
    value: d[key],
    'aria-invalid': !!errors[key],
    onChange: (e: { target: { value: string } }) => set({ [key]: e.target.value }),
  })

  const serial = serialGuide(d.model, d.kind === 'kit' ? '飛行器' : d.part)

  // 飛行中還沒回答時，事故報告頁照常顯示；送出前一定要回答，所以送出時等同「飛行中而且發生事故」
  const accidentOn = d.inFlight !== 'no' && d.accident === 'yes'
  const skipAccident = d.inFlight === 'no'
  useEffect(() => onSkipAccident?.(skipAccident), [skipAccident])
  const report = { ...accidentPrefill(toInfo(d)), ...acc }
  const now = validate(d, staff, report)
  const missingIn = (st: InfoStep) => Object.fromEntries(Object.entries(now).filter(([k]) => STEP_OF[k] === st))
  const filled = STEPS.filter((st) => !(st === 'accident' && skipAccident) && !Object.keys(missingIn(st)).length)
  useEffect(() => onFilled?.(filled), [filled.join()])
  const accidentQuestion = (
    <Field label="本次是否發生飛航事故" required hint="飛行中失聯、失控、飛丟、墜落、碰撞，或造成人員受傷、他人財物損壞" error={errors.accident}>
      <Choice options={YES_NO} value={d.accident} invalid={!!errors.accident} onChange={(v) => set({ accident: v })} />
    </Field>
  )

  function submit(e: FormEvent) {
    e.preventDefault()
    // 只有最後一步的送出鈕算數：前面幾步在輸入框按 Enter 不送出
    if (!staff && step !== 'consent') return
    const errs = validate(d, staff, report)
    setErrors(errs)
    if (Object.keys(errs).length) {
      const first = STEPS.find((st) => Object.keys(errs).some((k) => STEP_OF[k] === st))
      if (first) onStep(first)
      return
    }
    // 發生飛航事故的，事故報告連同帶入的序號一起送
    onSubmit(toInfo(d), accidentOn ? Object.fromEntries(Object.entries(report).map(([k, v]) => [k, v.trim()])) : undefined)
  }

  const infoErrors = Object.keys(errors).filter((k) => k !== 'agreed').length
  const errorNote = (st: InfoStep) => {
    const n = Object.keys(errors).filter((k) => STEP_OF[k] === st).length
    return n > 0 && <p className="text-sm text-rose-600">還有 {n} 個欄位要處理</p>
  }
  // 「繼續」先檢查這一頁：有缺就標出來、留在這頁。左側清單直接點去別頁不擋
  const next = (st: InfoStep, to: InfoStep) => {
    const missing = missingIn(st)
    if (!Object.keys(missing).length) return onStep(to)
    setErrors((e) => ({ ...Object.fromEntries(Object.entries(e).filter(([k]) => STEP_OF[k] !== st)), ...missing }))
  }
  const footer = (st: InfoStep, to: InfoStep) => (
    <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 px-5 py-1.5">
      <div className="mr-auto">{errorNote(st)}</div>
      <button type="button" className="btn btn-primary h-9" onClick={() => next(st, to)}>
        繼續
      </button>
    </div>
  )
  // 客戶端放在保修單頁的卡片裡：桌機版卡片高度固定，欄位在中間捲動，「繼續」和送出鈕固定在卡片底部
  const page = (st: InfoStep, body: ReactNode, foot: ReactNode) => (
    <div key={st} hidden={step !== st} className="flex flex-col md:min-h-0 md:flex-1">
      <div className="grid content-start gap-6 px-5 py-4 md:min-h-0 md:flex-1 md:overflow-y-auto">{body}</div>
      {foot}
    </div>
  )

  const sections: Record<'contact' | 'item' | 'issue', ReactNode> = {
    contact: (
      <Section hideTitle={!staff} title="聯絡資料">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="組織">
            <input className="input" disabled value={org} />
          </Field>
          <Field label="聯絡 email（登入用）">
            <input className="input" disabled value={email} />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="單位">
            <input className="input" {...text('unit')} />
          </Field>
          <Field label="填表人姓名" required error={errors.name}>
            <input className="input" autoComplete="name" {...text('name')} />
          </Field>
          <Field label="聯絡電話" required error={errors.phone}>
            <input className="input" type="tel" autoComplete="tel" {...text('phone')} />
          </Field>
          <Field label="國定假日是否有人收件" required error={errors.holidayReceive}>
            <Choice options={YES_NO} value={d.holidayReceive} invalid={!!errors.holidayReceive} onChange={(v) => set({ holidayReceive: v })} />
          </Field>
        </div>
        <Field label="聯絡地址" required hint="收件和交還都用這個地址" error={errors.address}>
          <input className="input" autoComplete="street-address" {...text('address')} />
        </Field>
      </Section>
    ),
    item: (
      <Section hideTitle={!staff} title="送修項目">
        <Field label="設備型號" required error={errors.model}>
          <Choice
            options={[...MODELS, OTHER].map((m) => [m, m] as const)}
            value={d.model || undefined}
            invalid={!!errors.model}
            onChange={(v) => set({ model: v, kitItems: STANDARD_KIT[v] ?? [] })}
          />
          {d.model === OTHER && <input className="input mt-2" placeholder="請填寫型號" aria-label="型號" {...text('customModel')} />}
        </Field>
        <Field label="送修類型" required>
          <Choice
            options={[
              ['kit', '整箱送回'],
              ['part', '單一配件'],
            ]}
            value={d.kind}
            onChange={(v) => set({ kind: v })}
          />
        </Field>

        {d.kind === 'kit' ? (
          <>
            <Field label="飛行器序號" required hint={serial.where} error={errors.serial}>
              <input className="input" placeholder={serial.example} {...text('serial')} />
            </Field>
            <Field label="箱內物品" required hint={d.model === OTHER ? '一行一樣' : d.model ? '沒有寄的請取消勾選' : undefined} error={errors.kitItems}>
              {d.model === OTHER ? (
                <textarea className="input" rows={4} aria-label="箱內物品" {...text('kitText')} />
              ) : d.model ? (
                <div className="grid gap-2 sm:grid-cols-2">
                  {(STANDARD_KIT[d.model] ?? []).map((item) => (
                    <label key={item} className="flex items-center gap-2 text-sm text-slate-800">
                      <input
                        type="checkbox"
                        className="size-4 accent-brand"
                        checked={d.kitItems.includes(item)}
                        onChange={(e) =>
                          set({ kitItems: e.target.checked ? [...d.kitItems, item] : d.kitItems.filter((x) => x !== item) })
                        }
                      />
                      {item}
                    </label>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500">先選設備型號</p>
              )}
            </Field>
          </>
        ) : (
          <>
            <Field label="異常設備" required error={errors.part}>
              <Choice
                options={[...PARTS, OTHER].map((p) => [p, p] as const)}
                value={d.part || undefined}
                invalid={!!errors.part}
                onChange={(v) => set({ part: v })}
              />
              {d.part === OTHER && <input className="input mt-2" placeholder="請填寫是哪一種配件" aria-label="配件名稱" {...text('customPart')} />}
            </Field>
            <Field label="異常設備序號" required hint={d.part ? serial.where : undefined} error={errors.serial}>
              <input className="input" placeholder={serial.example} {...text('serial')} />
            </Field>
          </>
        )}
      </Section>
    ),
    issue: (
      <Section hideTitle={!staff} title="異常說明">
        <Field label="異常狀態詳述" required hint="什麼情況下發生、出現什麼狀況，例如「飛行器斷訊未返航」「電池插上充電座後指示燈不亮」" error={errors.description}>
          <textarea className="input" rows={4} {...text('description')} />
        </Field>
        <Field label="異常狀態附件" required hint="一鏡到底、拍到序號的照片或影片；檔案太大可以改貼連結" error={errors.attachment}>
          <div className="mb-2">
            <Choice
              options={[
                ['file', '上傳檔案'],
                ['link', '貼連結'],
              ]}
              value={d.attachMode}
              onChange={(v) => set({ attachMode: v, attachment: '' })}
            />
          </div>
          {d.attachMode === 'link' ? (
            <input className="input" type="url" placeholder="https://" aria-label="異常狀態附件連結" {...text('attachment')} />
          ) : (
            <>
              <input type="file" accept="image/*,video/*" aria-label="異常狀態附件" className={fileInput} onChange={(e) => set({ attachment: e.target.files?.[0]?.name ?? '' })} />
              {d.attachment && <p className="mt-1 text-xs text-slate-500">已選：{d.attachment}</p>}
            </>
          )}
        </Field>
        <Field label="異常是否發生在飛行中" required hint="飛行器起飛後到降落前發生的選「是」" error={errors.inFlight}>
          <Choice options={YES_NO} value={d.inFlight} invalid={!!errors.inFlight} onChange={(v) => set({ inFlight: v })} />
        </Field>
        {d.inFlight === 'yes' && (
          <>
            <Field label="Flight Log 上傳完成畫面" hint="先把 Flight Log 與 Debug Logs 上傳到 Skydio Support，再翻拍遙控器上的完成畫面">
              <input type="file" accept="image/*" aria-label="Flight Log 上傳完成畫面" className={fileInput} onChange={(e) => set({ flightLog: e.target.files?.[0]?.name ?? '' })} />
              {d.flightLog && <p className="mt-1 text-xs text-slate-500">已選：{d.flightLog}</p>}
            </Field>
            {staff && accidentQuestion}
          </>
        )}
      </Section>
    ),
  }

  if (staff) {
    return (
      <form noValidate onSubmit={submit} className="grid gap-6">
        {sections.contact}
        {sections.item}
        {sections.issue}
        <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-5">
          <button type="submit" className="btn btn-primary">
            儲存修改
          </button>
          {infoErrors > 0 && <p className="text-sm text-rose-600">還有 {infoErrors} 個欄位要處理</p>}
        </div>
      </form>
    )
  }

  // 每一頁都留在畫面上、只是藏起來，換頁時填到一半的內容還在
  return (
    <form noValidate onSubmit={submit} className="flex flex-col md:min-h-0 md:flex-1">
      {page('contact', sections.contact, footer('contact', 'item'))}
      {page('item', sections.item, footer('item', 'issue'))}
      {page('issue', sections.issue, footer('issue', skipAccident ? 'consent' : 'accident'))}
      {page(
        'accident',
        <>
          {accidentQuestion}
          {accidentOn && (
            <>
              <p className="text-sm text-slate-600">記下事故經過，幫助我們判斷損壞原因。</p>
              <AccidentFields
                value={report}
                errors={errors}
                onChange={(key, v) => {
                  setAcc((x) => ({ ...x, [key]: v }))
                  setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => k !== key)))
                }}
              />
            </>
          )}
        </>,
        footer('accident', 'consent'),
      )}
      {page(
        'consent',
        <div className="grid gap-5">
          {AGREEMENTS.map((a, i) => (
            <div key={a.title} className="grid gap-1.5">
              <p className="text-sm font-medium text-slate-900">{a.title}</p>
              {a.body && <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs leading-relaxed whitespace-pre-line text-slate-600">{a.body}</p>}
              <label className="flex items-start gap-2.5 text-sm text-slate-700">
                <input
                  type="checkbox"
                  className="mt-0.5 size-4 shrink-0 accent-brand"
                  checked={d.agreed[i]}
                  onChange={(e) => set({ agreed: d.agreed.map((x, j) => (j === i ? e.target.checked : x)) })}
                />
                {a.label}
              </label>
            </div>
          ))}
          {errors.agreed && <p className="text-xs text-rose-600">{errors.agreed}</p>}
        </div>,
        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 px-5 py-1.5">
          <p className="mr-auto text-sm text-slate-500">送出後就不能修改，要更正請透過 LINE 聯繫客服</p>
          <button type="submit" className="btn btn-primary h-9">
            送出報修資料
          </button>
        </div>,
      )}
    </form>
  )
}

const yesNo = (b: boolean) => (b ? '是' : '否')

export function RepairInfoView({
  org,
  email,
  info,
  part,
}: {
  org: string
  email: string
  info: RepairInfo
  /** 只顯示一個群組；不給就全部顯示 */
  part?: 'contact' | 'item' | 'issue'
}) {
  const show = (p: typeof part) => !part || part === p
  return (
    <dl className="divide-y divide-slate-100">
      {show('contact') && (
        <>
      <Row label="組織">{[org, info.unit].filter(Boolean).join('・')}</Row>
      <Row label="聯絡 email">{email}</Row>
      <Row label="填表人">{info.name}</Row>
      <Row label="聯絡電話">{info.phone}</Row>
      <Row label="聯絡地址">{info.address}</Row>
      <Row label="國定假日收件">{yesNo(info.holidayReceive)}</Row>
        </>
      )}
      {show('item') && (
        <>
      <Row label="設備型號">{info.model}</Row>
      {info.kind === 'kit' ? (
        <>
          <Row label="送修類型">整箱送回</Row>
          <Row label="飛行器序號">{info.serial}</Row>
          <Row label="箱內物品">{info.kitItems.join('、')}</Row>
        </>
      ) : (
        <>
          <Row label="送修類型">單一配件</Row>
          <Row label="異常設備">{info.part}</Row>
          <Row label="異常設備序號">{info.serial}</Row>
        </>
      )}
        </>
      )}
      {show('issue') && (
        <>
      <Row label="異常狀態詳述">{info.description}</Row>
      <Row label="附件">{info.attachment}</Row>
      <Row label="發生在飛行中">{yesNo(info.inFlight)}</Row>
      {info.inFlight && (
        <>
          <Row label="Flight Log">{info.flightLog || '未附'}</Row>
          {/* 客戶端這一列在事故報告頁 */}
          {!part && <Row label="發生飛航事故">{yesNo(info.accident)}</Row>}
        </>
      )}
        </>
      )}
    </dl>
  )
}
