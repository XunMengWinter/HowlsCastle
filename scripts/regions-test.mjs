import { landings } from './routes.mjs'
import assert from 'node:assert/strict'
import { Walker } from '../src/walk.ts'
import { Journey } from '../src/journey.ts'
import { sites, boxes, siteIds, regionIds, distance, grid, tile, shore, clearance, loop, paths, roadDistance } from '../src/world.ts'

const empty = () => new Journey(() => { throw Error('no storage') })
function travel(flying, fps) {
  const w = new Walker(), j = empty()
  j.start()
  w.reset(0, 0, 0, false, true)
  let count = 0, time = 0, strokes = 0
  const dt = 1 / fps
  function tick(turn = 0) {
    w.step(dt, turn, true, () => strokes++)
    j.update(w, dt)
    if (w.flight.stage === 'ground') {
      assert(shore(w.position.x, w.position.z) >= clearance)
      for (const { position: p } of w.feet) assert(shore(p.x, p.z) > 0)
    } else assert(!j.open(w))
    if (j.celebration) {
      count++
      j.celebration = false
    }
    time += dt
  }
  function until(done, limit) {
    const start = time
    while (!done()) {
      assert(time - start < limit)
      tick()
    }
  }
  function go(target) {
    const start = time
    while (distance(w.position, target) > (flying ? 1.6 : 2)) {
      const a = Math.atan2(w.position.z - target.z, target.x - w.position.x) - w.heading
      const error = Math.atan2(Math.sin(a), Math.cos(a))
      w.throttle = Math.abs(error) > 0.43 ? 0 : Math.min(1, distance(w.position, target) / (flying ? 16 : 3))
      tick(Math.min(1, Math.max(-1, error * 2.5)))
      assert(time - start < 100, JSON.stringify({ target, position: w.position, time }))
    }
    w.throttle = 0
  }
  const airRoute = [sites.scarecrow, sites.barn, landings.wheat, sites.gate, sites.oak, landings.forest,
    sites.cape, landings.lake, { x: 184, z: 63 }, sites.dock, sites.bridge, landings.prairie]
  const route = flying ? airRoute : loop.flatMap((p) => p.x === 16 && p.z === 183 ? [p, boxes.wheat] : [p])
  for (const target of route) {
    if (flying && w.flight.stage === 'ground') {
      assert(w.toggleFlight())
      until(() => w.flight.stage === 'fly', 7)
      w.vertical = 1
      until(() => w.flight.height >= 41, 5)
      w.vertical = 0
    }
    go(target)
    if (flying && target.x === 184) {
      assert(!w.toggleFlight())
      assert.equal(w.flight.stage, 'fly')
    }
    if (j.nearby(w, 12)) {
      if (flying) {
        assert(w.toggleFlight())
        until(() => w.flight.stage === 'ground', 12)
      }
      assert(j.open(w))
      assert(!j.open(w))
    }
  }
  for (let i = 0; i < fps * 2; i++) tick()
  assert.equal(count, 1)
  assert(j.data.completed)
  assert.deepEqual(j.data.visited.sort(), [...regionIds].sort())
  assert.deepEqual(j.data.found.sort(), [...siteIds].sort())
  assert.deepEqual(j.data.opened.sort(), [...regionIds].sort())
  assert(strokes > 0)
  console.log(flying ? 'Fly + land' : 'Walk', { fps, seconds: Math.round(time), strokes, count })
  return j.data.opened
}
for (const fps of [15, 30, 60, 120]) {
  assert.deepEqual(travel(false, fps), travel(true, fps))
}

for (const fps of [15, 30, 60, 120]) {
  const w = new Walker()
  w.reset(171, 0, -Math.PI / 2, true, true)
  const step = (turn = 0) => w.step(1 / fps, turn, true, () => {})
  for (let i = 0; i < 12 * fps; i++) step()
  assert(w.position.z > 10 && w.position.z < 12)
  assert(w.speed < 0.01)
  const stopped = w.position.clone()
  w.throttle = -1
  for (let i = 0; i < 2 * fps; i++) step()
  assert(w.position.z < stopped.z - 3)
  w.moving = false
  w.throttle = 0
  for (let i = 0; i < 2 * fps; i++) step(1)
  assert(w.heading > -1.1)
  assert(w.toggleFlight())
  for (let i = 0; i < 6 * fps; i++) step()
  assert.equal(w.flight.stage, 'fly')
  w.position.set(171, 12, 17)
  assert(!w.toggleFlight(), 'dry center but toes over water')
  assert.equal(w.warning, '请到岸边降落')
  w.position.set(169, 12, 8)
  w.flight.velocity = 17
  assert(!w.toggleFlight(), 'insufficient braking room')
  assert.equal(w.warning, '请到岸边降落')
  w.flight.velocity = 0
  w.heading = -Math.PI / 2
  w.throttle = -1
  for (let i = 0; i < 2 * fps; i++) step()
  w.throttle = 0
  for (let i = 0; i < 3 * fps; i++) step()
  assert(w.toggleFlight())
  for (let i = 0; i < 8 * fps; i++) step()
  assert(w.flight.stage === 'ground' && w.toggleFlight())
}
const old = {
  version: 1, seed: 789, world: 'windmill-1', windChime: true, village: true, prairie: true,
  safe: { x: 128, z: -33, heading: 0 }, target: { x: 78, z: 10 }, fog: Array(56 * 56).fill(0),
}
old.fog[28 * 56 + 20] = 1
let record = JSON.stringify(old)
const storage = () => ({ getItem: () => record, setItem: (_, v) => { record = v } })
const migrated = new Journey(storage)
assert.equal(record, JSON.stringify(old))
assert(migrated.start())
const origin = tile({ x: 0, z: 0 })
assert(migrated.data.fog[origin.z * grid + origin.x])
assert.deepEqual(migrated.data.target, old.target)
assert(migrated.adjusted && distance(migrated.data.safe, old.safe) < 30)
assert(shore(migrated.data.safe.x, migrated.data.safe.z) >= clearance)
assert.deepEqual(migrated.data.opened, ['prairie'])
assert.deepEqual(migrated.data.visited, ['prairie'])
assert.deepEqual(migrated.data.found, ['village'])
for (let i = 0; i < 2; i++) {
  const resumed = new Journey(storage)
  assert(resumed.start() && !resumed.adjusted)
  assert.deepEqual(resumed.data, migrated.data)
}
console.log('Shore, braking and migration passed.')

// Boundary crossings shorter than a second cannot accumulate a visit.
const boundary = empty(), traveler = new Walker()
boundary.start()
for (const x of [145, 147, 145, 147]) {
  traveler.reset(x, 0, 0, false, true)
  boundary.update(traveler, 0.55)
}
assert.deepEqual(boundary.data.visited, [])
assert(boundary.update(traveler, 0.5).includes('lake'))
traveler.reset(143, 0, 0, false, true)
boundary.update(traveler, 1.1)
traveler.reset(147, 0, 0, false, true)
assert(!boundary.update(traveler, 1.1).includes('lake'))
assert.deepEqual(boundary.data.visited, ['lake', 'prairie'])

// The eighth landmark can also be the last action. Neither full fog coverage
// nor four recorded visits are required to earn the commemorative page.
const last = new Journey(storage)
last.start(true)
last.data.opened = [...regionIds]
last.data.found = siteIds.filter((id) => id !== 'gate')
traveler.reset(sites.gate.x, sites.gate.z, 0, false, true)
last.update(traveler, 0.01)
assert(last.celebration && last.data.completed)
assert.equal(last.data.visited.length, 0)
const after = new Journey(storage)
after.start()
after.update(traveler, 1.1)
assert(after.data.completed && !after.celebration)
assert.equal(after.data.found.length, 8)
console.log('Dwell, final landmark and one-time celebration passed.')

// Compare indexed road queries with an independent full polyline scan.
for (let x = -104; x <= 287; x += 2.25) {
  for (let z = -135; z <= 237; z += 2.5) {
    let best = 30
    for (const path of paths) for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i]
      const dx = b.x - a.x, dz = b.z - a.z
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)))
      best = Math.min(best, Math.hypot(x - a.x - t * dx, z - a.z - t * dz))
    }
    assert(Math.abs(roadDistance(x, z) - best) < 1e-6, 'Road mismatch at ' + [x, z])
  }
}
console.log('Road index matches the reference path.')

// Small islands show above the water, but cannot safely support four feet.
// The berths and approach to the hidden lake chest must stay open.
for (const [x,z] of [[177,88],[164,67],[201,96]]) {
  const visitor = new Walker()
  visitor.reset(x,z,0,false,true)
  Object.assign(visitor.flight, {stage: 'fly', spread: 1, height: 15})
  assert(shore(x,z) > 0 && shore(x,z) < clearance)
  assert(!visitor.toggleFlight())
  assert.equal(visitor.flight.stage,'fly')
}
for (const x of [188,198]) {
  for (let z = 29; z <= 35; z++) assert(shore(x,z) < -1.2)
}
assert(shore(184,63) < 0)
assert(shore(boxes.lake.x,boxes.lake.z) > clearance)
console.log('Flower islands, open water, boat moorings and lake chest passed.')
