import type {AgentView, OfficeEvent, Session} from './types';

export const qualityLabels:Record<string,string> = {
  available:'Có dữ liệu', partial:'Dữ liệu một phần', unavailable:'Thiếu dữ liệu',
  empty:'Không có mẫu phù hợp', stale:'Dữ liệu chưa cập nhật', withheld:'Nguồn bị giữ lại',
  error:'Lỗi truy vấn', unknown:'Chưa xác minh', review:'Cần xem xét', unverified:'Chưa xác minh',
};

const sourceGuidance:Record<string,string> = {
  stocktwits_symbol_not_found:'StockTwits cho biết không tìm thấy mã này (HTTP 404).',
  stocktwits_http_401:'Yêu cầu cần được xác thực (HTTP 401).',
  stocktwits_http_403:'Nguồn từ chối quyền truy cập (HTTP 403).',
  stocktwits_http_404:'Nguồn không tìm thấy tài nguyên được yêu cầu (HTTP 404).',
  stocktwits_http_429:'Số yêu cầu đã vượt giới hạn của nguồn (HTTP 429).',
  stocktwits_timeout:'Đã hết thời gian chờ phản hồi từ StockTwits.',
  stocktwits_transport_error:'Đã xảy ra lỗi khi kết nối hoặc nhận dữ liệu từ StockTwits.',
  stocktwits_invalid_response:'Office không đọc được danh sách bài đăng trong phản hồi của StockTwits.',
  invalid_tool_arguments:'Tham số gọi công cụ chưa hợp lệ. Xem tên trường và định dạng trong chi tiết lỗi.',
  x_missing_posts:'Nguồn X chưa trả bài có tác giả và thời điểm xác định. Có thể cấu hình X_BEARER_TOKEN có quyền tìm kiếm trên máy chủ.',
  reddit_dns:'Office không phân giải được tên miền Reddit. Kiểm tra DNS từ container trading-office.',
  reddit_rate:'Reddit đang giới hạn tần suất truy vấn (HTTP 429). Thử lại sau thời hạn của nguồn.',
  reddit_rss_missing:'Reddit không tìm thấy feed RSS được yêu cầu. Office hỗ trợ API OAuth khi có thông tin ứng dụng Reddit được cấp quyền.',
  yahoo_window:'Mẫu Yahoo không phủ khoảng ngày yêu cầu.',
  fred_key_missing:'Thiếu FRED_API_KEY. Cấu hình khóa FRED trong .env rồi khởi động lại Office.',
  historical_live_odds:'Ngày phân tích ở quá khứ; Polymarket chỉ có xác suất hiện tại. Nguồn này được bỏ qua để tránh dùng thông tin tương lai.',
  news_sample_outside_window:'Mẫu Yahoo chưa có bài đúng ngày và chủ đề. Không có nghĩa là thị trường không có tin.',
  macro_window_empty:'Không có quan sát FRED trong cửa sổ ngày này. Cần khoảng truy vấn dài hơn cho chuỗi tháng/quý.',
};

export function sourceGuidanceText(source: string, status: string, detail: string, code?: string): string {
  if (code && Object.hasOwn(sourceGuidance, code)) return sourceGuidance[code];
  if (source === 'stocktwits') {
    if (status === 'empty') return 'Mẫu đã kiểm tra không có bài đăng phù hợp với mã trong kỳ.';
    if (status === 'unavailable') {
      if (detail.includes('HTTP 404 (Symbol not found)')) return sourceGuidance.stocktwits_symbol_not_found;
      const httpStatus = code?.match(/^stocktwits_http_([1-5]\d{2})$/)?.[1] || detail.match(/\bHTTP ([1-5]\d{2})\b/)?.[1];
      if (httpStatus) return sourceGuidance['stocktwits_http_' + httpStatus] || `Nguồn trả về mã HTTP ${httpStatus}.`;
      if (/\bHTTPError\b/.test(detail)) return 'Nguồn trả về lỗi HTTP. Bản ghi không lưu mã lỗi cụ thể.';
      if (/timed out|TimeoutError/i.test(detail)) return sourceGuidance.stocktwits_timeout;
      if (/connection or transfer failed|URLError|ConnectionError|ConnectionResetError/i.test(detail)) return sourceGuidance.stocktwits_transport_error;
      if (detail.includes('invalid stream response')) return sourceGuidance.stocktwits_invalid_response;
    }
  }
  if (source === 'f247') {
    if (status === 'empty') return 'Chưa thấy bình luận công khai phù hợp trong các chủ đề đã kiểm tra cho mã này.';
    if (status === 'unavailable') {
      const http = detail.match(/\bHTTP (\d{3})\b/)?.[1];
      return http ? `Diễn đàn trả HTTP ${http} khi đọc thảo luận.` : 'Office chưa đọc được mẫu thảo luận từ diễn đàn.';
    }
  }
  if (source === 'hacker_news') {
    if (status === 'empty') return 'Đã kiểm tra mẫu bình luận trong kỳ. Không tìm thấy bình luận nào về mã này có đủ tác giả và ngày đăng.';
    if (status === 'unavailable') {
      if (detail.includes('window has not elapsed')) return 'Chưa đến khoảng thời gian cần lấy bình luận.';
      const httpStatus = detail.match(/\bHTTP ([1-5]\d{2})\b/)?.[1];
      return httpStatus ? `Truy vấn bình luận gặp lỗi HTTP ${httpStatus}.` : 'Office chưa lấy được mẫu bình luận để kiểm tra.';
    }
  }
  if (source === 'twitter' && detail.includes('no attributable, dated posts')) return sourceGuidance.x_missing_posts;
  if (source === 'reddit') {
    if (detail.includes('dns_error')) return sourceGuidance.reddit_dns;
    if (detail.includes('HTTP 429')) return sourceGuidance.reddit_rate;
    if (detail.includes('HTTP 404') && !detail.includes('OAuth')) return sourceGuidance.reddit_rss_missing;
  }
  if (source === 'get_news' && detail.includes('only serves recent')) return sourceGuidance.yahoo_window;
  if (source === 'get_macro_indicators' && /FRED_API_KEY.*(?:not set|not configured)/i.test(detail)) return sourceGuidance.fred_key_missing;
  if (source === 'get_prediction_markets' && status === 'withheld') return sourceGuidance.historical_live_odds;
  if (source === 'get_global_news' && detail.includes('no dated, relevant articles')) return sourceGuidance.news_sample_outside_window;
  return '';
}

function escapeNotice(text:string){return text.replace(/[\\`*_{}\[\]()#+.!<>|~-]/g,'\\$&').replace(/\r?\n/g,' ');}

function observationTime(iso: string): string {
  const utc = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}:\d{2}:\d{2}(?:\.\d+)?)(?:Z|\+00:00)$/.exec(iso);
  return utc ? `${utc[4]} UTC ngày ${utc[3]}/${utc[2]}/${utc[1]}` : escapeNotice(iso);
}

export function qualityLabel(agent:AgentView){return qualityLabels[agent.report_status||''] || (agent.data_status&&agent.data_status!=='available'?qualityLabels[agent.data_status]:'');}

export function applyEvent(target:Session,event:OfficeEvent){
  if(event.agent_id){
    const agent=target.agents[event.agent_id] ||= {status:'waiting'};
    if(event.type==='agent_started')agent.status='running';
    if(event.type==='agent_completed'){
      agent.status=event.status==='error'?'error':'completed';
      agent.elapsed=typeof event.elapsed==='number'?event.elapsed:undefined;
      agent.active_tools={};agent.tool=undefined;
    }
    const calls=agent.active_tools ||= {};
    const callId=event.tool_call_id || event.tool || 'tool';
    if(event.type==='tool_started')calls[callId]={name:event.tool||'tool',arguments:event.arguments};
    if(event.type==='tool_completed')delete calls[callId];
    if(event.type.startsWith('tool_'))agent.tool=Object.values(calls).map(t=>t.name).join(', ');
    if(['report','debate','decision'].includes(event.type)){
      agent.text=typeof event.full_text==='string'?event.full_text:event.text;
      if(event.archived)agent.status='completed';
    }
    if(event.type==='report'){
      agent.data_status=event.quality?.data_status;agent.report_status=event.quality?.report_status;
    }
    if(event.type==='error')agent.status='error';
  }
  if(event.report_key && typeof event.text==='string'){
    target.reports[event.report_key]=event.text;
    (target.report_owners ||= {})[event.report_key]=event.agent_id ?? null;
    (target.report_quality ||= {})[event.report_key]=event.quality || {};
  }
  if(event.type==='session_started')target.status='running';
  if(event.type==='session_completed')target.status='completed';
  if(event.type==='session_cancelled')target.status='cancelled';
  if(event.type==='session_error'||(event.type==='error'&&!event.agent_id)){target.status='error';target.error=event.text;}
  if(['session_completed','session_cancelled','session_error'].includes(event.type)){
    for(const agent of Object.values(target.agents)){
      if(agent.status==='running')agent.status=event.type==='session_error'?'error':'idle';
      if(agent.status==='waiting')agent.status='skipped';
      agent.tool=undefined;agent.active_tools={};
    }
  }
  if(event.rating)target.final_rating=event.rating;
}

export function systemAgent(snapshot:Session|null):AgentView|undefined{
  if(!snapshot?.reports.final_trade_decision || snapshot.report_owners?.final_trade_decision!==null)return;
  return {id:'system',node:'Review Decision',label:'Kiểm tra hệ thống',role:'Kiểm tra bằng chứng và quyết định',
    team:'system',color:'#f5bf67',status:'completed',report_key:'final_trade_decision',report_status:'review'};
}

export function reportText(agent:AgentView,snapshot:Session|null):string|undefined{
  if(agent.report_key && snapshot?.reports[agent.report_key]){
    const owner=snapshot.report_owners?.[agent.report_key];
    if(owner===null && agent.id!=='system')return;
    if(typeof owner==='string' && owner!==agent.id)return;
    return snapshot.reports[agent.report_key];
  }
  return agent.text;
}

export function reportNotice(agent:AgentView,snapshot:Session|null):string{
  const quality=agent.report_key ? snapshot?.report_quality?.[agent.report_key] : undefined;
  const lines:string[]=[];
  if(snapshot?.final_rating==='REVIEW')lines.push('REVIEW · Phiên cần được xem xét thêm. Chưa có khuyến nghị giao dịch được chấp nhận.');
  if(snapshot?.mode==='demo'){
    lines.push('PHIÊN MINH HỌA · Báo cáo được tạo theo kịch bản có sẵn. Các nhận định thị trường chưa được xác minh.');
    return lines.join('\n\n');
  }
  if(quality?.legacy)lines.push('BẢN GHI CŨ · Giữ nguyên nội dung gốc. Không có metadata chất lượng nguồn; các nhận định trong báo cáo chưa được xác minh.');
  if(quality?.data_status)lines.push(qualityLabels[quality.data_status] || escapeNotice(quality.data_status));
  if(quality?.report_status==='review' && quality.scope!=='press_only')lines.push('Báo cáo cần xem xét.');
  if(quality?.scope_violations?.length){
    const reasons:Record<string,string>={trade_instruction:'chỉ dẫn giao dịch',technical_price_level:'mức giá kỹ thuật chưa xác minh'};
    lines.push('Các đoạn bị giữ lại (không phải khuyến nghị được chấp nhận):');
    for(const issue of quality.scope_violations){
      // Escape Markdown so source text cannot forge a heading, link or notice.
      const excerpt=escapeNotice(issue.excerpt);
      lines.push(`Dòng ${issue.line} · ${issue.reasons.map(r=>reasons[r]||r).join(', ')}:\n\n> ${excerpt}`);
    }
  }
  if(quality?.scope==='source_claims')lines.push('Phạm vi: nhận định từ tin/bài đăng; giá và mức kỹ thuật chưa được xác minh độc lập.');
  if(quality?.scope==='press_only')lines.push('Báo cáo chỉ có tin báo chí. Chưa đủ dữ liệu từ thảo luận cộng đồng để đánh giá tâm lý nhà đầu tư.');
  if(quality?.observed_at_utc)lines.push('Thời điểm ghi nhận: '+observationTime(quality.observed_at_utc));
  if(quality?.latest_required_completed_day&&agent.report_key==='market_report')lines.push('Cần nến ngày UTC hoàn chỉnh đến: '+quality.latest_required_completed_day);
  if (quality?.sources?.some(s => s.source === 'f247' && s.data_status === 'available')) {
    lines.push('Đã lấy được bình luận công khai trên F247 trong kỳ. Liên kết đến từng bình luận nằm trong báo cáo.');
  }
  const failedSources=quality?.sources?.filter(s=>s.data_status!=='available')||[];
  if(failedSources.length){
    lines.push('Chi tiết theo nguồn:');
    for(const source of failedSources){
      // Older recordings kept arguments and diagnostics in events only.
      const callEvents=source.tool_call_id?snapshot?.events?.filter(e=>e.tool_call_id===source.tool_call_id)||[]:[];
      const args=source.arguments||callEvents.find(e=>e.type==='tool_started')?.arguments;
      const subject=args?.indicator||args?.topic||(['stocktwits','hacker_news','f247'].includes(source.source) ? args?.ticker : undefined);
      const name=source.source==='stocktwits'?'StockTwits':source.source==='hacker_news'?'Hacker News':source.source==='f247'?'F247':source.source;
      const label=name+(subject?' ('+String(subject)+')':'');
      const detail=source.reason||callEvents.find(e=>e.type==='tool_completed')?.text||'';
      const reason=sourceGuidanceText(source.source,source.data_status,detail,source.reason_code)||detail;
      lines.push('- '+escapeNotice(label)+': '+(qualityLabels[source.data_status]||escapeNotice(source.data_status))+(reason?' — '+escapeNotice(reason):''));
    }
  }
  return lines.join('\n\n');
}
