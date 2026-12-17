// Drive from a new journey with the actual joystick and flight integrators.
// No position, height, discovery, completion or fog writes in the browser.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { lab } from './browser-lab.mjs'
import { slot } from '../src/journey.ts'
import { crest, crestTrail, waterMeadow, westTrail } from '../src/pasture/range.ts'
import { distance } from '../src/world.ts'
const dir = 'test-results/range'
mkdirSync(dir, { recursive: true })
const { browser, p, errors } = await lab(true, { viewport: { width: 1120, height: 650 }, hasTouch: true })
const press = key => p.keyboard.press(key)
const tap = id => p.locator('#' + id).tap()
const visible = id => p.locator('#' + id).isVisible()
const photo = async name => {
  await p.waitForTimeout(450)
  await p.screenshot({ path: dir + '/' + name + '.jpg', quality: 90 })
}
const state = () => p.evaluate(() => {
  const { walker:w, director:d, journey:j, scene } = window.lab
  return { x:w.position.x,z:w.position.z,heading:w.heading,height:w.flight.height,stage:w.flight.stage,
    glass:d.ridge, fov:d.cam.fov, seen:j.data.pasture, target:j.data.target,
    ground:j.data.safe, found:j.data.found, time:w.phase, herd:scene.getObjectByName('Flock').count }
})
const tick = async (n = 1) => p.evaluate(n=>{
  for (let i = 0; i < n; i++) window.lab.tick(1/15)
},n)
const sheep = () => p.evaluate(() => {
  const { walker, scene } = window.lab
  const herd = scene.getObjectByName('Flock')
  const m = herd.matrix.clone()
  return Array.from({ length: herd.count }, (_, i) => {
    herd.getMatrixAt(i, m)
    const p = herd.localToWorld(walker.position.clone().setFromMatrixPosition(m))
    return { x: p.x, z: p.z }
  })
})
const records=[]
async function go(target) {
  const result = await p.evaluate(async target => {
    const { walker:w, director:d, tick } = window.lab
    let frames=0
    d.keys.add('ShiftLeft')
    while (frames++<750) {
      const dx=target.x-w.position.x, dz=target.z-w.position.z, dist=Math.hypot(dx,dz)
      if (dist<1.43) break
      const a=Math.atan2(-dz,dx)-w.heading
      const error=Math.atan2(Math.sin(a),Math.cos(a))
      d.stick.set(Math.max(-1,Math.min(1,error*2.5)), Math.abs(error)<.49 ? Math.min(1,dist/2.7) : 0)
      tick(1/15)
      if (frames%20===0) await new Promise(resolve=>setTimeout(resolve,1))
    }
    d.stick.set(0,0)
    d.keys.clear()
    for (let i=0;i<12;i++) tick(1/15)
    return {frames,x:w.position.x,z:w.position.z}
  },target)
  assert(distance(result,target)<2, JSON.stringify({target,result}))
  records.push({...result,target})
}
const pin = () => p.evaluate(slot=>JSON.parse(localStorage.getItem(slot)),slot)
try {
  assert.equal(await pin(),null)
  await p.evaluate(()=>window.lab.renderer.setAnimationLoop(null))
  await tap('journey')
  await press('p')
  await tick(18)
  const grazing = await sheep()
  assert.equal(grazing.length, 46)
  await press('m')
  assert(await visible('pasture-route'))
  await tap('pasture-route')
  assert.deepEqual((await pin()).target,waterMeadow)
  await photo('map')
  await tap('resume')
  await go(crestTrail[0])
  await go(crestTrail[1])
  await photo('signs')
  await go(crestTrail[2])
  await go(waterMeadow)
  const yielding = await sheep(), player = await state()
  assert(yielding.every(p => distance(p, player) > 10), 'clear the castle feet')
  assert(yielding.some((p, i) => distance(p, grazing[i]) > 1), 'herd reacts to the approach')
  assert.deepEqual((await state()).seen,['flock'])
  assert.deepEqual((await state()).target,crest)
  assert(await visible('ridge-view'))
  await tap('ridge-view')
  await tick(2)
  assert.equal((await state()).glass,'flock')
  await photo('sheep-ui')
  await press('h')
  await p.evaluate(()=>document.getElementById('toast').hidden=true)
  await tick(12)
  await photo('sheep')
  await press('h')
  await tap('ridge-view')
  await tick()
  assert.equal((await state()).glass,false)
  await go({ x: -7, z: -42 })
  const amongst = await state(), scattered = await sheep()
  const nearest = herd => Math.min(...herd.map(p => distance(p, amongst)))
  assert(nearest(grazing) < 6, 'the detour crosses the normal grazing area')
  assert(nearest(scattered) > 10, 'sheep clear the feet when leaving the road')
  await photo('detour')
  await go(waterMeadow)
  for (const point of crestTrail.slice(4)) await go(point)
  assert.deepEqual((await state()).seen,['flock','crest'])
  assert.equal((await state()).target,null)
  assert.equal((await state()).found.length,0)
  await press('j')
  await tick()
  assert.equal((await state()).glass,'crest')
  await photo('ridge-ui')
  await press('h')
  await p.evaluate(()=>document.getElementById('toast').hidden=true)
  await p.keyboard.down('a')
  await tick(81)
  await p.keyboard.up('a')
  await tick(7)
  await photo('ridge')
  const still=await state()
  await press('g')
  await p.waitForSelector('#pasture[data-ready]')
  await tick(8)
  await photo('cinema')
  assert.deepEqual(await state(),still)
  await press('Escape')
  assert.deepEqual(await state(),still)
  await p.keyboard.down('w')
  await tick(22)
  await p.keyboard.up('w')
  await tick(11)
  const moved=await state()
  assert(distance(still,moved)>2 && moved.glass==='crest')
  await photo('moving')
  await tick(365)
  const after=await state()
  assert(distance(after,moved)<.1 && after.glass==='crest', 'no film reset after 24 seconds')
  await press('h')
  await press('m')
  await tick(20)
  assert.deepEqual(await state(),after)
  await photo('visited')
  await press('Escape')
  for (const [menu, option] of [[0, 3], [1, 1]]) {
    const select = p.locator('#selectors .select').nth(menu)
    await select.locator(':scope > button').tap()
    await select.locator('.options button').nth(option).tap()
  }
  await tick(56)
  assert(await p.evaluate(() => {
    const { env, director } = window.lab
    return env.rain > .99 && env.night > .99 && director.ridge === 'crest'
  }))
  await photo('night-rain')
  await press('j')
  await tick(1)
  assert.equal((await state()).fov,40)
  await press('Space')
  await tick(75)
  assert.equal((await state()).stage,'fly')
  await photo('flying')
  await press('Space')
  await tick(117)
  assert.equal((await state()).stage,'ground')
  for(const pt of westTrail.slice(1)) await go(pt)
  const returned=await state()
  assert(distance(returned,{x:0,z:0})<2)
  assert.deepEqual((await pin()).pasture,['flock','crest'])
  await photo('home')
  await p.reload()
  await p.waitForFunction(()=>window.lab && document.body.dataset.ready)
  await tap('journey')
  await p.waitForFunction(()=>window.lab.journey.active)
  const reloaded=await state()
  assert.deepEqual(reloaded.seen,returned.seen)
  assert(distance(returned,reloaded)<2)
  await press('l')
  assert.equal(await p.evaluate(() => window.lab.director.mode), 3)
  await press('m')
  await tap('pasture-route')
  assert.equal(await p.evaluate(() => window.lab.director.mode), 4)
  assert.deepEqual((await pin()).target, crest)
  await tap('resume')
  assert.deepEqual(errors,[])
  writeFileSync(dir+'/drive.json',JSON.stringify({records,still,moved,after,returned,reloaded},null,2))
  console.log('Live ranch via village, two stops, J and G, driving beyond 24s, map pause, flight, west return and save passed')
} catch (error) {
  console.error(errors,await state())
  await photo('failure')
  throw error
} finally {
  await browser.close()
}
