/**
 * 把後台保修單換算成「客戶看得到的樣子」。
 * 客戶端畫面只拿得到 CustomerOrderView：經手人、內部狀態、原廠細節、後台紀錄都不會出現在這裡。
 */
import type { AccidentReport, CustomerAction, Finding, InternalStatus, RepairInfo, RepairOrder } from './order.ts'
import { allowedCustomerActions, isNotRepaired, repairedNothing, ymd } from './order.ts'

/** 保修單頁的三個分頁：客戶寫的東西、進度歷程、檢測和維修的結果 */
export type OrderTab = 'apply' | 'progress' | 'result'

// 預計完成日只在收件後、交還前有意義
const IN_SERVICE = new Set<InternalStatus>(['inspecting', 'awaiting_quote_reply', 'waiting_parts', 'at_manufacturer', 'repairing'])

/** 目前進度：客戶要做什麼、在等什麼。後台狀態名稱（例如「送原廠」）不直接給客戶看 */
const HEADLINE: Record<InternalStatus, string> = {
  awaiting_info: '填寫報修資料',
  awaiting_receipt: '等待收件',
  inspecting: '檢測中',
  awaiting_quote_reply: '等你回覆報價',
  waiting_parts: '等待零件',
  at_manufacturer: '原廠檢修中',
  repairing: '維修中',
  ready_to_return: '準備交還',
  returning: '交還中',
  delivered: '已完成',
  cancelled: '已取消',
}

function headlineFor(o: RepairOrder) {
  if (o.status === 'delivered' && repairedNothing(o)) return '已完成（未維修）'
  return HEADLINE[o.status]
}

/** 報修申請分頁的五項，都是客戶自己寫的 */
export type BlockKey = 'contact' | 'item' | 'issue' | 'accident' | 'consent'
/** done：已完成；todo：可以填；locked：不能打開；skipped：這張單用不到 */
export type BlockState = 'done' | 'todo' | 'locked' | 'skipped'

export interface Block {
  key: BlockKey
  title: string
  state: BlockState
}

export interface CustomerOrderView {
  orderNo: string
  org: string
  email: string
  createdAt: string
  /** 目前進度，報修進度分頁的頂端 */
  headline: string
  /** 申請歷史用來分組（處理中、已結束）和決定狀態標籤的顏色 */
  phase: 'filling' | 'active' | 'done' | 'cancelled'
  eta?: string
  /** 等料、等原廠時預計完成日會改，畫面寫「預計完成日改為」 */
  etaChanged: boolean
  blocks: Block[]
  /** 待辦：要等客戶做了這張單才會往下走。通知信和後台列表用 */
  todos: string[]
  /** 打開頁面停的分頁：還沒送出報修資料停在報修申請，否則看報修進度 */
  defaultTab: OrderTab
  allowed: CustomerAction['type'][]
  info?: RepairInfo
  accident?: AccidentReport
  findings?: (Finding & { notRepaired: boolean })[]
  newSerial?: string
  /** 有自費項目、還在等客戶回覆報價（報價走線下） */
  quotePending: boolean
  docs: { name: string; at: string }[]
  timeline: { at: string; text: string }[]
}

function blocksFor(o: RepairOrder): Block[] {
  const info = o.info
  // 五項是同一份表單，送出前報修進度打不開，整頁就是在填這份表單，不在項目上另外標待辦
  if (!info) {
    const blocks: Block[] = [
      { key: 'contact', title: '聯絡資料', state: 'todo' },
      { key: 'item', title: '送修項目', state: 'todo' },
      { key: 'issue', title: '異常說明', state: 'todo' },
      { key: 'accident', title: '事故報告', state: 'todo' },
      { key: 'consent', title: '同意聲明', state: 'todo' },
    ]
    // 沒送出報修資料就取消的，每一項都打不開
    return o.status === 'cancelled' ? blocks.map((b) => ({ key: b.key, title: b.title, state: 'locked' })) : blocks
  }
  return [
    { key: 'contact', title: '聯絡資料', state: 'done' },
    { key: 'item', title: '送修項目', state: 'done' },
    { key: 'issue', title: '異常說明', state: 'done' },
    { key: 'accident', title: '事故報告', state: o.accident ? 'done' : 'skipped' },
    { key: 'consent', title: '同意聲明', state: 'done' },
  ]
}

export function toCustomerView(o: RepairOrder, now: Date): CustomerOrderView {
  const blocks = blocksFor(o)
  const filling = allowedCustomerActions(o).includes('submit_info')
  // 等客戶回覆報價拖過原本的預計完成日，那個日期已經不準，不顯示
  const staleEta = o.status === 'awaiting_quote_reply' && !!o.eta && ymd(now) > o.eta

  return {
    orderNo: o.orderNo,
    org: o.org,
    email: o.email,
    createdAt: o.createdAt,
    headline: headlineFor(o),
    phase: filling ? 'filling' : o.status === 'cancelled' ? 'cancelled' : o.status === 'delivered' ? 'done' : 'active',
    eta: IN_SERVICE.has(o.status) && !staleEta ? o.eta : undefined,
    etaChanged: o.status === 'waiting_parts' || o.status === 'at_manufacturer',
    blocks,
    todos: filling ? ['填寫報修資料'] : [],
    defaultTab: filling ? 'apply' : 'progress',
    allowed: allowedCustomerActions(o),
    info: o.info,
    accident: o.accident,
    findings: o.findings?.map((f) => ({ ...f, notRepaired: isNotRepaired(o, f) })),
    newSerial: o.newSerial,
    quotePending: o.status === 'awaiting_quote_reply',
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
  const todos = toCustomerView(after, now).todos.map((t) => `需要你處理：${t}`)
  return { subject: `保修單 ${after.orderNo}：${lines.at(-1)}`, lines: [...lines, ...todos] }
}
