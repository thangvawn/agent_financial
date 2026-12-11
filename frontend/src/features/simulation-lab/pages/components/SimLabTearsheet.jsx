import { useState } from 'react'
import BacktestPerformance from './BacktestPerformance'
import { reasonLabels } from '../../utils/backtestReport'

export default function SimLabTearsheet({ result, capital, onSelectTrade, initialSection = 'metrics' }) {
  const [section, setSection] = useState(initialSection)
  const [filterType, setFilterType] = useState('all')

  const {metrics, trades = []} = result || {}
  if (!metrics) {
    return (
      <div className="tearsheet-empty">
        <p>Chưa có dữ liệu kiểm thử. Hãy nhấn [F5] hoặc Chạy Backtest để xem Tearsheet.</p>
      </div>
    );
  }


  const filteredTrades = trades.filter((t) => {
    if (filterType === 'win') return (t.pnl || 0) > 0;
    if (filterType === 'tp') return t.exitReasons?.includes('take_profit');
    if (filterType === 'loss') return (t.pnl || 0) < 0;
    return true;
  });

  return (
    <div className="simlab-tearsheet">
      <nav className="paper-ledger-tabs" aria-label="Nội dung báo cáo">
        {[['metrics', 'Hiệu suất'], ['equity', 'Đường vốn'], ['trades', 'Nhật ký lệnh']].map(([id, label]) => (
          <button type="button" key={id} aria-pressed={section === id} onClick={() => setSection(id)}>{label}</button>
        ))}
      </nav>
      {section !== 'trades' && <BacktestPerformance result={result} capital={capital} chartOnly={section === 'equity'}/>}

      {section === 'trades' && <div className="tearsheet-trades-section">
        <div className="trades-toolbar">
          <h4>Nhật ký giao dịch ({trades.length} lệnh)</h4>
          <div className="filter-pills">
            <button
              type="button"
              className={filterType === 'all' ? 'active' : ''}
              onClick={() => setFilterType('all')}
            >
              Tất cả ({trades.length})
            </button>
            <button
              type="button"
              className={filterType === 'win' ? 'active' : ''}
              onClick={() => setFilterType('win')}
            >
              Lãi ({metrics.winningTrades || 0})
            </button>
            <button
              type="button"
              className={filterType === 'loss' ? 'active' : ''}
              onClick={() => setFilterType('loss')}
            >
              Lỗ ({trades.filter(t=>t.pnl<0).length})
            </button>
            {result.takeProfit && <button type="button" className={filterType==='tp'?'active':''} onClick={()=>setFilterType('tp')}>Chốt lời ({trades.filter(t=>t.exitReasons?.includes('take_profit')).length})</button>}
          </div>
        </div>

        <div className="trades-table-wrap">
          <table className="trades-table">
            <thead>
              <tr>
                <th>Lệnh</th>
                <th>Ngày mua</th>
                <th>Giá mua</th>
                <th>Ngày bán</th>
                <th>Giá bán</th>
                <th>Khối lượng</th>
                <th>Hiệu suất</th>
                <th>PnL (VNĐ)</th><th>Lý do thoát</th>
              </tr>
            </thead>
            <tbody>
              {filteredTrades.length === 0 ? (
                <tr>
                  <td colSpan="9" className="empty-row">
                    Không có lệnh nào thỏa mãn bộ lọc
                  </td>
                </tr>
              ) : (
                filteredTrades.map((t, idx) => {
                  const isWin = (t.pnl || 0) > 0;
                  return (
                    <tr key={idx} className={isWin ? 'win-row' : 'loss-row'}>
                      <td>{onSelectTrade ? <button type="button" className="pt-btn-ghost" onClick={()=>onSelectTrade?.(t)} title="Xem nến tín hiệu và nến khớp">#{t.id || idx + 1}</button> : '#' + (t.id || idx + 1)}</td>
                      <td>{typeof t.entryDate === 'number' ? new Date(t.entryDate * 1000).toISOString().slice(0,16).replace('T',' ') : t.entryDate}</td>
                      <td>{t.entryPrice?.toLocaleString('vi-VN')} đ</td>
                      <td>{typeof t.exitDate === 'number' ? new Date(t.exitDate * 1000).toISOString().slice(0,16).replace('T',' ') : t.exitDate || 'Đang giữ'}</td>
                      <td>{t.exitPrice ? `${t.exitPrice.toLocaleString('vi-VN')} đ` : '-'}</td>
                      <td>{t.volume?.toLocaleString('vi-VN')} cp</td>
                      <td className={isWin ? 'profit-text' : 'loss-text'}>
                        {isWin ? '+' : ''}{t.returnPct?.toFixed(2)}%
                      </td>
                      <td className={isWin ? 'profit-text' : 'loss-text'}>
                        {isWin ? '+' : ''}{t.pnl?.toLocaleString('vi-VN')} đ
                      </td>
                      <td title={t.exitRule}>{t.exitReasons?.map(reason=>reasonLabels[reason] || reason).join(' · ') || 'Chưa ghi nhận'}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>}
    </div>
  );
}
