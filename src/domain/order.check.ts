/**
 * 狀態換算規則的自我檢查：`pnpm check:logic`。
 * 每一條 assert 對應需求文件的一條規則，壞了就丟例外。
 */
import assert from 'node:assert/strict'
import type { CustomerAction, RepairInfo, RepairOrder, StaffAction } from './order.ts'
import { accidentPrefill, applyCustomerAction, applyStaffAction, createOrder, orderNoFor } from './order.ts'
import { notificationFor, toCustomerView } from './order-view.ts'
import { SAMPLE_ACCIDENT, seedOrders } from './seed.ts'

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

// 單號格式：3 個英文字母加 7 位數字
assert.equal(orderNoFor(now, 5), 'DFS2612005')
for (const o of seedOrders(now)) assert.match(o.orderNo, /^[A-Z]{3}\d{7}$/)

// 剛建單：五項是同一份表單，待辦只有一筆「填寫報修資料」，不標在任何一項上；打開停在報修申請
const created = createOrder({ org: '測試單位', email: 'abc@example.com' }, 'DFS2612001', now)
assert.equal(view(created).headline, '填寫報修資料')
assert.deepEqual(view(created).todos, ['填寫報修資料'])
assert.equal(view(created).defaultTab, 'apply')

// 送出後不能再改；寄件和取件在 LINE 約，客戶沒有待辦，打開停在報修進度
const submitted = c(created, { type: 'submit_info', info })
assert.throws(() => c(submitted, { type: 'submit_info', info }))
assert.equal(submitted.status, 'awaiting_receipt')
assert.equal(view(submitted).headline, '等待收件')
assert.deepEqual(view(submitted).todos, [])
assert.equal(block(submitted, 'contact')?.state, 'done')
assert.equal(view(submitted).defaultTab, 'progress')

// 發生飛航事故要附整份事故報告，缺一欄都不收；沒附 Flight Log 可以送
const crashed = { ...info, inFlight: true, accident: true }
assert.throws(() => c(created, { type: 'submit_info', info: crashed }))
assert.throws(() => c(created, { type: 'submit_info', info: crashed, accident: { ...SAMPLE_ACCIDENT, outcome: ' ' } }))
const withReport = c(created, { type: 'submit_info', info: crashed, accident: SAMPLE_ACCIDENT })
assert.equal(withReport.accident?.operator, SAMPLE_ACCIDENT.operator)
assert.equal(block(withReport, 'accident')?.state, 'done')
assert.deepEqual(view(withReport).todos, [])
// 沒發生事故的，事故報告這一項用不到，也不留報告
assert.equal(block(submitted, 'accident')?.state, 'skipped')
assert.equal(c(created, { type: 'submit_info', info, accident: SAMPLE_ACCIDENT }).accident, undefined)
// 事故報告的序號欄帶入報修資料填的序號
assert.equal(accidentPrefill(info).batterySerial, info.serial)

// 只有收件前能取消
const received = s(submitted, { type: 'receive', eta: '2026-12-28' })
assert.throws(() => s(received, { type: 'cancel' }))
assert.equal(s(submitted, { type: 'cancel' }).status, 'cancelled')
assert.equal(view(received).headline, '檢測中')
assert.equal(view(received).findings, undefined)

// 有自費項目：大標題「等你回覆報價」，提示報價另外提供
const quoted = s(received, { type: 'submit_inspection', findings: [{ target: '電池', finding: '老化', coverage: 'paid', resolution: 'replace' }] })
assert.equal(view(quoted).headline, '等你回覆報價')
assert.equal(view(quoted).quotePending, true)
assert.equal(view(quoted).eta, '2026-12-28')
// 拖過原本的預計完成日，那個日期已經不準，不顯示
assert.equal(toCustomerView(quoted, new Date('2026-12-30T10:00:00+08:00')).eta, undefined)

// 換新項目客戶同意：維修完成要填新機序號
const accepted = s(quoted, { type: 'record_quote_reply', reply: 'accepted' })
assert.throws(() => s(accepted, { type: 'complete_repair' }))
assert.equal(s(accepted, { type: 'complete_repair', newSerial: 'X-1' }).newSerial, 'X-1')
// 預計完成日不能空白
assert.throws(() => s(submitted, { type: 'receive', eta: '' }))

// 全部自費又不修：原機退回，完成時算「已完成（未維修）」，不算取消
const declined = s(quoted, { type: 'record_quote_reply', reply: 'declined' })
assert.equal(declined.status, 'ready_to_return')
assert.equal(view(declined).headline, '準備交還')
const dispatched = s(declined, { type: 'dispatch', trackingNo: '999' })
assert.equal(view(dispatched).headline, '交還中')
// 派人送回沒有物流單號
assert.equal(s(declined, { type: 'dispatch' }).returnTrackingNo, undefined)
// 交還後客戶不用做任何事，由客服登記送達才完成
assert.deepEqual(view(dispatched).todos, [])
assert.deepEqual(view(dispatched).allowed, [])
const back = s(dispatched, { type: 'mark_delivered' })
// 申請歷史的分組：填寫中、處理中、已結束（完成、取消）
assert.deepEqual(
  [created, submitted, back, s(submitted, { type: 'cancel' })].map((x) => view(x).phase),
  ['filling', 'active', 'done', 'cancelled'],
)
assert.equal(view(back).headline, '已完成（未維修）')

// 送原廠：客戶看到「原廠檢修中」和改過的預計完成日，看不到後台的「送原廠」
const repairing = s(received, { type: 'submit_inspection', findings: [{ target: '電池', finding: '接點氧化', coverage: 'warranty', resolution: 'repair' }] })
const atMfr = s(repairing, { type: 'send_to_manufacturer', eta: '2027-01-10' })
assert.equal(view(atMfr).headline, '原廠檢修中')
assert.equal(view(atMfr).eta, '2027-01-10')
assert.equal(view(atMfr).etaChanged, true)
assert.ok(!JSON.stringify(view(atMfr)).includes('送原廠'))

// 後台隨時可以改報修資料，狀態不變；沒改東西不記紀錄
assert.equal(s(received, { type: 'edit_info', info: { ...info, description: '改過' } }).status, received.status)
assert.equal(s(received, { type: 'edit_info', info: received.info as RepairInfo }), received)

// 通知：後台改動才寄，客戶自己的操作不寄
assert.equal(notificationFor(created, submitted, now), undefined)
assert.match(notificationFor(repairing, atMfr, now)?.subject ?? '', /需要原廠協助/)

console.log('order checks passed')
