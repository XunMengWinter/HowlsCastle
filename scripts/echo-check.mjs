import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { lab } from './browser-lab.mjs'
import { songs } from '../src/skyfolk/songs.ts'
const dir = 'test-results/echo'
mkdirSync(dir, { recursive: true })
const { p, browser, errors } = await lab(true, {
  viewport: { width: 1100, height: 660 },
  hasTouch: true,
  isMobile: true,
})
const key = (k) => p.keyboard.press(k)
const tick = (n) =>
  p.evaluate((n) => {
    for (let i = 0; i < n; i++) window.lab.tick(1 / 15)
  }, n)
const shot = async (name) => {
  await p.waitForTimeout(140)
  await p.screenshot({ path: dir + '/' + name + '.jpg', quality: 93 })
}
const snapshot = () =>
  p.evaluate(() => {
    const { walker: w, journey: j } = window.lab
    return {
      x: w.position.x,
      y: w.position.y,
      z: w.position.z,
      stage: w.flight.stage,
      above: w.onIsland,
      route: j.data.sky.route,
      crew: j.data.sky.flying,
      action: j.sky.action,
      hint: j.sky.hint,
    }
  })
async function duet(id) {
  await tick(2)
  assert.equal((await snapshot()).action, '鸣笛')
  await key('b')
  await tick(2)
  if (id === 'pip') {
    await shot('listen')
    for (const [width, height] of [
      [320, 568],
      [568, 320],
      [390, 844],
    ]) {
      await p.setViewportSize({ width, height })
      await p.waitForTimeout(140)
      await tick(2)
      await shot('duet-' + width)
      const top = await p.locator('#sky-duet').boundingBox()
      assert(top.y>height*.36)
      for (const id of ['sky-low', 'sky-high']) {
        const visible = await p.locator('#' + id).evaluate((el) => {
          const b = el.getBoundingClientRect()
          return el.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2))
        })
        assert(visible, 'Missing input ' + id + ' at ' + width)
      }
    }
    await p.setViewportSize({ width: 1100, height: 660 })
    await tick(1)
    await key('x')
    await tick(3)
    assert.equal(await p.evaluate(() => window.lab.journey.sky.reply), '')
  }
  for (const note of songs[id].tune) {
    if (id === 'pip') await p.locator(note === '低' ? '#sky-low' : '#sky-high').tap({ timeout: 2500 })
    else await key(note === '低' ? 'z' : 'x')
    await tick(2)
  }
  if (id === 'hare') {
    await key('Space')
    await tick(90)
  }
  if (id === 'carp') await p.keyboard.down('w')
  await tick(39)
  if (id === 'carp') await p.keyboard.up('w')
  assert((await snapshot()).crew.includes(id), JSON.stringify(await snapshot()))
}
async function visit(id) {
  await p.evaluate((s) => {
    const { walker: w, env, director: d } = window.lab
    w.reset(s.x, s.z, Math.PI, false, true)
    env.weather = Math.max(0, s.weather)
    env.time = s.hour < 0 ? 1 : s.hour
    if (['hover', 'high', 'soar'].includes(s.motion)) {
      Object.assign(w.flight, { stage: 'fly', spread: 1, height: s.motion === 'high' ? 35 : 12 })
      w.position.y += w.flight.height
    }
    d.switchTo(4)
    d.range = 53
    d.blend = 0
  }, songs[id])
  await tick(14)
}
try {
  await p.evaluate(() => window.lab.renderer.setAnimationLoop(null))
  await p.locator('#journey').tap()
  await tick(2)
  await key('n')
  await p.locator('#sky-next').tap()
  await shot('journal')
  await p.locator('#sky-go').tap()
  // Drive from a fresh save to the leader and face the wind ring. No edits
  // to the castle's pose, height, discovery flags or trust on the island route.
  await key('p')
  await key('Space')
  await tick(90)
  await p.evaluate(({x,z})=>{
    const {walker:w,director:d,tick}=window.lab
    const steer = error => Math.max(-1,Math.min(1,2.2*Math.atan2(Math.sin(error),Math.cos(error))))
    for(let i=0;i<240;i++){
      const dx=x-w.position.x, dz=z-w.position.z, range=Math.hypot(dx,dz)
      if(range<3.7)break
      const turn=steer(Math.atan2(-dz,dx)-w.heading)
      d.stick.set(turn,Math.abs(turn)>.42?0:1)
      tick(1/15)
    }
    for(let i=0;i<93;i++){
      d.stick.set(steer(Math.PI-w.heading),0)
      tick(1/15)
    }
    d.stick.set(0,0)
  },songs.pip)
  console.log('First contact',await snapshot())
  await duet('pip')
  await tick(20)
  await shot('gate')
  await p.keyboard.down('w')
  for (let i = 0; i < 23; i++) {
    await tick(9)
    const s = await snapshot()
    if (i === 6) await shot('approach')
    if (i === 11) await shot('soar')
    if (s.x <= -43) break
  }
  await p.keyboard.up('w')
  await tick(33)
  console.log(await snapshot())
  await shot('above')
  await key('Space')
  await tick(112)
  console.log(await snapshot())
  assert.equal((await snapshot()).action, '敲响古钟')
  await shot('meadow')
  await key('b')
  await tick(24)
  await shot('bell')
  const weather = p.locator('#selectors .select').nth(1)
  await weather.locator('button').first().tap()
  await weather.locator('.options button').nth(1).tap()
  await tick(24)
  await weather.locator('button').first().tap()
  await weather.locator('.options button').nth(0).tap()
  await tick(31)
  await shot('rainbow')
  await duet('drake')
  await tick(29)
  await shot('dragon')
  await key('j')
  await tick(6)
  await shot('wide')
  await key('h')
  await p.waitForTimeout(2850)
  await tick(7)
  await shot('island')
  await key('h')
  await key('k')
  await tick(2)
  const frozen = await snapshot()
  await tick(8)
  await key('Escape')
  assert.deepEqual(await snapshot(), frozen)
  await p.reload()
  await p.waitForSelector('body[data-ready]')
  await p.evaluate(() => window.lab.renderer.setAnimationLoop(null))
  await p.locator('#journey').tap()
  await tick(4)
  assert.equal((await snapshot()).above, true)
  await p.keyboard.down('w')
  await tick(136)
  await p.keyboard.up('w')
  const s = await snapshot()
  assert(s.above && s.y === 51 && s.x >= -64)
  await key('Space')
  await tick(1)
  assert.equal((await snapshot()).stage, 'ground')
  await p.keyboard.down('s')
  await tick(119)
  await p.keyboard.up('s')
  await tick(13)
  await key('Space')
  await tick(92)
  assert.equal((await snapshot()).above, false)
  await shot('depart')
  for (const id of ['jelly', 'fox', 'carp', 'hart', 'hare', 'ray']) {
    await visit(id)
    await duet(id)
    await shot(id)
  }
  assert.equal((await snapshot()).crew.length, 8)
  await key('n')
  for (const [width, height] of [
    [390, 844],
    [320, 568],
    [568, 320],
  ]) {
    await p.setViewportSize({ width, height })
    await tick(1)
    await shot('book-' + width)
  }
  assert.deepEqual(errors, [])
  console.log(
    'All eight duets, real flight through gate, landing, chimes, photo freeze, island resume, rim, relaunch OK',
  )
} finally {
  console.log(errors.slice(0, 2))
  await browser.close()
}
