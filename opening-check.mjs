import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({channel:'chrome', args:['--enable-unsafe-swiftshader']})
try {
  for (const sound of [true, false]) {
    const viewport = sound ? {width:1920,height:947} : {width:390,height:844}
    const p = await browser.newPage({viewport})
    const errors = []
    let tracks = 0
    p.on('pageerror', e => errors.push(e.message))
    p.on('request', r => { if (r.url().endsWith('blesksound-event-590789.mp3')) tracks++ })
    p.on('console', m => {if (['warning','error'].includes(m.type())) console.log(m.text().slice(0,220))})
    await p.addInitScript(() => {
      const connect = AudioNode.prototype.connect
      AudioNode.prototype.connect = function(node,...args) {
        if (node instanceof AudioDestinationNode) window.output = this
        return connect.call(this,node,...args)
      }
    })
    const gain = async (expected) => {
      const actual = await p.evaluate(() => window.output?.gain.value ?? 0)
      console.log('gain', actual)
      assert.ok(Math.abs(actual - expected)<0.002)
    }
    await p.goto(process.env.URL || 'http://127.0.0.1:5173/')
    await p.waitForTimeout(920)
    await p.screenshot({path:'test-results/choice'+sound+'.jpg',quality:94})
    assert.equal(tracks,0)
    assert.equal(await p.locator('.ribbons').count(),0)
    await p.locator(sound ? '.soundChoice .primary' : '.silent').click()
    await p.waitForTimeout(850)
    const progress = Number(await p.locator('.loadStatus').getAttribute('aria-valuenow'))
    assert.ok(progress > 0 && progress < 100)
    assert.equal(await p.locator('.intro').count(),0)
    await gain(0)
    await p.screenshot({path:'test-results/loading'+sound+'.jpg',quality:94})
    await p.locator('.rail').waitFor()
    await gain(0)
    await p.evaluate(()=>scrollTo(0,(document.documentElement.scrollHeight-innerHeight)/2))
    await p.waitForTimeout(1400)
    await gain(sound ? .075 : 0)
    await p.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight))
    await p.locator('.activate').waitFor()
    await p.waitForTimeout(850)
    await gain(sound ? .15 : 0)
    await p.locator('.activate').click()
    await p.waitForTimeout(1400)
    await gain(sound ? .30 : 0)
    await p.keyboard.press('Escape')
    await p.locator('.soundChoice').waitFor()
    await p.waitForTimeout(120)
    await gain(0)
    assert.equal(tracks, sound ? 1 : 0)
    assert.deepEqual(errors,[])
    await p.close()
  }
} finally { await browser.close() }

