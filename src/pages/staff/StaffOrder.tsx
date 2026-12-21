/**
 * 後台保修單頁：左邊是後台看到的完整資料和操作，右邊是換算後客戶看到的樣子，用來檢查狀態換算。
 */
import { Link, useParams } from '@tanstack/react-router'
import { type ReactNode, useState } from 'react'
import { staffAct, useStaffOrder } from '../../data/staff-api.ts'
import type { Finding, RepairOrder, StaffAction } from '../../domain/order.ts'
import { addDays, allowedStaffActions, canEditReturnMethod, canEditSendMethod, INTERNAL_STATUS_LABEL, needsNewSerial } from '../../domain/order.ts'
import type { CustomerOrderView } from '../../domain/order-view.ts'
import { dateTime, Field, Row } from '../../ui.tsx'
import { AccidentForm, AccidentView } from '../support/AccidentForm.tsx'
import { RepairInfoForm, RepairInfoView } from '../support/RepairInfoForm.tsx'

export function StaffOrder() {
  const { orderNo = '' } = useParams({ strict: false })
  const x = useStaffOrder(orderNo)
  if (!x) return <p className="card">查不到保修單 {orderNo}</p>
  return <StaffOrderPage order={x.order} view={x.view} />
}

function Panel({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="card">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="font-semibold text-slate-900">{title}</h2>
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
        <Panel title={`保修單 ${o.orderNo}`} action={<span className="rounded-md bg-slate-900 px-2 py-0.5 text-xs font-medium text-white">{INTERNAL_STATUS_LABEL[o.status]}</span>}>
          <dl className="divide-y divide-slate-100">
            <Row label="組織">{o.org}</Row>
            <Row label="客戶 email">{o.email}</Row>
            <Row label="建單">{dateTime(o.createdAt)}</Row>
            {o.eta && <Row label="預計完成">{o.eta}</Row>}
          </dl>
        </Panel>

        <Panel title="操作">
          <Actions order={o} allowed={allowed} act={act} />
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
              org={o.org}
              email={o.email}
              initial={o.info}
              presetSend={o.sendMethod}
              presetReturn={o.returnMethod}
              lockSend={canEditSendMethod(o) ? undefined : '收件後不能改'}
              lockReturn={canEditReturnMethod(o) ? undefined : '出貨後不能改'}
              onSubmit={(info, sendMethod, returnMethod) => act({ type: 'edit_info', info, sendMethod, returnMethod })}
            />
          ) : (
            <RepairInfoView org={o.org} email={o.email} info={o.info} sendMethod={o.sendMethod} returnMethod={o.returnMethod} />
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
            {!o.accident ? (
              <p className="muted">客戶還沒填。</p>
            ) : editing === 'accident' ? (
              <AccidentForm staff initial={o.accident} onSubmit={(report) => act({ type: 'edit_accident', report })} />
            ) : (
              <AccidentView report={o.accident} />
            )}
          </Panel>
        )}

        <Panel title="紀錄">
          <ol className="grid gap-2">
            {[...o.events].reverse().map((e) => (
              <li key={e.at + e.staffText} className="grid grid-cols-[6rem_1fr] gap-2 text-sm">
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
          <p className="text-2xl font-bold text-slate-900">{view.statusLabel}</p>
          {view.eta && <p className="text-sm text-slate-600">預計 {view.eta} 完成</p>}
          {view.delay && (
            <p className="mt-2 rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-700">
              延誤：{view.delay.reason}
              {view.delay.eta && `，預計完成日改為 ${view.delay.eta}`}
            </p>
          )}
          <ul className="mt-4 grid gap-2">
            {view.blocks.map((b) => (
              <li key={b.key} className="rounded-lg border border-slate-200 px-3 py-2 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-slate-900">{b.title}</span>
                  <span className="text-xs text-slate-500">{{ done: '已完成', todo: '需要你處理', active: '進行中', locked: '尚未開始' }[b.state]}</span>
                </div>
                <p className="text-slate-500">{b.summary}</p>
              </li>
            ))}
          </ul>
        </Panel>
      </aside>
    </div>
  )
}

function Actions({ order: o, allowed, act }: { order: RepairOrder; allowed: StaffAction['type'][]; act: (a: StaffAction) => void }) {
  const [eta, setEta] = useState(() => addDays(new Date(), 7))
  const [newSerial, setNewSerial] = useState('')
  const [trackingNo, setTrackingNo] = useState('')
  const has = (t: StaffAction['type']) => allowed.includes(t)
  const button = (label: string, a: StaffAction, extra = '', disabled = false) => (
    <button type="button" className={`btn ${extra}`} disabled={disabled} onClick={() => act(a)}>
      {label}
    </button>
  )
  const etaInput = (
    <Field label="預計完成日" className="w-44">
      <input type="date" className="input" required aria-invalid={!eta} value={eta} onChange={(e) => setEta(e.target.value)} />
    </Field>
  )

  const groups: ReactNode[] = []
  if (has('receive')) {
    groups.push(
      <div key="receive" className="flex flex-wrap items-end gap-3">
        {etaInput}
        {button(o.sendMethod === 'pickup' ? '已取件，開始檢測' : '已收件，開始檢測', { type: 'receive', eta }, 'btn-primary', !eta)}
      </div>,
    )
  }
  if (has('submit_inspection')) groups.push(<InspectionForm key="inspect" order={o} onSubmit={(findings) => act({ type: 'submit_inspection', findings })} />)
  if (has('record_quote_reply')) {
    groups.push(
      <div key="quote" className="grid gap-2">
        <p className="text-sm text-slate-600">報價走線下，客戶回覆後在這裡登記。</p>
        <div className="flex flex-wrap gap-2">
          {button('客戶同意報價', { type: 'record_quote_reply', reply: 'accepted' }, 'btn-primary')}
          {button('客戶不修自費項目', { type: 'record_quote_reply', reply: 'declined' })}
        </div>
      </div>,
    )
  }
  if (has('complete_repair')) {
    const replace = needsNewSerial(o)
    groups.push(
      <div key="complete" className="flex flex-wrap items-end gap-3">
        {replace && (
          <Field label="新機序號">
            <input className="input" value={newSerial} onChange={(e) => setNewSerial(e.target.value)} />
          </Field>
        )}
        {button('維修完成', { type: 'complete_repair', newSerial: newSerial.trim() || undefined }, 'btn-primary', replace && !newSerial.trim())}
      </div>,
    )
  }
  if (has('wait_parts') || has('send_to_manufacturer')) {
    groups.push(
      <div key="delay" className="flex flex-wrap items-end gap-3">
        {etaInput}
        {button('等料', { type: 'wait_parts', eta }, '', !eta)}
        {button('送原廠', { type: 'send_to_manufacturer', eta }, '', !eta)}
      </div>,
    )
  }
  if (has('parts_arrived')) groups.push(<div key="parts">{button('零件到貨', { type: 'parts_arrived' }, 'btn-primary')}</div>)
  if (has('manufacturer_returned')) groups.push(<div key="mfr">{button('原廠退回', { type: 'manufacturer_returned' }, 'btn-primary')}</div>)
  if (has('dispatch')) {
    const ship = o.returnMethod !== 'deliver'
    groups.push(
      <div key="dispatch" className="flex flex-wrap items-end gap-3">
        {ship && (
          <Field label="寄回物流單號">
            <input className="input" value={trackingNo} onChange={(e) => setTrackingNo(e.target.value)} />
          </Field>
        )}
        <button
          type="button"
          className="btn btn-primary"
          disabled={ship && !trackingNo.trim()}
          onClick={() => act({ type: 'dispatch', trackingNo: trackingNo.trim() || undefined })}
        >
          {ship ? '寄回' : '派人送回'}
        </button>
      </div>,
    )
  }
  if (has('mark_delivered')) groups.push(<div key="delivered">{button('已送達', { type: 'mark_delivered' }, 'btn-primary')}</div>)
  if (has('cancel')) {
    groups.push(
      <div key="cancel">
        <button type="button" className="btn btn-danger" onClick={() => confirm('取消後客戶就不能再操作這張保修單，確定？') && act({ type: 'cancel' })}>
          取消保修單
        </button>
      </div>,
    )
  }

  if (groups.length === 0) {
    return <p className="muted">{o.status === 'awaiting_info' ? '等客戶填報修資料。' : '目前沒有後台要做的事。'}</p>
  }
  return <div className="grid gap-4 divide-y divide-slate-100 [&>*+*]:pt-4">{groups}</div>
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
          登記檢測結果
        </button>
        {error && <span className="text-sm text-rose-600">{error}</span>}
      </div>
    </div>
  )
}
