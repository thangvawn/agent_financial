import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(useGSAP, ScrollTrigger)

const MOTION_ALLOWED = '(prefers-reduced-motion: no-preference)'

/** One scoped lifecycle; no document-wide selectors or scroll listeners. */
export function useHomeMotion(scope) {
  useGSAP(() => {
    const media = gsap.matchMedia()
    media.add(MOTION_ALLOWED, () => {
      const root = scope.current
      const entrance = gsap.timeline({ defaults: { duration: 0.7, ease: 'power3.out' } })
      entrance
        .from(root.querySelectorAll('[data-home-intro]:not(.ns-opening__actions)'), { opacity: 0, y: 18, stagger: 0.08 })
        .from(root.querySelector('.ns-opening__stage'), { opacity: 0.45 }, 0.12)
        .from(root.querySelector('.ns-opening__dock'), { opacity: 0 }, 0.35)

      const reveals = new Map()
      const selector = '.ns-hero__copy, .ns-feature__copy, .ns-learning-composition, .ns-notebook-preview, .ns-section__head, .ns-course-row, .ns-price-card, .ns-workflow li, .ns-questions__item, .ns-start'
      root.querySelectorAll(selector).forEach(target => {
        const tween = gsap.from(target, {
          opacity: 0.12,
          y: 24,
          duration: 0.7,
          ease: 'power2.out',
          scrollTrigger: { trigger: target, start: 'top 98%', once: true },
        })
        reveals.set(target, tween)
      })

      // Keyboard navigation must never land in a visually hidden control.
      const revealFocused = event => {
        // Pointer focus happens between down/up. Moving its target can lose the click.
        if (!event.target.matches(':focus-visible')) return
        entrance.progress(1)
        for (const [target, tween] of reveals) {
          if (target.contains(event.target)) tween.progress(1)
        }
      }
      root.addEventListener('focusin', revealFocused)

      // Tabs, FAQs and fonts can change section offsets without a viewport resize.
      let lastHeight = root.getBoundingClientRect().height
      const refresh = gsap.delayedCall(0.15, () => ScrollTrigger.refresh()).pause()
      const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => {
        const height = root.getBoundingClientRect().height
        if (Math.abs(height - lastHeight) > 1) {
          lastHeight = height
          refresh.restart(true)
        }
      })
      observer?.observe(root)
      refresh.restart(true)

      return () => {
        observer?.disconnect()
        refresh.kill()
        root.removeEventListener('focusin', revealFocused)
      }
    }, scope)
    return () => media.revert()
  }, { scope })
}

/** Reverts the previous tab's styles and animates only the newly mounted preview. */
export function usePreviewMotion(scope, preview, ticker) {
  useGSAP(() => {
    const media = gsap.matchMedia()
    media.add(MOTION_ALLOWED, () => {
      const root = scope.current
      const panel = root.querySelector('[role="tabpanel"]:not([hidden])')
      if (!panel) return
      const timeline = gsap.timeline({
        defaults: { ease: 'power3.out', duration: 0.65 },
        scrollTrigger: { trigger: root, start: 'top 94%', once: true },
      })
      timeline
        .from(panel.querySelector('.ns-workbench'), { y: 20, opacity: 0.2 })
        .from(panel.querySelector('.ns-insight-card'), { y: 32, opacity: 0, rotation: 2 }, 0.12)
        .from(panel.querySelectorAll('.ns-metrics > div, .ns-study-index > li, .ns-tutor-response'), {
          y: 10, opacity: 0, stagger: 0.045, duration: 0.4,
        }, 0.2)

      const bars = panel.querySelectorAll('.ns-cash-graphic rect')
      if (bars.length) timeline.from(bars, {
        scaleX: 0, transformOrigin: 'left center', stagger: 0.12, duration: 0.85,
      }, 0.24)

      const finish = event => {
        if (event.target.matches(':focus-visible')) timeline.progress(1)
      }
      panel.addEventListener('focusin', finish)
      return () => panel.removeEventListener('focusin', finish)
    }, scope)
    return () => media.revert()
  }, { scope, dependencies: [preview, ticker], revertOnUpdate: true })
}
