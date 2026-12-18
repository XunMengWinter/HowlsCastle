import type { Point } from '../world.ts'
import { brookTrail } from '../pasture/range.ts'

// World coordinates are shared by the chart, collision proxies, scenery and
// the six tripods. The western edge and the four-metre survey never move.
export const eastColumns = 88
export const places = {
  tunnel: { x: 202, z: -109, name: '樱花隧道' },
  crimson: { x: 268, z: -112, name: '朱红木桥' },
  ancient: { x: 334, z: -111, name: '千年樱' },
  piazza: { x: 406, z: -48, name: '钟楼广场' },
  port: { x: 452, z: 6, name: '白帆港' },
  beacon: { x: 505, z: 111, name: '望潮灯塔' },
}
export type Place = keyof typeof places
export const books = {
  blossom: {
    name: '樱花谷',
    letter: '春日来信',
    stops: ['tunnel', 'crimson', 'ancient'],
    verse: '风从雪山下来，带了一瓣春天，落在你的肩头。',
  },
  coast: {
    name: '海边小镇',
    letter: '潮汐来信',
    stops: ['piazza', 'port', 'beacon'],
    verse: '潮水带走脚印，灯塔记得回来的船。',
  },
} as const
export type District = keyof typeof books
export const districts = Object.keys(books) as District[]
export const placeIds = Object.keys(places) as Place[]
export const districtOf = (id: Place): District =>
  (books.blossom.stops as readonly Place[]).includes(id) ? 'blossom' : 'coast'
export const visitAt = (p: Point, reach = 14) =>
  p.x < 176 || p.x > 532 || p.z < -140 || p.z > 136
    ? undefined
    : placeIds.find((id) => (p.x - places[id].x) ** 2 + (p.z - places[id].z) ** 2 <= reach * reach)
export const destination = (p: Point | null) => (p ? visitAt(p, 0) : undefined)
export function nextVisit(district: District, seen: Place[]) {
  return books[district].stops.find((id) => !seen.includes(id))
}
export const oldCherry = { x: 337, z: -146 }
export const teaHouse = { x: 314, z: -78 }
export const clockTower = { x: 390, z: -18 }
export const lightHouse = { x: 534, z: 112 }
export const red = places.crimson
export const bridgeZ = 14.7
export const halfSpan = 25
export const gateRoad = [
  brookTrail[5],
  { x: 153, z: -88 },
  { x: 175, z: -103 },
  places.tunnel,
  { x: 229, z: -112 },
  { x: 244, z: -112 },
  red,
  { x: 292, z: -112 },
  { x: 310, z: -112 },
  places.ancient,
]
export const strand = [
  places.ancient,
  { x: 351, z: -109 },
  { x: 370, z: -94 },
  { x: 392, z: -63 },
  places.piazza,
  { x: 428, z: -32 },
  { x: 445, z: -15 },
  places.port,
  { x: 452, z: 29 },
  { x: 457, z: 53 },
  { x: 469, z: 79 },
  { x: 485, z: 99 },
  places.beacon,
]
export const fork = { x: 204, z: 0 }
export const lakeJunction = { x: 241, z: 114 }
export const inletRoad = [fork, { x: 208, z: -28 }, { x: 195, z: -55 }, { x: 173, z: -73 }, gateRoad[1]]
export const capeRoad = [
  strand[10],
  { x: 442, z: 92 },
  { x: 411, z: 98 },
  { x: 375, z: 115 },
  { x: 339, z: 120 },
  { x: 310, z: 111 },
  { x: 284, z: 108 },
  { x: 262, z: 113 },
  lakeJunction,
]
export const townRoad = [
  places.piazza,
  { x: 414, z: -16 },
  { x: 411, z: 10 },
  { x: 405, z: 38 },
  { x: 399, z: 69 },
  capeRoad[2],
]
export const pierWalk = [townRoad[2], { x: 431, z: 9 }, places.port]
export const eastRoads = [gateRoad, strand, inletRoad, capeRoad, townRoad, pierWalk]
export const wayBack = capeRoad[6]
export const backToLake = (p: Point | null) => p?.x === wayBack.x && p.z === wayBack.z
export const touring = (p: Point | null) => !!destination(p) || backToLake(p)
export function easternZone(x: number, z: number): District | undefined {
  if (x >= 150 && x < 368 && z >= -193 && z < -44) return 'blossom'
  if (x >= 368 || (x > 292 && z >= -44)) return 'coast'
  if (x > 292 && z >= -193) return 'blossom'
}

export const lanternTrees = [
  [158, -112, 15],
  [173, -126, 19],
  [192, -132, 22],
  [213, -134, 24],
  [234, -140, 18],
  [196, -87, 19],
  [218, -89, 24],
  [238, -85, 17],
  [180, -45, 15],
  [299, -137, 15],
  [310, -150, 20],
  [310, -93, 17],
  [333, -47, 16],
  [358, -74, 16],
  [366, -126, 21],
] as const

export type Facade = {
  x: number
  z: number
  width: number
  depth: number
  height: number
  yaw: number
  style: number
}
export const houses: Facade[] = [
  // Frame a street on both sides of the clock square, leaving the lower
  // colonnade open towards the quay. Dimensions include the roof overhang.
  [360, -54, 15, 13, 18, 0.35, 0],
  [374, -36, 13, 11, 14, 0.28, 1],
  [374, -9, 15, 12, 19, 0.12, 2],
  [380, 9, 14, 12, 15, 0.2, 3],
  [375, 28, 16, 13, 19, 0.18, 1],
  [373, 46, 14, 13, 14, -0.12, 4],
  [374, 67, 15, 13, 19, -0.24, 2],
  [384, 137, 15, 14, 17, 2.8, 0],
  [403, -95, 15, 12, 16, -0.53, 3],
  [421, -83, 14, 12, 21, -0.56, 0],
  [438, -70, 15, 12, 15, -0.45, 2],
  [454, -56, 15, 12, 18, -0.57, 4],
  [464, -39, 12, 11, 14, -0.78, 1],
  [434, 35, 12, 11, 14, 1.36, 0],
  [427, 56, 13, 13, 18, 1.47, 3],
  [432, 71, 12, 10, 12, 1.49, 1],
  [416, 133, 14, 13, 16, 2.8, 4],
  [438, 121, 13, 11, 13, 2.92, 3],
  [342, 6, 16, 13, 16, 0.53, 4],
  [343, 31, 16, 13, 14, 0.58, 0],
  [345, 57, 12, 11, 17, 0.92, 1],
].map(([x, z, width, depth, height, yaw, style]) => ({ x, z, width, depth, height, yaw, style }))

export const mooring = { x: 482, z: 3 }
export const fleet = [
  { name: 'Sailboat', x: 493, z: -6.4, yaw: -0.33, size: 12.2 },
  { name: 'Rowboat', x: 491, z: 10.3, yaw: 0.31, size: 8.8 },
  { name: 'Sailboat', x: 504, z: 24, yaw: 1.08, size: 14.7 },
  { name: 'Sailboat', x: 526, z: -44, yaw: 2.16, size: 17 },
  { name: 'Sailboat', x: 595, z: 64, yaw: -0.67, size: 20.8 },
  { name: 'Rowboat', x: 524, z: 29, yaw: -0.93, size: 8.2 },
  { name: 'Sailboat', x: 582, z: 138, yaw: 1.44, size: 18 },
] as const
export const stacks = [
  [575, -78, 16],
  [589, -84, 8],
  [568, -63, 10],
  [651, 7, 24],
  [637, 26, 14],
  [609, 163, 15],
  [590, 152, 8],
  [600, 182, 6],
  [552, 89, 7.5],
] as const
