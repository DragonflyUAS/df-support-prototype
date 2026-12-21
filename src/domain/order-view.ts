/**
 * 把後台保修單換算成「客戶看得到的樣子」。
 * 客戶端畫面只拿得到 CustomerOrderView：經手人、內部狀態、原廠細節、後台紀錄都不會出現在這裡。
 */
import type { AccidentReport, CustomerAction, Finding, InternalStatus, RepairInfo, RepairOrder, ReturnMethod, SendMethod } from './order.ts'
import { accidentPrefill, allowedCustomerActions, isNotRepaired, repairedNothing, ymd } from './order.ts'

export type CustomerStatus = 'accepted' | 'in_progress' | 'ready' | 'completed' | 'cancelled'

export const CUSTOMER_STATUS_LABEL: Record<CustomerStatus, string> = {
  accepted: '已受理',
  in_progress: '處理中',
  ready: '待交付',
  completed: '已完成',
  cancelled: '已取消',
}

export const CUSTOMER_STEPS: CustomerStatus[] = ['accepted', 'in_progress', 'ready', 'completed']

const STATUS_MAP: Record<InternalStatus, CustomerStatus> = {
  awaiting_info: 'accepted',
  awaiting_shipment: 'accepted',
  awaiting_pickup: 'accepted',
  inspecting: 'in_progress',
  awaiting_quote_reply: 'in_progress',
  waiting_parts: 'in_progress',
  at_manufacturer: 'in_progress',
  repairing: 'in_progress',
  ready_to_return: 'ready',
  returning: 'ready',
  delivered: 'completed',
  cancelled: 'cancelled',
}

// ponytail: 示範用的寄件地址，正式版從設定讀
export const SERVICE_CENTER_ADDRESS = '翔隆航太維修中心（示範地址）：新北市新莊區五權一路 1 號 5 樓之 4'

export type BlockKey = 'info' | 'accident' | 'send' | 'inspection' | 'repair' | 'return'
/** done：已完成；todo：需要客戶處理；active：進行中、客戶不用做事；locked：還沒開始 */
export type BlockState = 'done' | 'todo' | 'active' | 'locked'

export interface Block {
  key: BlockKey
  title: string
  state: BlockState
  summary: string
  /** 需要客戶處理時，「需要你處理」橫幅上的說法 */
  todo?: string
}

export interface CustomerOrderView {
  orderNo: string
  org: string
  email: string
  createdAt: string
  status: CustomerStatus
  statusLabel: string
  eta?: string
  delay?: { reason: string; eta?: string }
  blocks: Block[]
  /** 預設展開的區塊：流程上第一個待辦，沒有待辦就是正在進行的那一個 */
  defaultOpen?: BlockKey
  allowed: CustomerAction['type'][]
  sendMethod?: SendMethod
  returnMethod?: ReturnMethod
  info?: RepairInfo
  accident?: AccidentReport
  accidentPrefill: AccidentReport
  inbound?: { carrier: string; trackingNo: string }
  receivedAt?: string
  findings?: (Finding & { notRepaired: boolean })[]
  newSerial?: string
  /** 有自費項目、還在等客戶回覆報價（報價走線下） */
  quotePending: boolean
  returnTrackingNo?: string
  deliveredAt?: string
  docs: { name: string; at: string }[]
  timeline: { at: string; text: string }[]
}

const maskPhone = (p: string) => p.replace(/^(.{4}).+(.{3})$/, '$1***$2')
const maskEmail = (e: string) => e.replace(/^(.).*(@.*)$/, '$1***$2')
const maskAddress = (a: string) => (a.length > 8 ? `${a.slice(0, 8)}***` : a)

function blocksFor(o: RepairOrder): Block[] {
  const can = new Set(allowedCustomerActions(o))
  const s = o.status
  const info = o.info
  const blocks: Block[] = []

  if (!info) {
    blocks.push({ key: 'info', title: '報修資料', state: 'todo', summary: '填寫設備與異常狀況', todo: '填寫報修資料' })
  } else {
    const item = info.kind === 'kit' ? '整箱送回' : info.part
    const summary = `${info.model}・${item}・${info.serial}`
    blocks.push(
      can.has('add_flight_log')
        ? { key: 'info', title: '報修資料', state: 'todo', summary, todo: '補交 Flight Log 上傳完成畫面' }
        : { key: 'info', title: '報修資料', state: 'done', summary },
    )
  }

  if (info?.accident) {
    blocks.push(
      o.accident
        ? { key: 'accident', title: '飛航事故報告', state: 'done', summary: '已送出' }
        : can.has('submit_accident')
          ? { key: 'accident', title: '飛航事故報告', state: 'todo', summary: '可以晚點填，不影響送件', todo: '填寫飛航事故報告' }
          : { key: 'accident', title: '飛航事故報告', state: 'locked', summary: '未填寫' },
    )
  }

  const pickup = o.sendMethod === 'pickup'
  blocks.push(
    o.receivedAt
      ? { key: 'send', title: '送件', state: 'done', summary: `${pickup ? '已取件' : '已收到設備'}・${ymd(o.receivedAt)}` }
      : !info
        ? { key: 'send', title: '送件', state: 'locked', summary: '報修資料送出後開始' }
        : can.has('submit_tracking')
          ? { key: 'send', title: '送件', state: 'todo', summary: '寄出設備後填寄件單號', todo: '寄出設備並填寄件單號' }
          : s === 'awaiting_shipment'
            ? { key: 'send', title: '送件', state: 'active', summary: `已寄出（${o.inbound?.carrier} ${o.inbound?.trackingNo}），等我們收到設備` }
            : s === 'awaiting_pickup'
              ? { key: 'send', title: '送件', state: 'active', summary: '等待派人取件' }
              : { key: 'send', title: '送件', state: 'locked', summary: '未送件' },
  )

  const paid = o.findings?.some((f) => f.coverage === 'paid')
  blocks.push(
    o.findings
      ? { key: 'inspection', title: '檢測結果', state: 'done', summary: paid ? '有自費項目' : '保固內' }
      : s === 'inspecting'
        ? { key: 'inspection', title: '檢測結果', state: 'active', summary: '檢測中' }
        : { key: 'inspection', title: '檢測結果', state: 'locked', summary: '收到設備後開始' },
  )

  const repairActive: Partial<Record<InternalStatus, string>> = {
    awaiting_quote_reply: '有自費項目，報價會由客服另外提供',
    repairing: '維修中',
    waiting_parts: '等待零件',
    at_manufacturer: '原廠協助處理中',
  }
  const returned = s === 'ready_to_return' || s === 'returning' || s === 'delivered'
  blocks.push(
    repairActive[s]
      ? { key: 'repair', title: '維修', state: 'active', summary: repairActive[s] }
      : returned
        ? {
            key: 'repair',
            title: '維修',
            state: 'done',
            summary: repairedNothing(o) ? '未維修，原機退回' : o.newSerial ? `換新機，新序號 ${o.newSerial}` : '維修完成',
          }
        : { key: 'repair', title: '維修', state: 'locked', summary: '檢測完成後開始' },
  )

  const deliver = o.returnMethod === 'deliver'
  blocks.push(
    s === 'delivered'
      ? { key: 'return', title: '交還與簽收', state: 'done', summary: `已送達・${ymd(o.deliveredAt as string)}` }
      : can.has('confirm_received')
        ? {
            key: 'return',
            title: '交還與簽收',
            state: 'todo',
            summary: deliver ? '派送中，收到後請按「確認收到」' : `已寄回（${o.returnTrackingNo}），收到後請按「確認收到」`,
            todo: '收到設備後按「確認收到」',
          }
        : s === 'ready_to_return'
          ? { key: 'return', title: '交還與簽收', state: 'active', summary: deliver ? '準備派人送回' : '準備寄回' }
          : { key: 'return', title: '交還與簽收', state: 'locked', summary: '維修完成後開始' },
  )

  // 取消後還沒完成的區塊一律鎖住
  return s === 'cancelled' ? blocks.map((b) => (b.state === 'done' ? b : { key: b.key, title: b.title, state: 'locked', summary: '保修單已取消' })) : blocks
}

export function toCustomerView(o: RepairOrder, now: Date): CustomerOrderView {
  const status = STATUS_MAP[o.status]
  const blocks = blocksFor(o)
  const delay =
    o.status === 'waiting_parts'
      ? { reason: '等料', eta: o.eta }
      : o.status === 'at_manufacturer'
        ? { reason: '等原廠', eta: o.eta }
        : o.status === 'awaiting_quote_reply' && o.eta && ymd(now) > o.eta
          ? { reason: '等你回覆報價' }
          : undefined

  return {
    orderNo: o.orderNo,
    org: o.org,
    email: maskEmail(o.email),
    createdAt: o.createdAt,
    status,
    statusLabel: status === 'completed' && repairedNothing(o) ? '已完成（未維修）' : CUSTOMER_STATUS_LABEL[status],
    // 預計完成日只在處理中有意義；延誤又沒有新日期時（等你回覆報價），原本的日期已經不準，不顯示
    eta: status === 'in_progress' && (!delay || delay.eta) ? o.eta : undefined,
    delay,
    blocks,
    defaultOpen: (blocks.find((b) => b.state === 'todo') ?? blocks.find((b) => b.state === 'active'))?.key,
    allowed: allowedCustomerActions(o),
    sendMethod: o.sendMethod,
    returnMethod: o.returnMethod,
    info: o.info && { ...o.info, phone: maskPhone(o.info.phone), address: maskAddress(o.info.address) },
    accident: o.accident,
    accidentPrefill: o.info ? accidentPrefill(o.info) : {},
    inbound: o.inbound,
    receivedAt: o.receivedAt,
    findings: o.findings?.map((f) => ({ ...f, notRepaired: isNotRepaired(o, f) })),
    newSerial: o.newSerial,
    quotePending: o.status === 'awaiting_quote_reply',
    returnTrackingNo: o.returnTrackingNo,
    deliveredAt: o.deliveredAt,
    docs: o.docs,
    timeline: o.events.flatMap((e) => (e.customerText ? [{ at: e.at, text: e.customerText }] : [])),
  }
}

/**
 * 後台的改動讓客戶看到的內容變了，就寄一封信。客戶自己的操作不寄。
 * 信的內容是這次新增、客戶看得到的進度紀錄，再加上目前的待辦。
 */
export function notificationFor(before: RepairOrder | undefined, after: RepairOrder, now: Date) {
  const lines = after.events
    .slice(before?.events.length ?? 0)
    .flatMap((e) => (e.by === 'staff' && e.customerText ? [e.customerText] : []))
  if (!lines.length) return undefined
  const todos = toCustomerView(after, now).blocks.flatMap((b) => (b.todo ? [`需要你處理：${b.todo}`] : []))
  return { subject: `保修單 ${after.orderNo}：${lines.at(-1)}`, lines: [...lines, ...todos] }
}
