/**
 * 狀態換算規則的自我檢查：`pnpm check:logic`。
 * 每一條 assert 對應需求文件的一條規則，壞了就丟例外。
 */
import assert from 'node:assert/strict'
import type { CustomerAction, RepairInfo, RepairOrder, StaffAction } from './order.ts'
import { applyCustomerAction, applyStaffAction, createOrder, orderNoFor } from './order.ts'
import { notificationFor, toCustomerView } from './order-view.ts'
import { seedOrders } from './seed.ts'

const now = new Date('2026-12-21T10:00:00+08:00')
const c = (o: RepairOrder, a: CustomerAction) => applyCustomerAction(o, a, now)
const s = (o: RepairOrder, a: StaffAction) => applyStaffAction(o, a, now)
const view = (o: RepairOrder) => toCustomerView(o, now)
const block = (o: RepairOrder, key: string) => view(o).blocks.find((b) => b.key === key)

const info: RepairInfo = {
  unit: '',
  name: '測試',
  phone: '0912-345-678',
  address: '新北市新莊區測試路 1 號',
  holidayReceive: true,
  model: 'Skydio X10',
  kind: 'part',
  serial: 'C2010202D3DF0203',
  kitItems: [],
  part: '電池',
  description: '測試',
  attachment: 'a.jpg',
  inFlight: false,
  flightLog: '',
  accident: false,
}
const ship = { sendMethod: 'customer_ship', returnMethod: 'ship_back' } as const

// 單號格式：3 個英文字母加 7 位數字
assert.equal(orderNoFor(now, 5), 'DFS2612005')
for (const o of seedOrders(now)) assert.match(o.orderNo, /^[A-Z]{3}\d{7}$/)

// 剛建單：已受理，待辦是填報修資料，送件還鎖著
const created = createOrder({ org: '測試單位', email: 'abc@example.com' }, 'DFS2612001', now)
assert.equal(view(created).statusLabel, '已受理')
assert.equal(block(created, 'info')?.todo, '填寫報修資料')
assert.equal(block(created, 'send')?.state, 'locked')
assert.equal(view(created).email, 'a***@example.com')

// 客服指定的送修方式優先於客戶選的
const pickupPreset = c(createOrder({ org: 'x', email: 'a@b.c', sendMethod: 'pickup' }, 'DFS2612002', now), { type: 'submit_info', info, ...ship })
assert.equal(pickupPreset.status, 'awaiting_pickup')

// 送出後不能再改；客戶寄件要填單號，填完待辦消失
const submitted = c(created, { type: 'submit_info', info, ...ship })
assert.throws(() => c(submitted, { type: 'submit_info', info, ...ship }))
assert.equal(block(submitted, 'send')?.todo, '寄出設備並填寄件單號')
const shipped = c(submitted, { type: 'submit_tracking', carrier: '黑貓', trackingNo: '123' })
assert.equal(block(shipped, 'send')?.state, 'active')
assert.equal(view(shipped).defaultOpen, 'send')
// 唯讀內容裡的電話和地址遮罩
assert.equal(view(shipped).info?.phone, '0912***678')

// 飛航事故：多出事故報告區塊和 Flight Log 補交，兩個都是待辦，不擋送件
const accident = c(created, { type: 'submit_info', info: { ...info, inFlight: true, accident: true }, ...ship })
assert.deepEqual(
  view(accident).blocks.flatMap((b) => (b.todo ? [b.key] : [])),
  ['info', 'accident', 'send'],
)
assert.equal(view(accident).accidentPrefill.batterySerial, info.serial)

// 只有收件前能取消
const received = s(shipped, { type: 'receive', eta: '2026-12-28' })
assert.throws(() => s(received, { type: 'cancel' }))
assert.equal(s(shipped, { type: 'cancel' }).status, 'cancelled')
assert.equal(view(received).statusLabel, '處理中')

// 有自費項目：提示報價另外提供；超過預計完成日加延誤「等你回覆報價」
const quoted = s(received, { type: 'submit_inspection', findings: [{ target: '電池', finding: '老化', coverage: 'paid', resolution: 'replace' }] })
assert.equal(block(quoted, 'repair')?.summary, '有自費項目，報價會由客服另外提供')
assert.equal(view(quoted).delay, undefined)
const overdue = toCustomerView(quoted, new Date('2026-12-30T10:00:00+08:00'))
assert.equal(overdue.delay?.reason, '等你回覆報價')
// 延誤沒有新日期時，過期的預計完成日不顯示
assert.equal(overdue.eta, undefined)

// 換新項目客戶同意：維修完成要填新機序號
const accepted = s(quoted, { type: 'record_quote_reply', reply: 'accepted' })
assert.throws(() => s(accepted, { type: 'complete_repair' }))
assert.equal(s(accepted, { type: 'complete_repair', newSerial: 'X-1' }).newSerial, 'X-1')
// 預計完成日不能空白
assert.throws(() => s(shipped, { type: 'receive', eta: '' }))

// 全部自費又不修：原機退回，完成時算「已完成（未維修）」，不算取消
const declined = s(quoted, { type: 'record_quote_reply', reply: 'declined' })
assert.equal(declined.status, 'ready_to_return')
assert.equal(view(declined).statusLabel, '待交付')
const dispatched = s(declined, { type: 'dispatch', trackingNo: '999' })
// 出貨後客戶要按確認收到，算待辦
assert.equal(block(dispatched, 'return')?.todo, '收到設備後按「確認收到」')
const back = c(dispatched, { type: 'confirm_received' })
assert.equal(view(back).statusLabel, '已完成（未維修）')

// 送原廠：客戶只看到延誤「等原廠」，看不到後台紀錄
const repairing = s(received, { type: 'submit_inspection', findings: [{ target: '電池', finding: '接點氧化', coverage: 'warranty', resolution: 'repair' }] })
const atMfr = s(repairing, { type: 'send_to_manufacturer', eta: '2027-01-10' })
assert.deepEqual(view(atMfr).delay, { reason: '等原廠', eta: '2027-01-10' })
assert.ok(!JSON.stringify(view(atMfr)).includes('送原廠'))

// 後台改報修資料：收件後不能改送修方式，出貨後不能改交還方式；沒改東西不記紀錄
const edit = (o: RepairOrder) =>
  s(o, { type: 'edit_info', info: o.info as RepairInfo, sendMethod: 'pickup', returnMethod: 'deliver' })
assert.equal(edit(received).sendMethod, 'customer_ship')
assert.equal(edit(received).returnMethod, 'deliver')
assert.equal(edit(dispatched).returnMethod, 'ship_back')
assert.equal(s(received, { type: 'edit_info', info: received.info as RepairInfo, ...ship }), received)

// 通知：後台改動才寄，客戶自己的操作不寄
assert.equal(notificationFor(created, submitted, now), undefined)
assert.match(notificationFor(repairing, atMfr, now)?.subject ?? '', /需要原廠協助/)

console.log('order checks passed')
