import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { lab } from './browser-lab.mjs'
import { cards, vicinity } from '../src/revisit.ts'
import { slot } from '../src/journey.ts'
import { regionIds, siteIds } from '../src/world.ts'
import { boathouse } from '../src/landmarks.ts'

const dir = 'test-results/v2/revisit'
mkdirSync(dir, { recursive: true })
const { browser, p, errors } = await lab(true)
const click = (id) => p.locator('#' + id).click()
const press = (key) => p.keyboard.press(key)
const visible = (id) => p.locator('#' + id).isVisible()
const read = () => p.evaluate((key) => JSON.parse(localStorage.getItem(key)), slot)
const shot = (name) => p.screenshot({ path: dir + '/' + name + '.jpg', quality: 90 })
const choose = async (index) => {
  await p.locator('.select > button').first().click()
  await p.locator('.select').first().locator('.options button').nth(index).click()
}
const clock = () => p.evaluate(() => {
  const { journey, env, walker, hud } = window.lab
  return [env.time, journey.revisit.elapsed, journey.revisit.grace, walker.position.toArray(), hud.paused]
})
const advance = (n = 1) => p.evaluate((n) => {
  for (let i = 0; i < n; i++) window.lab.tick(.05)
}, n)
const park = (id) => p.evaluate(({ id, point }) => {
  const { walker: w, director: d } = window.lab
  w.reset(point.x, point.z, 0, false, true)
  if (id === 'lake') Object.assign(w.flight, { stage: 'fly', height: 23, spread: 1 })
  d.blend = 0
}, { id, point: cards[id] })
const pause = async () => {
  const before = await clock()
  await press('m')
  await click('album-tab')
  await advance(110)
  assert.deepEqual((await clock()).slice(0, 4), before.slice(0, 4))
  await press('Escape')
  // Simulate the visibility event and keep issuing frames. A throttled tab
  // must not advance travel or consume the last seconds of a night opening.
  for (const hidden of [true, false]) {
    await p.evaluate((hidden) => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: hidden })
      document.dispatchEvent(new Event('visibilitychange'))
    }, hidden)
    if (hidden) await advance(110)
    assert.deepEqual((await clock()).slice(0, 4), before.slice(0, 4))
  }
}
const reload = async () => {
  await p.reload()
  await p.waitForFunction(() => window.lab && document.body.dataset.ready)
  await p.evaluate(() => window.lab.renderer.setAnimationLoop(null))
}
try {
  // A real version 2 record, with an occupied landing at the new harbour.
  const old = await p.evaluate(({ slot, regionIds, siteIds, boathouse }) => {
    const { cards, snow, north, pasture, ...data } = window.lab.journey.data
    Object.assign(data, {
      world: 'four-regions-1', version: 2, fog: Array(96*96).fill(1),
      completed: true, visited: regionIds, found: siteIds, opened: regionIds,
      safe: { x: boathouse.x, z: boathouse.z, heading: -.22 }, target: { x: 24, z: -4 },
    })
    localStorage.setItem(slot, JSON.stringify(data))
    return data
  }, { slot, regionIds, siteIds, boathouse })
  await reload()
  await advance(3)
  assert.deepEqual(await read(), old)
  await click('journey')
  await advance()
  const migrated = await read()
  assert(migrated.completed && migrated.version === 3)
  assert.equal(migrated.world, 'four-regions-3')
  assert.equal(migrated.fog.length, 184 * 184)
  assert(migrated.fog.every((v, i) => v === +(i % 184 < 96 && Math.floor(i / 184) >= 88)))
  assert.deepEqual(migrated.target, old.target)
  assert.deepEqual(migrated.cards, [])
  assert(await p.locator('#announcement').evaluate((el) => el.textContent.includes('落脚点已调整')))
  await press('m')
  await shot('chart')
  for (const id of regionIds) {
    await click('moment-' + id)
    assert.equal(await p.locator('#verse').textContent(), cards[id].hint)
    await click('mark-card')
    const { x, z } = vicinity(id)
    assert.deepEqual((await read()).target, { x, z })
  }
  await click('unmark')
  await press('Escape')
  await press('l')
  await p.evaluate(({ x, z }) => window.lab.director.free.set(x, 23, z), cards.lake)
  await advance(50)
  assert.equal((await read()).cards.length, 0, 'a scout cannot collect')
  await press('r')
  assert.equal(await p.locator('#audio').getAttribute('aria-label'), '开启声音')

  // Start a watch just before a natural change of hour. A hidden HUD still
  // saves the result and must not replay the receipt when it comes back.
  await choose(0)
  await choose(4)
  await p.evaluate(() => window.lab.hud.update(23.9))
  await park('prairie')
  await advance(15)
  assert((await clock())[1] > .7)
  await pause()
  await press('h')
  await advance(27)
  assert.equal((await clock())[0], 1)
  assert.deepEqual((await read()).cards, ['prairie'])
  await press('h')
  await advance()
  assert(!await visible('receipt'))
  await park('lake')
  await advance(25)
  await choose(2)
  await advance(50)
  assert.deepEqual((await read()).cards, ['prairie'], 'manual change cancels')
  await choose(1)
  await advance(12)
  await pause()
  await advance(29)
  assert(await visible('receipt'))
  await click('receipt')
  await click('print')
  await shot('lake-print')
  await press('Escape')
  await choose(2)
  await park('wheat')
  await advance(41)
  assert.deepEqual((await read()).cards, ['prairie', 'lake', 'wheat'])
  await choose(3)
  await choose(4)
  await p.evaluate(() => window.lab.hud.update(24.6))
  await park('forest')
  await advance(16)
  const [hour, , grace] = await clock()
  assert(hour === 0 && grace > 4 && grace < 5)
  assert(await visible('unlock'))
  await pause()
  await advance(65)
  await press('b')
  await advance()
  assert(!await visible('unlock') && await visible('receipt'))
  const completed = await read()
  assert(completed.cards.length === 4 && completed.completed)
  await click('receipt')
  assert(await visible('seal'))
  await click('print')
  await shot('seal')
  await press('Escape')
  await choose(3)
  await advance()
  await press('b')
  assert.deepEqual((await read()).cards, completed.cards)
  await press('m')
  await click('restart')
  await press('Escape')
  assert.deepEqual((await read()).cards, completed.cards)
  await press('m')
  await click('watch')
  await advance(50)
  assert.deepEqual((await read()).cards, completed.cards)
  for (let i = 0; i < 2; i++) {
    await reload()
    await click('journey')
    await advance()
    assert.deepEqual((await read()).cards, completed.cards)
    assert(!await visible('book'))
  }
  assert.deepEqual(errors, [])
  console.log('Migrated map, clue pins, pause, natural changes, hidden HUD, free camera, stamp and reloads passed')
} finally {
  await browser.close()
}
