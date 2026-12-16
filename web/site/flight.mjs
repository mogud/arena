// The only translation between Lin's numeric view buffer and browser objects.
import { backdrop } from './sky.mjs'

export const botNames = [
  '流星',
  'Vega',
  '脉冲',
  '彗尾',
  'Atlas',
  '空谷',
  '白夜',
  '星野',
  'Lyra',
  '冻雨',
  '银河',
  'Rigel',
  'Aurora',
  'Echo',
  '猎户',
  '柠檬',
]
export const levels = ['轻松', '标准', '挑战']
export const rooms = ['晨曦环', '星云港', '远日点', '极光湾']
export const clock = (s) =>
  Math.floor(s / 60)
    .toString()
    .padStart(2, '0') +
  ':' +
  Math.floor(s % 60)
    .toString()
    .padStart(2, '0')
export const clamp = (x, min, max) => Math.min(max, Math.max(min, x))
export const newSeed = () => Math.floor(Math.random() * 1e9)

export class Flight {
  static async load() {
    const response = await fetch('./build/engine.wasm')
    if (!response.ok) throw Error('WASM ' + response.status)
    const { instance } = await WebAssembly.instantiate(await response.arrayBuffer(), {})
    return new Flight(instance.exports)
  }
  constructor(wasm) {
    this.wasm = wasm
    this.length = wasm.Init()
    this.sky = backdrop(wasm)
    this.bytes = new Uint8Array(wasm.memory.buffer, wasm.Buffer(), this.length)
    this.view = new Float64Array(wasm.memory.buffer, wasm.View(), 1024)
    this.ships = Array.from({ length: 16 }, (_, i) => ({ i }))
    this.rocks = Array.from({ length: 16 }, (_, i) => ({ i }))
    this.gems = Array.from({ length: 96 }, (_, i) => ({ i }))
    this.order = []
    this.labels = []
    this.stamp = 0
  }
  start({ seed = newSeed(), bots = 5, color = 0, pilot = true, name, level = 0 }) {
    this.me = this.wasm.Start(seed, bots, color, +pilot)
    this.wasm.Difficulty(level)
    this.labels = Array(16).fill('')
    if (pilot) this.labels[this.me] = name
    this.stamp++
    return this.me
  }
  step(input) {
    this.wasm.Step(this.me, input.x, input.y, +input.boost, ++this.stamp)
  }
  snapshot() {
    this.wasm.Capture()
    return this.bytes.slice()
  }
  receive(bytes, jump = false) {
    if (bytes.byteLength !== this.length) throw Error('状态长度不匹配')
    this.bytes.set(bytes)
    if (!this.wasm.Receive(+jump)) throw Error('状态格式不匹配')
    this.stamp++
  }
  sample(mode, input, dt, latency, age) {
    this.wasm.Sample(mode, this.me, input.x, input.y, +input.boost, dt, latency, age)
    const b = this.view
    this.tick = b[0]
    this.round = b[1]
    this.surge = !!b[2]
    this.remaining = b[3]
    this.radius = b[5]
    this.rest = b[6]
    this.until = b[7]
    for (let i = 0; i < 16; i++) {
      const p = this.ships[i],
        k = 32 + i * 24
      p.id = b[k]
      if (!p.id) continue
      p.color = b[k + 1]
      p.bot = !!(b[k + 2] & 1)
      p.away = !!(b[k + 2] & 2)
      p.fast = !!(b[k + 2] & 4)
      p.locked = !!(b[k + 2] & 8)
      p.x = b[k + 3]
      p.y = b[k + 4]
      p.vx = b[k + 5]
      p.vy = b[k + 6]
      p.speed = Math.hypot(p.vx, p.vy)
      p.tx = b[k + 7]
      p.ty = b[k + 8]
      p.points = b[k + 9]
      p.fuel = b[k + 10]
      p.combo = b[k + 11]
      p.chain = b[k + 12]
      p.shield = b[k + 13]
      p.stun = b[k + 14]
      p.gems = b[k + 15]
      p.best = b[k + 16]
      p.ack = b[k + 17]
      p.rank = b[k + 18]
      p.multiplier = b[k + 19]
      p.name = p.bot ? botNames[i] : this.labels[i] || '飞行员 ' + (i + 1)
    }
    this.order.length = b[4]
    for (let i = 0; i < this.order.length; i++) this.order[i] = this.ships[b[16 + i]]
    for (let i = 0; i < 16; i++) {
      const a = this.rocks[i],
        k = 416 + i * 3
      a.x = b[k]
      a.y = b[k + 1]
      a.r = b[k + 2]
    }
    for (let i = 0; i < 96; i++) {
      const g = this.gems[i],
        k = 464 + i * 3
      g.x = b[k]
      g.y = b[k + 1]
      g.kind = b[k + 2]
    }
  }
}
