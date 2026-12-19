import assert from 'node:assert/strict'
import { CloudJourney, freshClouds, havens, paths, visible, validClouds, ids } from '../src/clouds/routes.ts'
import { Walker } from '../src/walk.ts'
import { Journey } from '../src/journey.ts'
import { ground } from '../src/math.ts'
import { distance } from '../src/world.ts'
import { landingRadius } from '../src/skyfolk/islet.ts'

let raw = null
const read = () =>
  new Journey(() => ({
    getItem: () => raw,
    setItem: (_, v) => {
      raw = v
    },
  }))
const old = read().data
delete old.clouds
raw = JSON.stringify(old)
assert.deepEqual(read().data.clouds, freshClouds())
const full = {
  passed: { wind: 0, ice: 2, flame: 3, stars: 2 },
  landed: [...ids],
  sails: true,
  petals: 7,
  lights: 3,
  crowned: true,
}
for (const changes of [
  { lights: 4 },
  { crowned: true },
  { landed: ['ice'] },
  { landed: ['wind', 'wind'] },
  { petals: -1 },
  { passed: full.passed },
]) {
  const clouds = { ...freshClouds(), ...changes }
  assert(!validClouds(clouds))
  raw = JSON.stringify({ ...old, clouds })
  const j = read(),
    before = raw
  assert(j.damaged && !j.start())
  assert.equal(raw, before)
}
for (const bad of [
  { ...havens.ice, island: 'wind' },
  { ...havens.stars, island: 'stars' },
  { x: 0, z: 0, island: 'unknown' },
]) {
  raw = JSON.stringify({ ...old, safe: { ...bad, heading: 0 } })
  assert(read().damaged)
}
for (const fps of [15, 30, 60, 120]) {
  const dt = 1 / fps
  for (const id of ids) {
    const h = havens[id]
    const w = new Walker()
    w.reset(h.x, h.z + 86, Math.PI / 2, false, true)
    w.clouds = full
    Object.assign(w.flight, { stage: 'fly', height: 10, spread: 1 })
    w.position.y += 10
    w.throttle = 1
    const tick = () => w.step(dt, 0, true, () => {})
    for (let n = 0; n < fps * 30 && w.position.z - h.z > 10; n++) {
      tick()
      if (distance(w.position, h) < 45) assert(w.position.y >= h.y + 3.9, id + ' shelf clearance')
    }
    w.throttle = 0
    for (let n = 0; n < fps * 2; n++) tick()
    assert(distance(w.position, h) < 4, id + ' arrival')
    const y = w.position.y
    assert(w.toggleFlight())
    assert.equal(w.platform, id)
    assert(Math.abs(w.flight.height + w.terrain(h.x, h.z) - y) < 1e-6)
    for (let n = 0; n < fps * 14; n++) tick()
    assert.equal(w.flight.stage, 'ground')
    assert.equal(w.position.y, h.y)
    assert(w.feet.every((f) => f.position.y === h.y))
    raw = null
    const j = read()
    j.start()
    j.data.clouds = full
    j.update(w, dt)
    j.save()
    const loaded = read()
    assert(loaded.start() && !loaded.adjusted)
    assert.equal(loaded.data.safe.island, id)
    assert.deepEqual(loaded.data.sky.met, {})
    w.throttle = 1
    for (let n = 0; n < fps * 12; n++) tick()
    assert(distance(w.position, h) <= landingRadius)
    w.throttle = -1
    for (let n = 0; n < fps * 5; n++) tick()
    w.throttle = 0
    for (let n = 0; n < fps; n++) tick()
    assert(w.toggleFlight())
    for (let n = 0; n < fps * 8; n++) tick()
    assert.equal(w.flight.stage, 'fly')
    assert(!w.platform && !w.onIsland && w.terrain === ground)
    assert(w.position.y > h.y + 4 && w.flight.height <= 64)
  }
  console.log('Four island approaches, landing, foot heights, safe restore, perimeter and departure at', fps, 'FPS')
}

const w = new Walker(),
  c = freshClouds(),
  q = new CloudJourney()
function visit(id) {
  const h = havens[id]
  w.reset(h.x, h.z, 0, false, true, () => h.y)
  w.clouds = c
  w.platform = id
  w.onIsland = true
  q.step(w, c, 1, 0.01, null)
}
function cross(id, n, hour, height) {
  const mark = paths[id][n]
  w.reset(mark.x, mark.z, 0, false, true)
  Object.assign(w.flight, { stage: 'fly', height })
  q.step(w, c, hour, 0.01, mark)
}
cross('stars', 0, 3, 64)
assert(!c.passed.stars)
visit('wind')
assert(!q.activate(w, c, 1))
w.heading = Math.PI / 2
q.activate(w, c, 1)
assert(c.sails)
cross('ice', 1, 1, 35)
cross('ice', 0, 1, 20)
assert.equal(c.passed.ice, 0)
cross('ice', 0, 1, 24)
cross('ice', 1, 1, 24)
assert(visible(c, 'ice'))
visit('ice')
for (const offset of [9, 0, 0, -9]) {
  w.position.z = havens.ice.z + offset
  q.step(w, c, 1, 0.01, null)
}
assert.equal(c.petals, 7)
cross('flame', 0, 1, 64)
assert.equal(c.passed.flame, 0)
for (let n = 0; n < 3; n++) cross('flame', n, 2, 12)
visit('flame')
q.clock = 3
q.activate(w, c, 2)
assert(!c.lights)
for (let n = 0; n < 3; n++) {
  for (let k = 0; k < 500; k++) {
    q.step(w, c, 2, 0.02, null)
    if (q.action === '放飞母灯') break
  }
  q.activate(w, c, 2)
  q.activate(w, c, 2)
  assert.equal(c.lights, n + 1)
}
cross('stars', 0, 2, 64)
assert(!c.passed.stars)
cross('stars', 0, 3, 36)
cross('stars', 1, 3, 36)
visit('stars')
q.activate(w, c, 3)
q.insert('flame', c)
q.insert('ice', c)
assert.equal(q.inlaid, 0)
for (const key of q.pattern) q.insert(key, c)
assert.deepEqual(c, full)
assert(validClouds(c))
console.log('Old and invalid saves, height, time, sequence, three puzzles and final armillary passed')
