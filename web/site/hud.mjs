import { $, notify } from './dom.mjs'
import { clock } from './flight.mjs'
import { paint, racer, surface, sprite } from './art.mjs'
import { icon } from './icons.mjs'

export function leader(p, me, full = false) {
  const row = document.createElement('div')
  row.className = 'leader' + (p.i === me ? ' mine' : '')
  const el = (tag, value) => {
    const node = document.createElement(tag)
    node.textContent = value
    row.appendChild(node)
    return node
  }
  el('em', p.rank)
  el('i', '').style.setProperty('--paint', paint[p.color][0])
  el('span', p.name)
  if (full) el('small', p.away ? '重连中' : p.bot ? '机器人' : p.i === me ? '自己' : '玩家')
  el('strong', p.points.toLocaleString())
  return row
}
export function badge(color) {
  const c = surface(120)
  const ctx = c.getContext('2d')
  ctx.translate(60, 60)
  ctx.rotate(-0.74)
  ctx.drawImage(sprite(racer(color)), -64, -40, 128, 80)
  return c
}

export class Hud {
  constructor() {
    this.reset()
  }
  reset() {
    this.time = -1
    this.last = -1
    this.tipped = 0
    this.surge = false
    this.signature = ''
    this.badge = ''
    this.connection = ''
    $('combo').hidden = true
    $('reconnect').hidden = true
    $('tips').hidden = true
  }
  update(app, t, dt) {
    const { g, mode, who, net, tape } = app
    if (this.last === g.stamp && t - this.time < 0.1) return
    this.last = g.stamp
    this.time = t
    const observer = app.observer
    $('match').classList.toggle('observer', observer)
    $('match').classList.toggle('replay', mode === 'replay')
    const p = g.ships[who]
    const present = p?.id > 0
    const header = present ? p : g.order[0]
    if (header) {
      if (this.badge !== header.color) {
        $('pilotBadge').replaceChildren(badge(header.color))
        this.badge = header.color
      }
      $('myName').textContent = present ? header.name : '领先 · ' + header.name
      $('points').textContent = header.points.toLocaleString()
      $('place').textContent = '#' + header.rank
    } else {
      $('myName').textContent = '等待玩家'
      $('points').textContent = '0'
      $('place').textContent = '—'
      $('pilotBadge').replaceChildren()
      this.badge = ''
    }
    $('timeLeft').textContent = clock(g.remaining)
    $('clock').classList.toggle('surge', g.surge)
    $('clock').classList.toggle('ending', g.remaining <= 10)
    $('phase').textContent = g.rest
      ? '结算中'
      : g.surge
        ? '星潮 · 双倍得分'
        : g.until <= 5
          ? '星潮倒计时 ' + g.until
          : mode === 'replay'
            ? '战局回放'
            : mode === 'online'
              ? '房间 0' + (app.cfg.room + 1)
              : '本地练习'
    if (g.surge && !this.surge && mode !== 'replay') {
      notify('星潮来袭  ·  所有星晶得分翻倍', 1600)
      app.sound.confirm()
    }
    this.surge = g.surge
    const status =
      mode === 'online'
        ? net?.rtt > 0
          ? Math.round(net.rtt) + ' ms'
          : '联机'
        : mode === 'local'
          ? '本地'
          : '回放'
    if (this.connection !== status) {
      $('net').innerHTML = icon('chart', 18) + status
      this.connection = status
    }
    const list = g.order.slice(0, 5)
    const signature =
      g.order.length + ':' + list.map((p) => JSON.stringify([p.name, p.color, p.i, p.points])).join('|')
    if (this.signature !== signature) {
      const label = document.createElement('strong')
      label.innerHTML = '实时排名<small>' + g.order.length + ' 艘</small>'
      $('board').replaceChildren(label, ...list.map((p) => leader(p, g.me)))
      this.signature = signature
    }
    if (observer) {
      $('follow').textContent = present ? '跟随 · ' + p.name : '全景观战'
      if (mode === 'replay') {
        $('seek').max = tape.duration || 1
        $('seek').value = tape.time
        $('position').textContent = clock(tape.time) + ' / ' + clock(tape.duration)
      }
    } else if (present) {
      $('charge').classList.toggle('locked', p.locked)
      $('charge').classList.toggle('turbo', p.fast)
      $('charge').querySelector('b').style.transform = 'scaleX(' + p.fuel + ')'
      $('charge').querySelector('small').textContent = Math.round(p.fuel * 100) + '%'
      $('combo').hidden = p.combo < 2
      if (p.combo > 1) {
        $('combo').innerHTML = '<small>' + p.combo + ' 连击</small>×' + p.multiplier
        $('combo').style.setProperty('--chain', p.chain)
      }
      const touch = matchMedia('(pointer:coarse)').matches || innerWidth < 720
      const moving = app.input.x || app.input.y
      if (moving) this.tipped += dt
      const tips = $('tips')
      tips.hidden = this.tipped > 0.55 || g.rest > 0
      if (!tips.hidden)
        tips.textContent = touch ? '左手拖动转向 · 右手按住加速' : 'WASD / 方向键或按住鼠标飞行   ·   空格加速'
    }
  }
}
