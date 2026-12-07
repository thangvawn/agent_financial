import { ema as emaSeries, rsi as rsiSeries } from '../utils/quantaIndicators.js'
import { compileStrategy } from '../utils/quantaStrategy.js'
import { DEFAULT_RULES, visualBacktestCode } from '../utils/quantaVisualBacktest.js'
import { authenticatedFetch } from '../../auth/services/sessionClient.js'

/** Calls backend Quant Copilot AI agent and falls back gracefully to deterministic local insight if offline. */
export function quantContext(payload) {
  const bars = (payload.bars || []).slice(-60).map((b) => ({
    open: b.open,
    high: b.high,
    low: b.low,
    close: b.close,
    volume: b.volume,
  }))

  return {...payload,bars}
}

export async function askQuantCopilot(sessionId, payload) {
  const {bars:compactBars}=quantContext(payload)
  try {
    const res = await authenticatedFetch(
      '/api/v1/public/agentic/quant-copilot',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, bars: compactBars }),
      },
      sessionId
    )
    if (res.ok) {
      const reply = await res.json()
      if (reply.suggested_dsl) {
        try {
          compileStrategy(reply.suggested_dsl, compactBars)
          for (const signal of ['rsi', 'ema']) {
            if (new RegExp('\\b' + signal + '\\b','i').test(payload.prompt) && !new RegExp('\\b' + signal + '\\s*\\(','i').test(reply.suggested_dsl))
              throw new Error('Sai chỉ báo')
          }
        } catch {
          return { source:reply.source, mode:'analysis', answer:'Mã đề xuất chưa vượt qua kiểm tra cú pháp hoặc chỉ báo yêu cầu. Hãy nêu lại điều kiện vào và thoát lệnh.' }
        }
      }
      return reply
    }
    if (res.status >= 400 && res.status < 500) {
      return { source:'request_error', answer:res.status === 401 ? 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.' : 'Máy chủ từ chối yêu cầu. Kiểm tra dữ liệu và thử lại.' }
    }
  } catch {
    // Fallback below keeps assistant usable even if network drops
  }

  return buildOfflineFallback(payload, compactBars)
}

export function buildOfflineFallback({ ticker, prompt = '', position, action_type: actionType }, bars) {
  const last = bars.at(-1)
  if (actionType === 'optimize') return { source:'quant_local', answer:'Cần kết nối model để sửa chiến lược hiện tại. Bạn có thể chạy nguyên bản trong Studio.' }
  if (actionType === 'strategy' || ((!actionType || actionType === 'analyze') && /(?:^|\s)(?:viết|tạo|sinh|lập|write|generate|create)\s+(?:(?:một|a|an)\s+)?(?:chiến lược|strategy|dsl|code)\b/i.test(prompt))) {
    const rsi = /rsi|quá bán/i.test(prompt), ema = /ema/i.test(prompt)
    if (rsi === ema) return {source:'quant_local', answer:'Mẫu ngoại tuyến hỗ trợ riêng RSI và EMA. Yêu cầu này cần model hoặc một quy tắc cụ thể hơn.'}
    return {
      source:'quant_local', mode:'strategy',
      answer:`Mẫu ${rsi ? 'RSI quá bán / quá mua' : 'giao cắt EMA'} cho ${ticker}. Kiểm tra các ngưỡng mẫu trước khi chạy.`,
      suggested_dsl:visualBacktestCode(rsi ? 'rsi_reversion' : 'ema_cross', DEFAULT_RULES),
    }
  }
  if (!last) {
    return { source: 'quant_local', mode: 'analysis', answer: `Chưa có dữ liệu nến cho ${ticker}.`, bullets: [] }
  }
  if (actionType !== 'order_idea') {
    const closes = bars.map(bar => bar.close)
    const value = rsiSeries(closes, 14).at(-1)
    const indicator = value == null ? 'RSI(14): cần tối thiểu 15 nến' : `RSI(14): ${Number(value.toFixed(1))}`
    let answer = `${ticker} · ${indicator}. Giá đóng cửa gần nhất: ${last.close.toLocaleString('vi-VN')} đ.`
    const periodText = prompt.match(/\bema\s*\(?\s*(\d{1,3})\b/i)?.[1]
    if (periodText) {
      const period = Number(periodText)
      answer += period > 0 && closes.length >= period
        ? ` EMA(${period}): ${emaSeries(closes, period).at(-1).toLocaleString('vi-VN', { maximumFractionDigits: 2 })} đ.`
        : ' Chưa đủ nến hoặc chu kỳ EMA chưa hợp lệ.'
    }
    return { source: 'quant_local', mode: 'analysis', answer, bullets: [], suggested_order: null, suggested_dsl: null }
  }
  const low30 = Math.min(...bars.slice(-30).map((b) => b.low))
  const high30 = Math.max(...bars.slice(-30).map((b) => b.high))
  const posNote = position ? `Đang giữ ${position.quantity} cp (giá vốn ${Math.round(position.avg_cost).toLocaleString('vi-VN')} đ).` : 'Chưa có vị thế.'
  return {
    source: 'quant_local',
    mode: 'order_idea',
    answer: `${ticker} đóng cửa ${Math.round(last.close).toLocaleString('vi-VN')} đ (biên độ 30 phiên: ${Math.round(low30).toLocaleString('vi-VN')} – ${Math.round(high30).toLocaleString('vi-VN')} đ). ${posNote}`,
    bullets: [`Hỗ trợ gần: ${Math.round(low30).toLocaleString('vi-VN')} đ`, `Kháng cự gần: ${Math.round(high30).toLocaleString('vi-VN')} đ`],
    suggested_order: { side: 'BUY', orderType: 'LO', limitPrice: Math.round(low30 * 1.005), stopLoss: Math.round(low30 * 0.96), takeProfit: Math.round(high30) },
  }
}
