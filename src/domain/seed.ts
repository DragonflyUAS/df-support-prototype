/**
 * 示範資料：幾張停在不同階段的保修單。每張都用真的狀態轉換一步步推出來，跟手動操作的結果一致。
 */
import type { CustomerAction, NewOrderInput, RepairInfo, RepairOrder, StaffAction } from './order.ts'
import { addDays, applyCustomerAction, applyStaffAction, createOrder, DAY, orderNoFor, STANDARD_KIT } from './order.ts'

type Step = [daysAgo: number, by: 'staff', a: StaffAction] | [daysAgo: number, by: 'customer', a: CustomerAction]

const ago = (now: Date, days: number) => new Date(now.getTime() - days * DAY)

const info = (x: Partial<RepairInfo>): RepairInfo => ({
  unit: '',
  name: '陳小明',
  phone: '0912-345-678',
  address: '新北市板橋區示範路 100 號 3 樓',
  holidayReceive: false,
  model: 'Skydio X10',
  kind: 'part',
  serial: '',
  kitItems: [],
  part: '',
  description: '',
  attachment: '異常狀況.mp4',
  inFlight: false,
  flightLog: '',
  accident: false,
  ...x,
})

const ACCIDENT = {
  operator: '黃大偉',
  licenseNo: 'UAV-B-12345',
  registrationNo: 'R0012345',
  aircraftSerial: 'SkydioX10-1288',
  controllerSerial: 'X10CTRL-1288',
  batterySerial: 'C2010202D3DF0203, C2010202D3DF0204',
  cameraSerial: '3Z-4521',
  payloadSerial: '無',
  firmware: '40.249',
  takeoffAt: '2026-11-10T09:30',
  takeoffPlace: '25.06534, 121.45627',
  destination: '25.07012, 121.46001',
  occurredAt: '2026-11-10T09:42',
  occurredPlace: '25.06891, 121.45833',
  altitude: '60',
  weather: '陰',
  wind: '4 級（5.5–7.9）',
  mission: '執行山區搜索訓練考核',
  mode: '自動',
  phase: '航行',
  phenomenon: '航行約 10 分鐘後畫面出現 GPS 訊號弱警示，機體開始偏移，接著失去影像。',
  response: '切換手動模式嘗試拉高，30 秒後觸發自動返航。',
  outcome: '返航途中墜地，機體回收，右前機臂斷裂。',
}

function play(seq: number, input: NewOrderInput, createdDaysAgo: number, steps: Step[], now: Date): RepairOrder {
  const created = ago(now, createdDaysAgo)
  let o = createOrder(input, orderNoFor(created, seq), created)
  for (const [d, by, a] of steps) {
    o = by === 'staff' ? applyStaffAction(o, a, ago(now, d)) : applyCustomerAction(o, a, ago(now, d))
  }
  return o
}

export function seedOrders(now: Date): RepairOrder[] {
  const fire = { org: '示範市政府消防局', email: 'ops@example.com' }
  const kitX10 = STANDARD_KIT['Skydio X10']
  const ship = { sendMethod: 'customer_ship', returnMethod: 'ship_back' } as const
  const pickup = { sendMethod: 'pickup', returnMethod: 'deliver' } as const
  return [
    // 已完成：飛航事故、自費換新
    play(
      1,
      { ...fire, ...pickup },
      40,
      [
        [39, 'customer', { type: 'submit_info', ...pickup, info: info({ unit: '第一大隊', name: '黃大偉', kind: 'kit', serial: 'SkydioX10-1288', kitItems: kitX10, description: '搜索訓練時失去 GPS 訊號後墜地，右前機臂斷裂。', inFlight: true, flightLog: 'flightlog-完成畫面.jpg', accident: true }) }],
        [38, 'customer', { type: 'submit_accident', report: ACCIDENT }],
        [36, 'staff', { type: 'receive', eta: addDays(ago(now, 36), 10) }],
        [33, 'staff', { type: 'submit_inspection', findings: [{ target: '飛行器', finding: '右前機臂斷裂、機身有撞擊痕跡，屬事故損壞，不在保固範圍', coverage: 'paid', resolution: 'replace' }] }],
        [31, 'staff', { type: 'record_quote_reply', reply: 'accepted' }],
        [28, 'staff', { type: 'complete_repair', newSerial: 'SkydioX10-8899' }],
        [27, 'staff', { type: 'dispatch' }],
        [26, 'staff', { type: 'mark_delivered' }],
      ],
      now,
    ),
    // 交還中：寄回，等客戶確認收到
    play(
      2,
      { org: '示範農業科技股份有限公司', email: 'huang@example.com' },
      25,
      [
        [24, 'customer', { type: 'submit_info', ...ship, info: info({ name: '黃美玲', part: '遙控器', serial: 'X10CTRL-2002', description: '遙控器開機後螢幕閃爍，無法連線飛行器。' }) }],
        [23, 'customer', { type: 'submit_tracking', carrier: '黑貓宅急便', trackingNo: '9012-3456-7890' }],
        [21, 'staff', { type: 'receive', eta: addDays(ago(now, 21), 7) }],
        [18, 'staff', { type: 'submit_inspection', findings: [{ target: '遙控器', finding: '螢幕排線鬆脫', coverage: 'warranty', resolution: 'repair' }] }],
        [15, 'staff', { type: 'complete_repair' }],
        [2, 'staff', { type: 'dispatch', trackingNo: '9012-3456-1234' }],
      ],
      now,
    ),
    // 送原廠：飛航事故報告和 Flight Log 都還沒交
    play(
      3,
      { org: '內政部空勤示範大隊', email: 'wang@example.com', ...pickup },
      20,
      [
        [19, 'customer', { type: 'submit_info', ...pickup, info: info({ unit: '北部勤務隊', name: '王志強', model: 'Skydio X2E', kind: 'kit', serial: 'X2E-55102', kitItems: STANDARD_KIT['Skydio X2E'], description: '降落時機體翻覆，之後無法開機。', inFlight: true, accident: true }) }],
        [17, 'staff', { type: 'receive', eta: addDays(ago(now, 17), 7) }],
        [14, 'staff', { type: 'submit_inspection', findings: [{ target: '飛行器', finding: '主板無法開機，需要原廠檢修', coverage: 'warranty', resolution: 'repair' }] }],
        [10, 'staff', { type: 'send_to_manufacturer', eta: addDays(now, 10) }],
      ],
      now,
    ),
    // 處理中：有自費項目，等客戶回覆報價，已經超過預計完成日
    play(
      4,
      { org: '台灣示範電力股份有限公司', email: 'lin@example.com' },
      12,
      [
        [11, 'customer', { type: 'submit_info', ...ship, info: info({ name: '林建宏', part: '電池', serial: 'C2010202D3DF0203', description: '電池充飽後飛行 5 分鐘就低電量警示。' }) }],
        [10, 'customer', { type: 'submit_tracking', carrier: '新竹物流', trackingNo: '6612-0034-5566' }],
        [8, 'staff', { type: 'receive', eta: addDays(ago(now, 8), 7) }],
        [6, 'staff', { type: 'submit_inspection', findings: [{ target: '電池', finding: '電池芯老化，保固已到期', coverage: 'paid', resolution: 'replace' }] }],
      ],
      now,
    ),
    // 已受理：報修資料送出，等客戶寄件
    play(5, { org: '示範測繪股份有限公司', email: 'chen@example.com' }, 2, [[1, 'customer', { type: 'submit_info', ...ship, info: info({ kind: 'kit', serial: 'SkydioX10-1001', kitItems: kitX10.slice(0, 7), description: '起飛後鏡頭畫面不時凍結，重開機後一樣。' }) }]], now),
    // 剛建單：客服指定派人取件，等客戶填報修資料
    play(6, { ...fire, sendMethod: 'pickup' }, 0, [], now),
  ]
}
