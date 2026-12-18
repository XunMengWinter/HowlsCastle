import assert from 'node:assert/strict'
import { Walker } from '../src/walk.ts'
import { Journey } from '../src/journey.ts'
import { room, flyingRadius } from '../src/collision.ts'
import { ground } from '../src/math.ts'
import {
  distance,
  sites,
  siteIds,
  regionIds,
  grid,
  rows,
  oldGrid,
  north,
  shore,
  clearance,
  tile,
  inside,
} from '../src/world.ts'
import { stations } from '../src/snow/terrain.ts'
import { pastureRoute } from '../src/pasture/directions.ts'
import {
  gateRoad,
  strand,
  eastRoads,
  capeRoad,
  wayBack,
  books,
  placeIds,
  places,
  red,
  lightHouse,
  houses,
  teaHouse,
  oldCherry,
  fleet,
} from '../src/east/trails.ts'
import { bridgeY, creek, coastX } from '../src/east/terrain.ts'

let raw = null,
  writes = 0
const store = () => ({
  getItem: () => raw,
  setItem: (_, s) => {
    raw = s
    writes++
  },
})
const original = new Journey(store)
assert.equal(grid, 184)
assert.equal(rows, 184)
assert.equal(oldGrid, 96)
assert(!inside({ x: 645, z: 0 }) && inside({ x: 644, z: 264 }))
assert(Math.abs(ground(red.x, red.z) - bridgeY(red.x)) < 1e-8)
assert(creek(red.x, red.z) < 0 && shore(red.x, red.z) > clearance)
assert(room(red) && !room(red, flyingRadius))
for (const id of placeIds) {
  const p = places[id]
  assert(inside(p) && room(p) && shore(p.x, p.z) >= clearance)
  if (p !== red) assert(room(p, flyingRadius), id)
}
for (const path of eastRoads)
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i]
    for (let j = 0; j <= 120; j++) {
      const x = a.x + ((b.x - a.x) * j) / 120,
        z = a.z + ((b.z - a.z) * j) / 120
      assert(room({ x, z }) && shore(x, z) >= clearance, JSON.stringify({ x, z }))
    }
  }
for (const ship of fleet) assert(shore(ship.x, ship.z) < 0 && !room(ship))
assert(!room(teaHouse) && !room(oldCherry) && !room(lightHouse) && houses.every((p) => !room(p)))
console.log('Six eastern stops, road clearance, piers, boat masts, roofs, trees and lighthouse verified')

// A V2.2 chart already has northern rows but only 96 columns. New columns
// must not inherit the left edge of the next row.
const oldFog = Array.from({ length: oldGrid * rows }, (_, i) => +(i % 17 === 0 || i === oldGrid * rows - 1))
const old = {
  world: 'four-regions-2',
  version: 3,
  seed: 789,
  visited: regionIds,
  opened: regionIds,
  found: siteIds,
  cards: regionIds,
  completed: true,
  north: true,
  snow: ['lodge', 'tarn', 'summit'],
  pasture: ['flock', 'crest'],
  fog: oldFog,
  safe: { x: 28, z: -401, heading: 1.65 },
  target: { x: 193, z: 8 },
}
const before = (raw = JSON.stringify(old))
const migrated = new Journey(store)
assert(!migrated.damaged && !writes && before === raw)
assert(migrated.start() && !migrated.adjusted)
const data = migrated.data
assert.equal(data.world, 'four-regions-3')
for (const key of [
  'safe',
  'target',
  'snow',
  'north',
  'pasture',
  'visited',
  'opened',
  'found',
  'cards',
  'completed',
])
  assert.deepEqual(data[key], old[key])
assert.deepEqual(data.eastern, [])
assert.deepEqual(data.trips, [])
for (let z = 0; z < rows; z++)
  for (let x = 0; x < grid; x++) {
    const cell = tile({ x: -90 + 4 * x, z: north + 2 + 4 * z })
    assert.equal(data.fog[cell.z * grid + cell.x], x < oldGrid ? old.fog[z * oldGrid + x] : 0)
  }
for (const broken of [
  { eastern: ['bad'] },
  { eastern: ['port', 'port'] },
  { trips: ['coast', 'coast'] },
  { world: 'unknown' },
  { fog: oldFog },
]) {
  const saved = (raw = JSON.stringify({ ...data, ...broken }))
  const invalid = new Journey(store)
  assert(invalid.damaged && !invalid.start() && raw === saved)
}
for (const p of [teaHouse, oldCherry, { x: 270, z: -62 }, lightHouse, { x: 580, z: 103 }]) {
  raw = JSON.stringify({ ...data, safe: { ...p, heading: 0.5 } })
  const load = new Journey(store)
  assert(
    load.start() &&
      load.adjusted &&
      room(load.data.safe) &&
      shore(load.data.safe.x, load.data.safe.z) >= clearance,
  )
  assert.deepEqual(load.data.target, old.target)
}
console.log('V2.2 coordinates, every fog cell, old achievements, corrupt saves and safe relocations passed')

for (const fps of [15, 30, 60, 120]) {
  const actor = new Walker(),
    j = new Journey(store),
    letters = []
  const dt = 1 / fps
  const step = (turn = 0) => {
    actor.step(dt, turn, true, () => {})
    j.update(actor, dt)
    if (j.newLetter) {
      letters.push(j.newLetter)
      j.newLetter = undefined
    }
    if (actor.flight.stage === 'ground') {
      assert(room(actor.position))
      assert(shore(actor.position.x, actor.position.z) >= clearance)
    }
  }
  const wait = (t) => {
    for (let i = 0; i < Math.round(t * fps); i++) step()
  }
  function go(pt) {
    let elapsed = 0
    while (distance(actor.position, pt) > 1.35) {
      const a = Math.atan2(actor.position.z - pt.z, pt.x - actor.position.x) - actor.heading
      const u = Math.atan2(Math.sin(a), Math.cos(a))
      actor.throttle = Math.abs(u) < 0.44 ? Math.min(1, distance(actor.position, pt) / 2.69) : 0
      step(Math.max(-1, Math.min(1, u * 2.55)))
      assert(++elapsed < 100 * fps, JSON.stringify({ pt, p: actor.position }))
    }
    actor.throttle = 0
    wait(0.8)
  }
  j.start(true)
  actor.reset(gateRoad[0].x, gateRoad[0].z, 0, false, true)
  j.mark(places.tunnel)
  for (const pt of gateRoad) {
    go(pt)
    if (pt === red) assert(!actor.toggleFlight() && actor.flight.stage === 'ground')
  }
  assert.deepEqual(j.data.eastern, books.blossom.stops)
  assert.equal(j.data.target, null)
  j.mark(places.piazza)
  for (const pt of strand.slice(1)) {
    go(pt)
    if (!pt.name) continue
    assert(actor.toggleFlight(), actor.warning)
    wait(6)
    assert.equal(actor.flight.stage, 'fly')
    assert(actor.toggleFlight(), actor.warning)
    wait(9)
    assert.equal(actor.flight.stage, 'ground')
  }
  assert.deepEqual(letters, ['blossom', 'coast'])
  assert.deepEqual(j.data.eastern, placeIds)
  assert(!j.data.completed && !j.data.found.length && !j.data.cards.length && !j.data.opened.length)
  assert(j.flash(actor) && !j.flash(actor))
  wait(6.2)
  assert(j.signal === 0 && j.canSignal(actor))
  j.save()
  const again = new Journey(store)
  assert(again.start() && !again.adjusted && distance(again.data.safe, places.beacon) < 2)
  assert.deepEqual(again.data.eastern, placeIds)
  assert(!again.newLetter)
  j.mark(wayBack)
  go(strand[10])
  for (const pt of capeRoad.slice(1)) go(pt)
  assert.equal(j.data.target, null)
  for (const pt of [...capeRoad].reverse()) go(pt)
  for (const pt of [...strand].slice(0, 10).reverse()) go(pt)
  for (const pt of [...gateRoad].reverse()) go(pt)
  assert.deepEqual(letters, ['blossom', 'coast'])
  j.start(true)
  actor.reset(places.port.x, places.port.z, 0, false, true)
  Object.assign(actor.flight, { stage: 'fly', height: 15, spread: 1 })
  wait(2)
  assert(!j.data.eastern.length && !j.canSignal(actor))
  assert(actor.toggleFlight())
  wait(9)
  assert.deepEqual(j.data.eastern, ['port'])
  for (const p of [{ x: 268, z: -143 }, { x: coastX(0) + 14, z: 0 }, red, teaHouse, lightHouse]) {
    actor.reset(p.x, p.z, 0, false, true)
    Object.assign(actor.flight, { stage: 'fly', height: 42, spread: 1 })
    assert(!actor.toggleFlight() && actor.flight.stage === 'fly')
  }
  actor.reset(places.port.x, places.port.z, 0, true, true)
  wait(23)
  assert(shore(actor.position.x, actor.position.z) >= clearance)
  console.log('Valley, coast and return, letters, signals, air discovery and refusal at', fps, 'FPS')
}

for (const start of [{ x: 0, z: 0 }, sites.bridge, stations.summit, places.ancient, places.beacon]) {
  const actor = new Walker(),
    j = new Journey(store)
  j.start(true)
  actor.reset(start.x, start.z, 0, false, true)
  const home = start === places.beacon
  j.mark(home ? wayBack : places.piazza)
  let ticks = 0
  while (j.data.target && ticks++ < 8500) {
    const [pt] = pastureRoute(actor.position, j.data.target)
    const a = Math.atan2(actor.position.z - pt.z, pt.x - actor.position.x) - actor.heading
    const u = Math.atan2(Math.sin(a), Math.cos(a))
    actor.throttle = Math.abs(u) < 0.43 ? Math.min(1, distance(actor.position, pt) / 2.67) : 0
    actor.step(1 / 15, Math.max(-1, Math.min(1, u * 2.6)), true, () => {})
    j.update(actor, 1 / 15)
  }
  assert(!j.data.target && distance(actor.position, home ? wayBack : places.beacon) < 16)
  if (!home) assert(books.coast.stops.every((id) => j.data.eastern.includes(id)))
}
console.log('Turn-by-turn route guidance from the start, stone bridge, snow, valley and coast passed')
