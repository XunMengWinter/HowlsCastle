// Use the production movement solver, steering by stick input throughout.
// Skip intermediate GPU draws while advancing time. Every checkpoint is
// drawn by the real renderer, including alternate cameras and photography.
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { lab } from './browser-lab.mjs'
import { havens, paths } from '../src/clouds/routes.ts'
const out = 'test-results/clouds'
mkdirSync(out, { recursive: true })
const { p, browser, errors } = await lab(true, {
  viewport: { width: 1200, height: 704 },
  hasTouch: true,
  isMobile: true,
})
const key = (k) => p.keyboard.press(k)
const tap = (id) => p.locator('#' + id).tap({ timeout: 4000 })
const state = () =>
  p.evaluate(() => {
    const { walker: w, journey: j } = window.lab
    return {
      x: w.position.x,
      z: w.position.z,
      y: w.position.y,
      stage: w.flight.stage,
      height: w.flight.height,
      angle: w.heading,
      platform: w.platform,
      action: j.clouds.action,
      hint: j.clouds.hint,
      clouds: j.data.clouds,
      target: j.data.target,
    }
  })
async function run(n = 1, goal = null, heading = null, boost = false) {
  return p.evaluate(
    ({ n, goal, heading, boost }) => {
      const { director: d, walker: w, tick, renderer } = window.lab
      const draw = renderer.render
      const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
      const clip = (v) => Math.min(1, Math.max(-1, v))
      try {
        renderer.render = () => {}
        if (boost) d.keys.add('ShiftLeft')
        for (let i = 0; i < n; i++) {
          const fly = w.flight.stage === 'fly'
          if (goal) {
            const x = goal.x - w.position.x,
              z = goal.z - w.position.z,
              dist = Math.hypot(x, z)
            if (dist < (fly ? 1.7 : 0.85)) break
            const turn = wrap(Math.atan2(-z, x) - w.heading)
            d.stick.set(
              clip(turn * 2.4),
              Math.abs(turn) > 0.42 ? 0 : Math.min(1, dist / (fly ? (boost ? 19 : 10) : 2.5)),
            )
          } else if (heading !== null) d.stick.set(clip(wrap(heading - w.heading) * 2.65), 0)
          tick(1 / 15)
        }
      } finally {
        d.stick.set(0, 0)
        d.keys.delete('ShiftLeft')
        renderer.render = draw
        tick(1 / 15)
      }
    },
    { n, goal, heading, boost },
  )
}
const shot = async (name) => {
  await p.waitForTimeout(230)
  await p.screenshot({ path: out + '/' + name + '.jpg', quality: 89, style: '#toast{display:none!important}' })
}
const boot = async () => {
  await p.waitForSelector('body[data-ready]')
  await p.evaluate(() => window.lab.renderer.setAnimationLoop(null))
  await tap('journey')
  await run(1)
}
async function pilot(goal, boost = true) {
  await run(650, goal, null, boost)
  await run(34)
  const s = await state()
  assert(Math.hypot(s.x - goal.x, s.z - goal.z) < 5, JSON.stringify({ goal, s }))
}
async function launch() {
  await key('Space')
  await run(95)
  assert.equal((await state()).stage, 'fly')
}
async function land(id) {
  await pilot(havens[id])
  await key('Space')
  await run(170)
  const s = await state()
  console.log('Land', id, s.platform, s.y, s.hint)
  assert.equal(s.platform, id)
  assert.equal(s.stage, 'ground')
  assert.equal(s.y, havens[id].y)
}
async function chart(id) {
  await key('i')
  await tap('cloud-' + id)
  await tap('cloud-go')
}
async function wide(id) {
  await key('j')
  await run(25)
  await key('h')
  await run(6)
  await shot(id)
  await key('h')
  await key('j')
  await run(23)
}
async function hour(i) {
  const menu = p.locator('#selectors .select').first()
  await menu.locator('button').first().tap()
  await menu.locator('.options button').nth(i).tap()
  await run(32)
}
try {
  await boot()
  await key('p')
  await tap('map-button')
  await tap('cloud-tab')
  await shot('chart')
  await tap('cloud-go')
  await launch()
  await p.keyboard.down('e')
  await run(130)
  await p.keyboard.up('e')
  await land('wind')
  await run(112, null, Math.PI / 2)
  assert.equal((await state()).action, '扬帆')
  await key('b')
  await run(24)
  assert((await state()).clouds.sails)
  await wide('wind')
  await chart('ice')
  await launch()
  await pilot(paths.ice[0])
  await shot('iceway')
  await pilot(paths.ice[1])
  await land('ice')
  for (const dz of [9, 0, -9]) await pilot({ x: havens.ice.x, z: havens.ice.z + dz }, false)
  assert.equal((await state()).clouds.petals, 7)
  await hour(3)
  await wide('ice')
  await p.reload()
  await boot()
  assert.equal((await state()).platform, 'ice')
  await chart('flame')
  await launch()
  await pilot({ x: 300, z: -297 })
  await pilot(paths.flame[0])
  assert.equal((await state()).clouds.passed.flame, 0)
  await hour(2)
  await run(3)
  await pilot(paths.flame[1])
  await pilot(paths.flame[2])
  await land('flame')
  await shot('flame-task')
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 35 && (await state()).action !== '放飞母灯'; j++) await run(3)
    await tap('unlock')
    await run(6)
  }
  assert.equal((await state()).clouds.lights, 3)
  await wide('flame')
  await chart('stars')
  await launch()
  await hour(3)
  await pilot(paths.stars[0])
  await pilot(paths.stars[1])
  await land('stars')
  await key('b')
  await run(2)
  await shot('puzzle')
  await p.setViewportSize({ width: 320, height: 568 })
  await p.waitForTimeout(100)
  await run(1)
  await shot('puzzle-small')
  await p.setViewportSize({ width: 1200, height: 704 })
  await p.waitForTimeout(100)
  await key('1')
  await run(2)
  for (const i of [2, 0, 1]) {
    await p.locator('#cloud-keys button').nth(i).tap()
    await run(2)
  }
  assert((await state()).clouds.crowned)
  await wide('stars')
  await key('j')
  await run(5)
  const clock = () => p.evaluate(() => window.lab.journey.clouds.clock)
  const before = await clock()
  await key('k')
  await run(12)
  assert.equal(await clock(), before)
  await key('Escape')
  for (const mode of ['t', 'g']) {
    await key(mode)
    if (mode === 'g') await p.waitForSelector('#pasture[data-ready]')
    await run(8)
    assert.equal(await clock(), before)
    await key(mode)
  }
  await key('i')
  await shot('complete')
  for (const [width, height] of [
    [390, 844],
    [320, 568],
    [568, 320],
    [844, 390],
  ]) {
    await p.setViewportSize({ width, height })
    await p.waitForTimeout(160)
    await run(1)
    await shot('chart-' + width)
  }
  assert.deepEqual(errors, [])
  console.log('All four islands from spawn, seals, weather, ice resume, photography and mobile charts passed')
} catch (e) {
  console.log(await state())
  await shot('failed')
  throw e
} finally {
  console.log(errors.slice(0, 3))
  await browser.close()
}
