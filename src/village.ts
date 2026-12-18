import { eastSolids, regionSolids, type Solid } from './landmarks.ts'
import { cos, ground, hash, sin } from './math.ts'
import { inside, sites, railZ, type Point } from './world.ts'

// Measured local transforms of the processed GLB, in metres before farm scaling.
export const millHeight = 11
export const axle = { y: 0.6267 * millHeight, z: 3.47, x: -0.001 * millHeight }
export const rotorSize = 9.5
export const rotorAngle = (t: number) => .4 + t * .54 + .14 * sin(.81 * t)
export const stoneHeight = 4.85,
  timberHeight = 5.5
export const bridgeSize = { length: 24, height: 30, width: 30 }
export const lampX = 10.3
export const lampZ = 12.85
export type Building = Point & { scale: number; yaw: number }
export type Farm = { tower: Building; houses: Building[] }

// The village marker stays at the crossroads. Keep the full sail disc north of the trail.
export const village: Farm = {
  tower: { x: 68, z: -39, scale: 1.75, yaw: -1.23 },
  houses: [
    { x: 45, z: -30, scale: 1.48, yaw: -0.32 },
    { x: 84, z: -23, scale: 1.75, yaw: 0 },
    { x: 98, z: -31, scale: 1.45, yaw: -0.48 },
    { x: 86, z: -43, scale: 1.3, yaw: 0.33 },
  ],
}

function offset(b: Building, x: number, z: number) {
  return {
    x: b.x + b.scale * (x * cos(b.yaw) + z * sin(b.yaw)),
    z: b.z + b.scale * (z * cos(b.yaw) - x * sin(b.yaw)),
  }
}
export function farmAt(i: number, j: number): Farm {
  const tower = { x: i * 225 - 65 + hash(i, j) * 68, z: j * 225 - 8 - hash(j, i) * 66, scale: 0.81, yaw: 0.923 }
  const houses = [
    [-9, -3, 0.92],
    [8, 3, 0.77],
    [14, -4, 0.98],
    [4, -10, 0.67],
  ].map(([x, z, s]) => ({ ...offset(tower, x, z), scale: tower.scale * s, yaw: tower.yaw + hash(x, z) - 0.5 }))
  return { tower, houses }
}

function structures({ tower: b, houses }: Farm): Solid[] {
  const floor = ground(b.x, b.z)
  const parts: Solid[] = [
    { ...b, kind: 'tower', halfX: 0, halfZ: 0, radius: 3.12 * b.scale, top: floor + millHeight * b.scale },
    {
      ...offset(b, axle.x, axle.z),
      yaw: b.yaw,
      kind: 'sails',
      halfX: 6.3 * b.scale,
      halfZ: 0.66 * b.scale,
      radius: 0,
      top: floor + (axle.y + 6.3) * b.scale,
    },
  ]
  for (const [i, h] of houses.entries()) {
    const base = ground(h.x, h.z)
    parts.push(
      {
        ...h,
        kind: 'wall',
        halfX: 2.6 * h.scale,
        halfZ: 1.85 * h.scale,
        radius: 0,
        top: base + (i % 2 ? timberHeight : stoneHeight) * h.scale,
      },
      { ...h, kind: 'eaves', halfX: 2.3 * h.scale, halfZ: 2.2 * h.scale, radius: 0, top: base + 4.7 * h.scale },
    )
  }
  return parts
}
export const villageSolids = structures(village)
for (const sign of [-1, 1]) {
  const { x, z } = sites.bridge
  const rail = { x, z: z + sign * railZ, yaw: 0, radius: 0 }
  const deck = ground(x, z)
  villageSolids.push({ ...rail, kind: 'rail', halfX: 11.45, halfZ: 1.05, top: deck + 1.55 })
  for (const dx of [-lampX, lampX]) {
    villageSolids.push({
      ...rail,
      x: x + dx,
      z: z + sign * lampZ,
      kind: 'lantern',
      halfX: 1.15,
      halfZ: 1.15,
      top: deck + 4.4,
    })
  }
}

// Bucket with a full wingspan and braking margin. Routing and camera LOD
// never change this index, including while the far shore is unloaded.
const cells = new Map<number, Solid[]>()
const key = (x: number, z: number) => Math.floor(x / 64) * 4096 + Math.floor(z / 64)
for (const part of [...villageSolids, ...regionSolids, ...eastSolids]) {
  const margin = Math.hypot(part.halfX, part.halfZ) + part.radius + 38
  for (let i = Math.floor((part.x - margin) / 64); i <= Math.floor((part.x + margin) / 64); i++) {
    for (let j = Math.floor((part.z - margin) / 64); j <= Math.floor((part.z + margin) / 64); j++) {
      const id = key(i * 64, j * 64)
      if (!cells.has(id)) cells.set(id, [])
      cells.get(id)!.push(part)
    }
  }
}
const empty: Solid[] = []

// Match the renderer's deterministic grid outside the chart, even with the camera miles away.
export function solidsAt(p: Point) {
  const staticSolids = cells.get(key(p.x, p.z)) ?? empty
  const i = Math.round((p.x + 31) / 225),
    j = Math.round((p.z + 41) / 225)
  if (Math.abs(p.x + 31 - i * 225) > 88 || Math.abs(p.z + 41 - j * 225) > 88) return staticSolids
  const farm = farmAt(i, j)
  return inside(farm.tower) || farm.tower.x > 420 ? staticSolids : staticSolids.concat(structures(farm))
}
