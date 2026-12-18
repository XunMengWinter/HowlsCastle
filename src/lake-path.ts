import { CatmullRomCurve3, MathUtils, Vector3 } from 'three'

// Metres along the dry bank from the west inlet to the reeds below White Cape.
// The spline is sampled once. Everyone, including the camera, uses arc length.
const bend = new CatmullRomCurve3([
  [131.8, 45], [131.9, 57], [131.8, 68], [133, 76], [135.3, 82],
  [140.8, 90], [149.4, 97.9], [160, 104.3], [171, 108.3], [181, 110.1],
  [191, 109.7], [202, 107.4], [211, 104.2], [220.5, 98.3], [229.7, 89],
].map(([x, z]) => new Vector3(x, 0, z)))
const points = bend.getSpacedPoints(320)
const bearings = points.map((_, i) => {
  const l = points[Math.max(0, i - 3)], r = points[Math.min(320, i + 3)]
  return Math.atan2(r.x - l.x, r.z - l.z)
})
export const bankLength = bend.getLength()
export function bankAt(distance: number) {
  const f = MathUtils.clamp(distance / bankLength, 0, 1) * 320
  const i = Math.min(319, Math.floor(f))
  const a = points[i], b = points[i + 1]
  const yaw = MathUtils.lerp(bearings[i], bearings[i + 1], f - i)
  return { x: a.x + (b.x - a.x) * (f - i), z: a.z + (b.z - a.z) * (f - i), yaw }
}

// Short curved sections bound the footpath without blocking the road above it.
export const bankSections = Array.from({ length: 20 }, (_, i) => {
  const a = points[i * 16], b = points[i * 16 + 16]
  return {
    x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, yaw: Math.atan2(a.x - b.x, a.z - b.z),
    half: a.distanceTo(b) / 2,
  }
})

// Sparse metre grid for grass generation. No spline or route queries per blade.
const path = new Float32Array(124 * 86).fill(9)
for (const p of points) {
  const cx = Math.round(p.x) - 120, cz = Math.round(p.z) - 35
  for (let x = cx - 5; x <= cx + 5; x++) for (let z = cz - 5; z <= cz + 5; z++) {
    const index = x + z * 124
    path[index] = Math.min(path[index], Math.hypot(x + 120 - p.x, z + 35 - p.z))
  }
}
export function pathDistance(x: number, z: number) {
  if (x < 123 || x > 241 || z < 38 || z > 117) return 9
  const i = Math.floor(x), j = Math.floor(z), k = i - 120 + 124 * (j - 35)
  const { lerp } = MathUtils
  return lerp(lerp(path[k], path[k + 1], x - i), lerp(path[k + 124], path[k + 125], x - i), z - j)
}
