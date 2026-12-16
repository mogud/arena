import { createRequire } from 'node:module'
import { existsSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'

const require = createRequire(new URL('../.lin/qa/package.json', import.meta.url))
const { chromium } = require('playwright-core')
const errors = []
export const width = 1366,
  height = 768
export const delay = (ms) => new Promise((ok) => setTimeout(ok, ms))

export async function launch(edge = false) {
  const paths = [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ]
  const executablePath = edge && existsSync(paths[1]) ? paths[1] : process.env.CHROME || paths.find(existsSync)
  return chromium.launch({ executablePath, headless: true })
}
export async function visit(browser, url, phone = false) {
  const page = await browser.newPage({
    viewport: phone ? { width: 390, height: 844 } : { width, height },
    isMobile: phone,
    hasTouch: phone,
    deviceScaleFactor: 1,
    locale: 'zh-CN',
  })
  page.setDefaultTimeout(9500)
  page.on('pageerror', (err) => {
    errors.push(err.message)
    console.error(err.stack)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 140))
  })
  await page.addInitScript(() => {
    // Keep references for an intentional transport disconnect.
    const Native = window.WebSocket
    window.testSockets = []
    window.WebSocket = class extends Native {
      constructor(...args) {
        super(...args)
        window.testSockets.push(this)
      }
    }
  })
  await page.goto(url, { waitUntil: 'load', timeout: 40000 })
  await page.waitForSelector('#lobby:not([hidden])')
  await delay(405)
  return page
}
export async function shot(page, label) {
  if (!process.env.SHOTS) return
  const dir = resolve(process.env.SHOTS)
  mkdirSync(dir, { recursive: true })
  await delay(300)
  await page.screenshot({ path: resolve(dir, label + '.png') })
}
export const soundCheck = (page) => page.evaluate(() => document.querySelector('#sound').title)
export const healthy = () => assert.deepEqual(errors, [])
export async function label(page, id, value) {
  await page.waitForFunction(
    ([id, value]) => document.getElementById(id)?.innerText.includes(value),
    [id, value],
  )
}
export async function pilot(p, name, paint = 0) {
  await p.fill('#name', name)
  await p.locator('.swatch').nth(paint).click()
  await p.click('#play')
  await p.waitForSelector('#match:not([hidden])')
  await label(p, 'myName', name)
}
