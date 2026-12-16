import { RetryDelay, Window, Filter } from './build/controls.mjs'
import { nickname } from './dom.mjs'

const failure = {
  full: '该房间已满，请换一间或选择观战',
  expired: '重连保留时间已过，请重新加入',
  replaced: '该席位已由另一个连接接管',
  offline: '连接中断，请检查房主的服务器是否仍在运行',
  version: '客户端和服务器版本不一致',
}
export const native = document.documentElement.dataset.host === 'native'
export const localEndpoint = native
  ? (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/socket'
  : ''

export function hostKey() {
  if (!native) return ''
  const key = new URLSearchParams(location.hash.slice(1)).get('host')
  if (key) history.replaceState(null, '', location.pathname + location.search)
  try {
    if (key && /^[a-zA-Z0-9_-]{32}$/.test(key)) sessionStorage.setItem('host', key)
    return sessionStorage.getItem('host') || ''
  } catch {
    return key || ''
  }
}

export function endpoint(text) {
  let url
  try {
    url = new URL(text.trim())
  } catch {
    throw Error('请输入完整的 wss:// 服务器地址')
  }
  if (!['https:', 'wss:'].includes(url.protocol) || url.username || url.password || url.search || url.hash)
    throw Error('请使用不含密钥和参数的 WSS 地址')
  url.protocol = 'wss:'
  if (url.pathname === '/') url.pathname = '/socket'
  return url.href
}

// A fresh connection for admin actions keeps the private key off the
// gameplay channel. Only the native server's own page can use it.
async function command(url, data) {
  return new Promise((resolve, reject) => {
    const sock = new WebSocket(url)
    const end = (message, error) => {
      clearTimeout(timeout)
      sock.onclose = sock.onerror = null
      sock.close()
      if (error) reject(Error(error))
      else resolve(message)
    }
    const timeout = setTimeout(() => end(null, '服务器超时'), 4500)
    sock.onopen = () => sock.send(data)
    sock.onmessage = (e) => end(e.data)
    sock.onerror = sock.onclose = () => end(null, '无法连接或权限不足')
  })
}
export async function admin(key, room, op, value = 0) {
  if (!native || !key) throw Error('需要房主权限')
  const result = await command(localEndpoint, ['admin', room, key, op, value].join('|'))
  if (!result.startsWith('ok|')) throw Error('操作未生效')
  return +result.split('|')[1]
}
export async function status(url) {
  if (!url) return null
  const result =
    url === localEndpoint
      ? await (await fetch('./api/arena', { signal: AbortSignal.timeout(3800), cache: 'no-store' })).json()
      : JSON.parse(await command(url, 'status'))
  if (result?.protocol !== 1 || result.rooms?.length !== 4) throw Error('非 Lin Arena 服务器')
  // Only accept the known scalar fields, even for user-provided endpoints.
  const pick = (source, keys) =>
    Object.fromEntries(keys.map((k) => [k, Number.isFinite(source[k]) ? source[k] : 0]))
  const details = pick(result, ['up', 'clients', 'tasks', 'objects', 'rss', 'port'])
  details.lan = !!result.lan
  details.links =
    url === localEndpoint && Array.isArray(result.links)
      ? result.links.filter((x) => /^http:\/\/[\d.]+:\d+\/$/.test(x))
      : []
  details.rooms = result.rooms.map((r) =>
    pick(r, [
      'players',
      'watchers',
      'reserved',
      'bots',
      'desired',
      'level',
      'round',
      'tick',
      'hz',
      'meanUs',
      'peakUs',
      'qps',
      'bps',
    ]),
  )
  return details
}

export class Link {
  constructor(url, config, observe, events) {
    this.url = url
    this.room = config.room
    this.color = config.color
    this.name = config.name
    this.observe = observe
    this.events = events
    this.seq = 0
    this.rtt = -1
    this.received = 0
    this.retries = 0
    this.session = ''
    this.me = -1
    this.ready = false
    this.closed = false
    this.connected = false
    this.last = performance.now()
  }
  open() {
    if (this.closed) return
    this.waiting = []
    this.ready = false
    this.labels = []
    const ws = (this.ws = new WebSocket(this.url))
    ws.binaryType = 'arraybuffer'
    const timeout = setTimeout(() => this.disconnect(ws), 4800)
    let welcome = false
    ws.onopen = () =>
      ws.send([this.observe ? 'watch' : 'join', this.room, this.color, this.session, this.name].join('|'))
    ws.onmessage = (e) => {
      if (this.closed || ws !== this.ws) return
      if (typeof e.data === 'string') {
        const [kind, ...args] = e.data.split('|')
        if (kind === 'error') return this.fail(args[0])
        if (kind === 'names') {
          if (args.length !== 16) return this.fail('version')
          this.labels = args.map(nickname)
        } else if (kind === 'welcome') {
          const slot = Number(args[0])
          if (
            !Number.isInteger(slot) ||
            slot < -1 ||
            slot > 15 ||
            (!this.observe && (slot < 0 || !/^[\w-]{32}$/.test(args[1])))
          )
            return this.fail('version')
          this.me = slot
          this.session = args[1]
          welcome = true
        } else return this.fail('version')
        return
      }
      if (!welcome || e.data.byteLength !== 1008) return this.fail('version')
      const now = performance.now()
      const sent = this.waiting.shift()
      if (sent !== undefined) this.rtt = Filter(this.rtt, now - sent, 0.05, 5)
      this.last = now
      this.received += e.data.byteLength
      const first = !this.ready
      this.ready = true
      if (first) {
        clearTimeout(timeout)
        this.retries = 0
        this.events.joined(this.me, this.connected)
        this.connected = true
      }
      try {
        this.events.frame(new Uint8Array(e.data), this.labels, first)
      } catch {
        this.fail('version')
        return
      }
      if (first) {
        this.send()
        this.timer = setInterval(() => this.send(), 50)
      }
    }
    ws.onclose = () => {
      clearTimeout(timeout)
      if (!this.closed) this.disconnect(ws)
    }
    ws.onerror = () => {}
  }
  send() {
    if (!this.ready || this.ws.readyState !== 1) return
    const t = performance.now()
    if (t - this.last > 3200) return this.disconnect(this.ws)
    if (this.waiting.length >= Window(Math.max(0, this.rtt)) || this.ws.bufferedAmount > 1024) return
    const { x, y, boost } = this.events.input()
    this.seq = (this.seq + 1) & 65535
    this.ws.send(Uint8Array.of(this.seq, this.seq >> 8, x + 100, y + 100, +boost))
    this.waiting.push(t)
  }
  disconnect(sock) {
    if (this.closed || sock !== this.ws) return
    this.ws = null
    sock.onmessage = sock.onopen = sock.onclose = null
    sock.close()
    this.ready = false
    clearInterval(this.timer)
    if (!this.connected || this.retries > 8 || performance.now() - this.last > 15800)
      return this.fail('offline')
    this.events.lost(++this.retries)
    this.retry = setTimeout(() => this.open(), RetryDelay(this.retries - 1))
  }
  fail(reason) {
    this.close()
    this.events.error(failure[reason] || failure.offline)
  }
  close() {
    this.closed = true
    clearInterval(this.timer)
    clearTimeout(this.retry)
    const sock = this.ws
    if (sock) {
      if (sock.readyState === 1 && this.ready) sock.send('leave')
      sock.close()
    }
  }
}
