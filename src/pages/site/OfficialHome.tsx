import { Link } from '@tanstack/react-router'

// ponytail: 圖片先直接引用官網網址；官網檔名帶版本雜湊，改版後會失效，之後複製進 repo
const A = 'https://www.dragonflyuas.com.tw/vite/assets/'
const CMS = 'https://cms.dragonflyuas.com.tw/uploads/'

/** 深色版 logo（官網導覽列用），放在白底上 */
export const LOGO = `${A}logo_navbar-DUmC1L6p.svg`
/** 白色版 logo（官網頁尾用），放在深色底圖上 */
export const LOGO_WHITE = `${A}logo_footer-CPqa8nhQ.svg`

/** 官網首頁橫幅 */
const HERO = {
  desktop: `${CMS}Home_Page_BN_April_1200x628_cf7920cb57.webp`,
  mobile: `${CMS}Home_Page_BN_April_540x1080_d653002cb1.webp`,
}

const BLUE = '#0957C3'
const container = 'mx-auto max-w-[1080px] px-[8vw] lg:px-0'

// 復刻只做首頁：其他導覽項目不連出去
const MENU = ['Skydio', '無人機服務', '國產無人機', '國安應用服務', '無人機新知', '關於翔隆航太']

const OPERATION = [
  ['4+', '全臺分佈據點'],
  ['10+', '教練級專業飛手'],
  ['50+', '合格飛手（目標建置）'],
  ['30+', '各式飛行設備'],
  ['<24', '小時 快速出勤'],
]
const PROMISE = [
  ['24,000', '累計飛行趟次'],
  ['99.99%+', '任務達成率'],
  ['220+', '累計活動申請數量'],
  ['100%', '活動申請通過率'],
]
const DAAS = [
  {
    img: 'DaaS_1-DWkflj_u.webp',
    alt: '無人機任務前空域規劃示意圖',
    title: '飛行任務前 ─ 價格透明',
    sub: '精準規劃',
    text: ['基本方案價格計算器'],
  },
  {
    img: 'DaaS_2-C_B_kfr4.webp',
    alt: '無人機執行任務中提供即時影像',
    title: '飛行任務中 ─ 操作透明',
    sub: '全面掌控',
    text: ['網頁平台提供現場即時影像與資訊', '透過無人機即時影像與資訊得知目前任務執行情況'],
  },
  {
    img: 'DaaS_3-3VIZ_FCz.webp',
    alt: '無人機飛行任務結束後成果圖',
    title: '飛行任務後 ─ 紀錄透明',
    sub: '完整交付',
    text: ['資料圖台提供從任務開始到結束完整紀錄'],
  },
]
const SOAR = [
  ['soar_1-DXgdZZIs.webp', 'Skydio'],
  ['soar_2-JGOoL-jt.webp', '國產無人機'],
  ['soar_3-CKNwdHqb.webp', '飛行派遣'],
  ['soar_4-_2U412SS.webp', '國安應用服務'],
]
const PARTNERS = [
  '1-DGOGhPN7', '2-C0f8cMxI', '3-C7CqWvjo', '4-CPz92I0z', '5-Latf7mdw', '6-vpn1D8SI', '7-DN1bPeA5',
  '8-D_rLm6FC', '9-DkumBq6Q', '10-D0Lwx45u', '11-CCjJgDAS', '12-B7ucmhcr', '13-BAuz0IfU',
]

function Highlight({ className = 'h-7' }: { className?: string }) {
  return <span className={`block w-1 shrink-0 rounded bg-[#0957C3] ${className}`} />
}

export function SiteNav() {
  return (
    <div className="fixed inset-x-6 top-6 z-50 flex h-[72px] items-center justify-between rounded-xl border border-[#d9dfd9] bg-[#f9faf9]/50 px-6 shadow-[4px_4px_16px_#0000001f] backdrop-blur-[40px]">
      <Link to="/">
        <img src={LOGO} alt="Dragonfly UAS" className="h-7" />
      </Link>
      <nav className="flex items-center gap-4 text-sm font-semibold">
        {MENU.map((m) => (
          <span key={m} className="hidden h-12 cursor-default content-center rounded-3xl px-4 text-black lg:block">
            {m}
          </span>
        ))}
        <Link to="/support" className="h-12 content-center rounded-3xl px-4 text-black hover:text-[#052f78]">
          支援服務
        </Link>
        <span className="hidden cursor-default rounded-lg px-5 py-2.5 text-white lg:block" style={{ background: BLUE }}>
          聯絡我們
        </span>
      </nav>
    </div>
  )
}

export function OfficialHome() {
  return (
    <div className="bg-white text-black">
      <SiteNav />

      <picture>
        <source media="(max-width: 767px)" srcSet={HERO.mobile} />
        <img src={HERO.desktop} alt="2025 台灣無人機展活動資訊" className="block w-full" />
      </picture>

      <section
        className="flex min-h-[680px] items-center bg-cover bg-center text-center text-white"
        style={{ backgroundImage: `url(${A}key_information-KzFhdeHY.webp)` }}
      >
        <div className={container}>
          <h1 className="pb-[60px] text-[32px] leading-[46px] font-bold lg:text-[40px] lg:leading-[54px]">圖資採集的最佳夥伴 - 翔隆航太</h1>
          <p className="text-lg leading-[26px] lg:text-xl lg:leading-8">
            DaaS（ Drone as a Service ）無人機即是服務，讓企業即時、快速獲得無人機服務，免去自建機隊的負擔。
            <br />
            企業無需投入大量資金建置設備與基礎設施，只需採用DaaS服務，將資本支出轉為靈活的營運成本。
          </p>
        </div>
      </section>

      <img src={`${A}operation_statistics-xbVrucc0.webp`} alt="翔隆航太飛行人員於現場準備執行無人機任務" className="block w-full object-cover" />

      <section className="bg-[linear-gradient(180deg,#000_50%,#051d3e)] py-20">
        <div className={`${container} grid gap-[60px]`}>
          {(
            [
              ['飛行營運', OPERATION, 'lg:grid-cols-5'],
              ['服務承諾', PROMISE, 'lg:grid-cols-4'],
            ] as const
          ).map(([title, cards, cols]) => (
            <div key={title} className="grid gap-8">
              <h2 className="text-center text-2xl leading-[34px] font-bold text-white lg:text-[32px] lg:leading-[46px]">{title}</h2>
              <div className={`grid grid-cols-2 gap-4 ${cols}`}>
                {cards.map(([n, label]) => (
                  <div key={label} className="grid h-[98px] content-center gap-1 rounded-2xl bg-[#f5f7f5]/80 p-6 shadow-[0_4px_4px_#0000001f]">
                    <div className="text-[32px] leading-[40px] font-bold">{n}</div>
                    <div className="text-sm font-semibold">{label}</div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className={`${container} py-20`}>
        <div className="grid gap-10">
          <h2 className="text-[32px] leading-[46px] font-bold lg:text-[40px] lg:leading-[54px]">DaaS服務 資訊透明</h2>
          <p className="text-lg leading-[26px] lg:text-xl lg:leading-8">十年無人機專研，透過自研平台打造全程透明的飛行派遣，杜絕隱藏成本與延誤。</p>
        </div>
        <div className="grid gap-[60px] pt-[60px]">
          {DAAS.map((d, i) => (
            <div key={d.title} className="grid gap-6 md:grid-cols-2 md:gap-14">
              <img
                src={`${A}${d.img}`}
                alt={d.alt}
                className={`aspect-[512/362] w-full rounded-2xl object-cover ${i % 2 ? 'md:order-2' : ''}`}
              />
              <div className="grid content-center">
                <div className="flex gap-2 pb-6">
                  <Highlight />
                  <h3 className="text-xl leading-7 font-bold lg:text-2xl lg:leading-[34px]">{d.title}</h3>
                </div>
                <div className="grid gap-4">
                  <div className="font-semibold">{d.sub}</div>
                  <div className="leading-[26px]">
                    {d.text.map((t) => (
                      <p key={t}>{t}</p>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-[#f5f7f5]">
        <div className={`${container} grid gap-[60px] py-20 text-center`}>
          <h2 className="text-[32px] leading-[46px] font-bold lg:text-[40px] lg:leading-[54px]">翔隆航太的使命</h2>
          <p className="mx-auto max-w-[720px] text-lg leading-[26px] lg:text-xl lg:leading-8">成為您專屬的飛行團隊 提供高品質、高效率的無人機解決方案</p>
          <div className="mx-auto grid w-full max-w-[640px] grid-cols-2 gap-4 lg:gap-10">
            {SOAR.map(([img, label]) => (
              <div key={label} className="relative aspect-square overflow-hidden rounded-2xl transition-transform duration-300 hover:scale-110">
                <img src={`${A}${img}`} alt={label} className="absolute inset-0 h-full w-full object-cover" />
                <p className="absolute bottom-0 left-0 p-6 text-left text-base font-bold text-white lg:text-xl">{label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-[#e9eee9]">
        <div className={`${container} grid gap-6 pt-20 pb-[105px] text-center`}>
          <h2 className="text-[32px] leading-[46px] font-bold lg:text-[40px] lg:leading-[54px]">合作夥伴</h2>
          <p className="leading-[26px]">讓最了解無人機的專家團隊陪您一起成長</p>
          {/* ponytail: 官網是自動輪播，這裡排成靜態格線 */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-6">
            {PARTNERS.map((p) => (
              <img key={p} src={`${A}${p}.webp`} alt="合作夥伴 logo" className="h-14 w-auto" />
            ))}
          </div>
        </div>
      </section>

      <section className={`${container} grid gap-10 py-[95px] text-center`}>
        <div className="flex justify-center gap-2 font-bold">
          <Highlight className="h-[22px]" />
          翔隆航太
        </div>
        <h2 className="mx-auto max-w-[454px] text-2xl leading-[34px] font-semibold lg:text-[32px] lg:leading-[46px]">提供您最適合的飛行服務與方案</h2>
        <span className="mx-auto cursor-default rounded-lg px-5 py-2.5 text-sm font-semibold text-white" style={{ background: BLUE }}>
          聯絡我們
        </span>
      </section>

      <footer className="bg-[#0942a4] text-sm text-white">
        <div className="mx-auto grid max-w-[1320px] gap-[54px] px-5 pt-[60px] pb-5 lg:px-[60px]">
          <div className="grid gap-[54px] md:grid-cols-2 lg:grid-cols-4">
            <div className="grid max-w-[320px] gap-6 text-base">
              <img src={LOGO_WHITE} alt="Dragonfly UAS" />
              <p>做你資料蒐集最好的夥伴-翔隆航太</p>
              <div className="flex gap-5">
                {['facebook-hZc_LfEY', 'ig_footer-Cs0XxAm1', 'linkedin-BTxHmhqF'].map((i) => (
                  <img key={i} src={`${A}${i}.svg`} alt="" className="w-8" />
                ))}
              </div>
            </div>
            <FooterMenu title="無人機與派遣服務" items={['Skydio', '無人機服務', '國產無人機', '國安應用服務']} />
            <FooterMenu title="聯絡資訊" items={['聯絡我們', '關於翔隆航太', '無人機新知']} />
            <div className="grid h-fit gap-5">
              <div className="font-bold">與我聯絡</div>
              {(
                [
                  ['Location_footer-CWPuCIEG', '248022 新北市新莊區五權一路1號5樓之4'],
                  ['Call_footer-CGbNNcoD', '886-2-2718-3421'],
                  ['Fax_footer-BgGA35-6', '886-2-2718-3422'],
                  ['Mail_footer-1Imo5tV4', 'service@dragonflyuas.com.tw'],
                ] as const
              ).map(([icon, text]) => (
                <div key={icon} className="grid grid-cols-[24px_1fr] gap-4">
                  <img src={`${A}${icon}.svg`} alt="" />
                  <span>{text}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="grid gap-5 border-t border-white pt-5 text-xs font-semibold md:grid-cols-3">
            <span>EN</span>
            <span className="text-center font-normal">© 2025 All right reserved. DragonFly UAS.</span>
            <span className="md:text-right">Privacy Policy</span>
          </div>
        </div>
      </footer>
    </div>
  )
}

function FooterMenu({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="grid h-fit gap-5">
      <div className="font-bold">{title}</div>
      {items.map((i) => (
        <span key={i}>{i}</span>
      ))}
    </div>
  )
}
