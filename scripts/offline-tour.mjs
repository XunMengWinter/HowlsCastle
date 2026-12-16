// Drive the actual standalone file, with network disabled and a fresh profile.
// Precompute keyboard inputs against Walker, then play them via the DOM. Only
// RAF time is controlled. The page exposes no game internals or test API.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { Walker } from '../src/walk.ts'
import { slot } from '../src/journey.ts'
import { distance, regionIds, sites } from '../src/world.ts'
import { cards } from '../src/revisit.ts'
import { landings } from './routes.mjs'

const dir = 'test-results/v2/offline'
mkdirSync(dir, { recursive: true })
const w = new Walker()
w.reset(0, 0, 0, false, true)
const plan = []
let frames = []
const dt = .067
function command(type, value) {
  if (frames.length) {
    plan.push({ type: 'drive', value: frames, end: [w.position.x, w.position.z, w.flight.height].map(Math.round) })
    frames = []
  }
  plan.push({ type, value })
}
function move(turn = 0, forward = 0, climb = 0) {
  const keys = [turn > 0 ? 'KeyA' : turn < 0 ? 'KeyD' : '', forward ? 'KeyW' : '', 'ShiftLeft',
    climb > 0 ? 'KeyE' : climb < 0 ? 'KeyQ' : ''].filter(Boolean)
  frames.push(keys)
  w.throttle = forward
  w.vertical = climb
  w.step(dt, turn, true, () => {})
}
function wait(seconds) {
  for (let i = 0; i < Math.ceil(seconds / dt); i++) move()
}
function go(target) {
  for (let i = 0; i < 1300; i++) {
    const d = distance(w.position, target)
    if (d < 1.3) {
      wait(2.7)
      assert(distance(w.position, target) < 2.2)
      return
    }
    const a = Math.atan2(w.position.z - target.z, target.x - w.position.x) - w.heading
    const angle = Math.atan2(Math.sin(a), Math.cos(a))
    const steer = angle - w.turn * (w.flight.airborne ? .2 : .08)
    const throttle = Math.abs(angle) < .26 && w.horizontalSpeed < d * .99
    move(Math.abs(steer) < .032 ? 0 : Math.sign(steer), +throttle)
  }
  throw Error('Route blocked ' + JSON.stringify({ p: w.position, target }))
}
function launch() {
  assert(w.toggleFlight(), w.warning)
  command('key', 'Space')
  wait(4.8)
  assert.equal(w.flight.stage, 'fly')
  while (w.flight.height < 41) move(0, 0, 1)
  wait(1)
}
function land() {
  assert(w.toggleFlight(), w.warning)
  command('key', 'Space')
  wait(12)
  assert.equal(w.flight.stage, 'ground')
}
function chest(id) {
  go(landings[id])
  if (w.flight.airborne) land()
  command('chest', id)
}
function visit(id) {
  command('hour', cards[id].hour)
  if (id === 'forest') chest('night')
  else {
    go(cards[id])
    if (id === 'lake') {
      while (w.flight.height > 23) move(0, 0, -1)
      wait(2.6)
    }
  }
  command('card', id)
}

chest('prairie')
visit('prairie')
launch()
go(sites.bridge)
go(sites.dock)
go(sites.cape)
chest('lake')
launch()
visit('lake')
while (w.flight.height < 41) move(0, 0, 1)
go(sites.oak)
chest('forest')
visit('forest')
launch()
go(sites.gate)
go(sites.barn)
go(sites.scarecrow)
chest('wheat')
visit('wheat')
const duration = plan.filter((s) => s.type === 'drive').reduce((sum, s) => sum + s.value.length * dt, 0)
console.log('Input plan', duration.toFixed(1), 'simulation seconds')
if (process.argv.includes('--plan')) {
  console.log(plan.map((s) => s.type === 'drive' ? [s.value.length, ...s.end] : [s.type, s.value]))
  process.exit(0)
}
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const p = await browser.newPage({ viewport: { width: 960, height: 600 } })
const errors = [], progress = []
p.on('pageerror', (e) => errors.push(e.message))
p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
p.on('request', (r) => { if (/^https?:/.test(r.url())) errors.push('network ' + r.url()) })
await p.context().setOffline(true)
const read = () => p.evaluate((slot) => JSON.parse(localStorage.getItem(slot)), slot)
const shot = (name) => p.screenshot({ path: dir + '/' + name + '.jpg', quality: 90 })
const click = (id) => p.evaluate((id) => {
  const button = document.getElementById(id)
  if (!button.getClientRects().length) throw Error('Missing action ' + id)
  button.click()
}, id)
const visible = (id) => p.locator('#' + id).isVisible()
try {
  await p.addInitScript(() => {
    const queue = new Map(), held = new Set()
    let index = 0, time = 0
    window.requestAnimationFrame = (fn) => { queue.set(++index, fn); return index }
    window.cancelAnimationFrame = (id) => queue.delete(id)
    window.pressKeys = (keys) => {
      for (const code of held) if (!keys.includes(code)) {
        dispatchEvent(new KeyboardEvent('keyup', { code }))
        held.delete(code)
      }
      for (const code of keys) if (!held.has(code)) {
        dispatchEvent(new KeyboardEvent('keydown', { code }))
        held.add(code)
      }
    }
    window.advance = () => {
      const batch = [...queue.values()]
      queue.clear()
      time += 67
      for (const fn of batch) fn(time)
    }
  })
  const ready = () => p.waitForFunction(() => {
    window.advance()
    return document.body?.dataset.ready
  }, null, { polling: 100, timeout: 60000 })
  await p.goto(pathToFileURL('哈尔的移动城堡.html').href)
  await ready()
  assert.equal(await read(), null)
  await click('journey')
  await click('walk')
  let stamps = 0, photos = 0
  for (const { type, value, end } of plan) {
    if (type === 'drive') {
      for (let i = 0; i < value.length; i += 54) {
        await p.evaluate(async (steps) => {
          for (const [i, keys] of steps.entries()) {
            window.pressKeys(keys)
            window.advance()
            if (i % 7 === 6) await new Promise((resolve) => setTimeout(resolve, 1))
          }
        }, value.slice(i, i + 54))
      }
      await p.evaluate(() => window.pressKeys([]))
      console.log('Approach', end, await p.locator('#altitude').innerText())
    } else if (type === 'key') {
      await p.keyboard.press(value)
    } else if (type === 'hour') {
      await p.evaluate((value) => {
        document.querySelector('.select > button').click()
        document.querySelectorAll('.select .options button')[value].click()
      }, value)
    } else if (type === 'chest') {
      assert(await visible('unlock'), 'no chest ' + value)
      await p.keyboard.press('b')
      if (value !== 'night') {
        const data = await read()
        assert.equal(data.opened.length, ++stamps)
        assert(data.opened.includes(value))
        assert.equal(await visible('souvenir'), value === 'wheat')
        if (value === 'wheat') {
          assert(data.completed && data.found.length === 8 && data.cards.length === 3)
          await shot('traveller')
        }
        await click('resume')
      }
    } else {
      const data = await read()
      assert.equal(data.cards.length, ++photos, value)
      assert(data.cards.includes(value))
      assert(await visible('receipt'), 'missing receipt ' + value)
      await shot('received-' + value)
      await click('receipt')
      assert(await visible('print') && await visible('album'))
      assert.equal(await p.locator('#print svg').getAttribute('aria-label'), cards[value].title + '插画')
      assert.equal(await visible('seal'), value === 'wheat')
      await shot(value)
      await click('resume')
      progress.push({ id: value, cards: data.cards, opened: data.opened, found: data.found, safe: data.safe })
      console.log('Postcard', value, data.found.length, data.opened.length, data.cards.length)
    }
  }
  for (let i = 0; i < 2; i++) {
    await p.reload()
    await ready()
    await click('journey')
    const data = await read()
    assert.equal(data.version, 3)
    assert.deepEqual(data.cards.sort(), [...regionIds].sort())
    assert(data.completed)
    await p.keyboard.press('m')
    await click('album-tab')
    assert(await visible('seal') && !await visible('souvenir'))
    await click('resume')
  }
  assert.deepEqual(errors, [])
  writeFileSync(dir + '/progress.json', JSON.stringify(progress, null, 2))
  console.log('Offline tour from empty storage, four stamps, eight sites, four postcards and two reloads passed')
} catch (e) {
  console.error(errors, await p.evaluate((slot) => {
    const data = JSON.parse(localStorage.getItem(slot))
    if (data) delete data.fog
    return [data, document.body.innerText.slice(0, 480)]
  }, slot))
  await shot('failure')
  throw e
} finally {
  await browser.close()
}
