/**
 * 示範報告頁：prototype 沒有真的報告檔，用保修單的資料排一份可以列印、存成 PDF 的報告。
 * 正式版改成下載保修團隊上傳的檔案。
 */
import { Link, Navigate, useParams, useSearch } from '@tanstack/react-router'
import { isVerified, useCustomerOrder } from '../../data/customer-api.ts'
import { date, itemOf, Row } from '../../ui.tsx'
import { LOGO } from '../site/OfficialHome.tsx'
import { FindingsTable } from './Order.tsx'

export function SupportReport() {
  const { orderNo = '' } = useParams({ strict: false })
  const { doc, demo } = useSearch({ strict: false })
  const view = useCustomerOrder(orderNo)
  if (!demo && !isVerified(orderNo)) return <Navigate to="/support" search={{ orderNo }} replace />
  const d = view?.docs.find((x) => x.name === doc)
  if (!view || !d) return <p className="card mx-auto mt-10 max-w-md text-center text-slate-700">查不到這份報告。</p>
  const at = (key: string) => view.progress.find((n) => n.key === key)?.at
  const repair = d.name === '維修報告'
  const received = at('received')
  // 全部不修的單，「維修」節點是登記不修的時間，不是維修完成
  const repaired = view.findings?.every((f) => f.notRepaired) ? undefined : at('repaired')

  return (
    <div className="min-h-screen bg-slate-100 px-4 py-6 print:bg-white print:p-0">
      <div className="mx-auto mb-4 flex max-w-3xl items-center justify-between print:hidden">
        <Link to="/support/orders/$orderNo" params={{ orderNo }} search={{ demo }} hash="result" className="btn">
          ← 回保修單
        </Link>
        {/* 用瀏覽器的列印對話框存成 PDF，不另外裝產生 PDF 的套件 */}
        <button type="button" className="btn btn-primary" onClick={() => window.print()}>
          存成 PDF
        </button>
      </div>
      <article className="mx-auto grid max-w-3xl gap-8 bg-white p-8 shadow-sm sm:p-10 print:shadow-none">
        <header className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <img src={LOGO} alt="Dragonfly UAS" className="h-8" />
          <div className="text-right">
            <h1 className="text-xl font-bold text-slate-900">{d.name}</h1>
            <p className="text-sm text-slate-500">{date(d.at)}</p>
          </div>
        </header>
        <dl className="divide-y divide-slate-100">
          <Row label="保修單號">{view.orderNo}</Row>
          <Row label="組織">{view.org}</Row>
          <Row label="送修項目">{itemOf(view)}</Row>
          <Row label="序號">{view.info?.serial}</Row>
          {received && <Row label="收件日期">{date(received)}</Row>}
          {repair && repaired && <Row label="維修完成日期">{date(repaired)}</Row>}
          {repair && view.newSerial && <Row label="新機序號">{view.newSerial}</Row>}
        </dl>
        <section className="grid gap-3">
          <h2 className="font-semibold text-slate-900">檢測結果</h2>
          <FindingsTable findings={view.findings} />
        </section>
        <p className="text-xs text-slate-400">示範用報告：正式版由保修團隊上傳實際的報告檔案。</p>
      </article>
    </div>
  )
}
