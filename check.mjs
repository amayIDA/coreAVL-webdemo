import { chromium } from 'playwright-core'
const b = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-webgl', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
})
const p = await b.newPage({ viewport: { width: 1360, height: 820 } })
p.on('pageerror', (e) => console.error(e))
p.on('console', (m) => console.log(m.type(), m.text().slice(0, 700)))
const snap = async (name, ms = 850) => {
  await p.waitForTimeout(ms)
  console.log(name, await p.locator('main').innerText())
  await p.screenshot({ path: 'test-results/' + name + '.jpg', quality: 90 })
}
try {
  await p.goto(process.env.URL || 'http://127.0.0.1:5173/')
  await p.locator('.silent').click()
  await p.locator('.rail').waitFor()
  await snap('cover', 1800)
  await p.setViewportSize({ width: 390, height: 844 })
  await snap('mobile')
  await p.setViewportSize({ width: 1280, height: 720 })
  await snap('entry', 2400)
  await p.locator('.next').click({ timeout: 7000 })
  await snap('light', 2100)
  await p.locator('.rail button').nth(3).click()
  await snap('kin', 2100)
  await p.locator('.rail button').nth(7).click()
  await snap('desk', 2400)
  await p.locator('.activate').click({ timeout: 4000 })
  await snap('peak', 7100)
  await snap('outro', 13500)
} finally {
  await b.close()
}
