/**
 * 客戶端頁面唯一的資料入口。回傳的都是換算後的 CustomerOrderView，拿不到後台欄位。
 * 之後接真的後端時，這裡改成呼叫客戶 API。
 */
import { useMemo } from 'react'
import type { CustomerAction } from '../domain/order.ts'
import { applyCustomerAction } from '../domain/order.ts'
import { toCustomerView } from '../domain/order-view.ts'
import { getDb, sendMail, updateOrder, useDb } from './store.ts'

export function useCustomerOrder(orderNo: string) {
  const db = useDb()
  return useMemo(() => {
    const o = db.orders.find((x) => x.orderNo === orderNo)
    return o && toCustomerView(o, new Date())
  }, [db, orderNo])
}

export const customerAct = (orderNo: string, action: CustomerAction) =>
  updateOrder(orderNo, (o, now) => applyCustomerAction(o, action, now))

// ponytail: 驗證碼只存在記憶體、沒有限流也沒有過期；正式版由後端寄信、比對、限流（需求 §12）
const otps = new Map<string, string>()

/**
 * 保修單號登入第一步：查得到就把驗證碼寄到建單時留的 email，回傳遮罩後的收件 email；查不到回 undefined。
 * 單號要先 trim、轉大寫。重新寄送也呼叫這個，舊的碼會失效。
 */
export function requestOtp(orderNo: string): { email: string } | undefined {
  const o = getDb().orders.find((x) => x.orderNo === orderNo)
  if (!o) return undefined
  const code = String(Math.floor(100000 + Math.random() * 900000))
  otps.set(orderNo, code)
  sendMail({
    orderNo,
    to: o.email,
    subject: `保修單 ${orderNo} 的登入驗證碼`,
    lines: ['請在登入頁輸入這組驗證碼。如果不是你要登入，可以忽略這封信。'],
    code,
  })
  return { email: toCustomerView(o, new Date()).email }
}

/** 保修單號登入第二步：驗證碼對就記成已登入。驗證碼綁定寄出時的單號，不能拿來登入別張單。 */
export function verifyOtp(orderNo: string, code: string): boolean {
  if (otps.get(orderNo) !== code) return false
  otps.delete(orderNo)
  markVerified(orderNo)
  return true
}

/** 這次瀏覽器工作階段通過驗證的保修單；關掉分頁就失效 */
const VERIFIED_KEY = 'df-support-prototype/verified'
const verified = () => new Set<string>(JSON.parse(sessionStorage.getItem(VERIFIED_KEY) ?? '[]'))
const saveVerified = (s: Set<string>) => sessionStorage.setItem(VERIFIED_KEY, JSON.stringify([...s]))
export const isVerified = (orderNo: string) => verified().has(orderNo)
function markVerified(orderNo: string) {
  saveVerified(verified().add(orderNo))
}
export function logout(orderNo: string) {
  const s = verified()
  s.delete(orderNo)
  saveVerified(s)
}

/** 示範信箱：客戶會收到的 email */
export function useInbox() {
  return useDb().notifications
}
