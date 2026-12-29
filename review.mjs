import { chromium } from 'playwright-core'
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
})
const phone = process.argv.includes('phone')
const page = await browser.newPage({
  viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 720 },
  hasTouch: phone,
})
page.on('pageerror', (e) => console.error(e))
page.on('console', (m) => {
  if (m.type() === 'error') console.error(m.text().slice(0, 800))
})
await page.addInitScript(() => {
  let n = 0
  const raf = window.requestAnimationFrame.bind(window)
  function count() {
    n++
    raf(count)
  }
  raf(count)
  window.stats = () => n
})
try {
  await page.goto(process.env.URL || 'http://127.0.0.1:5173/')
  await page.locator('.silent').click()
  await page.locator('.rail').waitFor()
  console.log(
    await page.evaluate(() => {
      const gl = document.querySelector('canvas').getContext('webgl2')
      return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
    }),
  )
  const shot = async (name, delay = 1700) => {
    await page.waitForTimeout(delay)
    const start = Date.now(),
      count = await page.evaluate(() => window.stats())
    await page.waitForTimeout(1100)
    console.log(
      name,
      (
        (((await page.evaluate(() => window.stats())) - count) * 1000) /
        (Date.now() - start)
      ).toFixed(1),
      'fps',
    )
    await page.screenshot({ path: 'test-results/' + process.argv[2] + name + '.jpg', quality: 94 })
  }
  for (const i of (process.env.SHOTS || '2,3,5,7').split(',').map(Number)) {
    await page.locator('.rail button').nth(i).click()
    await shot(i)
  }
  if (await page.locator('.activate').isVisible()) {
    await page.locator('.activate').click()
    await shot('stage', 5850)
  }
} finally {
  await browser.close()
}
