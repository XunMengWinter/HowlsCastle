import assert from 'node:assert/strict'
import { Walker } from '../src/walk.ts'
import { Journey } from '../src/journey.ts'
import { ground } from '../src/math.ts'
import { room, walkingRadius, flyingRadius } from '../src/collision.ts'
import { distance, clearance, shore, sites, siteIds, regionIds } from '../src/world.ts'
import { pastureRoute } from '../src/pasture/directions.ts'
import { brookTrail, crest, crestTrail, croftPad, waterMeadow, westTrail, yard, overFlock, keeper } from '../src/pasture/range.ts'

for (const point of [waterMeadow, crest]) {
  assert(room(point, flyingRadius))
  assert(!overFlock(point))
}
assert(!room(yard) && !room(keeper))
assert.equal(ground(yard.x, yard.z), croftPad)

for (const fps of [15,30,60,120]) {
  const w = new Walker(), dt = 1 / fps
  let last = null, landings = 0
  const store = () => ({ getItem: () => last, setItem: (_, s) => { last = s } })
  const j = new Journey(store)
  const tick = (turn = 0) => {
    w.step(dt, turn, true, () => landings++)
    j.update(w, dt)
    if (w.flight.stage === 'ground') {
      assert(room(w.position, walkingRadius))
      assert(shore(w.position.x, w.position.z) >= clearance)
      for (const foot of w.feet) {
        if (!foot.swing) assert(Math.abs(foot.position.y - ground(foot.position.x,foot.position.z)) < 1e-6)
      }
    }
  }
  const wait = seconds => { for (let i = 0; i < Math.round(seconds * fps); i++) tick() }
  const follow = route => {
    let steps = 0
    for (const target of route) {
      let timeout = 90 * fps
      while (distance(w.position, target) > 1.4) {
        const a = Math.atan2(w.position.z-target.z,target.x-w.position.x) - w.heading
        const delta = Math.atan2(Math.sin(a),Math.cos(a))
        w.throttle = Math.abs(delta) < .49 ? Math.min(1, distance(w.position,target)/2.7) : 0
        tick(Math.max(-1, Math.min(1, delta*2.5)))
        assert(timeout-- > 0, JSON.stringify({ fps, target, pos: w.position }))
        steps++
      }
    }
    w.throttle = 0
    wait(2)
    return Math.round(steps / fps)
  }
  j.start(true)
  w.reset(0, 0, 0, false, true)
  j.mark(waterMeadow)
  const up = follow(crestTrail)
  assert.deepEqual(j.data.pasture, ['flock', 'crest'])
  assert.equal(j.data.target, null)
  assert.equal(j.data.found.length, 0)
  j.save()
  const resumed = new Journey(store)
  assert(resumed.start() && !resumed.adjusted)
  assert.deepEqual(resumed.data.pasture, j.data.pasture)
  assert(distance(resumed.data.safe,crest) <= 2)
  assert(w.toggleFlight())
  wait(5)
  assert(w.flight.stage === 'fly' && w.toggleFlight())
  wait(8)
  assert.equal(w.flight.stage, 'ground')
  const west = follow(westTrail)
  assert(distance(w.position,{x:0,z:0}) < 2)
  assert(landings > 100)

  j.start(true)
  w.reset(0,0,0,false,true)
  j.mark(sites.bridge)
  follow([...westTrail].reverse())
  assert.deepEqual(j.data.pasture,['crest'])
  follow([...crestTrail].reverse())
  assert.deepEqual(j.data.pasture,['crest','flock'])
  assert.deepEqual(j.data.target, { x: sites.bridge.x, z: sites.bridge.z })
  const bridge = follow([...crestTrail.slice(0,6), ...brookTrail, sites.bridge])
  assert(j.data.found.includes('bridge'))
  follow([{ x: 164, z: 0 }, ...[...brookTrail].reverse(), ...crestTrail.slice(6)])
  assert(distance(w.position, crest) < 2)
  j.start(true)
  w.reset(-16,-47,0,false,true)
  Object.assign(w.flight,{ stage:'fly', height:18, spread:1 })
  wait(2)
  assert(!w.toggleFlight() && w.warning.includes('羊群'))
  assert.deepEqual(j.data.pasture,[])
  w.throttle = 1
  wait(1.43)
  w.throttle = 0
  wait(4)
  assert(w.toggleFlight(), JSON.stringify(w.position))
  wait(9)
  assert.equal(w.flight.stage,'ground')
  assert.deepEqual(j.data.pasture,['flock'])
  w.reset(-26,-30,Math.PI/2,true,true)
  wait(12)
  assert(!w.moving && w.position.z > -51, 'stone fence')
  console.log('Active pasture', { fps, up, west, bridge, landings })
}

// Follow only the next instruction on the HUD, including after it changes
// from the meadow to the ridge. This also catches disconnected junctions.
for (const origin of [{ x: 0, z: 0 }, sites.bridge, sites.dock, sites.cape, sites.gate, sites.scarecrow]) {
  const w = new Walker()
  const j = new Journey(() => ({ getItem: () => null, setItem() {} }))
  w.reset(origin.x, origin.z, 0, false, true)
  j.start()
  j.mark(waterMeadow)
  for (let i = 0; j.data.target && i < 7000; i++) {
    const [point] = pastureRoute(w.position, j.data.target)
    const a = Math.atan2(w.position.z - point.z, point.x - w.position.x) - w.heading
    const error = Math.atan2(Math.sin(a), Math.cos(a))
    w.throttle = Math.abs(error) < .49 ? Math.min(1, distance(w.position, point) / 2.7) : 0
    w.step(1/15, Math.max(-1, Math.min(1, error * 2.5)), true, () => {})
    j.update(w, 1/15)
  }
  assert.equal(j.data.target, null, JSON.stringify(origin))
  assert.deepEqual(j.data.pasture, ['flock', 'crest'])
}
console.log('Turn instructions from the start, bridge and four regional approaches passed')

// Migrate the optional stops independently of the eight required sites.
let raw = null
const store = () => ({ getItem: () => raw, setItem: (_, v) => { raw = v } })
const old = new Journey(store)
old.start()
const data = { ...old.data, completed: true, opened: regionIds, found: siteIds,
  safe: { x: yard.x, z: yard.z, heading: .42 }, target: waterMeadow }
delete data.pasture
const prior = raw = JSON.stringify(data)
const current = new Journey(store)
assert.equal(raw, prior)
assert(current.start() && current.adjusted)
assert.deepEqual(current.data.pasture, [])
assert(current.data.completed && room(current.data.safe))
assert.deepEqual(current.data.target,waterMeadow)
for (const pasture of [['flock','flock'],['bogus'],true]) {
  const value = raw = JSON.stringify({ ...data, pasture })
  const bad = new Journey(store)
  assert(bad.damaged && !bad.start() && value === raw)
}
console.log('Optional pasture progress, original achievement and safe relocation passed')
