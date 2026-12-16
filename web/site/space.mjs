import { TAU, rng, surface, line, halo, poly, stops, sparkle } from './art.mjs'

let gasGiant
export function planet() {
  if (gasGiant) return gasGiant
  const cvs = surface(1680, 964),
    c = cvs.getContext('2d')
  const rand = rng(9521)
  c.translate(840, 482)
  c.rotate(-0.27)
  halo(c, -50, -55, 455, '#ff9167ac', '#e96c8855', '#ff658300')
  function rings(front) {
    c.save()
    c.scale(1, 0.167)
    const ellipse = (r, w, color) => {
      c.beginPath()
      c.arc(0, 0, r, front ? 0 : Math.PI, front ? Math.PI : TAU)
      c.lineWidth = w
      c.strokeStyle = color
      c.stroke()
    }
    const g = line(c, -775, 0, 770, 0, '#9b75e750', '#ffd19d', '#ffa48a', '#ffcea4', '#ec9e88ba', '#bb7bad42')
    const inner = line(c, -590, 0, 630, 0, '#ff7b7140', '#b5487794', '#fa7b637c', '#ab4f8922')
    ellipse(493, 115, inner)
    ellipse(601, 62, g)
    ellipse(661, 21, g)
    ellipse(694, 5, '#ffe2baaa')
    ellipse(751, 3, '#ffb67ab4')
    for (let i = 0; i < 140; i++) {
      const r = 439 + rand() * 304
      ellipse(r, rand() * 4 + 1, rand() < 0.55 ? '#fff6c826' : '#973d8131')
    }
    c.restore()
  }
  rings(false)
  c.save()
  c.beginPath()
  c.arc(0, 0, 300, 0, TAU)
  c.clip()
  c.fillStyle = line(c, 0, -300, 0, 300, '#ffe295', '#ff9368', '#c35170', '#773866', '#502957', '#1e1d43')
  c.fillRect(-301, -301, 602, 602)
  for (let j = 0; j < 84; j++) {
    const y = rand() * 655 - 354,
      rise = 55 + y * 0.06,
      h = rand() ** 3 * 22 + 1
    const hue = rand() < 0.42 ? '255,222,159' : '135,40,102'
    c.fillStyle = 'rgba(' + hue + ',' + (0.035 + rand() * 0.16) + ')'
    c.beginPath()
    c.moveTo(-340, y)
    c.quadraticCurveTo(-60, y + rise * 2, 340, y - 14)
    c.lineTo(340, y - 14 + h)
    c.quadraticCurveTo(-60, y + rise * 2 + h, -340, y + h * 1.6)
    c.fill()
  }
  const shadow = stops(c.createRadialGradient(124, 112, 60, 137, 93, 468), [
    '#15143aff',
    '#251e50fb',
    '#2c2155d8',
    '#65286a62',
    '#cc486504',
  ])
  c.fillStyle = shadow
  c.fillRect(-301, -301, 602, 602)
  const limb = stops(c.createRadialGradient(0, 0, 253, 0, 0, 304), [
    '#ff8b7300',
    [0.73, '#ff8b7322'],
    [0.9, '#ffa47570'],
    '#fff9d8',
  ])
  c.fillStyle = limb
  c.fillRect(-301, -301, 602, 602)
  halo(c, -224, -192, 317, '#fffcb5b8', '#ff9e4800')
  c.restore()
  rings(true)
  halo(c, -299, -53, 103, '#fff5dbb9', '#ffa27242', '#ffa46400')
  sparkle(c, -299, -53, 23, '#ffe7c7')
  gasGiant = cvs
  return cvs
}

const belt = new Map()
export function boulder(index) {
  if (belt.has(index)) return belt.get(index)
  const cvs = surface(332),
    c = cvs.getContext('2d')
  const random = rng(7771 + 49 * index)
  const n = 10 + (index % 4)
  c.translate(166, 166)
  const outer = [],
    inner = []
  for (let i = 0; i < n; i++) {
    const a = (TAU * (i + random() * 0.36)) / n
    const r = 128 + random() * 26
    outer.push([Math.cos(a) * r, Math.sin(a) * r])
    const h = 54 + random() * 52
    inner.push([Math.cos(a + 0.17) * h - 17, Math.sin(a + 0.17) * h - 26])
  }
  const base = ['#12132f', '#212041', '#343159', '#51496d', '#75648a', '#ac8baa', '#f2afa4']
  const face = (points, bias) => {
    const a = points.reduce((v, pt) => v - pt[0] * 0.22 - pt[1] * 0.62, 0) / points.length
    const k = Math.max(0, Math.min(6, Math.floor(1.95 + a / 31 + bias + random() * 1.05)))
    poly(c, base[k], points.flat(), base[k], 1.4)
  }
  const center = [-28 + random() * 46, -34 + random() * 26]
  poly(c, '#171437', outer.flat(), '#070e26', 6)
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    face([outer[i], outer[j], inner[i]], 0.35)
    face([inner[i], inner[j], outer[j]], -0.4)
    face([center, inner[i], inner[j]], -1)
  }
  for (let i = 0; i < n; i++) {
    const [x, y] = outer[i],
      [x2, y2] = outer[(i + 1) % n]
    if (y < -44) poly(c, '#ffcaacbd', [x, y, x2, y2, x2 * 0.96, y2 * 0.92])
    if (y > 18 && x < 55) poly(c, '#6280eaa3', [x, y, x2, y2, x * 0.96, y * 0.96])
  }
  for (let i = 0; i < 15; i++) {
    const a = random() * TAU,
      d = random() * 99
    const x = Math.cos(a) * d,
      y = Math.sin(a) * d,
      r = 2 + random() ** 3 * 23
    const pts = [
      x - r,
      y,
      x - 0.4 * r,
      y - r * 0.8,
      x + r * 0.54,
      y - r * 0.9,
      x + r,
      y - 0.2 * r,
      x + 0.27 * r,
      y + 0.57 * r,
    ]
    poly(c, '#090d278a', pts)
    poly(c, '#af9bd166', [x - r, y, x + 0.3 * r, y + 0.57 * r, x + r, y - 0.2 * r, x + 0.2 * r, y + 0.75 * r])
  }
  c.globalCompositeOperation = 'source-atop'
  c.fillStyle = line(c, 0, -137, 0, 117, '#fd847449', '#401f7540', '#12163596')
  c.fillRect(-166, -166, 332, 332)
  belt.set(index, cvs)
  return cvs
}

const gems = []
export function jewel(type) {
  if (gems[type]) return gems[type]
  const cvs = surface(184, 218),
    c = cvs.getContext('2d')
  const [pale, lo, mid, hi, top] = [
    [],
    ['#fff6bf', '#e6680d', '#ffb91f', '#ffe768', '#ff9a20'],
    ['#daffff', '#2166ff', '#18e5fb', '#90fff3', '#01a3ff'],
    ['#fff4ff', '#8a20ea', '#fa5ef8', '#ffc3fd', '#ea45f7'],
  ][type]
  c.translate(92, 109)
  c.lineJoin = 'round'
  const outline = [0, -94, 54, -14, 48, 30, 0, 94, -50, 26, -54, -17]
  poly(c, mid, outline, pale, 5)
  poly(c, hi, [0, -94, -54, -17, -18, -29, 16, -19])
  poly(c, pale, [0, -94, -18, -29, -2, -13, 16, -19])
  poly(c, top, [0, -94, 16, -19, 54, -14])
  poly(c, lo, [16, -19, 54, -14, 48, 30, 0, 94])
  poly(c, hi, [-54, -17, -15, -27, 0, 94, -50, 26])
  poly(c, top, [-54, -17, -21, 21, 0, 94, -50, 26])
  poly(c, pale, [-54, -17, -18, -29, 0, -15, 17, -19, -2, -10, -19, -24])
  poly(c, '#fffefa', [0, -94, 5, -51, -16, -29])
  poly(c, null, outline, hi, 3.5)
  if (type === 3) poly(c, 'white', [-13, 12, -3, 1, 0, -11, 5, 2, 15, 12, 3, 16, 0, 32, -5, 17])
  gems[type] = cvs
  return cvs
}
