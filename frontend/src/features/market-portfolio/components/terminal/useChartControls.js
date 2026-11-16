import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { isTradingViewSupported } from '../../pages/tradingViewUtils'

export function useChartControls(targetSymbol) {
  const tvSupported = isTradingViewSupported(targetSymbol)
  const [userEngineOverride, setUserEngineOverride] = useState(null)
  const prevSymbolRef = useRef(targetSymbol)

  useEffect(() => {
    if (prevSymbolRef.current !== targetSymbol) {
      prevSymbolRef.current = targetSymbol
      const timer = setTimeout(() => setUserEngineOverride(null), 0)
      return () => clearTimeout(timer)
    }
    return undefined
  }, [targetSymbol])

  const chartEngine = useMemo(() => {
    if (userEngineOverride) return userEngineOverride
    if (!tvSupported) return 'lightweight'
    try {
      return localStorage.getItem('northstar.chart-engine') || 'tradingview'
    } catch {
      return 'tradingview'
    }
  }, [userEngineOverride, tvSupported])

  const [chartHeight, setChartHeight] = useState(() => {
    try {
      return Number(localStorage.getItem('northstar.chart-height')) || 650
    } catch {
      return 650
    }
  })
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [isResizing, setIsResizing] = useState(false)
  const isDraggingRef = useRef(false)
  const startYRef = useRef(0)
  const startHeightRef = useRef(chartHeight)
  const latestHeightRef = useRef(chartHeight)
  const cleanupDragRef = useRef(null)

  useEffect(() => () => {
    cleanupDragRef.current?.()
  }, [])

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isFullscreen) setIsFullscreen(false)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isFullscreen])

  const handleMouseDown = useCallback((e) => {
    e.preventDefault()
    cleanupDragRef.current?.()
    isDraggingRef.current = true
    startYRef.current = e.clientY
    startHeightRef.current = chartHeight
    latestHeightRef.current = chartHeight
    setIsResizing(true)

    const detach = () => {
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('mouseup', handleMouseUp)
      if (cleanupDragRef.current === detach) cleanupDragRef.current = null
    }

    const handleMouseMove = (moveEvent) => {
      if (!isDraggingRef.current) return
      const delta = moveEvent.clientY - startYRef.current
      const nextHeight = Math.max(380, Math.min(1400, Math.round(startHeightRef.current + delta)))
      latestHeightRef.current = nextHeight
      setChartHeight(nextHeight)
    }

    const handleMouseUp = () => {
      if (isDraggingRef.current) {
        isDraggingRef.current = false
        setIsResizing(false)
        try {
          localStorage.setItem('northstar.chart-height', String(latestHeightRef.current))
        } catch {
          // ignore storage error
        }
      }
      detach()
    }

    cleanupDragRef.current = detach
    window.addEventListener('mousemove', handleMouseMove)
    window.addEventListener('mouseup', handleMouseUp)
  }, [chartHeight])

  const handleEngineChange = useCallback((engine) => {
    setUserEngineOverride(engine)
    if (tvSupported) {
      try {
        localStorage.setItem('northstar.chart-engine', engine)
      } catch {
        // ignore storage error
      }
    }
  }, [tvSupported])

  return {
    chartEngine,
    chartHeight,
    isFullscreen,
    setIsFullscreen,
    isResizing,
    handleMouseDown,
    handleEngineChange,
  }
}

