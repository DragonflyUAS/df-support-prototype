/**
 * 後台頁面的資料入口：拿得到完整保修單，也附上換算後的客戶視圖，方便對照。
 */
import { useMemo } from 'react'
import type { StaffAction } from '../domain/order.ts'
import { applyStaffAction } from '../domain/order.ts'
import { toCustomerView } from '../domain/order-view.ts'
import { orgName, updateOrder, useDb } from './store.ts'

export { addAccount, addOrder, addOrg, renameOrg, updateAccount } from './store.ts'

export const useAccounts = () => useDb().accounts
/** 組織依名稱排序 */
export const useOrgs = () => {
  const orgs = useDb().orgs
  return useMemo(() => [...orgs].sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant')), [orgs])
}

export function useStaffOrders() {
  const db = useDb()
  return useMemo(() => {
    return [...db.orders].reverse().map((o) => ({ order: o, view: toCustomerView(o, orgName(db, o.orgId)) }))
  }, [db])
}

export function useStaffOrder(orderNo: string) {
  return useStaffOrders().find((x) => x.order.orderNo === orderNo)
}

export const staffAct = (orderNo: string, action: StaffAction) =>
  updateOrder(orderNo, (o, now) => applyStaffAction(o, action, now))
