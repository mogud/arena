import { server, assert, join, connection, delay, admin } from './harness.mjs'

const s = await server(['--bots', '0'])
try {
  const pilot = await join(s, 3, 'Rhea')
  pilot.ws.close()
  await delay(250)
  const dropped = await s.state()
  assert.equal(dropped.rooms[3].reserved, 1)
  await admin(s, 3, 'bots', 16)
  assert.equal((await s.state()).rooms[3].bots, 15)
  // A new pilot may take a bot's berth but cannot steal a reconnect seat.
  const nova = await join(s, 3, 'Nova')
  assert.notEqual(nova.slot, pilot.slot)
  assert.equal((await s.state()).rooms[3].bots, 14)
  for (let i = 0; i < 16; i++) {
    await delay(1000)
    await nova.poll()
    if (i === 9) assert.equal((await s.state()).rooms[3].reserved, 1)
  }
  const expired = await s.state()
  assert.equal(expired.rooms[3].reserved, 0)
  assert.equal(expired.rooms[3].bots, 15)
  assert.equal(expired.rooms[3].players, 1)
  const attempt = await connection(s.url, 'join|3|0|' + pilot.token + '|Rhea')
  assert.equal(await attempt.next(), 'error|expired')
  await nova.leave()
  assert.equal((await s.state()).rooms[3].bots, 16)
  console.log('PASS 15 s reconnect grace, seat removal, bot replacement and restoration')
} finally {
  await s.stop()
}
