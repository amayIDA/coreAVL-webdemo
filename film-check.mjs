import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const p = await browser.newPage()
  await p.goto(process.env.URL || process.env.STUDIO_URL || 'http://127.0.0.1:5173/')
  await p.locator('.silent').click()
  await p.locator('.rail').waitFor()
  await p.locator('.menuButton').click()
  await p.locator('.actions button').last().click()
  await p.waitForFunction(() => document.querySelector('dialog video')?.currentTime > 0.2)
  const v = p.locator('dialog video')
  const media = await v.evaluate((e) => [e.duration, e.videoWidth, e.videoHeight])
  assert.deepEqual(media, [55, 1280, 720])
  await v.evaluate((e) => (e.currentTime = 53))
  await p.waitForFunction(() => document.querySelector('dialog video')?.currentTime > 53.2)
  await p.keyboard.press('Escape')
  assert.equal(await p.locator('dialog').isVisible(), false)
  console.log('Playback, timing, seek and close passed', media)
} finally {
  await browser.close()
}
