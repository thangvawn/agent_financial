import { useEffect, useRef, useState } from 'react'
import { SIMULATION_GROUPS } from '../../content/simulationNavigation'
import '../styles/trading-office.css'

const officeTools = SIMULATION_GROUPS.find(group => group.id === 'analysis').tools

export default function TradingOfficeWorkspace({ view, onMode, onResearch }) {
  const frameRef = useRef(null)
  // Keep the same Office document, session, and WebGL camera across views.
  const [src] = useState(() => '/trading-office/index.html?embed=northstar#view=' + view)
  useEffect(() => {
    const frame = frameRef.current.contentWindow
    const sync = () => frame.postMessage({ type: 'office:set-view', view }, location.origin)
    function receive(event) {
      if (event.origin !== location.origin || event.source !== frame) return
      if (event.data?.type === 'office:research' && /^[0-9a-f-]{36}$/.test(event.data.draftId)) onResearch(event.data.draftId)
      if (event.data?.type === 'office:ready') sync()
      if (event.data?.type === 'office:navigated') {
        const tool = officeTools.find(item => item.officeView === event.data.view)
        if (tool) onMode(tool.id)
      }
    }
    window.addEventListener('message', receive)
    sync()
    return () => window.removeEventListener('message', receive)
  }, [view, onMode, onResearch])

  return <main className="office-workspace" aria-label="Trading Office">
    <iframe ref={frameRef} src={src} title="Trading Office · Không gian phân tích" allowFullScreen/>
  </main>
}
