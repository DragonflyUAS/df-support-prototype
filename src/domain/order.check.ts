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
const view = (o: RepairOrder) => toCustomerView(o, '測試單位')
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
const created = createOrder({ orgId: 'org-1', email: 'abc@example.com' }, 'DFS2612001', now)
assert.equal(view(created).headline, '待填報修資料')
// 建單只有後台看得到，客戶的進度從送出報修資料起算；建單通知信要寫明送出後才算正式報修
assert.ok(view(created).progress.every((n) => !n.at))
assert.equal(view(created).submittedAt, undefined)
assert.match(notificationFor(undefined, created)?.lines.join('') ?? '', /送出後，才算正式收到報修通報/)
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
assert.equal(view(submitted).submittedAt, now.toISOString())
assert.deepEqual(
  view(submitted).progress.map((n) => [n.key, !!n.at]),
  [['submitted', true], ['received', false], ['inspected', false], ['repaired', false], ['shipped', false], ['signed', false], ['closed', false]],
)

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
const received = s(submitted, { type: 'receive' })
assert.throws(() => s(received, { type: 'cancel' }))
assert.equal(s(submitted, { type: 'cancel' }).status, 'cancelled')
assert.equal(view(received).headline, '檢測中')
assert.equal(view(received).findings, undefined)

// 有自費項目：大標題「等你回覆報價」，提示報價另外提供
const quoted = s(received, { type: 'submit_inspection', findings: [{ target: '電池', finding: '老化', coverage: 'paid', resolution: 'replace' }] })
assert.equal(view(quoted).headline, '等你回覆報價')
assert.equal(view(quoted).quotePending, true)

// 換新項目客戶同意：維修完成要填新機序號
const accepted = s(quoted, { type: 'record_quote_reply', reply: 'accepted' })
// 後台流程清單靠這個標記判斷報價回覆做完了
assert.equal(accepted.events.at(-1)?.step, 'quoted')
// 報價回覆在客戶端是檢測節點底下的小字
assert.deepEqual(view(accepted).progress.find((n) => n.key === 'inspected')?.notes.map((x) => x.text), ['已收到你的報價回覆，開始維修'])
assert.throws(() => s(accepted, { type: 'complete_repair' }))
assert.equal(s(accepted, { type: 'complete_repair', newSerial: 'X-1' }).newSerial, 'X-1')

// 全部自費又不修：原機退回，結案時算「已結案（未維修）」，不算取消
const declined = s(quoted, { type: 'record_quote_reply', reply: 'declined' })
assert.equal(declined.status, 'ready_to_return')
assert.equal(view(declined).headline, '準備出貨')
// 全部不修沒有維修這一步，「已維修完成」節點寫成未維修
assert.equal(view(declined).progress.find((n) => n.key === 'repaired')?.text, '未維修，原機退回')
// 寄回要同時有物流商和物流單號，節點帶出這兩項；專人送回都不填
assert.throws(() => s(declined, { type: 'dispatch', trackingNo: '999' }))
const dispatched = s(declined, { type: 'dispatch', carrier: '黑貓宅急便', trackingNo: '999' })
assert.equal(view(dispatched).headline, '已出貨')
assert.equal(view(dispatched).progress.find((n) => n.key === 'shipped')?.text, '設備已出貨，物流商 黑貓宅急便，物流單號 999')
assert.equal(s(declined, { type: 'dispatch' }).returnTrackingNo, undefined)
// 出貨後客戶不用做任何事，由客服登記簽收、再結案
assert.deepEqual(view(dispatched).todos, [])
assert.deepEqual(view(dispatched).allowed, [])
const signed = s(dispatched, { type: 'mark_delivered' })
assert.equal(view(signed).headline, '已簽收')
assert.throws(() => s(dispatched, { type: 'close' }))
// 結案才有維修報告
assert.ok(!signed.docs.some((d) => d.name === '維修報告'))
const back = s(signed, { type: 'close' })
assert.ok(back.docs.some((d) => d.name === '維修報告'))
// 申請歷史的分組：填寫中、處理中（簽收了還沒結案也算）、已結束（結案、取消）
assert.deepEqual(
  [created, submitted, signed, back, s(submitted, { type: 'cancel' })].map((x) => view(x).phase),
  ['filling', 'active', 'active', 'done', 'cancelled'],
)
assert.equal(view(back).headline, '已結案（未維修）')
// 取消的單只留走過的節點，最後接已取消
assert.deepEqual(
  view(s(submitted, { type: 'cancel' })).progress.map((n) => n.key),
  ['submitted', 'cancelled'],
)

// 送原廠：客戶看到「原廠檢修中」，看不到後台的「送原廠」
const repairing = s(received, { type: 'submit_inspection', findings: [{ target: '電池', finding: '接點氧化', coverage: 'warranty', resolution: 'repair' }] })
const atMfr = s(repairing, { type: 'send_to_manufacturer' })
assert.equal(view(atMfr).headline, '原廠檢修中')
// 節點之間的狀況掛在前一個節點底下
assert.deepEqual(view(atMfr).progress.find((n) => n.key === 'inspected')?.notes.map((x) => x.text), ['需要原廠協助'])
assert.ok(!JSON.stringify(view(atMfr)).includes('送原廠'))

// 後台隨時可以改報修資料，狀態不變；沒改東西不記紀錄
assert.equal(s(received, { type: 'edit_info', info: { ...info, description: '改過' } }).status, received.status)
assert.equal(s(received, { type: 'edit_info', info: received.info as RepairInfo }), received)

// 通知：後台改動才寄，客戶自己的操作不寄
assert.equal(notificationFor(created, submitted), undefined)
assert.match(notificationFor(repairing, atMfr)?.subject ?? '', /需要原廠協助/)

console.log('order checks passed')
