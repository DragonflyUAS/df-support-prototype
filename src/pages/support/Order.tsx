/**
 * 保修單頁：上方三個分頁。報修申請放客戶寫的東西（左邊清單一個群組一項、右邊內容，底部「繼續」接著走），
 * 報修進度是固定的進度節點，維修結果是檢測結果和報告。選中的分頁記在網址最後的 #（例如 …?demo=true#progress），重新整理或分享連結都會停在同一頁。
 * 用保修單號登入只看得到這一張；用組織帳戶登入的，組織名稱連回申請歷史，而且只能查詢、不能填報修資料。
 */
import { Link, Navigate, useLocation, useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import { canFill, customerAct, isVerified, useAccount, useCustomerOrder } from '../../data/customer-api.ts'
import type { CustomerAction } from '../../domain/order.ts'
import type { Block, BlockKey, CustomerOrderView, OrderTab } from '../../domain/order-view.ts'
import { CheckIcon, date, dateTime, Field, Row, StatusTag, SupportFooter } from '../../ui.tsx'
import { useDemoFill } from '../DemoToolbar.tsx'
import { AccidentView } from './AccidentForm.tsx'
import { AGREEMENTS, type InfoStep, RepairInfoForm, RepairInfoView } from './RepairInfoForm.tsx'

export function SupportOrder() {
  const { orderNo = '' } = useParams({ strict: false })
  const { demo } = useSearch({ strict: false })
  const view = useCustomerOrder(orderNo)

  // 還沒登入（例如點信裡的連結）直接到登入頁，單號帶好，登入後回到這張單
  if (!demo && !isVerified(orderNo)) return <Navigate to="/support" search={{ orderNo }} replace />
  if (!view) return <p className="card mx-auto mt-10 max-w-md text-center text-slate-700">查不到這張保修單。</p>
  // 換到另一張單時重設選中的分頁和項目
  return <OrderPage key={view.orderNo} view={view} mayFill={!!demo || canFill(orderNo)} />
}

const TABS: { key: OrderTab; label: string }[] = [
  { key: 'apply', label: '報修申請' },
  { key: 'progress', label: '報修進度' },
  { key: 'result', label: '維修結果' },
]

const openable = (b: Block) => b.state !== 'locked' && b.state !== 'skipped'

function OrderPage({ view, mayFill }: { view: CustomerOrderView; mayFill: boolean }) {
  const act = (a: CustomerAction) => customerAct(view.orderNo, a)
  const can = (t: CustomerAction['type']) => view.allowed.includes(t)
  // 還沒送出報修資料：用單號登入的可以填；組織帳戶只看得到「等待填單人填寫」
  const awaitingInfo = can('submit_info')
  const filling = awaitingInfo && mayFill
  const account = useAccount()

  const [selected, setSelected] = useState<BlockKey>('contact')

  // 還沒走到的分頁不能點：送出報修資料前的報修進度、檢測完成前的維修結果；取消的保修單連報修申請都打不開
  const disabled: Record<OrderTab, boolean> = {
    apply: !view.blocks.some(openable),
    progress: awaitingInfo,
    result: !view.findings,
  }
  // 網址沒指定分頁、或指定的分頁現在打不開，就停在預設分頁
  const navigate = useNavigate()
  const hash = useLocation({ select: (l) => l.hash })
  const fromUrl = TABS.find((t) => t.key === hash && !disabled[t.key])?.key
  const tab = fromUrl ?? view.defaultTab
  const setTab = (t: OrderTab) => navigate({ hash: t, search: true, replace: true })
  // 送出報修資料後跳到報修進度；剛打開頁面時以網址為準
  const lastDefault = useRef(view.defaultTab)
  useEffect(() => {
    if (lastDefault.current === view.defaultTab) return
    lastDefault.current = view.defaultTab
    navigate({ hash: view.defaultTab, search: true, replace: true })
  }, [view.defaultTab, navigate])

  // 頂部 header 高 57px。桌機版整頁固定在一個畫面高（太矮的螢幕至少 40rem），分頁內容填滿剩下的高度、在卡片裡捲動；
  // 手機版照常整頁捲動。兩種都讓 footer 待在最底下，內容少時不會浮上來
  return (
    <div className="flex min-h-[calc(100dvh_-_57px)] flex-col md:h-[max(calc(100dvh_-_57px),40rem)]">
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4 px-4 py-4 md:min-h-0">
        <section className="card grid gap-3 p-3">
          <div className="grid gap-0.5 px-1">
            {/* 用組織帳戶登入的，組織名稱連回申請歷史 */}
            <h1 className="flex flex-wrap gap-x-2 text-base text-slate-900">
              {account?.orgId === view.orgId ? (
                <Link to="/support/orders" className="text-brand hover:underline">
                  {view.org}
                </Link>
              ) : (
                view.org
              )}
              <span aria-hidden="true" className="text-slate-400">
                /
              </span>
              <span className="font-mono">{view.orderNo}</span>
            </h1>
          </div>
          <div role="tablist" aria-label="保修單內容" className="grid grid-cols-3 text-sm">
            {TABS.map((t) => (
              <button
                key={t.key}
                id={`tab-${t.key}`}
                type="button"
                role="tab"
                aria-selected={tab === t.key}
                aria-controls={`panel-${t.key}`}
                disabled={disabled[t.key]}
                onClick={() => setTab(t.key)}
                // 走到了的分頁都填色：選中的最深，其他較淺；還沒走到的灰色、不能點
                className={`step-arrow flex h-11 flex-col items-center justify-center px-3 font-medium whitespace-nowrap max-sm:[--tip:10px] sm:px-5 ${
                  tab === t.key ? 'bg-brand text-white' : 'bg-brand/15 text-brand hover:bg-brand/25'
                } disabled:bg-slate-100 disabled:text-slate-400`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </section>

        <div id="panel-apply" role="tabpanel" aria-labelledby="tab-apply" hidden={tab !== 'apply'} className="md:min-h-0 md:flex-1">
          <ApplyPanel view={view} act={act} filling={filling} selected={selected} onSelect={setSelected} />
        </div>
        <section id="panel-progress" role="tabpanel" aria-labelledby="tab-progress" hidden={tab !== 'progress'} className="card md:min-h-0 md:flex-1 md:overflow-y-auto">
          <ProgressPanel view={view} />
        </section>
        {view.findings && (
          <section id="panel-result" role="tabpanel" aria-labelledby="tab-result" hidden={tab !== 'result'} className="card md:min-h-0 md:flex-1 md:overflow-y-auto">
            <ResultPanel view={view} />
          </section>
        )}
      </div>

      <SupportFooter>有問題或要更正資料，請透過 LINE 聯繫客服</SupportFooter>
    </div>
  )
}

function ApplyPanel({
  view,
  act,
  filling,
  selected,
  onSelect,
}: {
  view: CustomerOrderView
  act: (a: CustomerAction) => void
  filling: boolean
  selected: BlockKey
  onSelect: (k: BlockKey) => void
}) {
  const content = useRef<HTMLElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const nav = useRef<HTMLElement>(null)
  // 換項目時回到內容頂端：桌機版捲的是卡片內部，手機版捲的是整頁
  const select = (key: BlockKey) => {
    onSelect(key)
    body.current?.scrollTo({ top: 0 })
    if ((content.current?.getBoundingClientRect().top ?? 0) < 0) content.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  // 手機上清單是一排橫向捲動的項目，選中的捲進畫面；只動橫向，不會讓整頁跳動
  useEffect(() => {
    const el = document.getElementById(`item-${selected}`)
    if (el && nav.current) nav.current.scrollTo({ left: el.offsetLeft - 16, behavior: 'smooth' })
  }, [selected])

  // 填寫中答了「沒有發生在飛行中」，事故報告用不到，清單裡變灰
  const [skipAccident, setSkipAccident] = useState(false)
  const [filled, setFilled] = useState<InfoStep[]>([])
  const info = view.info
  // 組織帳戶打開待填的單：還沒有內容，清單項目都不能點，只顯示等待訊息
  const waiting = !filling && !info
  const blocks = waiting
    ? view.blocks.map((b) => ({ ...b, state: 'locked' as const }))
    : filling && skipAccident
      ? view.blocks.map((b) => (b.key === 'accident' ? { ...b, state: 'skipped' as const } : b))
      : view.blocks
  const current = blocks.find((b) => b.key === selected) ?? blocks[0]
  const next = blocks.slice(blocks.indexOf(current) + 1).find(openable)
  const panel = (key: BlockKey, node: ReactNode) => <div hidden={selected !== key}>{node}</div>

  return (
    <div className="grid grid-cols-1 gap-5 md:h-full md:grid-cols-[15rem_minmax(0,1fr)] md:grid-rows-[minmax(0,1fr)]">
      <nav ref={nav} aria-label="報修申請項目" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:block md:self-start md:overflow-visible md:p-0">
        {blocks.map((b) => (
          <ItemButton key={b.key} item={b} selected={b.key === selected} filled={filling ? filled.includes(b.key) : undefined} onSelect={() => select(b.key)} />
        ))}
      </nav>

      {/* 標題固定在上、「繼續」固定在下，中間的內容捲動；填寫中的表單自己排這三段 */}
      <section ref={content} className="card flex min-w-0 scroll-mt-4 flex-col p-0 md:min-h-0">
        <h2 className="px-5 pt-5 text-lg font-semibold text-slate-900">{current.title}</h2>
          {filling ? (
            // 填寫中的五項是同一份表單：一直掛著，切換項目不會清掉填到一半的內容
            <RepairInfoForm
              org={view.org}
              email={view.email}
              step={selected}
              onStep={select}
              onSkipAccident={setSkipAccident}
              onFilled={setFilled}
              onSubmit={(info, accident) => {
                act({ type: 'submit_info', info, accident })
                select('contact')
              }}
            />
          ) : (
            <>
            <div ref={body} className="px-5 py-4 md:min-h-0 md:flex-1 md:overflow-y-auto">
            {waiting && (
              <p className="text-sm text-slate-600">等待填單人填寫報修資料。填單人用保修單號登入填寫，送出後這裡就看得到內容。</p>
            )}
            {info && (
              <>
                {(['contact', 'item', 'issue'] as const).map((key) => (
                  <div key={key} hidden={selected !== key} className="grid gap-4">
                    <RepairInfoView
                      part={key}
                      org={view.org}
                      email={view.email}
                      info={info}
                    />
                  </div>
                ))}
                {panel(
                  'accident',
                  <div className="grid gap-4">
                    <dl>
                      <Row label="發生飛航事故">{info.accident ? '是' : '否'}</Row>
                    </dl>
                    {view.accident && <AccidentView report={view.accident} />}
                  </div>,
                )}
                {panel(
                  'consent',
                  <ul className="grid gap-2.5">
                    {AGREEMENTS.map((a) => (
                      <li key={a.title} className="flex items-start gap-2.5 text-sm text-slate-700">
                        <span className="shrink-0 text-emerald-600">
                          <CheckIcon />
                        </span>
                        <div>
                          <p className="font-medium text-slate-900">{a.title}</p>
                          {a.label}
                        </div>
                      </li>
                    ))}
                  </ul>,
                )}
              </>
            )}
            </div>
            {next && info && (
              <div className="flex justify-end border-t border-slate-100 px-5 py-1.5">
                <button type="button" className="btn btn-primary h-9" onClick={() => select(next.key)}>
                  繼續
                </button>
              </div>
            )}
            </>
          )}
      </section>
    </div>
  )
}

/** 填寫中每一項名稱前面有標記：必填都填好是綠色實心勾，還沒是灰色空心圓。送出後不顯示，每一項都是唯讀內容 */
function ItemButton({ item, selected, filled, onSelect }: { item: Block; selected: boolean; filled?: boolean; onSelect: () => void }) {
  return (
    <button
      id={`item-${item.key}`}
      type="button"
      disabled={!openable(item)}
      aria-current={selected ? 'step' : undefined}
      onClick={onSelect}
      className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium whitespace-nowrap transition md:w-full md:rounded-lg md:py-2.5 md:text-left ${
        selected ? 'border-brand bg-white text-brand md:border-slate-200 md:shadow-sm' : 'border-slate-200 bg-white/60 text-slate-700 hover:bg-white md:border-transparent md:bg-transparent'
      } disabled:cursor-default disabled:text-slate-400 disabled:hover:bg-transparent`}
    >
      {filled !== undefined && (
        <svg width={18} height={18} viewBox="0 0 24 24" role="img" aria-label={filled ? '已填好' : '未填好'} className={`shrink-0 ${filled ? 'text-emerald-600' : 'text-slate-300'}`}>
          {filled ? (
            <>
              <circle cx="12" cy="12" r="11" fill="currentColor" />
              <path d="m7.5 12.5 3 3 6-6.5" fill="none" stroke="white" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
            </>
          ) : (
            <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth={2} />
          )}
        </svg>
      )}
      <span className={selected ? '' : openable(item) ? 'md:text-slate-900' : ''}>{item.title}</span>
    </button>
  )
}

/** 報修進度：固定的節點由上往下，走過的打勾附時間，最後走過的是目前狀況、標成重點，還沒走到的灰色 */
function ProgressPanel({ view }: { view: CustomerOrderView }) {
  const current = view.progress.findLast((n) => n.at)
  const report = view.docs.find((d) => d.name === '維修報告')
  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <StatusTag view={view} />
        <p className="text-xs text-slate-500">進度通知會寄到 {view.email}</p>
      </div>
      <ol>
        {view.progress.map((n, i) => {
          const next = view.progress[i + 1]
          return (
            <li key={n.key} className="relative flex gap-3 pb-6 last:pb-0">
              {/* 節點之間的連線：下一個節點也走過了才上色 */}
              {next && <span aria-hidden="true" className={`absolute top-7 bottom-1 left-[11px] w-0.5 rounded-full ${next.at ? 'bg-brand' : 'bg-slate-200'}`} />}
              <StepMarker state={n.key === 'cancelled' ? 'cancelled' : n.at ? 'done' : 'todo'} current={n === current} />
              <div className="min-w-0 pt-0.5">
                <p className={`text-sm ${n === current ? 'font-semibold text-slate-900' : n.at ? 'text-slate-700' : 'text-slate-400'}`}>{n.text}</p>
                {n.at && <p className="text-xs text-slate-400">{dateTime(n.at)}</p>}
                {n.notes.length > 0 && (
                  <ul className="mt-2 grid gap-1.5">
                    {n.notes.map((x) => (
                      <li key={x.at + x.text} className="text-sm text-slate-600">
                        {x.text}
                        <span className="ml-2 text-xs text-slate-400">{dateTime(x.at)}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {n.key === 'closed' && report && <ReportLink orderNo={view.orderNo} doc={report.name} className="mt-2 inline-block text-sm" label="下載維修報告" />}
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

/** 流程節點的圓點：客戶的報修進度和後台的流程清單共用。current 加外圈；後台目前要做的那一項還沒做，是品牌色空心圈 */
export function StepMarker({ state, current }: { state: 'done' | 'todo' | 'cancelled'; current: boolean }) {
  const base = `relative grid size-6 shrink-0 place-items-center rounded-full ${current ? 'ring-4 ring-brand/15' : ''}`
  if (state === 'todo') return <span className={`${base} border-2 bg-white ${current ? 'border-brand' : 'border-slate-300'}`} />
  return (
    <span className={`${base} ${state === 'done' ? 'bg-brand' : 'bg-slate-400'} text-white`}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="size-3.5" aria-hidden="true">
        <path d={state === 'done' ? 'm5 12.5 4.5 4.5L19 7.5' : 'M7 7l10 10M17 7 7 17'} />
      </svg>
    </span>
  )
}

/** 打開示範報告頁。同一個分頁開：新分頁拿不到這個分頁的登入狀態 */
function ReportLink({ orderNo, doc, label, className = '' }: { orderNo: string; doc: string; label: string; className?: string }) {
  const { demo } = useSearch({ strict: false })
  return (
    <Link to="/support/orders/$orderNo/report" params={{ orderNo }} search={{ doc, demo }} className={`font-medium text-brand hover:underline ${className}`}>
      {label}
    </Link>
  )
}

const resolutionLabel = (f: NonNullable<CustomerOrderView['findings']>[number]) =>
  f.notRepaired ? '不修' : f.resolution === 'replace' ? '換新' : '維修'

/** 檢測結果表：維修結果分頁和報告頁共用 */
export function FindingsTable({ findings = [] }: { findings: CustomerOrderView['findings'] }) {
  return (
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
        {findings.map((f) => (
          <tr key={f.target + f.finding} className="align-top">
            <td className="py-2.5 pr-3 text-slate-900">{f.target}</td>
            <td className="py-2.5 pr-3 text-slate-700">{f.finding}</td>
            <td className="py-2.5 pr-3 text-slate-700">{resolutionLabel(f)}</td>
            <td className="py-2.5 text-right text-slate-700">{f.coverage === 'warranty' ? '保固內' : '自費'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function ResultPanel({ view }: { view: CustomerOrderView }) {
  return (
    <div className="grid gap-6">
      <div className="grid gap-3">
        <h2 className="text-lg font-semibold text-slate-900">檢測結果</h2>
        <FindingsTable findings={view.findings} />
        {view.quotePending && <p className="rounded-lg bg-amber-50 px-4 py-2.5 text-sm text-amber-900">有自費項目，報價會由客服另外提供。</p>}
      </div>
      {view.newSerial && (
        <dl className="divide-y divide-slate-100 border-t border-slate-100">
          <Row label="新機序號">{view.newSerial}</Row>
        </dl>
      )}
      <div className="grid gap-2">
        <h2 className="text-lg font-semibold text-slate-900">報告</h2>
        <ul className="grid gap-2">
          {view.docs.map((d) => (
            <li key={d.name} className="flex items-center justify-between gap-3 text-sm">
              <span className="text-slate-700">{d.name}</span>
              <span className="flex items-center gap-4">
                <span className="text-slate-400">{date(d.at)}</span>
                <ReportLink orderNo={view.orderNo} doc={d.name} label="下載" />
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
