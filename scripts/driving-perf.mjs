import { lab } from './browser-lab.mjs'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const soak = process.argv.includes('--soak')
const snow = process.argv.includes('--snow')
const east = process.argv.includes('--east')
const high = snow || east || process.argv.includes('--high')
const { browser, p, errors } = await lab(!soak)
try {
  await p.locator('#journey').click()
  console.log(browser.version(), await p.evaluate(() => {
    const gl = window.lab.renderer.getContext()
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    return info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL)
  }))
  if (!soak) {
    const results = []
    for (const [name, x, z, heading, height] of (east ? [
      ['tunnel', 194, -107, .10, 0], ['bridge', 257, -112, 0, 0], ['ancient', 319, -112, .055, 0],
      ['piazza', 401, -55, -.76, 0], ['port', 450, -5, -1.49, 0], ['beacon', 493, 103, -.55, 0],
    ] : snow ? [
      ['lodge', 10, -179, 1.42, 0], ['tarn', -14, -257, 1.75, 0],
      ['summit', 22, -379, 1.32, 0], ['descent', 86, -331, -1.65, 42],
    ] : [
      ['village', 39, 0, 0, 0], ['high', 22, 5, 0, 58], ['forest', 223, 144, -2.57, 0], ['shore', 193, 0, -0.28, 0],
    ])) {
      const result = await p.evaluate(async ([x, z, heading, height]) => {
        const { walker: w, director: d, renderer } = window.lab
        w.reset(x, z, heading, true, true)
        if (height) Object.assign(w.flight, { stage: 'fly', spread: 1, height })
        d.az = -Math.PI / 2
        const times = [], draws = []
        await new Promise((done) => {
          const start = performance.now()
          window.sample = (now) => {
            if (now - start < 2000) return
            times.push(now)
            draws.push(renderer.info.render.triangles)
            if (now - start > 10000) {
              delete window.sample
              done()
            }
          }
        })
        const durations = times.slice(1).map((t, i) => t - times[i]).sort((a, b) => a - b)
        return {
          fps: +((times.length - 1) * 1000 / (times.at(-1) - times[0])).toFixed(2),
          p95: +durations[Math.floor(durations.length * 0.95)].toFixed(1),
          triangles: Math.round(draws.reduce((a, b) => a + b) / draws.length),
          width: renderer.domElement.width,
        }
      }, [x, z, heading, height])
      console.log(name, result)
      results.push({ name, ...result })
    }
    writeFileSync(east ? 'test-results/east-perf.json' : snow ? 'test-results/snow-perf.json' : 'test-results/driving-perf.json', JSON.stringify(results, null, 2))
  } else {
    await p.keyboard.press('Space')
    await p.waitForFunction(() => window.lab.walker.flight.stage === 'fly')
    await p.evaluate(({ high, snow, east }) => {
      const { walker: w, director: d, renderer, scene, journey } = window.lab
      // Keep the low pass below the 65 m grass cull so it actually exercises
      // ground-cover recycling. The optional high pass uses the normal camera.
      if (!high) Object.assign(d, { range: 42, tilt: .17 })
      const path = [[189, 5], [245, 69], [208, 165], [134, 192], [42, 180], [-20, 114], [8, 4], [70, 0]]
      if (east) path.splice(1, 0, [201, -104], [268, -112], [334, -111], [406, -48], [452, 6], [505, 111], [420, 98], [342, 110])
      if (snow || east) path.splice(path.length - 1, 0, [-29, -102], [13, -193], [-14, -269], [-16, -317], [28, -401],
        [90,-363],[83,-248],[59,-146],[51,-74])
      let index = 0, laps = 0, distance = 0, frames = 0
      let x = w.position.x, z = w.position.z
      const start = performance.now()
      window.pilot = () => {
        // Clear the new silo, oak and lintel before crossing the forest.
        if (w.flight.height < (snow || east ? 55 : high ? 44 : 33)) d.keys.add('KeyE')
        else d.keys.delete('KeyE')
        const [tx, tz] = path[index]
        const dx = tx - w.position.x, dz = tz - w.position.z
        if (Math.hypot(dx, dz) < 15) {
          index = (index + 1) % path.length
          if (!index) laps++
        }
        const a = Math.atan2(-dz, dx) - w.heading
        const error = Math.atan2(Math.sin(a), Math.cos(a))
        d.stick.x = Math.max(-1, Math.min(1, error * 2.6))
        d.stick.y = Math.abs(error) > 0.6 ? 0.35 : 1
        d.keys.add('ShiftLeft')
      }
      window.sample = () => {
        frames++
        distance += Math.hypot(x - w.position.x, z - w.position.z)
        x = w.position.x
        z = w.position.z
      }
      window.stats = () => ({
        seconds: +((performance.now() - start) / 1000).toFixed(1), frames, laps,
        metres: Math.round(distance), areas: journey.data.visited.length,
        north: journey.data.north, east: journey.data.trips.length,
        x: Math.round(w.position.x), z: Math.round(w.position.z),
        tiles: window.chunks.tiles.size, grass: window.chunks.grass.size, children: scene.children.length,
        ...renderer.info.memory, programs: renderer.info.programs.length,
      })
    }, { high, snow, east })
    const records = []
    do {
      const row = await p.evaluate(() => window.stats())
      records.push(row)
      console.log(row)
      writeFileSync(east ? 'test-results/soak-east.json' : snow ? 'test-results/soak-snow.json' : high ? 'test-results/soak-high.json' :
        'test-results/soak.json', JSON.stringify(records, null, 2))
      if (row.seconds >= 900) break
      await p.waitForTimeout(30000)
    } while (true)
    const end = records.at(-1)
    assert(end.areas === 4 && end.laps >= 2)
    if (snow || east) assert(end.north)
    if (east) {
      assert.equal(end.east, 2)
      assert.equal(await p.evaluate(() => window.lab.journey.data.eastern.length), 0, 'overflight earned footprints')
    }
    const warm = records.filter((r) => r.seconds >= 120)
    if (!high) assert(warm.every((r) => r.grass > 0), 'low route never culls all grass')
    for (const key of ['tiles', 'grass', 'children', 'textures', 'geometries', 'programs']) {
      const numbers = warm.map((r) => r[key])
      const range = Math.max(...numbers) - Math.min(...numbers)
      console.log(key, Math.min(...numbers), Math.max(...numbers))
      assert(range <= (key === 'geometries' ? 55 : key === 'children' ? 6 : 3), key)
    }
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
