import * as T from 'three'
import { joints, unit } from './chassis.ts'
import { foldHeight } from './flight.ts'
import { normal, v } from './math.ts'
import type { Walker } from './walk.ts'

const up = v(0, 1)
const smooth = T.MathUtils.smoothstep

// One GPU skin for all four legs. Keep the boiler and the hull seam on bone zero.
// Blend only across the sockets, knee collars and the narrow neck above each claw.
function weights(geometry: T.BufferGeometry) {
  const pos = geometry.attributes.position
  const indices = new T.Uint8BufferAttribute(new Uint8Array(pos.count * 4), 4)
  const weights = new T.Float32BufferAttribute(new Float32Array(pos.count * 4), 4)
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) * 8, depth = -pos.getY(i) * 8, z = pos.getZ(i) * 8
    const joint = 1 + (x > 0 ? 6 : 0) + (z > 0 ? 3 : 0)
    const hip = smooth(depth, 5.02, 5.93) * smooth(Math.hypot(x, z), 2.65, 3.78)
    const knee = smooth(depth, 6.12, 6.58)
    const foot = smooth(depth, 7.18, 7.38)
    indices.setXYZW(i, 0, joint, joint + 1, joint + 2)
    weights.setXYZW(i, 1 - hip, hip * (1 - knee), hip * (knee - foot), hip * foot)
  }
  geometry.setAttribute('skinIndex', indices)
  geometry.setAttribute('skinWeight', weights)
}

// Bind along local Y, so any extra reach on uneven ground extends the shaft only.
function link(start: T.Vector3, end: T.Vector3) {
  const bone = new T.Bone()
  const rest = end.clone().sub(start)
  const length = rest.length()
  rest.normalize()
  const rotation = new T.Quaternion().setFromUnitVectors(up, rest)
  bone.position.copy(start)
  bone.quaternion.copy(rotation)
  const delta = v()
  return {
    bone, length,
    move(a: T.Vector3, b: T.Vector3) {
      delta.subVectors(b, a)
      bone.position.copy(a)
      bone.scale.y = delta.length() / length
      bone.quaternion.setFromUnitVectors(rest, delta.normalize()).multiply(rotation)
    },
  }
}

export function bindLegs(mesh: T.SkinnedMesh, hull: T.Group, walker: Walker) {
  weights(mesh.geometry)
  const bones = [new T.Bone()]
  const legs = joints.map(([hip, knee, ankle, sole]) => {
    const upper = link(hip, knee)
    const shin = link(knee, ankle)
    const foot = new T.Bone()
    foot.position.copy(ankle)
    bones.push(upper.bone, shin.bone, foot)
    const axis = ankle.clone().sub(hip).normalize()
    const pole = knee.clone().sub(hip)
    pole.addScaledVector(axis, -pole.dot(axis)).normalize()
    const folded = ankle.clone().lerp(hip, 0.32)
    folded.x -= 0.54
    folded.y += 0.45
    const curled = new T.Quaternion().setFromAxisAngle(v(0, 0, 1), -0.48)
    return { hip, upper, shin, foot, pole, folded, curled, height: ankle.y - (sole * unit - 1) }
  })
  hull.add(...bones)
  hull.updateMatrixWorld()
  mesh.bind(new T.Skeleton(bones))
  // Enclose the full stride, including turns, without rescanning skinned vertices.
  mesh.boundingSphere = new T.Sphere(v(0, -0.8, 0), 1.5)

  const inv = new T.Matrix4(), rotation = new T.Quaternion(), yaw = new T.Quaternion()
  const axis = v(), bend = v(), knee = v()
  return (state = walker) => {
    inv.copy(hull.matrixWorld).invert()
    rotation.copy(hull.quaternion).invert()
    state.feet.forEach((p, i) => {
      const { hip, upper, shin, foot, pole, folded, curled, height } = legs[i]
      const slope = normal(p.position.x, p.position.z, state.terrain)
      foot.quaternion.setFromUnitVectors(up, slope)
        .multiply(yaw.setFromAxisAngle(up, p.yaw)).premultiply(rotation)
      const clearance = Math.max(0, state.flight.height - p.extension)
      const tuck = smooth(clearance, 0, foldHeight - p.extension)
      foot.quaternion.slerp(curled, tuck)
      const ankle = foot.position.copy(p.position).addScaledVector(slope, height)
      ankle.y += clearance
      ankle.applyMatrix4(inv).lerp(folded, tuck)
      const distance = axis.subVectors(ankle, hip).length()
      axis.normalize()
      // Project the original outward knee direction onto the current bend plane.
      bend.copy(pole).addScaledVector(axis, -pole.dot(axis)).normalize()
      const a = upper.length, b = shin.length
      // Share overreach proportionally and ease into extension before full lock.
      const excess = distance - a - b
      const reach = a + b + 0.5 * (excess + Math.hypot(excess, 0.26))
      const scale = reach / (a + b)
      const along = (distance * distance + (a * a - b * b) * scale * scale) / (2 * distance)
      const offset = Math.sqrt(a * a * scale * scale - along * along)
      knee.copy(hip).addScaledVector(axis, along).addScaledVector(bend, offset)
      upper.move(hip, knee)
      shin.move(knee, ankle)
    })
  }
}
