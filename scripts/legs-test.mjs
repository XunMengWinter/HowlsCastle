import { distance, paths } from '../src/world.ts'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { Walker } from '../src/walk.ts'
import { rig } from '../src/metal.ts'
import { mount, unit } from '../src/chassis.ts'
import { cadence, duration, resetPass, ridgeGround } from '../src/pasture/layout.ts'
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

// The pasture reuses this exact skeleton on another height field. Verify a
// complete crest crossing at all the supported frame rates, then restore it.
const saved = walker.position.clone()
for (const fps of [15, 30, 60, 120]) {
  const actor = new Walker()
  resetPass(actor)
  let slip = 0, gap = 0, reach = 1, impacts = 0, jump = 0
  for (let i = 0; i < duration * fps; i++) {
    const planted = actor.feet.map((foot) => !foot.swing)
    actor.step(cadence / fps, 0, false, () => impacts++)
    animate((i + 1) / fps, actor)
    hull.updateMatrixWorld()
    for (const [j, bone] of mesh.skeleton.bones.entries()) {
      if (i) jump = Math.max(jump, bone.quaternion.angleTo(rotations[j]))
      rotations[j].copy(bone.quaternion)
      reach = Math.max(reach, bone.scale.y)
    }
    for (const [j, idx] of toes.entries()) {
      const p = mesh.getVertexPosition(idx, v()).applyMatrix4(mesh.matrixWorld)
      if (!actor.feet[j].swing) {
        gap = Math.max(gap, Math.abs(p.y - ridgeGround(p.x, p.z)))
        if (i && planted[j]) slip = Math.max(slip, p.distanceTo(last[j]))
      }
      last[j].copy(p)
    }
  }
  console.log('Pasture', { fps, slip, gap, reach, impacts, jump })
  assert(slip < 1e-5 && gap < .05 && reach < 1.4 && jump < .2)
  assert(impacts === 9)
  assert(walker.position.equals(saved))
}
animate(60)


// Retain the turn onto the western slope as a live route regression. Its
// first terrain profile could stretch the downhill leg to 1.51 times rest.
for (const fps of [15, 30, 60, 120]) {
  let maxReach = 1, maxGap = 0, maxSlide = 0
  for (const road of paths.slice(1)) for (const route of [road, [...road].reverse()]) {
    const actor = new Walker()
    actor.reset(route[0].x, route[0].z, 0, false, true)
    let tick = 0
    for (const dest of route.slice(1)) {
      let budget = fps * 60
      while (distance(actor.position, dest) > 1.4) {
        assert(--budget > 0, JSON.stringify(dest))
        const a = Math.atan2(actor.position.z - dest.z, dest.x - actor.position.x) - actor.heading
        const delta = Math.atan2(Math.sin(a), Math.cos(a))
        actor.throttle = Math.abs(delta) < .49 ? Math.min(1, distance(actor.position, dest) / 2.7) : 0
        const fixed = actor.feet.map(f => !f.swing)
        actor.step(1 / fps, Math.max(-1, Math.min(1, delta * 2.5)), true, () => {})
        animate(tick / fps, actor)
        hull.updateMatrixWorld()
        for (const bone of mesh.skeleton.bones) maxReach = Math.max(maxReach, bone.scale.y)
        for (const [j, idx] of toes.entries()) {
          const p = mesh.getVertexPosition(idx, v()).applyMatrix4(mesh.matrixWorld)
          if (!actor.feet[j].swing) {
            maxGap = Math.max(maxGap, Math.abs(p.y - ground(p.x, p.z)))
            if (tick && fixed[j]) maxSlide = Math.max(maxSlide, p.distanceTo(last[j]))
          }
          last[j].copy(p)
        }
        tick++
      }
    }
  }
  console.log('Live ridge routes', { fps, maxReach, maxGap, maxSlide })
  assert(maxReach < 1.4 && maxGap < .05 && maxSlide < 1e-5)
}
