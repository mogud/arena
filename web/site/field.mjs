import { CameraZoom, Filter } from './build/controls.mjs'
import { starscape, crystal } from './sky.mjs'
import { boulder, planet } from './space.mjs'
import { TAU, paint, racer, sprite, line, halo, poly, sparkle } from './art.mjs'
import { clamp } from './flight.mjs'

const smooth = (x, y, dt, r) => x + (y - x) * (1 - Math.exp(-r * dt))
function circle(c, x, y, r, stroke, width, fill) {
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  if (fill) {
    c.fillStyle = fill
    c.fill()
  }
  if (stroke) {
    c.strokeStyle = stroke
    c.lineWidth = width
    c.stroke()
  }
}

function sector(c, g, x, y, wide, high, t, z) {
  const radius = g.radius
  const tone = g.surge ? '#ffbe32' : '#58dfff'
  c.save()
  c.beginPath()
  c.arc(0, 0, radius, 0, TAU)
  c.save()
  c.clip()
  // Sparse navigation grid fixed in world space.
  const step = 120
  c.strokeStyle = tone + '10'
  c.lineWidth = 1 / z
  c.beginPath()
  for (let xx = Math.floor((x - wide) / step) * step; xx < x + wide; xx += step) {
    c.moveTo(xx, y - high)
    c.lineTo(xx, y + high)
  }
  for (let yy = Math.floor((y - high) / step) * step; yy < y + high; yy += step) {
    c.moveTo(x - wide, yy)
    c.lineTo(x + wide, yy)
  }
  c.stroke()
  c.strokeStyle = tone + '32'
  c.beginPath()
  for (let xx = Math.floor((x - wide) / step) * step; xx < x + wide; xx += step) {
    for (let yy = Math.floor((y - high) / step) * step; yy < y + high; yy += step) {
      c.moveTo(xx - 3, yy)
      c.lineTo(xx + 3, yy)
      c.moveTo(xx, yy - 3)
      c.lineTo(xx, yy + 3)
    }
  }
  c.stroke()
  c.restore()
  if (Math.hypot(x, y) + Math.hypot(wide, high) > radius - 70) {
    c.beginPath()
    c.rect(x - wide - 15, y - high - 15, wide * 2 + 30, high * 2 + 30)
    c.moveTo(radius, 0)
    c.arc(0, 0, radius, 0, TAU)
    c.fillStyle = '#030817be'
    c.fill('evenodd')
    circle(c, 0, 0, radius, tone, 3 / z)
    circle(c, 0, 0, radius - 6, tone + '23', 13 / z)
    c.setLineDash([22, 17])
    c.lineDashOffset = -t * 36
    circle(c, 0, 0, radius + 14, tone + 'b0', 4 / z)
    c.setLineDash([5, 53])
    circle(c, 0, 0, radius + 46, tone + '32', 35 / z)
  }
  c.restore()
}

function trail(c, p, s, z) {
  if (s.tail.length < 2) return
  const [light, mid] = paint[p.color]
  c.save()
  c.globalCompositeOperation = 'lighter'
  c.lineCap = 'round'
  const end = s.tail[0],
    start = s.tail.at(-1)
  const skin = light.slice(0, 7)
  c.beginPath()
  c.moveTo(start.x, start.y)
  for (let i = s.tail.length - 2; i >= 0; i--) c.lineTo(s.tail[i].x, s.tail[i].y)
  const heat = p.fast ? 1.5 : 1
  for (const [thick, alpha] of [
    [19, 0.18],
    [10, 0.55],
    [4, 0.94],
  ]) {
    c.globalAlpha = alpha
    c.strokeStyle = line(c, end.x, end.y, start.x, start.y, mid + '00', mid, thick === 4 ? '#ffffff' : skin)
    c.lineWidth = (thick * heat) / Math.min(1, z + 0.58)
    c.stroke()
  }
  c.restore()
}

function drawShip(c, p, s, mine, focus, clock, zoom, lite) {
  const [light, mid] = paint[p.color]
  const angle = s.angle
  const k = zoom < 0.4 ? 2.1 : clamp(1 / zoom, 0.91, 1.25)
  const r = (mine ? 40 : 34) * k
  c.save()
  c.translate(p.x, p.y)
  if (p.away) c.globalAlpha = 0.36
  c.rotate(angle)
  if (p.stun > 0) c.translate(Math.sin(clock * 148) * 3, Math.sin(clock * 85) * 4)
  if (p.shield > 0 && !p.away) {
    const tint = p.stun > 0 ? '#ff826c' : '#a1eeff'
    circle(c, 0, 0, r * 1.09, tint + '92', 1.7, tint + '10')
    c.beginPath()
    c.arc(0, 0, r * 1.1, clock * 5, clock * 5 + 1.8)
    c.strokeStyle = tint
    c.lineWidth = 2.1 * k
    c.stroke()
  }
  if (!p.away) {
    const size = p.fast ? 1.4 : 1
    c.globalCompositeOperation = 'lighter'
    halo(c, -r * 0.63, 0, r * 0.89 * size, light + 'b5', mid + '50', mid + '00')
    for (const y of [-0.24, 0, 0.24]) {
      const tip = y === 0 ? -0.62 : -0.7
      const far = tip - (0.34 + Math.min(p.speed, 600) * 0.0013) * (1 + 0.18 * Math.sin(y * 6 + clock * 43))
      poly(c, line(c, r * tip, 0, r * far, 0, '#ffffff', light, mid + '00'), [
        r * tip,
        (y - 0.108) * r,
        r * tip,
        (y + 0.108) * r,
        r * far,
        0.68 * y * r,
      ])
    }
    c.globalCompositeOperation = 'source-over'
  }
  c.drawImage(sprite(racer(p.color)), -r, -r * 0.623, r * 2, r * 1.246)
  c.restore()
  if (lite && !focus) return
  c.save()
  c.translate(p.x, p.y)
  c.scale(1 / zoom, 1 / zoom)
  const label = p.name.slice(0, 12)
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = (focus ? 'bold 14' : '600 12') + 'px "Segoe UI","Microsoft YaHei",sans-serif'
  const y = -(r * zoom * 0.76 + 18)
  c.shadowBlur = 4
  c.shadowColor = '#02061e'
  if (focus) {
    poly(c, light, [-5, y + 12, 5, y + 12, 0, y + 17])
  }
  if (p.rank === 1 && p.points > 0) {
    c.fillStyle = '#ffd35f'
    const x = -c.measureText(label).width / 2 - 14
    poly(c, '#ffca48', [
      x - 6,
      y - 4,
      x - 2,
      y - 1,
      x,
      y - 6,
      x + 2,
      y - 1,
      x + 6,
      y - 4,
      x + 5,
      y + 4,
      x - 5,
      y + 4,
    ])
  }
  c.strokeStyle = '#05102cd9'
  c.lineWidth = 3
  c.strokeText(label, 0, y)
  c.fillStyle = p.away ? '#9ea8bc' : mine ? '#ffffff' : light
  c.fillText(label, 0, y)
  c.restore()
}

function radar(map, g, who, z) {
  const c = map.getContext('2d')
  const center = 172,
    fit = 152 / g.radius
  c.setTransform(1, 0, 0, 1, center, center)
  c.clearRect(-center, -center, 344, 344)
  circle(c, 0, 0, 160, '#7fc5ff57', 2, '#060f25d4')
  circle(c, 0, 0, 155, g.surge ? '#ffdc7988' : '#71d9ff63', 2)
  circle(c, 0, 0, 98, '#5e9eda47', 1.7)
  c.strokeStyle = '#426c964f'
  c.beginPath()
  c.moveTo(-155, 0)
  c.lineTo(155, 0)
  c.moveTo(0, -155)
  c.lineTo(0, 155)
  c.stroke()
  for (const a of g.rocks) circle(c, a.x * fit, a.y * fit, a.r * fit, null, 0, '#897c9da0')
  for (const a of g.gems) {
    if (a.kind === 3) sparkle(c, a.x * fit, a.y * fit, 8, '#ff8bf5')
    else {
      c.fillStyle = a.kind === 2 ? '#54ecff91' : '#ffcf7187'
      c.fillRect(a.x * fit - 1.5, a.y * fit - 1.5, 3, 3)
    }
  }
  for (const p of g.order) {
    if (p.i === who || p.away) continue
    circle(c, p.x * fit, p.y * fit, z < 0.6 ? 5 : 6, '#081024', 2, paint[p.color][0])
  }
  const p = g.ships[who]
  if (!p?.id) return
  const x = p.x * fit,
    y = p.y * fit
  circle(c, x, y, 16, '#ffffffb3', 2, '#f1fbff4d')
  circle(c, x, y, 7.5, '#fff', 3, paint[p.color][0])
}

export class Field {
  constructor(c, map, sound) {
    this.c = c
    this.map = map
    this.sound = sound
    this.origin = { x: 0, y: 0 }
    this.clear()
  }
  clear() {
    this.x = 0
    this.y = 0
    this.z = 0
    this.history = Array.from({ length: 16 }, () => ({ id: 0, angle: -0.6, tail: [] }))
    this.effects = []
    this.labels = []
    this.shake = 0
    this.round = -1
    this.mapTimer = -1
    this.who = -2
  }
  burst(p, prize, motion) {
    const color = prize > 0 ? '#ffdb62' : '#ff8f7a'
    this.labels.push({ x: p.x, y: p.y - 56, color, text: (prize > 0 ? '+' : '') + prize, time: 0 })
    if (!motion) return
    for (let i = 0; i < 17; i++) {
      const angle = TAU * Math.random()
      const speed = 82 + Math.random() * 180
      this.effects.push({
        x: p.x,
        y: p.y,
        dx: speed * Math.cos(angle),
        dy: speed * Math.sin(angle),
        color,
        time: Math.random() * 0.14,
      })
    }
  }
  updateShip(p, focus, dt, t, motion, audio, age) {
    const h = this.history[p.i]
    if (h.id !== p.id || age) {
      h.id = p.id
      h.points = p.points
      h.gems = p.gems
      h.stun = p.stun
      h.tail.length = 0
      h.angle = -0.59
    }
    if (p.speed > 16) {
      const delta = Math.atan2(p.vy, p.vx) - h.angle
      h.angle += Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-dt * 18))
    }
    if (p.gems > h.gems && p.points > h.points) {
      if (focus || motion) this.burst(p, p.points - h.points, motion)
      if (focus && audio) this.sound.collect(p.combo)
    }
    if (p.stun > 0 && h.stun <= 0 && focus) {
      if (audio) this.sound.crash()
      if (motion) this.shake = 0.28
      if (p.points < h.points) this.burst(p, p.points - h.points, motion)
    }
    h.points = p.points
    h.gems = p.gems
    h.stun = p.stun
    const tail = h.tail
    const life = motion ? (p.fast ? 0.38 : 0.26) : 0.1
    while (tail.length && t - tail[0].t > life) tail.shift()
    const prev = tail.at(-1)
    if (p.speed > 30 && !p.away && (!prev || t - prev.t > 0.012)) {
      const x = p.x - 18 * Math.cos(h.angle),
        y = p.y - 18 * Math.sin(h.angle)
      if (prev && Math.hypot(x - prev.x, y - prev.y) > 120) tail.length = 0
      tail.push({ x, y, t })
    }
  }
  draw(g, who, w, h, t, dt, { audio = true, motion = true, replay = false } = {}) {
    if (this.round !== g.round) {
      this.clear()
      this.round = g.round
    }
    const c = this.c,
      target = g.ships[who],
      overview = !target?.id
    const jump = this.who !== who || !this.z
    const scale = CameraZoom(w, h, target?.speed || 0, +overview)
    const z = (this.z = jump ? scale : Filter(this.z, scale, dt, 5))
    let x = overview ? 0 : target.x + clamp(target.vx * 0.12, -62, 62)
    let y = overview ? 0 : target.y + clamp(target.vy * 0.12, -62, 62)
    // Ease the camera inward near the rim, preserving a clear lane to turn.
    const dist = Math.hypot(x, y)
    const inset = Math.min(210, (Math.min(w, h) * 0.21) / z)
    if (dist > g.radius - inset) {
      const pull = Math.min(inset, (dist - g.radius + inset) * 0.8) / dist
      x *= 1 - pull
      y *= 1 - pull
    }
    this.x = jump ? x : smooth(this.x, x, dt, 13)
    this.y = jump ? y : smooth(this.y, y, dt, 13)
    this.who = who
    this.shake = Math.max(0, this.shake - dt)
    const shake = motion ? this.shake * 21 : 0
    const ox = w / 2 + shake * Math.sin(182 * t),
      oy = h / 2 + (replay ? -20 : 0) + shake * Math.cos(t * 94)
    this.origin.x = overview ? ox : ox + (target.x - this.x) * z
    this.origin.y = overview ? oy : oy + (target.y - this.y) * z
    starscape(c, g.sky, w, h, motion ? t : 1, this.x, this.y, false)
    const pSize = Math.max(w, h) * 0.34
    c.save()
    c.globalAlpha = 0.2
    c.drawImage(
      planet(),
      w * 0.88 - pSize - this.x * 0.128,
      h * 0.18 - pSize * 0.574 - this.y * 0.128,
      pSize * 2,
      pSize * 1.148,
    )
    c.restore()
    c.save()
    c.translate(ox, oy)
    c.scale(z, z)
    c.translate(-this.x, -this.y)
    const wide = (w * 0.5 + 12) / z,
      high = (h * 0.5 + 40) / z
    const visible = (a, m) => Math.abs(a.x - this.x) <= wide + m && Math.abs(a.y - this.y) <= high + m
    sector(c, g, this.x, this.y, wide, high, t, z)
    for (const gem of g.gems) {
      if (!visible(gem, 65)) continue
      const r = [0, 13.5, 17, 21][gem.kind] * (overview ? 1.55 : 1)
      crystal(c, gem.x, gem.y, r, gem.kind, motion ? t : 0, gem.i * 71.31)
    }
    for (const a of g.rocks) {
      if (!visible(a, a.r + 25)) continue
      const r = a.r * 1.18
      c.save()
      c.translate(a.x, a.y)
      c.rotate((motion ? Math.sin(a.i * 44 + t * 0.24) : 0) * 0.47)
      circle(c, 0, 0, a.r + 3, '#fc797145', 1.25, '#fd7c651a')
      c.drawImage(boulder(a.i % 7), -r, -r, r * 2, r * 2)
      c.restore()
    }
    for (const p of g.order) {
      this.updateShip(p, p.i === who, dt, t, motion, audio && dt > 0, jump)
      if (visible(p, 235)) trail(c, p, this.history[p.i], z)
    }
    for (const p of g.order) {
      if (!visible(p, 100) || p.i === who) continue
      drawShip(c, p, this.history[p.i], p.i === g.me, false, t, z, z < 0.42)
    }
    if (!overview) drawShip(c, target, this.history[who], who === g.me, true, t, z, false)
    this.sound.engine(!!(target?.fast && !target.away && !g.rest && audio && dt > 0))
    for (const a of this.effects) {
      a.time += dt
      a.x += a.dx * dt
      a.y += a.dy * dt
      c.globalAlpha = clamp(1 - a.time / 0.54, 0, 1)
      sparkle(c, a.x, a.y, 7 * (1 - a.time), a.color)
    }
    this.effects = this.effects.filter((a) => a.time < 0.54)
    c.textAlign = 'center'
    c.font = '900 ' + Math.round(24 / Math.max(0.7, z)) + 'px Segoe UI, sans-serif'
    c.lineWidth = 4
    c.strokeStyle = '#11132f'
    for (const a of this.labels) {
      a.time += dt
      c.globalAlpha = clamp(1.8 - 2 * a.time, 0, 1)
      c.fillStyle = a.color
      const y = a.y - a.time * 62
      c.strokeText(a.text, a.x, y)
      c.fillText(a.text, a.x, y)
    }
    this.labels = this.labels.filter((a) => a.time < 0.9)
    c.restore()
    if (t - this.mapTimer > 0.08) {
      radar(this.map, g, who, z)
      this.mapTimer = t
    }
    if (this.shake > 0.1) {
      c.globalAlpha = (this.shake - 0.1) * 0.5
      c.fillStyle = '#ec5566'
      c.fillRect(0, 0, w, h)
      c.globalAlpha = 1
    }
  }
}
