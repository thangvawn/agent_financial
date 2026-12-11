/**
 * Thematic Folders taxonomy and data normalizer for Books & Research Papers.
 */

export const DOCUMENT_TYPES = [
  { id: 'all', label: 'Tất cả tài liệu', icon: 'Library' },
  { id: 'book', label: 'Sách và giáo trình', icon: 'BookOpen' },
  { id: 'paper', label: 'Bài nghiên cứu', icon: 'FileText' },
]

export const DOCUMENT_FOLDERS = [
  {
    id: 'all',
    label: 'Tất cả chủ đề',
    icon: 'Folder',
    badgeColor: 'neutral',
    description: 'Toàn bộ sách và công trình nghiên cứu',
    topics: [],
  },
  {
    id: 'macro_crisis',
    label: 'Vĩ mô & Khủng hoảng',
    icon: 'Globe',
    badgeColor: 'amber',
    description: 'Chu kỳ kinh tế, chính sách tiền tệ, nợ và khủng hoảng',
    topics: ['macroeconomics', 'inflation'],
    keywords: ['vĩ mô', 'macro', 'khủng hoảng', 'crisis', 'tiền tệ', 'nợ', 'cpi', 'lạm phát'],
  },
  {
    id: 'bctc_valuation',
    label: 'BCTC & Định giá',
    icon: 'BarChart3',
    badgeColor: 'blue',
    description: 'Báo cáo tài chính, chiết khấu DCF, bội số định giá',
    topics: ['financial_statements', 'valuation'],
    keywords: ['bctc', 'định giá', 'valuation', 'financial statement', 'dcf', 'báo cáo tài chính'],
  },
  {
    id: 'stocks_investing',
    label: 'Cổ phiếu & Đầu tư Giá trị',
    icon: 'TrendingUp',
    badgeColor: 'emerald',
    description: 'Chiến lược đầu tư, cổ phiếu tăng trưởng, TTCK Việt Nam',
    topics: ['stocks', 'vietnam_market'],
    keywords: ['cổ phiếu', 'chứng khoán', 'stock', 'đầu tư', 'invest', 'buffett', 'graham', 'lynch'],
  },
  {
    id: 'quant_risk',
    label: 'Định lượng & Rủi ro',
    icon: 'Cpu',
    badgeColor: 'purple',
    description: 'Factor investing, mô hình toán, tối ưu danh mục và rủi ro',
    topics: ['quantitative_finance', 'risk_management', 'portfolio_theory'],
    keywords: ['định lượng', 'quant', 'quanta', 'dsl', 'risk', 'rủi ro', 'portfolio', 'markowitz', 'factor', 'wasserstein'],
  },
  {
    id: 'technical_trading',
    label: 'PTKT & Giao dịch',
    icon: 'Activity',
    badgeColor: 'cyan',
    description: 'Hành động giá, nến khối lượng VPA/Wyckoff, hệ thống giao dịch',
    topics: ['technical_analysis'],
    keywords: ['kỹ thuật', 'technical', 'giao dịch', 'trading', 'vpa', 'livermore', 'wyckoff', 'nến'],
  },
  {
    id: 'bonds_debt',
    label: 'Trái phiếu & Lãi suất',
    icon: 'Landmark',
    badgeColor: 'indigo',
    description: 'Thị trường nợ, đường cong lợi suất và chính sách lãi suất',
    topics: ['bonds', 'banking_products', 'time_value_of_money'],
    keywords: ['trái phiếu', 'bond', 'lãi suất', 'yield', 'yield curve', 'ngân hàng'],
  },
  {
    id: 'derivatives',
    label: 'Phái sinh & Quyền chọn',
    icon: 'Layers',
    badgeColor: 'rose',
    description: 'Hợp đồng quyền chọn Call/Put, đồ thị Payoff và Hedging',
    topics: ['derivatives'],
    keywords: ['phái sinh', 'quyền chọn', 'option', 'derivatives', 'hedging', 'call', 'put'],
  },
  {
    id: 'behavioral',
    label: 'Tâm lý học Hành vi',
    icon: 'Brain',
    badgeColor: 'orange',
    description: 'Thiên kiến nhận thức, tâm lý bầy đàn và kỷ luật đầu tư',
    topics: ['behavioral_finance'],
    keywords: ['tâm lý', 'behavioral', 'hành vi', 'kahneman', 'housel', 'thiên kiến'],
  },
  {
    id: 'wealth_saving',
    label: 'Tài chính Cá nhân',
    icon: 'PiggyBank',
    badgeColor: 'teal',
    description: 'Quản lý thu chi, tích sản thụ động và quỹ ETF',
    topics: ['saving', 'budgeting', 'asset_classes', 'etfs_funds'],
    keywords: ['cá nhân', 'tiết kiệm', 'tích sản', 'saving', 'budget', 'lãi kép', 'etf'],
  },
]

function publicationDate(value) {
  if (!value) return ''
  const text = String(value)
  if (/^\d{4}$/.test(text)) return text
  if (/^\d{4}-(0[1-9]|1[0-2])$/.test(text)) return text.slice(5) + '/' + text.slice(0, 4)
  const date = new Date(text)
  if (!Number.isFinite(date.getTime())) return ''
  return date.toLocaleDateString('vi-VN', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'UTC' })
}

const SOURCE_LABELS = {
  arxiv: 'arXiv', openalex: 'OpenAlex', nber: 'NBER Working Paper',
  fed_feds: 'Federal Reserve (FEDS)', fed_ifdp: 'Federal Reserve (IFDP)', joss: 'JOSS',
}

export function normalizeDbPaper(row) {
  if (!row?.paper_id || !row.title) return null
  const authors = Array.isArray(row.authors) ? row.authors.filter(name => typeof name === 'string' && name.trim()) : []
  return {
    ...row,
    item_id: row.paper_id,
    type: 'paper',
    author: authors.join(', '),
    authors,
    date: publicationDate(row.published_at),
    source_label: row.source === 'arxiv' && row.category?.startsWith('q-fin')
      ? 'arXiv (q-fin)' : SOURCE_LABELS[row.source] || row.source || 'Bài nghiên cứu',
    topics: Array.isArray(row.topics) ? row.topics : [],
    summary: row.synopsis_vi || row.abstract || '',
    abstract: row.abstract || '',
    pdf_url: row.pdf_url || (/\.pdf(?:$|[?#])/i.test(row.url || '') ? row.url : null),
    translation_source: typeof row.translation_source === 'string' ? row.translation_source.trim() : '',
  }
}

export function paperTranslationLabel(paper) {
  return paper.translation_source ? 'Dịch trong Research Hub' : 'Tải PDF lên để dịch'
}

export function foldCatalogText(value) {
  return String(value || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
    .replaceAll('đ', 'd').replace(/[_\s]+/g, ' ').trim()
}

const TOPIC_KEYWORDS = {
  financial_statements: 'báo cáo tài chính', derivatives: 'quyền chọn hợp đồng tương lai phòng hộ',
  portfolio_theory: 'lý thuyết danh mục tối ưu hóa danh mục', behavioral_finance: 'tài chính hành vi',
  stocks: 'chứng khoán', vietnam_market: 'thị trường chứng khoán Việt Nam VN-Index VN30',
  bonds: 'lãi suất thu nhập cố định đường cong lợi suất', macroeconomics: 'chính sách tiền tệ',
  quantitative_finance: 'định lượng', etfs_funds: 'quỹ đầu tư',
}

export function matchesDocumentSearch(item, query) {
  const key = foldCatalogText(query)
  if (!key || item.discoveredFor?.includes(key)) return true
  const topics = (item.topics || []).flatMap(topic => [topic, formatTopicLabel(topic), TOPIC_KEYWORDS[topic]])
  const fields = [
    item.title, item.author, ...(item.authors || []), item.summary, item.abstract, item.category,
    item.source, item.source_label, item.external_id, item.doi, item.translation_source,
    item.url, item.published_at, item.synopsis_vi, ...topics,
  ]
  return fields.some(field => foldCatalogText(field).includes(key))
}

// A discovery may return an existing record for a second, differently worded query.
export function mergeDiscoveredPapers(previous, rawItems, query) {
  const papers = new Map(previous.map(paper => [paper.paper_id, paper]))
  const fresh = new Map()
  const key = foldCatalogText(query)
  for (const row of rawItems) {
    const paper = normalizeDbPaper(row)
    if (!paper) continue
    const existing = papers.get(paper.paper_id)
    const discoveredFor = [...new Set([...(existing?.discoveredFor || []), key])]
    fresh.set(paper.paper_id, { ...existing, ...paper, discoveredFor })
  }
  return [...fresh.values(), ...previous.filter(paper => !fresh.has(paper.paper_id))]
}

export function matchesFolder(item, folderId) {
  if (!folderId || folderId === 'all') return true
  const folder = DOCUMENT_FOLDERS.find((f) => f.id === folderId)
  if (!folder) return true

  const itemTopics = Array.isArray(item.topics) ? item.topics : [item.category].filter(Boolean)
  const hasTopicMatch = folder.topics.some((t) => itemTopics.includes(t))
  if (hasTopicMatch) return true

  const text = `${item.title || ''} ${item.summary || ''} ${item.abstract || ''}`.toLowerCase()
  return (folder.keywords || []).some((kw) => text.includes(kw))
}

const TOPIC_LABELS = {
  financial_statements: 'BCTC', valuation: 'Định giá', behavioral_finance: 'Tâm lý học hành vi',
  bonds: 'Trái phiếu', banking_products: 'Ngân hàng', time_value_of_money: 'Giá trị tiền tệ',
  derivatives: 'Phái sinh', portfolio_theory: 'Quản trị danh mục', risk_management: 'Quản trị rủi ro',
  quantitative_finance: 'Tài chính định lượng', technical_analysis: 'Phân tích kỹ thuật',
  macroeconomics: 'Kinh tế vĩ mô', inflation: 'Lạm phát', stocks: 'Cổ phiếu',
  vietnam_market: 'TTCK Việt Nam', saving: 'Tiết kiệm', budgeting: 'Quản lý chi tiêu',
  asset_classes: 'Lớp tài sản', etfs_funds: 'Quỹ ETF',
}

export function formatTopicLabel(topicId) {
  return TOPIC_LABELS[topicId] || String(topicId || '').replaceAll('_', ' ')
}
