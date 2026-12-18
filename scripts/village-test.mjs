import assert from 'node:assert/strict'
import { Walker } from '../src/walk.ts'
import { Journey } from '../src/journey.ts'
import { ground } from '../src/math.ts'
import { boxes, distance, sites, shore } from '../src/world.ts'
import { village, villageSolids, farmAt } from '../src/village.ts'
import { flyingRadius, room } from '../src/collision.ts'

const north = Math.PI / 2
const house = village.houses[1]
const roof = villageSolids.find((s) => s.kind === 'wall' && s.x === house.x)
const sails = villageSolids.find((s) => s.kind === 'sails')
assert(!room(sails) && !room(village.tower))
assert(room(boxes.prairie, flyingRadius))
assert(room(sites.bridge) && !room(sites.bridge, flyingRadius))
// East grid cell 3 is now at sea. Off-map farms on dry land still block passage.
assert(!room(farmAt(-3, 0).tower))
const offshore = farmAt(3, 0).tower
assert(shore(offshore.x, offshore.z) < 0 && room(offshore))
for (const fps of [15, 30, 60, 120]) {
  const w = new Walker()
  let impacts = 0, messages = 0
  function run(seconds, turn = 0) {
    for (let i = 0; i < Math.round(seconds * fps); i++) {
      w.step(1 / fps, turn, true, () => impacts++)
      if (w.exploring && w.flight.stage === 'ground') assert(room(w.position))
      if (w.warning.startsWith('前方')) messages++
      w.warning = ''
    }
  }
  w.reset(84, 6, north, true, true)
  run(9)
  assert(!w.moving && w.position.z > -7.76 && w.position.z < -7.3)
  const parked = impacts
  w.moving = true
  run(4)
  assert(!w.moving && messages === 1)
  w.throttle = 1
  run(6)
  assert(Math.abs(w.speed) < 0.001 && impacts === parked)
  assert(!w.toggleFlight() && w.warning === '请到开阔处起飞')
  assert.equal(w.flight.stage, 'ground')
  w.throttle = -1
  run(3)
  assert(w.position.z > -1)
  w.throttle = 0
  run(2, 1)
  assert(w.heading > north + 0.5 && w.toggleFlight())
  run(6)
  assert.equal(w.flight.stage, 'fly')

  w.reset(74, 1, 0.78, false, true)
  w.throttle = 1
  run(6)
  const slide = w.position.clone()
  run(2)
  assert(w.position.x - slide.x > 3.7 && Math.abs(w.position.z - slide.z) < 0.12)
  assert(w.speed > 0.62 && w.speed < 0.8)

  for (const direction of [1, -1]) {
    w.reset(128 - direction * 23, 0, direction === 1 ? 0 : Math.PI, true, true)
    run(18)
    assert((w.position.x - 128) * direction > 23 && w.moving)
  }
  w.reset(128, 0, 0, false, true)
  run(9, 1)
  assert(w.heading > 3 && !w.toggleFlight())

  w.reset(84, 9, north, false, true)
  Object.assign(w.flight, { stage: 'fly', height: 4, spread: 1 })
  w.throttle = 1
  run(8)
  assert(w.position.z > -3.56 && w.position.z < -3.5 && Math.abs(w.flight.velocity) < 0.001)
  w.throttle = 0
  run(2, 1)
  assert(room(w.position, flyingRadius))
  w.heading = north
  w.turn = 0
  w.vertical = 1
  run(3)
  w.vertical = 0
  w.throttle = 1
  run(1)
  w.throttle = 0
  run(4)
  assert(distance(w.position, house) < 5)
  w.vertical = -1
  run(7)
  assert(w.position.y > roof.top && w.position.y < roof.top + 2)
  assert(!w.toggleFlight() && w.warning === '这里太窄，请移到空地')
  assert.equal(w.flight.stage, 'fly')
  w.vertical = 0
  w.throttle = -1
  run(5)
  w.throttle = 0
  run(3)
  assert(w.toggleFlight())
  run(8)
  assert.equal(w.flight.stage, 'ground')
  assert(w.toggleFlight())

  w.reset(30, sails.z, 0, true, true)
  Object.assign(w.flight, { stage: 'fly', height: 38, spread: 1 })
  run(5)
  assert(w.position.x > 96)
  w.reset(84, 0, north, false, true)
  Object.assign(w.flight, { stage: 'fly', height: 25, spread: 1, velocity: 17 })
  assert(room(w.position, flyingRadius) && !w.toggleFlight(), 'reserve full braking path')

  w.reset(0, 0, 0, true)
  run(90)
  assert(w.position.x > 240 && w.moving)
  const farm = farmAt(-3, 0)
  w.reset(farm.tower.x - 48, farm.tower.z, 0, true, true)
  run(22)
  assert(w.position.x < farm.tower.x && room(w.position))

  console.log('Village contact, sliding, bridge, flight and cruise passed at', fps, 'FPS')
}

let raw = null
const storage = () => ({ getItem: () => raw, setItem: (_, value) => { raw = value } })
const j = new Journey(storage)
j.start()
j.data.opened.push('prairie')
j.data.safe = { x: house.x, z: house.z, heading: 1 }
j.mark(sites.bridge)
const old = raw
const restored = new Journey(storage)
assert.equal(raw, old)
assert(restored.start() && restored.adjusted)
assert(room(restored.data.safe) && distance(restored.data.safe, house) < 18)
assert.equal(restored.data.safe.heading, 1)
assert.deepEqual(restored.data.opened, ['prairie'])
assert.equal(restored.data.target.x, sites.bridge.x)
assert.equal(ground(sites.bridge.x, 0), ground(sites.bridge.x - 10, 7))
for (let i = 0; i < 2; i++) {
  const resumed = new Journey(storage)
  assert(resumed.start() && !resumed.adjusted)
  assert.deepEqual(resumed.data, restored.data)
}
console.log('Occupied village save relocated once, progress and target preserved.')
