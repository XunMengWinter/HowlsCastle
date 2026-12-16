import assert from 'node:assert/strict'
import { cards, vicinity } from '../src/revisit.ts'
import { boxes, regionIds, siteIds, sites, distance, regionAt, safeGround, shore } from '../src/world.ts'
import { boathouse, headland, barn, oak, silo, gatePosts } from '../src/landmarks.ts'
import { Journey } from '../src/journey.ts'
import { Walker } from '../src/walk.ts'
import { room, flyingRadius } from '../src/collision.ts'
import { landings } from './routes.mjs'

let raw = null, writes = 0
const load = () => new Journey(() => ({
  getItem: () => raw,
  setItem(_, text) { raw = text; writes++ },
}))
const w = new Walker()
function arrive(id) {
  const { x, z } = cards[id]
  w.reset(x, z, 0, false, true)
  if (id === 'lake') Object.assign(w.flight, { stage: 'fly', height: 12, spread: 1 })
}
assert(distance(cards.forest, boxes.forest) > 24)
assert(distance(vicinity('forest'), cards.forest) > 12)
assert(shore(cards.lake.x, cards.lake.z) < 0)
for (const id of regionIds) {
  const p = landings[id]
  assert(room(p, flyingRadius) && safeGround(p) && distance(p, boxes[id]) < 12)
  if (id !== 'lake') assert(room(cards[id]) && safeGround(cards[id]))
}
assert(room(landings.night, flyingRadius) && distance(landings.night, cards.forest) <= 12)

for (const fps of [15, 30, 60, 120]) {
  const j = load()
  const tick = (frames = 1) => {
    for (let i = 0; i < frames; i++) j.update(w, 1 / fps)
  }
  for (const order of [['lake', 'forest', 'wheat', 'prairie'], ['prairie', 'wheat', 'lake', 'forest']]) {
    j.start(true)
    arrive('lake')
    tick(3 * fps)
    assert.deepEqual(j.data.cards, [], 'no stamp')
    j.data.found = [...siteIds]
    j.data.opened = [...regionIds]
    j.data.completed = true
    for (const id of order) {
      arrive(id)
      const hour = cards[id].hour
      j.setTime((hour + 1) % 4, w)
      tick(3 * fps)
      assert(!j.data.cards.includes(id))
      assert(!j.open(w))
      j.setTime(hour, w)
      if (id === 'forest') {
        tick(4 * fps)
        assert(!j.data.cards.includes(id))
        w.flight.stage = 'settle'
        assert(!j.open(w))
        w.flight.stage = 'ground'
        j.setTime(0, w, true)
        assert(j.canOpen(w))
        tick(5 * fps)
        assert(!j.canOpen(w))
        j.setTime(hour, w)
        j.setTime(0, w, true)
        w.position.x += 12.01
        tick()
        w.position.x -= 12.01
        assert(!j.canOpen(w))
        j.setTime(hour, w)
        j.setTime(0, w)
        assert(!j.canOpen(w), 'no grace on manual change')
        j.setTime(hour, w)
        w.position.x += 12
        j.setTime(0, w, true)
        tick(5 * fps - 1)
        assert(j.open(w) && !j.open(w))
        assert(j.nightBox)
        tick(2)
        assert(!j.nightBox)
        j.setTime(hour, w)
        assert(j.nightBox && !j.open(w))
      } else {
        if (id === 'lake') {
          for (const height of [11.999, 30.001]) {
            w.flight.height = height
            tick(3 * fps)
          }
          w.flight.height = 30
          for (const stage of ['takeoff', 'brake', 'descend', 'ground']) {
            w.flight.stage = stage
            tick(3 * fps)
          }
          w.flight.stage = 'fly'
          w.flight.velocity = -.5
          tick(3 * fps)
          w.flight.velocity = 0
        } else {
          w.flight.stage = 'fly'
          tick(3 * fps)
          w.flight.stage = 'ground'
          w.speed = .3
          tick(3 * fps)
          w.speed = 0
        }
        assert(!j.data.cards.includes(id))
        w.position.x += 15
        tick(2 * fps - 1)
        w.position.x += .01
        tick()
        assert.equal(j.revisit.elapsed, 0)
        w.position.x -= 15.01
        tick(fps)
        j.setTime((hour + 1) % 4, w)
        tick(2 * fps)
        assert(!j.data.cards.includes(id))
        j.setTime(hour, w)
        tick(fps)
        j.setTime((hour + 1) % 4, w, true)
        tick(fps - 1)
        assert(!j.data.cards.includes(id))
        tick()
        assert(j.data.cards.includes(id))
      }
      assert.equal(j.newCard, id)
      assert(load().data.cards.includes(id), 'saved before presentation')
      j.newCard = undefined
      tick(4 * fps)
      assert(!j.newCard && !j.celebration)
    }
    assert.deepEqual(j.data.cards, order)
    for (let i = 0; i < 2; i++) {
      const resumed = load()
      assert(resumed.start() && !resumed.celebration)
      assert.deepEqual(resumed.data.cards, order)
    }
  }
  console.log('Revisits, watch thresholds, natural transitions, grace, one-time receipts', fps, 'FPS')
}

// Preserve the old achievement, fog and one destination across two reloads.
// No write is allowed during passive viewing, including during validation.
const complete = JSON.parse(raw)
const { cards: _, ...v2 } = { ...complete, version: 2, target: { x: 67, z: -14 } }
for (const location of [boathouse, headland, barn, silo, oak, ...gatePosts, { x: 175, z: 30 }, { x: 0, z: 0 }]) {
  const occupied = location.x !== 0
  raw = JSON.stringify({ ...v2, safe: { x: location.x, z: location.z, heading: -1.2 } })
  const old = raw, count = writes
  const j = load()
  j.save()
  assert.equal(writes, count)
  assert.equal(raw, old)
  assert(j.start() && j.adjusted === occupied)
  assert(safeGround(j.data.safe) && room(j.data.safe))
  assert.equal(j.data.safe.heading, -1.2)
  assert.equal(regionAt(j.data.safe), regionAt(location))
  assert.equal(j.data.version, 3)
  assert.deepEqual(j.data.cards, [])
  assert(j.data.completed && !j.celebration)
  for (const key of ['visited', 'found', 'opened', 'fog', 'target']) assert.deepEqual(j.data[key], v2[key])
  for (let i = 0; i < 2; i++) {
    const fresh = load()
    assert(fresh.start() && !fresh.adjusted && !fresh.celebration)
    assert.deepEqual(fresh.data, j.data)
  }
}
raw = JSON.stringify({ ...v2, found: ['bridge'], opened: ['lake'], completed: false })
const partial = load()
assert(partial.start() && !partial.data.completed)
arrive('lake')
partial.update(w, 2.1)
for (let i = 0; i < 2; i++) {
  const restored = load()
  assert(restored.start())
  assert.deepEqual(restored.data.cards, ['lake'])
}
const valid = JSON.parse(raw)
for (const data of [
  { ...valid, version: 4 }, { ...valid, cards: ['forest'] }, { ...valid, cards: ['lake', 'lake'] },
  { ...valid, cards: null }, { ...valid, cards: ['future'] }, { ...valid, world: 'future' },
]) {
  const old = raw = JSON.stringify(data)
  const damaged = load()
  assert(damaged.damaged && !damaged.start())
  damaged.save()
  assert.equal(raw, old)
}

let fail = false
const temp = new Journey(() => ({
  getItem: () => JSON.stringify({ ...valid, cards: [] }),
  setItem() { if (fail) throw new Error('full') },
}))
temp.start()
fail = true
temp.update(w, 2)
assert(temp.temporary)
assert.deepEqual(temp.data.cards, ['lake'])
temp.leave()
assert(temp.start() && temp.data.cards.length === 1 && !temp.newCard)
arrive('prairie')
temp.leave()
temp.update(w, 3)
assert.deepEqual(temp.data.cards, ['lake'])
assert.equal(vicinity('forest'), sites.oak)
console.log('V2 to V3, water and structure relocation, invalid saves and memory fallback passed.')
