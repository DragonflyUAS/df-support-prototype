/**
 * 保修單的後台模型與狀態轉換。全部是純函式，不碰儲存。
 * 客戶端畫面不直接讀這裡的 RepairOrder，改用 order-view.ts 換算後的客戶視圖。
 */

export type InternalStatus =
  | 'awaiting_info'
  | 'awaiting_receipt'
  | 'inspecting'
  | 'awaiting_quote_reply'
  | 'waiting_parts'
  | 'at_manufacturer'
  | 'repairing'
  | 'ready_to_return'
  | 'returning'
  | 'delivered'
  | 'closed'
  | 'cancelled'

export const INTERNAL_STATUS_LABEL: Record<InternalStatus, string> = {
  awaiting_info: '待填報修資料',
  awaiting_receipt: '待收件',
  inspecting: '檢測中',
  awaiting_quote_reply: '待客戶回覆報價（線下）',
  waiting_parts: '等料',
  at_manufacturer: '送原廠',
  repairing: '維修中',
  ready_to_return: '待出貨',
  returning: '已出貨',
  delivered: '已簽收',
  closed: '已結案',
  cancelled: '已取消',
}

export const MODELS = ['Skydio X10', 'Skydio X2E']
/** 單一配件的分類，沿用保修團隊 Google 表單的選項 */
export const PARTS = ['飛行器', '遙控器', '電池', '相機模組', '酬載', '充電設備']
export const OTHER = '其他'

/** 整箱送回時列出的標準配備；型號選「其他」時改成自填 */
export const STANDARD_KIT: Record<string, string[]> = {
  'Skydio X10': ['飛行器', '遙控器', '酬載鏡頭 VT-300Z', '飛行電池', '230W 充電器', '100W 充電器', '雙通道電源管家', '喊話器', '探照器'],
  // ponytail: X2E 的標準配備還沒拿到，先用表單的配件分類
  'Skydio X2E': PARTS,
}

// 序號在設備上的位置照保修團隊 Google 表單，沒列的配件都在背面；格式範例只有 X10 有
const SERIAL_WHERE: Record<string, string> = { 飛行器: '機身底部', 遙控器: '背面', 電池: '背面 QR 碼', 相機模組: '鏡頭後方的雲臺支架上' }
const SERIAL_FORMAT: Record<string, string> = {
  飛行器: 'SkydioX10-xxxx',
  遙控器: 'X10CTRL-xxxx',
  電池: '16 碼英數',
  相機模組: '3Z-xxxx',
}

/** 序號欄的提示：序號在哪裡，和當 placeholder 的格式範例（不檢查格式）。整箱送回填的是飛行器序號 */
export function serialGuide(model: string, part: string) {
  return { where: `序號在${SERIAL_WHERE[part] ?? '背面'}`, example: model === 'Skydio X10' ? SERIAL_FORMAT[part] : undefined }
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
  /** file：上傳檔案或貼連結二選一，存檔名或網址 */
  type?: 'textarea' | 'datetime' | 'number' | 'file'
  options?: string[]
  hint?: string
  placeholder?: string
}

const COORD = { hint: '十進位經緯度', placeholder: '25.06534, 121.45627' }

/** 飛航事故報告的欄位，表單和唯讀畫面共用這份定義。回答發生飛航事故就每一欄都要填，跟保修團隊 Google 表單一樣。 */
export const ACCIDENT_SECTIONS: { title: string; fields: AccidentField[] }[] = [
  {
    title: '人員與設備',
    fields: [
      { key: 'operator', label: '操作人姓名' },
      { key: 'licenseNo', label: '操作證號', hint: '沒有就填「無」' },
      { key: 'registrationNo', label: '註冊號碼', hint: '沒有就填「無」' },
      { key: 'aircraftSerial', label: '飛行器序號', hint: '移除電池後看機腹內側' },
      { key: 'controllerSerial', label: '遙控器序號', hint: '在遙控器背面' },
      { key: 'batterySerial', label: '電池序號', hint: '事故當下用的電池，背面 QR 碼；多顆用逗號分隔' },
      { key: 'cameraSerial', label: '相機模組序號', hint: '在相機模組後方' },
      { key: 'payloadSerial', label: '酬載序號', hint: '沒有就填「無」' },
      { key: 'firmware', label: '飛行器韌體版本', placeholder: '40.249', hint: '遙控器主頁 > 點上方 SkydioX10-xxxx 旁的箭頭 > 點圓形 i 圖示' },
      { key: 'controllerFirmware', label: '遙控器韌體版本', placeholder: '40.328.1', hint: '遙控器主頁 > 左上角「三」> 資訊 > 遙控器更新' },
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
      {
        key: 'casualties',
        label: '人員傷亡',
        type: 'textarea',
        hint: '沒有就填「無」；有的話寫身分（操作人、現場人員、第三人）、人數、受傷部位、傷勢，例如「第三人 1 名，左手前臂遇旋翼割傷，輕傷」',
      },
      {
        key: 'thirdPartyDamage',
        label: '第三方損害',
        type: 'textarea',
        hint: '沒有就填「無」；有的話寫受損物品、所有人、損壞情形，例如「自用小客車 1 輛，引擎蓋凹陷約 5 公分」',
      },
      { key: 'sceneImages', label: '事故現場環境影像', type: 'file', hint: '起飛點和發生地點周邊' },
      { key: 'damageImages', label: '事故現場機損影像', type: 'file', hint: '飛行器等設備在事故現場的損壞情形' },
    ],
  },
  {
    title: '事故經過',
    fields: [
      { key: 'mission', label: '任務背景', type: 'textarea', hint: '任務目的與類型，例如「執行山區搜索訓練考核」' },
      { key: 'mode', label: '操作模式', options: ['手動', '自動', '不確定'] },
      { key: 'phase', label: '異常階段', options: ['起飛', '爬升', '航行', '懸停', '返航', '降落'] },
      { key: 'phenomenon', label: '異常現象', type: 'textarea', hint: '依時間順序寫機體動作、App 或遙控器警示訊息、聲音、畫面，例如「返航時遙控器顯示立即降落，飛行器隨即斷電墜落」' },
      { key: 'response', label: '緊急處置', type: 'textarea', hint: '採取的動作與先後順序，例如「圖傳訊號變差時，立即爬升高度」' },
      { key: 'outcome', label: '最終結果', type: 'textarea', hint: '飛行器最後狀態（安全降落、墜地、落水、失聯未尋回）與設備回收狀況，例如「於異地墜地損壞，設備已回收」' },
    ],
  },
]

export type AccidentReport = Record<string, string>

export const ACCIDENT_FIELDS = ACCIDENT_SECTIONS.flatMap((s) => s.fields)
/** 事故報告還沒填的欄位 */
export const missingAccident = (r: AccidentReport = {}) => ACCIDENT_FIELDS.filter((f) => !r[f.key]?.trim()).map((f) => f.key)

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

/** 客戶報修進度上的固定節點，依先後順序 */
export const PROGRESS_STEPS = ['submitted', 'received', 'inspected', 'repaired', 'shipped', 'signed', 'closed'] as const
export type ProgressStep = (typeof PROGRESS_STEPS)[number]

export interface OrderEvent {
  at: string
  by: 'staff' | 'customer'
  staffText: string
  /** 客戶看得到的說法；沒有就表示客戶看不到這筆 */
  customerText?: string
  /**
   * 這筆完成了哪個流程步驟：客戶進度的節點，加上只有後台清單才有的報價回覆（quoted）。
   * 沒有的是步驟之間的狀況（等料、送原廠、資料修改）
   */
  step?: ProgressStep | 'quoted' | 'cancelled'
}

export interface RepairOrder {
  orderNo: string
  /** 組織的 id；名稱放在組織資料，改名後所有保修單跟著變 */
  orgId: string
  email: string
  createdAt: string
  status: InternalStatus
  info?: RepairInfo
  accident?: AccidentReport
  receivedAt?: string
  findings?: Finding[]
  quoteReply?: 'accepted' | 'declined'
  newSerial?: string
  returnTrackingNo?: string
  deliveredAt?: string
  docs: { name: string; at: string }[]
  events: OrderEvent[]
}

export interface NewOrderInput {
  orgId: string
  email: string
}

export type CustomerAction =
  /** 回答發生飛航事故的，事故報告要整份填好一起送 */
  { type: 'submit_info'; info: RepairInfo; accident?: AccidentReport }

export type StaffAction =
  | { type: 'receive' }
  | { type: 'submit_inspection'; findings: Finding[] }
  | { type: 'record_quote_reply'; reply: 'accepted' | 'declined' }
  | { type: 'wait_parts' }
  | { type: 'parts_arrived' }
  | { type: 'send_to_manufacturer' }
  | { type: 'manufacturer_returned' }
  | { type: 'complete_repair'; newSerial?: string }
  /** 寄回的要填物流商和物流單號，專人送回的都不填 */
  | { type: 'dispatch'; carrier?: string; trackingNo?: string }
  | { type: 'mark_delivered' }
  | { type: 'close' }
  | { type: 'cancel' }
  | { type: 'edit_info'; info: RepairInfo }
  | { type: 'edit_accident'; report: AccidentReport }

export const DAY = 86_400_000
export const ymd = (d: Date | string) => new Date(d).toLocaleDateString('sv-SE')
export const addDays = (d: Date, days: number) => ymd(new Date(d.getTime() + days * DAY))

/** 保修單號：DFS + 年月（yyMM）+ 3 位流水號，例如 DFS2612005 */
export const orderNoFor = (d: Date, seq: number) =>
  `DFS${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(seq).padStart(3, '0')}`

const beforeReceipt = (s: InternalStatus) => s === 'awaiting_info' || s === 'awaiting_receipt'

/** 自費項目選擇不修的，不會維修 */
export const isNotRepaired = (o: RepairOrder, f: Finding) => o.quoteReply === 'declined' && f.coverage === 'paid'
export const repairedNothing = (o: RepairOrder) => !!o.findings?.length && o.findings.every((f) => isNotRepaired(o, f))
/** 有要換新、而且客戶沒有回絕的項目時，維修完成要填新機序號 */
export const needsNewSerial = (o: RepairOrder) => !!o.findings?.some((f) => f.resolution === 'replace' && !isNotRepaired(o, f))

const CUSTOMER_CAN: Record<CustomerAction['type'], (o: RepairOrder) => boolean> = {
  submit_info: (o) => o.status === 'awaiting_info',
}

const STAFF_CAN: Record<StaffAction['type'], (o: RepairOrder) => boolean> = {
  receive: (o) => o.status === 'awaiting_receipt',
  submit_inspection: (o) => o.status === 'inspecting',
  record_quote_reply: (o) => o.status === 'awaiting_quote_reply',
  wait_parts: (o) => o.status === 'repairing',
  parts_arrived: (o) => o.status === 'waiting_parts',
  send_to_manufacturer: (o) => o.status === 'repairing',
  manufacturer_returned: (o) => o.status === 'at_manufacturer',
  complete_repair: (o) => o.status === 'repairing',
  dispatch: (o) => o.status === 'ready_to_return',
  mark_delivered: (o) => o.status === 'returning',
  close: (o) => o.status === 'delivered',
  cancel: (o) => beforeReceipt(o.status),
  edit_info: (o) => !!o.info && o.status !== 'cancelled',
  edit_accident: (o) => !!o.info?.accident && o.status !== 'cancelled',
}

export const allowedCustomerActions = (o: RepairOrder) =>
  (Object.keys(CUSTOMER_CAN) as CustomerAction['type'][]).filter((t) => CUSTOMER_CAN[t](o))
export const allowedStaffActions = (o: RepairOrder) => (Object.keys(STAFF_CAN) as StaffAction['type'][]).filter((t) => STAFF_CAN[t](o))

function log(o: RepairOrder, now: Date, by: OrderEvent['by'], staffText: string, customerText?: string, step?: OrderEvent['step']): RepairOrder {
  return { ...o, events: [...o.events, { at: now.toISOString(), by, staffText, customerText, step }] }
}

/** 建單只記在後台：客戶的報修進度從送出報修資料開始算。建單通知信另外寄，見 notificationFor */
export function createOrder(input: NewOrderInput, orderNo: string, now: Date): RepairOrder {
  const o: RepairOrder = { ...input, orderNo, createdAt: now.toISOString(), status: 'awaiting_info', docs: [], events: [] }
  return log(o, now, 'staff', '客服建單')
}

export function applyCustomerAction(o: RepairOrder, a: CustomerAction, now: Date): RepairOrder {
  if (!CUSTOMER_CAN[a.type](o)) throw new Error(`目前不能執行 ${a.type}`)
  switch (a.type) {
    case 'submit_info': {
      if (a.info.accident && missingAccident(a.accident).length) throw new Error('發生飛航事故要附整份事故報告')
      // 沒發生事故的不留事故報告
      const accident = a.info.accident ? a.accident : undefined
      // 寄件、取件在 LINE 約，系統只記收件
      const next: RepairOrder = { ...o, info: a.info, accident, status: 'awaiting_receipt' }
      return log(next, now, 'customer', accident ? '客戶送出報修資料與飛航事故報告' : '客戶送出報修資料', '已送出報修資料', 'submitted')
    }
  }
}

export function applyStaffAction(o: RepairOrder, a: StaffAction, now: Date): RepairOrder {
  if (!STAFF_CAN[a.type](o)) throw new Error(`目前不能執行 ${a.type}`)
  const staff = (next: RepairOrder, staffText: string, customerText?: string, step?: OrderEvent['step']) => log(next, now, 'staff', staffText, customerText, step)
  switch (a.type) {
    case 'receive':
      return staff({ ...o, status: 'inspecting', receivedAt: now.toISOString() }, '收件', '已收到設備，開始檢測', 'received')
    case 'submit_inspection': {
      const paid = a.findings.some((f) => f.coverage === 'paid')
      const docs = [...o.docs, { name: '檢測報告', at: now.toISOString() }]
      return staff(
        { ...o, findings: a.findings, docs, status: paid ? 'awaiting_quote_reply' : 'repairing' },
        paid ? '登記檢測結果，有自費項目，等客戶回覆報價' : '登記檢測結果，全部保固內',
        paid ? '已檢測完成，有自費項目，報價由客服另外提供' : '已檢測完成，開始維修',
        'inspected',
      )
    }
    case 'record_quote_reply': {
      if (a.reply === 'accepted') return staff({ ...o, quoteReply: 'accepted', status: 'repairing' }, '登記報價回覆：同意', '已收到你的報價回覆，開始維修', 'quoted')
      const next: RepairOrder = { ...o, quoteReply: 'declined' }
      // 全部不修就沒有維修這一步，這筆直接當成「維修」節點，寫明未維修
      return repairedNothing(next)
        ? staff({ ...next, status: 'ready_to_return' }, '登記報價回覆：不修，原機退回', '未維修，原機退回', 'repaired')
        : staff({ ...next, status: 'repairing' }, '登記報價回覆：自費項目不修', '已收到你的回覆：自費項目不修，保固內項目繼續維修', 'quoted')
    }
    case 'wait_parts':
      return staff({ ...o, status: 'waiting_parts' }, '等料', '等待零件到貨')
    case 'parts_arrived':
      return staff({ ...o, status: 'repairing' }, '零件到貨', '零件到了，繼續維修')
    case 'send_to_manufacturer':
      return staff({ ...o, status: 'at_manufacturer' }, '送原廠', '需要原廠協助')
    case 'manufacturer_returned':
      return staff({ ...o, status: 'repairing' }, '原廠退回', '原廠處理完成，繼續維修')
    case 'complete_repair': {
      if (needsNewSerial(o) && !a.newSerial) throw new Error('有換新項目，要填新機序號')
      const replaced = a.newSerial ? `，換新機，新序號 ${a.newSerial}` : ''
      return staff({ ...o, status: 'ready_to_return', newSerial: a.newSerial || undefined }, `維修完成${replaced}`, `已維修完成${replaced}`, 'repaired')
    }
    case 'dispatch': {
      // 寄回或專人送回都走這裡，寄回的才有物流商和物流單號
      if (!a.carrier !== !a.trackingNo) throw new Error('寄回要同時填物流商和物流單號')
      const shipping = a.carrier ? `，物流商 ${a.carrier}，物流單號 ${a.trackingNo}` : ''
      return staff({ ...o, status: 'returning', returnTrackingNo: a.trackingNo || undefined }, `出貨${shipping}`, `設備已出貨${shipping}`, 'shipped')
    }
    case 'mark_delivered':
      return staff({ ...o, status: 'delivered', deliveredAt: now.toISOString() }, '登記客戶簽收', '客戶已簽收', 'signed')
    case 'close': {
      const docs = [...o.docs, { name: '維修報告', at: now.toISOString() }]
      return staff({ ...o, status: 'closed', docs }, '結案', '已結案，維修報告可以下載', 'closed')
    }
    case 'cancel':
      return staff({ ...o, status: 'cancelled' }, '取消保修單', '保修單已取消', 'cancelled')
    case 'edit_info':
      // 沒改任何東西就不記紀錄、不寄信
      if (JSON.stringify(o.info) === JSON.stringify(a.info)) return o
      return staff({ ...o, info: a.info }, '修改報修資料', '客服更新了你的報修資料')

    case 'edit_accident':
      if (JSON.stringify(o.accident) === JSON.stringify(a.report)) return o
      return staff({ ...o, accident: a.report }, '修改飛航事故報告', '客服更新了你的飛航事故報告')
  }
}
