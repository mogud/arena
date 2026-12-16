import { createRequire } from 'node:module'
import { InviteByte, InviteBuild, InviteRow } from '../web/site/build/controls.mjs'
import assert from 'node:assert/strict'
const jsqr = createRequire(new URL('../.lin/qa/package.json', import.meta.url))('jsqr')

for (const raw of [
  'http://192.168.1.23:8787/?room=2',
  'http://172.31.255.254:65535/?room=4',
  'http://10.0.0.1:1/?room=1',
  'x'.repeat(42),
]) {
  const bytes = new TextEncoder().encode(raw)
  bytes.forEach((v, i) => InviteByte(i, v))
  const size = InviteBuild(bytes.length)
  assert.equal(size, 29)
  const w = (size + 8) * 6
  const rgba = new Uint8ClampedArray(w * w * 4).fill(255)
  for (let y = 0; y < size; y++) {
    const row = InviteRow(y)
    for (let x = 0; x < size; x++) {
      if (row & (1 << x)) {
        for (let k = 0; k < 6; k++)
          for (let j = 0; j < 6; j++) {
            const n = (((y + 4) * 6 + k) * w + (x + 4) * 6 + j) * 4
            rgba[n] = rgba[n + 1] = rgba[n + 2] = 0
          }
      }
    }
  }
  assert.equal(jsqr(rgba, w, w)?.data, raw)
}
assert.equal(InviteBuild(43), 0)
console.log('PASS Lin JS QR symbols decoded by jsQR')
