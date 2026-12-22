/**
 * 保修單頁：上方三個分頁。報修申請放客戶寫的東西（左邊清單一個群組一項、右邊內容，底部「下一步」接著走），
 * 報修進度是進度歷程，維修結果是檢測結果和報告。選中的分頁記在網址最後的 #（例如 …?demo=true#progress），重新整理或分享連結都會停在同一頁。
 * 用保修單號登入只看得到這一張；用企業帳戶登入的，單號上方有連結回申請歷史。
 */
import { Link, useLocation, useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import { customerAct, isVerified, useAccount, useCustomerOrder } from '../../data/customer-api.ts'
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
  // 換到另一張單時重設選中的分頁和項目
  return <OrderPage key={view.orderNo} view={view} />
}

const TABS: { key: OrderTab; label: string }[] = [
  { key: 'apply', label: '報修申請' },
  { key: 'progress', label: '報修進度' },
  { key: 'result', label: '維修結果' },
]

const openable = (b: Block) => b.state !== 'locked' && b.state !== 'skipped'

function OrderPage({ view }: { view: CustomerOrderView }) {
  const act = (a: CustomerAction) => customerAct(view.orderNo, a)
  const can = (t: CustomerAction['type']) => view.allowed.includes(t)
  const filling = can('submit_info')
  const account = useAccount()

  const [selected, setSelected] = useState<BlockKey>('contact')

  // 還沒走到的分頁不能點：送出報修資料前的報修進度、檢測完成前的維修結果；取消的保修單連報修申請都打不開
  const disabled: Record<OrderTab, boolean> = {
    apply: !view.blocks.some(openable),
    progress: filling,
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
            {account?.org === view.org && (
              <Link to="/support/orders" className="w-fit text-sm text-slate-500 hover:text-slate-900">
                ← 申請歷史
              </Link>
            )}
            <h1 className="flex flex-wrap gap-x-3 text-base text-slate-900">
              {view.org}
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
          <ApplyPanel view={view} act={act} can={can} filling={filling} selected={selected} onSelect={setSelected} />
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
  can,
  filling,
  selected,
  onSelect,
}: {
  view: CustomerOrderView
  act: (a: CustomerAction) => void
  can: (t: CustomerAction['type']) => boolean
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
  const blocks = filling && skipAccident ? view.blocks.map((b) => (b.key === 'accident' ? { ...b, state: 'skipped' as const } : b)) : view.blocks
  const info = view.info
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
            {next && (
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

function ProgressPanel({ view }: { view: CustomerOrderView }) {
  // 依時間先後排，最新的一筆在最下面、標成重點
  const last = view.timeline.length - 1
  return (
    <div className="grid gap-6">
      {/* 目前進度做成膠囊，預計完成日接在旁邊 */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <StatusTag view={view} />
        {view.eta && <span className="text-sm text-slate-600">{view.etaChanged ? `預計完成日改為 ${view.eta}` : `預計 ${view.eta} 完成`}</span>}
      </div>
      <ol className="ml-1.5 border-l border-slate-200">
        {view.timeline.map((t, i) => (
          <li key={t.at + t.text} className="relative pb-5 pl-5 last:pb-0">
            <span className={`absolute top-1.5 -left-[5px] size-2.5 rounded-full ring-4 ring-white ${i === last ? 'bg-brand' : 'bg-slate-300'}`} />
            <p className="text-xs text-slate-400">{dateTime(t.at)}</p>
            <p className={`text-sm ${i === last ? 'font-medium text-slate-900' : 'text-slate-700'}`}>{t.text}</p>
          </li>
        ))}
      </ol>
    </div>
  )
}

const resolutionLabel = (f: NonNullable<CustomerOrderView['findings']>[number]) =>
  f.notRepaired ? '不修' : f.resolution === 'replace' ? '換新' : '維修'

function ResultPanel({ view }: { view: CustomerOrderView }) {
  return (
    <div className="grid gap-6">
      <div className="grid gap-3">
        <h2 className="text-lg font-semibold text-slate-900">檢測結果</h2>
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
            {view.findings?.map((f) => (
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
      {view.newSerial && (
        <dl className="divide-y divide-slate-100 border-t border-slate-100">
          <Row label="新機序號">{view.newSerial}</Row>
        </dl>
      )}
      <div className="grid gap-2">
        <h2 className="text-lg font-semibold text-slate-900">報告</h2>
        <ul className="grid gap-2">
          {view.docs.map((d) => (
            <li key={d.name} className="flex items-center justify-between text-sm">
              <span className="text-slate-700">{d.name}</span>
              <span className="text-slate-400">{date(d.at)}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
