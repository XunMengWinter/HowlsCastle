import { gardenWeight, coastWeight } from '../east/terrain.ts'
import type { Point } from '../world.ts'
import { brookTrail, crest } from '../pasture/range.ts'

// New rows extend the original survey to the north, at the same 4 m scale.
export const northRows = 88
export const stations = {
  lodge: { x: 13, z: -193, name: '雪松驿站' },
  tarn: { x: -14, z: -269, name: '冰镜湖' },
  summit: { x: 28, z: -401, name: '风铃峰' },
}
export type Station = keyof typeof stations
export const stationIds = Object.keys(stations) as Station[]
export const descentEnd = brookTrail[2]
export const ascent = [
  crest,
  { x: -26, z: -126 },
  { x: -14, z: -147 },
  { x: 5, z: -169 },
  stations.lodge,
  { x: 11, z: -212 },
  { x: -3, z: -236 },
  { x: -13, z: -251 },
  stations.tarn,
  { x: -21, z: -293 },
  { x: -19, z: -318 },
  { x: -6, z: -342 },
  { x: 12, z: -359 },
  { x: 25, z: -380 },
  stations.summit,
]
export const descent = [
  stations.summit,
  { x: 56, z: -400 },
  { x: 81, z: -388 },
  { x: 92, z: -365 },
  { x: 90, z: -335 },
  { x: 81, z: -305 },
  { x: 80, z: -278 },
  { x: 91, z: -246 },
  { x: 93, z: -222 },
  { x: 81, z: -199 },
  { x: 68, z: -179 },
  { x: 59, z: -146 },
  { x: 67, z: -117 },
  { x: 64, z: -97 },
  descentEnd,
]
export const chalet = { x: -14, z: -197 }
export const bellTower = { x: 6, z: -414 }
export const ice = { x: 29, z: -269, rx: 32, rz: 23, height: 25 }
export const crags = [
  // Centre, foot radius and height. Each skyline belongs to a world-space
  // mass with the same extent in the collision system, even beyond draw range.
  [-79, -186, 27, 39],
  [-61, -222, 18, 29],
  [-96, -254, 35, 47],
  [-86, -302, 30, 48],
  [-65, -347, 23, 39],
  [-88, -378, 36, 46],
  [-54, -412, 26, 37],
  [-32, -461, 32, 51],
  [19, -474, 25, 42],
  [77, -454, 31, 49],
  [112, -432, 20, 32],
  [148, -389, 29, 43],
  [159, -325, 41, 49],
  [128, -286, 16, 22],
  [164, -240, 32, 41],
  [127, -197, 23, 37],
  [104, -144, 15, 20],
  [43, -313, 15, 24],
  [51, -342, 16, 34],
  [48, -368, 7, 15],
  [-29, -217, 8, 17],
  [57, -210, 9, 21],
] as const
export const stationAt = (p: Point, r = 15) =>
  stationIds.find((id) => Math.hypot(stations[id].x - p.x, stations[id].z - p.z) <= r)
export const stationTarget = (p: Point | null) => (p ? stationAt(p, 0) : undefined)
export const returning = (p: Point | null) => p?.x === descentEnd.x && p.z === descentEnd.z
export const alpineTarget = (p: Point | null) => !!stationTarget(p) || returning(p)
export const nextStation = (seen: Station[]) => stationIds.find((id) => !seen.includes(id))

function smooth(a: number, b: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
// A long, nearly uniform grade eases into horizontal landings at both ends.
// Keeping curvature low also protects the downhill foot during a full stride.
function ramp(d: number, a: number, b: number, r: number) {
  if (d <= a) return 0
  if (d >= b) return 1
  const span = b - a - r
  if (d < a + r) return (d - a) ** 2 / (2 * r * span)
  if (d > b - r) return 1 - (b - d) ** 2 / (2 * r * span)
  return (d - a - r * 0.5) / span
}

export function iceRadius(x: number, z: number) {
  const u = x - ice.x,
    v = z - ice.z
  return Math.hypot((u + 1.31 * Math.sin(0.24 * v)) / ice.rx, (v + 1.6 * Math.sin(0.17 * u)) / ice.rz)
}
export function snowLine(x: number, z: number) {
  if (z > -125 || z < -715 || x < -285 || x > 485) return 0
  return (
    smooth(136, 215, -z + 7 * Math.cos(x * 0.119) + 4 * Math.sin(0.19 * z + 0.11 * x)) *
    smooth(-715, -525, z) *
    smooth(-285, -140, x) *
    (1 - smooth(314, 485, x)) * (1 - gardenWeight(x, z)) * (1 - coastWeight(x))
  )
}
export function alpineHeight(x: number, z: number, base: number) {
  const n = -z
  if (n <= 106 || n >= 740 || x < -360 || x > 550) return base
  const w = smooth(106, 148, n) * (1 - smooth(424, 740, n)) * smooth(-360, -95, x) * (1 - smooth(236, 550, x))
  let h = 1 + 24 * ramp(n, 117, 254, 23) + 25 * ramp(n, 285, 396, 17)
  const east = smooth(-20, 65, x)
  h -= 6.5 * east * (1 - smooth(146, 256, n))
  const ridge =
    0.44 * Math.sin(0.083 * x + 0.046 * n) +
    0.33 * Math.cos(0.075 * n - 0.061 * x) +
    0.16 * Math.cos(0.143 * x + 0.168 * n)
  const crown = smooth(300, 388, n) * (1 - smooth(15, 100, Math.abs(x - 28)))
  const sides = (smooth(27, 93, -x) + smooth(104, 201, x)) * smooth(148, 282, n)
  h += 2.4 * crown + ridge + sides * (8.4 + 2 * Math.sin(0.044 * n + 0.058 * x))
  // Pack a level shelf under the chalet, with a smooth apron at the door.
  const apron = Math.hypot(Math.max(0, Math.abs(x - chalet.x) - 8.1), Math.max(0, Math.abs(z - chalet.z) - 6.9))
  if (apron < 8) h += (15.2 - h) * (1 - smooth(0, 8, apron))
  if (n > 220 && n < 320 && x > -27 && x < 85) {
    const shore = iceRadius(x, z)
    h += (ice.height - h) * (1 - smooth(1.01, 1.55, shore))
  }
  return base + (h - base) * w
}
