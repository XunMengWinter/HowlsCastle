import { lab } from './browser-lab.mjs'
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { room, flyingRadius } from '../src/collision.ts'

const dir = 'test-results/v2-a/drive'
mkdirSync(dir, { recursive: true })
const { browser, p, errors } = await lab(true)
const route = []
let ticks = 0
async function drive(name, count, tx, tz, throttle = 1) {
  // Steer with the same joystick input as the player. Never reset position or heading.
  const state = await p.evaluate(([count, tx, tz, throttle]) => {
    const { walker: w, director: d, tick } = window.lab
    d.keys.add('ShiftLeft')
    for (let i = 0; i < count; i++) {
      const a = Math.atan2(w.position.z - tz, tx - w.position.x) - w.heading
      const err = Math.atan2(Math.sin(a), Math.cos(a))
      d.stick.set(throttle === -1 ? 0 : Math.max(-1, Math.min(1, err * 3)),
        throttle === 1 && Math.abs(err) > 0.45 ? 0 : throttle)
      tick(1 / 15)
    }
    d.stick.set(0, 0)
    d.keys.clear()
    return { x: w.position.x, z: w.position.z, speed: w.speed, stage: w.flight.stage, height: w.flight.height }
  }, [count, tx, tz, throttle])
  ticks += count
  route.push({ name, ticks, ...state })
  console.log(name, state.x.toFixed(2), state.z.toFixed(2), state.stage)
  assert(room(state, state.height ? flyingRadius : undefined))
  await p.screenshot({ path: dir + '/' + name + '.jpg', quality: 87 })
  return state
}
try {
  await p.evaluate(() => window.lab.renderer.setAnimationLoop(null))
  await p.locator('#journey').click()
  await drive('01-start', 20, 75, 0, 0)
  await drive('02-chest', 270, 75, 0, 0)
  assert(await p.locator('#unlock').isVisible())
  await p.keyboard.press('b')
  assert.equal(await p.locator('#stamp').innerText(), '风车邮票')
  await p.screenshot({ path: dir + '/03-stamp.jpg', quality: 87 })
  await p.keyboard.press('Escape')
  await drive('04-village', 109, 74, 1)
  const slide = await drive('05-slide', 113, 88, -14)
  assert(slide.z < -7.6 && slide.speed > 0.48 && slide.speed < 0.7)
  await p.keyboard.press('Space')
  assert.equal(await p.locator('#toast').innerText(), '请到开阔处起飞')
  const back = await drive('06-reverse', 31, 0, 0, -1)
  assert(back.z - slide.z > 3 && back.speed < 0)
  await p.locator('#toast').waitFor({ state: 'hidden' })
  await drive('07-turn', 71, 94, 0)
  await drive('08-approach', 80, 102, 0)
  await drive('09-west', 75, 119, 0)
  const mid = await drive('10-cross', 70, 150, 0)
  assert(Math.abs(mid.x - 128) < 1 && Math.abs(mid.z) < 0.15)
  const bank = await drive('11-east', 124, 170, 0)
  assert(bank.x > 149 && room(bank, flyingRadius + 0.7))
  await p.keyboard.press('Space')
  assert.equal((await drive('12-flight', 72, 180, 0, 0)).stage, 'fly')
  writeFileSync(dir + '/route.json', JSON.stringify(route, null, 2))
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
