import { havens } from '../src/clouds/routes.ts'
import { island, deck, towerGap } from '../src/skyfolk/islet.ts'
import { CruiseShow } from '../src/cruise/show.ts'
import { emptyHome } from '../src/home/state.ts'
import assert from 'node:assert/strict'
import { CruiseBookmark, cruiseSlot } from '../src/cruise/bookmark.ts'
import { Pilot } from '../src/cruise/pilot.ts'
import { CruiseCamera } from '../src/cruise/camera.ts'
import { chapters, course, total, destinations, classicIndices } from '../src/cruise/route.ts'
import { room, flyingRadius } from '../src/collision.ts'
import { ground, random } from '../src/math.ts'
import { inside, safeGround, distance } from '../src/world.ts'
import { places } from '../src/east/trails.ts'
import { stations } from '../src/snow/terrain.ts'

const platforms = [...Object.values(havens), { ...island, y: deck, name: '回音屿', dx: -26, dz: -3 }]
const jobs = [
  ...[15, 24, 30, 60, 120].map((hz) => [hz + ' FPS', () => 1 / hz]),
  ['variable', () => 0.004 + 0.063 * rand()],
]
const rand = random(211)
assert.equal(chapters.length, 16)
assert(total > 4000 && total < 4120)
for (const [label, tick] of jobs) {
  const patrol = new Pilot(),
    w = patrol.actor
  const lens = new CruiseCamera(),
    eye = lens.cam
  let prior = w.flight.stage
  const events = [],
    visited = new Set(),
    times = new Set(),
    snow = new Set()
  let nearest = Infinity,
    last = 0,
    metres = 0,
    response = 0,
    largeTurn = 0
  const record = () => {}
  const pose = eye.quaternion.clone()
  const before = w.position.clone()
  lens.update(patrol, 16 / 9, 0)
  pose.copy(eye.quaternion)
  let index = -1
  const stops = []
  while (patrol.laps < 2 && patrol.elapsed < 2100) {
    const dt = tick()
    before.copy(w.position)
    if (patrol.index !== index) {
      index = patrol.index
      stops.push(index)
      visited.add(patrol.name)
    }
    const signal = patrol.signal
    patrol.step(dt, record)
    const stage = w.flight.stage
    lens.update(patrol, 16 / 9, dt)
    const pos = w.position
    const speed = distance(before, pos) / dt
    for (const h of platforms) {
      if (h.name === '回音屿' && patrol.name !== '回音屿') continue
      if (distance(pos, h) < 44) {
        assert(pos.y >= h.y + 4, h.name + ' deck')
        assert(distance(pos, { x: h.x + h.dx, z: h.z + h.dz }) >= towerGap, h.name + ' tower')
      }
    }
    assert(inside(pos) && speed < 14, 'discontinuous movement or outside chart')
    assert(!w.warning && !patrol.stalled, w.warning || patrol.name)
    assert(Math.abs(pos.y - (ground(pos.x, pos.z) + w.flight.height)) < 1e-5)
    assert(eye.position.y >= ground(eye.position.x, eye.position.z) + 1.38)
    largeTurn = Math.max(largeTurn, pose.angleTo(eye.quaternion) / dt)
    pose.copy(eye.quaternion)
    if (stage === 'ground') assert(room(pos) && safeGround(pos))
    times.add(patrol.hour)
    snow.add(patrol.weather)
    if (!signal && patrol.signal > 0) {
      assert(stage === 'ground' && distance(pos, places.beacon) < 1.3 && patrol.hour === 3)
      response++
    }
    if (stage !== prior) {
      if (stage === 'prepare' || stage === 'brake') {
        assert(room(pos, flyingRadius) && safeGround(pos))
        events.push(stage)
      }
      prior = stage
    }
    nearest = Math.min(nearest, distance(pos, stations.summit))
    metres += distance(before, pos)
    if (patrol.laps !== last) {
      assert(distance(pos, { x: 0, z: 0 }) < 1.4)
      assert.equal(patrol.progress, 0)
      assert.equal(patrol.hour, 0)
      last = patrol.laps
    }
  }
  assert.equal(patrol.laps, 2)
  assert.deepEqual(
    stops,
    Array.from({ length: course.length * 2 }, (_, i) => i % course.length),
  )
  assert.deepEqual(
    [...visited],
    chapters.map((c) => c.name),
  )
  assert.deepEqual([...times], [0, 1, 2, 3])
  assert.deepEqual([...snow], [0, 3])
  assert.deepEqual(events, Array.from({ length: 6 }, () => ['prepare', 'brake']).flat())
  assert.equal(response, 2)
  assert(nearest < 6)
  assert(largeTurn < 0.42, 'unexpected camera cut')
  console.log(
    'Cruise',
    label,
    'two full loops, mean',
    Math.round(patrol.elapsed / 2),
    's',
    Math.round(metres / 2),
    'm, peak camera turn',
    +((largeTurn * 180) / Math.PI).toFixed(1),
    'deg/s',
  )
}

const controls = destinations.flatMap((row) => row.list)
assert.equal(controls.length, 28)
let raw = null
const memory = new CruiseBookmark(() => ({
  getItem(key) {
    assert.equal(key, cruiseSlot)
    return raw
  },
  setItem(key, value) {
    assert.equal(key, cruiseSlot)
    raw = value
  },
}))
const deny = new CruiseBookmark(() => {
  throw Error('not available')
})
assert(deny.temporary)
let tmp
const ignore = () => {}
for (const { index, point, name } of controls) {
  const p = Pilot.at(index, 2)
  assert.equal(p.point.stop, name)
  assert.equal(p.laps, 2)
  assert.equal(distance(p.actor.position, point), 0)
  assert.equal(p.actor.flight.height, point.altitude)
  if (point.altitude === 0) assert(safeGround(point) && room(point))
  memory.save(p, true)
  const { pilot: copy, follow } = memory.load()
  assert(follow)
  assert.equal(copy.index, index)
  assert.deepEqual(JSON.stringify(copy.snapshot), JSON.stringify(p.snapshot))
  deny.save(p, false)
  assert.equal(deny.load().pilot.index, index)
  const end = p.laps + 1
  while (copy.laps !== end && copy.elapsed < 1050) {
    copy.step(1 / 15, ignore)
    assert(!copy.stalled && !copy.actor.warning, name)
  }
  assert.equal(copy.laps, end, name)
  tmp = raw
}
for (const invalid of [
  '{bad',
  null,
  JSON.stringify({ version: 1, pose: {} }),
  JSON.stringify({ version: 5, pose: JSON.parse(tmp).pose, follow: true }),
]) {
  raw = invalid
  assert.equal(memory.load().pilot.elapsed, 0)
  assert.equal(memory.load().pilot.index, 0)
  assert.equal(raw, invalid)
}
const seed = JSON.parse(tmp)
for (const fail of [
  { index: 999 },
  { elapsed: -3 },
  { x: 615, z: 195 },
  { heading: 'oops' },
  { flight: { ...seed.pose.flight, height: 200 } },
  { flight: { ...seed.pose.flight, stage: 'floating' } },
]) {
  raw = JSON.stringify({ ...seed, pose: { ...seed.pose, ...fail } })
  assert.equal(memory.load().pilot.index, 0)
}
const saved = new Pilot(),
  phases = new Set()
for (let i = 0; i < 15700; i++) {
  saved.step(1 / 15, ignore)
  if (i % 7 === 0 || !phases.has(saved.actor.flight.stage)) {
    memory.save(saved, false)
    const { pilot: copy } = memory.load()
    assert.equal(JSON.stringify(copy.snapshot), JSON.stringify(saved.snapshot))
    phases.add(copy.actor.flight.stage)
    copy.step(0.067, ignore)
    assert(!copy.actor.warning && distance(copy.actor.position, saved.actor.position) < 1.4)
  }
}
assert.equal(phases.size, 7)
console.log(
  'All 28 starts on course, safe onward passage, all seven motion stages, bookmarks and storage fallback passed.',
)

// A version-one bookmark uses the original index space. Exercise every
// original segment, including the three legs whose origin has changed.
assert.equal(classicIndices.length, 82)
for (const [old, index] of classicIndices.entries()) {
  const to = course[index].to
  const from = course[classicIndices[old - 1]]?.to ?? { x: 0, z: 0, altitude: 0 }
  const pose = new Pilot().snapshot
  delete pose.classic
  pose.index = old
  pose.elapsed = 180
  const bothAir = from.altitude && to.altitude
  if (bothAir) {
    pose.x = (from.x + to.x) / 2
    pose.z = (from.z + to.z) / 2
    Object.assign(pose.flight, { stage: 'fly', height: (from.altitude + to.altitude) / 2, spread: 1 })
  } else {
    pose.x = to.x
    pose.z = to.z
    if (to.altitude) Object.assign(pose.flight, { stage: 'fly', height: to.altitude, spread: 1 })
  }
  raw = JSON.stringify({ version: 1, pose, follow: true })
  const { pilot, follow } = memory.load()
  assert.equal(pilot.elapsed, 180, 'V1 waypoint ' + old)
  assert.equal(pilot.index, index)
  assert.equal(pilot.actor.position.x, pose.x)
  assert(follow)
  memory.save(pilot, follow, 'autumn')
  assert.deepEqual(memory.load().pilot.snapshot, pilot.snapshot)
  assert.equal(memory.load().outfit, 'autumn')
}
const show = new CruiseShow(),
  home = emptyHome()
for (const { index, point } of controls.filter((p) => p.point.highlight)) {
  const pilot = Pilot.at(index)
  const id = point.highlight
  const n = id === 'whale' ? 12 : 6
  for (let k = 0; k < 30 * n; k++) pilot.step(1 / 30, ignore)
  show.update(pilot, home, 1 / 30)
  assert.equal(pilot.highlight, id)
  const resumed = Pilot.resume(pilot.snapshot)
  const replay = new CruiseShow()
  replay.update(resumed, home, 0)
  assert.deepEqual(replay.data, show.data)
  assert.equal(replay.clouds.burst, show.clouds.burst)
  assert.deepEqual(replay.sky.passage, show.sky.passage)
  if (id === 'echo') assert(show.sky.bell > 0 && show.sky.rainbow)
  if (id === 'whale') assert(show.sky.passage.age > 11.9)
  if (id === 'stars') assert(show.data.clouds.crowned)
  if (id === 'flame') assert.equal(show.data.clouds.lights, 3)
}
console.log('V1 migration at all 82 original waypoints and six show bookmarks passed')
