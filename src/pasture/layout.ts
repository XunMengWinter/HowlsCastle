import type { Walker } from '../walk.ts'
import { cos, sin, noise } from '../math.ts'

// Work in metres in the pasture. The existing animated castle is 18 model
// units tall. Keep its skeleton unscaled and convert the set to those units.
export const modelMetres = 4.74
export const frame = { width: 1340, height: 724, lens: 1800, eye: 12, horizon: 435 }
export const duration = 24, crossing = 20
export const beat = 2 * Math.PI / duration
export const cadence = .182
export const heading = -1.82

function smooth(a: number, b: number, x: number) {
  const k = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return k * k * (3 - 2 * k)
}

export function hillside(x: number, z: number) {
  const d = -z
  const roll = .115 * sin(.15 * x + .041 * d) + .06 * cos(x * .18 - d * .09)
  const creek = .26 * sin(x * .069 + d * .087) * smooth(118, 156, d)
  const flat = (roll + creek) * (1 - smooth(129, 151, d)) + .04 * sin(x * .07)
  if (d <= 151) return flat
  const u = d - 3 * sin(x * .073) + .074 * x
  const ridge = 15.33 - .171 * x + .83 * sin(x * .046 + 1.81) + .35 * sin(x * .128)
    + 1.8 * Math.exp(-(((x + 62) / 21) ** 2)) - 1.35 * Math.exp(-(((x + 106) / 14) ** 2))
  const swell = smooth(160, 313, u)
  const folds = (.98 * sin(x * .056 + d * .069) + .49 * sin(x * .17 - d * .049)
    + 1.04 * (noise(x * .041, d * .064) - .5)) * smooth(174, 239, u)
  const far = Math.max(0, u - 316)
  const shoulder = flat + ridge * swell + folds
  const path = 19.03 - .096 * (x + 46) + .14 * sin(x * .102 + d * .14)
  const hollow = Math.max(0, Math.min(shoulder - path, 6.4))
  return shoulder - smooth(0, 23, far) * hollow - Math.max(0, far - 60) * .42
}
export const ridgeGround = (x: number, z: number) => hillside(x * modelMetres, z * modelMetres) / modelMetres

// Invert the reference lens only during layout. Each resulting anchor is a
// world position shared by the geometry, the casting shadows and animation.
export function meadowPoint(u: number, v: number) {
  let d = frame.eye * frame.lens / (v - frame.horizon)
  for (let i = 0; i < 4; i++) {
    const y = hillside((u - frame.width / 2) * d / frame.lens, -d)
    d = (frame.eye - y) * frame.lens / (v - frame.horizon)
  }
  return { x: (u - frame.width / 2) * d / frame.lens, z: -d }
}

export const house = { x: -16.65, z: -158.1, yaw: .34 }
export const shed = { x: -38.9, z: -180, yaw: -.06 }
export const herder = meadowPoint(794, 633)
export const start = { x: -48.2, z: -350.1 }

export const lead = duration - crossing, rate = 120
export function resetPass(actor: Walker) {
  const run = lead * cadence * 5.9 / 3.15
  actor.reset(start.x / modelMetres - run * cos(heading), start.z / modelMetres + run * sin(heading),
    heading, true, false, ridgeGround)
  actor.speed = 1
}
