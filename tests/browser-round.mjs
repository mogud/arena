import assert from 'node:assert/strict'
import { launch, visit, shot, pilot, healthy, delay, label } from './browser-lib.mjs'
import { Tape } from '../web/site/replay.mjs'
import { readFileSync } from 'node:fs'

import { server } from './net/harness.mjs'

const local = process.argv[2] ? null : await server()
const chrome = await launch()
try {
  const p = await visit(chrome, process.argv[2] || local.base)
  if ((await p.textContent('#playText')).includes('加入')) {
    await p.click('#mode')
    await p.click('#practice')
  }
  const start = performance.now()
  await pilot(p, 'Pilot', 0)
  await p.keyboard.down('KeyW')
  await p.keyboard.down('Space')
  await delay(580)
  await p.keyboard.up('Space')
  await p.keyboard.up('KeyW')
  await p.click('#menu')
  await label(p, 'dialogTitle', '游戏暂停')
  const stopped = await p.textContent('#timeLeft')
  await delay(1120)
  assert.equal(await p.textContent('#timeLeft'), stopped)
  await p.click('#resume')
  await p.mouse.move(250, 510)
  await p.mouse.down()
  const motion = setInterval(async () => {
    const angle = performance.now() * 0.00144
    await p.mouse.move(680 + 420 * Math.cos(angle), 365 + 256 * Math.sin(angle)).catch(() => {})
  }, 178)
  motion.unref()
  await label(p, 'timeLeft', '01:25')
  await shot(p, 'round')
  await p.waitForFunction(() => document.querySelector('#clock').classList.contains('surge'), null, {
    timeout: 55000,
  })
  await shot(p, 'surge')
  await p.waitForSelector('#rematch', { timeout: 130000 })
  clearInterval(motion)
  await p.mouse.up()
  await shot(p, 'result')
  console.log(
    'Round completed after',
    ((performance.now() - start) / 1000).toFixed(2),
    's',
    await p.locator('#winner').textContent(),
  )
  const save = p.waitForEvent('download')
  await p.click('#exportRound')
  const downloaded = await save
  const raw = readFileSync(await downloaded.path())
  const tape = new Tape(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength))
  assert.equal(tape.duration, 90)
  assert.ok(tape.frames.length >= 1350)
  assert.equal(tape.names[0][0], 'Pilot')
  console.log('full round export', raw.byteLength, 'bytes', tape.frames.length, 'frames')
  await p.click('#rematch')
  await label(p, 'timeLeft', '01:30')
  assert.equal(await p.textContent('#points'), '0')
  await p.click('#menu')
  await p.click('#leave')
  await p.click('#recordings')
  await p.setInputFiles('#openFile', { name: 'demo.arena', mimeType: 'application/octet-stream', buffer: raw })
  await p.waitForSelector('#seek')
  await p.locator('#seek').focus()
  await p.keyboard.press('End')
  await label(p, 'position', '01:30 / 01:30')
  await p.click('#toggleReplay')
  await label(p, 'position', '00:00 / 01:30')
  healthy()
  console.log('PASS real duration, pause, surge, result, rematch, imported full recording and seek')
} finally {
  await chrome.close()
  await local?.stop()
}
