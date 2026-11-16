export const TAB_CATEGORY = {
  dashboard: 'dashboard',
  markets: 'indices',
  indices: 'indices',
  vn_stocks: 'vn_stocks',
  crypto: 'crypto',
  commodities: 'commodities',
  fx: 'fx',
}

export const TAB_MAP = {
  market_overview: { view: 'vn_stocks', default_symbol: 'VNINDEX' },
  dashboard: { view: 'vn_stocks', default_symbol: 'FPT' },
  indices: { view: 'indices', default_symbol: 'VNINDEX' },
  fx: { view: 'fx', default_symbol: 'DXY' },
}

export const DEFAULT_TABS = [
  { id: 'dashboard', label: 'Dashboard', default_symbol: 'VNINDEX' },
  { id: 'vn_stocks', label: 'VN Stocks', default_symbol: 'FPT' },
  { id: 'markets', label: 'Indices', default_symbol: 'VNINDEX' },
]

export const PRIORITY = [
  'VNINDEX', 'VN30', 'HNXINDEX', 'UPCOMINDEX', 'SPX', 'NDX', 'XAU', 'BTC', 'ETH', 'FPT', 'VCB', 'MWG',
]

export const CHART_PRESETS = [
  { id: '1m', label: '1m', period: 'max', interval: '1m', desc: 'Nến 1 phút · Lịch sử tối đa' },
  { id: '5m', label: '5m', period: 'max', interval: '5m', desc: 'Nến 5 phút · Lịch sử tối đa' },
  { id: '15m', label: '15m', period: 'max', interval: '15m', desc: 'Nến 15 phút · Lịch sử tối đa' },
  { id: '30m', label: '30m', period: 'max', interval: '30m', desc: 'Nến 30 phút · Lịch sử tối đa' },
  { id: '1H', label: '1H', period: 'max', interval: '1h', desc: 'Nến 1 giờ · Lịch sử tối đa' },
  { id: '1D', label: '1D', period: 'max', interval: '1d', desc: 'Nến 1 ngày · Từ khi lên sàn đến hiện tại' },
  { id: '1W', label: '1W', period: 'max', interval: '1wk', desc: 'Nến 1 tuần · Từ khi lên sàn đến hiện tại' },
  { id: '1M', label: '1M', period: 'max', interval: '1mo', desc: 'Nến 1 tháng · Từ khi lên sàn đến hiện tại' },
]

export const DEFAULT_PRESET_ID = '1D'
export const MARKET_FAVORITES_KEY = 'northstar.market-favorites'
export const DEFAULT_GLOBAL_POLL_MS = 60_000
export const DEFAULT_VN_POLL_MS = 15_000
export const MIN_POLL_MS = 5_000

export const HISTORY_REFRESH_INTERVAL_MS = {
  '1m': 15_000,
  '5m': 30_000,
  '15m': 60_000,
  '30m': 120_000,
  '1H': 180_000,
  '1D': 300_000,
  '1W': 600_000,
  '1M': 900_000,
}

export const GLOBAL_SYMBOL_VIEWS = {
  SPX: 'indices', NDX: 'indices', RUT: 'indices', DJI: 'indices', NASDAQ: 'indices',
  DAX: 'indices', EUROSTOXX: 'indices', CAC40: 'indices', FTSE: 'indices', NIKKEI: 'indices',
  HANGSENG: 'indices', KOSPI: 'indices', ASX200: 'indices', TSX: 'indices', BOVESPA: 'indices',
  NIFTY50: 'indices', SSEC: 'indices',
  BTC: 'crypto', ETH: 'crypto', USDT: 'crypto', BNB: 'crypto', XRP: 'crypto', USDC: 'crypto',
  SOL: 'crypto', TRX: 'crypto', DOGE: 'crypto', LINK: 'crypto', ADA: 'crypto', XLM: 'crypto',
  NEAR: 'crypto', BCH: 'crypto', UNI: 'crypto', HBAR: 'crypto', LTC: 'crypto', AVAX: 'crypto',
  SUI: 'crypto', TON: 'crypto', CRO: 'crypto', SHIB: 'crypto', DOT: 'crypto', PEPE: 'crypto',
  ICP: 'crypto', ARB: 'crypto', FIL: 'crypto', APT: 'crypto', OP: 'crypto', MKR: 'crypto', INJ: 'crypto',
  XAU: 'commodities', SILVER: 'commodities', COPPER: 'commodities', PLATINUM: 'commodities',
  PALLADIUM: 'commodities', WTI: 'commodities', BRENT: 'commodities', NATGAS: 'commodities',
  CORN: 'commodities', WHEAT: 'commodities', SOYBEAN: 'commodities', SUGAR: 'commodities',
  COFFEE: 'commodities', COCOA: 'commodities', COTTON: 'commodities', HEATINGOIL: 'commodities',
  GASOLINE: 'commodities', OATS: 'commodities', RICE: 'commodities', LIVE_CATTLE: 'commodities',
  FEEDER_CATTLE: 'commodities', LEAN_HOGS: 'commodities', ORANGE_JUICE: 'commodities',
  DXY: 'fx', EURUSD: 'fx', USDJPY: 'fx', AUDUSD: 'fx', USDCNH: 'fx', GBPUSD: 'fx',
  USDCHF: 'fx', USDCAD: 'fx', NZDUSD: 'fx', USDHKD: 'fx', USDMXN: 'fx', USDTRY: 'fx',
  USDINR: 'fx', EURGBP: 'fx', EURJPY: 'fx',
}

export const INDEX_REGIONS = [
  { id: 'vietnam', label: 'Việt Nam', symbols: ['VNINDEX', 'VN30', 'HNXINDEX', 'UPCOMINDEX'] },
  { id: 'us', label: 'Mỹ', symbols: ['SPX', 'NDX', 'RUT', 'DJI', 'NASDAQ'] },
  { id: 'europe', label: 'Châu Âu', symbols: ['DAX', 'EUROSTOXX', 'CAC40', 'FTSE'] },
  { id: 'asia', label: 'Châu Á', symbols: ['NIKKEI', 'HANGSENG', 'KOSPI'] },
  { id: 'other', label: 'Toàn cầu', symbols: ['ASX200', 'TSX', 'BOVESPA', 'NIFTY50', 'SSEC'] },
]

export const VN_INDEX_FALLBACKS = [
  { symbol: 'VNINDEX', name: 'VN-Index', price: 1737.71, change: -11.59, change_pct: -0.663, focus: 'HOSE' },
  { symbol: 'VN30', name: 'VN30', price: 1875.99, change: -14.58, change_pct: -0.771, focus: 'VN30' },
  { symbol: 'HNXINDEX', name: 'HNX-Index', price: 266.75, change: -1.91, change_pct: -0.711, focus: 'HNX' },
  { symbol: 'UPCOMINDEX', name: 'UPCoM-Index', price: 125.93, change: -0.59, change_pct: -0.466, focus: 'UPCoM' },
]

