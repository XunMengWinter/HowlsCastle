import * as T from 'three'
import { cos, ground, random, sin, tau, v } from '../math'
import { ascent, bellTower, chalet, descent } from './terrain'
import type { Point } from '../world'

// Timber, snow, chimneys and trail markers share a handful of draw calls.
const spruce = 0x513333,
  cedar = 0x995442,
  oak = 0xcc915d,
  cream = 0xffe2a1
const tile = 0xad3827,
  trim = 0x355063,
  slate = 0x526578,
  snow = 0xf5fcff,
  brass = 0xe3a74b

function workshop(root: T.Group) {
  const geometry = {
    timber: new T.BoxGeometry(),
    round: new T.CylinderGeometry(0.5, 0.5, 1, 12),
    point: new T.ConeGeometry(0.5, 1, 8),
    ice: new T.DodecahedronGeometry(0.5),
    glass: new T.BoxGeometry(),
  }
  type Shape = keyof typeof geometry
  const items = new Map<Shape, { pose: T.Matrix4; col: T.Color }[]>()
  const o = new T.Object3D()
  const origin = v()
  function locate(p: Point) {
    origin.set(p.x, ground(p.x, p.z), p.z)
  }
  function part(
    shape: Shape,
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    roll = 0,
    yaw = 0,
    pitch = 0,
  ) {
    if (!items.has(shape)) items.set(shape, [])
    o.position.set(x, y, z).add(origin)
    o.rotation.set(pitch, yaw, roll, 'YXZ')
    o.scale.set(w, h, d)
    o.updateMatrix()
    items.get(shape)!.push({ pose: o.matrix.clone(), col: new T.Color(color) })
  }
  function beam(
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    roll = 0,
    yaw = 0,
  ) {
    part('timber', color, x, y, z, w, h, d, roll, yaw)
  }
  function finish() {
    const paint = new T.MeshLambertMaterial()
    const glass = new T.MeshBasicMaterial()
    for (const [shape, poses] of items) {
      const group = new T.InstancedMesh(geometry[shape], shape === 'glass' ? glass : paint, poses.length)
      poses.forEach(({ pose, col }, i) => {
        group.setMatrixAt(i, pose)
        group.setColorAt(i, col)
      })
      group.castShadow = group.receiveShadow = shape !== 'glass'
      root.add(group)
    }
    return glass
  }
  return { locate, part, beam, finish }
}
type Kit = ReturnType<typeof workshop>

function lodge({ locate, part, beam }: Kit) {
  locate(chalet)
  const rand = random(179)
  beam(slate, 0, -0.5, 0, 14.4, 3.7, 9.5)
  for (const side of [-1, 1])
    for (let j = 0; j < 3; j++) {
      for (let i = 0; i < 14; i++) {
        beam(
          [0x637080, 0x788591, 0x959da3][(i + j) % 3],
          i - 6.55 + (j % 2) * 0.1,
          0.22 + j * 0.38,
          4.78 * side,
          0.965,
          0.356,
          0.15,
        )
      }
    }
  beam(cedar, 0, 3, 0, 13.8, 4.6, 9.2)
  for (const s of [-1, 1]) {
    for (let i = -12; i <= 12; i++) {
      const x = i * 0.54
      const top = 10.36 - 0.69 * Math.abs(x)
      beam(i % 3 ? 0x965438 : 0xae694a, x, (top + 1) * 0.5, 4.64 * s, 0.52, top - 1, 0.15)
    }
    for (let i = 0; i < 12; i++) beam(i % 2 ? 0x8b4332 : 0x98553e, 6.92 * s, 1 + i * 0.35, 0, 0.18, 0.327, 9.64)
    for (const x of [-6.85, 0, 6.85]) beam(spruce, x, 3.24, 4.77 * s, 0.31, 5.12, 0.33)
    for (const y of [1.04, 5.43]) beam(spruce, 0, y, 4.8 * s, 14.5, 0.3, 0.31)
    // Steep eaves with a thin exposed red fascia and a rolled snow cap.
    const angle = -s * 0.603
    beam(tile, 3.94 * s, 7.75, 0, 9.98, 0.65, 11.84, angle)
    beam(snow, 4.02 * s, 8.16, 0, 9.94, 0.45, 12, angle)
    beam(cream, 3.97 * s, 7.67, 6 * s, 9.91, 0.15, 0.12, angle)
    for (let j = 0; j < 22; j++) {
      const z = -5.8 + j * 0.54
      part('ice', snow, s * 7.97, 5.46, z, 0.42 + rand() * 0.4, 0.38 + rand() * 0.38, 0.97)
      if (j % 2) part('point', 0xb3e2f8, 7.84 * s, 4.86, z, 0.2, rand() * 0.76 + 0.45, 0.2, Math.PI)
    }
    for (const x of [-4.4, 4.4]) {
      beam(spruce, x, 3.1, s * 4.8, 2.65, 2.56, 0.33)
      part('glass', 0xffcd71, x, 3.1, s * 4.99, 2.26, 2.19, 0.14)
      beam(oak, x, 3.1, s * 5.09, 0.13, 2.19, 0.12)
      beam(oak, x, 3.25, s * 5.1, 2.36, 0.14, 0.12)
      beam(snow, x, 1.85, s * 5.08, 3.14, 0.24, 0.58)
      for (const dir of [-1, 1]) beam(trim, x + 1.66 * dir, 3.05, s * 4.85, 0.61, 2.43, 0.21)
    }
    for (const z of [-2.6, 1.9]) {
      beam(spruce, s * 7, 3.06, z, 0.39, 2.23, 2.42)
      part('glass', 0xffca74, s * 7.24, 3.06, z, 0.08, 1.96, 2.08)
      beam(oak, s * 7.3, 3.06, z, 0.1, 2.02, 0.14)
      beam(oak, s * 7.3, 3.06, z, 0.1, 0.1, 2.26)
    }
    beam(spruce, s * 2.77, 7.03, 4.8, 3.66, 0.27, 0.28, s * 0.88)
  }
  beam(spruce, 0, 2.7, 5, 2.57, 3.81, 0.43)
  beam(trim, 0, 2.71, 5.23, 2.09, 3.46, 0.19)
  part('glass', 0xffeb99, 0, 3.49, 5.39, 1.28, 0.78, 0.08)
  beam(brass, 0.68, 2.47, 5.42, 0.17, 0.39, 0.17)
  for (let i = 0; i < 4; i++)
    beam(i === 3 ? snow : slate, 0, i * 0.31 - 0.05, 5.43, 3.6 - i * 0.25, 0.49, 1.8 - i * 0.32)
  for (const x of [-1.48, 1.48]) {
    beam(spruce, x, 2.54, 5.61, 0.15, 4.67, 0.15)
    beam(spruce, x * 0.788, 4.18, 5.66, 0.97, 0.15, 0.15, x > 0 ? -0.87 : 0.87)
  }
  beam(cedar, 0, 4.73, 5.39, 3.88, 0.21, 1.72)
  beam(snow, 0, 4.94, 5.39, 4.03, 0.22, 1.81)
  for (let i = 0; i < 7; i++) {
    const x = -6.84 + i * 0.81
    part('round', spruce, x, 0.25, 5.61, 0.46, 1.31, 0.46, 0, 0, Math.PI / 2)
    part('round', oak, x, 0.25, 6.28, 0.34, 0.05, 0.34, 0, 0, Math.PI / 2)
    part('ice', snow, x, 0.52, 5.79, 0.72, 0.31, 1.2)
  }
  part('round', spruce, 0, 7.72, 4.81, 2.05, 0.44, 2.05, 0, 0, Math.PI / 2)
  part('round', cream, 0, 7.72, 5.07, 1.55, 0.22, 1.55, 0, 0, Math.PI / 2)
  for (let i = 0; i < 4; i++) beam(trim, 0, 7.72, 5.23, 1.33, 0.094, 0.12, (i * Math.PI) / 4)
  part('ice', brass, 0, 7.72, 5.34, 0.38, 0.38, 0.22)
  beam(slate, -3.8, 9.48, -1.73, 1.5, 4.48, 1.38)
  beam(snow, -3.8, 11.72, -1.73, 1.9, 0.34, 1.76)
  beam(trim, -3.8, 12, -1.73, 1, 0.49, 1)
}

function tower({ locate, part, beam }: Kit) {
  locate(bellTower)
  const rand = random(714)
  part('round', slate, 0, 0.38, 0, 9, 3.78, 9)
  part('round', 0xae9a7b, 0, 4.25, 0, 7.5, 6.46, 7.5)
  for (let i = 0; i < 12; i++) {
    const a = (i * tau) / 12
    const x = sin(a),
      z = cos(a)
    for (let j = 0; j < 4; j++)
      beam(
        [0x495667, 0x52616d, 0x667386][(i + j) % 3],
        x * 4.33,
        0.14 + j * 0.45,
        z * 4.33,
        2.36,
        0.42,
        0.44,
        0,
        a,
      )
    const b = a + Math.PI / 12
    beam(brass, x * 4.34, 8.15, z * 4.34, 0.11, 1.28, 0.11, 0, a)
    beam(brass, sin(b) * 4.21, 8.76, cos(b) * 4.21, 2.33, 0.105, 0.11, 0, b)
    for (let j = 0; j < 8; j++)
      beam(
        [0xb9ab99, 0xd1c5aa, 0xbda98c][Math.floor(rand() * 3)],
        x * 3.63,
        2.51 + j * 0.63,
        z * 3.63,
        1.91,
        0.61,
        0.38,
        0,
        a,
      )
    if (i % 3 === 0) {
      beam(spruce, x * 3.89, 5, z * 3.89, 1.12, 2.65, 0.27, 0, a)
      part('glass', 0xffdc79, x * 4.05, 5, z * 4.05, 0.64, 2.13, 0.17, 0, a)
      beam(spruce, x * 4.15, 5, z * 4.15, 0.83, 0.15, 0.15, 0, a)
    }
    if (i % 2 === 0) {
      beam(spruce, x * 3.49, 10.34, z * 3.49, 0.51, 6.1, 0.56, 0, a)
      for (const y of [8.1, 12.43]) beam(brass, x * 3.49, y, z * 3.49, 0.66, 0.36, 0.68, 0, a)
    }
  }
  beam(spruce, 0, 2, 4.04, 2.63, 4.08, 1)
  beam(cedar, 0, 1.94, 4.61, 2.13, 3.85, 0.21)
  for (const y of [0.59, 2.83]) beam(trim, 0, y, 4.75, 2.24, 0.17, 0.16)
  beam(brass, -0.63, 1.78, 4.81, 0.18, 0.43, 0.2)
  beam(snow, 0, 4.11, 4.28, 2.87, 0.24, 1.32)
  for (const y of [1.98, 7.2, 13.21]) {
    part('round', trim, 0, y, 0, 9.27, 0.6, 9.27)
    part('round', snow, 0, y + 0.34, 0, 9.48, 0.25, 9.48)
  }
  part('point', tile, 0, 15.84, 0, 10.62, 5.19, 10.62)
  part('point', snow, 0, 16.62, 0, 9.85, 4.56, 9.85)
  part('round', brass, 0, 18.93, 0, 0.32, 3.8, 0.32)
  part('ice', brass, 0, 20.52, 0, 0.94, 0.94, 0.94)
}

function signs(kit: Kit, route: Point[], down: boolean) {
  const { locate, part, beam } = kit
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1],
      b = route[i]
    const angle = Math.atan2(a.z - b.z, b.x - a.x)
    const steps = Math.round(Math.hypot(a.x - b.x, a.z - b.z) / 22)
    for (let j = 0; j < steps; j++) {
      const t = (j + 0.28) / steps,
        sign = (i + j) % 2 ? 1 : -1
      const x = a.x + (b.x - a.x) * t + sin(angle) * 11.8 * sign
      const z = a.z + (b.z - a.z) * t + cos(angle) * 11.8 * sign
      if (z > -124 || Math.hypot(x - bellTower.x, z - bellTower.z) < 11) continue
      locate({ x, z })
      part('round', spruce, 0, 1.66, 0, 0.32, 4.06, 0.32)
      for (let k = 0; k < 5; k++) part('round', k % 2 ? snow : tile, 0, 1.62 + k * 0.47, 0, 0.375, 0.47, 0.375)
      part('glass', 0xffce77, 0, 4.14, 0, 0.62, 0.7, 0.62)
      part('point', trim, 0, 4.75, 0, 1.23, 0.67, 1.23)
      if (j || i % 2 === 0) continue
      beam(down ? 0x236b79 : tile, 0, 3.02, 0, 3.4, 1.09, 0.24, 0, angle)
      for (const side of [-1, 1])
        for (const half of [-1, 1]) {
          beam(
            cream,
            0.79 * cos(angle) + side * 0.164 * sin(angle),
            3.02 + 0.18 * half,
            -0.79 * sin(angle) + side * 0.164 * cos(angle),
            0.73,
            0.18,
            0.1,
            -0.62 * half,
            angle,
          )
        }
    }
  }
}

export function shelters(root: T.Group) {
  const homes = new T.Group()
  homes.name = 'AlpineShelters'
  root.add(homes)
  const kit = workshop(homes)
  lodge(kit)
  tower(kit)
  signs(kit, ascent, false)
  signs(kit, descent, true)
  const glass = kit.finish()
  const bell = new T.Group()
  bell.position.set(bellTower.x, ground(bellTower.x, bellTower.z) + 12.72, bellTower.z)
  const bronze = new T.MeshStandardMaterial({
    color: 0xeebe53,
    metalness: 0.4,
    roughness: 0.43,
    side: T.DoubleSide,
  })
  const profile = [
    [0.12, 0],
    [0.16, -0.5],
    [0.67, -0.8],
    [0.98, -1.41],
    [1.21, -2.56],
    [1.71, -2.97],
    [1.71, -3.23],
    [1.43, -3.18],
    [1.28, -2.93],
    [0.54, -1.53],
  ]
  const shell = new T.Mesh(
    new T.LatheGeometry(
      profile.map(([x, y]) => new T.Vector2(x, y)),
      20,
    ),
    bronze,
  )
  const tongue = new T.Mesh(new T.SphereGeometry(0.45, 10, 9), bronze)
  tongue.position.y = -3.22
  bell.add(shell, tongue)
  root.add(bell)
  const banner = new T.PlaneGeometry(4.88, 1.38, 20, 5).translate(2.44, 0, 0)
  const scarf = new T.Mesh(banner, new T.MeshLambertMaterial({ color: 0xd7331e, side: T.DoubleSide }))
  scarf.position.copy(bell.position).y += 6.84
  root.add(scarf)
  const p = banner.attributes.position
  const halo = new T.SpriteMaterial({ transparent: true, depthWrite: false })
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 96
  const ctx = canvas.getContext('2d')!
  const grad = ctx.createRadialGradient(48, 48, 0, 48, 48, 48)
  grad.addColorStop(0, '#fff')
  grad.addColorStop(0.32, '#ffffffe0')
  grad.addColorStop(1, '#ffffff00')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 96, 96)
  halo.map = new T.CanvasTexture(canvas)
  const smoke = Array.from({ length: 10 }, () => new T.Sprite(halo.clone()))
  root.add(...smoke)
  const floor = ground(chalet.x, chalet.z)
  return (t: number, night: number, dusk: number, ring: number) => {
    bell.rotation.z = (0.065 + ring * 0.36) * sin(t * 3.44)
    glass.color.setScalar(0.69 + 1.1 * night + 0.65 * dusk)
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        u = x / 4.88
      p.setZ(i, u * (0.64 * sin(2 * x - 6 * t) + 0.24 * cos(4 * x - 7 * t)))
      p.setY(i, (0.5 - banner.attributes.uv.getY(i)) * (-1.38 + 0.35 * u) + u * (0.22 * sin(2 * x - 5 * t) + 0.31))
    }
    p.needsUpdate = true
    banner.computeVertexNormals()
    smoke.forEach((s, i) => {
      const a = (t * 0.207 + i * 0.1) % 1
      s.position.set(chalet.x - 3.8 - a * 6.31, floor + 12 + a * 9.2, chalet.z - 1.73 + sin(i + t) * a)
      s.scale.setScalar(0.94 + a * 5)
      s.material.opacity = 0.52 * (1 - a)
      s.material.color.setScalar(1 - 0.67 * night)
    })
  }
}
