import { useEffect, useRef } from 'react'
import AuthLabPreview from './AuthLabPreview'
import './auth-showcase.css'

/** Deep-space animated starfield + comet streaks + live lab workbench preview. */
export default function AuthShowcasePanel() {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    if (!ctx) return undefined

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    let seed = 41923
    const rand = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      return seed / 4294967296
    }

    const stars = Array.from({ length: 210 }, () => {
      const r = 0.55 + Math.pow(rand(), 2.2) * 1.4
      return {
        x: rand(),
        y: rand(),
        r,
        vx: (0.002 + rand() * 0.0045) * r,
        vy: -(0.0012 + rand() * 0.003) * r,
        alpha: 0.22 + rand() * 0.65,
        phase: rand() * Math.PI * 2,
        speed: 0.5 + rand() * 1.1,
        warm: rand() > 0.72,
      }
    })

    let frameId = 0
    let width = 0
    let height = 0

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      width = Math.max(1, Math.round(rect.width))
      height = Math.max(1, Math.round(rect.height))
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    const drawComet = (seconds) => {
      const cycle = seconds % 3.6
      if (cycle > 1.25) return
      const progress = cycle / 1.25
      const sx = width * (0.14 + progress * 0.68)
      const sy = height * (0.08 + progress * 0.28)
      const tailLen = 96
      const tx = sx - tailLen * 0.92
      const ty = sy - tailLen * 0.38
      const fade = Math.sin(progress * Math.PI)
      const grad = ctx.createLinearGradient(tx, ty, sx, sy)
      grad.addColorStop(0, 'rgba(239, 182, 121, 0)')
      grad.addColorStop(0.65, `rgba(239, 182, 121, ${(0.28 * fade).toFixed(3)})`)
      grad.addColorStop(1, `rgba(255, 246, 232, ${(0.85 * fade).toFixed(3)})`)
      ctx.strokeStyle = grad
      ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.moveTo(tx, ty)
      ctx.lineTo(sx, sy)
      ctx.stroke()
    }

    const draw = (time) => {
      ctx.clearRect(0, 0, width, height)
      const seconds = time * 0.001
      for (const star of stars) {
        const twinkle = reducedMotion ? 1 : 0.68 + 0.32 * Math.sin(seconds * star.speed + star.phase)
        const px = reducedMotion ? star.x : ((star.x + seconds * star.vx) % 1 + 1) % 1
        const py = reducedMotion ? star.y : ((star.y + seconds * star.vy) % 1 + 1) % 1
        ctx.fillStyle = star.warm
          ? `rgba(248, 214, 168, ${(star.alpha * twinkle).toFixed(3)})`
          : `rgba(226, 232, 245, ${(star.alpha * twinkle).toFixed(3)})`
        ctx.beginPath()
        ctx.arc(px * width, py * height, star.r, 0, Math.PI * 2)
        ctx.fill()
      }
      if (!reducedMotion) {
        drawComet(seconds)
        frameId = window.requestAnimationFrame(draw)
      }
    }

    resize()
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null
    observer?.observe(canvas)
    frameId = window.requestAnimationFrame(draw)

    return () => {
      observer?.disconnect()
      if (frameId) window.cancelAnimationFrame(frameId)
    }
  }, [])

  return (
    <aside className="auth-showcase hidden lg:flex" aria-label="Giới thiệu Northstar Finance Lab">
      <canvas ref={canvasRef} className="auth-showcase__stars" aria-hidden="true" />
      <div className="auth-showcase__glow" aria-hidden="true" />

      <div className="auth-showcase__center">
        <div className="auth-showcase__copy">
          <h1>
            Hiểu doanh nghiệp.
            <br />
            Từ những con số.
          </h1>
          <p>
            Nền tảng học tài chính, thực hành BCTC VN30 cùng gia sư AI Socratic.{' '}
            <strong>Miễn phí để bắt đầu.</strong>
          </p>
        </div>

        <AuthLabPreview />
      </div>

      <footer className="auth-showcase__footer">
        <span>© 2026 Northstar Finance Lab</span>
        <span>Học tài chính · Thực hành BCTC</span>
      </footer>
    </aside>
  )
}
