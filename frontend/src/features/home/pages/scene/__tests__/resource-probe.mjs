// Runs before scene imports; wraps real browser APIs without replacing their behavior.
export function installResourceProbe(mode) {
  const pending = new Set()
  const listeners = []
  const observers = new Set()
  const counters = { scheduled: 0, frames: 0, draws: 0, events: 0, callbacks: 0, failures: 0 }
  let inFrame = false
  const request = window.requestAnimationFrame.bind(window)
  const cancel = window.cancelAnimationFrame.bind(window)
  window.requestAnimationFrame = callback => {
    counters.scheduled += 1
    const id = request(time => {
      pending.delete(id)
      counters.frames += 1
      inFrame = true
      try { callback(time) } finally { inFrame = false }
    })
    pending.add(id)
    return id
  }
  window.cancelAnimationFrame = id => { pending.delete(id); cancel(id) }

  const isHost = target => target instanceof Element && target.matches('.home-market-scene__viewport')
  const tracked = (target, type) => (
    (target === window && type === 'resize') ||
    (target === document && type === 'visibilitychange') ||
    (isHost(target) && ['pointermove', 'pointerleave'].includes(type))
  )
  const capture = options => typeof options === 'boolean' ? options : Boolean(options?.capture)
  const add = EventTarget.prototype.addEventListener
  const remove = EventTarget.prototype.removeEventListener
  EventTarget.prototype.addEventListener = function (type, callback, options) {
    if (!tracked(this, type)) return add.call(this, type, callback, options)
    let record = listeners.find(item => item.target === this && item.type === type &&
      item.callback === callback && item.capture === capture(options))
    if (!record) {
      record = { target: this, type, callback, capture: capture(options), wrapped(event) {
        counters.events += 1
        return typeof callback === 'function' ? callback.call(this, event) : callback.handleEvent(event)
      } }
      listeners.push(record)
    }
    return add.call(this, type, record.wrapped, options)
  }
  EventTarget.prototype.removeEventListener = function (type, callback, options) {
    const index = listeners.findIndex(item => item.target === this && item.type === type &&
      item.callback === callback && item.capture === capture(options))
    const record = index === -1 ? null : listeners.splice(index, 1)[0]
    return remove.call(this, type, record?.wrapped || callback, options)
  }
  for (const name of ['ResizeObserver', 'IntersectionObserver']) {
    const Native = window[name]
    window[name] = class extends Native {
      constructor(callback, options) {
        super((...args) => { counters.callbacks += 1; callback(...args) }, options)
      }
      observe(...args) { observers.add(this); return super.observe(...args) }
      disconnect() { observers.delete(this); return super.disconnect() }
    }
  }
  for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
    const native = WebGL2RenderingContext.prototype[name]
    WebGL2RenderingContext.prototype[name] = function (...args) {
      if (window.sceneProbe.failRender && inFrame) {
        counters.failures += 1
        throw new Error('Injected scene render failure inside RAF')
      }
      counters.draws += 1
      return native.apply(this, args)
    }
  }
  if (mode === 'size') {
    const width = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'width')
    Object.defineProperty(HTMLCanvasElement.prototype, 'width', {
      ...width,
      set(value) {
        if (this.isConnected && isHost(this.parentElement)) {
          counters.failures += 1
          throw new Error('Injected initial renderer sizing failure')
        }
        width.set.call(this, value)
      },
    })
  }
  window.sceneProbe = {
    failRender: false,
    snapshot: () => ({
      ...counters,
      pending: pending.size,
      observers: observers.size,
      listeners: {
        window: listeners.filter(item => item.target === window).length,
        document: listeners.filter(item => item.target === document).length,
        host: listeners.filter(item => isHost(item.target)).length,
      },
    }),
    stimulate() {
      const host = document.querySelector('.home-market-scene__viewport')
      host.style.height = '411px'
      window.dispatchEvent(new Event('resize'))
      document.dispatchEvent(new Event('visibilitychange'))
      host.dispatchEvent(new PointerEvent('pointermove', { clientX: 20, clientY: 20 }))
      host.dispatchEvent(new PointerEvent('pointerleave'))
    },
  }
}
