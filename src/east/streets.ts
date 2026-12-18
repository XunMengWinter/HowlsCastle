import * as T from 'three'
import { ground, random, sin, cos, tau, v } from '../math'
import { clockTower, houses, type Facade, lightHouse } from './trails'
import { bloom, Craft } from './craft'
import type { Buildings } from '../buildings'
import type { Atmos } from '../sky'

const stone = 0xd4bda2,
  plaster = 0xffeed3,
  navy = 0x253b47,
  oak = 0x6a3a2d
const ochre = 0xe8a04e,
  terra = 0xc45132,
  tile = 0x8f3327,
  pine = 0x206460
const paint = [
  [0xffd38a, 0x397e77, 0xc44d2d],
  [0xf0a19a, 0x295d77, 0xb35338],
  [0xe9eddb, 0x54816c, 0xb84e28],
  [0xedc1a1, 0x994137, 0x436e87],
  [0x95cbcb, 0x234759, 0xc15434],
]

function frontage(k: Craft, b: Facade, rand: () => number) {
  const { x, z, yaw, height, width, depth, style } = b
  const dx = width / 2 - 0.94,
    dz = depth / 2 - 0.87,
    top = height - 3.28
  const [color, shutter, roof] = paint[style]
  k.at(x, ground(x, z), z, yaw)
  k.box(stone, 0, -0.66, 0, dx * 2 + 0.21, 3.48, dz * 2 + 0.21)
  k.box(color, 0, top * 0.5 + 0.49, 0, dx * 2, top - 0.87, dz * 2)
  k.box(plaster, 0, top - 0.44, 0, dx * 2 + 0.32, 0.34, dz * 2 + 0.28)
  const rise = 3.42
  const slope = Math.atan2(rise, dx + 0.74)
  for (let side = -1; side <= 1; side += 2) {
    k.box(
      roof,
      (dx + 0.74) * 0.5 * side,
      top + rise * 0.5,
      0,
      Math.hypot(dx + 0.74, rise) + 0.08,
      0.6,
      depth,
      -slope * side,
    )
    k.box(0x8c4a35, (dx + 0.74) * side, top - 0.17, 0, 0.27, 0.39, depth - 0.12)
    for (let j = 0; j < 9; j++) {
      const u = (j + 0.5) / 9
      k.box(
        j % 2 ? color : plaster,
        side * dx * u,
        top + rise * (1 - u) * 0.5 - 0.05,
        0,
        dx / 9 + 0.05,
        rise * (1 - u) + 0.19,
        dz * 2,
      )
    }
    for (let j = 0; j < 11; j++) {
      const c = new T.Color(roof).multiplyScalar(0.82 + 0.23 * rand()).getHex()
      const z = depth * (j / 10 - 0.5) * 0.98
      k.rod(c, v(0, height + 0.43, z), v((dx + 0.74) * side, top + 0.28, z), 0.17, true)
    }
    k.box(plaster, side * dx, top * 0.51, 0, 0.22, 0.19, 2 * dz + 0.27)
    for (let j = -1; j <= 1; j += 2) k.box(plaster, side * (dx - 0.13), top * 0.5, j * dz, 0.39, top, 0.36)
    for (let j = -1; j <= 1; j += 2) {
      const u = j * dx * 0.53
      for (let r = 0; r < (top > 12 ? 3 : 2); r++) {
        const y = 2.89 + (r * (top - 5.22)) / (top > 12 ? 2 : 1)
        const d = side * (dz + 0.15)
        k.box(navy, u, y, d, 2.09, 2.72, 0.28)
        k.piece('pane', r === 0 ? 0xffce7d : 0xffde9f, u, y, d + side * 0.15, 1.71, 2.29, 0.11)
        k.box(shutter, u, y, d + side * 0.24, 0.108, 2.34, 0.09)
        k.box(shutter, u, y + 0.17, d + side * 0.24, 1.75, 0.12, 0.09)
        for (const s of [-1, 1]) k.box(shutter, u + s * 1.34, y, d, 0.54, 2.66, 0.24)
        k.box(plaster, u, y - 1.42, d + side * 0.12, 2.56, 0.24, 0.56)
        k.box(navy, side * (dx + 0.11), y, j * dz * 0.5, 0.18, 2.56, 1.92)
        k.piece('pane', 0xffcd83, side * (dx + 0.22), y, j * dz * 0.5, 0.09, 2.18, 1.48)
        k.box(shutter, side * (dx + 0.3), y, j * dz * 0.5, 0.14, 2.28, 0.13)
        k.box(plaster, side * (dx + 0.21), y - 1.35, j * dz * 0.5, 0.44, 0.19, 2.3)
        if (r === 1) {
          k.box(terra, u, y - 1.16, d + side * 0.48, 2.34, 0.48, 0.48)
          for (let k0 = -1; k0 <= 1; k0++) {
            k.piece('stone', 0x467248, u + k0 * 0.68, y - 0.8, d + side * 0.5, 0.97, 0.64, 0.67)
            k.piece(
              'stone',
              k0 === 1 ? 0xf4a5ae : 0xb63248,
              u + k0 * 0.63,
              y - 0.62,
              d + side * 0.62,
              0.62,
              0.54,
              0.71,
            )
          }
        }
      }
    }
    k.box(oak, 0, 2.21, side * (dz + 0.21), 2.3, 4.42, 0.32)
    k.box(shutter, 0, 2.05, side * (dz + 0.4), 1.92, 3.98, 0.17)
    k.piece('pane', 0xfde1ab, 0, 3.28, side * (dz + 0.53), 1.31, 0.91, 0.075)
    const a = style === 1 || style === 4 ? pine : 0xb93937
    for (let j = -5; j <= 5; j++) {
      const canvas = j % 2 ? plaster : a
      k.box(canvas, j * 0.79, 4.37, side * (dz + 0.77), 0.795, 0.16, 1.97, 0, 0, side * 0.38)
      k.box(canvas, j * 0.79, 3.86, side * (dz + 1.68), 0.79, 0.35, 0.13)
    }
    k.piece('pole', shutter, 0, top + 1.29, side * (dz + 0.13), 1.63, 0.21, 1.63, 0, 0, Math.PI / 2)
    k.piece('halo', 0xffda7c, 0, top + 1.29, side * (dz + 0.28), 1.03, 0.11, 1.03, 0, 0, Math.PI / 2)
  }
  k.rod(tile, v(0, height + 0.48, -dz - 0.92), v(0, height + 0.48, dz + 0.92), 0.37)
  k.box(stone, -dx * 0.48, height - 0.39, -1.89, 1.37, 3.7, 1.29)
  k.box(navy, -dx * 0.48, height + 1.49, -1.89, 1.63, 0.45, 1.62)
}

function clock(k: Craft, root: T.Group) {
  const { x, z } = clockTower,
    y = ground(x, z)
  k.at(x, y, z)
  k.box(0xf3cd96, 0, 8.86, 0, 8.74, 19.4, 8.74)
  for (const h of [1.2, 5.6, 12.56, 18.19]) {
    k.box(ochre, 0, h, 0, 9.41, 0.55, 9.41)
    k.box(plaster, 0, h + 0.31, 0, 9.64, 0.17, 9.64)
  }
  for (const side of [-1, 1])
    for (const u of [-1, 1]) {
      k.box(plaster, 4.29 * side, 9.29, u * 4.29, 0.61, 18.5, 0.61)
      k.box(pine, 3.68 * side, 20.65, 3.68 * u, 0.65, 5.56, 0.65)
    }
  for (let i = 0; i < 4; i++) {
    k.at(x, y, z, (i * Math.PI) / 2)
    for (const u of [-1, 1]) {
      k.box(navy, u * 1.45, 9.17, 4.46, 1.61, 3.66, 0.32)
      k.piece('pane', 0xffb75e, u * 1.45, 9.17, 4.67, 1.03, 3.12, 0.18)
    }
    k.box(oak, 0, 2.46, 4.52, 3.26, 4.92, 0.33)
    k.box(pine, 0, 2.38, 4.82, 2.68, 4.73, 0.19)
    k.piece('halo', 0xffcd74, 0, 4.03, 4.96, 1.3, 0.14, 1.3, 0, 0, Math.PI / 2)
    k.box(brass, 0.85, 2.11, 5, 0.16, 0.59, 0.11)
    for (const dir of [-1, 1]) {
      k.box(plaster, dir * 1.81, 2.44, 4.79, 0.46, 4.96, 0.53)
      k.piece('pole', navy, dir * 2.98, 3.72, 4.65, 0.56, 0.12, 0.56)
      k.piece('light', 0xffc263, dir * 2.98, 4.09, 4.65, 0.53, 0.82, 0.53)
    }
    for (const h of [1.2, 1.85, 2.49, 3.1]) k.box(oak, 0, h, 4.94, 2.73, 0.091, 0.08)
    k.box(plaster, 0, 5, 4.82, 4.29, 0.48, 0.79)
    for (let j = 0; j < 3; j++)
      k.box(stone, 0, 0.075 + j * 0.165, 5.48 - j * 0.21, 4.35 - j * 0.41, 0.27, 1.36 - j * 0.25)
    for (const x of [-3.08, 3.08])
      for (let n = 0; n < 5; n++) {
        k.box(0xcd9e67, x, 0.27 + 0.65 * n, 4.56, 1.73, 0.49, 0.19)
      }
    for (let a = -3; a <= 3; a++) k.box(0x9e7343, a * 1.22, 17.67, 4.94, 0.31, 0.49, 0.45)
    k.piece('pole', navy, 0, 15.49, 4.53, 4.99, 0.52, 4.99, 0, 0, Math.PI / 2)
    k.piece('halo', 0xffebbe, 0, 15.49, 4.86, 4.32, 0.25, 4.32, 0, 0, Math.PI / 2)
    for (let j = 0; j < 12; j++) {
      const a = (tau * j) / 12
      k.box(oak, sin(a) * 1.8, 15.49 + cos(a) * 1.8, 5.045, 0.12, 0.36, 0.1, -a)
    }
    for (const [a, d] of [
      [0.94, 1.51],
      [-0.89, 1.15],
    ]) {
      k.rod(navy, v(0, 15.49, 5.17), v(sin(a) * d, 15.49 + cos(a) * d, 5.17), 0.139, true)
    }
    k.piece('ball', brass, 0, 15.49, 5.22, 0.4, 0.4, 0.4)
  }
  k.at(x, y, z)
  k.box(terra, 0, 23.33, 0, 9.19, 0.61, 9.19)
  k.piece('spire', pine, 0, 26.11, 0, 12.62, 5.48, 12.62, 0, Math.PI / 4)
  k.piece('pole', brass, 0, 28.95, 0, 0.34, 3.4, 0.34)
  k.piece('ball', brass, 0, 30.55, 0, 0.8, 0.8, 0.8)
  const bell = new T.Group()
  const profile = [
    [0.31, 0],
    [0.37, -0.52],
    [0.89, -0.86],
    [1.22, -2.22],
    [1.72, -2.8],
    [1.8, -3],
    [1.53, -3.1],
    [0.7, -1.2],
  ]
  bell.add(
    new T.Mesh(
      new T.LatheGeometry(
        profile.map(([r, h]) => new T.Vector2(r, h)),
        20,
      ),
      new T.MeshStandardMaterial({ color: brass, metalness: 0.51, roughness: 0.43, side: T.DoubleSide }),
    ),
  )
  bell.position.set(x, y + 22.95, z)
  root.add(bell)
  return bell
}
const brass = 0xe8a341

function lighthouse(k: Craft, root: T.Group) {
  const { x, z } = lightHouse,
    y = ground(x, z)
  k.at(x, y, z)
  k.piece('pole', 0x536779, 0, 0.41, 0, 13.83, 4.25, 13.83)
  k.piece('pole', stone, 0, 2.65, 0, 13.46, 0.58, 13.46)
  for (let i = 0; i < 5; i++) {
    const d = 11.68 - 0.72 * i
    k.piece('drum', i % 2 ? 0xc83d2c : 0xfff3d8, 0, 5.09 + i * 4.32, 0, d, 4.34, d)
    k.piece('pole', i % 2 ? 0xa33425 : stone, 0, 7.21 + i * 4.32, 0, d * 0.955, 0.32, d * 0.955)
    for (let j = 0; j < 4; j++) {
      const a = (j * Math.PI) / 2 + Math.PI * 0.22
      const r = d * 0.48
      k.box(navy, r * sin(a), 5.18 + i * 4.32, r * cos(a), 1.19, 1.89, 0.42, 0, a)
      k.piece('pane', 0xffc463, (r + 0.23) * sin(a), 5.18 + i * 4.32, (r + 0.23) * cos(a), 0.81, 1.38, 0.19, 0, a)
    }
  }
  k.piece('pole', navy, 0, 24.76, 0, 11.43, 0.98, 11.43)
  k.piece('pole', plaster, 0, 25.33, 0, 11.67, 0.34, 11.67)
  for (let j = 0; j < 24; j++) {
    const a = (j * tau) / 24,
      b = ((j + 1) * tau) / 24
    const p = v(5.47 * sin(a), 26.87, 5.47 * cos(a)),
      q = v(5.47 * sin(b), 26.87, 5.47 * cos(b))
    k.rod(navy, p, q, 0.16)
    k.rod(navy, p, p.clone().add(v(0, -1.39, 0)), 0.13)
    if (j % 3 === 0) k.piece('pole', navy, 3.72 * sin(a), 27.84, 3.72 * cos(a), 0.33, 4.79, 0.33)
  }
  k.piece('light', 0xffdb81, 0, 27.92, 0, 5.3, 4.42, 5.3)
  k.piece('pole', navy, 0, 30.14, 0, 9.38, 0.55, 9.38)
  k.piece('spire', 0xad3829, 0, 31.92, 0, 9.66, 3.27, 9.66)
  k.piece('pole', navy, 0, 33.68, 0, 0.29, 2.86, 0.29)
  k.piece('ball', brass, 0, 35, 0, 0.7, 0.7, 0.7)
  k.at(x, y, z, -1.68)
  k.box(navy, 0, 3.97, 5.33, 3.1, 4.57, 1.32)
  k.box(pine, 0, 3.87, 6.07, 2.42, 4.32, 0.33)
  for (let i = 0; i < 5; i++) k.box(stone, 0, 0.22 + i * 0.39, 7.7 - i * 0.39, 3.7, 0.44, 0.94)
  const rays = new T.Group()
  rays.position.set(x, y + 28, z)
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { power: { value: 0 } },
    vertexShader: `varying vec2 p;varying vec3 axis,view;
    void main(){p=uv;vec4 q=modelViewMatrix*vec4(position,1.);axis=normalMatrix*normal;view=-q.xyz;gl_Position=projectionMatrix*q;}`,
    fragmentShader: `varying vec2 p;varying vec3 axis,view; uniform float power;
      void main(){
        float inner=clamp(dot(normalize(axis),normalize(view)),0.,1.);
        float a=pow(p.y,1.75)*power*smoothstep(.0,.85,inner);
        gl_FragColor=vec4(1.,.82,.48,a);
      }`,
  })
  const beam = new T.Mesh(new T.CylinderGeometry(1.82, 16, 144, 32, 1, true).translate(0, -72, 0), mat)
  beam.rotation.z = Math.PI / 2 - 0.065
  rays.add(beam)
  const ring = bloom(0xffd37d, 31, x, y + 28, z)
  root.add(ring, rays)
  return { rays, ring, mat }
}

function pennants(root: T.Group) {
  const flags = new T.Group()
  root.add(flags)
  const curves = new Craft()
  const banners: { mesh: T.Mesh; a: number }[] = []
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute([-0.83, 0, 0, 0.83, 0, 0, 0, -1.97, 0.1], 3))
  geo.computeVertexNormals()
  const colors = [0xdc473b, 0xf5ad31, 0x267aac, 0xf6ead2, 0x488473]
  const cloth = colors.map((color) => new T.MeshLambertMaterial({ color, side: T.DoubleSide }))
  for (const [x, y, z, ex, ey, ez] of [
    [375, 26, -24, 420, 27, -82],
    [389, 25, -15, 377, 26, 7],
    [381, 26, 20, 432, 26, 31],
    [381, 26, 46, 427, 26, 56],
  ]) {
    for (const end of [v(x, y, z), v(ex, ey, ez)])
      curves.rod(0x965e35, end.clone().setY(ground(end.x, end.z) - 0.46), end, 0.24)
    let prior = v(x, y, z)
    const a = Math.atan2(z - ez, ex - x)
    for (let i = 1; i <= 23; i++) {
      const u = i / 23
      const q = v(x + (ex - x) * u, y + (ey - y) * u - 2.3 * sin(u * Math.PI), z + (ez - z) * u)
      curves.rod(0x654339, prior, q, 0.062)
      prior = q
      if (i % 2 === 0) {
        const f = new T.Mesh(geo, cloth[i % colors.length])
        f.position.copy(q)
        f.rotation.order = 'YXZ'
        f.rotation.y = a
        flags.add(f)
        banners.push({ mesh: f, a: i * 2.42 + x })
      }
    }
  }
  curves.bake(flags, 'Halyards')
  return (t: number) =>
    banners.forEach(({ mesh, a }) => {
      mesh.rotation.x = 0.41 + 0.34 * sin(t * 2.3 + a) + 0.16 * sin(t * 7 + a)
    })
}

export function streets(root: T.Group, buildings: Buildings) {
  const kit = new Craft(),
    rand = random(712)
  for (const [i, home] of houses.entries()) {
    if ([3, 6, 17, 19].includes(i)) {
      const hut = buildings.create(i % 2 ? 'TimberHouse' : 'StoneHouse')
      const scale = Math.min(home.width * 1.16, home.depth * 1.15, home.height)
      hut.scale.setScalar(scale)
      hut.position.set(home.x, ground(home.x, home.z) - 0.18, home.z)
      hut.rotation.y = home.yaw
      hut.castShadow = hut.receiveShadow = true
      root.add(hut)
    } else frontage(kit, home, rand)
  }
  const clockBell = clock(kit, root)
  const tower = lighthouse(kit, root)
  const windows = kit.bake(root, 'Promenade')
  const wave = pennants(root)
  return (t: number, env: Atmos, camera: T.Camera, signal: number) => {
    const power = Math.min(1, env.night + 0.73 * env.sunset + 0.48 * env.dawn + 0.55 * env.mist + 0.27 * env.rain)
    windows(env.night, env.sunset)
    clockBell.rotation.z = 0.2 * sin(t * 2.88)
    wave(t)
    const blink = signal > 3.2 ? Math.max(0, sin((6 - signal) * 7.1)) ** 2 : 0
    const yaw = signal > 0 ? -0.5 : t * 0.63
    tower.rays.rotation.y = yaw
    const angle = Math.atan2(tower.rays.position.z - camera.position.z, camera.position.x - tower.rays.position.x)
    const facing = Math.max(0, cos(angle - yaw)) ** 32
    tower.mat.uniforms.power.value = power * 0.41 + 0.46 * blink
    tower.rays.visible = power + blink > 0.005
    tower.ring.material.opacity = power * (0.53 + facing * 0.47) + blink * 0.94
  }
}
