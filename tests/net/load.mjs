import { assert, delay, server, join } from './harness.mjs'

const count = Number(process.argv[2] || 32)
const seconds = Number(process.argv[3] || 15)
assert.ok(Number.isInteger(count) && count > 0 && count <= 144)
assert.ok(Number.isFinite(seconds) && seconds > 0)
const s = await server()
try {
  const start = performance.now()
  const rtts = []
  let total = 0
  let max = 0
  let done = false
  const peers = []
  for (let i = 0; i < count; i += 8) {
    peers.push(
      ...(await Promise.all(
        Array.from({ length: Math.min(8, count - i) }, (_, j) =>
          join(s, (i + j) % 4, 'pilot' + (i + j), '', i + j >= 64),
        ),
      )),
    )
  }
  console.log(count, 'WebSockets ready in', Math.round(performance.now() - start), 'ms')
  const opened = performance.now()
  const monitor = async () => {
    for (let n = 0; n < seconds; n++) {
      await delay(1000)
      const data = await s.state()
      assert.equal(data.clients, count)
      max = Math.max(max, data.rss)
      if (n % 5 === 0 || n + 1 >= seconds)
        console.log({
          sec: n + 1,
          clients: data.clients,
          tasks: data.tasks,
          MiB: +(data.rss / 1048576).toFixed(1),
          objects: data.objects,
          roomHz: data.rooms.map((r) => r.hz).join('/'),
          maxStepUs: Math.max(...data.rooms.map((r) => r.peakUs)),
          polls: data.rooms.reduce((a, r) => a + r.qps, 0),
        })
    }
    done = true
  }
  const drive = async (peer, i) => {
    let n = 0
    while (!done) {
      const t = performance.now()
      const angle = i + n++ / 16
      await peer.poll(Math.round(100 * Math.cos(angle)), Math.round(100 * Math.sin(angle)), n % 100 < 25)
      const elapsed = performance.now() - t
      rtts.push(elapsed)
      total++
      await delay(Math.max(1, 50 - elapsed))
    }
    await peer.leave()
  }
  await Promise.all([monitor(), ...peers.map(drive)])
  const duration = (performance.now() - opened) / 1000
  rtts.sort((a, b) => a - b)
  const pct = (f) => +rtts[Math.floor(f * rtts.length)].toFixed(2)
  console.log({
    snapshots: total,
    perSecond: Math.round(total / duration),
    p50ms: pct(0.5),
    p95ms: pct(0.95),
    p99ms: pct(0.99),
    peakSampleMiB: +(max / 1048576).toFixed(1),
  })
  await delay(200)
  const final = await s.state()
  assert.equal(final.clients, 0)
  assert.ok(final.rooms.every((r) => r.players === 0 && r.reserved === 0 && r.watchers === 0))
} finally {
  await s.stop()
}
