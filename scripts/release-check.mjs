import assert from 'node:assert/strict'
import { lab } from './browser-lab.mjs'
import { slot } from '../src/journey.ts'
import { sites, boxes, siteIds, regionIds } from '../src/world.ts'

const { browser, p, errors } = await lab()
const press = (key) => p.keyboard.press(key)
const click = (id) => p.locator('#' + id).click()
const stage = (name) => p.waitForFunction((name) => window.lab.walker.flight.stage === name, name)
const ready = async () => {
  await p.reload()
  await p.waitForFunction(() => document.body.dataset.ready && window.lab)
}
const snap = () => p.evaluate(() => {
  const { walker: w, director: d } = window.lab
  return [w.position.toArray(), w.heading, w.phase, w.moving, w.flight.stage, w.flight.time, w.flight.height, d.az, d.range]
})
const read = () => p.evaluate((key) => JSON.parse(localStorage.getItem(key)), slot)
const progress = () => p.evaluate(() => window.lab.journey.data)
const inputs = () => p.evaluate(() => {
  const d = window.lab.director
  return [d.keys.size, d.stick.length(), d.turn, d.pointers.size]
})
const capture = async (name) => p.screenshot({ path: 'test-results/release-' + name + '.jpg', quality: 90 })
async function freeze(name, restore = false) {
  await press('m')
  assert(await p.locator('#world').isVisible())
  const state = await snap()
  const data = await progress()
  assert.deepEqual(await inputs(), [0, 0, 0, 0])
  await press('Space')
  await press('p')
  await press('b')
  await press('d')
  await p.waitForTimeout(350)
  if (restore) {
    await p.evaluate(() => {
      const gl = window.lab.renderer.getContext()
      const ext = gl.getExtension('WEBGL_lose_context')
      gl.canvas.addEventListener('webglcontextlost', () => setTimeout(() => ext.restoreContext(), 500), { once: true })
      ext.loseContext()
    })
    await p.waitForSelector('#loading')
    await p.waitForSelector('#loading', { state: 'hidden', timeout: 9000 })
    await capture('restored')
  }
  assert.deepEqual(await progress(), data)
  assert.deepEqual(await snap(), state)
  await press('Escape')
  await p.waitForFunction(() => !window.lab.hud.paused)
  assert.deepEqual(await inputs(), [0, 0, 0, 0])
  assert.equal((await snap())[3], state[3])
  console.log('Map pause passed:', name, state[4], state[6])
}

try {
  assert.equal(await read(), null)
  await click('journey')
  await p.waitForFunction(() => window.lab.walker.position.x > 2)
  await freeze('cruise')
  await p.keyboard.down('w')
  await p.waitForFunction(() => !window.lab.walker.moving)
  await freeze('manual')
  await p.keyboard.up('w')
  await p.waitForFunction(() => window.lab.walker.speed < 0.00001)
  // Scout every landmark while the castle stays at rest.
  await p.locator('.select').last().locator('button').first().click()
  await p.locator('.select').last().locator('.options button').nth(3).click()
  const parked = await progress()
  for (const { x, z } of Object.values(sites)) {
    await p.evaluate(([x, z]) => window.lab.director.free.set(x, 53, z), [x, z])
    await p.waitForFunction(([x, z]) => {
      const pos = window.lab.director.cam.position
      return pos.x === x && pos.z === z
    }, [x, z])
  }
  const scouted = await progress()
  for (const k of ['visited', 'found', 'fog', 'opened']) assert.deepEqual(scouted[k], parked[k])
  await press('r')
  await press('Space')
  await stage('takeoff')
  await freeze('takeoff')
  await stage('fly')
  await freeze('hover', true)
  await press('Space')
  await stage('descend')
  await freeze('descent')
  await stage('ground')
  console.log('Scouting and WebGL context recovery passed')

  // Fly through the same eight targets in reverse, using the real flight integrator.
  await press('Space')
  await stage('fly')
  await press('h')
  await p.evaluate((route) => {
    const { walker: w, director: d } = window.lab
    window.pilot = () => {
      // Clear the new silo, oak and lintel before crossing the forest.
      if (w.flight.height < 44) d.keys.add('KeyE')
      else d.keys.delete('KeyE')
      const { x, z } = route[0]
      const dx = x - w.position.x, dz = z - w.position.z
      const a = Math.atan2(-dz, dx) - w.heading
      const error = Math.atan2(Math.sin(a), Math.cos(a))
      d.stick.x = Math.max(-1, Math.min(1, error * 2.6))
      d.stick.y = Math.abs(error) > 0.6 ? 0.35 : 1
      d.keys.add('ShiftLeft')
      if (Math.hypot(dx, dz) < 8) route.shift()
      if (!route.length) {
        delete window.pilot
        d.keys.clear()
        d.stick.set(0, 0)
      }
    }
  }, [...Object.values(sites).reverse(), boxes.prairie])
  await p.waitForFunction(() => !window.pilot, null, { timeout: 130000 })
  assert.deepEqual((await progress()).found.sort(), [...siteIds].sort())
  await press('h')
  await press('b')
  assert.deepEqual((await progress()).opened, [])
  assert(await p.locator('#unlock').isHidden())
  assert(await p.locator('#discovery').isHidden())
  await press('m')
  await capture('air-map')
  await press('Escape')
  const safe = (await progress()).safe
  await ready()
  await click('journey')
  await stage('ground')
  assert.deepEqual((await progress()).safe, safe)
  assert.deepEqual((await progress()).found.sort(), [...siteIds].sort())
  assert.equal((await snap())[3], false)
  console.log('Flying, hidden HUD, air reload and stationary resume passed')
  await press('m')
  await click('watch')
  const frozen = await read()
  await p.waitForTimeout(600)
  assert.deepEqual(await read(), frozen)

  // The test browser has its own storage, never the player's profile.
  await p.evaluate((slot) => localStorage.setItem(slot, '{broken'), slot)
  await ready()
  await click('journey')
  assert(await p.locator('#welcome-text').isVisible())
  await press('Escape')
  assert.equal(await p.evaluate((slot) => localStorage.getItem(slot), slot), '{broken')
  await click('journey')
  await click('depart')
  assert.deepEqual((await read()).found, [])
  await press('m')
  await click('watch')
  await p.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new Error('No persistent storage') } })
  })
  await ready()
  await click('journey')
  await p.waitForSelector('#volatile')
  for (const id of [...siteIds].reverse()) {
    await p.evaluate(({ x, z }) => window.lab.walker.reset(x, z, 0, false, true), sites[id])
    await p.waitForFunction((id) => window.lab.journey.data.found.includes(id), id)
  }
  for (const id of [...regionIds].reverse()) {
    await p.evaluate(({ x, z }) => window.lab.walker.reset(x, z, 0, false, true), boxes[id])
    await p.waitForSelector('#unlock')
    await click('unlock')
    await p.waitForSelector('#book')
    if (id === 'prairie') {
      assert(await p.locator('#souvenir').isVisible())
      await capture('temporary')
    }
    await click('resume')
    await press('b')
    assert(await p.locator('#book').isHidden())
  }
  assert((await progress()).completed)
  await press('m')
  await click('watch')
  await click('journey')
  assert.equal((await progress()).opened.length, 4)
  assert(await p.locator('#book').isHidden())
  assert.deepEqual(errors, [])
  console.log('Damaged save, denied storage, repeated rewards and one-time completion passed')
} finally {
  if (errors.length) console.error(errors)
  await browser.close()
}
