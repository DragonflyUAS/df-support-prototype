/**
 * 報修資料：客戶在保修單頁填寫，後台修改時共用同一份表單。欄位來源是保修團隊現用的 Google 表單。
 */
import { type FormEvent, type ReactNode, useState } from 'react'
import type { RepairInfo, ReturnMethod, SendMethod } from '../../domain/order.ts'
import { MODELS, OTHER, PARTS, RETURN_METHOD_LABEL, SEND_METHOD_LABEL, STANDARD_KIT, serialFormat } from '../../domain/order.ts'
import { Choice, Field, Row, YES_NO } from '../../ui.tsx'
import { useDemoFill } from '../DemoToolbar.tsx'

type YesNo = 'yes' | 'no'

// ponytail: 示範摘要，正式的說明文字待保修團隊提供
const AGREEMENTS = [
  '我確認所填資料均為真實。',
  '我同意翔隆航太為處理這次保修，蒐集與使用我提供的個人資料。',
  '我已瞭解媒體檔案備份說明：送修前請自行備份機上的照片與影片，維修過程可能清除資料。',
  '我已瞭解韌體更新說明：維修時可能會把韌體更新到最新版本。',
]

interface Draft {
  unit: string
  name: string
  phone: string
  address: string
  holidayReceive?: YesNo
  sendMethod?: SendMethod
  returnMethod?: ReturnMethod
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

function toDraft(info: RepairInfo | undefined, sendMethod?: SendMethod, returnMethod?: ReturnMethod): Draft {
  const agreed = AGREEMENTS.map(() => !!info)
  if (!info) {
    return {
      unit: '', name: '', phone: '', address: '', sendMethod, returnMethod, model: '', customModel: '', kind: 'kit', serial: '',
      kitItems: [], kitText: '', part: '', customPart: '', description: '', attachMode: 'file', attachment: '', flightLog: '', agreed,
    }
  }
  const knownModel = MODELS.includes(info.model)
  const knownPart = !info.part || PARTS.includes(info.part)
  return {
    ...info,
    sendMethod,
    returnMethod,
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

function validate(d: Draft, staff: boolean) {
  const e: Record<string, string> = {}
  const need = (key: string, ok: unknown, msg = '這一欄必填') => {
    if (!ok) e[key] = msg
  }
  need('name', d.name.trim())
  need('phone', d.phone.trim())
  need('address', d.address.trim())
  need('holidayReceive', d.holidayReceive, '請選擇')
  need('sendMethod', d.sendMethod, '請選擇')
  need('returnMethod', d.returnMethod, '請選擇')
  need('model', d.model && (d.model !== OTHER || d.customModel.trim()), d.model ? '請填寫型號' : '請選擇')
  need('serial', d.serial.trim())
  if (d.kind === 'kit') need('kitItems', d.model === OTHER ? d.kitText.trim() : d.kitItems.length, '請列出箱內有哪些東西')
  else need('part', d.part && (d.part !== OTHER || d.customPart.trim()), d.part ? '請填寫是哪一種配件' : '請選擇')
  need('description', d.description.trim())
  need('attachment', d.attachment.trim(), '請上傳檔案或貼上連結')
  need('inFlight', d.inFlight, '請選擇')
  if (d.inFlight === 'yes') need('accident', d.accident, '請選擇')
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

const fileInput =
  'block w-full text-sm text-slate-600 file:mr-3 file:h-10 file:rounded-lg file:border-0 file:bg-slate-100 file:px-4 file:text-sm file:font-medium file:text-slate-700 hover:file:bg-slate-200'

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="grid gap-4 border-t border-slate-100 pt-5 first:border-0 first:pt-0">
      <legend className="mb-1 text-base font-semibold text-slate-900">{title}</legend>
      {children}
    </fieldset>
  )
}

export function RepairInfoForm({
  org,
  email,
  initial,
  presetSend,
  presetReturn,
  lockSend,
  lockReturn,
  staff = false,
  onSubmit,
}: {
  org: string
  email: string
  initial?: RepairInfo
  presetSend?: SendMethod
  presetReturn?: ReturnMethod
  /** 有給就鎖住送修方式，文字是鎖住的原因，例如「客服已指定」 */
  lockSend?: string
  lockReturn?: string
  /** 後台修改：不用勾送出前確認 */
  staff?: boolean
  onSubmit: (info: RepairInfo, sendMethod: SendMethod, returnMethod: ReturnMethod) => void
}) {
  const [d, setD] = useState(() => toDraft(initial, presetSend, presetReturn))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const set = (patch: Partial<Draft>) => {
    setD((x) => ({ ...x, ...patch }))
    // 「其他」的文字欄改了，錯誤訊息記在對應的選項欄上
    const cleared = Object.keys(patch).map((k) => ERROR_KEY[k] ?? k)
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !cleared.includes(k))))
  }
  // 示範資料走「發生飛航事故」這條路，送出後會多出事故報告區塊可以接著示範
  useDemoFill(() => {
    setD((x) => ({
      ...x,
      unit: '第一大隊',
      name: '王小明',
      phone: '0912-345-678',
      address: '新北市新莊區示範路 1 號',
      holidayReceive: 'no',
      sendMethod: x.sendMethod ?? 'customer_ship',
      returnMethod: x.returnMethod ?? 'ship_back',
      model: 'Skydio X10',
      kind: 'kit',
      serial: 'SkydioX10-2468',
      kitItems: STANDARD_KIT['Skydio X10'],
      description: '執行搜索任務時飛行器突然斷訊，沒有自動返航，迫降在草地上',
      attachMode: 'link',
      attachment: 'https://example.com/demo-video',
      inFlight: 'yes',
      flightLog: 'flight-log-done.jpg',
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

  const fmt = serialFormat(d.model, d.kind === 'kit' ? '飛行器' : d.part)
  const serial = d.serial.trim()
  const serialHint =
    fmt && serial && !fmt.re.test(serial) ? <span className="text-amber-700">格式看起來不像 {fmt.hint}，請再確認</span> : fmt && `格式：${fmt.hint}`

  function submit(e: FormEvent) {
    e.preventDefault()
    const errs = validate(d, staff)
    setErrors(errs)
    if (Object.keys(errs).length === 0) onSubmit(toInfo(d), d.sendMethod as SendMethod, d.returnMethod as ReturnMethod)
  }

  return (
    <form noValidate onSubmit={submit} className="grid gap-6">
      <Section title="聯絡資料">
        <div className="grid gap-x-6 gap-y-1 rounded-lg bg-slate-50 px-4 py-3 text-sm sm:grid-cols-2">
          <div>
            <span className="text-slate-500">組織</span>
            <p className="text-slate-900">{org}</p>
          </div>
          <div>
            <span className="text-slate-500">聯絡 email（登入用）</span>
            <p className="text-slate-900">{email}</p>
          </div>
          {!staff && <p className="mt-1 text-xs text-slate-500 sm:col-span-2">以上由客服設定，要修改請透過 LINE 聯繫客服</p>}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="單位" optional hint="例如「第一大隊」">
            <input className="input" {...text('unit')} />
          </Field>
          <Field label="填表人姓名" error={errors.name}>
            <input className="input" autoComplete="name" {...text('name')} />
          </Field>
          <Field label="聯絡電話" hint="手機或市話" error={errors.phone}>
            <input className="input" type="tel" autoComplete="tel" {...text('phone')} />
          </Field>
          <Field label="國定假日是否有人收件" error={errors.holidayReceive}>
            <Choice options={YES_NO} value={d.holidayReceive} invalid={!!errors.holidayReceive} onChange={(v) => set({ holidayReceive: v })} />
          </Field>
        </div>
        <Field label="聯絡地址" hint="派人取件、寄回或派人送達都用這個地址" error={errors.address}>
          <input className="input" autoComplete="street-address" {...text('address')} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="送修方式" error={errors.sendMethod}>
            {lockSend && d.sendMethod ? (
              <p className="text-sm text-slate-900">
                {SEND_METHOD_LABEL[d.sendMethod]}（{lockSend}）
              </p>
            ) : (
              <Choice
                options={Object.entries(SEND_METHOD_LABEL) as [SendMethod, string][]}
                value={d.sendMethod}
                invalid={!!errors.sendMethod}
                onChange={(v) => set({ sendMethod: v })}
              />
            )}
          </Field>
          <Field label="交還方式" error={errors.returnMethod}>
            {lockReturn && d.returnMethod ? (
              <p className="text-sm text-slate-900">
                {RETURN_METHOD_LABEL[d.returnMethod]}（{lockReturn}）
              </p>
            ) : (
              <Choice
                options={Object.entries(RETURN_METHOD_LABEL) as [ReturnMethod, string][]}
                value={d.returnMethod}
                invalid={!!errors.returnMethod}
                onChange={(v) => set({ returnMethod: v })}
              />
            )}
          </Field>
        </div>
      </Section>

      <Section title="送修項目">
        <Field label="設備型號" error={errors.model}>
          <Choice
            options={[...MODELS, OTHER].map((m) => [m, m] as const)}
            value={d.model || undefined}
            invalid={!!errors.model}
            onChange={(v) => set({ model: v, kitItems: STANDARD_KIT[v] ?? [] })}
          />
          {d.model === OTHER && <input className="input mt-2" placeholder="請填寫型號" aria-label="型號" {...text('customModel')} />}
        </Field>
        <Field label="送修類型">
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
            <Field label="飛行器序號" hint={serialHint} error={errors.serial}>
              <input className="input" placeholder={fmt?.hint} {...text('serial')} />
            </Field>
            <Field label="箱內物品" hint={d.model === OTHER ? '一行一樣' : d.model ? '沒有寄的請取消勾選' : undefined} error={errors.kitItems}>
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
            <Field label="異常設備" error={errors.part}>
              <Choice
                options={[...PARTS, OTHER].map((p) => [p, p] as const)}
                value={d.part || undefined}
                invalid={!!errors.part}
                onChange={(v) => set({ part: v })}
              />
              {d.part === OTHER && <input className="input mt-2" placeholder="請填寫是哪一種配件" aria-label="配件名稱" {...text('customPart')} />}
            </Field>
            <Field label="異常設備序號" hint={serialHint} error={errors.serial}>
              <input className="input" placeholder={fmt?.hint} {...text('serial')} />
            </Field>
          </>
        )}
      </Section>

      <Section title="異常說明">
        <Field label="異常狀態詳述" hint="什麼情況下發生、出現什麼狀況，例如「飛行器斷訊未返航」" error={errors.description}>
          <textarea className="input" rows={4} {...text('description')} />
        </Field>
        <Field label="異常狀態附件" hint="一鏡到底、拍到序號的照片或影片；檔案太大可以改貼連結" error={errors.attachment}>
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
        <Field label="異常是否發生在飛行中" error={errors.inFlight}>
          <Choice options={YES_NO} value={d.inFlight} invalid={!!errors.inFlight} onChange={(v) => set({ inFlight: v })} />
        </Field>
        {d.inFlight === 'yes' && (
          <>
            <Field label="Flight Log 上傳完成畫面" optional hint="先把 Flight Log 與 Debug Logs 上傳到 Skydio Support，再翻拍遙控器上的完成畫面。現在沒有的話，送出後可以補交">
              <input type="file" accept="image/*" aria-label="Flight Log 上傳完成畫面" className={fileInput} onChange={(e) => set({ flightLog: e.target.files?.[0]?.name ?? '' })} />
              {d.flightLog && <p className="mt-1 text-xs text-slate-500">已選：{d.flightLog}</p>}
            </Field>
            <Field
              label="本次是否發生飛航事故"
              hint={d.accident === 'yes' && '送出後會多出「飛航事故報告」區塊，可以晚點填，不影響送件'}
              error={errors.accident}
            >
              <Choice options={YES_NO} value={d.accident} invalid={!!errors.accident} onChange={(v) => set({ accident: v })} />
            </Field>
          </>
        )}
      </Section>

      {!staff && (
        <Section title="送出前確認">
          <div className="grid gap-2.5">
            {AGREEMENTS.map((a, i) => (
              <label key={a} className="flex items-start gap-2.5 text-sm text-slate-700">
                <input
                  type="checkbox"
                  className="mt-0.5 size-4 shrink-0 accent-brand"
                  checked={d.agreed[i]}
                  onChange={(e) => set({ agreed: d.agreed.map((x, j) => (j === i ? e.target.checked : x)) })}
                />
                {a}
              </label>
            ))}
          </div>
          {errors.agreed && <p className="text-xs text-rose-600">{errors.agreed}</p>}
        </Section>
      )}

      <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-5">
        <button type="submit" className="btn btn-primary">
          {staff ? '儲存修改' : '送出報修資料'}
        </button>
        {Object.keys(errors).length > 0 ? (
          <p className="text-sm text-rose-600">還有 {Object.keys(errors).length} 個欄位要處理</p>
        ) : (
          !staff && <p className="text-sm text-slate-500">送出後就不能修改，要更正請透過 LINE 聯繫客服</p>
        )}
      </div>
    </form>
  )
}

const yesNo = (b: boolean) => (b ? '是' : '否')

export function RepairInfoView({
  org,
  email,
  info,
  sendMethod,
  returnMethod,
}: {
  org: string
  email: string
  info: RepairInfo
  sendMethod?: SendMethod
  returnMethod?: ReturnMethod
}) {
  return (
    <dl className="divide-y divide-slate-100">
      <Row label="組織">{[org, info.unit].filter(Boolean).join('・')}</Row>
      <Row label="聯絡 email">{email}</Row>
      <Row label="填表人">{`${info.name}・${info.phone}`}</Row>
      <Row label="聯絡地址">{info.address}</Row>
      <Row label="國定假日收件">{yesNo(info.holidayReceive)}</Row>
      <Row label="送修與交還">{[sendMethod && SEND_METHOD_LABEL[sendMethod], returnMethod && RETURN_METHOD_LABEL[returnMethod]].filter(Boolean).join('・')}</Row>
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
      <Row label="異常狀態詳述">{info.description}</Row>
      <Row label="附件">{info.attachment}</Row>
      <Row label="發生在飛行中">{yesNo(info.inFlight)}</Row>
      {info.inFlight && (
        <>
          <Row label="Flight Log">{info.flightLog || '尚未補交'}</Row>
          <Row label="發生飛航事故">{yesNo(info.accident)}</Row>
        </>
      )}
    </dl>
  )
}
