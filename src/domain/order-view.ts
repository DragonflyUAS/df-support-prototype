/**
 * 把後台保修單換算成「客戶看得到的樣子」。
 * 客戶端畫面只拿得到 CustomerOrderView：經手人、內部狀態、原廠細節、後台紀錄都不會出現在這裡。
 */
import type { AccidentReport, CustomerAction, Finding, InternalStatus, ProgressStep, RepairInfo, RepairOrder } from './order.ts'
import { allowedCustomerActions, isNotRepaired, PROGRESS_STEPS, repairedNothing } from './order.ts'

/** 保修單頁的三個分頁：客戶寫的東西、進度歷程、檢測和維修的結果 */
export type OrderTab = 'apply' | 'progress' | 'result'

/** 目前進度：客戶要做什麼、在等什麼。後台狀態名稱（例如「送原廠」）不直接給客戶看 */
const HEADLINE: Record<InternalStatus, string> = {
  awaiting_info: '待填報修資料',
  awaiting_receipt: '等待收件',
  inspecting: '檢測中',
  awaiting_quote_reply: '等你回覆報價',
  waiting_parts: '等待零件',
  at_manufacturer: '原廠檢修中',
  repairing: '維修中',
  ready_to_return: '準備出貨',
  returning: '已出貨',
  delivered: '已簽收',
  closed: '已結案',
  cancelled: '已取消',
}

function headlineFor(o: RepairOrder) {
  if (o.status === 'closed' && repairedNothing(o)) return '已結案（未維修）'
  return HEADLINE[o.status]
}

/** 節點還沒走到時顯示的名稱；走過的改顯示當時的說法（例如帶物流單號、未維修） */
const STEP_LABEL: Record<ProgressStep, string> = {
  submitted: '已送出報修資料',
  received: '已收到設備，開始檢測',
  inspected: '已檢測完成，開始維修',
  repaired: '已維修完成',
  shipped: '設備已出貨',
  signed: '客戶已簽收',
  closed: '已結案',
}

export interface ProgressNode {
  key: ProgressStep | 'cancelled'
  text: string
  /** 走過的節點才有時間 */
  at?: string
  /** 這個節點之後、下一個節點之前的狀況，例如等待零件到貨 */
  notes: { at: string; text: string }[]
}

/** 報修進度：固定的節點，走過的帶時間；取消的單只留走過的節點，最後接「已取消」 */
function progressFor(o: RepairOrder): ProgressNode[] {
  const nodes: ProgressNode[] = PROGRESS_STEPS.map((key) => ({ key, text: STEP_LABEL[key], notes: [] }))
  let last: ProgressNode | undefined
  for (const e of o.events) {
    if (!e.customerText) continue
    if (e.step === 'cancelled') return [...nodes.filter((n) => n.at), { key: 'cancelled', text: e.customerText, at: e.at, notes: [] }]
    // 報價回覆不是客戶的節點，跟其他沒有節點的紀錄一樣掛在前一個節點底下
    const node = nodes.find((n) => n.key === e.step)
    if (node) {
      node.text = e.customerText
      node.at = e.at
      last = node
    } else last?.notes.push({ at: e.at, text: e.customerText })
  }
  return nodes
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
  orgId: string
  /** 組織名稱 */
  org: string
  email: string
  /** 目前進度，報修進度分頁的頂端 */
  headline: string
  /** 客戶送出報修資料的時間，客戶看到的保修單從這時候起算；建單時間只有後台看得到 */
  submittedAt?: string
  /** 申請歷史用來分組（處理中、已結束）和決定狀態標籤的顏色 */
  phase: 'filling' | 'active' | 'done' | 'cancelled'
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
  progress: ProgressNode[]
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

const todosFor = (o: RepairOrder) => (allowedCustomerActions(o).includes('submit_info') ? ['填寫報修資料'] : [])

/** org 是這張單組織的名稱：保修單只存組織 id，名稱由資料層查好帶進來 */
export function toCustomerView(o: RepairOrder, org: string): CustomerOrderView {
  const blocks = blocksFor(o)
  const filling = allowedCustomerActions(o).includes('submit_info')

  return {
    orderNo: o.orderNo,
    orgId: o.orgId,
    org,
    email: o.email,
    submittedAt: o.events.find((e) => e.step === 'submitted')?.at,
    headline: headlineFor(o),
    phase: filling ? 'filling' : o.status === 'cancelled' ? 'cancelled' : o.status === 'closed' ? 'done' : 'active',
    blocks,
    todos: todosFor(o),
    defaultTab: filling ? 'apply' : 'progress',
    allowed: allowedCustomerActions(o),
    info: o.info,
    accident: o.accident,
    findings: o.findings?.map((f) => ({ ...f, notRepaired: isNotRepaired(o, f) })),
    newSerial: o.newSerial,
    quotePending: o.status === 'awaiting_quote_reply',
    docs: o.docs,
    progress: progressFor(o),
  }
}

/**
 * 後台的改動讓客戶看到的內容變了，就寄一封信。客戶自己的操作不寄。
 * 建單寄填寫通知；之後的信是這次新增、客戶看得到的進度紀錄，再加上目前的待辦。
 */
export function notificationFor(before: RepairOrder | undefined, after: RepairOrder) {
  if (!before) {
    return {
      subject: `保修單 ${after.orderNo}：請填寫報修資料`,
      lines: ['客服已為你建立保修單，請登入填寫報修資料。', '填完報修資料並送出後，才算正式收到報修通報。'],
    }
  }
  const lines = after.events
    .slice(before.events.length)
    .flatMap((e) => (e.by === 'staff' && e.customerText ? [e.customerText] : []))
  if (!lines.length) return undefined
  const todos = todosFor(after).map((t) => `需要你處理：${t}`)
  return { subject: `保修單 ${after.orderNo}：${lines.at(-1)}`, lines: [...lines, ...todos] }
}
