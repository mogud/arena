import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as controls from '../web/site/build/controls.mjs'

const raw = readFileSync('web/site/build/engine.wasm')
const {
  instance: { exports: game },
} = await WebAssembly.instantiate(raw, {})
const native = readFileSync('.lin/tmp/native.frames')
const size = game.Init()
assert.equal(native.length, size * 3010)
assert.equal(game.Start(54321, 8, 1, 1), 0)
const memory = game.memory.buffer
const frame = Buffer.from(memory, game.Buffer(), size)
const view = new Float64Array(memory, game.View(), 1024)
for (let i = 0; i < 3010; i++) {
  game.Step(
    0,
    ((Math.floor(i / 35) * 31) % 201) - 100,
    ((Math.floor(i / 27) * 71) % 201) - 100,
    +(i % 69 < 30),
    i + 1,
  )
  game.Sample(0, 0, 0, 0, 0, 1 / 60, 0.02, 0.001)
  game.Capture()
  const expected = native.subarray(i * size, (i + 1) * size)
  if (!frame.equals(expected)) {
    const j = frame.findIndex((b, n) => b !== expected[n])
    assert.fail('tick ' + i + ' offset ' + j + ': WASM ' + frame[j] + ' native ' + expected[j])
  }
  assert.equal(view[4], 9)
  assert.equal(view[1], i < 2999 ? 1 : 2)
}
assert.ok(game.memory.buffer === memory)
assert.equal(game.Receive(1), 1)
game.Sample(1, 0, 90, 80, 1, 0.016, 0.12, 0.012)
assert.ok(view.every(Number.isFinite))
frame[1] = 0
assert.equal(game.Receive(0), 0)
assert.equal(controls.Axes(0, 0, 1, 0.1), 25700)
assert.equal(controls.Axes(100, 0, 1, 0) & 255, 200)
assert.equal(controls.Window(4000), 9)
assert.equal(controls.Window(15), 3)
assert.equal(controls.RetryDelay(10), 1920)
console.log('PASS native/WASM: 3010 identical frames, JS input + pacing')
