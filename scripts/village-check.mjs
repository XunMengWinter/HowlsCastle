import { lab } from './browser-lab.mjs'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'

const dir = process.argv[2] ?? 'test-results/v2-a/after'
mkdirSync(dir, { recursive: true })
const { browser, p, errors } = await lab(true)
const shot = async (name) => p.screenshot({ path: dir + '/' + name + '.jpg', quality: 91 })
try {
  await p.locator('#journey').click()
  await p.keyboard.press('h')
  await p.evaluate(() => {
    window.lab.renderer.setAnimationLoop(null)
    document.getElementById('toast').hidden = true
  })
  for (const [name, x, z, camera] of [
    ['start', 0, 0, null],
    ['chest', 53, 1, [30, 6, -9, -1.23, 0.01]],
    ['bridge', 107, 0, [106, 5, 25, -0.72, 0.24]],
  ]) {
    for (const dark of [false, true]) {
      await p.evaluate(([x, z, camera, dark]) => {
        const { walker, director, env, tick, rewind } = window.lab
        walker.reset(x, z, 0, false, true)
        if (camera) {
          const [cx, cy, cz, az, tilt] = camera
          director.free.set(cx, cy, cz)
          Object.assign(director, { mode: 3, az, tilt, blend: 0 })
        } else Object.assign(director, { mode: 4, az: -Math.PI / 2 - 0.09, tilt: 0.27, range: 51, level: 10.5, blend: 0 })
        Object.assign(env, { time: dark ? 3 : 1, weather: +dark })
        rewind()
        for (let i = 0; i < 12; i++) tick(1 / 30)
      }, [x, z, camera, dark])
      await shot(name + (dark ? '-night' : '-day'))
    }
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
