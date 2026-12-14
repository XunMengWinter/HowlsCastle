import * as T from 'three'
import { cos, sin, v } from './math.ts'
import { mount } from './chassis.ts'
import type { Flight } from './flight.ts'

const smooth = T.MathUtils.smoothstep

// Measured in the same 16-unit source frame as the legs. Leave the ledge
// below the wings, the two pipes above them and the rear cabin on bone zero.
function skin(geometry: T.BufferGeometry) {
  const p = geometry.attributes.position
  const ids = new T.Uint8BufferAttribute(new Uint8Array(p.count * 4), 4)
  const weights = new T.Float32BufferAttribute(new Float32Array(p.count * 4), 4)
  for (let i = 0; i < p.count; i++) {
    const back = -p.getX(i) * 8, y = p.getY(i) * 8, z = p.getZ(i) * 8
    const span = Math.abs(z)
    const root = smooth(back, 4.02, 4.94) * smooth(span, 2.82, 3.72) *
      smooth(y, -3.14, -2.52) * (1 - smooth(y, 1.1, 1.9))
    const tip = smooth(span, 4.08, 5.43)
    const b = z < 0 ? 1 : 3
    ids.setXYZW(i, 0, b, b + 1, 0)
    weights.setXYZW(i, 1 - root, root * (1 - tip), root * tip, 0)
  }
  geometry.setAttribute('skinIndex', ids)
  geometry.setAttribute('skinWeight', weights)
}

export function bindWings(mesh: T.SkinnedMesh, distant: T.BufferGeometry, hull: T.Group) {
  skin(mesh.geometry)
  skin(distant)
  const bones = [new T.Bone()]
  const wings = [-1, 1].map((side) => {
    const arm = new T.Bone(), tip = new T.Bone()
    arm.position.copy(mount(-4.18, -1.37, side * 3.11))
    tip.position.copy(mount(-5.38, -1.03, side * 4.43)).sub(arm.position)
    arm.add(tip)
    bones.push(arm, tip)
    hull.add(arm)
    return { side, arm, tip }
  })
  hull.add(bones[0])
  hull.updateMatrixWorld()
  mesh.bind(new T.Skeleton(bones))
  mesh.boundingSphere = new T.Sphere(v(), 1.85)
  mesh.boundingBox = new T.Box3(v(-1.85, -1.85, -1.85), v(1.85, 1.85, 1.85))
  return ({ spread, beat, power, bank }: Flight) => {
    // A short downstroke, a longer recovery and a yielding outer membrane.
    const phase = beat + 0.23 * (1 - cos(beat))
    for (const { side, arm, tip } of wings) {
      const stroke = (0.34 + 0.26 * power) * cos(phase) + side * bank * 0.34
      arm.scale.z = 1 + spread * 1.16
      arm.rotation.x = -side * spread * (stroke - 0.08)
      tip.rotation.x = -side * spread * (0.21 * sin(phase - 0.16) - 0.06)
    }
  }
}
