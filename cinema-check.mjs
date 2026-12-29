import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try {
  const phone = process.argv.includes('phone')
  const viewport = phone ? {width:390,height:844} : {width:1280,height:720}
  const p = await browser.newPage({viewport,isMobile:phone,hasTouch:phone})
  const errors=[]
  p.on('pageerror', e => errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error') console.error(m.text().slice(0,250))})
  await p.goto(process.env.URL || 'http://127.0.0.1:5173/')
  await p.locator('.silent').click()
  await p.locator('.rail').waitFor({timeout:12000})
  const shot=async name=>{
    await p.waitForFunction(name=>[...document.querySelectorAll('.cinema video')].some(v=>v.dataset.shot===name && Number(v.style.opacity)===1 && v.currentTime>.25),name,{timeout:8000})
    await p.waitForTimeout(1450)
    const v=p.locator('[data-shot='+name+']')
    console.log(name,await v.evaluate(v=>[v.currentSrc,v.currentTime,v.getVideoPlaybackQuality().droppedVideoFrames]))
    assert.equal(await v.evaluate(v=>v.videoHeight>v.videoWidth),phone)
    await p.screenshot({path:'test-results/'+name+viewport.width+'.jpg'})
  }
  const go=async i=>{await p.locator('.rail button').nth(i).click()}
  await shot('entrance')
  if(phone){
    const client=await p.context().newCDPSession(p)
    async function swipe(x,y,dx,dy){
      const input=(type,touchPoints)=>client.send('Input.dispatchTouchEvent',{type,touchPoints})
      await input('touchStart',[{x,y}])
      for(let i=1;i<=12;i++){
        await input('touchMove',[{x:x+dx*i/12,y:y+dy*i/12}])
        await p.waitForTimeout(18)
      }
      await input('touchEnd',[])
      await p.waitForTimeout(460)
    }
    await swipe(135,640,0,-380)
    assert.ok(await p.evaluate(()=>scrollY>250))
    await go(4)
    await p.waitForTimeout(1350)
    const y=await p.evaluate(()=>scrollY)
    await swipe(55,360,270,0)
    assert.ok(Math.abs(await p.evaluate(()=>scrollY)-y)<2)
    await p.screenshot({path:'test-results/arm-drag.jpg'})
  }
  await go(3)
  await shot('kinetic')
  await p.mouse.move(viewport.width*.84,340)
  await p.waitForTimeout(500)
  assert.ok(await p.locator('[data-shot=kinetic]').evaluate(v=>v.playbackRate>1))
  await go(7)
  await shot('console')
  if(phone) await p.touchscreen.tap(210,440)
  else await p.mouse.click(789,390)
  await shot('finale')
  await p.keyboard.press('Escape')
  await p.locator('.soundChoice').waitFor()
  assert.deepEqual(errors,[])
} finally {await browser.close()}
