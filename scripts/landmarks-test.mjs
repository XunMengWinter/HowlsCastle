import assert from 'node:assert/strict'
import { NodeIO } from '@gltf-transform/core'
import { EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'
import * as T from 'three'
import { Walker } from '../src/walk.ts'
import { ground } from '../src/math.ts'
import { shore } from '../src/world.ts'
import { room, flyingRadius, walkingRadius } from '../src/collision.ts'
import { regionSolids, gate, gatePosts, barn, oak, silo, boathouse, ledges,
  headland, berths, waterline, pier } from '../src/landmarks.ts'
import { landings } from './routes.mjs'

await MeshoptDecoder.ready
const io = new NodeIO()
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
  .registerExtensions([EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization])
const root = (await io.read('public/lake.glb')).getRoot()
const parts = new Map()
const sizes = { Boathouse: 1536, Pier: 1280, Sailboat: 1024, Rowboat: 768, Headland: 1024, Ledge: 768 }
for (const mesh of root.listMeshes()) {
  const name = mesh.getName(), primitive = mesh.listPrimitives()[0]
  const position = primitive.getAttribute('POSITION'), uv = primitive.getAttribute('TEXCOORD_0')
  const map = primitive.getMaterial().getBaseColorTexture()
  const indices = primitive.getIndices().getArray()
  assert(indices.every((n) => n < position.getCount()))
  assert.equal(position.getCount(), uv.getCount())
  assert.equal(map.getMimeType(), 'image/webp')
  assert(map.getImage().length > 0)
  assert.deepEqual(map.getSize(), [sizes[name], sizes[name]])
  assert(indices.length <= (['Headland', 'Ledge', 'Rowboat'].includes(name) ? 5000 : 10000) * 3)
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(position.getArray(), 3, true))
  geo.setIndex(new T.BufferAttribute(indices, 1))
  const obj = new T.Mesh(geo, new T.MeshBasicMaterial())
  obj.name = name
  parts.set(name, obj)
}
assert.deepEqual([...parts.keys()].sort(), Object.keys(sizes).sort())
function place(name, p, y) {
  const obj = parts.get(name)
  obj.position.set(p.x, y, p.z)
  obj.rotation.set(0, p.yaw ?? 0, 0)
  obj.scale.setScalar(p.scale)
  obj.updateMatrixWorld()
  return obj
}
function ray(obj, xyz, direction) {
  return new T.Raycaster(new T.Vector3(...xyz), new T.Vector3(...direction)).intersectObject(obj)[0]?.point
}
function bounds(obj, list) {
  const p = obj.geometry.attributes.position
  const v = new T.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).applyMatrix4(obj.matrixWorld)
    assert(list.some((s) => {
      const dx = Math.max(0, Math.abs(v.x - s.x) - s.halfX)
      const dz = Math.max(0, Math.abs(v.z - s.z) - s.halfZ)
      return v.y <= s.top && Math.hypot(dx, dz) <= s.radius + .001
    }), obj.name + ' outside collision ' + v.toArray())
  }
}
const dock = place('Pier', pier, pier.y)
const hut = place('Boathouse', boathouse, boathouse.y)
for (const side of [-1, 1]) {
  const hit = ray(parts.get('Sailboat'), [side, .40, -.35], [-side, 0, 0])
  assert(hit && Math.abs(hit.x) < .02, 'unsealed corner on the sail')
}
bounds(hut, regionSolids.filter((s) => s.x === boathouse.x && s.z === boathouse.z))
for (const dx of [-3, 0, 3]) for (const dz of [-4, 0, 4]) {
  const top = ray(dock, [boathouse.x + dx, 9, boathouse.z + dz], [0, -1, 0])
  assert(top && top.y > boathouse.y && top.y < boathouse.y + .34)
}
for (let z = 23; z <= 37; z += .25) {
  const top = ray(dock, [boathouse.x, 9, z], [0, -1, 0])
  assert(top && top.y > waterline + .63, 'doorway to outer pier')
}
for (let dx = -2.5; dx < 2.5; dx += .15) {
  const hit = ray(hut, [boathouse.x + dx, boathouse.y + 4.15, 25], [0, 0, -1])
  assert(hit && hit.z > boathouse.z + 3.6, 'open arch')
}
for (const p of [headland, ...ledges]) {
  const rock = place(p === headland ? 'Headland' : 'Ledge', p, p.y ?? waterline - .31)
  bounds(rock, regionSolids.filter((s) => s.x === p.x && s.z === p.z))
}
for (const p of berths) {
  const boat = place(p.name, p, waterline)
  const a = boat.geometry.attributes.position, world = new T.Vector3()
  for (let i = 0; i < a.count; i++) {
    world.fromBufferAttribute(a, i).applyMatrix4(boat.matrixWorld)
    assert(shore(world.x, world.z) < -.5)
    assert(Math.abs(world.x - boathouse.x) > 2.7, 'hull overlaps pier')
  }
  const box = new T.Box3().setFromObject(boat)
  assert(box.min.y < waterline - .35 && box.max.y > waterline + 1)
  // The inner floor must sit above the water even at the bottom of a bob.
  for (let i = 0; i < 60; i++) {
    boat.rotation.set(.015 * Math.sin(i), p.yaw, .033 * Math.cos(i))
    boat.position.y = waterline - .035
    boat.updateMatrixWorld()
    const floor = ray(boat, [p.x, waterline + .55, p.z], [0, -1, 0])
    assert(floor && floor.y > waterline + .07, p.name + ' cabin floor')
  }
}
console.log('Lake GLB, platform height, doors, berths, waterline and proxy bounds passed')

for (const fps of [15, 30, 60, 120]) {
  const w = new Walker()
  const run = (seconds, steer = 0) => {
    for (let i = 0; i < Math.round(seconds * fps); i++) w.step(1 / fps, steer, true, () => {})
  }
  for (const [name, p, heading, offset, radius] of [
    ['boathouse', boathouse, -Math.PI / 2, 36, 4.8],
    ['rock', headland, Math.PI, 38, .59 * headland.scale],
    ['oak', oak, Math.PI / 2, 39, 5.6],
    ['barn', barn, Math.PI / 2, 41, 9.45],
    ['silo', silo, Math.PI, 38, 4.5],
    ['gate', gatePosts[1], 0, 37, 2.2],
  ]) {
    const x = p.x - Math.cos(heading) * offset, z = p.z + Math.sin(heading) * offset
    for (const flying of [false, true]) {
      w.reset(x, z, heading, true, true)
      if (flying) Object.assign(w.flight, { stage: 'fly', height: 4, spread: 1 })
      run(15)
      const gap = Math.hypot(w.position.x - p.x, w.position.z - p.z)
      const limit = (flying ? flyingRadius : walkingRadius) + radius
      assert(!w.moving && w.warning.startsWith('前方'), name + ' cruise')
      assert(gap >= limit - .002 && gap <= limit + .03, [name, flying, gap, limit])
      w.warning = ''
      w.moving = true
      run(1)
      assert(!w.warning && !w.moving)
      w.throttle = -1
      run(2)
      assert(Math.hypot(w.position.x - p.x, w.position.z - p.z) > gap + 3)
      w.throttle = 0
      run(2, 1)
      assert(room(w.position, flying ? flyingRadius : walkingRadius))
    }
    w.reset(p.x, p.z, 0, false, true)
    Object.assign(w.flight, { stage: 'fly', spread: 1, height: 47 })
    w.vertical = -1
    run(6)
    const roof = regionSolids.find((s) => s.kind === name && s.x === p.x && s.z === p.z)
    const overlap = regionSolids.filter((s) => Math.hypot(Math.max(0, Math.abs(s.x - p.x) - s.halfX),
      Math.max(0, Math.abs(s.z - p.z) - s.halfZ)) < s.radius + flyingRadius)
    const highest = Math.max(...overlap.map((s) => s.top))
    assert(w.position.y > roof.top && Math.abs(w.position.y - highest - 1.6) < .01, name + ' roof')
    assert(!w.toggleFlight() && w.flight.stage === 'fly')
    w.vertical = 1
    run(2)
    assert(w.position.y > roof.top + 16)
  }
  for (const direction of [-1, 1]) {
    w.reset(gate.x - direction * 28, gate.z, direction > 0 ? 0 : Math.PI, true, true)
    for (let i = 0; i < 21 * fps; i++) {
      w.step(1 / fps, 0, true, () => {})
      assert(room(w.position))
      if (Math.abs(w.position.x - gate.x) < 13) assert(ground(w.position.x, gate.z) + 19.2 < gate.lintel)
    }
    assert(direction * (w.position.x - gate.x) > 27)
    w.reset(gate.x - direction * 35, gate.z, direction > 0 ? 0 : Math.PI, true, true)
    Object.assign(w.flight, { stage: 'fly', height: 6, spread: 1 })
    run(7)
    assert(!w.moving && Math.abs(w.position.x - gate.x) > 16.99)
    w.vertical = 1
    run(4)
    w.vertical = 0
    w.throttle = 1
    run(4)
    assert(direction * (w.position.x - gate.x) > 30)
  }
  w.reset(gate.x, gate.z, 0, false, true)
  run(9, 1)
  assert(w.heading > 3 && !w.toggleFlight())
  for (const p of Object.values(landings)) {
    w.reset(p.x, p.z, 0, false, true)
    assert(w.toggleFlight())
    run(5)
    assert(w.flight.stage === 'fly' && w.toggleFlight())
    run(8)
    assert(w.flight.stage === 'ground' && w.toggleFlight())
    for (const { position: foot } of w.feet) assert(shore(foot.x, foot.z) > 0)
  }
  console.log('Regional stops, reverse, cruise, roofs, lintel, gate and five landing areas', fps, 'FPS')
}
