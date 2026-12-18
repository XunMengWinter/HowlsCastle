import { gateRoad, places, strand } from '../east/trails.ts'
import { crest, crestTrail, waterMeadow } from '../pasture/range.ts'
import { stations } from '../snow/terrain.ts'
import { distance, loop, sites, type Point } from '../world.ts'

// The same surveyed points drive the pilot, camera, illustrated route and tests.
// Angle is the bearing of the camera from the castle, clockwise from east.
// The last two numbers are horizontal distance and height above the feet.
export type Shot = readonly [degrees: number, range: number, height: number]
export type Waypoint = Point & {
  stop?: string
  altitude: number
  shot: Shot
  hold: number
  speed: number
  cue?: 'noon' | 'lamp' | 'snow' | 'clear' | 'evening' | 'stars' | 'morning'
}

function walk(p: Point, shot: Shot, hold = 0, speed = 2.46, cue?: Waypoint['cue']): Waypoint {
  return { x: p.x, z: p.z, altitude: 0, shot, hold, speed, cue }
}
function fly(x: number, z: number, altitude: number, shot: Shot, speed = 10, cue?: Waypoint['cue']): Waypoint {
  return { x, z, altitude, shot, hold: 0, speed, cue }
}

function stop(name: string, point: Waypoint): Waypoint {
  return { ...point, stop: name }
}

export const start = walk(loop[0], [53, 39, 6])
export const chapters = [
  {
    name: '风车草原',
    detail: '风车村 · 石桥',
    primary: '风车村',
    via: [
      walk(loop[4], [66, 38, 7]),
      walk(loop[7], [89, 39, 9]),
      walk(loop[10], [106, 42, 12]),
      stop('风车村', walk(loop[12], [106, 46, 14])),
      walk(loop[13], [92, 44, 20]),
      walk(loop[14], [66, 43, 9]),
      stop('石桥', walk(sites.bridge, [92, 47, 5], 0, 2.12)),
      walk(loop[16], [136, 42, 15]),
    ],
  },
  {
    name: '水晶湖泊',
    detail: '蓝顶码头 · 花湖',
    primary: '蓝顶码头',
    via: [
      stop('蓝顶码头', fly(205, 9, 23, [203, 57, 35], 7, 'noon')),
      fly(220, 38, 24, [247, 60, 47], 8),
      fly(215, 68, 19, [278, 65, 40], 6),
      stop('花湖', fly(185, 88, 20, [312, 64, 22], 7)),
      fly(145, 76, 35, [348, 56, 13]),
      fly(104, 45, 44, [12, 64, 16], 12),
      fly(54, 20, 44, [47, 62, 23], 12),
      fly(17, -6, 26, [82, 54, 21], 10),
      fly(waterMeadow.x, waterMeadow.z, 12, [114, 50, 10], 7),
    ],
  },
  {
    name: '山脊牧场',
    detail: '羊铃草地 · 山脊',
    primary: '牧场山脊',
    via: [
      stop('羊铃草地', walk(waterMeadow, [121, 47, 4], 4)),
      walk(crestTrail[4], [129, 50, 3], 0, 1.96),
      walk(crestTrail[5], [108, 54, 5], 0, 1.98),
      walk(crestTrail[6], [87, 61, 5]),
      walk(crestTrail[7], [66, 72, 4]),
      stop('牧场山脊', walk(crest, [75, 79, 2], 5, 2)),
    ],
  },
  {
    name: '北境雪山',
    detail: '雪松驿站 · 冰镜湖 · 风铃峰',
    primary: '风铃峰',
    via: [
      fly(-25, -135, 24, [89, 53, 10], 8),
      stop('雪松驿站', fly(8, -190, 27, [107, 53, 19], 10, 'snow')),
      fly(7, -235, 26, [128, 58, 28], 10),
      stop('冰镜湖', fly(17, -269, 23, [110, 57, 46], 7, 'clear')),
      fly(-10, -307, 26, [86, 53, 38], 9),
      fly(-3, -347, 31, [70, 53, 13], 8),
      fly(19, -382, 23, [88, 59, 12], 8),
      stop('风铃峰', fly(stations.summit.x, stations.summit.z, 16, [119, 54, 14], 5)),
      fly(59, -402, 21, [156, 59, 16], 6),
      fly(89, -367, 31, [182, 64, 15], 9),
      fly(86, -303, 35, [224, 60, 21], 13),
      fly(87, -242, 40, [248, 61, 23], 13),
      fly(76, -193, 41, [267, 59, 20], 12),
      fly(89, -139, 36, [247, 56, 17], 11),
      fly(128, -109, 27, [212, 50, 15], 10),
      fly(gateRoad[2].x, gateRoad[2].z, 13, [179, 44, 13], 8),
    ],
  },
  {
    name: '樱花谷',
    detail: '樱花隧道 · 朱红木桥 · 千年樱',
    primary: '朱红木桥',
    via: [
      walk(gateRoad[2], [178, 38, 11]),
      stop('樱花隧道', walk(places.tunnel, [182, 38, 7], 2, 2.05)),
      walk(gateRoad[4], [175, 38, 5]),
      walk(gateRoad[5], [154, 39, 3]),
      stop('朱红木桥', walk(places.crimson, [96, 56, 5], 5, 1.93)),
      walk({ x: 283, z: -112 }, [72, 42, 42], 0, 2.15),
      walk(gateRoad[7], [41, 36, 49], 0, 2.15),
      walk(gateRoad[8], [28, 40, 21]),
      stop('千年樱', walk(places.ancient, [84, 52, 8], 4, 2.1)),
    ],
  },
  {
    name: '海边小镇',
    detail: '钟楼广场 · 白帆港',
    primary: '钟楼广场',
    via: [
      walk(strand[1], [123, 41, 9]),
      walk(strand[2], [192, 41, 16]),
      walk(strand[3], [225, 46, 23]),
      stop('钟楼广场', walk(places.piazza, [254, 46, 27], 2)),
      walk(strand[5], [302, 52, 38], 0, 2.4, 'evening'),
      walk(strand[6], [355, 59, 23]),
      stop('白帆港', walk(places.port, [30, 91, 18], 4, 2.2)),
    ],
  },
  {
    name: '海岬落日',
    detail: '望潮灯塔 · 白帆回灯',
    primary: '望潮灯塔',
    via: [
      walk(strand[8], [18, 59, 14]),
      walk(strand[9], [328, 51, 13]),
      walk(strand[10], [284, 56, 11]),
      walk(strand[11], [248, 62, 9]),
      stop('望潮灯塔', walk(places.beacon, [260, 71, 9], 15, 1.93, 'lamp')),
    ],
  },
  {
    name: '月下归航',
    detail: '沿海振翅 · 白石岬',
    primary: '白石岬',
    via: [
      stop('海滨夜航', fly(520, 151, 24, [288, 57, 12], 7, 'stars')),
      fly(488, 181, 32, [345, 62, 19], 9),
      fly(424, 164, 35, [28, 53, 18], 12),
      fly(353, 124, 35, [45, 57, 23], 13),
      fly(294, 95, 34, [62, 56, 22], 11),
      stop('白石岬', fly(256, 82, 26, [130, 53, 26], 8)),
      fly(loop[21].x, loop[21].z, 13, [185, 44, 16], 7),
    ],
  },
  {
    name: '迷雾森林',
    detail: '古树庭院 · 萤火林口',
    primary: '萤火林口',
    via: [
      walk(loop[21], [175, 38, 17]),
      walk(loop[22], [131, 31, 10]),
      walk(loop[23], [107, 37, 9]),
      stop('古树庭院', walk(loop[24], [143, 35, 8], 3, 2.06)),
      walk(loop[25], [176, 34, 7]),
      stop('萤火林口', walk(loop[26], [178, 40, 7], 4, 2.13)),
    ],
  },
  {
    name: '金色麦田',
    detail: '红谷仓 · 稻草人坡',
    primary: '红谷仓',
    via: [
      walk(loop[27], [130, 42, 9], 0, 2.52, 'morning'),
      stop('红谷仓', walk(loop[28], [104, 42, 10])),
      walk(loop[29], [139, 45, 7]),
      walk(loop[30], [163, 44, 5]),
      stop('稻草人坡', walk(loop[31], [196, 41, 12])),
      walk(loop[32], [164, 43, 17]),
      walk(loop[33], [127, 44, 13]),
      walk({ x: -9, z: 14 }, [74, 41, 7]),
      start,
    ],
  },
]

function plan() {
  let hour = 0,
    weather = 0
  return chapters.flatMap(({ via }, chapter) =>
    via.map((to) => {
      if (to.cue === 'morning') hour = 0
      if (to.cue === 'noon') hour = 1
      if (to.cue === 'evening') hour = 2
      if (to.cue === 'stars') hour = 3
      if (to.cue === 'snow') weather = 3
      if (to.cue === 'clear') weather = 0
      return { to, chapter, hour, weather }
    }),
  )
}
export const course = plan()
export const destinations = chapters.map(({ primary }, chapter) => {
  const list = course.flatMap(({ to, chapter: i }, index) =>
    i === chapter && to.stop ? [{ index, name: to.stop, point: to }] : [],
  )
  return { list, main: list.find((p) => p.name === primary)! }
})
export const origin = (index: number) => (index ? course[index - 1].to : start)
let length = 0
export const sections = course.map(({ to }, i) => {
  const metres = distance(origin(i), to)
  const offset = length
  length += metres
  return { metres, offset }
})
export const total = length
