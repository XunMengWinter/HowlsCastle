import * as T from 'three'
import { ground, random, sin, cos, tau, v } from '../math'
import { bloom, Craft } from './craft'
import { level } from './water'
import type { Atmos } from '../sky'

const blue = 0x304b60,
  cream = 0xffefc4,
  red = 0xb74532,
  copper = 0xb47942,
  timber = 0x794933

// Pictograms face both approaches and point along the connecting path.
export function trailBoards(root: T.Group) {
  const k = new Craft()
  for (const [x, z, yaw, flower] of [
    [136, -93, 0.51, 1],
    [183, -27, 1.81, 1],
    [319, -99, 0.08, 0],
    [296, 96, -0.18, 0],
    [457, 69, -0.8, 0],
  ]) {
    k.at(x, ground(x, z), z, yaw)
    k.box(timber, 0, 2, 0, 0.39, 5.6, 0.45)
    k.piece('spire', copper, 0, 5.47, 0, 0.88, 0.88, 0.88)
    k.box(cream, 0, 3.76, 0, 4.81, 2.06, 0.31)
    for (const side of [-1, 1]) {
      k.box(flower ? 0x993f54 : 0x225873, 0, 3.76, side * 0.17, 4.56, 1.81, 0.12)
      for (const dir of [-1, 1]) k.box(cream, 1.42, 3.77 + dir * 0.25, side * 0.29, 0.97, 0.16, 0.1, -dir * 0.62)
      if (flower) {
        for (let i = 0; i < 5; i++) {
          const a = (i * tau) / 5
          k.piece('ball', 0xffd5da, -0.76 + 0.43 * sin(a), 3.8 + 0.43 * cos(a), side * 0.29, 0.58, 0.68, 0.13, -a)
        }
        k.piece('ball', 0xffbe4a, -0.76, 3.8, side * 0.37, 0.42, 0.42, 0.14)
      } else {
        k.box(cream, -0.62, 3.28, side * 0.28, 1.91, 0.28, 0.14)
        k.box(cream, -0.68, 3.98, side * 0.28, 0.12, 1.17, 0.15)
        k.piece('spire', cream, -1.03, 4, side * 0.28, 0.54, 1.03, 0.15)
        k.piece('spire', cream, -0.27, 3.88, side * 0.28, 0.49, 0.8, 0.15)
      }
    }
  }
  k.bake(root, 'Wayfinding')
}

function merchant(k: Craft, x: number, y: number, z: number, yaw: number, coat: number, fishing = false) {
  const skin = 0xe8a673
  k.at(x, y, z, yaw)
  for (const side of [-1, 1]) {
    k.piece('pole', blue, side * 0.13, 0.39, 0, 0.19, 0.73, 0.23)
    k.piece('stone', 0x4b3228, side * 0.13, 0.13, 0.08, 0.25, 0.25, 0.38)
    k.rod(coat, v(side * 0.29, 1.37, 0), v(side * 0.38, 1.05, 0.12), 0.18)
    k.rod(cream, v(side * 0.38, 1.05, 0.12), v(side * 0.19, 1.14, 0.37), 0.14)
    k.piece('ball', skin, side * 0.19, 1.14, 0.37, 0.168, 0.16, 0.16)
  }
  k.piece('drum', coat, 0, 1.08, 0, 0.67, 0.76, 0.48)
  k.piece('ball', cream, 0, 1.46, 0, 0.55, 0.18, 0.5)
  k.piece('ball', skin, 0, 1.72, 0.02, 0.46, 0.55, 0.48)
  k.piece('pole', 0x533432, 0, 1.87, -0.01, 0.51, 0.22, 0.47)
  k.piece('pole', 0xf1be6b, 0, 1.98, 0, 0.93, 0.062, 0.82)
  k.piece('drum', 0xe3a856, 0, 2.093, 0, 0.54, 0.23, 0.56)
  k.piece('pole', coat, 0, 2.024, 0, 0.54, 0.064, 0.57)
  for (const side of [-1, 1]) k.piece('ball', 0x462b20, side * 0.098, 1.74, 0.236, 0.04, 0.06, 0.049)
  if (fishing) {
    k.rod(timber, v(-0.08, 0.93, 0.09), v(0.32, 3.11, 3.52), 0.061)
    k.rod(0xabc2be, v(0.32, 3.11, 3.52), v(0.32, -1.9, 3.94), 0.017)
    k.piece('ball', red, 0.32, -1.72, 3.94, 0.25, 0.33, 0.25)
  }
}

export function waterfrontLife(root: T.Group) {
  const k = new Craft(),
    rand = random(1932)
  // Outside the walking line, next to the market frontage or on the jetty.
  merchant(k, 421, ground(421, -52), -52, -0.56, blue)
  merchant(k, 440, ground(440, -47), -47, -0.64, red)
  merchant(k, 384, ground(384, 53), 53, 1.7, 0x527551)
  merchant(k, 443, ground(443, 108), 108, Math.PI, 0x527551)
  merchant(k, 488, level + 1.96, 2.61, 1.57, blue, true)
  merchant(k, 478, level + 1.96, 10.45, 0.02, red, true)
  const lamps: T.Sprite[] = []
  for (const [x, z] of [
    [378, -53],
    [396, -26],
    [428, -75],
    [390, 3],
    [383, 40],
    [436, 48],
    [385, 79],
    [460, -30],
    [423, 86],
    [492, 114],
  ]) {
    const y = ground(x, z)
    k.at(x, y, z)
    k.piece('pole', blue, 0, 0.81, 0, 0.61, 1.84, 0.61)
    k.piece('pole', blue, 0, 3.09, 0, 0.25, 5.92, 0.25)
    for (const h of [1.67, 4.61]) k.piece('pole', copper, 0, h, 0, 0.48, 0.26, 0.48)
    for (const side of [-1, 1]) {
      k.rod(blue, v(0, 4.41, 0), v(side * 1.26, 5.11, 0), 0.19)
      k.piece('drum', blue, side * 1.26, 5.18, 0, 1.21, 0.27, 1.21)
      k.piece('light', 0xffde8d, side * 1.26, 5.76, 0, 0.89, 1.34, 0.89)
      k.piece('spire', blue, side * 1.26, 6.61, 0, 1.22, 0.72, 1.22)
      const glow = bloom(0xffb34e, 7.83, x + side * 1.26, y + 5.76, z)
      lamps.push(glow)
      root.add(glow)
    }
  }
  for (const [x, z, c] of [
    [363, 17, red],
    [390, 32, 0x1a796e],
    [365, 38, 0x1a796e],
    [450, -41, red],
    [400, 120, red],
  ]) {
    k.at(x, ground(x, z), z)
    k.piece('pole', timber, 0, 1.73, 0, 0.17, 3.87, 0.17)
    k.piece('pole', cream, 0, 1.06, 0, 2.42, 0.21, 2.42)
    for (let i = 0; i < 8; i++) {
      const a = (i * tau) / 8
      const color = i % 2 ? cream : c
      k.box(color, 1.45 * sin(a), 3.48, 1.45 * cos(a), 1.56, 0.14, 2.93, 0, a, 0.29)
      k.box(color, 2.78 * sin(a), 2.88, 2.78 * cos(a), 2.31, 0.48, 0.16, 0, a)
    }
    k.piece('spire', c, 0, 3.78, 0, 4.32, 0.86, 4.32)
    for (let i = 0; i < 4; i++) {
      const a = (i * tau) / 4
      const cx = cos(a) * 1.64,
        cz = sin(a) * 1.64
      k.piece('pole', timber, cx, 0.34, cz, 0.59, 0.69, 0.59)
      k.piece('pole', cream, cx, 0.68, cz, 0.88, 0.13, 0.88)
    }
  }
  for (let i = 0; i < 65; i++) {
    const x = 355 + rand() * 120,
      z = -96 + rand() * 190
    if (i % 3 && z < 74) continue
    const u = x < 365 || Math.pow(x - 390, 2) + Math.pow(z + 18, 2) < 55
    if (!u) continue
    k.at(x, ground(x, z), z)
    k.piece('drum', 0xb75236, 0, 0.49, 0, 1.66, 1.19, 1.66)
    k.piece('stone', 0x397051, 0, 1.23, 0, 1.96, 1.14, 1.71)
    for (let j = 0; j < 8; j++)
      k.piece(
        'ball',
        j % 2 ? 0xffceb1 : 0xcf4142,
        rand() * 1.29 - 0.64,
        1.51 + rand() * 0.35,
        rand() * 1.29 - 0.64,
        0.41,
        0.34,
        0.4,
      )
  }
  const light = k.bake(root, 'QuaysideLife')
  return (env: Atmos) => {
    light(env.night, env.sunset)
    for (const lamp of lamps) lamp.material.opacity = env.night * 0.92 + env.sunset * 0.39
  }
}
