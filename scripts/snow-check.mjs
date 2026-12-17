// Continuous driving on the production scene. We inject stick input and a
// test clock, never a position, map cell, station or saved record.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { lab } from './browser-lab.mjs'
import { slot } from '../src/journey.ts'
import { distance } from '../src/world.ts'
import { crestTrail } from '../src/pasture/range.ts'
import { ascent, descent, stations, stationIds, descentEnd } from '../src/snow/terrain.ts'

const dir = 'test-results/snow'
mkdirSync(dir, { recursive: true })
const viewport = { width: 1184, height: 666 }
const { p, browser, errors } = await lab(true, { viewport, hasTouch: true, isMobile: true, acceptDownloads: true })
const key = (k) => p.keyboard.press(k)
const tap = (id) => p.locator('#' + id).tap({ timeout: 4500 })
const tick = (n = 1) =>
  p.evaluate((n) => {
    for (let i = 0; i < n; i++) window.lab.tick(1 / 15)
  }, n)
const shot = async (name) => {
  await p.waitForTimeout(300)
  await p.screenshot({ path: dir + '/' + name + '.jpg', quality: 92 })
}
const record = () => p.evaluate((slot) => JSON.parse(localStorage.getItem(slot)), slot)
const state = () =>
  p.evaluate(() => {
    const { walker: w, director: d, journey: j } = window.lab
    return {
      x: w.position.x,
      y: w.position.y,
      z: w.position.z,
      heading: w.heading,
      phase: w.phase,
      stage: w.flight.stage,
      focus: d.ridge,
      view: d.cam.position.toArray(),
      found: j.data.found,
      snow: j.data.snow,
      target: j.data.target,
      seen: j.fogVersion,
    }
  })
const log = []
async function go(target) {
  const result = await p.evaluate(async (target) => {
    const { director: d, walker: w, tick } = window.lab
    let frames = 0
    d.keys.add('ShiftLeft')
    while (++frames < 900) {
      const dx = target.x - w.position.x,
        dz = target.z - w.position.z,
        dist = Math.hypot(dx, dz)
      if (dist < 1.42) break
      const a = Math.atan2(-dz, dx) - w.heading
      const error = Math.atan2(Math.sin(a), Math.cos(a))
      d.stick.set(Math.max(-1, Math.min(1, error * 2.6)), Math.abs(error) < 0.47 ? Math.min(1, dist / 2.8) : 0)
      tick(1 / 15)
      if (frames % 20 === 0) await new Promise((done) => setTimeout(done, 1))
    }
    d.stick.set(0, 0)
    d.keys.clear()
    for (let i = 0; i < 14; i++) tick(1 / 15)
    return { x: w.position.x, z: w.position.z, y: w.position.y, frames }
  }, target)
  assert(distance(result, target) < 2, JSON.stringify({ target, result }))
  log.push(result)
}
async function print(id) {
  const before = await state()
  await tap('photo-open')
  await tick()
  await shot('lens-' + id)
  if (id === 'tarn') {
    await p.locator('#lens-blur').tap()
    await p.locator('#lens-dial').fill('230')
    await tick()
  }
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 10000 }), tap('shutter')])
  const file = dir + '/' + id + '.png'
  await dl.saveAs(file)
  const data = readFileSync(file)
  assert.equal(data.readUInt32BE(16), 1920)
  assert.equal(data.readUInt32BE(20), 1080)
  await tick(65)
  await tap('photo-close')
  assert.deepEqual(await state(), before)
}
async function size(width, height) {
  await p.setViewportSize({ width, height })
  await p.waitForTimeout(180)
  await tick(2)
}
async function select(menu, id) {
  const row = p.locator('#selectors .select').nth(menu)
  await row.locator(':scope > button').tap()
  await row.locator('.options button').nth(id).tap()
  await tick(54)
}
try {
  assert.equal(await record(), null)
  await p.evaluate(() => window.lab.renderer.setAnimationLoop(null))
  await tap('journey')
  await key('p')
  await tick(10)
  await tap('map-button')
  await tap('snow-route')
  assert.deepEqual((await record()).target, { x: stations.lodge.x, z: stations.lodge.z })
  await shot('route')
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [390, 844],
    [1184, 666],
  ]) {
    await size(width, height)
    await tap('snow-route')
    await shot('route-' + width)
  }
  await tap('resume')
  for (const pt of crestTrail) await go(pt)
  await shot('trailhead')
  await tap('ridge-view')
  await tick(16)
  await shot('old-valley')
  await tap('ridge-view')
  console.log('Reached pasture from the village', await state())
  for (const point of ascent.slice(1)) {
    await go(point)
    const id = stationIds.find((id) => point === stations[id])
    if (!id) continue
    const position = await state()
    assert(position.snow.includes(id))
    assert(await p.locator('#ridge-view').isVisible())
    assert((await p.locator('#altitude').innerText()).includes('海拔'))
    await shot('drive-' + id)
    await key('j')
    await tick(18)
    assert.equal((await state()).focus, id)
    await shot('look-' + id)
    await print(id)
    if (id === 'summit') {
      await size(390, 844)
      await shot('phone-summit')
      await size(1184, 666)
      await select(0, 2)
      await print('sunset')
      await select(0, 3)
      await select(1, 3)
      await shot('night')
      await select(1, 0)
      await select(0, 1)
    }
    await tap('ridge-view')
    await tick(3)
    assert.equal((await state()).focus, false)
    await key('Space')
    await tick(82)
    assert.equal((await state()).stage, 'fly')
    await shot('flight-' + id)
    await key('Space')
    await tick(115)
    assert.equal((await state()).stage, 'ground')
    console.log('Arrived, photographed, took off and landed', id, position.y)
  }
  assert.deepEqual((await record()).snow, stationIds)
  assert.deepEqual((await record()).found, [])
  assert.equal((await record()).target, null)
  const before = await state()
  await p.reload()
  await p.waitForFunction(() => window.lab && document.body.dataset.ready)
  await p.evaluate(() => window.lab.renderer.setAnimationLoop(null))
  await tap('journey')
  await tick(12)
  assert.deepEqual((await state()).snow, stationIds)
  assert(distance(await state(), before) < 2)
  await key('m')
  assert.equal(await p.locator('#snow-route').innerText(), '东坡返程 · 3/3')
  await tap('snow-route')
  await shot('return-route')
  await tap('resume')
  for (const pt of descent.slice(1)) await go(pt)
  await tick(85)
  await shot('home')
  const home = await state()
  assert(distance(home, descentEnd) < 2 && home.target === null)
  assert.equal((await record()).snow.length, 3)
  assert.deepEqual(errors, [])
  writeFileSync(dir + '/road.json', JSON.stringify({ log, before, home }, null, 2))
  console.log('Summit reload, east descent and save passed')
} catch (error) {
  console.log(errors.slice(0, 4), await state())
  await shot('failure')
  throw error
} finally {
  await browser.close()
}
