import { brookTrail, crestTrail, westTrail } from './pasture/range.ts'
import { ascent, descent, northRows, stationIds, stations } from './snow/terrain.ts'
import { eastColumns, eastRoads, easternZone, placeIds, places, type District } from './east/trails.ts'
import { bridgeBed, eastShore } from './east/terrain.ts'
export type Point = { x: number, z: number }
export const area = { x: 100, z: 72, radius: 192 }
export const cell = 4
export const oldGrid = 2 * area.radius / cell
export const grid = oldGrid + eastColumns
export const rows = oldGrid + northRows
export const west = area.x - area.radius
export const east = west + grid * cell
export const oldNorth = area.z - area.radius
export const north = oldNorth - northRows * cell
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export const inside = (p: Point) => p.x >= west && p.x <= east &&
  p.z >= north && p.z <= area.z + area.radius
const index = (x: number, n: number) => x === n ? n - 1 : Math.floor(x)
export const tile = (p: Point) => ({
  x: index((p.x - area.x + area.radius) / cell, grid),
  z: index((p.z - north) / cell, rows),
})

export const sites = {
  village: { x: 67, z: -14, name: '风车村' },
  bridge: { x: 128, z: 0, name: '石桥' },
  dock: { x: 193, z: 8, name: '蓝顶码头' },
  cape: { x: 245, z: 65, name: '白石岬' },
  oak: { x: 209, z: 160, name: '古树庭院' },
  gate: { x: 136, z: 193, name: '萤火林口' },
  barn: { x: 44, z: 182, name: '红谷仓' },
  scarecrow: { x: -22, z: 113, name: '稻草人坡' },
}
export const regions = {
  prairie: { name: '风车草原', x: 48, z: -48, stamp: '风车邮票', hint: '村口的风铃守着一只木箱。', clue: '沿着溪水走，能看到湖边的蓝屋顶。白石岬背后的芦苇里还有一封信。' },
  lake: { name: '水晶湖泊', x: 177, z: 70, stamp: '水波邮票', hint: '绕过白石岬，听听芦苇里的风铃。', clue: '沿发光的蘑菇走进南边的森林，古树背后的空地藏着一枚邮票。' },
  forest: { name: '迷雾森林', x: 184, z: 131, stamp: '蘑菇邮票', hint: '去古树庭院背后的小空地。', clue: '穿过萤火林口，向西寻找红谷仓。倒伏的麦穗会为你指路。' },
  wheat: { name: '金色麦田', x: 43, z: 112, stamp: '麦穗邮票', hint: '顺着谷仓外倒伏的麦穗寻找木箱。', clue: '从稻草人坡向北，越过田埂，白色风车就在花海尽头。' },
}
export type Region = keyof typeof regions
export type Site = keyof typeof sites
export const regionIds = Object.keys(regions) as Region[]
export const siteIds = Object.keys(sites) as Site[]
export const boxes = {
  prairie: { x: 58, z: -8 },
  lake: { x: 253, z: 78 },
  forest: { x: 196, z: 170 },
  wheat: { x: 18, z: 168 },
}
export type Zone = Region | 'snow' | District
export function regionAt(p: Point): Zone | null {
  if (!inside(p)) return null
  const extra = easternZone(p.x, p.z)
  if (extra) return extra
  if (p.z < oldNorth) return 'snow'
  if (p.z >= 120 && p.x >= 108) return 'forest'
  if (p.x >= 146) return 'lake'
  return p.z >= 91 ? 'wheat' : 'prairie'
}
export function nearestSite(p: Point) {
  return siteIds.reduce((a, b) => distance(p, sites[a]) < distance(p, sites[b]) ? a : b)
}
export function wayHome(p: Point) {
  if (p.x > 292) return places[placeIds.reduce((a, b) => distance(p, places[a]) < distance(p, places[b]) ? a : b)]
  if (p.z >= oldNorth) return sites[nearestSite(p)]
  const id = stationIds.reduce((a, b) => distance(p,stations[a]) < distance(p,stations[b]) ? a : b)
  return stations[id]
}

// Signed metres to the shore. The stone deck spans the stream at z = 0.
export const waterY = -5
export const deckY = -1.45
export const railZ = 12.75
// Extend the stream under the raised deck for rendering only.
export function streamBed(x: number, z: number) {
  return Math.min(Math.max(Math.abs(x - sites.bridge.x) - 6.2, Math.abs(z) - 16), bridgeBed(x, z))
}
// Low meadow islands and sandy spits are dry, but too small to land the castle.
// Local axes run along the inlet and across it. The grid keeps the same outline
// available to the chart, collision probes, grass and the water surface.
const banks = [
  // across, along, half-width, half-length
  [-6, 5, 9, 7.8], [8, 3, 8.4, 12], [14, 10, 8.7, 8],
  [-7.7, 22, 5.7, 3.5], [-24, 34, 18.7, 6.4],
  [14, 30, 8, 4.4], [29, 34, 12, 8.8],
  [-16, 51, 15.6, 6.8], [-4, 53, 6.3, 3.6],
  [25, 55, 12, 6.2], [4, 69, 9.8, 4.1],
]
const islets = new Float32Array(121 * 121)
for (let j = 0; j <= 120; j++) {
  for (let i = 0; i <= 120; i++) {
    const x = i - 70, z = j - 98
    const u = .893*x - .45*z + .64*Math.sin(z*.44) + .29*Math.cos(x*.87 + z*.17)
    const w = -.45*x - .893*z + .74*Math.sin(x*.35 + z*.15) + .21*Math.sin(z*.67 - x*.76)
    let d = -50
    for (const [a,b,rx,rz] of banks) {
      const edge = (1 - Math.hypot((u-a)/rx, (w-b)/rz)) * Math.min(rx,rz)
      // Smooth neighbouring lobes into continuous points of land.
      const blend = Math.max(0, 1 - Math.abs(d-edge) / 2.6)
      d = Math.max(d, edge) + .65 * blend * blend
    }
    // Leave a continuous berth around both moored boats.
    d = Math.min(d, Math.hypot((x+1)*.85, z+72) - 12)
    // Erode the circular rim inland with broad, asymmetric headlands.
    const rim = Math.hypot((x+10)*.9,z+41)-43
    const inlets = Math.max(0, Math.sin(.23*x + .14*z) + Math.cos(.17*z - .15*x))
    const rimOffset = inlets * Math.min(2.3, Math.abs(x+10) * .15)
    // Keep each small spit below the clearance required to land.
    islets[j * 121 + i] = Math.min(6, Math.max(d, rim + rimOffset))
  }
}
function meadowBank(x: number, z: number) {
  const u = x-124, w = z-6, i = Math.floor(u), j = Math.floor(w)
  const k = j * 121 + i, f = u-i, g = w-j
  return ((1-f)*islets[k]+f*islets[k+1])*(1-g) + ((1-f)*islets[k+121]+f*islets[k+122])*g
}
export function shore(x: number, z: number) {
  const d = lakeShore(x, z)
  return x < 210 ? d : Math.min(d, eastShore(x, z))
}
export function lakeShore(x: number, z: number) {
  if (x < 80 || x > 280 || z < -92 || z > 145) return 36
  let lake = Math.hypot((x - 184) * 0.9, z - 63) - 43
  if (lake < 7) lake = Math.max(lake, meadowBank(x, z))
  const channel = Math.max(-46.5, Math.min(z, 56))
  const bend = 128 + 28 * Math.max(0, (channel - 16) / 44) + 3 * Math.sin(channel * 0.09)
  // Bound the horizontal distance by the steepest section of the meander.
  const brook = (Math.hypot(x - bend, z - channel) - 5.5) * .74
  return Math.min(lake, Math.max(brook, 14 - Math.abs(z)))
}
// The farthest claw, including toe, stride and a margin for turning.
export const clearance = 9.5
export const safeGround = (p: Point) => shore(p.x, p.z) >= clearance
export const trail = (x: number) => -0.14 * x + 2.5 * Math.sin(x * 0.11)
export const loop = [
  ...Array.from({ length: 13 }, (_, i) => ({ x: i * 5, z: trail(i * 5) })),
  { x: 88, z: -4 }, { x: 109, z: 0 }, sites.bridge, { x: 164, z: 0 }, { x: 204, z: 0 },
  { x: 234, z: 16 }, { x: 251, z: 43 }, { x: 255, z: 75 }, { x: 241, z: 114 },
  { x: 214, z: 137 }, { x: 194, z: 155 }, boxes.forest, { x: 165, z: 188 },
  sites.gate, { x: 90, z: 202 }, { x: 50, z: 197 }, { x: 16, z: 183 },
  { x: -15, z: 148 }, { x: -31, z: 110 }, { x: -25, z: 65 }, { x: -12, z: 37 }, { x: 0, z: 0 },
]
export const paths = [loop, crestTrail, westTrail, brookTrail, ascent, descent, ...eastRoads]
// Pre-index the segments that can affect each 16 m terrain patch. The path
// masks use at most 13 m, and roadDistance is capped at 30 m.
const roads = new Map<number, { x: number, z: number, u: number, v: number, lengthSq: number }[]>()
const bucket = (x: number, z: number) => Math.floor(x / 16) * 64 + Math.floor(z / 16)
for (const path of paths) for (let i = 1; i < path.length; i++) {
  const a = path[i - 1], b = path[i]
  const u = b.x - a.x, v = b.z - a.z
  const segment = { x: a.x, z: a.z, u, v, lengthSq: u * u + v * v }
  for (let x = Math.min(a.x, b.x) - 30; x <= Math.max(a.x, b.x) + 46; x += 16) {
    for (let z = Math.min(a.z, b.z) - 30; z <= Math.max(a.z, b.z) + 46; z += 16) {
      const key = bucket(x, z)
      if (!roads.has(key)) roads.set(key, [])
      roads.get(key)!.push(segment)
    }
  }
}
export function roadDistance(x: number, z: number) {
  if (x < -102 || x > 536 || z < -432 || z > 235) return 30
  const nearby = roads.get(bucket(x, z))
  if (!nearby) return 30
  let best = 30 * 30
  for (const a of nearby) {
    const { u, v } = a
    const t = Math.min(1, Math.max(0, ((x - a.x) * u + (z - a.z) * v) / a.lengthSq))
    const dx = x - a.x - t * u, dz = z - a.z - t * v
    best = Math.min(best, dx * dx + dz * dz)
  }
  return Math.sqrt(best)
}

export function field(x: number, z: number) {
  if (x < -52 || x > 103 || z < 103 || z > 234) return false
  return (x + 53) % 39 > 2 && (z - 102) % 33 > 2
}
export const woodland = (x: number, z: number) => Math.hypot((x - 190) / 89, (z - 181) / 64)
