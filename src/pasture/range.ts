import type { Point } from '../world.ts'

// Real world coordinates. The cinematic pasture has a different scale and
// its own clock, so only its meshes and the reference composition are reused.
export const crest = { x: -29, z: -102 }
export const yard = { x: -25.3, z: -65.4, scale: .375, yaw: .34 }
export const hay = { x: -32.45, z: -67.6 }
export const wall = { x: -19.35, z: -62.2 }
export const wallSpans = [[-83,-48.2],[-43.4,-23.3]] as const
export const grazing = { x: -19.25, z: -.8, scale: .47 }
export const keeper = { x: -16, z: -53 }
export const waterMeadow = { x: 7.5, z: -47 }
export const valleyEye = { x: -19, y: .47, z: 5 }
export const croftPad = -4.6
export const crestTrail = [
  { x: 15, z: 0 }, { x: 17, z: -15 }, { x: 13, z: -30 }, waterMeadow,
  { x: 2, z: -63 }, { x: 2, z: -79 }, { x: -5, z: -92 }, { x: -15, z: -99 }, crest,
]
export const westTrail = [
  crest, { x: -50, z: -100 }, { x: -63, z: -90 }, { x: -70, z: -73 },
  { x: -71, z: -54 }, { x: -59, z: -32 }, { x: -37, z: -19 }, { x: -17, z: -13 }, { x: 0, z: 0 },
]
export const brookTrail = [
  crestTrail[5], { x: 23, z: -75 }, { x: 51, z: -74 }, { x: 76, z: -77 },
  { x: 107, z: -83 }, { x: 130, z: -79 }, { x: 152, z: -63 },
  { x: 161, z: -36 }, { x: 164, z: 0 },
]

function smooth(lo: number, hi: number, v: number) {
  const t = Math.min(1, Math.max(0, (v - lo) / (hi - lo)))
  return t * t * (3 - 2 * t)
}

export function pastureWeight(x: number, z: number) {
  if (x <= -113 || x >= 37 || z >= -8 || z <= -180) return 0
  return smooth(-113, -66, x) * (1 - smooth(3, 37, x)) *
    smooth(-180, -123, z) * (1 - smooth(-33, -8, z))
}

// One continuous height field for feet, map, landing, camera and terrain tiles.
// A broad bench carries the farm. The crest rolls off before the northern edge.
export function mergePasture(x: number, z: number, base: number) {
  const w = pastureWeight(x, z)
  if (!w) return base
  const d = -z
  // Ease into the western switchback. Continuing the cross slope past
  // the farm overstretches the downhill knees in the turn at the crest.
  const across = (x - 44 + Math.sqrt((x + 44) ** 2 + 36)) / 2
  const shoulder = 1 - smooth(-83, -51, x)
  const summit = 7.1 - .129 * (across + 29) + .36 * Math.cos(x * .16) + .18 * Math.sin(x * .28)
  const rise = smooth(67 - 23 * shoulder, 103, d - 1.02 * Math.sin(.13 * x)) * (1 - smooth(104, 152, d))
  const relief = (.26 * Math.sin(.157 * x + .13 * d) + .102 * Math.sin(.27 * x - .39 * d))
    * smooth(72, 96, d)
  return base + (croftPad + summit * rise + relief - base) * w
}

export const atCrest = (p: Point) => p.x >= -50 && p.x <= -8 && p.z >= -116 && p.z <= -87
export const atFarm = (p: Point) => p.z >= -66 && Math.hypot(p.x - keeper.x, p.z - keeper.z) < 28
export const isCrestTarget = (p: Point | null) => p?.x === crest.x && p.z === crest.z

// Keep the entire flock clear of a descent, including a short retreat when
// the castle passes. These metre coordinates are independent of visibility.
export function overFlock(p: Point, travel = 0) {
  const dx = Math.max(0, Math.abs(p.x + 16) - 11)
  const dz = Math.max(0, Math.abs(p.z + 46) - 8)
  return Math.hypot(dx, dz) < 11.4 + travel
}

export const isFarmTarget = (p: Point | null) => p?.x === waterMeadow.x && p.z === waterMeadow.z
export const isPastureTarget = (p: Point | null) => isCrestTarget(p) || isFarmTarget(p)
export const footprints = ['flock', 'crest'] as const
export type Footprint = typeof footprints[number]
export const nextStop = (seen: Footprint[]) => seen.includes('flock') ? crest : waterMeadow
