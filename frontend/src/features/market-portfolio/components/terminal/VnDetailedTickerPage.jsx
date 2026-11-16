import { useEffect, useMemo, useState } from 'react'
import { Maximize2, Minimize2 } from 'lucide-react'
import { fetchFinancialCockpit } from '../../../bctc/services/financialsApi'
import { fetchNewsFeed } from '../../../news/services/newsApi'
import VnOrderBookWidget from '../../pages/VnOrderBookWidget'
import { fetchMpCompanyProfile, fetchMpCompanyShareholders } from '../../services'
import { finiteNum, formatChange, formatPrice, formatSigned, formatVnMarketCap } from '../../utils/terminalFormatters'
import InstrumentChart from './InstrumentChart'
import { VnTickerFinancialOverview, VnTickerFinancialStatementTab } from './VnTickerFinancialTab'
import { VnTickerNewsTab, VnTickerProfileTab, VnTickerShareholdersTab } from './VnTickerProfileTabs'
import VnTickerStatsRail from './VnTickerStatsRail'

export function VnDetailedTickerPage({
  symbol, onBack, quote, history, historyLoading, historyError,
  presetId, onPresetChange, onRetryHistory, isFullscreen, onToggleFullscreen,
}) {
  const matchedHistory = useMemo(() => (
    history && (!history.symbol || String(history.symbol).toUpperCase() === String(symbol || '').toUpperCase())
      ? history
      : null
  ), [history, symbol])
  const points = useMemo(() => matchedHistory?.points || [], [matchedHistory])
  const lastPoint = points[points.length - 1]
  const price = finiteNum(quote?.price) ?? finiteNum(lastPoint?.price ?? lastPoint?.close)
  const chgPct = finiteNum(quote?.change_pct ?? quote?.changePct) ?? finiteNum(lastPoint?.change_pct)
  const chgAbs = finiteNum(quote?.change) ?? (price !== null && chgPct !== null ? (price * chgPct) / 100 : null)
  const positive = chgPct === null || chgPct >= 0

  const validTimedPoints = useMemo(() => (
    points
      .map((p) => ({ time: p?.date ? new Date(p.date).getTime() : NaN, val: finiteNum(p?.price ?? p?.close) }))
      .filter((p) => Number.isFinite(p.time) && p.val !== null && p.val > 0)
      .sort((a, b) => a.time - b.time)
  ), [points])

  const historySpanDays = validTimedPoints.length >= 2
    ? (validTimedPoints[validTimedPoints.length - 1].time - validTimedPoints[0].time) / 86_400_000
    : 0
  const has52WeekRange = historySpanDays >= 300 && validTimedPoints.length >= 2
  const prices52 = has52WeekRange ? validTimedPoints.map((p) => p.val) : []
  const low52 = prices52.length ? Math.min(...prices52) : null
  const high52 = prices52.length ? Math.max(...prices52) : null
  const pct52 = low52 !== null && high52 !== null && price !== null ? ((price - low52) / (high52 - low52 || 1)) * 100 : 50

  const todayLow = finiteNum(quote?.low)
  const todayHigh = finiteNum(quote?.high)
  const todayPct = todayLow !== null && todayHigh !== null && price !== null ? ((price - todayLow) / (todayHigh - todayLow || 1)) * 100 : 50

  const getPeriodChange = (days) => {
    if (validTimedPoints.length < 2) return null
    const latest = validTimedPoints[validTimedPoints.length - 1]
    const spanDays = (latest.time - validTimedPoints[0].time) / 86_400_000
    if (spanDays < days * 0.8) return null
    const targetTime = latest.time - days * 86_400_000
    const closest = validTimedPoints.reduce((prev, curr) =>
      Math.abs(curr.time - targetTime) < Math.abs(prev.time - targetTime) ? curr : prev,
    )
    return closest.val ? ((latest.val - closest.val) / closest.val) * 100 : null
  }

  const [activeSubTab, setActiveSubTab] = useState('Tổng quan')
  const [detailState, setDetailState] = useState({
    symbol: '', profile: null, shareholders: null, news: [], cockpit: null,
    loading: { profile: false, shareholders: false, news: false, cockpit: false },
  })

  useEffect(() => {
    if (!symbol) return undefined
    let cancelled = false
    const controller = new AbortController()
    async function loadData() {
      await Promise.resolve()
      if (cancelled) return
      setDetailState({
        symbol, profile: null, shareholders: null, news: [], cockpit: null,
        loading: { profile: true, shareholders: true, news: true, cockpit: true },
      })
      const patchDetail = (patch, loadingKey) => {
        if (cancelled) return
        setDetailState((prev) => {
          const base = prev.symbol === symbol ? prev : {
            symbol, profile: null, shareholders: null, news: [], cockpit: null,
            loading: { profile: true, shareholders: true, news: true, cockpit: true },
          }
          return { ...base, ...patch, loading: { ...base.loading, [loadingKey]: false } }
        })
      }
      await Promise.allSettled([
        fetchMpCompanyProfile(symbol, { signal: controller.signal }).then((d) => patchDetail({ profile: d }, 'profile')).catch(() => patchDetail({}, 'profile')),
        fetchMpCompanyShareholders(symbol, { signal: controller.signal }).then((d) => patchDetail({ shareholders: d }, 'shareholders')).catch(() => patchDetail({}, 'shareholders')),
        fetchNewsFeed({ q: symbol, limit: 10, signal: controller.signal }).then((d) => patchDetail(d?.items ? { news: d.items } : {}, 'news')).catch(() => patchDetail({}, 'news')),
        fetchFinancialCockpit(symbol, { signal: controller.signal }).then((d) => patchDetail({ cockpit: d }, 'cockpit')).catch(() => patchDetail({}, 'cockpit')),
      ])
    }
    loadData()
    return () => {
      cancelled = true
      controller.abort()
    }
  }, [symbol])

  const isSame = detailState.symbol === symbol
  const profile = isSame ? detailState.profile : null
  const shareholders = isSame ? detailState.shareholders : null
  const news = isSame ? detailState.news : []
  const cockpit = isSame ? detailState.cockpit : null
  const loadingState = isSame ? detailState.loading : { profile: false, shareholders: false, news: false, cockpit: false }

  const finPoints = useMemo(() => (
    (cockpit?.charts?.revenue_income_trend?.points || []).map((p) => ({
      year: p.period, rev: (p.revenue || 0) / 1e12, prof: (p.net_profit || p.net_income || 0) / 1e12,
    })).slice(-5)
  ), [cockpit])

  const perfPoints = useMemo(() => (
    (cockpit?.charts?.revenue_income_trend?.points || []).map((p) => {
      const rev = p.revenue || 0
      const prof = p.net_profit || p.net_income || 0
      return { year: p.period, val: Number((rev ? (prof / rev) * 100 : 0).toFixed(1)) }
    }).slice(-5)
  ), [cockpit])

  const marketCapText = profile?.outstanding_shares && price !== null
    ? Math.round((price * Number(profile.outstanding_shares)) / 1e9).toLocaleString('vi-VN')
    : finiteNum(quote?.market_cap) !== null
      ? formatVnMarketCap(quote.market_cap)
      : '—'

  return (
    <div className="gt-ticker-detail-layout" aria-busy={loadingState.profile}>
      <div className="gt-detail-back-bar">
        <button type="button" className="gt-detail-back-btn" onClick={onBack}>← Quay lại bảng giá</button>
        {onToggleFullscreen ? (
          <button type="button" className="gt-detail-fullscreen-btn" onClick={onToggleFullscreen} title={isFullscreen ? 'Thu nhỏ tab (ESC)' : 'Toàn màn hình tab'}>
            {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            <span>{isFullscreen ? 'Thu nhỏ' : 'Toàn màn hình'}</span>
          </button>
        ) : null}
      </div>

      <div className="gt-detail-grid">
        <VnTickerStatsRail
          todayLow={todayLow} todayHigh={todayHigh} todayPct={todayPct}
          has52WeekRange={has52WeekRange} low52={low52} high52={high52} pct52={pct52}
          chg1w={getPeriodChange(7)} chg1m={getPeriodChange(30)} chg1y={getPeriodChange(365)}
          foreignRoomVal={finiteNum(quote?.foreign_room_pct ?? quote?.foreign_room)}
          refPriceVal={finiteNum(quote?.ref_price ?? quote?.tc)} openPriceVal={finiteNum(quote?.open)}
          volumeVal={finiteNum(quote?.volume)} valueVal={finiteNum(quote?.value)}
          marketCapText={marketCapText} quote={quote} price={price} chgPct={chgPct}
          onOpenDomTab={() => setActiveSubTab('Sổ lệnh (DOM)')}
        />

        <main className="gt-ticker-center-main">
          <div className="gt-detail-hero">
            <div className="gt-hero-meta">
              <h2 className={positive ? 'is-pos gt-px-up' : 'is-neg gt-px-dn'}>{symbol}</h2>
              {(quote?.exchange || profile?.exchange) ? <span className="gt-hero-exchange">{quote?.exchange || profile?.exchange}</span> : null}
              <p>{profile?.name || quote?.name || symbol}</p>
            </div>
            <div className="gt-hero-price-summary">
              <span className={`gt-hero-price-large ${positive ? 'is-pos gt-px-up' : 'is-neg gt-px-dn'}`}>{formatPrice(price)}</span>
              <div className={`gt-hero-price-chg-pill ${positive ? 'is-pos' : 'is-neg'}`}>
                <span>{formatChange(chgPct)}</span><span>{formatSigned(chgAbs)}</span>
              </div>
            </div>
          </div>

          <div className="gt-ticker-sub-tabs">
            {['Tổng quan', 'Sổ lệnh (DOM)', 'Tin tức', 'Hồ sơ', 'Cổ đông', 'Tài chính'].map((t) => (
              <button key={t} type="button" className={`gt-ticker-sub-tab ${t === activeSubTab ? 'is-active' : ''}`} onClick={() => setActiveSubTab(t)}>{t}</button>
            ))}
          </div>

          {activeSubTab === 'Tổng quan' && (
            <>
              <InstrumentChart symbol={symbol} history={matchedHistory} loading={historyLoading} error={historyError} presetId={presetId} onPresetChange={onPresetChange} onRetry={onRetryHistory} />
              <VnTickerFinancialOverview finPoints={finPoints} perfPoints={perfPoints} loadingCockpit={loadingState.cockpit} />
            </>
          )}
          {activeSubTab === 'Sổ lệnh (DOM)' && <div className="gt-ticker-orderbook-tab" style={{ marginTop: '12px' }}><VnOrderBookWidget quote={quote} symbol={symbol} /></div>}
          {activeSubTab === 'Tin tức' && <VnTickerNewsTab loadingNews={loadingState.news} news={news} />}
          {activeSubTab === 'Hồ sơ' && <VnTickerProfileTab profile={profile} />}
          {activeSubTab === 'Cổ đông' && <VnTickerShareholdersTab loadingShareholders={loadingState.shareholders} shareholders={shareholders} />}
          {activeSubTab === 'Tài chính' && <VnTickerFinancialStatementTab cockpit={cockpit} loadingCockpit={loadingState.cockpit} />}
        </main>
      </div>
    </div>
  )
}

