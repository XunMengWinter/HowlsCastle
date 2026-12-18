import { mergePasture } from './pasture/range.ts'
import { alpineHeight } from './snow/terrain.ts'
import { lakeShore, waterY, sites, deckY } from './world.ts'
import { eastHeight } from './east/terrain.ts'
import { Vector3, MathUtils } from 'three'
export const v = (x = 0, y = 0, z = 0) => new Vector3(x, y, z)
export const { sin, cos, PI, hypot, abs, max, min } = Math,
  tau = PI * 2
export const { lerp, clamp, damp } = MathUtils
export function random(seed: number) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}
export function hash(x: number, z: number) {
  let a = Math.imul(x, 1597334677) ^ Math.imul(z, 3812015801)
  a = Math.imul(a ^ (a >>> 16), 0x7feb352d)
  return ((a ^ (a >>> 15)) >>> 0) / 4294967296
}
export function noise(x: number, z: number) {
  const i = Math.floor(x),
    j = Math.floor(z)
  x -= i
  z -= j
  x *= x * (3 - 2 * x)
  z *= z * (3 - 2 * z)
  return lerp(lerp(hash(i, j), hash(i + 1, j), x), lerp(hash(i, j + 1), hash(i + 1, j + 1), x), z)
}
export function ground(x: number, z: number) {
  const h = (
    (noise(x / 52 + 4.6, z / 52 + 1.2) - 0.5) * 10 +
    (noise(x / 115 + 1.5, z / 115 + 5.3) - 0.5) * 19 +
    (noise(x / 21 + 3, z / 21 + 4) - 0.5) * 1.15 +
    0.22 * sin(0.28 * x + 0.13 * z) * cos(0.21 * z)
  )
  const d = lakeShore(x, z)
  if (d > 32) return eastHeight(x, z, alpineHeight(x, z, mergePasture(x, z, h)))
  // Feather the raised flower bank across the path at the west inlet.
  const bank = waterY + 0.18 + MathUtils.smoothstep(d, 0, 10) * 1.2
    + (z > 15 ? .42 * MathUtils.smoothstep(x, 130, 138) * MathUtils.smoothstep(d, -0.25, 1.4)
      * (1 - MathUtils.smoothstep(d, 2, 9)) : 0)
  const terrain = lerp(bank, h, MathUtils.smoothstep(d, 10, 32))
  const ramp = MathUtils.smoothstep(abs(x - sites.bridge.x), 11.25, 26)
  const side = MathUtils.smoothstep(abs(z - sites.bridge.z), 11.8, 14)
  return eastHeight(x, z, lerp(deckY, terrain, max(ramp, side)))
}
export function normal(x: number, z: number, height = ground) {
  return v(height(x - 0.2, z) - height(x + 0.2, z), 0.4, height(x, z - 0.2) - height(x, z + 0.2)).normalize()
}
