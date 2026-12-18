import * as T from 'three'
import { cos, ground, random, sin, v } from '../math'
import { bridgeY, creek, creekX } from './terrain'
import { bridgeZ, halfSpan, red, teaHouse } from './trails'
import { bloom, Craft } from './craft'
import { orchard } from './grove'
import type { Walker } from '../walk'
import type { Atmos } from '../sky'

const lacquer = 0xb82d21,
  cinnabar = 0xe24b33,
  dark = 0x582322,
  brass = 0xf3bc54,
  tile = 0x36404e
function bridge(k: Craft, root: T.Group) {
  const lights: T.Sprite[] = []
  const n = 48
  const planks = [0xcc7547, 0xd8905e, 0xc57b4c, 0xd58454]
  for (let i = 0; i < n; i++) {
    const left = red.x - halfSpan + (2 * halfSpan * i) / n,
      right = left + (2 * halfSpan) / n
    const y = bridgeY(left),
      end = bridgeY(right),
      roll = Math.atan2(end - y, right - left)
    const x = (left + right) * 0.5,
      m = (y + end) * 0.5
    k.box(planks[i % 4], x, m - 0.155, red.z, Math.hypot(end - y, right - left) - 0.013, 0.31, 30.8, roll)
    for (const side of [-1, 1]) {
      const z = red.z + bridgeZ * side
      k.box(dark, x, m - 0.65, z, 1.16, 1.03, 0.8, roll)
      k.box(lacquer, x, m - 0.33, z + side * 0.54, 1.14, 0.63, 0.72, roll)
      k.box(brass, x, m - 0.19, z + side * 0.928, 1.13, 0.066, 0.085, roll)
      k.box(cinnabar, x, m + 0.87, z, 0.105, 1.54, 0.135)
      for (const dy of [0.28, 0.94, 1.68])
        k.box(lacquer, x, m + dy, z, 1.13, dy === 1.68 ? 0.29 : 0.19, 0.32, roll)
      k.box(0xff9557, x, m + 1.856, z, 1.13, 0.075, 0.38, roll)
      if (i % 3 === 0) {
        k.box(cinnabar, left, y + 0.93, z, 0.44, 2.34, 0.47)
        k.box(tile, left, y + 2.11, z, 0.65, 0.16, 0.67)
        k.piece('ball', brass, left, y + 2.33, z, 0.43, 0.42, 0.43)
      }
      if (i % 12 === 0 && i !== 24) {
        k.box(dark, left, y + 2.52, z, 0.28, 1.34, 0.28)
        k.piece('light', 0xffb453, left, y + 3.44, z, 1.05, 1.43, 1.05)
        k.box(tile, left, y + 4.21, z, 1.01, 0.16, 1.01)
        k.piece('spire', tile, left, y + 4.54, z, 1.65, 0.58, 1.65)
        const light = bloom(0xff913c, 6, left, y + 3.44, z)
        root.add(light)
        lights.push(light)
      }
      if (i % 8 === 0) k.box(dark, left, y - 1.09, z, 0.76, 1.28, 0.83)
    }
  }
  for (const side of [-1, 1]) {
    const x = red.x + halfSpan * side
    for (const dir of [-1, 1]) {
      const z = red.z + bridgeZ * dir
      k.box(lacquer, x, bridgeY(x) + 1, z, 0.68, 2.52, 0.68)
      k.piece('ball', brass, x, bridgeY(x) + 2.38, z, 0.62, 0.53, 0.62)
      k.piece('pole', dark, red.x + side * 12, -3.49, z, 1.58, 6, 1.58)
      k.piece('pole', tile, red.x + side * 12, -4.32, z, 2.4, 1.75, 2.4)
      k.rod(lacquer, v(red.x + side * 12, -3, z), v(red.x + side * 4, -0.35, z), 0.66, true)
    }
    k.box(dark, red.x + side * 12, -1, red.z, 0.84, 0.84, 30.4)
  }
  return lights
}

function house(k: Craft) {
  const { x, z } = teaHouse
  k.at(x, ground(x, z), z, Math.PI)
  const tea = 0x74402f
  k.box(0x574441, 0, -0.39, 0, 15.3, 1.95, 10.2)
  k.box(0xffe2b1, 0, 3.4, 0, 14.16, 6, 9.75)
  k.box(tea, 0, 0.49, 0, 16, 0.34, 12.8)
  for (const s of [-1, 1]) {
    for (let j = -3; j <= 3; j++) k.box(tea, j * 2.33, 3.6, 4.99 * s, 0.27, 6.42, 0.29)
    for (const y of [1.02, 5.47, 6.45]) k.box(tea, 0, y, s * 5.03, 15.55, 0.29, 0.28)
    for (const u of [-1, 1]) {
      k.piece('pane', 0xffdc8e, u * 4.36, 3.29, s * 4.93, 3.7, 3.58, 0.18)
      for (let i = -2; i <= 2; i++) {
        k.box(tea, u * 4.36 + 0.71 * i, 3.31, s * 5.14, 0.083, 3.75, 0.12)
        k.box(tea, u * 4.36, 3.31 + i * 0.69, s * 5.15, 3.67, 0.094, 0.12)
      }
    }
    // A gently swept tile roof. The fascia is visible from both riverbanks.
    for (let j = -12; j <= 12; j++) {
      const x = j * 0.699,
        y = 7.93 + 0.7 * (j / 12) ** 6
      k.box(0x743a33, x, y - 0.28, s * 3.27, 0.78, 0.51, 7.5, 0, 0, s * 0.492)
      k.box(j % 2 ? 0x42576a : tile, x, y, s * 3.27, 0.759, 0.29, 7.61, 0, 0, s * 0.492)
      k.piece('pole', 0x536776, x, y + 0.144, s * 3.27, 0.22, 7.72, 0.22, 0, 0, Math.PI / 2 + s * 0.492)
    }
    for (let j = 0; j < 15; j++) {
      k.box(j % 2 ? 0xad603f : tea, 7.15 * s, 3.44, j * 0.62 - 4.4, 0.17, 5.62, 0.59)
    }
    k.box(tea, 7.15 * s, 7.54, 0, 0.35, 3.14, 3.6)
    for (const x of [-6.6, 6.6]) {
      k.piece('light', 0xff573b, x, 4.65, s * 5.91, 1.22, 1.97, 1.22)
      for (const y of [3.71, 5.62]) k.piece('pole', tile, x, y, s * 5.91, 0.79, 0.21, 0.79)
    }
  }
  k.box(tile, 0, 9.96, 0, 18.34, 0.55, 0.81)
  k.box(0x372b2b, 0, 2.89, 5.04, 3.67, 4.43, 0.26)
  for (let i = -1; i <= 1; i++) k.box(0x4a6474, i * 1.26, 4.39, 5.39, 1.21, 2.05, 0.1)
  k.piece('halo', 0xffe0b1, 0, 4.54, 5.47, 0.73, 0.092, 0.73, 0, 0, Math.PI / 2)
  k.box(0x77695a, -4.86, 9.23, -0.73, 1.3, 5.4, 1.2)
  k.box(0x514740, -4.86, 11.98, -0.73, 1.74, 0.38, 1.78)
  k.at()
}

export function valley(root: T.Group) {
  const kit = new Craft(),
    rand = random(581)
  const orchardAnimation = orchard(root)
  const lamps = bridge(kit, root)
  house(kit)
  for (let i = 0; i < 166; i++) {
    const z = -176 + rand() * 118,
      x = creekX(z) + (i % 2 ? -1 : 1) * (10 + rand() * 10)
    if (Math.abs(z - red.z) < 18 || creek(x, z) < -2.9) continue
    const r = 0.23 + rand() * 1.56
    kit.piece(
      'stone',
      i % 3 ? 0x797680 : 0xa6958b,
      x,
      ground(x, z) - 0.18,
      z,
      r * 1.67,
      r,
      r * 1.15,
      0.36 * rand(),
      i,
    )
    if (i % 4 === 0)
      for (let n = 0; n < 5; n++) {
        const pos = x + rand() * 0.82,
          h = rand() * 1.29 + 0.34
        kit.piece('spire', 0x86a137, pos, ground(pos, z) + h * 0.3, z, 0.15, h, 0.2, rand() * 0.65 - 0.37)
      }
  }
  const lights = kit.bake(root, 'PetalBridge')
  const sparks = new T.BufferGeometry()
  const points = new T.BufferAttribute(new Float32Array(214 * 3), 3)
  sparks.setAttribute('position', points)
  const insects = new T.Points(
    sparks,
    new T.PointsMaterial({
      color: 0xffef76,
      transparent: true,
      depthWrite: false,
      size: 0.24,
      blending: T.AdditiveBlending,
    }),
  )
  insects.frustumCulled = false
  root.add(insects)
  const bugs = Array.from({ length: points.count }, () => {
    const x = 170 + rand() * 186,
      z = -151 + rand() * 81
    return { x, z, y: ground(x, z) + 1.96 + rand() * 4.84 }
  })
  return {
    land: orchardAnimation.land,
    update(t: number, dt: number, w: Walker, env: Atmos, eye: T.Vector3) {
      lights(env.night, env.sunset)
      orchardAnimation.update(t, dt, w, env, eye)
      for (const lamp of lamps) lamp.material.opacity = 0.94 * env.night + 0.35 * env.sunset
      insects.visible = env.night + env.sunset > 0.1
      if (insects.visible) {
        insects.material.opacity = env.night + 0.33 * env.sunset
        bugs.forEach(({ x, y, z }, i) =>
          points.setXYZ(
            i,
            x + 1.55 * cos(t * 0.46 + i * 3),
            y + 0.95 * sin(t * 1.22 + i),
            z + 2.82 * cos(i + t * 0.52),
          ),
        )
        points.needsUpdate = true
      }
    },
  }
}
