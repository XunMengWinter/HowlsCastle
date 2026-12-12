import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { Walker } from '../src/walk.ts'
import { rig } from '../src/metal.ts'
import { mount, unit } from '../src/chassis.ts'
import { ground, v } from '../src/math.ts'

const bytes = await readFile('public/hull.glb')
const model = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  .parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), '')
const geometry = model.scenes.find((s) => s.name === 'Legs').children[0].geometry
const mesh = new T.SkinnedMesh(geometry)
mesh.scale.setScalar(8 * unit)
mesh.position.copy(mount(0, 0, 0))
const hull = new T.Group()
hull.add(mesh)
const walker = new Walker()
const animate = rig(mesh, hull, walker)
const { position, skinIndex, skinWeight } = geometry.attributes
const toes = [-1, -1, -1, -1]
for (let i = 0; i < position.count; i++) {
  if (position.getY(i) * 8 >= -4.78) assert.equal(skinWeight.getX(i), 1)
  if (skinWeight.getW(i) !== 1) continue
  const leg = skinIndex.getW(i) / 3 - 1
  if (toes[leg] < 0 || position.getY(i) < position.getY(toes[leg])) toes[leg] = i
}
assert(toes.every((i) => i >= 0))
const last = toes.map(() => v())
let stretch = 1, drift = 0, clearance = 0, maxAngle = 0
const rotations = mesh.skeleton.bones.map((b) => b.quaternion.clone())
for (let i = 0; i < 60 * 60; i++) {
  const t = i / 60
  const planted = walker.feet.map((f) => !f.swing)
  walker.moving = t < 34 || t > 39
  walker.step(1 / 60, t < 12 || t >= 34 ? 0 : t < 24 ? 1 : -1, t > 20 && t < 48, () => {})
  animate(t)
  hull.updateMatrixWorld()
  for (const [j, bone] of mesh.skeleton.bones.entries()) {
    if (i > 0) maxAngle = Math.max(maxAngle, bone.quaternion.angleTo(rotations[j]))
    rotations[j].copy(bone.quaternion)
    stretch = Math.max(stretch, bone.scale.y)
  }
  for (const [j, idx] of toes.entries()) {
    const p = mesh.getVertexPosition(idx, v()).applyMatrix4(mesh.matrixWorld)
    if (!walker.feet[j].swing) {
      clearance = Math.max(clearance, Math.abs(p.y - ground(p.x, p.z)))
      if (i > 0 && planted[j]) drift = Math.max(drift, p.distanceTo(last[j]))
    }
    last[j].copy(p)
  }
}
console.log({ stretch, drift, clearance, maxAngle })
// Measure actual skinned toe vertices, including the rest pose and slope correction.
assert(drift < 1e-5)
assert(clearance < 0.05)
assert(stretch < 1.4)
assert(maxAngle < 0.2)
