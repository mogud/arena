import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { launch, visit, shot, label, delay, pilot, healthy } from './browser-lib.mjs'
import { Tape } from '../web/site/replay.mjs'
import { server } from './net/harness.mjs'

const s = process.argv[2] ? null : await server()
const url = process.argv[2] || s.base
const chrome = await launch()
const practice = async (p) => {
  if ((await p.textContent('#playText')).includes('加入')) {
    await p.click('#mode')
    await p.click('#practice')
  }
}
try {
  const p = await visit(chrome, url)
  await practice(p)
  await p.fill('#name', 'MoGu')
  await p.locator('.swatch').first().click()
  await shot(p, 'hangar')
  await p.click('#sound')
  assert.match(await p.title(), /Lin Arena/)
  assert.equal(await p.getAttribute('#sound', 'title'), '开启音效')
  await p.click('#guide')
  await shot(p, 'guide')
  await p.click('#gotit')
  await p.click('#settings')
  await p.locator('#botCount').focus()
  await p.keyboard.press('Home')
  for (let n = 0; n < 3; n++) await p.keyboard.press('ArrowRight')
  await p.click('#done')
  await label(p, 'modeText', '3 个')
  await pilot(p, '曙光', 2)
  await p.keyboard.down('ArrowLeft')
  await p.keyboard.down('Space')
  await p.waitForFunction(() => parseInt(document.querySelector('#charge small').textContent) < 85)
  await p.keyboard.up('Space')
  await p.keyboard.up('ArrowLeft')
  await p.click('#board')
  await p.waitForSelector('#ranks .leader')
  assert.equal(await p.locator('#ranks .leader').count(), 4)
  await p.click('#backToGame')
  await p.click('#net')
  await label(p, 'target', '本地')
  await p.locator('#botCount').focus()
  await p.keyboard.press('ArrowRight')
  await delay(1250)
  await shot(p, 'local-monitor')
  await p.click('#close')
  await p.click('#menu')
  await p.click('#leave')
  await p.reload()
  await p.waitForSelector('#lobby:not([hidden])')
  await practice(p)
  assert.equal(await p.inputValue('#name'), '曙光')
  await p.click('#recordings')
  await p.waitForSelector('#viewTape')
  const download = p.waitForEvent('download')
  await p.click('#saveTape')
  const file = await download
  const raw = readFileSync(await file.path())
  const tape = new Tape(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength))
  assert.ok(tape.duration > 1)
  assert.equal(tape.names[0][0], '曙光')
  await p.click('#viewTape')
  await p.waitForSelector('#transport')
  await p.click('#toggleReplay')
  await p.click('#speed')
  await label(p, 'speed', '1.5')
  await shot(p, 'replay')
  await p.click('#menu')
  await p.click('#leave')
  await p.click('#recordings')
  await p.setInputFiles('#openFile', {
    name: 'bad.arena',
    mimeType: 'application/octet-stream',
    buffer: raw.subarray(0, 280),
  })
  await label(p, 'panelError', '无法读取')
  await p.click('#close')
  await p.click('#watch')
  await label(p, 'follow', '全景观战')
  await p.click('#next')
  await label(p, 'follow', '跟随')
  await p.click('#menu')
  await p.click('#leave')
  console.log('PASS practice, inputs, ranking, settings, observer, IndexedDB, replay, invalid file')
  await p.close()

  const phone = await visit(chrome, url, true)
  await practice(phone)
  await shot(phone, 'mobile')
  await phone.click('#play')
  await phone.waitForSelector('#boost')
  const touch = await phone.context().newCDPSession(phone)
  const points = (type, touchPoints) => touch.send('Input.dispatchTouchEvent', { type, touchPoints })
  const b = await phone.locator('#boost').boundingBox()
  const jet = { id: 2, x: b.x + b.width / 2, y: b.y + b.height / 2 }
  const finger = { id: 1, x: 85, y: 700 }
  await points('touchStart', [finger])
  finger.y -= 80
  await points('touchMove', [finger])
  await points('touchStart', [finger, jet])
  await phone.waitForFunction(() => parseInt(document.querySelector('#charge small').textContent) < 90)
  await shot(phone, 'touch')
  await points('touchEnd', [])
  await phone.waitForFunction(() => !document.querySelector('#boost').classList.contains('pressed'))
  await phone.click('#menu')
  await phone.click('#leave')
  await phone.setViewportSize({ width: 844, height: 390 })
  await shot(phone, 'landscape')
  const visible = await phone.evaluate(() =>
    ['play', 'watch', 'name', 'multiplayer', 'paints'].every((id) => {
      const node = document.getElementById(id)
      const b = node.getBoundingClientRect()
      return node.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2))
    }),
  )
  assert.ok(visible, 'landscape controls must be reachable')
  healthy()
  console.log('PASS mobile simultaneous steering + boost, landscape controls')
} finally {
  await chrome.close()
  await s?.stop()
}
