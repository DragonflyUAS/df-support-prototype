/**
 * 示範資料：幾張停在不同階段的保修單。每張都用真的狀態轉換一步步推出來，跟手動操作的結果一致。
 */
import type { CustomerAction, NewOrderInput, RepairInfo, RepairOrder, StaffAction } from './order.ts'
import { applyCustomerAction, applyStaffAction, createOrder, DAY, orderNoFor, STANDARD_KIT } from './order.ts'

type Step = [daysAgo: number, by: 'staff', a: StaffAction] | [daysAgo: number, by: 'customer', a: CustomerAction]

const ago = (now: Date, days: number) => new Date(now.getTime() - days * DAY)

const info = (x: Partial<RepairInfo>): RepairInfo => ({
  unit: '',
  name: '陳冠廷',
  phone: '0912-345-678',
  address: '臺南市東區崇學路 165 號 3 樓',
  holidayReceive: false,
  model: 'Skydio X10',
  kind: 'part',
  serial: '',
  kitItems: [],
  part: '',
  description: '',
  attachment: 'IMG_2475.MOV',
  inFlight: false,
  flightLog: '',
  accident: false,
  ...x,
})

/** 一份照真實寫法填的事故報告：種子資料用，表單的「一鍵填表」也拿它來填 */
export const SAMPLE_ACCIDENT = {
  operator: '黃柏翰',
  licenseNo: 'UAV-B-12345',
  registrationNo: 'R0012345',
  aircraftSerial: 'SkydioX10-1288',
  controllerSerial: 'X10CTRL-1288',
  batterySerial: 'C2010202D3DF0203, C2010202D3DF0204',
  cameraSerial: '3Z-4521',
  payloadSerial: '無',
  firmware: '40.249',
  controllerFirmware: '40.328.1',
  takeoffAt: '2026-11-10T09:30',
  takeoffPlace: '24.86412, 121.55127',
  destination: '24.87103, 121.55786',
  occurredAt: '2026-11-10T09:42',
  occurredPlace: '24.86955, 121.55531',
  altitude: '60',
  weather: '陰',
  wind: '4 級（5.5–7.9）',
  casualties: '無',
  thirdPartyDamage: '無',
  sceneImages: 'IMG_0935.jpg',
  damageImages: 'IMG_0936.jpg',
  mission: '在新北市烏來區執行山區搜索訓練考核',
  mode: '自動',
  phase: '航行',
  phenomenon: '航行約 10 分鐘後畫面出現 GPS 訊號弱警示，機體開始偏移，接著失去影像。',
  response: '切換手動模式嘗試拉高，30 秒後觸發自動返航。',
  outcome: '返航途中墜地，機體回收，右前機臂斷裂。',
}

/** 示範組織；id 照順序編，新增的組織接著編下去（見 store.ts addOrg） */
export const SEED_ORGS = ['新北市政府消防局', '臺中市政府警察局', '嘉禾農業科技股份有限公司', '昱晟電力工程股份有限公司', '詠豐測量工程有限公司'].map((name, i) => ({ id: `org-${i + 1}`, name }))
const orgId = (name: string) => SEED_ORGS.find((o) => o.name === name)!.id

/** 示範的組織帳戶：每個組織一定有一個 */
export const SEED_ACCOUNTS = [
  { email: 'shuhui.lin@example.com', orgId: orgId('新北市政府消防局'), name: '林淑惠', phone: '0912-345-678' },
  { email: 'chunchieh.wang@example.com', orgId: orgId('臺中市政府警察局'), name: '王俊傑', phone: '0912-345-678' },
  { email: 'yihsuan.tsai@example.com', orgId: orgId('嘉禾農業科技股份有限公司'), name: '蔡宜萱', phone: '0912-345-678' },
  { email: 'chihwei.chang@example.com', orgId: orgId('昱晟電力工程股份有限公司'), name: '張志偉', phone: '0912-345-678' },
  { email: 'meiling.wu@example.com', orgId: orgId('詠豐測量工程有限公司'), name: '吳美玲', phone: '0912-345-678' },
]

function play(seq: number, input: NewOrderInput, createdDaysAgo: number, steps: Step[], now: Date): RepairOrder {
  const created = ago(now, createdDaysAgo)
  let o = createOrder(input, orderNoFor(created, seq), created)
  for (const [d, by, a] of steps) {
    o = by === 'staff' ? applyStaffAction(o, a, ago(now, d)) : applyCustomerAction(o, a, ago(now, d))
  }
  return o
}

export function seedOrders(now: Date): RepairOrder[] {
  const fire = { orgId: orgId('新北市政府消防局'), email: 'pohan.huang@example.com' }
  const fireAddress = '新北市板橋區南雅南路二段 15 號'
  const kitX10 = STANDARD_KIT['Skydio X10']
  return [
    // 已結案：飛航事故、自費換新、專人送回
    play(
      1,
      fire,
      40,
      [
        [39, 'customer', { type: 'submit_info', accident: SAMPLE_ACCIDENT, info: info({ unit: '特種搜救大隊', name: '黃柏翰', address: fireAddress, kind: 'kit', serial: 'SkydioX10-1288', kitItems: kitX10, description: '搜索訓練時失去 GPS 訊號後墜地，右前機臂斷裂。', inFlight: true, flightLog: 'IMG_0932.jpg', accident: true }) }],
        [36, 'staff', { type: 'receive' }],
        [33, 'staff', { type: 'submit_inspection', findings: [{ target: '飛行器', finding: '右前機臂斷裂、機身有撞擊痕跡，屬事故損壞，不在保固範圍', coverage: 'paid', resolution: 'replace' }] }],
        [31, 'staff', { type: 'record_quote_reply', reply: 'accepted' }],
        [28, 'staff', { type: 'complete_repair', newSerial: 'SkydioX10-8899' }],
        [27, 'staff', { type: 'dispatch' }],
        [26, 'staff', { type: 'mark_delivered' }],
        [25, 'staff', { type: 'close' }],
      ],
      now,
    ),
    // 已出貨：寄回，等客服登記簽收
    play(
      2,
      { orgId: orgId('嘉禾農業科技股份有限公司'), email: 'yuting.huang@example.com' },
      25,
      [
        [24, 'customer', { type: 'submit_info', info: info({ name: '黃郁婷', address: '嘉義縣民雄鄉建國路二段 120 號', part: '遙控器', serial: 'X10CTRL-2002', description: '遙控器開機後螢幕閃爍，無法連線飛行器。' }) }],
        [21, 'staff', { type: 'receive' }],
        [18, 'staff', { type: 'submit_inspection', findings: [{ target: '遙控器', finding: '螢幕排線鬆脫', coverage: 'warranty', resolution: 'repair' }] }],
        [15, 'staff', { type: 'complete_repair' }],
        [2, 'staff', { type: 'dispatch', carrier: '黑貓宅急便', trackingNo: '9012-3456-1234' }],
      ],
      now,
    ),
    // 送原廠：異常發生在飛行中，沒附 Flight Log
    play(
      3,
      { orgId: orgId('臺中市政府警察局'), email: 'chunchieh.wang@example.com' },
      20,
      [
        [19, 'customer', { type: 'submit_info', info: info({ unit: '保安警察大隊', name: '王俊傑', address: '臺中市西屯區文心路二段 588 號', model: 'Skydio X2E', kind: 'kit', serial: 'X2E-55102', kitItems: STANDARD_KIT['Skydio X2E'], description: '懸停時馬達出現異音，降落後無法開機。', inFlight: true, accident: false }) }],
        [17, 'staff', { type: 'receive' }],
        [14, 'staff', { type: 'submit_inspection', findings: [{ target: '飛行器', finding: '主板無法開機，需要原廠檢修', coverage: 'warranty', resolution: 'repair' }] }],
        [10, 'staff', { type: 'send_to_manufacturer' }],
      ],
      now,
    ),
    // 處理中：有自費項目，等客戶回覆報價
    play(
      4,
      { orgId: orgId('昱晟電力工程股份有限公司'), email: 'chienhung.lin@example.com' },
      12,
      [
        [11, 'customer', { type: 'submit_info', info: info({ name: '林建宏', address: '桃園市中壢區中華路二段 386 號', part: '電池', serial: 'C2010202D3DF0203', description: '電池充飽後飛行 5 分鐘就低電量警示。' }) }],
        [8, 'staff', { type: 'receive' }],
        [6, 'staff', { type: 'submit_inspection', findings: [{ target: '電池', finding: '電池芯老化，保固已到期', coverage: 'paid', resolution: 'replace' }] }],
      ],
      now,
    ),
    // 已受理：報修資料送出，等待收件
    play(5, { orgId: orgId('詠豐測量工程有限公司'), email: 'kuanting.chen@example.com' }, 2, [[1, 'customer', { type: 'submit_info', info: info({ kind: 'kit', serial: 'SkydioX10-1001', kitItems: kitX10.slice(0, 7), description: '起飛後鏡頭畫面不時凍結，重開機後一樣。' }) }]], now),
    // 剛建單：等客戶填報修資料。分散在不同組織和聯絡人，組織帳戶登入和單號登入都有待填的單可以試
    play(6, fire, 0, [], now),
    play(15, { orgId: orgId('臺中市政府警察局'), email: 'chunchieh.wang@example.com' }, 1, [], now),
    play(16, { orgId: fire.orgId, email: 'yating.chen@example.com' }, 2, [], now),
    play(17, { orgId: orgId('嘉禾農業科技股份有限公司'), email: 'yuting.huang@example.com' }, 0, [], now),
    // 申請歷史用：同組織、不同聯絡人的檢測中，和收件前取消的單（客戶在 LINE 說不修了）
    play(
      7,
      { orgId: fire.orgId, email: 'yating.chen@example.com' },
      6,
      [
        [5, 'customer', { type: 'submit_info', info: info({ unit: '第三救災救護大隊', name: '陳雅婷', address: '新北市三重區重新路四段 97 號', part: '電池', serial: 'C2010202D3DF0417', description: '電池無法充電，充電器燈號不亮。' }) }],
        [3, 'staff', { type: 'receive' }],
      ],
      now,
    ),
    play(
      8,
      fire,
      15,
      [
        [14, 'customer', { type: 'submit_info', info: info({ unit: '特種搜救大隊', name: '黃柏翰', address: fireAddress, part: '相機模組', serial: 'X10CAM-0381', description: '熱像畫面出現橫紋。' }) }],
        [12, 'staff', { type: 'cancel' }],
      ],
      now,
    ),
    // 申請歷史「已結束」用：消防局過去幾個月的單，各種結束方式
    play(
      9,
      { orgId: fire.orgId, email: 'yating.chen@example.com' },
      48,
      [
        [47, 'customer', { type: 'submit_info', info: info({ unit: '第三救災救護大隊', name: '陳雅婷', address: '新北市三重區重新路四段 97 號', part: '遙控器', serial: 'X10CTRL-0712', description: '搖桿回中不準，飛行器會自己往左飄。' }) }],
        [44, 'staff', { type: 'receive' }],
        [42, 'staff', { type: 'submit_inspection', findings: [{ target: '遙控器', finding: '左搖桿模組磨損', coverage: 'warranty', resolution: 'repair' }] }],
        [39, 'staff', { type: 'complete_repair' }],
        [38, 'staff', { type: 'dispatch', carrier: '新竹物流', trackingNo: '8123-4567-0091' }],
        [36, 'staff', { type: 'mark_delivered' }],
        [35, 'staff', { type: 'close' }],
      ],
      now,
    ),
    play(
      10,
      fire,
      62,
      [
        [61, 'customer', { type: 'submit_info', info: info({ unit: '特種搜救大隊', name: '黃柏翰', address: fireAddress, part: '電池', serial: 'C2010202D3DF0155', description: '電池鼓起。' }) }],
        [60, 'staff', { type: 'cancel' }],
      ],
      now,
    ),
    // 自費項目不修，原機退回
    play(
      11,
      { orgId: fire.orgId, email: 'yating.chen@example.com' },
      85,
      [
        [84, 'customer', { type: 'submit_info', info: info({ unit: '第三救災救護大隊', name: '陳雅婷', address: '新北市三重區重新路四段 97 號', part: '電池', serial: 'C2010202D3DF0388', description: '續航只剩一半。' }) }],
        [81, 'staff', { type: 'receive' }],
        [79, 'staff', { type: 'submit_inspection', findings: [{ target: '電池', finding: '電池芯老化，保固已到期', coverage: 'paid', resolution: 'replace' }] }],
        [76, 'staff', { type: 'record_quote_reply', reply: 'declined' }],
        [75, 'staff', { type: 'dispatch' }],
        [74, 'staff', { type: 'mark_delivered' }],
        [73, 'staff', { type: 'close' }],
      ],
      now,
    ),
    // 送原廠後修好
    play(
      12,
      fire,
      118,
      [
        [117, 'customer', { type: 'submit_info', info: info({ unit: '特種搜救大隊', name: '黃柏翰', address: fireAddress, kind: 'kit', serial: 'SkydioX10-0964', kitItems: kitX10, description: '熱像鏡頭無畫面。' }) }],
        [114, 'staff', { type: 'receive' }],
        [112, 'staff', { type: 'submit_inspection', findings: [{ target: '酬載鏡頭 VT-300Z', finding: '熱像模組故障，需原廠更換', coverage: 'warranty', resolution: 'repair' }] }],
        [110, 'staff', { type: 'send_to_manufacturer' }],
        [92, 'staff', { type: 'manufacturer_returned' }],
        [91, 'staff', { type: 'complete_repair' }],
        [90, 'staff', { type: 'dispatch', carrier: '黑貓宅急便', trackingNo: '7345-1288-6620' }],
        [88, 'staff', { type: 'mark_delivered' }],
        [87, 'staff', { type: 'close' }],
      ],
      now,
    ),
    // 等料後換新
    play(
      13,
      { orgId: fire.orgId, email: 'yating.chen@example.com' },
      150,
      [
        [149, 'customer', { type: 'submit_info', info: info({ unit: '第三救災救護大隊', name: '陳雅婷', address: '新北市三重區重新路四段 97 號', part: '飛行器', serial: 'SkydioX10-0521', description: '螺旋槳馬達異音。' }) }],
        [146, 'staff', { type: 'receive' }],
        [144, 'staff', { type: 'submit_inspection', findings: [{ target: '飛行器', finding: '馬達軸承損壞，撞擊造成，不在保固範圍', coverage: 'paid', resolution: 'replace' }] }],
        [141, 'staff', { type: 'record_quote_reply', reply: 'accepted' }],
        [140, 'staff', { type: 'wait_parts' }],
        [128, 'staff', { type: 'parts_arrived' }],
        [127, 'staff', { type: 'complete_repair', newSerial: 'SkydioX10-7710' }],
        [126, 'staff', { type: 'dispatch' }],
        [125, 'staff', { type: 'mark_delivered' }],
        [124, 'staff', { type: 'close' }],
      ],
      now,
    ),
    // 沒填報修資料就取消：申請歷史的送修項目寫「—」
    play(14, fire, 100, [[98, 'staff', { type: 'cancel' }]], now),
  ]
}
