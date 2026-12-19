import * as T from 'three'
import { paint, glow, ring } from '../clouds/landscape'
import { sin, cos, tau, v, clamp } from '../math'
import { butterfly, cloudSheep, glassFish } from '../skyfolk/models'
import { shape } from '../skyfolk/wildlife'
import { seeds, type Guest, type Home, type Seed } from './state'

type Brush = ReturnType<typeof paint>
const wood = '#723e2a',
  maple = '#b96131',
  trim = '#f1b454',
  teal = '#227778',
  moss = '#597933',
  leaf = '#9aba41',
  cream = '#fff0bf'
const rear = -6.14
const beds = [-2.07, 0, 2.07]
const perchZ = 5.52

// All coordinates are in the rigid hull frame. Leave the hinged wing panels,
// steam outlets and existing window panes independent of the new geometry.
function terrace(g: T.Group) {
  const b = paint(349)
  const { box, column, pole, stonework, rand } = b
  // A deep stern balcony on two diagonal trusses, with three separate planters.
  box(wood, rear, 2.39, 0, 2.8, 0.39, 6.92)
  for (let i = 0; i < 17; i++) box(i % 2 ? '#bd753f' : '#d58d50', rear, 2.59, (i - 8) * 0.397, 2.81, 0.12, 0.383)
  box(trim, -7.56, 2.48, 0, 0.09, 0.085, 6.96)
  for (const z of beds) {
    box('#87452c', rear - 0.45, 2.84, z, 1.4, 0.52, 1.94)
    box('#4a3321', rear - 0.45, 3.107, z, 1.25, 0.045, 1.79)
    for (const y of [2.71, 3.08]) box(trim, rear - 0.45, y, z, 1.46, 0.066, 2)
    for (let i = -3; i <= 3; i++) {
      box(i % 2 ? '#a25c35' : '#b87246', rear - 1.16, 2.9, z + i * 0.264, 0.065, 0.32, 0.246)
      for (const y of [2.78, 3]) stonework(trim, rear - 1.2, y, z + i * 0.264, 0.026, 0.033, 0.033)
    }
    for (let j = 0; j < 11; j++)
      stonework(j % 3 ? moss : leaf, rear - 0.45 + rand() - 0.5, 3.16, z + rand() * 1.48 - 0.74, 0.26, 0.144, 0.29, 1)
  }
  for (const k of [-1, 1]) {
    pole(wood, v(-4.37, 0.19, k * 1.93), v(-7.34, 2.27, k * 2.57), 0.202)
    pole(trim, v(-4.37, 0.19, k * 1.93), v(-7.22, 2.3, k * 1.83), 0.081)
    box(wood, rear, 2.74, k * 3.35, 2.82, 0.52, 0.17)
    box(trim, rear, 3.05, k * 3.35, 2.84, 0.09, 0.21)
    column(wood, -7.36, 3.55, k * 3.32, 0.087, 0.11, 2.4)
    stonework(trim, -7.36, 4.83, k * 3.32, 0.18, 0.2, 0.18, 1)
    // Two side galleries with cantilevered joists, grass and curved nests.
    const z = k * perchZ
    box(wood, 0.14, 2.83, z, 5.22, 0.39, 2.68)
    box(maple, 0.14, 3, z, 5.28, 0.18, 2.73)
    box(trim, 0.14, 2.83, z, 5.29, 0.096, 2.73)
    box(moss, 0.14, 3.12, z, 5.08, 0.08, 2.53)
    for (const x of [-1.6, 0.28, 2]) {
      pole(wood, v(x, 0.48, 3.58 * k), v(x, 2.85, 6.47 * k), 0.15)
      pole(trim, v(x, 2.22, 3.41 * k), v(x, 2.56, 6.71 * k), 0.098)
    }
    for (let j = 0; j < 8; j++) {
      const x = -2.41 + j * 0.72
      column(wood, x, 3.47, k * 6.81, 0.056, 0.073, 0.94)
      stonework(trim, x, 3.96, k * 6.81, 0.09, 0.12, 0.09)
    }
    for (const y of [3.39, 3.88]) box('#d89745', 0.1, y, k * 6.81, 5.17, 0.061, 0.08)
    column('#d99852', -1.18, 3.29, z, 1.04, 0.92, 0.29, 20)
    column('#fbdc92', -1.18, 3.43, z, 0.92, 0.94, 0.08, 20)
    for (let j = 0; j < 39; j++) {
      const a = (j * tau) / 39
      stonework(
        j % 3 ? '#d09242' : '#f8c667',
        -1.18 + cos(a) * 0.96,
        3.47 + 0.06 * sin(a * 7),
        z + sin(a) * 0.96,
        0.14,
        0.138,
        0.15,
      )
    }
    for (let i = 0; i < 13; i++) {
      box(i % 2 ? '#99542c' : '#7e4124', 0.14, 2.67, z + (i - 6) * 0.195, 5.22, 0.081, 0.19)
    }
    for (let j = 0; j < 60; j++) {
      const x = rand() * 4.7 - 2.24
      stonework(j % 3 ? leaf : moss, x, 3.2, k * (6.27 + 0.4 * rand()), 0.19, 0.13, 0.15)
      if (j % 3 === 0) stonework(j % 2 ? cream : '#ff865e', x, 3.32, k * 6.52, 0.082, 0.14, 0.078)
    }
    for (let j = 0; j < 6; j++) {
      const x = rand() * 4.6 - 2.15
      vine(b, v(x, 3.21, k * 6.95), 1 + rand() * 0.97, k)
    }
    for (let j = 0; j < 4; j++) vine(b, v(-7.58, 2.66, k * (j * 0.801 + 0.31)), 0.64 + rand() * 1.37, k)
  }
  // Painted birdhouse with a miniature shingled roof.
  const x = 1.35,
    z = -perchZ
  column(wood, x, 3.72, z, 0.16, 0.24, 1.6)
  box(cream, x, 5, z, 1.21, 1.36, 1.28)
  for (let i = -2; i <= 2; i++) {
    box('#d89e5a', x - 0.609, 4.99, z + i * 0.24, 0.016, 1.25, 0.013)
    box('#d89e5a', x + i * 0.24, 4.99, z - 0.641, 0.012, 1.25, 0.013)
  }
  for (const k of [-1, 1]) box(maple, x - 0.63, 5, z + k * 0.616, 0.09, 1.42, 0.064)
  b.add(new T.TorusGeometry(0.317, 0.041, 6, 26), trim, x - 0.68, 5.11, z, 0, Math.PI / 2)
  box(wood, x, 4.33, z, 1.53, 0.17, 1.45)
  for (const k of [-1, 1]) {
    box(teal, x, 5.86, z + k * 0.41, 1.77, 0.15, 1.2, 0, 0, 0.61 * k)
    box(trim, x, 5.51, z + k * 0.92, 1.78, 0.13, 0.13)
    for (let i = -3; i <= 3; i++) box('#48a69b', x + i * 0.24, 5.939, z + k * 0.44, 0.04, 0.038, 1.22, 0, 0, 0.61 * k)
  }
  b.add(new T.CylinderGeometry(0.29, 0.29, 0.14, 20), '#351f2c', x - 0.604, 5.11, z, 0, 0, Math.PI / 2)
  pole(maple, v(x - 0.52, 4.68, z), v(x - 1.08, 4.68, z), 0.057)
  for (let i = 0; i < 13; i++)
    stonework(i % 2 ? moss : leaf, x + 0.62 * cos(i * 2.4), 3.38, z + 0.74 * sin(i * 2.4), 0.49, 0.37, 0.52, 1)
  b.finish(g)
}
function vine(b: Brush, p: T.Vector3, len: number, k: number) {
  for (let i = 0; i < 10; i++) {
    const s = 1 - i * 0.064
    const x = p.x + 0.11 * sin(i * 1.37),
      y = p.y - (i * len) / 10,
      z = p.z + k * 0.11 * cos(i * 2.48)
    b.stonework(i % 3 ? moss : leaf, x, y, z, 0.14 * s, 0.21 * s, 0.18 * s)
    if (i === 3 || i === 8) b.stonework('#ffad80', x - 0.085, y, z + k * 0.076, 0.092, 0.11, 0.096)
  }
}

function tree(g: T.Group, style: Home['tree']) {
  const b = paint(57)
  const { pole, rand, stonework, column } = b
  g.position.set(1.24, 3.15, perchZ)
  column('#985832', 0, 0.2, 0, 0.98, 0.79, 0.49, 10)
  column(trim, 0, 0.47, 0, 1.01, 1.01, 0.12, 10)
  column(moss, 0, 0.55, 0, 0.94, 0.95, 0.07, 10)
  if (style === 'bare') {
    for (let i = 0; i < 14; i++)
      stonework(i % 2 ? leaf : moss, 0.53 * cos(i * 2.4), 0.65, 0.52 * sin(i * 2.4), 0.34, 0.34, 0.37, 1)
  } else if (style === 'pine') {
    pole(wood, v(), v(0, 4.7, 0), 0.26, 0.073)
    for (let j = 0; j < 5; j++) {
      const y = 1.09 + j * 0.72,
        r = 1.79 - 0.264 * j
      column(j % 2 ? '#24695a' : '#347a63', 0, y + 0.72, 0, 0, r, 1.95, 12)
      column('#fff5dc', 0, y + 0.97, 0, 0, r * 0.78, 1.59, 12)
      for (let i = 0; i < 9; i++)
        stonework(
          i % 3 ? trim : '#db4830',
          cos(i * 2.4) * r * 0.91,
          y + 0.04,
          sin(i * 2.4) * r * 0.91,
          0.11,
          0.14,
          0.11,
          1,
        )
    }
  } else {
    const tones =
      style === 'sakura'
        ? ['#bd4a60', '#f36c85', '#fd9baa', '#ffccbc', '#ffe7dc']
        : ['#a7361f', '#dd5223', '#f68725', '#ffb630', '#ffe183']
    pole(wood, v(), v(0.24, 2.35, -0.1), 0.27, 0.13)
    for (let i = 0; i < 12; i++) {
      const a = i * 2.4,
        r = 1.6 * (1 - i / 13) ** 0.66
      const end = v(cos(a) * r + 0.28, 2.75 + i * 0.134 + rand() * 0.42, sin(a) * r)
      pole('#743e2b', v(0.16, 1.45 + i * 0.066, 0), end, 0.127, 0.043)
      stonework(tones[1], end.x, end.y, end.z, 1, 0.68, 1, 1)
      for (let j = 0; j < 55; j++) {
        const h = rand() * 1.9 - 0.93,
          w = Math.sqrt(1 - h * h),
          q = j * 2.4
        const size = 0.095 + rand() * 0.245
        stonework(
          tones[clamp(Math.floor(1.65 + h * 1.55 + rand() * 1.65), 0, 4)],
          end.x + w * cos(q),
          end.y + 0.64 * h,
          end.z + w * sin(q),
          size * 1.4,
          size,
          size * 1.35,
        )
      }
    }
    for (let i = 0; i < 32; i++) stonework(i % 3 ? moss : leaf, cos(i) * 0.7, 0.72, sin(i) * 0.71, 0.35, 0.28, 0.4)
  }
  b.finish(g)
}
function garland(g: T.Group, style: Home['trim']) {
  if (style === 'bare') return
  const b = paint(148),
    lit = paint(291),
    lights: number[] = []
  function rope(a: T.Vector3, end: T.Vector3, n: number, dip: number, across: boolean) {
    let prev = a
    for (let i = 1; i <= n; i++) {
      const u = i / n,
        p = a.clone().lerp(end, u)
      p.y -= dip * sin(u * Math.PI)
      b.pole('#c48b42', prev, p, 0.028)
      const m = p.clone().lerp(prev, 0.5)
      if (style === 'flags') {
        const flag = new T.ConeGeometry(0.39, 0.83, 4)
        b.add(
          flag,
          ['#d23f38', '#ffca5a', '#1ca49f', cream][i % 4],
          m.x,
          m.y - 0.39,
          m.z,
          Math.PI,
          across ? 0.78 : 0,
          0.11 * sin(i),
        )
      } else if (style === 'lamps') {
        b.column(wood, m.x, m.y - 0.34, m.z, 0.19, 0.19, 0.76, 10)
        lights.push(m.x, m.y - 0.34, m.z)
        lit.stonework(i % 2 ? '#ff692d' : '#ffd079', m.x, m.y - 0.34, m.z, 0.288, 0.337, 0.288, 2)
        b.column('#f5aa31', m.x, m.y - 0.88, m.z, 0.03, 0.074, 0.38)
      } else {
        b.column('#f7b041', m.x, m.y - 0.36, m.z, 0.146, 0.29, 0.43, 12)
        b.column('#fdcc68', m.x, m.y - 0.59, m.z, 0.324, 0.324, 0.07)
        lit.stonework('#ffdd79', m.x, m.y - 0.69, m.z, 0.1, 0.1, 0.1, 1)
        b.pole(trim, m.clone().add(v(0, -0.32, 0)), m, 0.035)
      }
      prev = p
    }
  }
  for (const k of [-1, 1]) {
    rope(v(-4.36, 6.24, k * 3.6), v(-7.36, 4.8, k * 3.32), 4, 0.42, false)
    b.column(wood, -2.42, 4.66, k * 6.81, 0.072, 0.105, 3.14)
    b.stonework(trim, -2.42, 6.32, k * 6.81, 0.15, 0.16, 0.15, 1)
    rope(v(-4.36, 6.24, k * 3.6), v(-2.42, 6.25, k * 6.81), 5, 0.19, false)
    rope(v(-7.52, 2.62, 0), v(-7.52, 2.6, k * 3.35), 4, 0.44, true)
  }
  b.finish(g)
  if (style !== 'flags') {
    const m = lit.finish(g)
    m.material.dispose()
    const basic = new T.MeshBasicMaterial({ vertexColors: true })
    const lamps = new T.Mesh(m.geometry, basic)
    g.remove(m)
    g.add(lamps)
    if (style === 'lamps') {
      const points = new T.BufferGeometry()
      points.setAttribute('position', new T.Float32BufferAttribute(lights, 3))
      const halo = new T.Points(
        points,
        new T.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending,
          uniforms: { warm: { value: 0 } },
          vertexShader: `void main(){
          vec4 p=modelViewMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*p;
          gl_PointSize=clamp(1900.*projectionMatrix[1][1]/(-p.z),8.,220.);
        }`,
          fragmentShader: `uniform float warm;
        void main(){
          float r=length(gl_PointCoord-.5)*2.;
          gl_FragColor=vec4(1.,.35,.065,warm*pow(max(0.,1.-r),3.4));
        }`,
        }),
      )
      halo.name = 'LanternLight'
      g.add(halo)
    }
  }
}
function planter(g: T.Group, id: Seed) {
  const b = paint(541)
  const { rand, pole, add } = b
  const { petal, heart } = seeds[id]
  const blooms = paint(128)
  const n = id === 'sun' ? 5 : id === 'bell' ? 12 : 9
  for (let i = 0; i < n; i++) {
    const x = (i % 2 ? -0.37 : 0.41) + rand() * 0.15,
      z = (i / (n - 1) - 0.5) * 1.61 + 0.047 * sin(i * 4),
      y = 0.78 + rand() * 0.31 + (i % 2 ? 0 : 0.52) + (id === 'sun' ? 0.34 : 0)
    const head = v(x - 0.11, y, z + 0.145 * sin(i))
    pole('#44803b', v(x, 0, z), head, 0.031, 0.021)
    for (let k = 0; k < 3; k++) {
      const sign = k % 2 ? 1 : -1
      add(
        new T.IcosahedronGeometry(1, 1).scale(0.31, 0.095, 0.128),
        k % 2 ? leaf : moss,
        x + 0.17 * sign,
        0.24 + k * 0.19,
        z,
        0,
        sin(i),
        0.57 * sign,
      )
    }
    if (id === 'bell') {
      for (let j = 0; j < 3; j++) {
        const xh = head.x + 0.09 * sin(i + j)
        blooms.column(j === 1 ? '#b99cff' : petal, xh, head.y - 0.22 * j, head.z, 0.064, 0.169, 0.223, 7)
        blooms.stonework(heart, xh, head.y - 0.22 * j - 0.12, head.z, 0.066, 0.078, 0.065)
      }
    } else {
      const r = id === 'sun' ? 0.395 : id === 'poppy' ? 0.302 : 0.254
      const forward = v(-1, 0.63 + rand() * 0.38, 0.42 * sin(i * 6.22 + 1.3)).normalize()
      const right = v(0, 0, 1).cross(forward).normalize()
      const vertical = forward.clone().cross(right).normalize()
      const parts = id === 'poppy' ? 5 : id === 'sun' ? 12 : 8
      for (let k = 0; k < parts; k++) {
        const a = (tau * k) / parts
        const spoke = right.clone().multiplyScalar(cos(a)).addScaledVector(vertical, sin(a))
        const pos = head.clone().addScaledVector(spoke, r * 0.63)
        const geo = new T.SphereGeometry(1, 8, 5).scale(r * 0.485, r * (id === 'poppy' ? 0.5 : 0.253), r * 0.141)
        geo.applyMatrix4(new T.Matrix4().makeBasis(spoke, forward.clone().cross(spoke), forward))
        blooms.add(
          geo,
          k % 2 ? petal : new T.Color(petal).lerp(new T.Color('#ffffff'), 0.14).getStyle(),
          pos.x,
          pos.y,
          pos.z,
        )
      }
      const center = head.clone().addScaledVector(forward, 0.048)
      blooms.stonework(heart, center.x, center.y, center.z, r * 0.34, r * 0.32, r * 0.33, 1)
    }
  }
  b.finish(g)
  const heads = blooms.finish(g, id === 'moon' ? 0x21696d : 0x271615)
  heads.name = 'Flowers'
}
function trophy(g: T.Group, style: Home['token']) {
  if (style === 'bare') return
  g.position.set(4.93, 2.57, 0.1)
  const b = paint(122)
  b.column(wood, 0, 0.14, 0, 1.18, 1.35, 0.4)
  b.column(trim, 0, 0.38, 0, 1.21, 1.19, 0.08)
  if (style === 'wind') {
    b.column(cream, 0, 1.35, 0, 0.44, 0.8, 2)
    b.column('#c43e35', 0, 2.72, 0, 0, 0.84, 0.94)
    const rotor = paint(65)
    for (let i = 0; i < 4; i++) {
      const a = (i * tau) / 4
      rotor.box('#ffe3a1', 0, 0.78 * cos(a), 0.78 * sin(a), 0.09, 1.27, 0.29, 0, 0, a)
    }
    const wheel = rotor.finish(g)
    wheel.name = 'Wheel'
    wheel.position.set(0.71, 2, 0)
  } else if (style === 'ice') {
    for (let i = 0; i < 10; i++) {
      const x = 0.63 * sin(i * 2.4),
        z = 0.63 * cos(i * 2.4)
      b.column(i % 2 ? '#7be0ef' : '#72a1f6', x, 1.41, z, 0.045, 0.42, 1.67 + sin(i), 5)
    }
    b.column('#c8ffff', 0, 1.81, 0, 0.05, 0.48, 3.17, 6)
  } else if (style === 'flame') {
    b.column('#d32f22', 0, 1.41, 0, 0.72, 0.67, 2.1, 8)
    b.column(teal, 0, 2.64, 0, 0.1, 1.3, 0.91, 8)
    for (let i = 0; i < 8; i++)
      b.box('#ffc255', 0.67 * cos((i * tau) / 8), 1.38, 0.67 * sin((i * tau) / 8), 0.15, 1.61, 0.36, (-i * tau) / 8)
  } else {
    b.column(trim, 0, 0.87, 0, 0.14, 0.414, 0.88)
    const star = new T.Group()
    star.name = 'Astrolabe'
    star.position.y = 1.89
    g.add(star)
    for (let i = 0; i < 3; i++)
      ring(star, 0.9 + 0.15 * i, 0.052, i === 1 ? '#bb99ff' : '#ffe38b').rotation.set(i * 0.87, i * 1.42, 0)
    star.add(new T.Mesh(new T.IcosahedronGeometry(0.46, 2), glow('#ffdc78')))
  }
  b.finish(g)
}

const seats = [v(-1.18, 3.56, perchZ), v(-1.18, 3.56, -perchZ)]
function pet(g: T.Group, id: Guest, index: number) {
  const flying = ['fin', 'luna', 'carp', 'jelly', 'ray', 'drake'].includes(id)
  const mat = new T.MeshLambertMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    emissive: id === 'jelly' || id === 'luna' ? 0x394462 : 0x231e19,
  })
  const moth = id === 'luna' ? butterfly() : undefined
  const model = id === 'wool' ? cloudSheep() : id === 'fin' ? glassFish() : id === 'luna' ? moth!.body : shape(id)
  model.computeBoundingBox()
  const box = model.boundingBox!
  const size = box.getSize(v())
  const scale = Math.min(2.03 / Math.max(size.x, size.z), 1.96 / size.y)
  g.position.copy(seats[index])
  g.position.y -= box.min.y * scale
  g.userData = { y: g.position.y, flying, scale, id }
  g.rotation.y = index === 0 ? -2.07 : 2.07
  g.scale.setScalar(scale)
  g.add(new T.Mesh(model, mat))
  if (moth)
    for (const k of [-1, 1]) {
      const wing = new T.Mesh(moth.wing, mat)
      wing.scale.z = k
      wing.name = 'Moth' + k
      g.add(wing)
    }
}

// Slot meshes are local to this rig. Replacing a plant must not dispose
// the castle material or the instanced wildlife flying beside it.
function dispose(g: T.Group) {
  const geometries = new Set<T.BufferGeometry>(),
    materials = new Set<T.Material>()
  g.traverse((obj) => {
    if (obj instanceof T.Mesh || obj instanceof T.Points) {
      geometries.add(obj.geometry)
      for (const m of Array.isArray(obj.material) ? obj.material : [obj.material]) materials.add(m)
    }
  })
  geometries.forEach((geometry) => geometry.dispose())
  materials.forEach((material) => material.dispose())
  g.removeFromParent()
}

export function homeRig(hull: T.Group) {
  const root = new T.Group()
  root.name = 'MovingHome'
  root.visible = false
  hull.add(root)
  const parts = new Map<string, T.Group>()
  function slot(name: string, key: string, make: (g: T.Group) => void) {
    const current = parts.get(name)
    if (current?.userData.key === key) return current
    if (current) dispose(current)
    const group = new T.Group()
    make(group)
    group.name = name
    group.userData.key = key
    root.add(group)
    group.traverse((obj) => obj.layers.enable(2))
    parts.set(name, group)
    return group
  }
  let welcome = -1,
    since = -8
  let dust: T.InstancedMesh<T.OctahedronGeometry, T.MeshBasicMaterial> | undefined
  const particle = new T.Object3D()
  const update = (h: Home, t: number, night: number, preview = false) => {
    root.visible = h.built
    if (!h.built) return
    slot('Gallery', 'wood', terrace)
    const crown = slot('Arbour', h.tree, (g) => tree(g, h.tree))
    crown.rotation.z = 0.018 * sin(t * 1.72)
    const cord = slot('Bunting', h.trim, (g) => garland(g, h.trim))
    cord.rotation.x = 0.009 * sin(t * 2.1)
    const light = cord.getObjectByName('LanternLight')
    if (light instanceof T.Points) light.material.uniforms.warm.value = 0.095 + night * (0.52 + 0.04 * sin(t * 2))
    const reward = slot('Souvenir', h.token, (g) => trophy(g, h.token))
    const wheel = reward.getObjectByName('Wheel'),
      star = reward.getObjectByName('Astrolabe')
    if (wheel) wheel.rotation.x = t * 1.82
    if (star) star.rotation.y = 0.67 * t
    h.beds.forEach((bed, i) => {
      const plant = slot('Bed' + i, bed?.seed ?? '-', (g) => {
        g.position.set(rear - 0.45, 3.13, beds[i])
        if (bed) planter(g, bed.seed)
      })
      if (!bed) return
      plant.scale.y = 0.23 + 0.77 * bed.growth
      plant.rotation.z = sin(i + t * 2.73) * 0.053
      const flowers = plant.getObjectByName('Flowers')!
      flowers.visible = bed.growth >= 0.48
      flowers.scale.x = flowers.scale.z = 0.67 + 0.33 * bed.growth
    })
    h.guests.forEach((guest, i) => {
      const g = slot('Nest' + i, guest ?? '-', (o) => {
        if (guest) pet(o, guest, i)
      })
      const flower = guest && h.garlands[guest]
      slot('Wreath' + i, flower || '-', (group) => {
        if (!flower) return
        group.position.copy(seats[i])
        const b = paint(5)
        for (let j = 0; j < 17; j++) {
          const a = (j * tau) / 17,
            x = cos(a) * 0.96,
            z = sin(a) * 0.96
          b.stonework(leaf, x, -0.01, z, 0.192, 0.12, 0.194)
          for (let k = 0; k < 5; k++)
            b.stonework(
              seeds[flower].petal,
              x + 0.095 * cos(k * 1.256),
              0.08,
              z + 0.095 * sin(k * 1.256),
              0.082,
              0.063,
              0.081,
            )
          b.stonework(seeds[flower].heart, x, 0.13, z, 0.069, 0.062, 0.069)
        }
        b.finish(group)
      })
      if (!guest) return
      const a = t * 2.8 + 2 * i
      const age = t - since
      const bounce = preview && i === welcome && age < 1.42 ? Math.abs(sin(age * 4.45)) * (1 - age / 1.42) : 0
      g.position.y = g.userData.y + (g.userData.flying ? 0.54 + 0.18 * sin(a) : 0) + bounce * 0.72
      g.rotation.y = (i === 0 ? -2.07 : 2.07) + 0.32 * sin(t * 1.2 + i) + 0.18 * sin(t * 2.26)
      g.rotation.z = (g.userData.flying ? 0.16 * cos(a) : 0.06 * sin(a)) + 0.3 * bounce
      g.scale.y = g.userData.scale * (1 + 0.047 * sin(a))
      if (guest === 'luna')
        for (const k of [-1, 1]) g.getObjectByName('Moth' + k)!.rotation.x = -k * (0.51 + 0.67 * sin(t * 7))
    })
    if (!dust) {
      dust = new T.InstancedMesh(new T.OctahedronGeometry(0.054), glow('#fff69a'), 76)
      dust.instanceMatrix.setUsage(T.DynamicDrawUsage)
      dust.frustumCulled = false
      dust.layers.enable(2)
      root.add(dust)
    }
    const fireflies = night > 0.26 || h.pressed.length >= 3
    dust.visible = fireflies || h.tree === 'sakura' || h.tree === 'maple'
    if (dust.visible) {
      dust.count = fireflies ? 76 : 34
      dust.material.color.set(fireflies ? '#fff99b' : h.tree === 'maple' ? '#ffad43' : '#ffb9cb')
      for (let i = 0; i < dust.count; i++) {
        const a = t * 0.5 + i * 2.4,
          f = (t * 0.21 + 0.619 * i) % 1
        if (fireflies) particle.position.set(-6.22 + 1.4 * sin(a), 2.71 + f * 2.65, sin(i * 5.3 + t * 0.29) * 6.11)
        else particle.position.set(1 + 1.83 * cos(a) - 7 * f, 6.64 - 5.2 * f, perchZ + 1.87 * sin(a))
        particle.scale.setScalar((1 + 0.56 * sin(t * 3 + i)) * sin(f * Math.PI))
        particle.scale.y *= fireflies ? 1.38 : 0.48
        particle.rotation.set(a, a, t)
        particle.updateMatrix()
        dust.setMatrixAt(i, particle.matrix)
      }
      dust.instanceMatrix.needsUpdate = true
    }
    if (preview) root.updateMatrixWorld()
  }
  return {
    root,
    update,
    greet(index: number, time: number) {
      welcome = index
      since = time
    },
  }
}
