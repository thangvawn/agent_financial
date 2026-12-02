import { useState } from 'react'
import { formatVnd } from '../../../market-portfolio/pages/formatMoney'

import { paperStatus } from '../../utils/paperStatus'

const date = value => value ? new Date(value).toLocaleString('vi-VN') : '—'

export default function PaperLedger({ desk, ticker, onChoose, onSell, onOrderAction, busy }) {
  const [tab, setTab] = useState('positions')
  const positions = desk.portfolio.positions
  const entries = tab === 'pending' ? desk.pending : desk.history
  return <section id="paper-ledger-view" tabIndex={-1} className="paper-ledger">
    <div className="paper-ledger-tabs" role="group" aria-label="Sổ giao dịch">
      {[['positions', 'Vị thế', positions.length], ['pending', 'Lệnh chờ', desk.pending.length], ['history', 'Lịch sử lệnh', null]].map(([key,label,count]) =>
        <button type="button" key={key} aria-pressed={tab === key} onClick={() => setTab(key)}>{label}{count !== null && <small>{count}</small>}</button>)}
    </div>
    {tab === 'positions' ? !positions.length ? <p>Chưa có vị thế. Vị thế xuất hiện khi lệnh mua được khớp.</p> :
      <div className="paper-scroll"><table aria-label="Vị thế mô phỏng"><thead><tr>{['Mã','Số lượng','Giá vốn','Giá hiện tại','Lãi/lỗ chưa chốt',''].map((s,i)=><th key={i}>{s}</th>)}</tr></thead>
        <tbody>{positions.map(pos=><tr key={pos.symbol}><th>{pos.symbol}</th><td>{pos.quantity}</td><td>{formatVnd(pos.avg_cost)}</td><td>{formatVnd(pos.mark_price)}</td>
          <td className={pos.unrealized_pnl < 0 ? 'paper-loss' : ''}>{formatVnd(pos.unrealized_pnl)}</td><td>{ticker === pos.symbol ?
            <button type="button" onClick={()=>onSell(pos.quantity)} disabled={busy}>Bán vị thế</button> :
            <button type="button" onClick={()=>onChoose(pos.symbol)}>Xem {pos.symbol}</button>}</td></tr>)}</tbody></table></div>
      : !entries.length ? <p>{tab === 'pending' ? 'Không có lệnh đang chờ.' : 'Chưa có lệnh trong tài khoản mô phỏng.'}</p> :
        <><p>{tab === 'pending' ? 'Chọn Kiểm tra khớp để so giá giới hạn với bảng điện mới nhất. Lệnh chưa khớp không giữ trước tiền hoặc cổ phiếu.' : 'Tối đa 50 lệnh gần nhất · Giá tính bằng đồng/cp.'}</p>
          <div className="paper-scroll"><table aria-label={tab === 'pending' ? 'Các lệnh chờ' : 'Lịch sử giao dịch'}><thead><tr>
            {['Thời điểm đặt','Mã','Lệnh','Số lượng','Giá giới hạn','Giá khớp','Trạng thái',...(tab === 'pending' ? ['Thao tác'] : [])].map(s=><th key={s}>{s}</th>)}</tr></thead>
            <tbody>{entries.map(order=><tr key={order.order_id}><td>{date(order.created_at)}</td><th>{order.symbol}</th><td>{order.side === 'BUY' ? 'Mua' : 'Bán'} {order.order_type}</td>
              <td>{order.quantity}</td><td>{formatVnd(order.limit_price)}</td><td>{formatVnd(order.filled_price)}</td><td>{paperStatus(order.status)}</td>
              {tab === 'pending' && <td><button disabled={busy} type="button" onClick={()=>onOrderAction(order,'recheck')}>Kiểm tra khớp</button>
                <button disabled={busy} type="button" onClick={()=>onOrderAction(order,'cancel')}>Hủy lệnh</button></td>}</tr>)}</tbody></table></div></>}
  </section>
}
