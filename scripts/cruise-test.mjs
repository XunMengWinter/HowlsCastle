import assert from 'node:assert/strict'
import { CruiseBookmark, cruiseSlot } from '../src/cruise/bookmark.ts'
import { Pilot } from '../src/cruise/pilot.ts'
import { CruiseCamera } from '../src/cruise/camera.ts'
import { chapters, course, total, destinations } from '../src/cruise/route.ts'
import { room, flyingRadius } from '../src/collision.ts'
import { ground, random } from '../src/math.ts'
import { inside, safeGround, distance } from '../src/world.ts'
import { places } from '../src/east/trails.ts'
import { stations } from '../src/snow/terrain.ts'

const jobs = [
  ...[15, 24, 30, 60, 120].map((hz) => [hz + ' FPS', () => 1 / hz]),
  ['variable', () => 0.004 + 0.063 * rand()],
]
const rand = random(211)
assert.equal(chapters.length, 10)
assert(total > 2500 && total < 2850)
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
  while (patrol.laps < 2 && patrol.elapsed < 1660) {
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
assert.equal(controls.length, 21)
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
  while (copy.laps !== end && copy.elapsed < 850) {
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
for (let i = 0; i < 12400; i++) {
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
  'All 21 starts on course, safe onward passage, all seven motion stages, bookmarks and storage fallback passed.',
)
