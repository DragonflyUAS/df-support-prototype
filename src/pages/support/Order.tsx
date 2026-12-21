/**
 * 保修單頁：上方整體進度，下方依流程排列、可以展開的區塊。用保修單號登入只看得到這一張。
 */
import { Link, useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { type FormEvent, type ReactNode, useEffect, useState } from 'react'
import { customerAct, isVerified, logout, useCustomerOrder } from '../../data/customer-api.ts'
import type { CustomerAction } from '../../domain/order.ts'
import { RETURN_METHOD_LABEL, SEND_METHOD_LABEL } from '../../domain/order.ts'
import { type Block, type BlockKey, type CustomerOrderView, SERVICE_CENTER_ADDRESS } from '../../domain/order-view.ts'
import { CheckIcon, ChevronIcon, ClockIcon, date, dateTime, EditIcon, Field, LINE_URL, LockIcon, Row, StatusSteps } from '../../ui.tsx'
import { useDemoFill } from '../DemoToolbar.tsx'
import { AccidentForm, AccidentView } from './AccidentForm.tsx'
import { RepairInfoForm, RepairInfoView } from './RepairInfoForm.tsx'


export function SupportOrder() {
  const { orderNo = '' } = useParams({ strict: false })
  const { demo } = useSearch({ strict: false })
  const view = useCustomerOrder(orderNo)

  if (!demo && !isVerified(orderNo)) {
    return (
      <div className="card mx-auto mt-10 max-w-md text-center">
        <p className="text-slate-700">請先登入，才能查看這張保修單。</p>
        <Link to="/support" search={{ orderNo }} className="btn btn-primary mt-4">
          前往登入
        </Link>
      </div>
    )
  }
  if (!view) return <p className="card mx-auto mt-10 max-w-md text-center text-slate-700">查不到這張保修單。</p>
  // 換到另一張單時重設展開狀態
  return <OrderPage key={view.orderNo} view={view} />
}

function OrderPage({ view }: { view: CustomerOrderView }) {
  const navigate = useNavigate()
  const [open, setOpen] = useState<Set<BlockKey>>(() => new Set(view.defaultOpen ? [view.defaultOpen] : []))
  const act = (a: CustomerAction) => customerAct(view.orderNo, a)

  // 完成一個待辦後，下一個待辦自動展開
  useEffect(() => {
    const key = view.defaultOpen
    if (key) setOpen((s) => (s.has(key) ? s : new Set(s).add(key)))
  }, [view.defaultOpen])

  const toggle = (key: BlockKey) =>
    setOpen((s) => {
      const n = new Set(s)
      if (!n.delete(key)) n.add(key)
      return n
    })
  const goTo = (key: BlockKey) => {
    setOpen((s) => new Set(s).add(key))
    document.getElementById(`block-${key}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const todos = view.blocks.filter((b) => b.todo)
  const summary = view.info ? `${view.info.model}・${view.info.kind === 'kit' ? '整箱送回' : view.info.part}` : '報修資料待填寫'

  return (
    <div className="mx-auto grid max-w-3xl grid-cols-1 gap-5 px-4 py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-sm text-slate-500">
          保修單 <span className="font-semibold tracking-wide text-slate-900">{view.orderNo}</span>
        </h1>
        <button
          type="button"
          className="text-sm font-medium text-slate-500 hover:text-slate-900"
          onClick={() => {
            logout(view.orderNo)
            navigate({ to: '/support' })
          }}
        >
          登出
        </button>
      </div>

      <section className="card grid gap-5 p-6">
        <div>
          <p className="text-sm text-slate-500">
            {view.org}・{summary}・建立於 {date(view.createdAt)}
          </p>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <span className="text-3xl font-bold tracking-tight text-slate-900">{view.statusLabel}</span>
            {view.eta && <span className="text-sm text-slate-600">預計 {view.eta} 完成</span>}
          </div>
        </div>
        {view.status === 'cancelled' ? (
          <p className="text-sm text-slate-600">這張保修單已取消。有疑問請透過 LINE 聯繫客服。</p>
        ) : (
          <StatusSteps status={view.status} />
        )}
        {view.delay && (
          <p className="rounded-lg bg-slate-100 px-4 py-2.5 text-sm text-slate-700">
            延誤：{view.delay.reason}
            {view.delay.eta && `，預計完成日改為 ${view.delay.eta}`}
          </p>
        )}
        {todos.length > 0 && (
          <div className="grid gap-2 rounded-xl bg-amber-50 px-4 py-3 ring-1 ring-amber-200">
            <p className="text-sm font-semibold text-amber-900">需要你處理</p>
            {todos.map((b) => (
              <div key={b.key} className="flex items-center justify-between gap-3 text-sm text-amber-900">
                <span>{b.todo}</span>
                <button type="button" className="shrink-0 font-semibold text-brand hover:underline" onClick={() => goTo(b.key)}>
                  前往
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 gap-3">
        {view.blocks.map((b) => (
          <BlockCard key={b.key} block={b} open={open.has(b.key)} onToggle={() => toggle(b.key)}>
            <BlockContent block={b} view={view} act={act} />
          </BlockCard>
        ))}
      </div>

      <section className="card grid gap-5 p-6 sm:grid-cols-2">
        <div>
          <h2 className="mb-3 text-sm font-semibold text-slate-900">進度紀錄</h2>
          <ol className="grid gap-2.5">
            {[...view.timeline].reverse().map((t) => (
              <li key={t.at + t.text} className="grid grid-cols-[5.5rem_1fr] gap-2 text-sm">
                <span className="text-slate-400">{dateTime(t.at)}</span>
                <span className="text-slate-700">{t.text}</span>
              </li>
            ))}
          </ol>
        </div>
        <div className="grid content-start gap-5">
          <div>
            <h2 className="mb-3 text-sm font-semibold text-slate-900">文件</h2>
            {view.docs.length === 0 ? (
              <p className="text-sm text-slate-500">檢測和維修完成後，報告會放在這裡。</p>
            ) : (
              <ul className="grid gap-2">
                {view.docs.map((d) => (
                  <li key={d.name} className="flex items-center justify-between text-sm">
                    <span className="text-slate-700">
                      {d.name}
                      <span className="ml-2 text-slate-400">{date(d.at)}</span>
                    </span>
                    <span className="text-xs text-slate-400">示範，無檔案</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <h2 className="mb-2 text-sm font-semibold text-slate-900">有問題？</h2>
            <a href={LINE_URL} target="_blank" rel="noreferrer" className="btn w-full border-[#06C755] text-[#06A846] hover:bg-[#06C755]/5">
              LINE 聯繫客服（@dragonflyuas）
            </a>
          </div>
        </div>
      </section>
    </div>
  )
}

const STATE_STYLE: Record<Block['state'], { card: string; icon: ReactNode; iconColor: string }> = {
  done: { card: 'border-slate-200 bg-white', icon: <CheckIcon />, iconColor: 'text-emerald-600' },
  todo: { card: 'border-brand ring-1 ring-brand bg-white', icon: <EditIcon />, iconColor: 'text-brand' },
  active: { card: 'border-slate-200 bg-white', icon: <ClockIcon />, iconColor: 'text-brand' },
  locked: { card: 'border-dashed border-slate-300 bg-slate-50/60', icon: <LockIcon />, iconColor: 'text-slate-400' },
}

function BlockCard({ block, open, onToggle, children }: { block: Block; open: boolean; onToggle: () => void; children: ReactNode }) {
  const st = STATE_STYLE[block.state]
  const locked = block.state === 'locked'
  return (
    <section id={`block-${block.key}`} className={`scroll-mt-24 rounded-2xl border ${st.card}`}>
      <button
        type="button"
        disabled={locked}
        aria-expanded={!locked && open}
        onClick={onToggle}
        className="flex w-full items-center gap-3 px-5 py-4 text-left disabled:cursor-default"
      >
        <span className={st.iconColor}>{st.icon}</span>
        <span className={`shrink-0 font-semibold ${locked ? 'text-slate-400' : 'text-slate-900'}`}>{block.title}</span>
        {block.todo && <span className="shrink-0 rounded-md bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">需要你處理</span>}
        <span className={`min-w-0 flex-1 truncate text-sm ${locked ? 'text-slate-400' : 'text-slate-500'}`}>{block.summary}</span>
        {!locked && (
          <span className="text-slate-400">
            <ChevronIcon open={open} />
          </span>
        )}
      </button>
      {/* 收合只是藏起來，不卸載：表單填到一半收合再打開，內容還在 */}
      {!locked && (
        <div hidden={!open} className="border-t border-slate-100 px-5 py-5">
          {children}
        </div>
      )}
    </section>
  )
}

const resolutionLabel = (f: NonNullable<CustomerOrderView['findings']>[number]) =>
  f.notRepaired ? '不修' : f.resolution === 'replace' ? '換新' : '維修'

function BlockContent({ block, view, act }: { block: Block; view: CustomerOrderView; act: (a: CustomerAction) => void }) {
  const can = (t: CustomerAction['type']) => view.allowed.includes(t)
  const repairReport = view.docs.find((d) => d.name === '維修報告')
  switch (block.key) {
    case 'info':
      return can('submit_info') ? (
        <RepairInfoForm
          org={view.org}
          email={view.email}
          presetSend={view.sendMethod}
          presetReturn={view.returnMethod}
          lockSend={view.sendMethod && '客服已指定'}
          lockReturn={view.returnMethod && '客服已指定'}
          onSubmit={(info, sendMethod, returnMethod) => act({ type: 'submit_info', info, sendMethod, returnMethod })}
        />
      ) : (
        view.info && (
          <div className="grid gap-4">
            {can('add_flight_log') && <FlightLogUpload onSubmit={(file) => act({ type: 'add_flight_log', file })} />}
            <RepairInfoView org={view.org} email={view.email} info={view.info} sendMethod={view.sendMethod} returnMethod={view.returnMethod} />
          </div>
        )
      )
    case 'accident':
      return can('submit_accident') ? (
        <AccidentForm initial={view.accidentPrefill} onSubmit={(report) => act({ type: 'submit_accident', report })} />
      ) : (
        view.accident && <AccidentView report={view.accident} />
      )
    case 'send':
      return <SendContent view={view} act={act} canTrack={can('submit_tracking')} />
    case 'inspection':
      return <InspectionContent view={view} />
    case 'repair':
      return (
        <dl className="divide-y divide-slate-100">
          <Row label="目前進度">{block.summary}</Row>
          {view.eta && <Row label="預計完成">{view.eta}</Row>}
          {view.findings && <Row label="處理方式">{view.findings.map((f) => `${f.target}：${resolutionLabel(f)}`).join('\n')}</Row>}
          {view.newSerial && <Row label="新序號">{view.newSerial}</Row>}
          {repairReport && <Row label="維修報告">{`${date(repairReport.at)}・示範，無檔案`}</Row>}
        </dl>
      )
    case 'return':
      return (
        <div className="grid gap-4">
          <dl className="divide-y divide-slate-100">
            <Row label="交還方式">{view.returnMethod && RETURN_METHOD_LABEL[view.returnMethod]}</Row>
            {view.returnMethod === 'ship_back' && <Row label="物流單號">{view.returnTrackingNo}</Row>}
            <Row label="送達地址">{view.info?.address}</Row>
            {view.deliveredAt && <Row label="送達時間">{dateTime(view.deliveredAt)}</Row>}
          </dl>
          {can('confirm_received') && (
            <div className="flex items-center gap-3">
              <button type="button" className="btn btn-primary" onClick={() => act({ type: 'confirm_received' })}>
                確認收到
              </button>
              <span className="text-sm text-slate-500">收到設備後按這裡，保修單就完成了</span>
            </div>
          )}
        </div>
      )
  }
}

function SendContent({ view, act, canTrack }: { view: CustomerOrderView; act: (a: CustomerAction) => void; canTrack: boolean }) {
  const [carrier, setCarrier] = useState('')
  const [trackingNo, setTrackingNo] = useState('')
  const [error, setError] = useState('')
  const pickup = view.sendMethod === 'pickup'
  useDemoFill(() => {
    if (!canTrack) return
    setCarrier('黑貓宅急便')
    setTrackingNo('9012-3456-7890')
    setError('')
  })

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!carrier.trim() || !trackingNo.trim()) return setError('物流業者和寄件單號都要填')
    act({ type: 'submit_tracking', carrier: carrier.trim(), trackingNo: trackingNo.trim() })
  }

  return (
    <div className="grid gap-4">
      <dl className="divide-y divide-slate-100">
        <Row label="送修方式">{view.sendMethod && SEND_METHOD_LABEL[view.sendMethod]}</Row>
        {pickup ? <Row label="取件地址">{view.info?.address}</Row> : <Row label="寄件地址">{SERVICE_CENTER_ADDRESS}</Row>}
        {view.inbound && <Row label="寄件單號">{`${view.inbound.carrier} ${view.inbound.trackingNo}`}</Row>}
        <Row label={pickup ? '取件' : '收到設備'}>{view.receivedAt ? dateTime(view.receivedAt) : pickup ? '等待取件' : '還沒收到'}</Row>
      </dl>
      {canTrack && (
        <form noValidate onSubmit={submit} className="grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <Field label="物流業者">
            <input className="input" placeholder="黑貓宅急便" value={carrier} onChange={(e) => (setCarrier(e.target.value), setError(''))} />
          </Field>
          <Field label="寄件單號">
            <input className="input" value={trackingNo} onChange={(e) => (setTrackingNo(e.target.value), setError(''))} />
          </Field>
          <button type="submit" className="btn btn-primary">
            送出寄件單號
          </button>
          {error && <p className="text-sm text-rose-600 sm:col-span-3">{error}</p>}
        </form>
      )}
    </div>
  )
}

function InspectionContent({ view }: { view: CustomerOrderView }) {
  if (!view.findings) return <p className="text-sm text-slate-600">檢測中，完成後會通知你。</p>
  return (
    <div className="grid gap-3">
      <table className="w-full text-left text-sm">
        <thead className="text-slate-500">
          <tr>
            <th className="py-2 font-normal">項目</th>
            <th className="py-2 font-normal">檢測結果</th>
            <th className="py-2 font-normal">處理方式</th>
            <th className="py-2 text-right font-normal">費用歸屬</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 border-t border-slate-100">
          {view.findings.map((f) => (
            <tr key={f.target + f.finding} className="align-top">
              <td className="py-2.5 pr-3 text-slate-900">{f.target}</td>
              <td className="py-2.5 pr-3 text-slate-700">{f.finding}</td>
              <td className="py-2.5 pr-3 text-slate-700">{resolutionLabel(f)}</td>
              <td className="py-2.5 text-right text-slate-700">{f.coverage === 'warranty' ? '保固內' : '自費'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {view.quotePending && <p className="rounded-lg bg-amber-50 px-4 py-2.5 text-sm text-amber-900">有自費項目，報價會由客服另外提供。</p>}
    </div>
  )
}

function FlightLogUpload({ onSubmit }: { onSubmit: (file: string) => void }) {
  const [file, setFile] = useState('')
  return (
    <div className="grid grid-cols-1 gap-3 rounded-xl bg-amber-50 p-4 ring-1 ring-amber-200">
      <p className="text-sm text-amber-900">
        補交 Flight Log 上傳完成畫面：先把 Flight Log 與 Debug Logs 上傳到 Skydio Support，再翻拍遙控器上的完成畫面。
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <input type="file" accept="image/*" aria-label="Flight Log 上傳完成畫面" className="max-w-full text-sm" onChange={(e) => setFile(e.target.files?.[0]?.name ?? '')} />
        <button type="button" className="btn btn-primary" disabled={!file} onClick={() => onSubmit(file)}>
          補交
        </button>
      </div>
    </div>
  )
}
