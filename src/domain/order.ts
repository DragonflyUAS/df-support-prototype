/**
 * 保修單的後台模型與狀態轉換。全部是純函式，不碰儲存。
 * 客戶端畫面不直接讀這裡的 RepairOrder，改用 order-view.ts 換算後的客戶視圖。
 */

export type InternalStatus =
  | 'awaiting_info'
  | 'awaiting_shipment'
  | 'awaiting_pickup'
  | 'inspecting'
  | 'awaiting_quote_reply'
  | 'waiting_parts'
  | 'at_manufacturer'
  | 'repairing'
  | 'ready_to_return'
  | 'returning'
  | 'delivered'
  | 'cancelled'

export const INTERNAL_STATUS_LABEL: Record<InternalStatus, string> = {
  awaiting_info: '待填報修資料',
  awaiting_shipment: '待客戶寄件',
  awaiting_pickup: '待取件',
  inspecting: '檢測中',
  awaiting_quote_reply: '待客戶回覆報價（線下）',
  waiting_parts: '等料',
  at_manufacturer: '送原廠',
  repairing: '維修中',
  ready_to_return: '待交還',
  returning: '交還中',
  delivered: '已送達',
  cancelled: '已取消',
}

export type SendMethod = 'customer_ship' | 'pickup'
export type ReturnMethod = 'ship_back' | 'deliver'
export const SEND_METHOD_LABEL: Record<SendMethod, string> = { customer_ship: '客戶寄件', pickup: '派人取件' }
export const RETURN_METHOD_LABEL: Record<ReturnMethod, string> = { ship_back: '寄回', deliver: '派人送達' }

export const MODELS = ['Skydio X2E', 'Skydio X10']
/** 單一配件的分類，沿用保修團隊 Google 表單的選項 */
export const PARTS = ['飛行器', '遙控器', '電池', '相機模組', '酬載', '充電設備']
export const OTHER = '其他'

/** 整箱送回時列出的標準配備；型號選「其他」時改成自填 */
export const STANDARD_KIT: Record<string, string[]> = {
  'Skydio X10': ['飛行器', '遙控器', '酬載鏡頭 VT-300Z', '飛行電池 × 4', '230W 充電器', '100W 充電器', '雙通道電源管家', '喊話器', '探照器'],
  // ponytail: X2E 的標準配備還沒拿到，先用表單的配件分類
  'Skydio X2E': PARTS,
}

// 只有 X10 有已知的序號格式
const SERIAL_FORMAT: Record<string, { hint: string; re: RegExp }> = {
  飛行器: { hint: 'SkydioX10-xxxx', re: /^SkydioX10-\w+$/i },
  遙控器: { hint: 'X10CTRL-xxxx', re: /^X10CTRL-\w+$/i },
  電池: { hint: '16 碼英數', re: /^[A-Z0-9]{16}$/i },
  相機模組: { hint: '3Z-xxxx', re: /^3Z-\w+$/i },
}

/** 序號欄的格式提示；整箱送回填的是飛行器序號 */
export function serialFormat(model: string, part: string) {
  return model === 'Skydio X10' ? SERIAL_FORMAT[part] : undefined
}

/** 客戶在「報修資料」填的內容。組織、email、送修與交還方式記在保修單上，不在這裡。 */
export interface RepairInfo {
  unit: string
  name: string
  phone: string
  address: string
  holidayReceive: boolean
  model: string
  kind: 'kit' | 'part'
  /** 整箱送回是飛行器序號，單一配件是該配件的序號 */
  serial: string
  /** 整箱送回時箱內有的東西 */
  kitItems: string[]
  /** 單一配件時是哪一種 */
  part: string
  description: string
  /** 附件檔名或連結 */
  attachment: string
  inFlight: boolean
  /** Flight Log 上傳完成畫面的檔名，可以晚點補 */
  flightLog: string
  accident: boolean
}

export interface AccidentField {
  key: string
  label: string
  type?: 'textarea' | 'datetime' | 'number'
  options?: string[]
  hint?: string
  placeholder?: string
}

const COORD = { hint: '十進位經緯度', placeholder: '25.06534, 121.45627' }

/** 飛航事故報告的欄位，表單、唯讀畫面、必填檢查共用這份定義。全部必填。 */
export const ACCIDENT_SECTIONS: { title: string; fields: AccidentField[] }[] = [
  {
    title: '人員與設備',
    fields: [
      { key: 'operator', label: '操作人姓名' },
      { key: 'licenseNo', label: '操作證號', hint: '沒有就填「無」' },
      { key: 'registrationNo', label: '註冊號碼', hint: '沒有就填「無」' },
      { key: 'aircraftSerial', label: '飛行器序號' },
      { key: 'controllerSerial', label: '遙控器序號' },
      { key: 'batterySerial', label: '電池序號', hint: '多顆用逗號分隔' },
      { key: 'cameraSerial', label: '相機模組序號' },
      { key: 'payloadSerial', label: '酬載序號', hint: '沒有就填「無」' },
      { key: 'firmware', label: '飛行器韌體版本', placeholder: '40.249' },
    ],
  },
  {
    title: '事故發生資料',
    fields: [
      { key: 'takeoffAt', label: '起飛日期與時間', type: 'datetime' },
      { key: 'takeoffPlace', label: '起飛地點', ...COORD },
      { key: 'destination', label: '目的地', ...COORD },
      { key: 'occurredAt', label: '發生日期與時間', type: 'datetime' },
      { key: 'occurredPlace', label: '發生地點', ...COORD },
      { key: 'altitude', label: '發生航高（公尺）', type: 'number', hint: '距起飛點的高度' },
      { key: 'weather', label: '天氣', options: ['晴', '陰', '雨', '霧'] },
      {
        key: 'wind',
        label: '風況（m/s）',
        options: [
          '0 級（<0.3）',
          '1 級（0.3–1.5）',
          '2 級（1.6–3.3）',
          '3 級（3.4–5.4）',
          '4 級（5.5–7.9）',
          '5 級（8.0–10.7）',
          '6 級（10.8–13.8）',
          '7 級（13.9–17.1）',
          '7 級以上（>17.1）',
        ],
      },
    ],
  },
  {
    title: '事故經過',
    fields: [
      { key: 'mission', label: '任務背景', type: 'textarea', hint: '任務目的與類型，例如「執行山區搜索訓練考核」' },
      { key: 'mode', label: '操作模式', options: ['手動', '自動', '不確定'] },
      { key: 'phase', label: '異常階段', options: ['起飛', '爬升', '航行', '懸停', '返航', '降落'] },
      { key: 'phenomenon', label: '異常現象', type: 'textarea', hint: '依時間順序寫機體動作、警示訊息、聲音、畫面' },
      { key: 'response', label: '緊急處置', type: 'textarea', hint: '採取的動作與先後順序' },
      { key: 'outcome', label: '最終結果', type: 'textarea', hint: '例如安全降落、墜地、落水、失聯未尋回，加上設備回收狀況' },
    ],
  },
]

export type AccidentReport = Record<string, string>

/** 事故報告的序號欄先帶入報修資料填過的序號 */
export function accidentPrefill(info: RepairInfo): AccidentReport {
  const byPart: Record<string, string> = {
    飛行器: 'aircraftSerial',
    遙控器: 'controllerSerial',
    電池: 'batterySerial',
    相機模組: 'cameraSerial',
    酬載: 'payloadSerial',
  }
  const key = info.kind === 'kit' ? 'aircraftSerial' : byPart[info.part]
  return key ? { [key]: info.serial } : {}
}

export interface Finding {
  target: string
  finding: string
  coverage: 'warranty' | 'paid'
  resolution: 'repair' | 'replace'
}

export interface OrderEvent {
  at: string
  by: 'staff' | 'customer'
  staffText: string
  /** 客戶看得到的說法；沒有就表示客戶看不到這筆 */
  customerText?: string
}

export interface RepairOrder {
  orderNo: string
  org: string
  email: string
  createdAt: string
  status: InternalStatus
  /** 客服建單時可以先指定；沒指定就由客戶在報修資料選 */
  sendMethod?: SendMethod
  returnMethod?: ReturnMethod
  info?: RepairInfo
  accident?: AccidentReport
  inbound?: { carrier: string; trackingNo: string }
  receivedAt?: string
  /** 預計完成日 YYYY-MM-DD，收到設備後才有 */
  eta?: string
  findings?: Finding[]
  quoteReply?: 'accepted' | 'declined'
  newSerial?: string
  returnTrackingNo?: string
  deliveredAt?: string
  docs: { name: string; at: string }[]
  events: OrderEvent[]
}

export interface NewOrderInput {
  org: string
  email: string
  sendMethod?: SendMethod
  returnMethod?: ReturnMethod
}

type Methods = { sendMethod: SendMethod; returnMethod: ReturnMethod }

export type CustomerAction =
  | ({ type: 'submit_info'; info: RepairInfo } & Methods)
  | { type: 'submit_accident'; report: AccidentReport }
  | { type: 'add_flight_log'; file: string }
  | { type: 'submit_tracking'; carrier: string; trackingNo: string }
  | { type: 'confirm_received' }

export type StaffAction =
  | { type: 'receive'; eta: string }
  | { type: 'submit_inspection'; findings: Finding[] }
  | { type: 'record_quote_reply'; reply: 'accepted' | 'declined' }
  | { type: 'wait_parts'; eta: string }
  | { type: 'parts_arrived' }
  | { type: 'send_to_manufacturer'; eta: string }
  | { type: 'manufacturer_returned' }
  | { type: 'complete_repair'; newSerial?: string }
  | { type: 'dispatch'; trackingNo?: string }
  | { type: 'mark_delivered' }
  | { type: 'cancel' }
  | ({ type: 'edit_info'; info: RepairInfo } & Methods)
  | { type: 'edit_accident'; report: AccidentReport }

export const DAY = 86_400_000
export const ymd = (d: Date | string) => new Date(d).toLocaleDateString('sv-SE')
export const addDays = (d: Date, days: number) => ymd(new Date(d.getTime() + days * DAY))

/** 保修單號：DFS + 年月（yyMM）+ 3 位流水號，例如 DFS2612005 */
export const orderNoFor = (d: Date, seq: number) =>
  `DFS${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(seq).padStart(3, '0')}`

const isOpen = (o: RepairOrder) => o.status !== 'delivered' && o.status !== 'cancelled'
const beforeReceipt = (s: InternalStatus) => s === 'awaiting_info' || s === 'awaiting_shipment' || s === 'awaiting_pickup'

/** 自費項目選擇不修的，不會維修 */
export const isNotRepaired = (o: RepairOrder, f: Finding) => o.quoteReply === 'declined' && f.coverage === 'paid'
export const repairedNothing = (o: RepairOrder) => !!o.findings?.length && o.findings.every((f) => isNotRepaired(o, f))
/** 有要換新、而且客戶沒有回絕的項目時，維修完成要填新機序號 */
export const needsNewSerial = (o: RepairOrder) => !!o.findings?.some((f) => f.resolution === 'replace' && !isNotRepaired(o, f))
/** 送修方式收件後就是歷史，不能改；交還方式出貨後不能改 */
export const canEditSendMethod = (o: RepairOrder) => beforeReceipt(o.status)
export const canEditReturnMethod = (o: RepairOrder) => o.status !== 'returning' && o.status !== 'delivered'

const CUSTOMER_CAN: Record<CustomerAction['type'], (o: RepairOrder) => boolean> = {
  submit_info: (o) => o.status === 'awaiting_info',
  submit_accident: (o) => !!o.info?.accident && !o.accident && isOpen(o),
  add_flight_log: (o) => !!o.info?.inFlight && !o.info.flightLog && isOpen(o),
  submit_tracking: (o) => o.status === 'awaiting_shipment' && !o.inbound,
  confirm_received: (o) => o.status === 'returning',
}

const STAFF_CAN: Record<StaffAction['type'], (o: RepairOrder) => boolean> = {
  receive: (o) => o.status === 'awaiting_shipment' || o.status === 'awaiting_pickup',
  submit_inspection: (o) => o.status === 'inspecting',
  record_quote_reply: (o) => o.status === 'awaiting_quote_reply',
  wait_parts: (o) => o.status === 'repairing',
  parts_arrived: (o) => o.status === 'waiting_parts',
  send_to_manufacturer: (o) => o.status === 'repairing',
  manufacturer_returned: (o) => o.status === 'at_manufacturer',
  complete_repair: (o) => o.status === 'repairing',
  dispatch: (o) => o.status === 'ready_to_return',
  mark_delivered: (o) => o.status === 'returning',
  cancel: (o) => beforeReceipt(o.status),
  edit_info: (o) => !!o.info && o.status !== 'cancelled',
  edit_accident: (o) => !!o.accident && o.status !== 'cancelled',
}

export const allowedCustomerActions = (o: RepairOrder) =>
  (Object.keys(CUSTOMER_CAN) as CustomerAction['type'][]).filter((t) => CUSTOMER_CAN[t](o))
export const allowedStaffActions = (o: RepairOrder) => (Object.keys(STAFF_CAN) as StaffAction['type'][]).filter((t) => STAFF_CAN[t](o))

function log(o: RepairOrder, now: Date, by: OrderEvent['by'], staffText: string, customerText?: string): RepairOrder {
  return { ...o, events: [...o.events, { at: now.toISOString(), by, staffText, customerText }] }
}

export function createOrder(input: NewOrderInput, orderNo: string, now: Date): RepairOrder {
  const o: RepairOrder = { ...input, orderNo, createdAt: now.toISOString(), status: 'awaiting_info', docs: [], events: [] }
  return log(o, now, 'staff', '客服建單', '客服已建立保修單，請填寫報修資料')
}

/** 送修方式決定收件前的狀態 */
const statusForSend = (m: SendMethod): InternalStatus => (m === 'pickup' ? 'awaiting_pickup' : 'awaiting_shipment')

export function applyCustomerAction(o: RepairOrder, a: CustomerAction, now: Date): RepairOrder {
  if (!CUSTOMER_CAN[a.type](o)) throw new Error(`目前不能執行 ${a.type}`)
  switch (a.type) {
    case 'submit_info': {
      // 客服有指定就照客服的，客戶選的只在沒指定時用
      const sendMethod = o.sendMethod ?? a.sendMethod
      const returnMethod = o.returnMethod ?? a.returnMethod
      const next = { ...o, info: a.info, sendMethod, returnMethod, status: statusForSend(sendMethod) }
      return log(next, now, 'customer', '客戶送出報修資料', '你送出了報修資料')
    }
    case 'submit_accident':
      return log({ ...o, accident: a.report }, now, 'customer', '客戶送出飛航事故報告', '你送出了飛航事故報告')
    case 'add_flight_log':
      return log(
        { ...o, info: { ...(o.info as RepairInfo), flightLog: a.file } },
        now,
        'customer',
        '客戶補交 Flight Log 上傳完成畫面',
        '你補交了 Flight Log 上傳完成畫面',
      )
    case 'submit_tracking':
      return log(
        { ...o, inbound: { carrier: a.carrier, trackingNo: a.trackingNo } },
        now,
        'customer',
        `客戶填寄件單號 ${a.carrier} ${a.trackingNo}`,
        `你填了寄件單號 ${a.carrier} ${a.trackingNo}`,
      )
    case 'confirm_received':
      return log({ ...o, status: 'delivered', deliveredAt: now.toISOString() }, now, 'customer', '客戶確認收到', '你確認收到設備')
  }
}

export function applyStaffAction(o: RepairOrder, a: StaffAction, now: Date): RepairOrder {
  if (!STAFF_CAN[a.type](o)) throw new Error(`目前不能執行 ${a.type}`)
  if ('eta' in a && !a.eta) throw new Error('預計完成日必填')
  const staff = (next: RepairOrder, staffText: string, customerText?: string) => log(next, now, 'staff', staffText, customerText)
  switch (a.type) {
    case 'receive': {
      const what = o.sendMethod === 'pickup' ? '已取件' : '已收到設備'
      return staff({ ...o, status: 'inspecting', receivedAt: now.toISOString(), eta: a.eta }, `收件，預計 ${a.eta} 完成`, `${what}，開始檢測。預計 ${a.eta} 完成`)
    }
    case 'submit_inspection': {
      const paid = a.findings.some((f) => f.coverage === 'paid')
      const docs = [...o.docs, { name: '檢測報告', at: now.toISOString() }]
      return staff(
        { ...o, findings: a.findings, docs, status: paid ? 'awaiting_quote_reply' : 'repairing' },
        paid ? '登記檢測結果，有自費項目，等客戶回覆報價' : '登記檢測結果，全部保固內',
        paid ? '檢測完成，有自費項目，報價會由客服另外提供。檢測報告可以下載' : '檢測完成，開始維修。檢測報告可以下載',
      )
    }
    case 'record_quote_reply': {
      if (a.reply === 'accepted') return staff({ ...o, quoteReply: 'accepted', status: 'repairing' }, '登記報價回覆：同意', '已收到你的報價回覆，開始維修')
      const next: RepairOrder = { ...o, quoteReply: 'declined' }
      return repairedNothing(next)
        ? staff({ ...next, status: 'ready_to_return' }, '登記報價回覆：不修，原機退回', '已收到你的回覆：自費項目不修，原機退回')
        : staff({ ...next, status: 'repairing' }, '登記報價回覆：自費項目不修', '已收到你的回覆：自費項目不修，保固內項目繼續維修')
    }
    case 'wait_parts':
      return staff({ ...o, status: 'waiting_parts', eta: a.eta }, `等料，預計完成日改為 ${a.eta}`, `等待零件，預計完成日改為 ${a.eta}`)
    case 'parts_arrived':
      return staff({ ...o, status: 'repairing' }, '零件到貨', '零件到了，繼續維修')
    case 'send_to_manufacturer':
      return staff({ ...o, status: 'at_manufacturer', eta: a.eta }, `送原廠，預計完成日改為 ${a.eta}`, `需要原廠協助，預計完成日改為 ${a.eta}`)
    case 'manufacturer_returned':
      return staff({ ...o, status: 'repairing' }, '原廠退回', '原廠處理完成，繼續維修')
    case 'complete_repair': {
      if (needsNewSerial(o) && !a.newSerial) throw new Error('有換新項目，要填新機序號')
      const docs = [...o.docs, { name: '維修報告', at: now.toISOString() }]
      const replaced = a.newSerial ? `，換新機，新序號 ${a.newSerial}` : ''
      return staff({ ...o, status: 'ready_to_return', newSerial: a.newSerial || undefined, docs }, `維修完成${replaced}`, `維修完成${replaced}。維修報告可以下載`)
    }
    case 'dispatch': {
      const next: RepairOrder = { ...o, status: 'returning', returnTrackingNo: a.trackingNo || undefined }
      return o.returnMethod === 'deliver'
        ? staff(next, '派人送達中', '已派人送回，送達後可以按「確認收到」')
        : staff(next, `寄回，物流單號 ${a.trackingNo}`, `已寄回，物流單號 ${a.trackingNo}`)
    }
    case 'mark_delivered':
      return staff({ ...o, status: 'delivered', deliveredAt: now.toISOString() }, '已送達', '設備已送達')
    case 'cancel':
      return staff({ ...o, status: 'cancelled' }, '取消保修單', '保修單已取消')
    case 'edit_info': {
      const sendMethod = canEditSendMethod(o) ? a.sendMethod : o.sendMethod
      const returnMethod = canEditReturnMethod(o) ? a.returnMethod : o.returnMethod
      // 沒改任何東西就不記紀錄、不寄信
      if (JSON.stringify([o.info, o.sendMethod, o.returnMethod]) === JSON.stringify([a.info, sendMethod, returnMethod])) return o
      const status = beforeReceipt(o.status) ? statusForSend(sendMethod as SendMethod) : o.status
      return staff({ ...o, info: a.info, sendMethod, returnMethod, status }, '修改報修資料', '客服更新了你的報修資料')
    }
    case 'edit_accident':
      if (JSON.stringify(o.accident) === JSON.stringify(a.report)) return o
      return staff({ ...o, accident: a.report }, '修改飛航事故報告', '客服更新了你的飛航事故報告')
  }
}
