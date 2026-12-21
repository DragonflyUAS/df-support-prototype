import { Link, Outlet } from '@tanstack/react-router'

// ponytail: 正式版是子網域 support.dragonflyuas.com.tw，prototype 先用同一站的路徑
export function SupportLayout() {
  return (
    <div className="min-h-screen bg-[#f5f7f5] text-slate-800">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-[72px] max-w-5xl items-center gap-4 px-4">
          <Link to="/" title="回官網">
            <img src="https://www.dragonflyuas.com.tw/vite/assets/logo_navbar-DUmC1L6p.svg" alt="Dragonfly UAS" className="h-7" />
          </Link>
          <span className="h-6 w-px bg-slate-200" />
          <Link to="/support" className="font-semibold text-slate-900">
            支援服務
          </Link>
        </div>
      </header>
      <Outlet />
    </div>
  )
}
