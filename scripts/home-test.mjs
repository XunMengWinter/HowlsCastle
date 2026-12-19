import assert from 'node:assert/strict'
import { Journey, slot } from '../src/journey.ts'
import {
  grow,
  emptyHome,
  starter,
  invite,
  plant,
  water,
  press,
  present,
  canPlant,
  validHome,
  guestIds,
} from '../src/home/state.ts'

let raw
const read = () =>
  new Journey(() => ({
    getItem: (key) => (assert.equal(key, slot), raw ?? null),
    setItem: (key, value) => {
      assert.equal(key, slot)
      raw = value
    },
  }))
const legacy = read().data
delete legacy.home
legacy.sky.bonded = [...guestIds]
legacy.sky.route = 3
legacy.sky.flying = [...guestIds]
for (const id of guestIds) legacy.sky.met[id] = { x: 0, z: 0 }
raw = JSON.stringify(legacy)
const j = read()
assert(j.start())
assert.deepEqual(j.data.home, emptyHome())
const h = emptyHome()
starter(h)
assert(!canPlant(h, 'moon'))
assert(!press(h, 99))
for (let i = 0; i < 3; i++) {
  assert(press(h, i))
  assert(!press(h, i))
}
assert(canPlant(h, 'moon'))
plant(h, 1, 'moon')
assert(water(h.beds[1]))
assert(!water(h.beds[1]))
assert(!press(h, 1))
assert(!present(h, 0, 1))
for (const fps of [15, 30, 60, 120]) {
  for (const [weather, speed, seconds] of [
    [0, 0, 45],
    [1, 0, 22.5],
    [0, 3, 30],
    [1, 3, 15],
  ]) {
    const home = structuredClone(h)
    plant(home, 0, 'sun')
    home.built = false
    grow(home, 3, weather, speed)
    assert.equal(home.beds[0].growth, 0)
    home.built = true
    const n = Math.ceil(fps * seconds)
    for (let i = 1; i < n; i++) grow(home, 1 / fps, weather, speed)
    assert(home.beds[0].growth < 1)
    assert(grow(home, 1 / fps, weather, speed))
    assert(!grow(home, 1 / fps, weather, speed))
    assert.equal(home.beds[0].growth, 1)
  }
}
invite(h, 0, 'whale', j.data.sky)
assert.equal(h.guests[0], null)
invite(h, 0, 'wool', j.data.sky)
invite(h, 1, 'pip', j.data.sky)
invite(h, 1, 'wool', j.data.sky)
assert.deepEqual(h.guests, ['pip', 'wool'])
assert(present(h, 0, 2))
assert(!present(h, 0, 2))
assert.equal(h.garlands.pip, 'bell')
assert.equal(h.beds[2].growth, 0.25)
assert(j.arrange(h))
for (const id of h.guests) assert(!j.data.sky.flying.includes(id))
assert.deepEqual(read().data.home, h)
j.recall('wool')
assert.equal(j.data.home.guests[1], null)
assert(j.data.sky.flying.includes('wool'))
const original = JSON.parse(raw)
for (const change of [
  { guests: ['pip', 'pip'] },
  { guests: ['whale', null] },
  { guests: ['wool', null] },
  { token: 'wind' },
  { pressed: ['moon'] },
  { trim: 'abc' },
  { tree: 'invalid' },
  { garlands: { none: 'poppy' } },
  { beds: [null, null] },
  { beds: [{ growth: 1.1, watered: true, seed: 'daisy' }, null, null] },
]) {
  const home = { ...original.home, ...change }
  assert(!validHome(home, original.sky, original.clouds))
  raw = JSON.stringify({ ...original, home })
  const prev = raw,
    trip = read()
  assert(trip.damaged && !trip.start())
  assert.equal(raw, prev)
}
assert(j.start(true))
assert.deepEqual(read().data.home, emptyHome())
console.log(
  'Home legacy saves, 4 rates × 4 growth conditions, flowers, guests, gifts, recall, invalid saves and reset passed',
)
