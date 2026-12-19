import assert from 'node:assert/strict'
import { Encounters, crossing, kinds, skyRecord, species, validSky } from '../src/skyfolk/encounters.ts'
import { Journey } from '../src/journey.ts'
import { Walker } from '../src/walk.ts'
import { room, flyingRadius } from '../src/collision.ts'
import { safeGround } from '../src/world.ts'

for (const id of ['wool', 'luna']) {
  assert(safeGround(species[id]) && room(species[id], flyingRadius), id + ' needs a clear landing')
}
for (const fps of [15, 30, 60, 120]) {
  const sky = new Encounters(),
    s = skyRecord(),
    w = new Walker()
  const place = (id, h = 0) => {
    const { x, z } = species[id]
    w.reset(x, z, 0, false, true)
    if (h) Object.assign(w.flight, { stage: 'fly', height: h })
  }
  const advance = (seconds, hour = 1) => {
    for (let i = 0; i < seconds * fps; i++) sky.step(w, hour, 1 / fps, s)
  }
  place('wool')
  advance(1)
  w.speed = 1
  advance(1)
  w.speed = 0
  advance(1)
  assert.deepEqual(s.bonded, [])
  advance(1)
  assert.deepEqual(s.bonded, ['wool'])
  place('fin', 17)
  w.flight.velocity = 9
  advance(3)
  w.flight.height = 12
  w.flight.velocity = -3
  advance(3)
  assert.equal(s.bonded.length, 1)
  w.flight.velocity = 9
  advance(2)
  assert.equal(s.bonded.length, 2)
  place('luna')
  advance(4)
  assert(!sky.call(w, 1))
  advance(1, 3)
  assert.equal(sky.call(w, 3), 'luna')
  advance(1, 3)
  advance(1, 0)
  assert(!sky.light)
  advance(3, 3)
  assert.equal(s.bonded.length, 2)
  sky.call(w, 3)
  advance(3, 3)
  assert.deepEqual(s.flying, kinds.slice(0, 3))
  place('whale', 9)
  advance(1, 0)
  assert(!sky.call(w, 0))
  w.flight.height = 12
  advance(1, 1)
  assert(!sky.call(w, 1))
  for (let cycle = 0; cycle < 2; cycle++) {
    advance(1, 0)
    assert.equal(sky.call(w, 0), 'whale')
    assert(!sky.call(w, 0))
    advance(crossing + 1, 0)
    assert(!sky.passage)
    assert.deepEqual(s.bonded, kinds.slice(0, 4))
    assert.deepEqual(s.flying, kinds.slice(0, 3))
  }
  assert(validSky(s))
  console.log('Sky encounters, interruptions and repeat whale at', fps, 'FPS')
}
let raw
const load = () =>
  new Journey(() => ({
    getItem: () => raw ?? null,
    setItem: (_, value) => {
      raw = value
    },
  }))
const j = load()
const legacy = { ...j.data, sky: undefined, opened: ['prairie'] }
raw = JSON.stringify(legacy)
const trip = load()
assert(trip.start())
assert.deepEqual(trip.data.sky, skyRecord())
assert.deepEqual(trip.data.opened, ['prairie'])
trip.data.sky.met.wool = { x: 0, z: 0 }
trip.data.sky.bonded.push('wool')
trip.save()
const saved = load()
assert.deepEqual(saved.data.sky, trip.data.sky)
assert(saved.start(true))
assert.deepEqual(load().data.sky, skyRecord())
for (const invalid of [
  { flying: ['whale'] },
  { bonded: ['fin'] },
  { photos: { wool: 'bad' } },
  { flying: ['wool', 'wool'] },
]) {
  raw = JSON.stringify({ ...legacy, sky: { ...skyRecord(), ...invalid } })
  const before = raw,
    invalidTrip = load()
  assert(invalidTrip.damaged && !invalidTrip.start())
  assert.equal(raw, before)
}
console.log('Legacy save, storage round trip, reset and corrupt saves passed')

import { songs, singers } from '../src/skyfolk/songs.ts'
import { gate, island, deck, landingRadius, tower, towerGap } from '../src/skyfolk/islet.ts'
import { distance } from '../src/world.ts'
for (const fps of [15, 30, 60, 120]) {
  const sky = new Encounters(),
    profile = skyRecord(),
    w = new Walker()
  const dt = 1 / fps
  const wait = (sec, hour = 1, weather = 0) => {
    for (let frame = 0; frame < Math.ceil(sec * fps); frame++) sky.step(w, hour, dt, profile, weather)
  }
  const play = (id) => {
    const notes = songs[id].tune
    assert.equal(sky.call(w, Math.max(0, songs[id].hour)), id)
    assert.equal(sky.echo(notes[0] === '低' ? '高' : '低'), 'retry')
    assert.equal(sky.reply, '')
    for (const n of notes) sky.echo(n)
    assert(sky.answered)
  }
  const fly = (sec) => {
    for (let frame = 0; frame < Math.ceil(sec * fps); frame++) {
      w.step(dt, 0, false, () => {})
      sky.step(w, 1, dt, profile)
    }
  }
  w.reset(56, 56, Math.PI, false, true)
  wait(0.2)
  play('pip')
  wait(2)
  assert.equal(profile.route, 1)
  assert(w.toggleFlight())
  fly(6)
  w.throttle = 1
  while (w.position.x > -43) {
    const x = w.position.x
    fly(dt)
    assert(w.position.x <= x)
    if (distance(w.position, island) < 46) assert(w.position.y >= deck + 4)
    assert(w.flight.time < 35)
  }
  w.throttle = 0
  fly(2)
  assert.equal(profile.route, 2)
  assert(w.islandOpen && w.toggleFlight())
  fly(10)
  assert.equal(w.position.y, deck)
  assert.equal(w.flight.stage, 'ground')
  assert.equal(sky.call(w, 1), 'bell')
  profile.route = 3
  wait(1)
  assert(!profile.met.drake)
  wait(0.3, 1, 1)
  wait(0.3)
  play('drake')
  wait(2)
  assert(profile.bonded.includes('drake'))
  w.throttle = 1
  fly(12)
  assert(distance(w.position, island) <= landingRadius)
  assert(!w.toggleFlight())
  w.throttle = -1
  fly(7)
  w.throttle = 0
  fly(1)
  assert(w.toggleFlight())
  fly(6)
  assert(!w.onIsland && w.flight.stage === 'fly')
  w.throttle = 1
  fly(4)
  assert(distance(w.position, tower) >= towerGap - 0.001)
  for (const id of singers.filter((id) => id !== 'drake' && id !== 'pip')) {
    const item = songs[id]
    const hour = Math.max(0, item.hour),
      weather = Math.max(0, item.weather)
    w.reset(item.x, item.z, 0, false, true)
    if (['hover', 'high', 'soar'].includes(item.motion))
      Object.assign(w.flight, { stage: 'fly', height: item.motion === 'high' ? 35 : 12 })
    wait(0.3, (hour + 1) % 4, (weather + 1) % 4)
    assert(!profile.met[id])
    if (id === 'fox' || id === 'hart') {
      w.speed = 1.45
      wait(0.1, hour, weather)
      assert(sky.startled > 0 && !sky.action)
      w.speed = 0
    }
    wait(3, hour, weather)
    play(id)
    if (item.motion === 'rise') Object.assign(w.flight, { stage: 'fly', height: 12 })
    if (item.motion === 'soar') w.flight.velocity = 9
    wait(2, hour, weather)
    assert(profile.bonded.includes(id), id)
  }
  assert(validSky(profile))
  assert.equal(profile.flying.length, 8)
  assert.equal(profile.trust.pip, 60)
  console.log('Echo Isle, updraft, landing, relaunch, tower guard and eight duets at', fps, 'FPS')
}
const oldSky = skyRecord()
delete oldSky.trust
delete oldSky.route
oldSky.met.fin = { x: 180, z: 60 }
oldSky.bonded.push('fin')
raw = JSON.stringify({ ...legacy, sky: oldSky })
assert.deepEqual(load().data.sky.bonded, ['fin'])
raw = JSON.stringify({ ...legacy, sky: oldSky, safe: { ...island, heading: 0, island: true } })
assert(load().damaged)
