import assert from 'node:assert/strict'
import { room, flyingRadius, walkingRadius } from '../src/collision.ts'
import { Walker } from '../src/walk.ts'
import { Journey } from '../src/journey.ts'
import { ground } from '../src/math.ts'
import {
  cell,
  grid,
  oldGrid,
  rows,
  inside,
  north,
  regionIds,
  siteIds,
  tile,
  distance,
  regionAt,
  sites,
} from '../src/world.ts'
import {
  ascent,
  descent,
  descentEnd,
  chalet,
  bellTower,
  crags,
  stations,
  stationIds,
} from '../src/snow/terrain.ts'
import { brookTrail, crest, waterMeadow } from '../src/pasture/range.ts'
import { pastureRoute } from '../src/pasture/directions.ts'
const dt15 = 1 / 15,
  nop = () => {}
let raw = null
const store = () => ({
  getItem: () => raw,
  setItem: (_, next) => {
    raw = next
  },
})
const sample = new Journey(store)
assert.equal(north, -472)
assert.equal(sample.data.fog.length, grid * rows)
const oldFog = Array.from({ length: oldGrid * oldGrid }, (_, i) => +(i % 21 === 0 || i === oldGrid * oldGrid - 1))
for (const version of [2, 3]) {
  const data = {
    world: 'four-regions-1',
    version,
    seed: 789,
    visited: regionIds,
    found: siteIds,
    completed: true,
    opened: regionIds,
    fog: oldFog,
    target: waterMeadow,
    safe: { ...crest, heading: 1.38 },
  }
  if (version === 3) Object.assign(data, { cards: regionIds, pasture: ['flock', 'crest'] })
  const prior = (raw = JSON.stringify(data))
  const j = new Journey(store)
  assert.equal(raw, prior)
  assert(j.start() && !j.adjusted)
  assert.deepEqual(j.data.target, data.target)
  assert.deepEqual(j.data.visited, data.visited)
  assert(j.data.completed && !j.celebration)
  assert.deepEqual(j.data.pasture, data.pasture ?? [])
  assert.deepEqual(j.data.cards, data.cards ?? [])
  assert(!j.data.north && !j.data.snow.length)
  assert.equal(
    j.data.fog.slice(0, (rows - oldGrid) * grid).reduce((sum, x) => sum + x),
    0,
  )
  for (let z = 0; z < oldGrid; z++)
    for (let x = 0; x < oldGrid; x++) {
      const p = tile({ x: -92 + (x + 0.5) * cell, z: -120 + (z + 0.5) * cell })
      assert.equal(j.data.fog[p.z * grid + p.x], oldFog[z * oldGrid + x])
    }
  const again = new Journey(store)
  assert(again.start())
  assert.deepEqual(j.data, again.data)
}
for (const broken of [
  { fog: oldFog },
  { snow: ['bogus'] },
  { north: 7 },
  { snow: ['tarn', 'tarn'] },
  { world: 'unknown-future-map' },
]) {
  const prior = (raw = JSON.stringify({ ...sample.data, ...broken }))
  const j = new Journey(store)
  assert(j.damaged && !j.start() && prior === raw)
}
console.log('V2/V3 fog and achievements preserved at original coordinates, invalid records protected')
for (const p of [bellTower, chalet, ...crags.map(([x, z]) => ({ x, z }))]) {
  assert(!room(p))
  raw = JSON.stringify({ ...sample.data, safe: { ...p, heading: 1 }, target: stations.tarn })
  const j = new Journey(store)
  assert(j.start() && j.adjusted && room(j.data.safe) && regionAt(j.data.safe) === regionAt(p), JSON.stringify(p))
  assert.deepEqual(j.data.target, stations.tarn)
}
for (const [x, z, r, h] of crags) {
  for (let i = 0; i < 72; i++) {
    const d = r + flyingRadius,
      a = (Math.PI * i) / 36
    const free = ground(x + Math.cos(a) * d, z + Math.sin(a) * d) + 64 - (ground(x, z) + h + 2.6)
    assert(free > 0, JSON.stringify({ x, z, free }))
  }
}
assert(inside({ x: -92, z: north }) && inside({ x: 292, z: 264 }) && !inside({ x: 0, z: north - 1 }))
assert.deepEqual(tile({ x: 644, z: 264 }), { x: grid - 1, z: rows - 1 })
console.log('Relocation clear of chalet, bell tower and all rock faces. 64 m high passes clear the perimeter')
for (const fps of [15, 30, 60, 120]) {
  const w = new Walker(),
    dt = 1 / fps
  const j = new Journey(store)
  function step(turn = 0) {
    w.step(dt, turn, true, nop)
    j.update(w, dt)
    if (w.flight.stage === 'ground') assert(room(w.position, walkingRadius))
  }
  const wait = (s) => {
    for (let i = 0; i < s * fps; i++) step()
  }
  function to(target) {
    w.throttle = 0
    for (let i = 0; i < 90 * fps; i++) {
      const d = distance(w.position, target)
      if (d < 1.5) return
      const a = Math.atan2(w.position.z - target.z, target.x - w.position.x) - w.heading
      const turn = Math.atan2(Math.sin(a), Math.cos(a))
      w.throttle = Math.abs(turn) < 0.49 ? Math.min(1, d / 2.7) : 0
      step(Math.max(-1, Math.min(1, turn * 2.5)))
    }
    assert.fail(JSON.stringify({ fps, target, p: w.position }))
  }
  j.start(true)
  w.reset(crest.x, crest.z, 1.42, false, true)
  j.mark(stations.lodge)
  for (const target of ascent) {
    to(target)
    if (target.name) {
      w.throttle = 0
      wait(1.5)
      assert.equal(j.data.snow.length, stationIds.indexOf(j.data.snow.at(-1)) + 1)
      assert(w.toggleFlight(), w.warning)
      wait(5)
      assert.equal(w.flight.stage, 'fly')
      assert(w.toggleFlight(), w.warning)
      wait(9)
      assert.equal(w.flight.stage, 'ground')
    }
  }
  assert.deepEqual(j.data.snow, stationIds)
  assert(j.data.north && !j.data.target && !j.data.found.length && !j.data.completed)
  j.save()
  const resumed = new Journey(store)
  assert(resumed.start() && !resumed.adjusted && distance(resumed.data.safe, stations.summit) < 2)
  assert.deepEqual(resumed.data.snow, stationIds)
  j.mark(descentEnd)
  for (const target of descent) to(target)
  assert(!j.data.target && regionAt(w.position) === 'prairie')
  for (const target of brookTrail.slice(3)) to(target)
  to(sites.bridge)
  assert(j.data.found.includes('bridge'))
  j.start(true)
  w.reset(-20, -307, 0, false, true)
  Object.assign(w.flight, { stage: 'fly', height: 12, spread: 1 })
  assert(!w.toggleFlight() && w.warning.includes('陡'), 'steep slope should reject a descent')
  w.reset(30, -402, 0, false, true)
  Object.assign(w.flight, { stage: 'fly', height: 12, spread: 1 })
  wait(2)
  assert(!j.data.snow.length && w.toggleFlight())
  wait(9)
  assert.deepEqual(j.data.snow, ['summit'])
  w.reset(chalet.x + 32, chalet.z, Math.PI, true, true)
  wait(12)
  assert(!w.moving && w.warning.includes('雪山') && room(w.position))
  w.reset(chalet.x, chalet.z, 0, false, true)
  Object.assign(w.flight, { stage: 'fly', height: 26, spread: 1 })
  w.vertical = -1
  wait(5)
  assert(w.flight.height >= 14.5 && !w.toggleFlight())
  console.log('Road, summit reload, return, rejected slope, air discovery and roof at', fps, 'FPS')
}
// Follow only the HUD bearings. A testing pilot steers and throttles the real
// castle, with no snapping to junctions as the closest road segment changes.
for (const start of [{ x: 0, z: 0 }, sites.bridge, stations.summit, stations.tarn]) {
  const w = new Walker(),
    j = new Journey(store)
  j.start(true)
  w.reset(start.x, start.z, 0, false, true)
  const back = start === stations.summit
  j.mark(back ? descentEnd : stations.lodge)
  let ticks = 0
  while (j.data.target && ticks++ < 8000) {
    const [goal] = pastureRoute(w.position, j.data.target)
    const a = Math.atan2(w.position.z - goal.z, goal.x - w.position.x) - w.heading
    const u = Math.atan2(Math.sin(a), Math.cos(a))
    w.throttle = Math.abs(u) < 0.54 ? Math.min(1, distance(w.position, goal) / 2.5) : 0
    w.step(dt15, Math.max(-1, Math.min(1, u * 2.8)), true, nop)
    j.update(w, dt15)
  }
  assert(!j.data.target, JSON.stringify({ start, end: w.position, goal: j.data.target }))
  if (!back) assert.equal(j.data.snow.length, 3)
  else assert(distance(w.position, descentEnd) < 16)
  console.log('Bearing route from', start.name ?? 'origin', Math.round(ticks * dt15), 'seconds')
}
