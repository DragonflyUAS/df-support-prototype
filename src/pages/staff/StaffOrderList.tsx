import { Link } from '@tanstack/react-router'
import { useStaffOrders } from '../../data/staff-api.ts'
import { INTERNAL_STATUS_LABEL } from '../../domain/order.ts'
import { date } from '../../ui.tsx'

export function StaffOrderList() {
  const rows = useStaffOrders()
  return (
    <section className="card overflow-x-auto p-0">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-slate-200 text-slate-500">
          <tr>
            {['保修單號', '組織', '後台狀態', '客戶看到的', '待客戶處理', '建單'].map((h) => (
              <th key={h} className="px-4 py-3 font-normal">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map(({ order: o, view }) => (
            <tr key={o.orderNo} className="hover:bg-slate-50">
              <td className="px-4 py-3">
                <Link to="/staff/orders/$orderNo" params={{ orderNo: o.orderNo }} className="font-medium text-brand hover:underline">
                  {o.orderNo}
                </Link>
              </td>
              <td className="px-4 py-3 text-slate-700">{o.org}</td>
              <td className="px-4 py-3 text-slate-700">{INTERNAL_STATUS_LABEL[o.status]}</td>
              <td className="px-4 py-3 text-slate-700">{view.statusLabel}</td>
              <td className="px-4 py-3 text-slate-700">{view.blocks.flatMap((b) => (b.todo ? [b.todo] : [])).join('、') || '—'}</td>
              <td className="px-4 py-3 text-slate-500">{date(o.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
