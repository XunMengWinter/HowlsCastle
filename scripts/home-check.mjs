import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { lab } from './browser-lab.mjs'
import { slot } from '../src/journey.ts'
import { guestIds } from '../src/home/state.ts'
const out = 'test-results/home'
mkdirSync(out, { recursive: true })
const { p, browser, errors } = await lab(true, {
  viewport: { width: 1280, height: 760 },
  hasTouch: true,
  isMobile: true,
  acceptDownloads: true,
})
const key = (k) => p.keyboard.press(k)
const tap = (id) => p.locator('#' + id).tap({ timeout: 4000 })
const tab = (i) => p.locator('#home-tabs button').nth(i).tap({ timeout: 4000 })
const tick = (n = 1) =>
  p.evaluate((n) => {
    const { renderer, tick } = window.lab
    const draw = renderer.render
    try {
      renderer.render = () => {}
      for (let i = 1; i < n; i++) tick(1 / 15)
    } finally {
      renderer.render = draw
      tick(1 / 15)
    }
  }, n)
const shot = async (name) => {
  await tick(2)
  await p.waitForTimeout(180)
  await p.screenshot({ path: out + '/' + name + '.jpg', quality: 85 })
}
const save = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), slot)
const state = () =>
  p.evaluate(() => {
    const { walker: w, journey: j, env, director: d } = window.lab
    return [
      w.position.toArray(),
      w.heading,
      w.phase,
      w.flight.time,
      j.clouds.clock,
      env.time,
      d.mode,
      d.az,
      d.range,
      j.data.home,
    ]
  })
const boot = async () => {
  await p.waitForSelector('body[data-ready]')
  await p.evaluate(() => window.lab.renderer.setAnimationLoop(null))
  await tap('journey')
  await tick(3)
}
try {
  await boot()
  await key('p')
  await tick(48)
  assert.deepEqual((await save()).sky.flying, ['wool'])
  await shot('start')
  const before = await state()
  await tap('home-open')
  await shot('editor')
  const stage = await p.locator('#home-stage').boundingBox()
  const cdp = await p.context().newCDPSession(p)
  const gesture = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
  const pair = (r) => [-1, 1].map((sign, id) => ({ x: stage.width / 2 + sign * r, y: stage.height / 2, id }))
  await gesture('touchStart', pair(54))
  await gesture('touchMove', pair(87))
  await gesture('touchEnd', [])
  await shot('pinch')
  await tap('home-reset')
  await tab(1)
  await shot('garden')
  await tab(2)
  await tap('home-invite-wool')
  await shot('resident')
  await key('Escape')
  assert.deepEqual(await state(), before)
  await key('u')
  await tab(2)
  await tap('home-invite-wool')
  await tap('home-save')
  await tick()
  assert.equal((await save()).home.guests[0], 'wool')
  assert.equal((await save()).sky.flying.length, 0)
  await shot('journey')
  await key('u')
  await tab(1)
  for (let i = 0; i < 3; i++) {
    await tap('home-plot-' + i)
    await tap('home-press')
  }
  await tap('home-seed-moon')
  await tap('home-water')
  await shot('water')
  await tap('home-save')
  await tick(3)
  assert.equal((await save()).home.pressed.length, 3)
  await key('k')
  const frozen = await state()
  await tick(30)
  assert.deepEqual(await state(), frozen)
  await key('Escape')
  await p.evaluate(() => (window.lab.env.weather = 1))
  await tick(210)
  assert.equal((await save()).home.beds[2].growth, 1)
  await p.reload()
  await boot()
  assert.equal((await save()).home.guests[0], 'wool')
  await key('n')
  await tap('sky-toggle')
  await key('n')
  assert.equal((await save()).home.guests[0], null)
  assert.deepEqual((await save()).sky.flying, ['wool'])
  // Asset coverage: simulate prior completion in the lab only.
  await p.evaluate((ids) => {
    const { journey: j } = window.lab
    Object.assign(j.data.clouds, {
      passed: { wind: 0, ice: 2, flame: 3, stars: 2 },
      landed: ['wind', 'ice', 'flame', 'stars'],
      sails: true,
      petals: 7,
      lights: 3,
      crowned: true,
    })
    for (const id of ids) {
      j.data.sky.met[id] = { x: 0, z: 0 }
      if (!j.data.sky.bonded.includes(id)) j.data.sky.bonded.push(id)
    }
    j.data.sky.route = 3
    j.save()
  }, guestIds)
  await key('u')
  for (const t of ['wind', 'ice', 'flame', 'stars']) {
    await tap('home-token-' + t)
    await tick()
  }
  await shot('stars')
  await tap('home-tree-pine')
  await tick()
  await tap('home-trim-bells')
  await tick()
  await tap('home-fall')
  await tab(2)
  for (const id of guestIds) {
    await tap('home-invite-' + id)
    await tick()
  }
  await tap('home-invite-wool')
  await tap('home-offer-1')
  await tick(6)
  await shot('gift')
  await tap('home-seat-1')
  await tap('home-invite-pip')
  await tap('home-offer-0')
  await tick(27)
  await shot('bird')
  await tab(0)
  await shot('fall')
  await key('h')
  await shot('clean')
  await key('h')
  for (const [width, height] of [
    [390, 844],
    [320, 568],
    [568, 320],
    [844, 390],
    [1024, 768],
  ]) {
    await p.setViewportSize({ width, height })
    await p.waitForTimeout(150)
    await shot('home-' + width)
    for (const id of ['home-save', 'home-camera', 'home-angle-1', 'home-clean', 'home-cancel']) {
      assert(
        await p.locator('#' + id).evaluate((b) => {
          const r = b.getBoundingClientRect()
          return b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
        }),
        id + ' covered at ' + width,
      )
    }
  }
  await p.setViewportSize({ width: 1280, height: 760 })
  await p.waitForTimeout(200)
  await tap('home-angle-1')
  await tick(3)
  await tap('home-camera')
  assert.equal((await save()).home.garlands.wool, 'poppy')
  assert.equal((await save()).home.garlands.pip, 'daisy')
  await shot('photo')
  await Promise.all([p.waitForEvent('download'), key('Space')])
  await key('Escape')
  await tick(4)
  await key('Space')
  await tick(110)
  await shot('wings')
  assert.equal(await p.evaluate(() => window.lab.walker.flight.stage), 'fly')
  await key('u')
  await shot('air')
  await tap('home-cancel')
  await tick()
  for (const mode of ['t', 'g']) {
    await key(mode)
    if (mode === 'g') await p.waitForSelector('#pasture[data-ready]')
    await tick(3)
    assert(
      await p.evaluate(() => {
        const { pasture, scene } = window.lab
        const visible = (pasture.active ? pasture.shot.scene : scene).getObjectByName('MovingHome').visible
        return visible === !pasture.active
      }),
    )
    await key(mode)
    await tick(2)
  }
  await p.evaluate(() => (window.lab.env.time = 3))
  await tick(510)
  await key('u')
  await shot('night')
  await key('h')
  await shot('night-clean')
  await tap('home-clean')
  await tap('home-angle-1')
  await shot('light-garden')
  await key('h')
  await key('h')
  await tap('home-angle-2')
  await shot('tree-night')
  await tap('home-fold')
  await tap('home-save')
  await tick(2)
  assert.equal((await save()).home.built, false)
  assert.deepEqual(errors, [])
  console.log('Home preview, cancel, 11 guests, 4 relics, growth, recall, save, camera, views and layouts passed')
} finally {
  console.log(errors.slice(0, 3))
  await browser.close()
}
