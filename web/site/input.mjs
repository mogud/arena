import { Axes } from './build/controls.mjs'
import { $ } from './dom.mjs'

export class Steering {
  constructor() {
    this.keys = new Set()
    this.x = 0
    this.y = 0
    this.boost = false
    this.touch = false
    this.enabled = false
    this.target = null
    this.finger = null
    this.thrust = null
    const surface = $('match'),
      turbo = $('boost')
    const capture = (e) => {
      e.currentTarget.setPointerCapture(e.pointerId)
      e.preventDefault()
    }
    surface.addEventListener('contextmenu', (e) => e.preventDefault())
    surface.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button,input') || !this.enabled) return
      if (e.pointerType === 'mouse') {
        this.touch = false
        this.target = { x: e.clientX, y: e.clientY, buttons: e.buttons }
      } else if (!this.finger) {
        this.touch = true
        this.finger = { id: e.pointerId, x: e.clientX, y: e.clientY, u: 0, v: 0 }
        Object.assign($('stick').style, { left: e.clientX + 'px', top: e.clientY + 'px' })
        $('stick').classList.add('active')
      } else return
      capture(e)
    })
    surface.addEventListener('pointermove', (e) => {
      if (this.target && e.pointerType === 'mouse') {
        this.target = e.buttons ? { x: e.clientX, y: e.clientY, buttons: e.buttons } : null
      }
      const f = this.finger
      if (f?.id === e.pointerId) {
        f.u = e.clientX - f.x
        f.v = e.clientY - f.y
        const r = Math.max(1, Math.hypot(f.u, f.v) / 34)
        $('stick').firstElementChild.style.transform = 'translate(' + f.u / r + 'px,' + f.v / r + 'px)'
      }
    })
    turbo.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return
      capture(e)
      this.thrust = e.pointerId
      turbo.classList.add('pressed')
    })
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      surface.addEventListener(event, (e) => {
        if (this.finger?.id === e.pointerId) this.clearStick()
        if (e.pointerType === 'mouse') this.target = null
        if (this.thrust === e.pointerId) {
          this.thrust = null
          turbo.classList.remove('pressed')
        }
      })
    }
    addEventListener('keydown', (e) => {
      if (!this.enabled || e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return
      if (
        [
          'ArrowLeft',
          'ArrowRight',
          'ArrowUp',
          'ArrowDown',
          'KeyW',
          'KeyA',
          'KeyS',
          'KeyD',
          'Space',
          'ShiftLeft',
          'ShiftRight',
        ].includes(e.code)
      ) {
        e.preventDefault()
        this.keys.add(e.code)
        if (e.code !== 'Space' && !e.code.startsWith('Shift')) this.target = null
      }
    })
    addEventListener('keyup', (e) => this.keys.delete(e.code))
    addEventListener('blur', () => this.clear())
  }
  clearStick() {
    this.finger = null
    const stick = $('stick')
    stick.classList.remove('active')
    stick.removeAttribute('style')
    stick.firstElementChild.style.transform = ''
  }
  clear() {
    this.clearStick()
    this.keys.clear()
    this.thrust = null
    this.target = null
    this.boost = false
    this.x = 0
    this.y = 0
    $('boost').classList.remove('pressed')
  }
  update(enabled, origin) {
    if (!enabled && this.enabled) this.clear()
    this.enabled = enabled
    if (!enabled) return
    const on = (a, b) => +(this.keys.has(a) || this.keys.has(b))
    const x = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft')
    const y = on('KeyS', 'ArrowDown') - on('KeyW', 'ArrowUp')
    let value = Axes(x, y, 1, 0)
    let boost = !!(on('Space', 'ShiftLeft') || this.keys.has('ShiftRight') || this.thrust !== null)
    const f = this.finger
    if (f) value = Axes(f.u, f.v, 46, 4)
    if (this.target) {
      value = Axes(this.target.x - origin.x, this.target.y - origin.y, 73, 10)
      boost ||= !!(this.target.buttons & 2)
    }
    if (!x && !y && !this.target && !f && navigator.getGamepads) {
      const pad = navigator.getGamepads()[0]
      if (pad?.connected && pad.mapping === 'standard') {
        value = Axes(pad.axes[0], pad.axes[1], 0.93, 0.16)
        boost ||= !!(pad.buttons[0]?.pressed || pad.buttons[7]?.pressed)
      }
    }
    this.x = (value & 255) - 100
    this.y = (value >> 8) - 100
    this.boost = boost
  }
}
