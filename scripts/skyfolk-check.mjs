import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { lab } from './browser-lab.mjs'
import { slot } from '../src/journey.ts'
import { species } from '../src/skyfolk/encounters.ts'

const dir = 'test-results/skyfolk'
mkdirSync(dir, { recursive: true })
const { p, browser, errors } = await lab(true, {
  viewport: { width: 1280, height: 720 },
  hasTouch: true,
  acceptDownloads: true,
})
const key = (k) => p.keyboard.press(k)
const tick = (n) =>
  p.evaluate((n) => {
    for (let i = 0; i < n; i++) window.lab.tick(1 / 15)
  }, n)
const shot = async (id) => {
  await p.waitForTimeout(280)
  await p.screenshot({ path: dir + '/' + id + '.jpg', quality: 92 })
}
const save = () => p.evaluate((slot) => JSON.parse(localStorage.getItem(slot)).sky, slot)
async function visit(id, hour, height = 0) {
  await p.evaluate(
    ([s, time, height]) => {
      const { walker: w, director: d, env } = window.lab
      w.reset(s.x, s.z, 0, false, true)
      env.time = time
      if (height) {
        w.flight.height = height
        w.flight.spread = 1
        w.flight.stage = 'fly'
        w.position.y += height
      }
      d.switchTo(4)
      d.range = 51
      d.blend = 0
    },
    [species[id], hour, height],
  )
  await tick(2)
}
try {
  await p.evaluate(() => window.lab.renderer.setAnimationLoop(null))
  await p.locator('#journey').tap()
  await tick(10)
  await shot('start')
  await key('n')
  await shot('guide')
  await p.locator('#sky-tabs button').nth(1).tap()
  await p.locator('#sky-go').tap()
  assert.equal(await p.evaluate(() => window.lab.journey.data.target.x), species.fin.x)
  await key('p')
  await tick(42)
  assert.deepEqual((await save()).flying, ['wool'])
  await shot('wool')
  await key('n')
  await p.locator('#sky-toggle').tap()
  assert.deepEqual((await save()).flying, [])
  await p.locator('#sky-toggle').tap()
  await key('n')
  await visit('fin', 1, 12)
  await p.keyboard.down('w')
  await tick(37)
  await p.keyboard.up('w')
  assert.deepEqual((await save()).flying, ['wool', 'fin'])
  await shot('fin')
  await visit('luna', 3)
  await tick(26)
  await p.locator('#unlock').tap()
  await tick(96)
  await shot('luna')
  assert.deepEqual((await save()).flying, ['wool', 'fin', 'luna'])
  await visit('whale', 0, 19)
  await key('b')
  await tick(172)
  assert.equal((await save()).bonded.length, 4)
  await shot('whale')
  await key('h')
  await p.waitForTimeout(2840)
  await tick(3)
  await shot('whale-clean')
  const age = () => p.evaluate(() => window.lab.journey.sky.passage.age)
  const before = await age()
  await key('k')
  await tick(4)
  await Promise.all([p.waitForEvent('download'), key('Space')])
  await key('Escape')
  assert.equal(await age(), before)
  await key('h')
  await key('n')
  await p.locator('#sky-paste').tap()
  assert((await save()).photos.whale.startsWith('data:image/jpeg;base64,'))
  await shot('photo')
  await p.locator('#sky-flip').tap()
  await p.setViewportSize({ width: 390, height: 844 })
  await tick(1)
  await shot('portrait')
  await key('n')
  await tick(3)
  await shot('portrait-sky')
  await key('n')
  await p.setViewportSize({ width: 667, height: 375 })
  await tick(1)
  await shot('compact')
  await key('n')
  await p.setViewportSize({ width: 1280, height: 720 })
  const frozen = await age()
  await key('t')
  await tick(4)
  assert.equal(await age(), frozen)
  assert(await p.evaluate(() => !window.lab.scene.getObjectByName('Sky-whale').parent.visible))
  await key('t')
  await key('g')
  await p.waitForSelector('#pasture[data-ready]')
  await tick(4)
  assert.equal(await age(), frozen)
  await key('g')
  await tick(198)
  assert.equal(await p.evaluate(() => !!window.lab.journey.sky.passage), false)
  await key('b')
  await tick(4)
  assert((await age()) > 0)
  await p.reload()
  await p.waitForSelector('body[data-ready]')
  await p.locator('#journey').tap()
  await key('n')
  await shot('restored')
  assert.equal((await save()).bonded.length, 4)
  assert.deepEqual(errors, [])
  console.log('Skyfolk: 4 encounters, 3 followers, repeat crossing, photo freeze, journal, save and resume OK')
} finally {
  console.log(errors.slice(0, 2))
  await browser.close()
}
