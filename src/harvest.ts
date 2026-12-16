import * as T from 'three'
import { barn, silo } from './landmarks'
import { boxes, distance, field, roadDistance, sites } from './world'
import { cos, ground, random, sin, tau } from './math'
import type { Add } from './planting'

const cream = 0xffedc7, wood = 0x77452b, dark = 0x38252b

function granary(add: Add) {
  const { x, z } = barn, y = ground(x, z)
  const beam = (color: number, dx: number, dy: number, dz: number, w: number, h: number, d: number, a = 0) =>
    add('box', color, x + dx, y + dy, z + dz, w, h, d, a)
  beam(0x97503c, 0, 4.1, 0, 16.5, 10, 15)
  beam(0x914233, 0, 8.96, 0, 11.73, 11.73, 14.96, Math.PI / 4)
  beam(0x73615a, 0, -.63, 0, 17, 2.33, 15.5)
  const reds = [0xb53327, 0xa83024, 0xc2412f, 0xb83a2c]
  for (const s of [-1, 1]) {
    const roof = -s * Math.PI / 4
    for (let i = 0; i < 24; i++) {
      const dx = (i - 11.5) * .68, h = 16.86 - Math.abs(dx)
      beam(reds[i % 4], dx, h / 2 + .28, s * 7.52, .634, h - .4, .18)
      beam(reds[(i * 3) % 4], s * 8.23, 4.7, (i - 11.5) * .62, .22, 8.45, .57)
    }
    for (let i = 0; i < 14; i++) {
      beam(i % 2 ? 0x814040 : 0x70363c, s * 4.92, 13.17, i * 1.31 - 8.51, 14.62, .69, 1.35, roof)
      beam(0x512e30, s * 4.92, 13.49, i * 1.31 - 8.01, 14.72, .13, .07, roof)
    }
    for (const side of [-1, 1]) {
      beam(cream, side * 4.95, 13.08, s * 9.22, 14.73, .72, .32, -side * Math.PI / 4)
      beam(cream, side * 8.06, 4.66, s * 7.58, .57, 8.82, .48)
      beam(cream, side * 3.29, 3.77, s * 7.81, .31, 7.64, .29)
      beam(0x442930, side * 5.75, 4.65, s * 7.7, 2.82, 3.52, .18)
      add('window', 0xffbe69, x + side * 5.75, y + 4.65, z + s * 7.83, 2.42, 3.12, .17)
      beam(wood, side * 5.75, 4.65, s * 7.94, .17, 3.12, .19)
      beam(wood, side * 5.75, 4.65, s * 7.94, 2.42, .17, .19)
    }
    beam(cream, 0, 8.91, s * 7.7, 17.2, .46, .32)
    beam(cream, 0, 7.39, s * 7.84, 7.14, .38, .37)
    beam(0x70402e, 0, 3.63, s * 7.75, 6.42, 7.21, .26)
    for (let i = 0; i < 9; i++) beam(0x563628, (i - 4) * .7, 3.6, s * 7.91, .051, 7, .09)
    for (const dir of [-1, 1]) beam(cream, 0, 3.78, s * (8.03 + .014 * dir), .36, 9.15, .23, dir * .75)
    beam(0x492e2f, 0, 11.89, s * 7.68, 3.41, 3.41, .22)
    for (let i = 0; i < 6; i++) beam(0x94523b, 0, 10.52 + i * .52, s * 7.84, 2.86, .35, .22)
    beam(cream, s * 8.37, 8.52, 0, .44, .44, 16)
    for (const dz of [-6.7, 0, 6.7]) beam(cream, s * 8.38, 4.43, dz, .28, 8.22, .35)
    for (const dz of [-3.33, 3.33]) {
      add('box', 0xe4bf87, x + s * 8.4, y + 4.49, z + dz, .27, 9.42, .32, 0, 0, Math.sign(dz) * .68)
    }
  }
  beam(0xe3b679, 0, 18.25, 0, .88, .52, 18.8)
  const h = ground(silo.x, silo.z)
  add('drum', 0xc1b6a1, silo.x, h + 6.63, silo.z, 4, 15, 4)
  for (let i = 0; i <= 7; i++) {
    add('hoop', 0x785540, silo.x, h + .5 + 1.91 * i, silo.z, 4.04, 4.04, 4.04, 0, 0, Math.PI / 2)
  }
  add('cone', 0xa73524, silo.x, h + 16, silo.z, 4.42, 4.16, 4.42)
  for (const sign of [-1, 1]) add('post', dark, silo.x + sign * .69, h + 7, silo.z + 4.08, .11, 14.4, .11)
  for (let j = 0; j < 16; j++) add('box', wood, silo.x, h + 1.15 + .81 * j, silo.z + 4.16, 1.44, .12, .18)
}

export function harvest(root: T.Group, add: Add) {
  const rand = random(331)
  granary(add)
  for (let i = 0; i < 16100; i++) {
    const x = -52 + 155 * rand(), z = 103 + 131 * rand()
    if (!field(x, z) || roadDistance(x, z) < 3 || distance({ x, z }, boxes.wheat) < 2.6 ||
      (Math.abs(x - barn.x) < 10 && Math.abs(z - barn.z) < 10.5) || distance({ x, z }, silo) < 5.1) continue
    const h = 1.04 + .8 * rand(), y = ground(x, z)
    const bent = Math.abs(z - 168 - (x - 18) * .31) < 2.6 && x > 16 && x < 34
    const plot = Math.floor((x + 53) / 39) + Math.floor((z - 102) / 33) * 2
    const color = [0xffcc58, 0xf8b640, 0xf3a23b, 0xffd76c, 0xffc352][plot % 5]
    add('stalk', bent ? 0xffec96 : color, x, y + (bent ? .23 : h / 2), z, 1.18, h, 1.18,
      bent ? 1.27 : rand() * .12, bent ? -.3 : rand() * tau)
  }
  function bale(x: number, z: number, lift = 0) {
    const y = ground(x,z) + 1.43 + lift
    add('drum', 0xe8ae47, x, y, z, 1.63, 3.74, 1.63, Math.PI / 2)
    for (const dx of [-1.13, 1.13]) add('hoop', 0x84512f, x + dx, y, z, 1.65, 1.65, 1.65, 0, Math.PI / 2)
    for (const r of [.52, 1, 1.47]) {
      for (const s of [-1, 1]) add('hoop', 0xc1842e, x + s * 1.87, y, z, r, r, r, 0, Math.PI / 2)
    }
  }
  for (let i = 0; i < 25; i++) {
    const x = rand() * 133 - 42, z = 111 + rand() * 110
    if (roadDistance(x, z) < 8 || distance({ x, z }, boxes.wheat) < 10 ||
      distance({ x, z }, barn) < 20 || distance({ x, z }, silo) < 9) continue
    bale(x, z)
  }
  bale(33.3, 181)
  bale(33.3, 184.4)
  bale(33.3, 182.7, 2.7)

  const { x, z } = sites.scarecrow, h = ground(x, z)
  add('post', wood, x, h + 4.2, z, .36, 10, .36)
  add('box', wood, x, h + 6, z, 9, .35, .42)
  add('cone', 0x427081, x, h + 5.35, z, 1.95, 4.7, 1.65)
  add('stone', 0xffd089, x, h + 8, z, 1.55, 1.55, 1.55)
  for (const s of [-1, 1]) {
    add('stone', dark, x + s * .56, h + 8, z + 1.35, .18, .27, .22)
    add('post', 0x427081, x + s * 2.24, h + 6, z, .82, 3, .82, Math.PI / 2)
    for (let j = 0; j < 8; j++) {
      add('post', 0xf7bd5c, x + s * 4.1, h + 6 + .22 * cos(j), z + .31 * sin(j), .068, 1.1, .068, 1.57 + sin(j) * .37)
    }
  }
  for (let j = 0; j < 7; j++) {
    add('stone', dark, x - .48 + j * .16, h + 7.48 + .016 * (j - 3) ** 2, z + 1.35, .072, .071, .06)
  }
  add('post', 0xb62223, x, h + 6.8, z, 1.42, .67, 1.4)
  add('drum', 0xe1a64a, x, h + 9.1, z, 2.49, .25, 2.49)
  add('post', 0xc8842a, x, h + 9.82, z, 1.53, 1.43, 1.53)
  add('drum', 0xae4423, x, h + 9.39, z, 1.54, .28, 1.54)
  // A forked ribbon unfurls at sunset. Pin the root at the knot and move both
  // edges together, using a travelling wave instead of rotating the whole scarf.
  const cloth = new T.PlaneGeometry(1, 1, 26, 2)
  const scarf = new T.Mesh(cloth, new T.MeshLambertMaterial({ color: 0xe02b21, side: T.DoubleSide }))
  scarf.position.set(x + .6, h + 6.8, z + .58)
  scarf.name = 'RedScarf'
  root.add(scarf)
  const pos = cloth.attributes.position
  cloth.boundingSphere = new T.Sphere(new T.Vector3(), 10)
  return (t: number, dusk: number) => {
    for (let i = 0; i < pos.count; i++) {
      const side = 1 - Math.floor(i / 27), u = i % 27 / 26
      const phase = 8 * u - 3.2 * t
      const reach = (3.8 + 4.4 * dusk) * u - (side ? 0 : .96 * u ** 16)
      pos.setXYZ(i, reach, side * .42 + u * (.72 * sin(phase) + 2.3 * dusk - 1.4),
        u * (.89 + .69 * cos(phase)) + side * .21 * sin(phase))
    }
    pos.needsUpdate = true
    cloth.computeVertexNormals()
  }
}
