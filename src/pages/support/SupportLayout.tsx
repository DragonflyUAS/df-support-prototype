import { Link, Outlet, useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { isVerified, logout, useAccount } from '../../data/customer-api.ts'

// ponytail: 正式版是子網域 support.dragonflyuas.com.tw，prototype 先用同一站的路徑
export function SupportLayout() {
  const navigate = useNavigate()
  // 用企業帳戶登入、或看得到這張保修單時才有登出；「請先登入」不顯示
  const { orderNo } = useParams({ strict: false })
  const { demo } = useSearch({ strict: false })
  const account = useAccount()
  const signedIn = !!account || (!!orderNo && (demo || isVerified(orderNo)))
  return (
    <div className="min-h-screen bg-[#f5f7f5] text-slate-800">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-4 px-4">
          <Link to="/" title="回官網">
            <img src="https://www.dragonflyuas.com.tw/vite/assets/logo_navbar-DUmC1L6p.svg" alt="Dragonfly UAS" className="h-7" />
          </Link>
          <span className="h-6 w-px bg-slate-200" />
          {/* 企業帳戶登入時連回申請歷史 */}
          <Link to={account ? '/support/orders' : '/support'} className="font-semibold text-slate-900">
            支援服務
          </Link>
          {signedIn && (
            <button
              type="button"
              // 沒有邊框的按鈕：內距讓點擊範圍夠大，hover 才出現底色
              className="ml-auto h-9 rounded-lg px-3 text-sm font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              onClick={() => {
                logout()
                navigate({ to: '/support' })
              }}
            >
              登出
            </button>
          )}
        </div>
      </header>
      <Outlet />
    </div>
  )
}
