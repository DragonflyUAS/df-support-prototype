import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createRootRoute, createRoute, createRouter, Outlet, RouterProvider } from '@tanstack/react-router'
import './index.css'
import { OfficialHome } from './pages/site/OfficialHome.tsx'
import { StaffLayout } from './pages/staff/StaffLayout.tsx'
import { StaffOrder } from './pages/staff/StaffOrder.tsx'
import { StaffOrderList } from './pages/staff/StaffOrderList.tsx'
import { DemoMail } from './pages/DemoMail.tsx'
import { DemoToolbar } from './pages/DemoToolbar.tsx'
import { StaffOrg, StaffOrgs } from './pages/staff/StaffOrgs.tsx'
import { StaffInbox } from './pages/staff/StaffInbox.tsx'
import { SupportHistory } from './pages/support/History.tsx'
import { SupportLogin } from './pages/support/Login.tsx'
import { SupportOrder } from './pages/support/Order.tsx'
import { SupportReport } from './pages/support/Report.tsx'
import { SupportLayout } from './pages/support/SupportLayout.tsx'

const rootRoute = createRootRoute({
  component: () => (
    <>
      <Outlet />
      <DemoToolbar />
    </>
  ),
})

const home = createRoute({ getParentRoute: () => rootRoute, path: '/', component: OfficialHome })

// 登入頁沒有頂部列（標題壓在底圖上），所以不放在支援服務的版面裡
const supportLogin = createRoute({
  getParentRoute: () => rootRoute,
  path: 'support',
  validateSearch: (s: Record<string, unknown>): { orderNo?: string } => ({ orderNo: typeof s.orderNo === 'string' ? s.orderNo : undefined }),
  component: SupportLogin,
})
// 報告頁要能整頁列印，不放在有頂部列的版面裡
const supportReport = createRoute({
  getParentRoute: () => rootRoute,
  path: 'support/orders/$orderNo/report',
  validateSearch: (s: Record<string, unknown>): { doc?: string; demo?: boolean } => ({
    doc: typeof s.doc === 'string' ? s.doc : undefined,
    demo: s.demo === true ? true : undefined,
  }),
  component: SupportReport,
})
// 前台的示範信箱，從示範工具另開
const demoMail = createRoute({ getParentRoute: () => rootRoute, path: 'mail', component: DemoMail })
const support = createRoute({ getParentRoute: () => rootRoute, id: 'support-pages', component: SupportLayout })
const supportRoutes = [
  createRoute({ getParentRoute: () => support, path: 'support/orders', component: SupportHistory }),
  createRoute({
    getParentRoute: () => support,
    path: 'support/orders/$orderNo',
    // demo：從後台「用客戶身分打開」時略過驗證，只有示範用
    validateSearch: (s: Record<string, unknown>): { demo?: boolean } => ({ demo: s.demo === true ? true : undefined }),
    component: SupportOrder,
  }),
]

const staff = createRoute({ getParentRoute: () => rootRoute, path: 'staff', component: StaffLayout })
const staffRoutes = [
  createRoute({ getParentRoute: () => staff, path: '/', component: StaffOrderList }),
  createRoute({ getParentRoute: () => staff, path: 'orders/$orderNo', component: StaffOrder }),
  createRoute({ getParentRoute: () => staff, path: 'orgs', component: StaffOrgs }),
  createRoute({ getParentRoute: () => staff, path: 'orgs/$orgId', component: StaffOrg }),
  createRoute({ getParentRoute: () => staff, path: 'inbox', component: StaffInbox }),
]

const router = createRouter({
  routeTree: rootRoute.addChildren([home, supportLogin, supportReport, demoMail, support.addChildren(supportRoutes), staff.addChildren(staffRoutes)]),
  // 網址不帶 #。GitHub Pages 是靜態主機，直接打開子路徑會找不到檔案，靠 build 時複製出的 404.html（就是 index.html）載入 app
  basepath: import.meta.env.BASE_URL,
  // 換頁時捲回頂端
  scrollRestoration: true,
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
