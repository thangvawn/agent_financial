/**
 * Single source of truth for Northstar product domains.
 * Keep route aliases for backward compatibility.
 */
export const PRODUCT_DOMAINS = [
  {
    id: 'home',
    label: 'Home',
    short: 'Giới thiệu tổng quan',
    view: 'home',
    routes: ['/', '/home', '/dashboard'],
    featurePath: 'features/home',
    coreWedge: true,
  },
  {
    id: 'learn_hub',
    label: 'Learn Hub',
    mobileLabel: 'Học',
    short: 'Video, sách & tài liệu',
    view: 'learning',
    routes: ['/learn', '/learning'],
    featurePath: 'features/learn-hub',
    navAction: 'openLearning',
    coreWedge: true,
  },
  {
    id: 'bctc',
    label: 'BCTC',
    mobileLabel: 'BCTC',
    short: 'Phân tích báo cáo TC',
    view: 'guided_investing',
    routes: ['/bctc', '/guided-investing'],
    featurePath: 'features/bctc',
    navAction: 'openGuidedInvesting',
    coreWedge: true,
  },
  {
    id: 'market_portfolio',
    label: 'Thị trường (VN30)',
    mobileLabel: 'Thị trường',
    short: 'Ngữ cảnh VN30 & danh mục',
    view: 'global_terminal',
    routes: ['/markets', '/market', '/portfolio', '/global-terminal'],
    featurePath: 'features/market-portfolio',
    navAction: 'openGlobalTerminal',
    coreWedge: true,
  },
  {
    id: 'news',
    label: 'News',
    mobileLabel: 'Tin tức',
    short: 'Tin tức & sàng lọc',
    view: 'news',
    routes: ['/news', '/news-desk'],
    featurePath: 'features/news',
    navAction: 'openNews',
    coreWedge: false,
  },
  {
    id: 'simulation_lab',
    label: 'Simulation Lab',
    mobileLabel: 'Mô phỏng',
    short: 'Backtest & thực hành',
    view: 'pro_lab',
    routes: ['/simulation-lab', '/simulations', '/pro-lab'],
    featurePath: 'features/simulation-lab',
    navAction: 'openProLab',
    coreWedge: false,
  },
]

export const NAV_FLOW = PRODUCT_DOMAINS.filter((domain) => domain.navAction)
export const CORE_NAV_FLOW = NAV_FLOW.filter((domain) => domain.coreWedge)
export const EXTENDED_NAV_FLOW = NAV_FLOW.filter((domain) => !domain.coreWedge)
