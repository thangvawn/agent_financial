import { useEffect, useRef } from 'react'
import { createChart, CandlestickSeries, HistogramSeries, ColorType, CrosshairMode, LineStyle } from 'lightweight-charts'

const INITIAL_VISIBLE = 116

export default function AuthCandleChart({ scenario, reducedMotion, onBarReadout }) {
  const hostRef = useRef(null)
  const readoutRef = useRef(onBarReadout)

  useEffect(() => {
    readoutRef.current = onBarReadout
  }, [onBarReadout])

  useEffect(() => {
    const el = hostRef.current
    if (!el) return undefined

    const chart = createChart(el, {
      width: el.clientWidth || 380,
      height: el.clientHeight || 198,
      layout: {
        background: { type: ColorType.Solid, color: '#080a0f' },
        textColor: '#6b7280',
        fontSize: 9,
        attributionLogo: false,
      },
      grid: {
        vertLines: { color: 'rgba(255, 255, 255, 0.032)' },
        horzLines: { color: 'rgba(255, 255, 255, 0.04)' },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { color: 'rgba(255, 255, 255, 0.18)', style: LineStyle.Dashed, labelBackgroundColor: '#1b1f2c' },
        horzLine: { color: 'rgba(255, 255, 255, 0.18)', style: LineStyle.Dashed, labelBackgroundColor: '#1b1f2c' },
      },
      rightPriceScale: {
        borderColor: 'rgba(255, 255, 255, 0.06)',
        scaleMargins: { top: 0.08, bottom: 0.24 },
      },
      timeScale: {
        borderColor: 'rgba(255, 255, 255, 0.06)',
        timeVisible: true,
        secondsVisible: false,
        rightOffset: 4,
        barSpacing: 3.1,
      },
      handleScroll: false,
      handleScale: false,
    })

    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: '#089981',
      downColor: '#f23645',
      wickUpColor: '#089981',
      wickDownColor: '#f23645',
      borderVisible: false,
      priceLineVisible: true,
      priceLineWidth: 1,
      priceLineStyle: LineStyle.Dotted,
      lastValueVisible: true,
    })

    const volumeSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: 'volume' },
      priceScaleId: '',
      lastValueVisible: false,
      priceLineVisible: false,
    })
    chart.priceScale('').applyOptions({ scaleMargins: { top: 0.78, bottom: 0 } })

    const baseBars = scenario.bars.slice(0, INITIAL_VISIBLE)
    const toVol = (bar) => ({
      time: bar.time,
      value: bar.volume,
      color: bar.close >= bar.open ? 'rgba(8, 153, 129, 0.42)' : 'rgba(242, 54, 69, 0.42)',
    })

    candleSeries.setData(baseBars.map(({ time, open, high, low, close }) => ({ time, open, high, low, close })))
    volumeSeries.setData(baseBars.map(toVol))
    chart.timeScale().scrollToRealTime()

    const emitBar = (bar) => {
      const first = baseBars[0]
      const diff = bar.close - first.open
      readoutRef.current?.({
        ...bar,
        diff,
        pct: (diff / first.open) * 100,
      })
    }
    emitBar(baseBars[baseBars.length - 1])

    const handleCrosshair = (param) => {
      const point = param?.time ? param.seriesData.get(candleSeries) : null
      if (point) emitBar(point)
    }
    chart.subscribeCrosshairMove(handleCrosshair)

    const ro = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => {
        if (el.clientWidth > 0 && el.clientHeight > 0) {
          chart.applyOptions({ width: el.clientWidth, height: el.clientHeight })
        }
      })
      : null
    ro?.observe(el)

    let streamIdx = INITIAL_VISIBLE
    let subStep = 0
    let activeBar = { ...baseBars[baseBars.length - 1] }

    const timer = reducedMotion
      ? null
      : window.setInterval(() => {
        if (streamIdx >= scenario.bars.length) return
        const target = scenario.bars[streamIdx]
        subStep += 1
        const ratio = Math.min(1, subStep / 4)
        const close = +(target.open + (target.close - target.open) * ratio).toFixed(2)
        activeBar = {
          time: target.time,
          open: target.open,
          high: +(Math.max(target.open, close, target.open + (target.high - target.open) * ratio)).toFixed(2),
          low: +(Math.min(target.open, close, target.open - (target.open - target.low) * ratio)).toFixed(2),
          close,
          volume: Math.round(target.volume * ratio),
        }
        candleSeries.update({
          time: activeBar.time,
          open: activeBar.open,
          high: activeBar.high,
          low: activeBar.low,
          close: activeBar.close,
        })
        volumeSeries.update(toVol(activeBar))
        emitBar(activeBar)

        if (subStep >= 4) {
          streamIdx += 1
          subStep = 0
        }
      }, 240)

    return () => {
      if (timer) window.clearInterval(timer)
      ro?.disconnect()
      chart.unsubscribeCrosshairMove(handleCrosshair)
      chart.remove()
    }
  }, [scenario, reducedMotion])

  return <div ref={hostRef} className="auth-lab-chart__host" />
}
