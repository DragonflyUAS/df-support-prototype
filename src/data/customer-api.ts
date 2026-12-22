/**
 * 客戶端頁面唯一的資料入口。回傳的都是換算後的 CustomerOrderView，拿不到後台欄位。
 * 之後接真的後端時，這裡改成呼叫客戶 API。
 */
import { useMemo } from 'react'
import type { CustomerAction } from '../domain/order.ts'
import { applyCustomerAction } from '../domain/order.ts'
import { toCustomerView } from '../domain/order-view.ts'
import { type EnterpriseAccount, getDb, sendMail, updateAccount, updateOrder, useDb } from './store.ts'

export function useCustomerOrder(orderNo: string) {
  const db = useDb()
  return useMemo(() => {
    const o = db.orders.find((x) => x.orderNo === orderNo)
    return o && toCustomerView(o, new Date())
  }, [db, orderNo])
}

export const customerAct = (orderNo: string, action: CustomerAction) =>
  updateOrder(orderNo, (o, now) => applyCustomerAction(o, action, now))

/** 登入輸入框裡有 @ 就是企業帳戶（email），否則是保修單號 */
export const isAccountId = (id: string) => id.includes('@')
/** 登入輸入框的內容整理成查詢用的形式：帳號轉小寫、單號轉大寫 */
export function loginId(raw: string) {
  const id = raw.trim()
  return isAccountId(id) ? id.toLowerCase() : id.toUpperCase()
}

// ponytail: 驗證碼只存在記憶體、沒有限流也沒有過期；正式版由後端寄信、比對、限流（需求 §12）
// 驗證碼對話框只露出 email 的第一個字和網域，提示寄到哪個信箱
const maskEmail = (e: string) => e.replace(/^(.).*(@.*)$/, '$1***$2')

const otps = new Map<string, string>()

/**
 * 登入第一步：id 是 loginId 整理過的單號或企業帳戶。查得到就寄驗證碼，回傳遮罩後的收件 email；查不到回 undefined。
 * 單號寄到建單時留的 email，企業帳戶寄到帳號本身。重新寄送也呼叫這個，舊的碼會失效。
 */
export function requestOtp(id: string): { email: string } | undefined {
  const db = getDb()
  const account = isAccountId(id)
  const to = account ? db.accounts.find((a) => a.email === id)?.email : db.orders.find((o) => o.orderNo === id)?.email
  if (!to) return undefined
  const code = String(Math.floor(100000 + Math.random() * 900000))
  otps.set(id, code)
  sendMail({
    orderNo: account ? undefined : id,
    to,
    subject: account ? '企業帳戶的登入驗證碼' : `保修單 ${id} 的登入驗證碼`,
    lines: ['請在登入頁輸入這組驗證碼。如果不是你要登入，可以忽略這封信。'],
    code,
  })
  return { email: maskEmail(to) }
}

/** 登入第二步：驗證碼對就記成已登入。驗證碼綁定寄出時的單號或帳號，不能拿來登入別的。 */
export function verifyOtp(id: string, code: string): boolean {
  if (otps.get(id) !== code) return false
  otps.delete(id)
  if (isAccountId(id)) sessionStorage.setItem(ACCOUNT_KEY, id)
  else sessionStorage.setItem(VERIFIED_KEY, JSON.stringify([...verified(), id]))
  return true
}

// 這個分頁的登入狀態：用單號登入過的保修單、用哪個企業帳戶登入；關掉分頁就失效
const VERIFIED_KEY = 'df-support-prototype/verified'
const ACCOUNT_KEY = 'df-support-prototype/account'
const verified = () => new Set<string>(JSON.parse(sessionStorage.getItem(VERIFIED_KEY) ?? '[]'))
const currentAccount = () => getDb().accounts.find((a) => a.email === sessionStorage.getItem(ACCOUNT_KEY))

/** 看得到這張保修單：用這個單號登入過，或企業帳戶的組織跟這張單一樣 */
export function isVerified(orderNo: string) {
  if (verified().has(orderNo)) return true
  const org = currentAccount()?.org
  return !!org && getDb().orders.some((o) => o.orderNo === orderNo && o.org === org)
}

/** 這個分頁用企業帳戶登入的話，回傳帳號和組織 */
export function useAccount() {
  useDb()
  return currentAccount()
}

/** 企業帳戶自己改聯絡人和電話；email 是登入帳號、組織決定看得到哪些單，這兩個只有客服能動 */
export function updateMyAccount(patch: Pick<EnterpriseAccount, 'name' | 'phone'>) {
  const a = currentAccount()
  if (a) updateAccount(a.email, patch)
}

/** 登出：清掉這個分頁所有的登入狀態，單號和企業帳戶都算 */
export function logout() {
  sessionStorage.removeItem(VERIFIED_KEY)
  sessionStorage.removeItem(ACCOUNT_KEY)
}

/** 申請歷史：企業帳戶組織的所有保修單，新的在前；沒用企業帳戶登入回 undefined */
export function useAccountOrders() {
  const db = useDb()
  const account = currentAccount()
  return useMemo(() => {
    if (!account) return undefined
    const now = new Date()
    const orders = db.orders
      .filter((o) => o.org === account.org)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((o) => toCustomerView(o, now))
    return { account, orders }
  }, [db, account])
}

/** 示範信箱：客戶會收到的 email */
export function useInbox() {
  return useDb().notifications
}
