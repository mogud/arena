import { TAU, rng, line, surface, halo, sparkle, sprite, jets, paint, racer } from './art.mjs'
import { boulder, jewel, planet } from './space.mjs'

const stars = []
const random = rng(82201)
for (let i = 0; i < 1150; i++) {
  stars.push([random(), random(), 0.3 + random() ** 4 * 1.55, random() * 8, random() * 0.76 + 0.22])
}
export function backdrop(wasm) {
  const c = surface(896, 560)
  const addr = wasm.Sky()
  const bytes = new Uint8ClampedArray(wasm.memory.buffer, addr, 896 * 560 * 4)
  c.getContext('2d').putImageData(new ImageData(bytes, 896, 560), 0, 0)
  return c
}
export function starscape(c, image, w, h, t, dx, dy, menu) {
  const size = Math.max(w, h * 1.6)
  c.drawImage(
    image,
    (w - size * 1.2) * 0.5 - dx * 0.08,
    (h - size * 0.78) * 0.5 - dy * 0.08,
    size * 1.2,
    size * 0.78,
  )
  if (!menu) {
    c.fillStyle = '#02082286'
    c.fillRect(0, 0, w, h)
  }
  const n = Math.min(stars.length, 210 + Math.floor((w * h) / 1200))
  c.fillStyle = '#d6eaff'
  for (let i = 0; i < n; i++) {
    const [u, v, r, s, opacity] = stars[i],
      k = 0.015 + r * 0.033
    const x = (u * w + w * 10 - dx * k) % w,
      y = (v * h + h * 10 - dy * k) % h
    c.globalAlpha = (0.71 + Math.sin(t * 1.5 + s) * 0.28) * opacity * (menu ? 1 : 0.65)
    c.fillRect(x, y, r, r)
    if (s > 6 && r > 1.35) {
      if (menu) halo(c, x, y, r * 9, '#8aceff93', '#4299fa00')
      sparkle(c, x, y, r * 2.7, '#cff0ff')
      c.fillStyle = '#d6eaff'
    }
  }
  c.globalAlpha = 1
}

function engine(c, x, y, strength, t, color) {
  const [a, b, d] = paint[color]
  const l = (715 + Math.cos(t * 17 + y) * 39) * strength
  c.save()
  c.translate(x, y)
  c.scale(1, strength)
  c.globalCompositeOperation = 'lighter'
  function stream(thick, reach, alpha, colorA, colorB) {
    const end = -l * reach * 0.87
    c.globalAlpha = alpha
    c.beginPath()
    c.moveTo(12, -thick)
    c.bezierCurveTo(-130, -thick * 0.44, end * 0.68, 14 - thick * 0.4, end, 60)
    c.bezierCurveTo(end * 0.71, 19 + thick * 0.53, -149, thick * 0.36, 12, thick)
    c.closePath()
    c.fillStyle = line(c, end, 60, 1, 0, colorB + '00', colorB + '83', colorA)
    c.fill()
  }
  stream(58, 1, 0.46, b, d)
  stream(26, 0.98, 0.72, b, b)
  stream(14, 0.77, 1, a, b)
  stream(8, 0.58, 1, '#ffffff', a)
  c.globalAlpha = 0.85
  halo(c, -21, 0, 91, '#ffffff', b + '70', b + '00')
  c.restore()
}

function flybys(c, w, h, t) {
  for (let i = 0; i < 38; i++) {
    const [x, y, r, s] = stars[i]
    const u = ((x * 2 + (t * 0.52 * s) / 8) % 1.5) - 0.28
    const v = ((y + u * 0.53) % 1.55) * h - 0.18 * h
    const length = (5 + 43 * r) * Math.min(1, w / 1100)
    const px = (1 - u) * w
    c.beginPath()
    c.moveTo(px, v)
    c.lineTo(px + length, v - length * 0.42)
    c.strokeStyle = line(c, px, v, px + length, v - length * 0.42, '#98e4ff00', '#c3eaff6b')
    c.lineWidth = r * 0.7
    c.stroke()
  }
}
function orbitRock(c, x, y, r, i, t) {
  c.save()
  c.translate(x, y + Math.sin(t * 0.37 + i * 11) * 7)
  c.rotate(Math.sin(t * 0.09 + i) * 0.36)
  c.drawImage(boulder(i % 5), -r, -r, r * 2, r * 2)
  c.restore()
}
export function crystal(c, x, y, size, kind, t, seed) {
  const light = ['', '#ffb321', '#21f4ff', '#ed49fa'][kind]
  const wave = Math.sin(t * 2.45 + seed)
  const r = size * (1 + wave * 0.055)
  halo(c, x, y, r * 2.4, light + 'b0', light + '25', light + '00')
  c.save()
  c.translate(x, y)
  c.rotate(0.16 + Math.sin(t * 1.38 + seed * 2) * 0.32)
  c.drawImage(sprite(jewel(kind), 68), -r * 0.85, -r, r * 1.7, r * 2)
  if (wave > 0.45) sparkle(c, -r * 0.19, -r * 0.58, (wave - 0.45) * r * 0.91)
  c.restore()
}
export function hangar(c, sky, w, h, t, color, leanX = 0, leanY = 0) {
  const portrait = h > w * 1.13
  const u = portrait ? Math.min(w * 1.68, h) : Math.min(w, h * 1.92)
  const sx = w * (portrait ? 0.57 : 0.746) + leanX * 10
  const shortPhone = portrait && h < 712
  const widePhone = !portrait && w > h * 1.97
  const sy =
    h * (shortPhone ? 0.264 : portrait ? 0.301 : widePhone ? 0.432 : 0.474) +
    Math.sin(0.88 * t) * u * 0.006 +
    leanY * 9
  starscape(c, sky, w, h, t, t * 23 + leanX * 45, leanY * 48, true)
  const pr = portrait ? u * 0.445 : u * 0.363
  const px = w * (portrait ? 0.773 : 0.779) - leanX * 5,
    py = h * (portrait ? 0.16 : 0.199) - leanY * 5
  c.drawImage(planet(), px - pr, py - pr * 0.574, pr * 2, pr * 1.148)
  const fade = line(
    c,
    0,
    0,
    portrait ? 0 : w,
    portrait ? h : 0,
    ...(portrait
      ? ['#050d2400', [0.38, '#02092300'], [0.69, '#040d24a1'], '#030b1bfc']
      : ['#020b20a9', [0.3, '#030b2144'], [0.57, '#030b2100'], '#04123200']),
  )
  c.fillStyle = fade
  c.fillRect(0, 0, w, h)
  flybys(c, w, h, t)
  if (!portrait) {
    orbitRock(c, w * 0.505, h * 0.214, u * 0.021, 3, t)
    orbitRock(c, w * 0.533, h * 0.19, u * 0.008, 0, t)
    orbitRock(c, w * 0.457, h * 0.32, u * 0.009, 4, t)
    orbitRock(c, w * 0.948, h * 0.646, u * 0.053, 1, t)
    orbitRock(c, w * 0.897, h * 0.653, u * 0.012, 3, t)
    orbitRock(c, w * 0.925, h * 0.73, u * 0.015, 0, t)
    orbitRock(c, w * 0.402, h * 0.89, u * 0.036, 4, t)
    orbitRock(c, w * 0.449, h * 0.85, u * 0.009, 3, t)
    orbitRock(c, w * 0.385, h * 0.812, u * 0.013, 2, t)
    orbitRock(c, w * 1.029, h * 0.842, u * 0.102, 2, t)
    crystal(c, w * 0.575, h * 0.332 + Math.sin(t) * 6, u * 0.017, 1, t, 4)
    crystal(c, w * 0.876, h * 0.56 + Math.sin(t + 0.4) * 5, u * 0.024, 1, t, 5)
    crystal(c, w * 0.895, h * 0.475 + Math.cos(t) * 6, u * 0.0135, 1, t, 2)
    crystal(c, w * 0.845, h * 0.632 + Math.cos(t + 0.5) * 6, u * 0.011, 1, t, 9)
    crystal(c, w * 0.526, h * 0.844 + Math.sin(t) * 5, u * 0.012, 2, t, 6)
  } else {
    orbitRock(c, w * 0.026, h * 0.226, u * 0.046, 0, t)
    orbitRock(c, w * 0.113, h * 0.204, u * 0.012, 2, t)
    orbitRock(c, w * 0.992, h * 0.467, u * 0.047, 4, t)
    crystal(c, w * 0.234, h * 0.215, u * 0.021, 1, t, 1)
    crystal(c, w * 0.866, h * 0.354, u * 0.027, 1, t, 2)
    crystal(c, w * 0.925, h * 0.327, u * 0.014, 1, t, 3)
  }
  const sc = u * (shortPhone ? 0.000572 : portrait ? 0.000666 : widePhone ? 0.00061 : 0.000665)
  c.save()
  c.translate(sx, sy)
  c.rotate(-0.417 + Math.sin(0.48 * t) * 0.021 + leanY * 0.028)
  c.scale(sc, sc)
  halo(c, -154, 36, 375, paint[color][1] + '63', paint[color][1] + '00')
  for (const [x, y, f] of jets) engine(c, x, y, f, t, color)
  c.drawImage(racer(color), -350, -218, 700, 436)
  c.globalCompositeOperation = 'lighter'
  halo(c, -23, -55, 35, '#ffffffa1', '#4cffff00')
  sparkle(c, -23, -55, 14 + 9 * Math.sin(t * 2), '#fff')
  c.restore()
  const vignette = c.createLinearGradient(0, h * 0.77, 0, h)
  vignette.addColorStop(0, '#02081900')
  vignette.addColorStop(1, '#020819bb')
  c.fillStyle = vignette
  c.fillRect(0, h * 0.77, w, h * 0.23)
}
