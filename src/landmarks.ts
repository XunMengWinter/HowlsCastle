import { oldCherry, teaHouse, red, bridgeZ, halfSpan, clockTower, lightHouse, houses, lanternTrees, fleet, stacks, mooring } from './east/trails.ts'
import { yard, keeper, wall, wallSpans, hay } from './pasture/range.ts'
import { bellTower, chalet, crags } from './snow/terrain.ts'
import { ground } from './math.ts'
import { sites, waterY, type Point } from './world.ts'
import { bankSections } from './lake-path.ts'

// Model-space origins after export. The sailing boats pivot on the waterline,
// the pier pivots on the platform. The walkway is offset by 0.02 of its length.
export const waterline = waterY + 0.27
export const pier = { x: sites.dock.x - .56, y: waterline + 1.48, z: sites.dock.z + 15.8, scale: 28 }
export const boathouse = { x: sites.dock.x, y: pier.y - .14, z: pier.z - 7, scale: 9.6 }
export const berths = [
  { name: 'Sailboat', x: sites.dock.x - 5.3, z: 32.3, yaw: .21, scale: 7.5 },
  { name: 'Rowboat', x: sites.dock.x + 4.7, z: 33.1, yaw: .22, scale: 5.9 },
] as const
export const headland = { x: sites.cape.x - 11, z: sites.cape.z - 2.5, y: waterline - .45, yaw: 1.14, scale: 13.6 }
export const ledges = [
  { x: 232.2, z: 52.1, yaw: -.46, scale: 11.4 },
  { x: 228.4, z: 58, yaw: 1.15, scale: 7.5 },
  { x: 231, z: 69.6, yaw: .55, scale: 10.1 },
  { x: 236.5, z: 73.7, yaw: -1.2, scale: 6.4 },
  { x: 226.5, z: 74, yaw: .8, scale: 4.3 },
]

// Keep the historic map markers at the approach to each landmark.
export const oak = { x: sites.oak.x + 3, z: sites.oak.z - 2 }
export const barn = { x: sites.barn.x, z: sites.barn.z - 10 }
export const silo = { x: barn.x + 15, z: barn.z - 1 }
export const gate = { ...sites.gate, halfWidth: 17.8, lintel: ground(sites.gate.x, sites.gate.z) + 22 }
export const gatePosts = [-1, 1].map((sign) => ({ x: gate.x, z: gate.z + sign * gate.halfWidth }))

// Vertical prisms, optionally rounded. A suspended lintel allows walking below
// it but blocks the vertical column needed for takeoff and landing.
export type Solid = Point & {
  kind: 'tower' | 'sails' | 'wall' | 'eaves' | 'rail' | 'lantern' |
    'farmhouse' | 'hay' | 'fence' | 'shepherd' | 'visitors' | 'boathouse' | 'rock' | 'oak' | 'gate' | 'lintel' | 'barn' | 'silo' |
    'chalet' | 'belfry' | 'crag' | 'cherry' | 'teaHouse' | 'quay' | 'clock' | 'lighthouse' | 'town'
  yaw: number
  halfX: number
  halfZ: number
  radius: number
  top: number
  bottom?: number
}
function round(kind: Solid['kind'], p: Point, radius: number, top: number): Solid {
  return { kind, x: p.x, z: p.z, radius, top, halfX: 0, halfZ: 0, yaw: 0 }
}
function rect(kind: Solid['kind'], p: Point, halfX: number, halfZ: number, top: number): Solid {
  return { ...round(kind, p, 0, top), halfX, halfZ }
}
export const eastSolids: Solid[] = [
  round('cherry', oldCherry, 5.7, ground(oldCherry.x, oldCherry.z) + 38),
  ...lanternTrees.map(([x, z, h]) => round('cherry', { x, z }, h * .086, ground(x, z) + h * 1.25)),
  rect('teaHouse', teaHouse, 9, 6.8, ground(teaHouse.x, teaHouse.z) + 12.8),
  ...[-1, 1].map(side => rect('rail', { x: red.x, z: red.z + side * bridgeZ }, halfSpan, .41, 4.5)),
  rect('quay', mooring, 10.3, 9.9, waterY + 4.2),
  ...fleet.map(b => round('quay', b, b.size * .58, waterY + 1.1 + b.size * (b.name === 'Sailboat' ? 1.18 : .42))),
  ...stacks.map(([x, z, r]) => round('rock', { x, z }, r * .66, waterY + r + 1)),
  round('clock', clockTower, 6.9, ground(clockTower.x, clockTower.z) + 31),
  round('lighthouse', lightHouse, 7.1, ground(lightHouse.x, lightHouse.z) + 35.4),
  ...houses.map(p => ({ ...rect('town', p, p.width / 2, p.depth / 2, ground(p.x, p.z) + p.height + 2.6), yaw: p.yaw })),
]
export const regionSolids: Solid[] = [
  rect('chalet', chalet, 8.2, 6.4, ground(chalet.x, chalet.z) + 13),
  round('belfry', bellTower, 5.6, ground(bellTower.x, bellTower.z) + 21),
  ...crags.map(([x,z,r,h]) => round('crag', { x, z }, r, ground(x,z) + h + 1)),
  { ...rect('farmhouse', yard, 9.15 * yard.scale, 6.32 * yard.scale, ground(yard.x, yard.z) + 10.3 * yard.scale), yaw: yard.yaw },
  rect('hay', hay, 6.7 * yard.scale, 5.65 * yard.scale, ground(hay.x, hay.z) + 7 * yard.scale),
  ...wallSpans.map(([left, right]) => rect('fence', {
    x: wall.x + (left + right) * .5 * yard.scale, z: wall.z,
  }, (right - left) * .5 * yard.scale + .16, .36, ground(wall.x, wall.z) + 7.4 * yard.scale)),
  round('shepherd', keeper, .68, ground(keeper.x, keeper.z) + 1.74),
  ...bankSections.map(p => ({
    ...rect('visitors', p, p.half + .15, 1.95, ground(p.x, p.z) + 2.35), yaw: p.yaw,
  })),
  rect('boathouse', boathouse, .34 * boathouse.scale, .5 * boathouse.scale, boathouse.y + .95 * boathouse.scale),
  rect('eaves', boathouse, .421 * boathouse.scale, .5 * boathouse.scale, boathouse.y + .56 * boathouse.scale),
  round('rock', headland, headland.scale * .59, headland.y + .88 * headland.scale),
  ...ledges.map((p) => round('rock', p, p.scale * .55, waterline - .31 + .253 * p.scale)),
  round('oak', oak, 5.6, ground(oak.x, oak.z) + 30),
  ...gatePosts.map((p) => round('gate', p, 2.2, gate.lintel + 4)),
  { ...rect('lintel', gate, 1.4, gate.halfWidth, gate.lintel + 3), bottom: gate.lintel },
  rect('barn', barn, 8.5, 8, ground(barn.x, barn.z) + 18.6),
  rect('eaves', barn, 10.7, 9.45, ground(barn.x, barn.z) + 10.1),
  round('silo', silo, 4.5, ground(silo.x, silo.z) + 18.3),
]
