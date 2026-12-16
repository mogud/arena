// Original vector artwork. Rasterize complex shapes once, then composite
// the same silhouettes for the hangar, HUD, world and replays.
export const TAU = Math.PI * 2
export const paint = [
  ['#45e7ff', '#079ff8', '#203baa', '#c7ffff', '冰川蓝'],
  ['#ff9660', '#ff5929', '#9f2333', '#fff1c6', '日珥橙'],
  ['#61f6ba', '#00c998', '#04647b', '#eaffca', '极光绿'],
  ['#ff82bf', '#f63780', '#882061', '#ffe0ea', '蔷薇粉'],
  ['#cd95ff', '#9452ff', '#4a248c', '#f2d9ff', '星云紫'],
  ['#ffdf60', '#ffad18', '#b64f19', '#fff6ce', '彗星金'],
]
export function rng(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}
export function surface(w, h = w) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}
export function stops(g, colors) {
  for (let i = 0; i < colors.length; i++) {
    const col = colors[i]
    if (Array.isArray(col)) g.addColorStop(...col)
    else g.addColorStop(i / (colors.length - 1), col)
  }
  return g
}
export function line(c, x, y, u, v, ...colors) {
  return stops(c.createLinearGradient(x, y, u, v), colors)
}
export function halo(c, x, y, r, ...colors) {
  const g = stops(c.createRadialGradient(x, y, 0, x, y, r), colors)
  c.fillStyle = g
  c.fillRect(x - r, y - r, r * 2, r * 2)
}
export function poly(c, fill, a, edge, width = 1) {
  c.beginPath()
  c.moveTo(a[0], a[1])
  for (let i = 2; i < a.length; i += 2) c.lineTo(a[i], a[i + 1])
  c.closePath()
  if (fill) {
    c.fillStyle = fill
    c.fill()
  }
  if (edge) {
    c.lineWidth = width
    c.strokeStyle = edge
    c.stroke()
  }
}
export function sparkle(c, x, y, r, color = '#fff') {
  c.save()
  c.translate(x, y)
  c.scale(r, r)
  c.beginPath()
  c.moveTo(0, -1)
  for (let i = 0; i < 4; i++) {
    c.quadraticCurveTo(0.055, -0.058, 0.73, 0)
    c.rotate(Math.PI * 0.5)
  }
  c.fillStyle = color
  c.fill()
  c.restore()
}
export const jets = [
  [-246, -73, 0.75],
  [-212, 0, 1],
  [-246, 79, 0.9],
]
const fleet = new Map()
export function racer(index) {
  if (fleet.has(index)) return fleet.get(index)
  // Model coordinates span [-350,350] × [-218,218].
  const canvas = surface(1400, 872)
  const c = canvas.getContext('2d')
  c.translate(700, 436)
  c.scale(2, 2)
  const [light, blue, shade, glint] = paint[index]
  const ink = '#080e28',
    rim = '#6079ae',
    gold = '#ffb332'
  const p = (points, color, edge, width) => poly(c, color, points, edge, width)
  const path = (s, color, edge, width = 1) => {
    const d = new Path2D(s)
    if (color) {
      c.fillStyle = color
      c.fill(d)
    }
    if (edge) {
      c.strokeStyle = edge
      c.lineWidth = width
      c.stroke(d)
    }
  }
  const grad = (a, b, ...colors) => line(c, -17, a, 27, b, ...colors)
  c.lineJoin = 'round'
  // Two swept lifting surfaces. A narrow shaded edge gives each wing thickness.
  for (const sign of [-1, 1]) {
    c.save()
    c.scale(1, sign)
    p(
      [135, 10, 75, 59, -177, 172, -291, 189, -292, 177, -181, 70, -111, 9],
      grad(56, 192, '#0c193c', '#1e3561', '#0d152b'),
      ink,
      3,
    )
    p(
      [104, 26, -7, 81, -222, 171, -267, 177, -198, 101, -69, 12],
      line(c, -140, 46, -89, 147, shade, blue, light),
      ink,
      2,
    )
    p(
      [107, 29, 42, 67, -178, 154, -228, 166, -176, 126, -62, 70],
      line(c, -56, 66, -32, 127, '#9cadd6', '#edf7ff', '#879cd2'),
      ink,
      1.5,
    )
    p([61, 52, -217, 168, -165, 156, -37, 112], '#f5feff')
    p([-75, 87, -139, 135, -180, 153, -134, 112], blue)
    p([-95, 98, -158, 144, -167, 147, -105, 103], glint)
    p([-179, 152, -297, 185, -290, 170, -242, 125, -213, 126], shade, ink, 2)
    p([-215, 146, -297, 183, -284, 163, -228, 134], blue)
    p([-244, 154, -293, 180, -235, 155, -200, 143], light)
    p([-293, 181, -276, 177, -254, 173, -265, 178, -292, 185], glint)
    p([-261, 143, -281, 153, -213, 73, -157, 63], ink, ink, 3)
    p([-264, 137, -212, 78, -170, 67, -210, 115], grad(75, 133, shade, blue))
    p([-269, 143, -245, 111, -233, 110, -251, 133], gold)
    p([-22, 97, -61, 122, -104, 133, -67, 111], ink)
    p([-37, 104, -70, 119, -85, 123, -53, 108], light)
    for (let i = 0; i < 4; i++) {
      const x = -5 - i * 14,
        y = 90 + i * 6
      p([x, y, x - 5, y + 9, x - 10, y + 10, x - 5, y + 2], '#536795')
    }
    c.restore()
  }
  // Central drive, nozzles, cowling and rear air intakes.
  p([-176, -54, 7, -56, 283, -8, 319, 2, 63, 61, -134, 61, -212, 29, -219, -20], ink, ink, 5)
  p(
    [-219, -28, -156, -33, -118, 0, -155, 34, -218, 27],
    grad(-32, 37, '#7796cd', '#203461', ink, '#526491'),
    ink,
    3,
  )
  p([-219, -19, -185, -10, -189, 22, -220, 20], '#061730')
  p(
    [-197, -49, -53, -57, -28, 61, -194, 48, -210, 32, -183, 2],
    grad(-52, 39, '#233e7a', '#7691bf', '#19284d', ink),
    ink,
    2,
  )
  for (const sign of [-1, 1]) {
    c.save()
    c.scale(1, sign)
    p([-250, 52, -178, 41, -93, 60, -113, 93, -235, 108, -259, 93], ink, ink, 3)
    p(
      [-250, 56, -211, 49, -191, 65, -211, 102, -248, 101],
      grad(55, 107, '#94b0dc', '#283d66', ink, '#6a88be'),
      ink,
      2,
    )
    for (let a = 0; a < 3; a++) {
      const x = -241 + a * 8
      p([x, 56, x + 4, 55, x + 3, 101, x - 1, 100], '#7a97bf80')
    }
    p(
      [-218, 39, -137, 26, 61, 50, -16, 80, -176, 111, -210, 103, -192, 76],
      grad(32, 110, '#8ea5d9', '#eaf8ff', '#788ec1', '#1b284e'),
      ink,
      2.4,
    )
    p([-210, 43, -148, 35, 18, 49, -95, 78, -195, 79], grad(36, 87, '#c7d8ff', '#fff', '#a5bbdd'))
    p([-199, 78, -74, 78, 23, 54, -19, 75, -175, 105, -211, 101], grad(71, 109, shade, blue, ink), ink, 1.4)
    p([-195, 82, -38, 71, -89, 86, -174, 97, -202, 97], shade)
    p([-190, 83, -67, 77, -122, 85, -196, 91], light)
    p([-195, 49, -147, 42, -89, 53, -146, 69, -194, 73], blue)
    p([-196, 51, -155, 48, -137, 52, -195, 58], light)
    p([-160, 67, -112, 57, -44, 59, -108, 70], ink)
    for (let i = 0; i < 4; i++) {
      const x = -139 + i * 14
      p([x, 66 - i * 1.2, x + 10, 61 - i * 0.8, x + 15, 61 - i * 0.8, x + 6, 66 - i * 1.2], '#91acde')
    }
    p([-61, 58, -37, 53, -16, 54, -45, 62], gold)
    p([-213, 49, -247, 47, -288, 17, -286, 10, -233, 20, -175, 45], ink, ink, 2)
    p([-220, 41, -246, 41, -287, 12, -236, 23, -199, 40], blue)
    p([-264, 25, -284, 13, -243, 22, -227, 28], glint)
    c.restore()
  }
  // Foreshortened hull and split nose.
  path(
    'M-175 -7 L-115 -56 Q-32 -88 128 -50 L324 -4 Q346 2 307 14 L108 53 Q44 69 -62 57 L-156 28Z',
    grad(-66, 65, '#effbff', '#c7daef', '#718ab5', '#142341'),
    ink,
    3,
  )
  path(
    'M-151 -21 L-106 -53 Q-26 -79 135 -46 L324 -4 L150 1 L-111 11Z',
    grad(-60, 9, '#b7d8ff', '#fbffff', '#ecf6ff'),
  )
  path('M-102 -54 Q3 -86 186 -34 L83 -50 L-24 -59Z', '#fff')
  p([-137, 20, -48, 5, 328, -3, 301, 8, 141, 25, 36, 40, -60, 40], grad(1, 44, '#ddefff', '#a5bfe0', '#5c74a7'))
  p([-116, 28, 21, 39, 130, 24, 280, 12, 113, 46, 30, 57, -62, 51], shade)
  p([-107, 31, 5, 42, 103, 34, 240, 19, 114, 43, 21, 52, -55, 45], blue)
  p([-23, 46, 80, 41, 160, 31, 70, 48, 20, 50], light)
  p([152, -37, 320, -4, 328, 0, 278, 0, 223, -9, 174, -14], blue)
  p([151, -37, 275, -13, 318, -4, 260, -10, 176, -25], light)
  p([172, -28, 281, -6, 249, -9, 182, -19], glint)
  p([162, -14, 299, 0, 316, 2, 194, 12, 123, 13], '#fcffff')
  p([283, 7, 331, 0, 302, 9, 254, 15], ink)
  p([93, 23, 110, 2, 143, 4, 125, 18], gold)
  p([118, 21, 144, 1, 154, 3, 133, 20], ink)
  p([137, 19, 159, 2, 175, 3, 154, 16], '#d1e4fa')
  p([203, -4, 272, 0, 246, 5, 195, 2], '#6d8bc5')
  // Spine, glass canopy and reflected starlight.
  path('M-180 -8 L-138 -37 L-56 -50 L-14 -37 L-36 14 L-122 22Z', grad(-47, 14, light, blue, shade, ink), ink, 2)
  p([-184, -12, -135, -36, -47, -44, -108, -25, -167, 0], '#f9fbff')
  p([-169, -12, -123, -28, -90, -29, -149, -9], light)
  p([-163, 6, -135, -2, -78, 1, -63, 19, -118, 17], blue)
  for (let i = 0; i < 4; i++) {
    const x = -137 + i * 13
    p([x, 4, x + 6, 4, x + 11, 12, x + 4, 12], ink)
  }
  path(
    'M-79 -28 Q-51 -78 39 -57 Q100 -43 149 -12 Q133 8 32 24 Q-49 30 -79 -28Z',
    grad(-55, 28, '#6780a9', '#b5dcf8', ink, shade),
    ink,
    3,
  )
  path(
    'M-68 -29 Q-39 -78 51 -50 Q101 -34 133 -12 Q79 12 3 13 Q-49 11 -68 -29Z',
    grad(-61, 15, '#b2fdff', blue, shade, '#0b1240', '#101838'),
    ink,
    2,
  )
  path(
    'M-55 -40 Q-30 -71 51 -48 Q84 -38 119 -17 Q58 -39 -8 -31Z',
    line(c, -51, -28, 113, -25, glint, light, blue),
  )
  path('M-53 -38 Q-27 -72 68 -40 Q4 -56 -26 -33Z', '#ffffffbe')
  path('M-6 -38 L-26 -17 L-20 -3 L28 5 L106 -11 Q68 -40 -6 -38Z', '#120e3e72')
  path('M-48 -10 Q4 20 124 -11 Q80 10 5 12Z', light)
  path('M-4 -56 Q-42 -31 -14 9 L-23 9 Q-52 -34 -15 -56Z', ink)
  path('M-2 -53 Q-32 -36 -25 -19 Q-27 -37 2 -52Z', '#ffffffbc')
  p([1, 23, 87, 13, 78, 23, 34, 31, -9, 33], ink)
  p([14, 25, 71, 17, 58, 23, 9, 29], light)
  for (let i = 0; i < 3; i++) {
    const x = 161 + i * 14
    p([x, 24 - i * 2, x + 7, 17 - i, x + 15, 16 - i, x + 8, 23 - i * 2], ink)
  }
  p([-130, -50, -208, -90, -242, -89, -189, -48, -128, -32], ink, ink, 2)
  p([-133, -47, -211, -88, -236, -87, -197, -60, -165, -46], blue)
  p([-210, -87, -236, -87, -203, -69, -181, -70], glint)
  // Fine piping, hot nozzles and navigation markers.
  c.globalCompositeOperation = 'lighter'
  for (const [x, y, strength] of jets) {
    c.save()
    c.translate(x - 4, y)
    c.scale(strength, 1.6 * strength)
    halo(c, 0, 0, 38, '#e0ffff', light + 'da', blue + '4a', blue + '00')
    c.fillStyle = '#f3ffff'
    c.beginPath()
    c.ellipse(0, 0, 7, 13, 0, 0, TAU)
    c.fill()
    c.restore()
  }
  for (const [x, y, t] of [
    [-288, 181, '#fb5369'],
    [-288, -181, light],
    [299, -3, light],
    [-56, -51, light],
  ]) {
    halo(c, x, y, 21, '#fff', t + '95', t + '00')
    sparkle(c, x, y, 8)
  }
  c.globalCompositeOperation = 'source-over'
  fleet.set(index, canvas)
  return canvas
}

const chips = new Map()
export function sprite(source, width = 156) {
  if (chips.has(source)) return chips.get(source)
  const preview = surface(width, Math.round((source.height * width) / source.width))
  const ctx = preview.getContext('2d')
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(source, 0, 0, preview.width, preview.height)
  chips.set(source, preview)
  return preview
}
