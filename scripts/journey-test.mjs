import assert from 'node:assert/strict'
import { Journey, slot } from '../src/journey.ts'
import { boxes, grid, tile, sites } from '../src/world.ts'
const chest = boxes.prairie, mill = { x: sites.village.x, z: sites.village.z }
import { Walker } from '../src/walk.ts'
import { ground } from '../src/math.ts'

let raw = null
const store = {
  getItem: () => raw,
  setItem(key, value) {
    assert.equal(key, slot)
    raw = value
  },
}
const load = () => new Journey(() => store)
const j = load(), w = new Walker()
w.reset(0, 0, 0, false)
j.update(w, 10)
assert.equal(raw, null)
assert(j.start())
assert.deepEqual(j.update(w, 0.95), [])
assert.equal(j.data.visited.includes('prairie'), false)
assert.equal(j.update(w, 0.1).length, 1)
assert.equal(j.data.visited.includes('prairie'), true)
const seen = (p) => {
  const { x, z } = tile(p)
  return j.data.fog[z * grid + x]
}
assert(seen({ x: 30, z: 0 }))
assert(!seen({ x: 42, z: 0 }))
j.mark({ x: 25, z: 0 })
j.mark(mill)
assert.deepEqual(load().data.target, mill)
j.mark(null)
assert.equal(load().data.target, null)
j.mark(mill)
w.reset(2, 3, 0.38, false)
j.update(w, 5)
const safe = load().data.safe
assert.deepEqual(safe, { x: 2, z: 3, heading: 0.38 })
w.flight.stage = 'fly'
w.flight.height = 52
w.position.set(130, 52, -23)
assert.equal(j.update(w, 0.067).length, 3)
assert(load().data.found.includes('village'))
assert.equal(load().data.target, null)
for (let x = 5; x < 131; x++) assert(seen({ x, z: 0 }))
assert(seen({ x: 53, z: 48 }))
assert.deepEqual(load().data.safe, safe)
w.position.set(chest.x, 0, chest.z)
for (const stage of ['fly', 'prepare', 'takeoff', 'brake', 'descend', 'settle']) {
  w.flight.stage = stage
  assert.equal(j.open(w), false)
}
w.reset(chest.x + 12.01, chest.z, 1.2, false)
assert.equal(j.canOpen(w), false)
w.reset(chest.x + 12, chest.z, 1.2, false)
assert.deepEqual(j.update(w, 0.1), [])
assert(j.open(w))
assert.equal(j.open(w), false)
const saved = load()
assert(saved.start())
assert(saved.data.opened.includes('prairie'))
assert(!saved.open(w))
w.reset(230, 300, 0, false)
saved.update(w, 1)
const fog = [...saved.data.fog]
w.reset(400, 400, 0, false)
saved.update(w, 1)
assert.deepEqual(saved.data.fog, fog)
saved.leave()
const previous = raw
saved.update(w, 10)
saved.save()
assert.equal(raw, previous)
w.reset(safe.x, safe.z, safe.heading, false)
assert.equal(w.flight.stage, 'ground')
assert(!w.moving)
for (const foot of w.feet) {
  assert.equal(foot.yaw, safe.heading)
  assert.equal(foot.position.y, ground(foot.position.x, foot.position.z))
}

for (const broken of ['{', '{}', JSON.stringify({ ...j.data, version: 99 }),
  JSON.stringify({ ...j.data, fog: [] }), JSON.stringify({ ...j.data, safe: { x: 'nan' } })]) {
  raw = broken
  const damaged = load()
  assert(damaged.damaged)
  assert(!damaged.start())
  damaged.save()
  assert.equal(raw, broken)
  assert(damaged.start(true))
  assert(!load().data.opened.includes('prairie'))
}
for (const storage of [() => { throw Error() }, () => ({ getItem: () => null, setItem() { throw Error() } })]) {
  const temp = new Journey(storage)
  assert(temp.start())
  assert(temp.temporary)
  w.reset(chest.x, chest.z, 0, false)
  assert(temp.open(w))
  temp.leave()
  temp.start()
  assert(temp.data.opened.includes('prairie'))
}
console.log('Journey discovery, fog, flight, chest and save recovery passed.')
