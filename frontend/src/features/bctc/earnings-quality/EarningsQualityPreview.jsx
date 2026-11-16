import { useEffect, useRef, useState } from 'react'
import { Database, Moon, RefreshCw, Sun } from 'lucide-react'
import NorthstarLogo from '../../../shared/components/NorthstarLogo'
import SourceDialog from './SourceDialog'
import ReadingWorkspace from './ReadingWorkspace'
import { readWorkspace } from './model'
import '../../../styles/app-theme.css'
import './reading-workspace.css'

function LoadedWorkspace({ workspace, raw, onSource, ...rest }) {
  const [chosenYear, setYear] = useState(workspace.years.at(-1))
  const year = workspace.years.includes(chosenYear) ? chosenYear : workspace.years.at(-1)
  return <ReadingWorkspace key={`${workspace.ticker}:${year}`} workspace={workspace} raw={raw} year={year} onYearChange={setYear} onSource={onSource} {...rest} />
}

export default function EarningsQualityPreview() {
  const [theme, setTheme] = useState(() => { try { return localStorage.getItem('northstar:earnings-preview:theme') === 'light' ? 'light' : 'dark' } catch { return 'dark' } })
  const [state, setState] = useState({ status: 'loading', workspace: null, raw: null, error: '' })
  const [source, setSource] = useState(undefined)
  const controller = useRef(null)

  useEffect(() => { document.documentElement.dataset.theme = theme; try { localStorage.setItem('northstar:earnings-preview:theme', theme) } catch { /* Theme still works without browser storage. */ } }, [theme])
  useEffect(() => {
    const request = new AbortController()
    controller.current = request
    fetch('/case-data/fpt-workspace.json', { signal: request.signal }).then(response => { if (!response.ok) throw new Error('Không đọc được bộ dữ liệu bài thực hành.'); return response.json() }).then(raw => setState({ status: 'ready', raw, workspace: readWorkspace(raw), error: '' })).catch(error => { if (error.name !== 'AbortError') setState({ status: 'error', workspace: null, raw: null, error: error.message }) })
    return () => controller.current?.abort()
  }, [])

  async function refresh() {
    controller.current?.abort()
    const request = new AbortController()
    controller.current = request
    const previous = state
    setState({ ...state, status: 'refreshing', error: '' })
    const timeout = setTimeout(() => request.abort(new DOMException('Hết thời gian tải dữ liệu.', 'TimeoutError')), 15000)
    try {
      const response = await fetch('/financials/FPT/company-workspace?period_mode=year&limit=5', { signal: request.signal })
      if (!response.ok) throw new Error(`Ứng dụng trả lỗi ${response.status}.`)
      const raw = await response.json()
      setState({ status: 'ready', raw, workspace: readWorkspace(raw), error: '' })
    } catch (error) { if (error.name !== 'AbortError') setState({ ...previous, status: previous.workspace ? 'ready' : 'error', error: error.name === 'TimeoutError' ? 'Nguồn chưa phản hồi sau 15 giây. Bạn có thể thử lại.' : 'Kiểm tra ứng dụng local và thử lại.' }) }
    finally { clearTimeout(timeout) }
  }

  return <div className="eq-app app-shell" data-theme={theme}>
    <a className="eq-skip-link" href="#eq-main-content">Bỏ qua điều hướng</a>
    <header className="eq-topbar"><a className="eq-brand" href="http://localhost:8000" aria-label="Mở ứng dụng Northstar hiện tại"><NorthstarLogo size={31} showText={false} animated={false} /><span>Northstar <b>Finance</b></span></a><div className="eq-topbar-context"><span>Phân tích doanh nghiệp</span><span className="eq-preview-tag">Bản thử nghiệm</span></div><button type="button" className="theme-toggle" aria-label="Chế độ tối" role="switch" aria-checked={theme === 'dark'} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? <Moon size={15} /> : <Sun size={15} />}<span>{theme === 'dark' ? 'Tối' : 'Sáng'}</span></button></header>
    <div>{state.workspace ? <LoadedWorkspace workspace={state.workspace} raw={state.raw} onSource={setSource} refreshing={state.status === 'refreshing'} refreshError={state.error} onRefresh={refresh} /> : <main className="eq-loading" aria-busy={state.status === 'loading'}><Database size={28} /><h1>{state.status === 'loading' ? 'Đang mở bài phân tích…' : 'Chưa mở được dữ liệu'}</h1><p>{state.error || 'Chuẩn bị số liệu, nguồn và các kỳ có thể so sánh.'}</p>{state.status === 'error' && <button type="button" className="eq-primary" onClick={refresh}>Thử lấy dữ liệu từ ứng dụng <RefreshCw size={16} /></button>}</main>}</div>
    {source !== undefined && state.workspace && <SourceDialog workspace={state.workspace} raw={state.raw} item={source} onClose={() => setSource(undefined)} />}
  </div>
}
