import { useCallback, useMemo, useState } from 'react'
import { finiteNum } from '../../utils/terminalFormatters'
import {
  buildOrderBookDepth,
  formatSidebarPrice,
  formatSidebarVol,
  getDomPriceClass,
} from './VnOrderBookHelpers'

export function VnSidebarOrderBook({ quote, price, chgPct, onOpenDomTab }) {
  const [viewMode, setViewMode] = useState('split')
  const refPrice = finiteNum(quote?.ref_price ?? quote?.tc)
  const ceiling = finiteNum(quote?.ceiling ?? quote?.tran)
  const floor = finiteNum(quote?.floor ?? quote?.san)
  const matchPrice = finiteNum(quote?.price ?? quote?.match_price ?? price)
  const matchVol = finiteNum(quote?.match_vol)
  const pctChange = finiteNum(chgPct ?? quote?.change_pct ?? quote?.changePct)

  const getPriceClass = useCallback(
    (val) => getDomPriceClass(val, refPrice, ceiling, floor),
    [refPrice, ceiling, floor],
  )

  const { bids, asks, hasDepth, showImbalance, totalBidVol, totalAskVol, bidRatio, askRatio } = useMemo(
    () => buildOrderBookDepth(quote, getPriceClass),
    [quote, getPriceClass],
  )

  const foreignBuy = Number(quote?.foreign_buy_volume ?? quote?.foreign_buy ?? 0)
  const foreignSell = Number(quote?.foreign_sell_volume ?? quote?.foreign_sell ?? 0)
  const foreignNet = foreignBuy - foreignSell
  const matchColorCls = getPriceClass(matchPrice)

  const matchStrip = (compact = false) => (
    <div className={`gt-dom-match-strip ${compact ? 'is-compact' : ''}`}>
      <div className="gt-dom-match-left">
        <span className="gt-dom-match-tag">Khớp:</span>
        <strong className={`gt-dom-match-price ${matchColorCls}`}>{formatSidebarPrice(matchPrice)}</strong>
        {pctChange !== null ? (
          <span className={`gt-dom-match-chg ${pctChange >= 0 ? 'gt-dom-up' : 'gt-dom-down'}`}>
            {!compact ? `${pctChange >= 0 ? '▲' : '▼'} ` : ''}{pctChange >= 0 ? '+' : ''}{pctChange.toFixed(2)}%
          </span>
        ) : null}
      </div>
      <div className="gt-dom-match-right">
        {compact ? (
          <span className="gt-dom-match-vol">KL: {formatSidebarVol(matchVol, matchVol !== null)}</span>
        ) : (
          <>
            <span>KL:</span>
            <strong className="gt-dom-match-vol">{formatSidebarVol(matchVol, hasDepth ? matchVol !== null : true)}</strong>
          </>
        )}
      </div>
    </div>
  )

  return (
    <div className="gt-detail-card">
      <div className="gt-sidebar-dom">
        <div className="gt-dom-header">
          <div className="gt-dom-header-left">
            <span className="gt-dom-live-dot" />
            <h3 className="gt-dom-title">Sổ lệnh (DOM)</h3>
          </div>
          <div className="gt-dom-header-right">
            <div className="gt-dom-view-toggle">
              <button type="button" className={`gt-dom-toggle-btn ${viewMode === 'split' ? 'is-active' : ''}`} onClick={() => setViewMode('split')} title="Bảng 2 cột (Mua | Bán)">2 Cột</button>
              <button type="button" className={`gt-dom-toggle-btn ${viewMode === 'stacked' ? 'is-active' : ''}`} onClick={() => setViewMode('stacked')} title="Sổ dọc DOM ladder">Dọc</button>
            </div>
            {onOpenDomTab && (
              <button type="button" className="gt-dom-expand-btn" onClick={onOpenDomTab} title="Mở rộng tab Sổ lệnh DOM">Mở rộng →</button>
            )}
          </div>
        </div>

        <div className="gt-dom-limits-bar">
          <span className="gt-dom-limit-pill is-ceiling" title="Giá trần">Trần {formatSidebarPrice(ceiling)}</span>
          <span className="gt-dom-limit-pill is-ref" title="Giá tham chiếu">TC {formatSidebarPrice(refPrice)}</span>
          <span className="gt-dom-limit-pill is-floor" title="Giá sàn">Sàn {formatSidebarPrice(floor)}</span>
        </div>

        {!hasDepth ? (
          <>
            {matchStrip(false)}
            <div className="gt-dom-empty" style={{ padding: '10px 6px', textAlign: 'center', fontSize: '11px', color: 'var(--ink-muted)' }}>
              Chưa có dữ liệu độ sâu
            </div>
          </>
        ) : viewMode === 'split' ? (
          <>
            <div className="gt-dom-split-grid">
              <div className="gt-dom-col">
                <div className="gt-dom-col-header is-bid">
                  <span>MUA</span>
                  <span className="gt-dom-col-subvol">{formatSidebarVol(totalBidVol, totalBidVol !== null)}</span>
                </div>
                {bids.map((bid) => (
                  <div key={`split-bid-${bid.level}`} className="gt-dom-row">
                    <div className="gt-dom-fill is-bid" style={{ width: `${bid.fillPct}%` }} />
                    <span className="gt-dom-step-tag">{bid.label}</span>
                    <span className={`gt-dom-price ${bid.colorCls}`}>{formatSidebarPrice(bid.price)}</span>
                    <span className="gt-dom-vol">{formatSidebarVol(bid.vol, bid.vol !== null)}</span>
                  </div>
                ))}
              </div>
              <div className="gt-dom-col">
                <div className="gt-dom-col-header is-ask">
                  <span>BÁN</span>
                  <span className="gt-dom-col-subvol">{formatSidebarVol(totalAskVol, totalAskVol !== null)}</span>
                </div>
                {asks.map((ask) => (
                  <div key={`split-ask-${ask.level}`} className="gt-dom-row">
                    <div className="gt-dom-fill is-ask" style={{ width: `${ask.fillPct}%` }} />
                    <span className="gt-dom-step-tag">{ask.label}</span>
                    <span className={`gt-dom-price ${ask.colorCls}`}>{formatSidebarPrice(ask.price)}</span>
                    <span className="gt-dom-vol">{formatSidebarVol(ask.vol, ask.vol !== null)}</span>
                  </div>
                ))}
              </div>
            </div>
            {matchStrip(false)}
          </>
        ) : (
          <div className="gt-dom-stacked">
            <div className="gt-dom-stacked-header">
              <span>BƯỚC</span><span>GIÁ</span><span style={{ textAlign: 'right' }}>KHỐI LƯỢNG</span>
            </div>
            {[...asks].reverse().map((ask) => (
              <div key={`stacked-ask-${ask.level}`} className="gt-dom-row">
                <div className="gt-dom-fill is-ask" style={{ width: `${ask.fillPct}%` }} />
                <span className="gt-dom-step-tag gt-dom-down">{ask.label}</span>
                <span className={`gt-dom-price ${ask.colorCls}`}>{formatSidebarPrice(ask.price)}</span>
                <span className="gt-dom-vol">{formatSidebarVol(ask.vol, ask.vol !== null)}</span>
              </div>
            ))}
            {matchStrip(true)}
            {bids.map((bid) => (
              <div key={`stacked-bid-${bid.level}`} className="gt-dom-row">
                <div className="gt-dom-fill is-bid" style={{ width: `${bid.fillPct}%` }} />
                <span className="gt-dom-step-tag gt-dom-up">{bid.label}</span>
                <span className={`gt-dom-price ${bid.colorCls}`}>{formatSidebarPrice(bid.price)}</span>
                <span className="gt-dom-vol">{formatSidebarVol(bid.vol, bid.vol !== null)}</span>
              </div>
            ))}
          </div>
        )}

        {showImbalance ? (
          <div className="gt-dom-imbalance">
            <div className="gt-dom-imbalance-header">
              <span className="gt-dom-up">Cầu (Mua): {bidRatio}%</span>
              <span className="gt-dom-down">Cung (Bán): {askRatio}%</span>
            </div>
            <div className="gt-dom-imbalance-track">
              <div className="gt-dom-imbalance-bar is-bid" style={{ width: `${bidRatio}%` }} />
              <div className="gt-dom-imbalance-bar is-ask" style={{ width: `${askRatio}%` }} />
            </div>
          </div>
        ) : null}

        {(foreignBuy > 0 || foreignSell > 0) && (
          <div className="gt-dom-foreign">
            <span className="gt-dom-foreign-label">Khối ngoại:</span>
            <span className="gt-dom-up" title="Khối ngoại mua">M: {formatSidebarVol(foreignBuy)}</span>
            <span className="gt-dom-down" title="Khối ngoại bán">B: {formatSidebarVol(foreignSell)}</span>
            <span className={foreignNet >= 0 ? 'gt-dom-up' : 'gt-dom-down'} title="Khối ngoại mua ròng">
              Ròng: {foreignNet >= 0 ? '+' : ''}{formatSidebarVol(foreignNet)}
            </span>
          </div>
        )}
      </div>
    </div>
  )
}

