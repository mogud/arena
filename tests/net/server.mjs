import { readFileSync, readdirSync } from 'node:fs'
import { assert, delay, server, join, connection, admin } from './harness.mjs'

const s = await server()
try {
  const home = await fetch(s.base)
  assert.equal(home.status, 200)
  const html = await home.text()
  assert.match(html, /Lin Arena/)
  assert.match(html, /data-host="native"/)
  const files = readdirSync('web/site', { recursive: true, withFileTypes: true }).filter(
    (f) => f.isFile() && f.name !== 'index.html',
  )
  for (const file of files) {
    const path = file.name === 'engine.wasm' || file.name === 'controls.mjs' ? 'build/' + file.name : file.name
    const res = await fetch(s.base + path)
    assert.equal(res.status, 200, path)
    const bytes = Buffer.from(await res.arrayBuffer())
    assert.equal(bytes.length, +res.headers.get('content-length'), path)
    assert.ok(bytes.equals(readFileSync('web/site/' + path)), path)
  }
  console.log('PASS', files.length, 'embedded assets match the Pages directory')
  assert.equal((await fetch(s.base + 'src/main.lin')).status, 404)
  const before = await s.state()
  assert.equal(before.rooms.length, 4)
  assert.deepEqual(
    before.rooms.map((r) => r.level),
    [0, 1, 2, 1],
  )
  const query = await connection(s.url, 'status')
  assert.equal(JSON.parse(await query.next()).rooms.length, 4)
  await query.next()
  assert.ok(!before.lan && !JSON.stringify(before).includes(s.key))
  const a = await join(s, 0, '青鸟')
  const b = await join(s, 0, 'Vega')
  const observer = await join(s, 0, 'Scout', '', true)
  const other = await join(s, 1, 'Nova')
  assert.equal(observer.slot, -1)
  assert.ok(!other.names.includes('青鸟'))
  assert.equal(observer.names[a.slot], '青鸟')
  assert.equal(observer.names[b.slot], 'Vega')
  const origin = b.last.pilot(a.slot)
  for (let i = 0; i < 9; i++) {
    await Promise.all([a.poll(100, 0, true), b.poll(-70, 65), observer.poll()])
    await delay(42)
  }
  assert.equal(a.names[b.slot], 'Vega')
  const seen = observer.last.pilot(a.slot)
  assert.ok(seen.ack > 0 && seen.id === origin.id && seen.x !== origin.x)
  assert.equal((await s.state()).rooms[0].players, 2)
  a.ws.close()
  await delay(150)
  assert.equal((await s.state()).rooms[0].reserved, 1)
  const resumed = await join(s, 0, '青鸟', a.token)
  assert.ok(resumed.resumed && resumed.token !== a.token)
  assert.equal(resumed.slot, a.slot)
  assert.equal(resumed.last.pilot(a.slot).id, origin.id)
  const expired = await connection(s.url, 'join|0|0|' + a.token + '|Retry')
  assert.equal(await expired.next(), 'error|expired')
  const no = await connection(s.url, 'admin|0|bad|bots|1')
  assert.equal((await no.next()).close, 1008)
  assert.equal(await admin(s, 0, 'bots', 12), 12)
  assert.equal((await s.state()).rooms[0].bots, 12)
  assert.equal((await s.state()).rooms[1].bots, 5)
  const prev = observer.last.round
  await admin(s, 0, 'reset')
  const reset = await observer.poll()
  assert.equal(reset.round, prev + 1)
  assert.ok(reset.tick < 12)
  await Promise.all([resumed.leave(), b.leave(), observer.leave(), other.leave()])
  await delay(100)
  const after = await s.state()
  assert.equal(after.clients, 0)
  assert.equal(after.rooms[0].reserved, 0)
  assert.ok(after.tasks > 0 && after.objects > 0)
  console.log('PASS 2 pilots, spectator, isolation, reconnect with key rotation, admin, reset, leave')
} finally {
  await s.stop()
}
