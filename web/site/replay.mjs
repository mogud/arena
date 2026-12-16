import { nickname } from './dom.mjs'
import { clamp } from './flight.mjs'

// .arena v1 = LAR1 + u32 metadata length + UTF-8 JSON + fixed snapshots.
// Session keys, IPs, URLs, admin state and control messages are never part
// of the recording. Tick order and lengths are checked before playback.
const size = 1008
const limit = 1501
const maxMeta = 196608
const word = (b, i) => b[i] + b[i + 1] * 256

export class Recorder {
  constructor() {
    this.clear()
  }
  clear() {
    this.round = -1
    this.frames = []
    this.crew = []
    this.lastNames = ''
    this.tick = -2
    this.origin = 0
    this.saved = 0
  }
  add(frame, names, pilot) {
    const round = word(frame, 4),
      tick = word(frame, 6)
    if (round !== this.round) this.clear()
    if (
      (tick - this.tick < 2 && tick < 2700) ||
      tick === this.tick ||
      this.tick >= 2700 ||
      this.frames.length >= limit
    )
      return
    if (this.frames.length === 0) {
      this.origin = tick
      this.me = pilot
      this.round = round
      this.date = Date.now()
    }
    const key = names.join('|')
    if (this.crew.length === 0 || key !== this.lastNames) {
      this.crew.push([this.frames.length, names.slice()])
      this.lastNames = key
    }
    this.frames.push(frame)
    this.tick = tick
  }
  get duration() {
    return (this.tick - this.origin) / 30
  }
  file() {
    if (!this.frames.length) throw Error('还没有录制画面')
    const header = new TextEncoder().encode(
      JSON.stringify({
        me: this.me,
        date: this.date,
        crew: this.crew,
        count: this.frames.length,
      }),
    )
    if (header.length > maxMeta) throw Error('本局名单变化过多，无法保存')
    const data = new Uint8Array(8 + header.length + this.frames.length * size)
    data.set([76, 65, 82, 49])
    new DataView(data.buffer).setUint32(4, header.length, true)
    data.set(header, 8)
    let pos = 8 + header.length
    for (const frame of this.frames) {
      data.set(frame, pos)
      pos += size
    }
    return data.buffer
  }
}

export class Tape {
  constructor(buffer) {
    function valid(ok) {
      if (!ok) throw Error('无效或不兼容的 .arena 录像')
    }
    valid(
      buffer instanceof ArrayBuffer &&
        buffer.byteLength >= 10 &&
        buffer.byteLength <= size * limit + maxMeta + 8,
    )
    const v = new DataView(buffer)
    valid(v.getUint32(0, false) === 0x4c415231)
    const n = v.getUint32(4, true)
    valid(n <= maxMeta && 8 + n < buffer.byteLength)
    let meta
    try {
      meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 8, n)))
    } catch {
      valid(false)
    }
    const m = meta?.count
    valid(Number.isInteger(m) && m > 0 && m <= limit && 8 + n + m * size === buffer.byteLength)
    valid(Number.isInteger(meta.me) && meta.me >= -1 && meta.me < 16)
    valid(Number.isFinite(meta.date) && meta.date >= 0 && meta.date < 8640000000000000)
    valid(Array.isArray(meta.crew) && meta.crew.length > 0 && meta.crew.length <= m)
    this.me = meta.me
    this.date = meta.date
    this.frames = []
    this.times = []
    this.names = []
    this.file = buffer
    let prev = -1
    for (const entry of meta.crew) {
      valid(Array.isArray(entry) && entry.length === 2)
      const [index, names] = entry
      valid(Number.isInteger(index) && index > prev && index < m && (prev !== -1 || index === 0))
      valid(
        Array.isArray(names) &&
          names.length === 16 &&
          names.every((s) => typeof s === 'string' && s.length <= 32),
      )
      prev = index
    }
    let k = 0,
      names = [],
      last = -1,
      start = 0,
      round = 0
    for (let i = 0; i < m; i++) {
      const frame = new Uint8Array(buffer, 8 + n + i * size, size)
      const tick = word(frame, 6)
      if (i === 0) {
        start = tick
        round = word(frame, 4)
      }
      valid(
        frame[0] === 76 &&
          frame[1] === 65 &&
          frame[2] === 1 &&
          word(frame, 4) === round &&
          tick > last &&
          tick < 3000,
      )
      valid(
        word(frame, 8) === 2700 &&
          word(frame, 10) === 300 &&
          word(frame, 12) === 1320 &&
          word(frame, 14) === 30,
      )
      for (let j = 16; j < 432; j += 26)
        valid(frame[j] < 16 && frame[j + 1] < 6 && frame[j + 16] <= 180 && frame[j + 17] <= 9)
      for (let j = 436; j < 528; j += 6) valid(word(frame, j) > 0 && word(frame, j) <= 128)
      for (let j = 532; j < size; j += 5) valid(frame[j] >= 1 && frame[j] <= 3)
      last = tick
      if (k < meta.crew.length && meta.crew[k][0] === i) names = meta.crew[k++][1].map(nickname)
      this.frames.push(frame)
      this.names.push(names)
      this.times.push((tick - start) / 30)
    }
    this.duration = this.times.at(-1)
    this.time = 0
    this.index = -1
    this.speed = 1
    this.paused = false
  }
  seek(game, time, jump = true) {
    this.time = clamp(time, 0, this.duration)
    let a = 0,
      b = this.times.length
    while (b - a > 1) {
      const mid = (a + b) >> 1
      if (this.times[mid] <= this.time) a = mid
      else b = mid
    }
    if (this.index !== a || jump) {
      this.index = a
      game.receive(this.frames[a], jump)
      game.labels = this.names[a]
    }
    if (this.time >= this.duration) this.paused = true
  }
  get age() {
    return Math.max(0, this.time - this.times[this.index])
  }
}

// Open during flight so the write transaction can start synchronously
// in the leave handler, even when the player immediately reloads.
let db = null,
  opening = null
export function storageReady() {
  if (db) return Promise.resolve(db)
  if (opening) return opening
  opening = new Promise((ok, fail) => {
    const open = indexedDB.open('lin-arena', 1)
    open.onupgradeneeded = () => open.result.createObjectStore('tape')
    open.onsuccess = () => {
      db = open.result
      db.onversionchange = () => {
        db.close()
        db = null
        opening = null
      }
      db.onclose = () => {
        db = null
        opening = null
      }
      ok(db)
    }
    open.onerror = () => fail(open.error)
  }).finally(() => {
    opening = null
  })
  return opening
}
export function latest(write) {
  if (!db) return storageReady().then(() => latest(write))
  return new Promise((ok, fail) => {
    const tx = db.transaction('tape', write ? 'readwrite' : 'readonly')
    const store = tx.objectStore('tape')
    const request = write ? store.put(write, 'last') : store.get('last')
    tx.oncomplete = () => ok(request.result)
    tx.onabort = () => fail(tx.error)
    if (write) tx.commit?.()
  })
}
export function download(buffer) {
  const link = document.createElement('a')
  const blob = new Blob([buffer], { type: 'application/octet-stream' })
  link.href = URL.createObjectURL(blob)
  link.download = 'LinArena-' + new Date().toISOString().slice(0, 19).replace(/:/g, '-') + '.arena'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 8000)
}
