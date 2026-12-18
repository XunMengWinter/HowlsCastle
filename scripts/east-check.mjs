// Drive the real castle on the in-memory Vite build, with a clock and stick.
// No edits to player position, discoveries, route marker or storage.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { lab } from './browser-lab.mjs'
import { distance } from '../src/world.ts'
import { slot } from '../src/journey.ts'
import { gateRoad, strand, places, wayBack, placeIds, books, capeRoad } from '../src/east/trails.ts'
import { brookTrail, crestTrail } from '../src/pasture/range.ts'

const dir = 'test-results/east-drive'
mkdirSync(dir, { recursive: true })
const viewport = { width: 1184, height: 666 }
const { p, browser, errors } = await lab(true, {
  viewport,
  hasTouch: true,
  isMobile: true,
  acceptDownloads: true,
})
const tap = (id) => p.locator('#' + id).tap({ timeout: 6000 })
const key = (k) => p.keyboard.press(k)
const advance = (n = 1) =>
  p.evaluate((n) => {
    for (let i = 0; i < n; i++) window.lab.tick(1 / 15)
  }, n)
const shot = async (name) => {
  await p.waitForTimeout(310)
  await p.screenshot({
    path: dir + '/' + name + '.jpg',
    quality: 92,
    // The restore-controls hint from H would cover the reflection in each comparison.
    style: name.startsWith('matrix/') ? '#toast { display: none !important }' : undefined,
  })
}
const save = () => p.evaluate((s) => JSON.parse(localStorage.getItem(s)), slot)
const state = () =>
  p.evaluate(() => {
    const { journey: j, walker: w, director: d, scene } = window.lab
    const petals = scene.getObjectByName('WindbornePetals')?.instanceMatrix
    let wake = 0,
      curl = 0
    if (petals)
      for (let i = 850; i < 1640; i++) {
        const a = petals.array,
          j = i * 16
        if (Math.hypot(a[j], a[j + 1], a[j + 2]) > 0.001) i < 1280 ? wake++ : curl++
      }
    return {
      x: w.position.x,
      z: w.position.z,
      heading: w.heading,
      phase: w.phase,
      stage: w.flight.stage,
      target: j.data.target,
      eastern: j.data.eastern,
      signal: j.signal,
      frame: d.ridge,
      cards: j.data.cards,
      seen: j.fogVersion,
      answer: scene.getObjectByName('SignalAnswer')?.visible,
      wake,
      curl,
    }
  })
const travel = []
async function go(target) {
  const data = await p.evaluate(async (target) => {
    const { walker: w, director: d, tick } = window.lab
    d.keys.add('ShiftLeft')
    let frames = 0
    while (frames++ < 850) {
      const dx = target.x - w.position.x,
        dz = target.z - w.position.z,
        dist = Math.hypot(dx, dz)
      if (dist < 1.32) break
      const angle = Math.atan2(-dz, dx) - w.heading
      const u = Math.atan2(Math.sin(angle), Math.cos(angle))
      d.stick.set(Math.max(-1, Math.min(1, u * 2.6)), Math.abs(u) < 0.43 ? Math.min(1, dist / 2.7) : 0)
      tick(1 / 15)
      if (frames % 20 === 0) await new Promise((done) => setTimeout(done, 1))
    }
    d.keys.clear()
    d.stick.set(0, 0)
    for (let i = 0; i < 9; i++) tick(1 / 15)
    return { x: w.position.x, z: w.position.z, frames }
  }, target)
  assert(distance(data, target) < 2, JSON.stringify({ target, data }))
  travel.push(data)
}
async function capture(name) {
  const before = await state()
  await key('k')
  await advance(20)
  await shot('lens-' + name)
  const [file] = await Promise.all([p.waitForEvent('download', { timeout: 11000 }), tap('shutter')])
  await file.saveAs(dir + '/' + name + '.png')
  const buffer = readFileSync(dir + '/' + name + '.png')
  assert.equal(buffer.readUInt32BE(16), 1920)
  assert.equal(buffer.readUInt32BE(20), 1080)
  assert(buffer.length > 80000)
  await advance(25)
  await tap('photo-close')
  assert.deepEqual(await state(), before)
}
async function setSize(width, height) {
  await p.setViewportSize({ width, height })
  await p.waitForTimeout(195)
  await advance(2)
}
async function select(menu, option) {
  const row = p.locator('#selectors .select').nth(menu)
  await row.locator(':scope > button').tap()
  await row.locator('.options button').nth(option).tap()
  await advance(45)
}
const time = (hour) => select(0, hour)

async function variants(id) {
  mkdirSync(dir + '/matrix', { recursive: true })
  const before = await state()
  for (const [hour, name] of ['dawn', 'noon', 'sunset', 'night'].entries()) {
    await time(hour)
    for (const [weather, sky] of ['clear', 'rain', 'mist', 'snow'].entries()) {
      await select(1, weather)
      await key('h')
      const actual = await p.evaluate(() => {
        const { env, director } = window.lab
        return [env.time, env.weather, director.ridge, document.getElementById('hud').hidden]
      })
      assert.deepEqual(actual, [hour, weather, id, true])
      await shot('matrix/' + id + '-' + name + '-' + sky)
      await key('h')
    }
  }
  await select(1, 0)
  await time(1)
  const after = await state()
  assert.deepEqual(after.eastern, before.eastern)
  assert.deepEqual(after.target, before.target)
  assert(distance(before, after) < 0.1)
  console.log('Four hours × four weather settings', id)
}
async function framed(id) {
  const before = await state()
  assert(before.eastern.includes(id), JSON.stringify(before))
  await tap('ridge-view')
  await advance(3)
  assert.equal((await state()).frame, id)
  if (id === 'tunnel' || id === 'crimson' || id === 'beacon') {
    await p.keyboard.down('a')
    await advance(id === 'beacon' ? 146 : 135)
    await p.keyboard.up('a')
    await advance(8)
  }
  await shot('day-' + id)
  await capture(id)
  if (process.argv.includes('--matrix')) await variants(id)
  if (id === 'crimson') {
    await time(3)
    await capture('lanterns')
    await time(1)
  }
  if (id === 'beacon') {
    await setSize(390, 844)
    await shot('portrait')
    await setSize(1184, 666)
    await time(2)
    await capture('evening')
    await time(3)
    await key('b')
    await advance(5)
    const paused = await state()
    assert(paused.signal > 5)
    await key('m')
    await advance(70)
    assert.deepEqual(await state(), paused)
    await key('Escape')
    await advance(41)
    const reply = await state()
    assert(reply.answer && reply.signal > 0)
    await capture('reply')
    await advance(54)
    assert(!(await state()).signal)
    await tap('unlock')
    await advance(4)
    assert((await state()).signal > 5)
    await time(1)
  }
  await key('j')
  await advance()
  assert.equal((await state()).frame, false)
  console.log('Captured', id, (await state()).eastern.length)
}
async function mail(id) {
  await key('m')
  await tap('letters-tab')
  await tap('letter-' + id)
  assert.equal(await p.locator('#letter-name').innerText(), books[id].letter)
  assert.equal(await p.locator('#letter-stops .seen').count(), 3)
  assert(!(await p.locator('#letters').evaluate((el) => el.classList.contains('sealed'))))
  await shot('mail-' + id)
  await tap('resume')
}
try {
  assert.equal(await save(), null)
  await p.evaluate(() => window.lab.renderer.setAnimationLoop(null))
  await tap('journey')
  await key('p')
  await advance(22)
  await key('m')
  await tap('letters-tab')
  assert(await p.locator('#letters').evaluate((el) => el.classList.contains('sealed')))
  await shot('envelope')
  await tap('letter-go')
  assert((await save()).target.x === places.tunnel.x)
  await shot('route-blossom')
  await tap('resume')
  for (const point of [...crestTrail.slice(0, 6), ...brookTrail.slice(1, 6)]) await go(point)
  for (const point of gateRoad.slice(1)) {
    await go(point)
    const id = placeIds.find((k) => point === places[k])
    if (!id) continue
    if (id === 'tunnel') {
      assert((await state()).wake > 0)
      await key('Space')
      await advance(24)
      assert((await state()).curl > 0)
      await shot('takeoff')
      await advance(70)
      assert.equal((await state()).stage, 'fly')
      await key('Space')
      await advance(111)
      assert.equal((await state()).stage, 'ground')
    }
    if (id === 'crimson') {
      await key('Space')
      await advance()
      assert.equal((await state()).stage, 'ground')
    }
    await framed(id)
  }
  await mail('blossom')
  await key('m')
  await tap('coast-route')
  await shot('route-coast')
  await tap('resume')
  for (const point of strand.slice(1)) {
    await go(point)
    const id = placeIds.find((k) => point === places[k])
    if (id) await framed(id)
  }
  await mail('coast')
  await advance(90)
  const before = await state()
  assert.deepEqual(before.eastern, placeIds)
  assert(!before.target && before.cards.length === 0)
  await p.reload()
  await p.waitForFunction(() => window.lab && document.body.dataset.ready)
  await p.evaluate(() => window.lab.renderer.setAnimationLoop(null))
  await tap('journey')
  await advance(12)
  assert(distance(before, await state()) < 1)
  await mail('blossom')
  await mail('coast')
  await key('m')
  await tap('coast-route')
  assert.deepEqual((await save()).target, wayBack)
  await shot('return')
  await tap('resume')
  await go(strand[10])
  for (const point of capeRoad.slice(1)) await go(point)
  await advance(90)
  assert(!(await state()).target)
  assert.deepEqual((await save()).eastern, placeIds)
  await shot('home')
  assert.deepEqual(errors, [])
  writeFileSync(dir + '/journey.json', JSON.stringify({ travel, before, home: await state() }, null, 2))
  console.log(
    'No teleport: rising petals, six photos, both letters, signal, read-back and lakeside return verified',
  )
} catch (e) {
  console.log(errors.slice(0, 2), await state())
  await shot('failure')
  throw e
} finally {
  await browser.close()
}
