import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'

export { assert, delay }

export async function server(extra = []) {
  const exe = resolve(
    process.env.ARENA_BIN || (process.platform === 'win32' ? '.lin/bin/LinArena.exe' : '.lin/bin/LinArena'),
  )
  const child = spawn(exe, ['--no-open', '--port', '0', ...extra], { windowsHide: true })
  const done = once(child, 'exit')
  done.then(([code]) => {
    if (!child.killed) console.error('server exited', code, text.replace(/#host=\S+/, '<private>'))
  })
  const cleanup = () => child.kill()
  process.on('exit', cleanup)
  child.stderr.pipe(process.stderr)
  let text = ''
  child.stdout.on('data', (b) => {
    text += b
  })
  for (let n = 0; n < 500; n++) {
    const found = text.match(/Host\s+(http:\/\/127\.0\.0\.1:\d+\/)#host=([\w-]{32})/)
    if (found) {
      const [, base, key] = found
      const url = base.replace('http:', 'ws:') + 'socket'
      const state = async () => (await fetch(base + 'api/arena', { signal: AbortSignal.timeout(4000) })).json()
      const stop = async () => {
        process.off('exit', cleanup)
        child.kill()
        await done
      }
      return { base, key, url, state, stop, child }
    }
    if (child.exitCode !== null) break
    await delay(20)
  }
  cleanup()
  throw Error('Server failed to start: ' + text.replace(/#host=\S+/, '<private>'))
}

export async function connection(url, hello) {
  const ws = new WebSocket(url)
  ws.binaryType = 'arraybuffer'
  const incoming = [],
    waiting = []
  const push = (item) => (waiting.length ? waiting.shift()(item) : incoming.push(item))
  ws.onmessage = (e) => push(e.data)
  ws.onclose = (e) => push({ close: e.code })
  await new Promise((ok, fail) => {
    ws.onopen = ok
    ws.onerror = () => fail(Error('WebSocket failed to open'))
  })
  ws.send(hello)
  const next = () =>
    new Promise((ok, fail) => {
      if (incoming.length) return ok(incoming.shift())
      const t = setTimeout(() => fail(Error('Server reply timed out')), 5000)
      waiting.push((v) => {
        clearTimeout(t)
        ok(v)
      })
    })
  const peer = { ws, next, names: [], count: 0 }
  peer.frame = async () => {
    let item = await next()
    if (typeof item === 'string' && item.startsWith('names|')) {
      peer.names = item.split('|').slice(1)
      item = await next()
    }
    assert.ok(item instanceof ArrayBuffer, 'Expected a frame, received ' + String(item))
    assert.equal(item.byteLength, 1008)
    const b = Buffer.from(item)
    assert.equal(b.toString('ascii', 0, 2), 'LA')
    const read = (i) => b.readUInt16LE(i)
    const pilot = (i) => {
      const off = 16 + i * 26
      return {
        flags: b[off],
        id: read(off + 2),
        color: b[off + 1],
        x: (read(off + 4) - 32768) / 8,
        y: (read(off + 6) - 32768) / 8,
        points: read(off + 12) + read(off + 24) * 65536,
        ack: read(off + 14),
      }
    }
    peer.last = { round: read(4), tick: read(6), pilot, b }
    return peer.last
  }
  peer.poll = (x = 0, y = 0, boost = false) => {
    peer.count++
    ws.send(Uint8Array.of(peer.count, peer.count >> 8, x + 100, y + 100, Number(boost)))
    return peer.frame()
  }
  peer.leave = async () => {
    ws.send('leave')
    const e = await next()
    assert.ok(e.close, 'expected a close frame')
  }
  return peer
}

export async function join(s, room, name, token = '', watch = false) {
  const peer = await connection(s.url, [watch ? 'watch' : 'join', room, 3, token, name].join('|'))
  const welcome = await peer.next()
  assert.match(welcome, /^welcome\|/)
  const [, slot, fresh, resumed] = welcome.split('|')
  peer.slot = +slot
  peer.token = fresh
  peer.resumed = resumed === '1'
  await peer.frame()
  return peer
}

export async function admin(s, room, action, n = 0) {
  const a = await connection(s.url, ['admin', room, s.key, action, n].join('|'))
  const reply = await a.next()
  assert.match(reply, /^ok\|/)
  await a.next()
  return +reply.split('|')[1]
}
