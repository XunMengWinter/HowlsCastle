import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { Walker } from '../src/walk.ts'
import { bindWings } from '../src/wings.ts'
import { rig } from '../src/metal.ts'
import { mount, unit } from '../src/chassis.ts'
import { ground, v } from '../src/math.ts'

const bytes = await readFile('public/hull.glb')
const model = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  .parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), '')
const geometry = (name) => model.scenes.find((s) => s.name === name).children[0].geometry
const near = geometry('Detail'), far = geometry('Distant')
const hull = new T.Group()
const body = new T.SkinnedMesh(near), legs = new T.SkinnedMesh(geometry('Legs'))
for (const mesh of [body, legs]) {
  mesh.scale.setScalar(8 * unit)
  mesh.position.copy(mount(0, 0, 0))
  hull.add(mesh)
}
const flap = bindWings(body, far, hull)
const walker = new Walker()
const animate = rig(legs, hull, walker)
const f = walker.flight

// Both levels must move the same outer rib, with fixed hull and no change in the rest pose.
for (const geo of [near, far]) {
  body.geometry = geo
  const { position, skinWeight } = geo.attributes
  let tip = 0
  for (let i = 0; i < position.count; i++) {
    if (position.getZ(i) > position.getZ(tip)) tip = i
    if (position.getX(i) * 8 > -4 || position.getY(i) * 8 < -3.14) assert.equal(skinWeight.getX(i), 1)
  }
  const sample = (spread, beat) => {
    flap({ spread, beat, power: 1, bank: 0 })
    hull.updateMatrixWorld()
    return body.getVertexPosition(tip, v()).multiplyScalar(8)
  }
  const rest = sample(0, 0), up = sample(1, 0), down = sample(1, Math.PI)
  assert(rest.distanceTo(v().fromBufferAttribute(position, tip).multiplyScalar(8)) < 1e-5)
  assert(up.y - down.y > 5 && down.z > rest.z + 1)
}
let peakAngle = 0, stretch = 1, contacts = 0
const previous = legs.skeleton.bones.map((b) => b.quaternion.clone())
for (let i = 0; i < 60 * 22; i++) {
  if (i === 100 || i === 600) f.toggle()
  walker.step(1 / 60, i < 130 || i > 420 ? 1 : 0, true, () => {
    if (f.stage === 'settle' || f.stage === 'descend') {
      assert(f.height <= 0.14)
      contacts++
    } else assert(!f.airborne)
  })
  animate(i / 60)
  hull.updateMatrixWorld()
  for (const [j, bone] of legs.skeleton.bones.entries()) {
    if (i) peakAngle = Math.max(peakAngle, previous[j].angleTo(bone.quaternion))
    previous[j].copy(bone.quaternion)
    stretch = Math.max(stretch, bone.scale.y)
  }
}
console.log({ peakAngle, stretch, contacts })
assert.equal(contacts, 4)
assert(peakAngle < 0.2 && stretch < 1.4)

for (const fps of [15, 30, 60, 120]) {
  const w = new Walker(), flight = w.flight
  const run = (seconds, steer = 0) => {
    for (let i = 0; i < seconds * fps; i++) {
      const before = flight.height
      w.step(1 / fps, steer, true, () => {})
      assert(Math.abs(flight.height - before) * fps < 13)
      assert(Math.abs(w.position.y - ground(w.position.x, w.position.z) - flight.height) < 1e-6)
      if (flight.airborne) assert(w.feet.every((foot) => !foot.swing))
    }
  }
  w.moving = false
  w.throttle = -1
  run(2)
  assert(w.position.x < -4)
  flight.toggle()
  run(6)
  assert.equal(flight.stage, 'fly')
  assert.equal(flight.height, 12)
  w.vertical = 1
  run(6, 1)
  assert.equal(flight.height, 64)
  assert(flight.bank < -0.2)
  w.vertical = -1
  w.throttle = 1
  run(7)
  assert.equal(flight.height, 4)
  assert(flight.velocity > 16)
  w.throttle = w.vertical = 0
  run(5)
  assert(Math.abs(flight.velocity) < 0.01)
  flight.toggle()
  run(6)
  assert.equal(flight.stage, 'ground')
  assert.equal(flight.spread, 0)
  assert.equal(flight.height, 0)
  for (const { position: p } of w.feet) assert.equal(p.y, ground(p.x, p.z))
  console.log('Flight passed at', fps, 'fps')
}
