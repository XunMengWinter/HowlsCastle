import { halfSpan, red } from './trails.ts'

const { sin, cos, abs, min, max, hypot } = Math
function smooth(a: number, b: number, n: number) {
  const t = min(1, max(0, (n - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
export function gardenWeight(x: number, z: number) {
  if (x < 145 || x > 391 || z < -226 || z > -16) return 0
  return smooth(145, 189, x) * (1 - smooth(348, 391, x)) * smooth(-208, -154, z) * (1 - smooth(-67, -16, z))
}
export function coastWeight(x: number) {
  return smooth(291, 378, x)
}
export function creekX(z: number) {
  return red.x + smooth(15, 56, abs(z - red.z)) * (8.5 * sin((z - red.z) * 0.047) + 2.8 * sin(0.115 * z))
}
export function creek(x: number, z: number) {
  if (x < 211 || x > 332 || z < -227 || z > -11) return 36
  const t = min(-69, max(-167, z))
  const d = hypot((x - creekX(t)) * 0.93, z - t) - (10.4 + 1.3 * cos(0.147 * t))
  return min(36, d, hypot((x - 276) * 0.91, z + 61) - 16, hypot((x - 261) * 0.94, z + 169) - 13)
}
export function coastX(z: number) {
  const cape = (z - 114) / 43,
    bay = (z - 2) / 47
  return (
    502 + 55 * Math.exp(-cape * cape) - 24 * Math.exp(-bay * bay) + 3.2 * sin(0.072 * z) + 1.6 * cos(0.124 * z)
  )
}
export const tide = (x: number, z: number) => (x < 420 ? 36 : min(36, (coastX(z) - x) * 0.68))
export function eastShore(x: number, z: number) {
  if (x > 420) return tide(x, z)
  const water = creek(x, z)
  return water === 36 ? 36 : max(water, 15.5 - abs(z - red.z))
}
export function bridgeBed(x: number, z: number) {
  return max(abs(x - red.x) - 14.65, abs(z - red.z) - 19.3)
}
export function bridgeY(x: number) {
  const t = min(1, abs(x - red.x) / halfSpan)
  return -1.68 + 2.48 * (0.5 + 0.5 * cos(Math.PI * t))
}

// The stream bed, treads, beaches and inland shelves are evaluated here
// once for the renderer, walk solver, contact shadows and map.
export function eastHeight(x: number, z: number, h: number) {
  if (x < 145) return h
  if (x < 390 && z < -16) {
    const w = gardenWeight(x, z)
    h += w * (-1.68 + 0.18 * sin(x * 0.074) * sin(z * 0.103) + 0.09 * cos(x * 0.16 + z * 0.084) - h)
    if (x > 210 && x < 331 && z > -215 && z < -18) {
      const d = creek(x, z)
      const bank = -5.1 + 3.42 * smooth(-0.35, 12, d)
      h += (bank - h) * (1 - smooth(11, 25, d))
      const apron = 1 - smooth(halfSpan, halfSpan + 10, abs(x - red.x))
      h += (bridgeY(x) - h) * apron * (1 - smooth(14.9, 18, abs(z - red.z)))
    }
  }
  if (x > 291) {
    const w = coastWeight(x)
    const y =
      -0.5 +
      0.47 * cos(0.057 * z) * sin(0.043 * x) +
      0.26 * cos(0.091 * z + 0.033 * x) +
      1.6 * smooth(394, 336, x) +
      1.6 * smooth(58, 104, z)
    const land = y + (h - y) * smooth(157, 270, abs(z))
    h += (land - h) * w
    if (x > 413) {
      const d = coastX(z) - x
      const sand = -5.16 - 0.84 * smooth(0, 14, -d) + 2.31 * smooth(-1, 14, d)
      h += (sand - h) * (1 - smooth(10, 39, d))
    }
  }
  return h
}
