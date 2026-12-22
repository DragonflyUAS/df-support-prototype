/**
 * 示範用的資料庫：整份資料是 localStorage 裡的一個 JSON。
 * 同一個瀏覽器的其他分頁改了資料，會收到 storage 事件並重新讀取，所以前後台兩個視窗會同步。
 * 頁面不直接用這個檔案，客戶端走 customer-api.ts、後台走 staff-api.ts。
 */
import { useSyncExternalStore } from 'react'
import type { NewOrderInput, RepairOrder } from '../domain/order.ts'
import { createOrder, DAY, orderNoFor } from '../domain/order.ts'
import { notificationFor } from '../domain/order-view.ts'
import { SEED_ACCOUNTS, SEED_ORGS, seedOrders } from '../domain/seed.ts'

// ponytail: 單一 JSON、沒有並發控制；兩個視窗同時寫會以後寫的為準，示範夠用，接真的後端時整層換掉
// 資料結構或種子資料改了就換 key，舊瀏覽器裡的示範資料會重新播種
const KEY = 'df-support-prototype/v17'

export interface Notification {
  id: string
  at: string
  /** 組織帳戶的登入驗證碼不屬於任何保修單，沒有單號 */
  orderNo?: string
  to: string
  subject: string
  lines: string[]
  /** 只有登入驗證碼的信才有：客戶要照著輸入的驗證碼 */
  code?: string
}

/** 組織：保修單和組織帳戶都用 id 關聯；名稱不能重複 */
export interface Organization {
  id: string
  name: string
  createdAt: string
}

/** 組織帳戶：客服在組織頁開通的 email，登入後看得到這個組織所有的保修單 */
export interface OrgAccount {
  /** 存成小寫 */
  email: string
  orgId: string
  /** 聯絡人姓名，申請歷史的帳戶資料顯示 */
  name: string
  phone: string
  createdAt: string
}

export interface Db {
  orgs: Organization[]
  orders: RepairOrder[]
  notifications: Notification[]
  accounts: OrgAccount[]
  nextSeq: number
}

function fresh(): Db {
  const now = new Date()
  const orders = seedOrders(now)
  // 示範組織都比最舊的保修單早建立
  const orgs = SEED_ORGS.map((o) => ({ ...o, createdAt: new Date(now.getTime() - 365 * DAY).toISOString() }))
  const accounts = SEED_ACCOUNTS.map((a) => ({ ...a, createdAt: now.toISOString() }))
  return { orgs, orders, notifications: [], accounts, nextSeq: orders.length + 1 }
}

function load(): Db {
  const raw = localStorage.getItem(KEY)
  if (raw) return JSON.parse(raw) as Db
  const db = fresh()
  localStorage.setItem(KEY, JSON.stringify(db))
  return db
}

let db = load()
const listeners = new Set<() => void>()
const emit = () => {
  for (const l of listeners) l()
}

window.addEventListener('storage', (e) => {
  if (e.key === KEY) {
    db = load()
    emit()
  }
})

function commit(next: Db) {
  db = next
  localStorage.setItem(KEY, JSON.stringify(db))
  emit()
}

const subscribe = (cb: () => void) => {
  listeners.add(cb)
  return () => {
    listeners.delete(cb)
  }
}

export const useDb = () => useSyncExternalStore(subscribe, () => db)
/** 給事件處理用（不是 hook）：目前的資料快照 */
export const getDb = () => db
/** 組織 id 換成目前的名稱；查不到回空字串 */
export const orgName = (d: Db, id: string) => d.orgs.find((o) => o.id === id)?.name ?? ''

function notify(before: RepairOrder | undefined, after: RepairOrder, now: Date): Notification[] {
  const n = notificationFor(before, after)
  return n ? [{ id: crypto.randomUUID(), at: now.toISOString(), orderNo: after.orderNo, to: after.email, ...n }] : []
}

export function updateOrder(orderNo: string, change: (o: RepairOrder, now: Date) => RepairOrder) {
  const now = new Date()
  const before = db.orders.find((o) => o.orderNo === orderNo)
  if (!before) throw new Error(`找不到保修單 ${orderNo}`)
  const after = change(before, now)
  commit({
    ...db,
    orders: db.orders.map((o) => (o.orderNo === orderNo ? after : o)),
    notifications: [...db.notifications, ...notify(before, after, now)],
  })
}

export function addOrder(input: NewOrderInput): string {
  const now = new Date()
  const o = createOrder(input, orderNoFor(now, db.nextSeq), now)
  commit({ ...db, orders: [...db.orders, o], nextSeq: db.nextSeq + 1, notifications: [...db.notifications, ...notify(undefined, o, now)] })
  return o.orderNo
}

/** 改了 email 的話，用舊 email 登入中的分頁會變成未登入：登入狀態記的是 email */
export function updateAccount(email: string, patch: Partial<Omit<OrgAccount, 'createdAt'>>) {
  const lower = patch.email ? { email: patch.email.toLowerCase() } : {}
  commit({ ...db, accounts: db.accounts.map((a) => (a.email === email ? { ...a, ...patch, ...lower } : a)) })
}

export function addAccount(a: Omit<OrgAccount, 'createdAt'>) {
  commit({ ...db, accounts: [...db.accounts, { ...a, email: a.email.toLowerCase(), createdAt: new Date().toISOString() }] })
}

/** 新增組織，同時開通它的第一個組織帳戶：每個組織一定有組織帳戶。名稱、email 重複由頁面先擋 */
export function addOrg(name: string, account: Omit<OrgAccount, 'orgId' | 'createdAt'>) {
  // ponytail: 組織不會刪除，用筆數編 id 不會撞；有刪除時改用遞增序號
  const id = `org-${db.orgs.length + 1}`
  const createdAt = new Date().toISOString()
  commit({
    ...db,
    orgs: [...db.orgs, { id, name, createdAt }],
    accounts: [...db.accounts, { ...account, email: account.email.toLowerCase(), orgId: id, createdAt }],
  })
}

/** 組織改名：保修單和帳戶存的是 id，畫面上的名稱全部跟著變；已經寄出的信維持當時的內容 */
export function renameOrg(id: string, name: string) {
  commit({ ...db, orgs: db.orgs.map((o) => (o.id === id ? { ...o, name } : o)) })
}

/** 寄一封跟保修單狀態無關的信（例如登入驗證碼），收進示範信箱 */
export function sendMail(mail: Omit<Notification, 'id' | 'at'>) {
  commit({ ...db, notifications: [...db.notifications, { id: crypto.randomUUID(), at: new Date().toISOString(), ...mail }] })
}

export const resetDemo = () => commit(fresh())
