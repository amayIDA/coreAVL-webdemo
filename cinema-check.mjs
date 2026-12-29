import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const phone = process.argv.includes('phone')
  const viewport = phone ? { width: 390, height: 844 } : { width: 1280, height: 720 }
  const p = await browser.newPage({ viewport, isMobile: phone, hasTouch: phone })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 250))
  })
  await p.goto(process.env.URL || 'http://127.0.0.1:5173/')
  await p.locator('.silent').click()
  await p.locator('.rail').waitFor({ timeout: 25000 })
  const shot = async (name) => {
    if (name === 'finale') await p.locator('.replay').waitFor({ timeout: 6500 })
    await p.waitForTimeout(name === 'finale' ? 4600 : 2000)
    assert.equal(await p.locator('video').count(), 0)
    console.log(name, viewport.width)
    await p.screenshot({ path: 'test-results/' + name + viewport.width + '.jpg' })
  }
  const go = async (i) => {
    await p.locator('.rail button').nth(i).click()
  }
  await shot('entrance')
  if (phone) {
    const client = await p.context().newCDPSession(p)
    async function swipe(x, y, dx, dy) {
      const input = (type, touchPoints) =>
        client.send('Input.dispatchTouchEvent', { type, touchPoints })
      await input('touchStart', [{ x, y }])
      for (let i = 1; i <= 12; i++) {
        await input('touchMove', [{ x: x + (dx * i) / 12, y: y + (dy * i) / 12 }])
        await p.waitForTimeout(18)
      }
      await input('touchEnd', [])
      await p.waitForTimeout(460)
    }
    await swipe(135, 640, 0, -380)
    assert.ok(await p.evaluate(() => scrollY > 250))
    await go(4)
    await p.waitForTimeout(1350)
    const y = await p.evaluate(() => scrollY)
    await swipe(55, 360, 270, 0)
    assert.ok(Math.abs((await p.evaluate(() => scrollY)) - y) < 2)
    await p.screenshot({ path: 'test-results/arm-drag.jpg' })
  }
  await go(3)
  await shot('kinetic')
  await p.mouse.move(viewport.width * 0.84, 340)
  await p.waitForTimeout(500)

  await go(7)
  await shot('console')
  if (phone) await p.touchscreen.tap(210, 440)
  else await p.mouse.click(789, 390)
  await shot('finale')
  await p.keyboard.press('Escape')
  await p.locator('.soundChoice').waitFor()
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
