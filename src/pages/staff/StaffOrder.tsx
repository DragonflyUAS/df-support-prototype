/**
 * 後台保修單頁：左邊是後台看到的完整資料和操作，右邊是換算後客戶看到的樣子，用來檢查狀態換算。
 */
import { Link, useParams } from '@tanstack/react-router'
import { type ReactNode, useState } from 'react'
import { staffAct, useStaffOrder } from '../../data/staff-api.ts'
import type { Finding, OrderEvent, RepairOrder, StaffAction } from '../../domain/order.ts'
import { accidentPrefill, allowedStaffActions, INTERNAL_STATUS_LABEL, needsNewSerial, repairedNothing } from '../../domain/order.ts'
import type { CustomerOrderView } from '../../domain/order-view.ts'
import { CopyButton, dateTime, Field, Row } from '../../ui.tsx'
import { AccidentForm, AccidentView } from '../support/AccidentForm.tsx'
import { StepMarker } from '../support/Order.tsx'
import { RepairInfoForm, RepairInfoView } from '../support/RepairInfoForm.tsx'

export function StaffOrder() {
  const { orderNo = '' } = useParams({ strict: false })
  const x = useStaffOrder(orderNo)
  if (!x) return <p className="card">查不到保修單 {orderNo}</p>
  return <StaffOrderPage order={x.order} view={x.view} />
}

function Panel({ title, action, children }: { title: ReactNode; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="card">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-1 font-semibold text-slate-900">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

function StaffOrderPage({ order: o, view }: { order: RepairOrder; view: CustomerOrderView }) {
  const [editing, setEditing] = useState<'info' | 'accident'>()
  const act = (a: StaffAction) => {
    staffAct(o.orderNo, a)
    setEditing(undefined)
  }
  const allowed = allowedStaffActions(o)

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="grid content-start gap-4">
        <Panel
          title={
            <>
              保修單 {o.orderNo}
              <CopyButton text={o.orderNo} label="保修單號" />
            </>
          }
          action={<span className="rounded-md bg-slate-900 px-2 py-0.5 text-xs font-medium text-white">{INTERNAL_STATUS_LABEL[o.status]}</span>}>
          <dl className="divide-y divide-slate-100">
            <Row label="組織">
              <Link to="/staff/orgs/$orgId" params={{ orgId: o.orgId }} className="text-brand hover:underline">
                {view.org}
              </Link>
            </Row>
            <Row label="客戶 email">
              {o.email}
              <CopyButton text={o.email} label="email" />
            </Row>
            <Row label="建單">{dateTime(o.createdAt)}</Row>
          </dl>
        </Panel>

        <Panel title="流程">
          <Checklist order={o} act={act} />
        </Panel>

        <Panel
          title="報修資料"
          action={
            allowed.includes('edit_info') && (
              <button type="button" className="btn" onClick={() => setEditing(editing === 'info' ? undefined : 'info')}>
                {editing === 'info' ? '取消修改' : '修改'}
              </button>
            )
          }
        >
          {!o.info ? (
            <p className="muted">客戶還沒填。</p>
          ) : editing === 'info' ? (
            <RepairInfoForm
              staff
              org={view.org}
              email={o.email}
              initial={o.info}
              onSubmit={(info) => act({ type: 'edit_info', info })}
            />
          ) : (
            <RepairInfoView org={view.org} email={o.email} info={o.info} />
          )}
        </Panel>

        {o.info?.accident && (
          <Panel
            title="飛航事故報告"
            action={
              allowed.includes('edit_accident') && (
                <button type="button" className="btn" onClick={() => setEditing(editing === 'accident' ? undefined : 'accident')}>
                  {editing === 'accident' ? '取消修改' : '修改'}
                </button>
              )
            }
          >
            {editing === 'accident' ? (
              <AccidentForm initial={o.accident ?? accidentPrefill(o.info)} onSubmit={(report) => act({ type: 'edit_accident', report })} />
            ) : o.accident ? (
              <AccidentView report={o.accident} />
            ) : (
              // 客戶送出時沒有事故、後來在後台改成有事故，才會沒有報告
              <p className="muted">還沒有事故報告。</p>
            )}
          </Panel>
        )}

        <Panel title="紀錄">
          <ol className="grid gap-2">
            {[...o.events].reverse().map((e) => (
              <li key={e.at + e.staffText} className="grid grid-cols-[8.5rem_1fr] gap-2 text-sm">
                <span className="text-slate-400">{dateTime(e.at)}</span>
                <span className="text-slate-700">
                  {e.staffText}
                  {!e.customerText && <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-500">客戶看不到</span>}
                </span>
              </li>
            ))}
          </ol>
        </Panel>
      </div>

      <aside className="grid content-start gap-4 lg:sticky lg:top-4">
        <Panel
          title="客戶看到的"
          action={
            <Link to="/support/orders/$orderNo" params={{ orderNo: o.orderNo }} search={{ demo: true }} target="_blank" className="text-sm font-medium text-brand hover:underline">
              用客戶身分打開
            </Link>
          }
        >
          <p className="text-xs text-slate-500">報修進度</p>
          <p className="text-2xl font-bold text-slate-900">{view.headline}</p>
          {view.todos.length > 0 && <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">需要客戶處理：{view.todos.join('、')}</p>}
          <p className="mt-4 text-xs text-slate-500">報修申請</p>
          <ul className="mt-1 grid gap-2">
            {view.blocks.map((b) => (
              <li key={b.key} className="rounded-lg border border-slate-200 px-3 py-2 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-slate-900">{b.title}</span>
                  <span className="text-xs text-slate-500">{{ done: '已完成', todo: '可以填', locked: '打不開', skipped: '用不到' }[b.state]}</span>
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      </aside>
    </div>
  )
}

/**
 * 後台流程清單：整條流程一項一項列出來，做完打勾、附時間，一次只有目前這一項能操作。
 * 每完成一項就寄信給客戶，所以不能取消打勾；不用填東西的項目也用「完成」按鈕，不用勾選框，避免誤按。
 */
function Checklist({ order: o, act }: { order: RepairOrder; act: (a: StaffAction) => void }) {
  const ev = (step: OrderEvent['step']) => o.events.find((e) => e.step === step)
  const paid = o.findings?.some((f) => f.coverage === 'paid')
  const steps: { key: Step; label: string; done?: OrderEvent; skipped?: string; text?: string }[] = [
    { key: 'submitted', label: '客戶送出報修資料', done: ev('submitted') },
    { key: 'received', label: '收件', done: ev('received') },
    { key: 'inspected', label: '登記檢測結果', done: ev('inspected') },
    // 全部不修時，報價回覆那筆同時算維修這一步（見 order.ts），兩項都打勾
    { key: 'quoted', label: '客戶回覆報價', done: ev('quoted') ?? (repairedNothing(o) ? ev('repaired') : undefined), skipped: o.findings && !paid ? '全部保固內，不用報價' : undefined },
    { key: 'repaired', label: '維修完成', done: ev('repaired'), text: repairedNothing(o) ? '未維修，原機退回' : undefined },
    { key: 'shipped', label: '出貨', done: ev('shipped') },
    { key: 'signed', label: '客戶已簽收', done: ev('signed') },
    { key: 'closed', label: '結案', done: ev('closed') },
  ]
  const cancelled = ev('cancelled')
  // 取消的單只留做過的步驟，最後接取消
  const shown = cancelled ? steps.filter((x) => x.done) : steps
  const current = cancelled ? undefined : steps.find((x) => !x.done && !x.skipped)

  return (
    <div className="grid gap-4">
      <ol>
        {shown.map((x, i) => {
          const next = shown[i + 1]
          return (
            <li key={x.key} className="relative flex gap-3 pb-5 last:pb-0">
              {/* 下一項做完、跳過，或接到取消，這段線就是品牌色，跟客戶端一樣 */}
              {(next || cancelled) && (
                <span aria-hidden="true" className={`absolute top-7 bottom-1 left-[11px] w-0.5 rounded-full ${(next ? next.done || next.skipped : cancelled) ? 'bg-brand' : 'bg-slate-200'}`} />
              )}
              <StepMarker state={x.done ? 'done' : 'todo'} current={x === current} />
              <div className="min-w-0 flex-1 pt-0.5">
                <p className={`text-sm ${x === current ? 'font-semibold text-slate-900' : x.done ? 'text-slate-700' : 'text-slate-400'}`}>
                  {x.done ? (x.text ?? x.done.staffText) : x.label}
                  {x.skipped && <span className="ml-2 text-xs">（{x.skipped}）</span>}
                </p>
                {x.done && <p className="text-xs text-slate-400">{dateTime(x.done.at)}</p>}
                {x === current && (
                  <div className="mt-3">
                    <CurrentStep order={o} step={x.key} act={act} />
                  </div>
                )}
              </div>
            </li>
          )
        })}
        {cancelled && (
          <li className="flex gap-3">
            <StepMarker state="cancelled" current />
            <div className="pt-0.5">
              <p className="text-sm font-semibold text-slate-900">{cancelled.staffText}</p>
              <p className="text-xs text-slate-400">{dateTime(cancelled.at)}</p>
            </div>
          </li>
        )}
      </ol>
      {allowedStaffActions(o).includes('cancel') && (
        <div className="border-t border-slate-100 pt-4">
          <button type="button" className="btn btn-danger" onClick={() => confirm('取消後客戶就不能再操作這張保修單，確定？') && act({ type: 'cancel' })}>
            取消保修單
          </button>
        </div>
      )}
    </div>
  )
}

/** 目前這一項的操作：要填資料的展開表單，其他按「完成」 */
type Step = 'submitted' | 'received' | 'inspected' | 'quoted' | 'repaired' | 'shipped' | 'signed' | 'closed'

function CurrentStep({ order: o, step, act }: { order: RepairOrder; step: Step; act: (a: StaffAction) => void }) {
  const [newSerial, setNewSerial] = useState('')
  const [carrier, setCarrier] = useState('')
  const [trackingNo, setTrackingNo] = useState('')
  const button = (label: string, a: StaffAction, extra = 'btn-primary', disabled = false) => (
    <button type="button" className={`btn ${extra}`} disabled={disabled} onClick={() => act(a)}>
      {label}
    </button>
  )

  switch (step) {
    case 'submitted':
      return <p className="text-sm text-slate-500">等客戶用保修單號登入填寫，後台不能代填。</p>
    case 'received':
      return button('完成', { type: 'receive' })
    case 'inspected':
      return <InspectionForm order={o} onSubmit={(findings) => act({ type: 'submit_inspection', findings })} />
    case 'quoted':
      return (
        <div className="grid gap-2">
          <p className="text-sm text-slate-600">報價走線下，客戶回覆後在這裡登記。</p>
          <div className="flex flex-wrap gap-2">
            {button('客戶同意報價', { type: 'record_quote_reply', reply: 'accepted' })}
            {button('客戶不修自費項目', { type: 'record_quote_reply', reply: 'declined' }, '')}
          </div>
        </div>
      )
    case 'repaired': {
      if (o.status === 'waiting_parts') {
        return (
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm text-slate-600">等待零件中</span>
            {button('零件到貨', { type: 'parts_arrived' })}
          </div>
        )
      }
      if (o.status === 'at_manufacturer') {
        return (
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm text-slate-600">原廠處理中</span>
            {button('原廠退回', { type: 'manufacturer_returned' })}
          </div>
        )
      }
      const replace = needsNewSerial(o)
      return (
        <div className="flex flex-wrap items-end gap-3">
          {replace && (
            <Field label="新機序號" required>
              <input className="input" value={newSerial} onChange={(e) => setNewSerial(e.target.value)} />
            </Field>
          )}
          {button('完成', { type: 'complete_repair', newSerial: newSerial.trim() || undefined }, 'btn-primary', replace && !newSerial.trim())}
          {button('等料', { type: 'wait_parts' }, '')}
          {button('送原廠', { type: 'send_to_manufacturer' }, '')}
        </div>
      )
    }
    case 'shipped': {
      // 寄回的兩欄都要填，專人送回的都不填
      const half = !carrier.trim() !== !trackingNo.trim()
      return (
        <div className="flex flex-wrap items-end gap-3">
          <Field label="物流商" hint="寄回的才填">
            <input className="input" value={carrier} onChange={(e) => setCarrier(e.target.value)} />
          </Field>
          <Field label="物流單號" hint="寄回的才填">
            <input className="input" value={trackingNo} onChange={(e) => setTrackingNo(e.target.value)} />
          </Field>
          {button('完成', { type: 'dispatch', carrier: carrier.trim() || undefined, trackingNo: trackingNo.trim() || undefined }, 'btn-primary', half)}
        </div>
      )
    }
    case 'signed':
      return button('完成', { type: 'mark_delivered' })
    case 'closed':
      return button('完成', { type: 'close' })
  }
}

function InspectionForm({ order: o, onSubmit }: { order: RepairOrder; onSubmit: (f: Finding[]) => void }) {
  const first = o.info?.kind === 'part' ? o.info.part : '飛行器'
  const [rows, setRows] = useState<Finding[]>([{ target: first, finding: '', coverage: 'warranty', resolution: 'repair' }])
  const [error, setError] = useState('')
  const update = (i: number, patch: Partial<Finding>) => {
    setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x)))
    setError('')
  }

  return (
    <div className="grid gap-3">
      <p className="text-sm font-medium text-slate-700">檢測結果</p>
      {rows.map((r, i) => (
        <div key={i} className="grid gap-2 sm:grid-cols-[8rem_1fr_7rem_7rem_auto]">
          <input className="input" placeholder="項目" aria-label="項目" value={r.target} onChange={(e) => update(i, { target: e.target.value })} />
          <input className="input" placeholder="檢測結果" aria-label="檢測結果" value={r.finding} onChange={(e) => update(i, { finding: e.target.value })} />
          <select className="input" aria-label="費用歸屬" value={r.coverage} onChange={(e) => update(i, { coverage: e.target.value as Finding['coverage'] })}>
            <option value="warranty">保固內</option>
            <option value="paid">自費</option>
          </select>
          <select className="input" aria-label="處理方式" value={r.resolution} onChange={(e) => update(i, { resolution: e.target.value as Finding['resolution'] })}>
            <option value="repair">維修</option>
            <option value="replace">換新</option>
          </select>
          <button type="button" className="btn" disabled={rows.length === 1} onClick={() => setRows(rows.filter((_, j) => j !== i))}>
            刪除
          </button>
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn" onClick={() => setRows([...rows, { target: '', finding: '', coverage: 'warranty', resolution: 'repair' }])}>
          新增項目
        </button>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => (rows.every((r) => r.target.trim() && r.finding.trim()) ? onSubmit(rows) : setError('每一列的項目和檢測結果都要填'))}
        >
          完成
        </button>
        {error && <span className="text-sm text-rose-600">{error}</span>}
      </div>
    </div>
  )
}
