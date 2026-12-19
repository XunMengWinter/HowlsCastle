import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { cos, sin, tau, v, random } from '../math'

// All creatures face +X. Bake small details and painted markings into the
// vertex colours so a whole school can be drawn with a single material.
export function sculpt() {
  const pieces: T.BufferGeometry[] = []
  function paint(g: T.BufferGeometry, pigment: string | number[]) {
    const a = g.attributes.position,
      colors: number[] = []
    if (typeof pigment === 'string') {
      const c = new T.Color(pigment)
      for (let i = 0; i < a.count; i++) colors.push(c.r, c.g, c.b)
    }
    g.setAttribute('color', new T.Float32BufferAttribute(typeof pigment === 'string' ? colors : pigment, 3))
    g.deleteAttribute('uv')
    pieces.push(g)
  }
  function oval(color: string, x: number, y: number, z: number, a: number, b = a, c = a, roll = 0, yaw = 0) {
    const g = new T.SphereGeometry(1, 12, 9)
    paint(g.scale(a, b, c).rotateZ(roll).rotateY(yaw).translate(x, y, z), color)
  }
  function stroke(color: string, r: number, points: number[][]) {
    const path = new T.CatmullRomCurve3(points.map(([x, y, z]) => v(x, y, z)))
    paint(new T.TubeGeometry(path, points.length * 3, r, 6, false), color)
  }
  // Smooth elliptical cross sections along the spine, or across a flipper.
  function loft(
    sections: number[][],
    pigment: (q: number, y: number, z: number) => T.Color,
    side = 0,
    steps = 42,
    n = 32,
  ) {
    const axis = new T.CatmullRomCurve3(sections.map(([x, y, z]) => v(x, y, z)))
    const radius = new T.CatmullRomCurve3(sections.map((s, i) => v(s[3], s[4], i)))
    const xyz: number[] = [],
      rgb: number[] = [],
      triangles: number[] = []
    for (let i = 0; i <= steps; i++) {
      const q = i / steps,
        p = axis.getPoint(q),
        r = radius.getPoint(q)
      for (let j = 0; j < n; j++) {
        const a = (tau * j) / n,
          y = cos(a),
          z = sin(a)
        xyz.push(p.x + (side ? z * r.y : 0), p.y + y * r.x, side ? p.z * side : p.z + z * r.y)
        const c = pigment(q, y, z)
        rgb.push(c.r, c.g, c.b)
        if (i) {
          const l = i * n + j,
            h = i * n + ((j + 1) % n)
          if (side === 1) triangles.push(l - n, l, h, h, h - n, l - n)
          else triangles.push(l - n, h, l, h, l - n, h - n)
        }
      }
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
    g.setIndex(triangles)
    g.computeVertexNormals()
    paint(g, rgb)
  }
  function finish() {
    const model = mergeGeometries(pieces)
    pieces.forEach((g) => g.dispose())
    return model
  }
  return { oval, stroke, loft, finish }
}

export function cloudSheep() {
  const { oval, stroke, finish } = sculpt()
  const coal = '#432f3d'
  oval('#fff4dd', 0, 0, 0, 1.05, 0.73, 0.68)
  const rand = random(601)
  for (let i = 0; i < 42; i++) {
    const y = (2 * i) / 41 - 1,
      r = Math.sqrt(1 - y * y),
      a = i * 2.399
    oval(y < -0.45 ? '#efd4b0' : '#fffbdf', 0.84 * r * cos(a) - 0.1, 0.56 * y, 0.53 * r * sin(a), 0.29 + rand() * 0.15)
  }
  oval('#fff4e6', -1.25, 0.32, 0, 0.31)
  oval('#ae4033', 0.8, 0.04, 0, 0.25, 0.66, 0.62, -0.23)
  oval('#f4ad39', 1.02, -0.63, 0, 0.19, 0.19, 0.19)
  oval(coal, 1.12, 0.17, 0, 0.51, 0.53, 0.54, 0.4)
  oval('#865459', 1.52, -0.01, 0, 0.24, 0.23, 0.29)
  for (const k of [-1, 1]) {
    for (const x of [-0.59, 0.49]) {
      oval('#5e4146', x, -0.77, k * 0.34, 0.14, 0.31, 0.14, -0.28)
      oval('#332638', x - 0.05, -0.97, k * 0.34, 0.145, 0.14, 0.145)
    }
    oval('#f49e7d', 1.01, 0.31, 0.62 * k, 0.24, 0.125, 0.44, -0.35, k * 0.35)
    const curl = Array.from({ length: 18 }, (_, i) => {
      const a = i * 0.38,
        r = 0.28 - 0.011 * i
      return [1.12 + r * cos(a), 0.49 + r * sin(a), k * (0.45 + i * 0.01)]
    })
    stroke('#ebae53', 0.087, curl)
    oval('#150e28', 1.54, 0.23, 0.29 * k, 0.093, 0.125, 0.085)
    oval('#fff9db', 1.605, 0.27, 0.31 * k, 0.036)
    oval('#462a32', 1.734, 0.02, 0.105 * k, 0.03, 0.045, 0.036)
    oval('#fffae0', 1.26, 0.66, 0.23 * k, 0.25)
  }
  oval('#fffae0', 1.42, 0.65, 0, 0.225)
  return finish()
}

export function glassFish() {
  const { oval, loft, finish } = sculpt()
  loft(
    [
      [-1, 0, 0, 0.01, 0.01],
      [-0.62, 0, 0, 0.1, 0.09],
      [-0.1, 0, 0, 0.27, 0.22],
      [0.46, 0, 0, 0.32, 0.24],
      [0.89, 0, 0, 0.2, 0.16],
      [1.12, 0.02, 0, 0.01, 0.01],
    ],
    (_, y) => new T.Color(y < -0.28 ? '#e2fffb' : y < 0.04 ? '#ffdb79' : y < 0.58 ? '#13d2da' : '#117294'),
    0,
    22,
    20,
  )
  for (const k of [-1, 1]) {
    oval('#ffad45', -1.02, 0.2 * k, 0, 0.42, 0.13, 0.057, -0.64 * k)
    oval('#0b3552', 0.77, 0.078, 0.178 * k, 0.1)
    oval('#ffffcf', 0.8, 0.11, 0.23 * k, 0.044)
    loft(
      [
        [0.25, 0, 0, 0.05, 0.31],
        [0.11, 0.05, 0.4, 0.05, 0.4],
        [-0.33, 0.18, 0.91, 0.035, 0.26],
        [-0.81, 0.35, 1.27, 0.002, 0.01],
      ],
      (q, _, z) => new T.Color(q > 0.85 || z > 0.84 ? '#ffce66' : z < -0.65 ? '#268ac0' : '#97fffb'),
      k,
      12,
      10,
    )
    for (let i = 0; i < 4; i++) oval('#f8ffe8', 0.39 - i * 0.22, 0.115, (0.23 - i * 0.03) * k, 0.038)
  }
  oval('#2297ad', -0.14, 0.25, 0, 0.37, 0.12, 0.04, 0.35)
  return finish()
}

export function butterfly() {
  const body = sculpt(),
    wing = sculpt()
  body.oval('#ffbd5e', 0, 0, 0, 0.54, 0.075, 0.076)
  for (const k of [-1, 1])
    body.stroke('#ffe7ac', 0.016, [
      [0.3, 0, 0],
      [0.58, 0.18, k * 0.1],
      [0.73, 0.22, k * 0.25],
    ])
  const { oval } = wing
  oval('#5542a1', 0.18, 0, 0.52, 0.45, 0.045, 0.7, 0, 0.57)
  oval('#8ff9fe', 0.17, 0.014, 0.49, 0.357, 0.043, 0.59, 0, 0.57)
  oval('#f9ffdb', 0.25, 0.021, 0.52, 0.21, 0.044, 0.49, 0, 0.64)
  oval('#8060cb', -0.35, 0, 0.43, 0.35, 0.048, 0.47, 0, -0.47)
  oval('#79eddc', -0.34, 0.012, 0.43, 0.29, 0.049, 0.41, 0, -0.47)
  oval('#8673ee', -0.44, 0.043, 0.54, 0.164, 0.037, 0.15)
  oval('#fff0a3', -0.42, 0.053, 0.52, 0.103, 0.04, 0.103)
  oval('#adf6fa', -0.76, 0, 0.62, 0.44, 0.022, 0.042, 0, 0.19)
  for (let i = 0; i < 5; i++) oval('#ffefaf', -0.1 + i * 0.21, 0.035, 0.92 + 0.1 * sin(i), 0.043)
  return { body: body.finish(), wing: wing.finish() }
}

export function leviathan() {
  const { oval, stroke, loft, finish } = sculpt()
  const navy = new T.Color('#14396a'),
    azure = new T.Color('#3e98b0'),
    pearl = new T.Color('#fff2cf')
  const back = (q: number, y: number, z: number) => {
    const edge = y + 0.065 * sin(10 * q) + 0.025 * sin(27 * q)
    if (edge < -0.27) return pearl.clone().lerp(azure, 0.15 + 0.09 * cos(z * 49))
    if (edge < -0.19) return new T.Color('#fcd07d')
    return azure.clone().lerp(navy, 0.11 + 0.75 * y + 0.055 * sin(q * 57 + y * 10))
  }
  loft(
    [
      [-65, 1, 0, 0.2, 0.4],
      [-54, 0, 0, 2.2, 2.5],
      [-43, 0.3, 0, 3.6, 3.6],
      [-27, 0.6, 0, 6.7, 6],
      [-8, 0, 0, 10.8, 9.5],
      [11, 0.1, 0, 13.1, 12.4],
      [28, 0.3, 0, 13.5, 13.1],
      [44, 0.2, 0, 12, 12.4],
      [55, 0.1, 0, 8.4, 9],
      [60, 0.5, 0, 4.3, 5.2],
      [61, 0.4, 0, 0.04, 0.05],
    ],
    back,
    0,
    96,
    88,
  )
  const edge = (q: number, y: number, z: number) =>
    new T.Color(q > 0.93 || z < -0.9 ? '#f6cd81' : y < -0.2 ? '#dcf5f0' : z > 0.85 ? '#7bd4d3' : '#236995')
  const rand = random(147)
  for (const k of [-1, 1]) {
    loft(
      [
        [-57, 1, 0, 1.45, 6],
        [-60, 1.6, 6, 1.8, 8],
        [-63, 2.4, 13, 1.53, 6],
        [-68, 3, 20, 0.92, 3],
        [-75, 4, 26, 0.04, 0.03],
      ],
      edge,
      k,
    )
    loft(
      [
        [21, -3, 8, 2, 5],
        [16, -5, 14, 2.3, 7],
        [7, -8, 21, 1.63, 6],
        [-5, -11, 26, 1.2, 4],
        [-23, -12, 32, 0.03, 0.1],
      ],
      edge,
      k,
    )
    oval('#16304a', 35, -1.5, k * 12.88, 1.88, 1.72, 0.67)
    oval('#ffcc74', 35.1, -1.5, k * 13.24, 1.47, 1.39, 0.5)
    oval('#102338', 35.1, -1.5, k * 13.43, 1.15, 1.16, 0.5)
    oval('#fffbee', 35.57, -1.03, k * 13.91, 0.35)
    stroke('#254264', 0.21, [
      [39, -2.8, k * 12.4],
      [47, -3.5, k * 11.4],
      [54, -3.1, k * 8.9],
      [59, -2.1, k * 5],
      [60, -1.6, 0],
    ])
    for (let i = 0; i < 102; i++) {
      const x = rand() * 54 - 11,
        a = 0.08 + rand() * 0.74
      const r = x < 11 ? 9.2 + (x + 11) * 0.139 : 13.1 - 0.0033 * (x - 28) ** 2
      const size = 0.12 + rand() ** 3 * 0.59
      oval(i % 5 === 0 ? '#ffdd94' : '#b5eee4', x, r * sin(a), k * r * cos(a), size * 1.5, size, size)
    }
    for (let i = 0; i < 6; i++) {
      const f = i / 7
      stroke('#86babe', 0.112, [
        [5, -11.8 + 5 * f, k * (4 + 6 * f)],
        [24, -12.8 + 5 * f, k * (4 + 7 * f)],
        [42, -11.5 + 4 * f, k * (3 + 7 * f)],
        [55, -7.3 + 3 * f, k * (3 + 5 * f)],
        [59, -3.5 + f, k * (2 + 2 * f)],
      ])
    }
  }
  oval('#226894', -21, 8, 0, 8.2, 2.5, 1, -0.56)
  return finish()
}
