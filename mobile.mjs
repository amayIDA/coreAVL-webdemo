import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-webgl', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
})
const p = await browser.newPage({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  reducedMotion: 'reduce',
})
p.on('pageerror', (e) => console.error(e))
p.on('console', (m) => {
  if (m.type() === 'error') console.error(m.text().slice(0, 500))
})
const snap = async (name) => {
  await p.waitForTimeout(1300)
  console.log(name, await p.locator('main').innerText())
  await p.screenshot({ path: 'test-results/' + name + '.jpg', quality: 92 })
}
try {
  await p.goto(process.env.URL || 'http://127.0.0.1:5173/')
  await p.locator('.silent').click()
  await p.locator('.rail').waitFor()
  await p.locator('.sound').tap()
  await p.locator('.menuButton').tap()
  await snap('nav')
  assert.equal(await p.locator('dialog .actions button').count(), 1)
  await p.locator('dialog').getByRole('button', { name: /Mechatronics/ }).tap()
  await p.locator('.rail').waitFor()
  await snap('arm')
  assert.match(await p.locator('.chapter').innerText(), /Mechatronics/)
  await p.locator('.next').tap()
  await snap('matrix')
  await p.locator('.next').tap()
  await snap('tunnel')
  await p.locator('.next').tap()
  await p.locator('.activate').waitFor()
  await snap('console')
  await p.locator('.activate').tap()
  await p.getByText("There's more to discover.").waitFor()
  assert.equal(await p.locator('.endCard button').count(), 1)
  await p.locator('.endCard .primary').tap()
  await snap('replay')
  assert.match(await p.locator('.chapter').innerText(), /entrance/)
  await p.locator('.brand').tap()
  await snap('back')
} finally {
  await browser.close()
}
