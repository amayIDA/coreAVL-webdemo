import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-webgl', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
})
const errors = []
const p = await browser.newPage({ viewport: { width: 1100, height: 700 } })
p.on('pageerror', (e) => errors.push(e.message))
p.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
try {
  await p.goto(process.env.URL || 'http://127.0.0.1:5173/')
  await p.locator('.silent').click()
  await p.locator('.rail').waitFor()
  await p.mouse.wheel(0, 220)
  await p.locator('.rail').waitFor()
  await p.mouse.wheel(0, 1500)
  await p.waitForTimeout(1600)
  console.log('Wheel', await p.locator('.chapter').innerText())
  await p.locator('.menuButton').click()
  await p.locator('dialog .links button').nth(2).click()
  await p.waitForTimeout(2300)
  console.log('Audio', await p.locator('.chapter').innerText())
  await p.locator('.sound').click()
  await p.waitForTimeout(1300)
  assert.match(await p.locator('.chapter').innerText(), /online/)
  await p.locator('.rail button').nth(4).click()
  await p.waitForTimeout(1800)
  await p.mouse.move(300, 350)
  await p.mouse.down()
  await p.mouse.move(740, 350, { steps: 4 })
  await p.mouse.up()
  await p.screenshot({ path: 'test-results/drag.jpg' })
  console.log('Dragged', await p.locator('.chapter').innerText())
  await p.locator('.rail button').nth(7).click()
  await p.locator('.activate').waitFor()
  await p.mouse.click(550, 496)
  await p.locator('.replay').waitFor({ timeout: 8000 })
  await p.keyboard.press('Escape')
  await p.locator('.soundChoice').waitFor()
  console.log('Return to home OK')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
