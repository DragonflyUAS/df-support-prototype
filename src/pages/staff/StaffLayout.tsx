import { Link, Outlet } from '@tanstack/react-router'

const nav = 'text-slate-300 hover:text-white'
const active = { className: 'font-semibold text-white' }

export function StaffLayout() {
  return (
    <div className="min-h-screen bg-slate-100 text-slate-800">
      <header className="bg-slate-900 text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3">
          <Link to="/staff" className="font-semibold">
            保修後台
          </Link>
          <nav className="flex gap-4 text-sm">
            <Link to="/staff" className={nav} activeProps={active} activeOptions={{ exact: true }}>
              保修單列表
            </Link>
            <Link to="/staff/new" className={nav} activeProps={active}>
              建立保修單
            </Link>
            <Link to="/staff/accounts" className={nav} activeProps={active}>
              企業帳戶
            </Link>
            <Link to="/staff/inbox" className={nav} activeProps={active}>
              示範信箱
            </Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl space-y-4 px-4 py-6">
        <Outlet />
      </main>
    </div>
  )
}
