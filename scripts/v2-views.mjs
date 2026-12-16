// Same cameras on the original and upgraded scene. Keep the castle in the
// frame on the four 58 m approaches, then inspect the landmarks close up.
import { lab } from './browser-lab.mjs'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'

const all = process.argv.includes('--matrix')
const dir = process.argv.slice(2).find((arg) => !arg.startsWith('--')) ??
  (all ? 'test-results/v2/matrix' : 'test-results/v2/after')
mkdirSync(dir, { recursive: true })
const { browser, p, errors } = await lab(true)
const views = [
  // name, camera and aim in free mode, or castle x/z and heading in follow mode
  ['prairie', [31, 6, -7, 67, 6, -29], 0],
  ['lake', [175, 3, 49, 193, 0, 18], 1],
  ['forest', [183, 8, 186, 209, 11, 160], 1],
  ['wheat', [13, 7, 208, 46, 8, 181], 2],
  ['prairie-air', [30, 2, 0], 1],
  ['lake-air', [211, 74, 1.76], 1],
  ['forest-air', [160, 182, .2], 1],
  ['wheat-air', [-7, 158, -.59], 2],
  ['forest-night', [182, 6, 194, 202, 6, 180], 3],
  ['lake-rain', [175, 3, 49, 193, 0, 18], 1, 1],
  ['pier-night', [185, 1.5, 40, 193, -.4, 17], 3],
  ['cape', [206, 2.6, 44, 236, -.4, 64], 1],
  ['gate', [103, 6, 202, 141, 11, 192], 3],
  ['wheat-hill', [-3, 6, 137, -22, 6, 113], 2],
  ['bridge', [82, 6, 18, 112, 2, 0], 0],
  ['glade', [190, 4, 204, 214, 3, 191], 3],
  ['silver', [195, 19, 93, 226, -1, 65], 1],
  ['roots', [188, 1, 170, 212, -.5, 158], 1],
  ['prairie-box', [40, 7, 6, 58, 5, -8], 0],
  ['lake-box', [272, 2, 94, 253, .2, 78], 1],
  ['forest-box', [179, 2, 162, 196, -1, 170], 3],
  ['wheat-box', [4, 8, 180, 18, 3, 168], 2],
]
try {
  await p.locator('#journey').click()
  await p.keyboard.press('h')
  await p.evaluate(() => {
    const { renderer, journey } = window.lab
    renderer.setAnimationLoop(null)
    document.getElementById('toast').hidden = true
    journey.data.opened = ['forest','lake','prairie','wheat']
  })
  views.sort(([a], [b]) => +b.endsWith('-box') - +a.endsWith('-box'))
  for (const [name, pos, hour, climate = 0] of views) {
    for (const i of all && !name.endsWith('-air') ? Array.from({ length: 16 }, (_, n) => n) : [hour * 4 + climate]) {
      await p.evaluate(([pos, i, name]) => {
        const { walker: w, director: d, env, tick, rewind } = window.lab
        const [x, y, z, tx, ty, tz] = pos
        window.lab.journey.data.opened = name.endsWith('-box') ? [] : ['forest','lake','prairie','wheat']
        if (pos.length === 6) {
          w.reset(0, 0, 0, false, true)
          d.free.set(x, y, z)
          Object.assign(d, { mode: 3, az: Math.atan2(x - tx, z - tz), tilt: Math.atan2(y - ty, Math.hypot(x - tx, z - tz)), blend: 0 })
        } else {
          w.reset(x, y, z, false, true)
          Object.assign(w.flight, { stage: 'fly', spread: 1, height: 58 })
          Object.assign(d, { mode: 4, az: -Math.PI / 2, tilt: .93, level: 5, range: 57, blend: 0 })
        }
        Object.assign(env, { time: Math.floor(i / 4), weather: i % 4 })
        rewind()
        for (let n = 0; n < 6; n++) tick(1 / 30)
        if (name === 'glade' && env.time === 3) {
          for (let n = 0; n < 43; n++) tick(1 / 15)
        }
      }, [pos, i, name])
      const file = name + (all ? '-' + i : '')
      const shot = await p.screenshot({ path: dir + '/' + file + '.jpg', quality: 90 })
      assert(shot.length > 9000, 'empty view ' + file)
    }
    console.log(name)
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
