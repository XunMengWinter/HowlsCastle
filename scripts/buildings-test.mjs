import assert from 'node:assert/strict'
import { NodeIO } from '@gltf-transform/core'
import { EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'
import * as T from 'three'
import { axle, bridgeSize, millHeight, rotorSize, village, villageSolids } from '../src/village.ts'
import { walkingRadius, flyingRadius, room } from '../src/collision.ts'
import { sites } from '../src/world.ts'
import { ground } from '../src/math.ts'

await MeshoptDecoder.ready
const io = new NodeIO()
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
  .registerExtensions([EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization])
const root = (await io.read('public/village.glb')).getRoot()
const nodes = root.getDefaultScene().listChildren()
const names = ['Mill', 'Sails', 'StoneHouse', 'TimberHouse', 'Bridge']
assert.deepEqual(nodes.map((n) => n.getName()).sort(), names.sort())
const objects = {}
for (const node of nodes) {
  const primitive = node.getMesh().listPrimitives()[0]
  const pos = primitive.getAttribute('POSITION')
  const indices = primitive.getIndices().getArray()
  const map = primitive.getMaterial().getBaseColorTexture()
  assert.equal(map.getMimeType(), 'image/webp')
  assert(map.getImage().length > 0)
  assert.equal(primitive.getAttribute('TEXCOORD_0').getCount(), pos.getCount())
  assert(indices.length / 3 <= 30000 && indices.every((i) => i < pos.getCount()))
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(pos.getArray(), 3, true))
  geo.setIndex(new T.BufferAttribute(indices, 1))
  objects[node.getName()] = new T.Mesh(geo)
}
const { Mill, Sails, Bridge } = objects
const point = new T.Vector3()
const sails = villageSolids.find((s) => s.kind === 'sails')
const b = village.tower
let bladeRadius = 0,
  back = Infinity,
  shaft = 0
const vertices = (mesh, fn) => {
  const pos = mesh.geometry.attributes.position
  for (let i = 0; i < pos.count; i++) fn(point.fromBufferAttribute(pos, i))
}
vertices(Sails, (p) => {
  const radius = rotorSize * Math.hypot(p.x, p.y)
  bladeRadius = Math.max(bladeRadius, radius)
  if (radius > 1) back = Math.min(back, axle.z + p.z * rotorSize)
})
vertices(Mill, (p) => {
  p.multiplyScalar(millHeight)
  if (p.z > 2.95 && Math.hypot(p.x - axle.x, p.y - axle.y) < 0.25) shaft = Math.max(shaft, p.z)
  else assert(p.z < back, 'blade strikes balcony')
})
assert(shaft > 0 && back > shaft)
assert(primitiveMin(Sails) * rotorSize + axle.z < shaft, 'disconnected rotor')
function primitiveMin(mesh) {
  mesh.geometry.computeBoundingBox()
  return mesh.geometry.boundingBox.min.z
}
assert(0 < bladeRadius && bladeRadius * b.scale <= sails.halfX)
const clearance = ground(b.x, b.z) + (axle.y - 0.11 - bladeRadius) * b.scale
assert(clearance > ground(sails.x, sails.z), 'blade strikes ground')

// Fire actual top-down rays at both entrances, the centre and the full turning envelope.
Bridge.scale.set(bridgeSize.length, bridgeSize.height, bridgeSize.width)
Bridge.updateMatrixWorld()
const ray = new T.Raycaster()
const height = (x, z) => {
  ray.set(point.set(x, 5, z), new T.Vector3(0, -1, 0))
  return ray.intersectObject(Bridge)[0]?.point.y
}
for (const x of [-11.25, -10.6, -8, -4, 0, 4, 8, 10.6, 11.25]) {
  for (const z of [-walkingRadius, -9, -5, 0, 5, 9, walkingRadius]) {
    const y = height(x, z)
    assert(Math.abs(y) < 0.03, 'deck at ' + [x, z, y])
  }
}

// Rail ends follow the stone above the road, not the submerged footings.
// The original east-bank departure position must allow moving takeoff.
const rails = villageSolids.filter((s) => s.kind === 'rail' || s.kind === 'lantern')
vertices(Bridge, (p) => {
  p.multiply(Bridge.scale)
  if (p.y < 0.04) return
  assert(
    rails.some(
      (s) =>
        Math.abs(sites.bridge.x + p.x - s.x) <= s.halfX &&
        Math.abs(sites.bridge.z + p.z - s.z) <= s.halfZ &&
        p.y + 0.045 + ground(sites.bridge.x, sites.bridge.z) <= s.top,
    ),
    'unprotected parapet',
  )
})
assert(room({ x: 151.12, z: 0.01 }, flyingRadius + 0.7))
console.log('Five village assets, rotor sweep, deck surface, parapet bounds and takeoff passed.')
