import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  for (const width of [1440, 390, 320]) {
    const p = await browser.newPage({
      viewport: { width, height: 820 },
      hasTouch: width < 500,
      reducedMotion: width === 320 ? 'reduce' : 'no-preference',
    })
    await p.goto(process.env.URL || 'http://127.0.0.1:5173/')
    await p.waitForTimeout(850)
    const heading = p.getByRole('heading', { name: 'Experience with sound?' })
    const letter = heading.locator('.inkSlot').nth(7)
    // Check the automatic wave before sending any pointer input.
    const motion = await letter.evaluate((el) => getComputedStyle(el, '::before').animationName)
    assert.equal(motion, width === 320 ? 'none' : 'inkWave')
    if (width !== 320) {
      await p.waitForFunction(() =>
        [...document.querySelectorAll('h2 .inkSlot')].some(
          (el) => parseFloat(getComputedStyle(el, '::before').translate.split(' ')[1]) < -3,
        ),
      )
    }
    await p.screenshot({ path: 'test-results/auto' + width + '.jpg', quality: 95 })
    const before = await letter.boundingBox()
    if (width < 500) await letter.tap()
    else await letter.hover()
    await p.waitForTimeout(130)
    const lift = await letter.evaluate((el) => getComputedStyle(el, '::before').transform)
    console.log(width, lift)
    assert.equal(lift === 'none', width === 320)
    assert.deepEqual(before, await letter.boundingBox())
    await p.screenshot({ path: 'test-results/ink' + width + '.jpg', quality: 93 })
    if (width === 1440) {
      await p.getByRole('button', { name: 'Continue silently' }).click()
      await p.locator('.rail').waitFor()
      await p.waitForTimeout(1700)
      const box = await p.locator('.chapter h2').boundingBox()
      await p.mouse.move(box.x + box.width * 0.66, box.y + box.height * 0.5)
      await p.waitForTimeout(140)
      await p.screenshot({ path: 'test-results/inkchapter.jpg' })
      await p.locator('.menuButton').click()
      await p.waitForTimeout(550)
      await p.locator('.links button').nth(4).locator('.inkSlot').nth(6).hover()
      await p.waitForTimeout(120)
      await p.screenshot({ path: 'test-results/inkmenu.jpg' })
    }
    await p.close()
  }
} finally {
  await browser.close()
}
