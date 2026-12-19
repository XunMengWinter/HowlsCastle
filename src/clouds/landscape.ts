import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { sin, cos, tau, random, v } from '../math'
import { havens, ids, type Haven } from './routes'

const light = '#fff4c9',
  stone = '#decda5',
  rose = '#b74230',
  ink = '#394354',
  gold = '#eaa742',
  bronze = '#94542d'
const up = v(0, 1, 0)
export function glow(color: string, opacity = 1) {
  return new T.MeshBasicMaterial({
    color,
    side: T.DoubleSide,
    transparent: opacity < 1,
    opacity,
    depthWrite: opacity >= 1,
  })
}
export function ring(group: T.Object3D, r: number, w: number, c: string, arc = tau, opacity = 1) {
  const m = new T.Mesh(new T.TorusGeometry(r, w, 6, 80, arc), glow(c, opacity))
  group.add(m)
  return m
}

// Bake each fixed or articulated section to a single draw. Coordinates are
// local to a level landing terrace, with the scenic skyline to its far side.
export function paint(seed: number) {
  const parts: T.BufferGeometry[] = []
  const rand = random(seed)
  function add(shape: T.BufferGeometry, colour: string, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) {
    const g = shape.index ? shape.toNonIndexed() : shape
    g.deleteAttribute('uv')
    g.rotateZ(rz).rotateX(rx).rotateY(ry).translate(x, y, z)
    const c = new T.Color(colour)
    const a = new Float32Array(g.attributes.position.count * 3)
    for (let i = 0; i < a.length; i += 3) c.toArray(a, i)
    g.setAttribute('color', new T.BufferAttribute(a, 3))
    parts.push(g)
  }
  function column(c: string, x: number, y: number, z: number, a: number, b: number, h: number, sides = 12, angle = 0) {
    add(new T.CylinderGeometry(a, b, h, sides), c, x, y, z, 0, angle)
  }
  function box(c: string, x: number, y: number, z: number, a: number, b: number, d: number, ry = 0, rz = 0, rx = 0) {
    add(new T.BoxGeometry(a, b, d), c, x, y, z, rx, ry, rz)
  }
  function stonework(c: string, x: number, y: number, z: number, a: number, b: number, d: number, fine = 0) {
    add(new T.IcosahedronGeometry(1, fine).scale(a, b, d), c, x, y, z, 0, rand() * tau)
  }
  function pole(c: string, a: T.Vector3, b: T.Vector3, r: number, end = r, n = 7) {
    const g = new T.CylinderGeometry(end, r, a.distanceTo(b), n)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up, b.clone().sub(a).normalize()))
    add(g, c, (a.x + b.x) * 0.5, (a.y + b.y) * 0.5, (a.z + b.z) * 0.5)
  }
  function finish(parent: T.Object3D, emission = 0x171422) {
    const g = mergeGeometries(parts)
    const m = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, emissive: emission }))
    parts.forEach((s) => s.dispose())
    parts.length = 0
    m.receiveShadow = true
    parent.add(m)
    return m
  }
  return { add, column, box, stonework, pole, finish, rand }
}
type Brush = ReturnType<typeof paint>

const palettes = {
  wind: ['#bbce68', '#dc9d43', '#ae6741', '#724237', '#ffec92'],
  ice: ['#c8f4ff', '#79c9de', '#4394b8', '#285588', '#9dfbff'],
  flame: ['#6f9e72', '#a8855a', '#624c56', '#2c3446', '#ffb659'],
  stars: ['#647878', '#bfae89', '#777087', '#393756', '#edce90'],
}
function platform(id: Haven, b: Brush) {
  const { column, stonework, box, rand, add, pole } = b
  const [turf, lip, rock, deep, edge] = palettes[id]
  const ice = id === 'ice',
    ruin = id === 'stars'
  const n = ice ? 6 : ruin ? 12 : 40
  column(turf, 0, -0.66, 0, 36, 36, 1.32, n)
  column(lip, 0, -1.62, 0, 36, 35, 0.87, n)
  column(rock, 0, -4.9, 0, 35, 29, 6, n)
  column(deep, 0, -10, 0, 29, 13, 6.2, n)
  column(rock, 0, -14, 0, 14, 6, 4, n)
  for (let i = 0; i < 54; i++) {
    const a = (tau * i) / 54,
      x = cos(a),
      z = sin(a),
      r = 29 + rand() * 4
    if (ice) {
      const h = 9 + rand() * 17
      column(i % 3 ? rock : lip, r * 0.9 * x, -h * 0.52 - 2, r * 0.9 * z, 3.2, 0.01, h, 5)
      column(i % 4 ? turf : edge, r * x, -1.35, r * z, 3.4, 3, 3, 6)
      if (i % 2 === 0) column('#99eaff', r * x, 1.3, r * z, 0.02, 2.8, 4 + rand() * 5, 5)
    } else if (ruin) {
      box(i % 2 ? lip : stone, 34.7 * x, -1.28, 34.7 * z, 3.3, 2.7, 3.8, -a)
      box(i % 3 ? deep : rock, 29 * x, -5, 29 * z, 5.8, 5 + rand() * 8, 4.4, -a)
      column(lip, 28 * x, -11, 28 * z, 1.6, 0.1, 4 + rand() * 6, 5)
    } else {
      stonework(i % 3 ? rock : deep, r * x, -5.6, r * z, 4.5, 4 + rand() * 6, 5.2)
      stonework(i % 4 ? turf : lip, r * x, -0.6, r * z, 5.3, 1.2 + rand() * 1.1, 4.2, 1)
    }
    if (i % 3 === 0) {
      const s = rand() * 2.1 + 0.4
      stonework(rock, x * (40 + rand() * 10), -6 - rand() * 15, z * (40 + rand() * 10), s, s * 1.5, s)
    }
    if (!ice && i % 2) {
      const l = 5 + rand() * 12
      for (let j = 0; j < l; j++) {
        const t = j / l
        stonework(
          id === 'wind' ? '#799a38' : '#33705a',
          x * 36 + sin(j) * 0.46,
          -1 - j * 0.79,
          z * 36 + 0.43 * cos(j),
          1.5 - t,
          1.3 - t * 0.6,
          1.4 - t,
        )
      }
    }
  }
  column(ruin ? '#363558' : ice ? '#5eacc4' : id === 'flame' ? '#885237' : '#d7b470', 0, 0.02, 0, 19.5, 19.5, 0.04, 64)
  for (let i = 0; i < 60; i++) {
    const a = (tau * i) / 60
    box(i % 5 ? lip : edge, 19 * cos(a), 0.055, 19 * sin(a), i % 5 ? 0.97 : 2.3, 0.085, 1.75, -a)
    if (i % 5 === 0 || ruin) box(edge, 13 * cos(a), 0.055, 13 * sin(a), i % 5 ? 0.5 : 1.5, 0.05, 0.23, -a)
  }
  for (let i = 0; i < 650; i++) {
    const a = rand() * tau,
      r = 21 + rand() * 12,
      x = cos(a) * r,
      z = sin(a) * r
    if (ice || ruin) {
      if (i % 3 === 0) stonework(i % 2 ? turf : edge, x, 0.22, z, 0.18, 0.2 + rand() * 0.43, 0.19)
    } else {
      const h = 0.45 + rand()
      pole('#649044', v(x, 0, z), v(x + 0.28, h, z), 0.074, 0.026, 4)
      if (i % 2) add(new T.OctahedronGeometry(0.19 + rand() * 0.17), i % 5 ? edge : light, x + 0.28, h, z)
    }
  }
}

// Soft light around the paper lamps and stars. One billboard batch, no
// screen passes, and depth-tested against the ship and ruins.
function haze(root: T.Group, n: number, c: string) {
  const material = new T.ShaderMaterial({
    uniforms: { tint: { value: new T.Color(c) } },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `varying vec2 uvp;
    void main(){
      uvp=uv;
      vec4 p=modelViewMatrix*instanceMatrix[3];
      p.xy+=position.xy*length(instanceMatrix[0].xyz);
      gl_Position=projectionMatrix*p;
    }`,
    fragmentShader: `varying vec2 uvp; uniform vec3 tint;
    void main(){
      float q=max(0.,1.-length(uvp-.5)*2.);
      gl_FragColor=vec4(tint,q*q*q*.76);
    }`,
  })
  const veil = new T.InstancedMesh(new T.PlaneGeometry(1, 1), material, n)
  veil.frustumCulled = false
  root.add(veil)
  return veil
}

function harbour(root: T.Group, b: Brush) {
  const { column, pole, box, stonework, rand } = b
  const { dx: x, dz: z } = havens.wind
  column('#f5dbac', x, 8, z, 3.9, 6.3, 16, 16)
  column(bronze, x, 2, z, 6.25, 6.4, 2.2, 16)
  for (const h of [6, 14, 15.3]) column('#914835', x, h, z, 6 - h * 0.083, 6.2 - h * 0.083, 0.57, 16)
  column(rose, x, 19, z, 0.4, 5.6, 7, 16)
  stonework(gold, x, 22.6, z, 0.72, 1.3, 0.72, 1)
  for (let i = 0; i < 10; i++) {
    const a = (i * tau) / 10
    box(ink, x + 4.8 * cos(a), 10, z + 4.8 * sin(a), 0.5, 2.1, 1.1, -a)
  }
  const hub = new T.Group()
  hub.position.set(x + 4.1, 15, z + 4.1)
  hub.rotation.y = 0.79
  root.add(hub)
  const rotor = paint(47)
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI * 0.5
    rotor.pole(bronze, v(), v(14 * cos(a), 14 * sin(a), 0), 0.36, 0.17)
    rotor.box(light, 8.3 * cos(a) - 1.42 * sin(a), 8.3 * sin(a) + 1.42 * cos(a), 0, 10.6, 2.65, 0.22, 0, a)
    for (let j = 0; j < 6; j++)
      rotor.box(
        j % 5 ? gold : rose,
        (3.5 + 1.86 * j) * cos(a) - 1.44 * sin(a),
        (3.5 + 1.86 * j) * sin(a) + 1.44 * cos(a),
        0.146,
        0.23,
        2.85,
        0.1,
        0,
        a,
      )
  }
  rotor.stonework(bronze, 0, 0, 0, 1.65, 1.65, 1.65, 1)
  const blades = rotor.finish(hub)
  for (const [u, w] of [
    [21, -22],
    [-30, 4],
    [-27, 16],
  ]) {
    box('#e5ca99', u, 2.5, w, 8, 5, 6)
    for (const k of [-1, 1]) {
      box(rose, u, 6.15, w + 1.83 * k, 9, 0.5, 5, 0, 0, k * 0.61)
      box(ink, u + k * 2, 2.9, w + 3.04, 1.1, 1.6, 0.14)
    }
    box(bronze, u, 1.4, w + 3.06, 1.72, 2.9, 0.19)
  }
  for (let i = 0; i < 30; i++) box('#985d3b', 24 + i * 0.71, 0.15, 6, 0.68, 0.43, 5)
  for (let i = 0; i < 10; i++) {
    const a = (i * tau) / 10
    const p = v(31 * cos(a), 0, 31 * sin(a))
    pole(bronze, p, p.clone().setY(6), 0.18, 0.1)
    for (let j = 0; j < 6; j++)
      box(j % 2 ? light : rose, p.x + j * 0.56, 5.5 - 0.2 * j, p.z + 0.37 * sin(j), 0.64, 1.1 - j * 0.14, 0.14)
  }
  // Mark the actual north-facing spoke of the wind rose.
  const needle = new T.Mesh(new T.ConeGeometry(2.2, 8, 4), glow('#fff7aa'))
  needle.rotation.x = -Math.PI * 0.5
  needle.position.set(0, 0.42, -13)
  needle.scale.z = 0.12
  root.add(needle)
  // A sky schooner leaves the wooden jetty when the north sail opens.
  const shipyard = paint(44)
  for (let i = -5; i <= 5; i++) {
    const width = 2.65 - i * i * 0.077
    shipyard.box(i % 2 ? '#894426' : '#9e5c30', 0, 0.026 * i * i, i * 1.38, width * 2, 2.6 - i * i * 0.034, 1.44)
    shipyard.box(gold, 0, 1.17 + 0.026 * i * i, i * 1.38, width * 2 + 0.2, 0.18, 1.46)
  }
  for (const k of [-1, 1]) {
    shipyard.pole(bronze, v(0, 1, k * 3.3), v(0, k > 0 ? 10 : 14, k * 3.3), 0.17, 0.11)
    for (let i = 0; i < 10; i++) {
      const width = (10 - i) * 0.61
      shipyard.box(
        i === 6 || i === 1 ? rose : light,
        0.78 * sin(i * 0.32),
        2.9 + i * (k > 0 ? 0.66 : 1.02),
        k * 3.3 + width * 0.36,
        0.16,
        k > 0 ? 0.68 : 1.04,
        width,
      )
    }
  }
  const schooner = shipyard.finish(root)
  const fleet = Array.from({ length: 3 }, (_, i) => {
    const brush = paint(140 + i)
    const r = i === 0 ? 4.5 : 3.9
    for (let j = 0; j < 14; j++)
      brush.stonework(
        j % 2 ? light : [rose, '#368a85', gold][i],
        Math.cos((j * tau) / 14) * r * 0.67,
        0,
        Math.sin((j * tau) / 14) * r * 0.67,
        r * 0.38,
        r * 1.26,
        r * 0.38,
        2,
      )
    brush.column(bronze, 0, -r * 1.82, 0, r * 0.52, r * 0.34, 2.4)
    for (const k of [-1, 1])
      for (const l of [-1, 1])
        brush.pole(ink, v(k * r * 0.38, -r * 1.65, l * r * 0.23), v(k * r * 0.68, -r * 0.67, l * r * 0.42), 0.064)
    const ship = brush.finish(root)
    return { ship, x: [10, -52, 15][i], z: [-55, -8, 51][i], y: 14 + rand() * 9 }
  })
  return (t: number, done: boolean, burst: number) => {
    const lift = done ? 1 - burst / 10 : 0
    schooner.position.set(44 + lift * 4, 4 + 1.1 * sin(t) + lift * 11, 14 + lift * 18 * sin(t * 0.26))
    schooner.rotation.z = 0.08 * sin(t)
    blades.rotation.z = t * 0.14 + (done ? t * 0.84 : 0)
    needle.visible = !done
    for (const [i, m] of fleet.entries()) {
      m.ship.position.set(
        m.x + 6 * cos(t * 0.24 + i),
        m.y + 2.6 * sin(t * 0.51 + i) + (done ? 12 - burst : 0),
        m.z + 8 * sin(t * 0.32 + i),
      )
      m.ship.rotation.z = 0.09 * sin(t * 0.55 + i)
    }
  }
}

function glacier(root: T.Group, b: Brush) {
  const { dx: x, dz: z } = havens.ice
  const { pole, stonework, rand, add } = b
  const crystal = (x: number, y: number, z: number, r: number, h: number, angle: number) => {
    const c = new T.CylinderGeometry(r * 0.81, r, h, 5)
    add(c, rand() > 0.5 ? '#4288df' : '#599ecd', x, y, z, 0, 0, angle)
    add(
      new T.ConeGeometry(r * 0.81, 3.6, 5),
      '#cbffff',
      x - (h * 0.5 + 1.8) * sin(angle),
      y + (h * 0.5 + 1.8) * cos(angle),
      z,
      0,
      0,
      angle,
    )
  }
  pole('#457094', v(x, 0, z), v(x, 15, z), 2.3, 0.9)
  for (let i = 0; i < 28; i++) {
    const a = i * 2.4,
      h = 13 + rand() * 9,
      r = 5 + rand() * 8
    const tip = v(x + cos(a) * r, h, z + sin(a) * r)
    pole('#95cfe4', v(x, h * 0.46, z), tip, 0.7, 0.23)
    crystal(tip.x, h + 1, tip.z, 1.3 + rand(), 4 + rand() * 5, rand() * 0.8 - 0.4)
    for (let j = 0; j < 4; j++)
      stonework('#dffbff', tip.x + rand() * 4 - 2, h + 2, tip.z + rand() * 4 - 2, 0.72, 1.6, 0.71)
  }
  for (let i = 0; i < 14; i++) {
    const a = (tau * i) / 14
    crystal(cos(a) * 30, 3, sin(a) * 30, 1 + rand() * 2, 3 + rand() * 5, 0.44 * sin(a))
  }
  const aurora = new T.Group()
  root.add(aurora)
  const mat = new T.ShaderMaterial({
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { time: { value: 0 }, strength: { value: 1 } },
    vertexShader: `uniform float time; varying vec2 st;
    void main(){
      st=uv;
      vec3 p=position;
      p.z+=9.*sin(p.x*.085+time*.31)+5.*cos(p.x*.12-time*.3);
      p.y+=6.*sin(p.x*.066+time*.55);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
    fragmentShader: `uniform float time,strength; varying vec2 st;
    void main(){
      vec3 c=mix(vec3(.08,.96,.76),vec3(.62,.21,1.),st.y);
      float ray=.6+.2*sin(st.x*98.+time)+.16*sin(st.x*384.+time*2.);
      float fade=smoothstep(0.,.12,st.y)*pow(1.-st.y,1.6)*sin(3.14159*st.x);
      gl_FragColor=vec4(c,ray*fade*strength);
    }`,
  })
  for (const k of [-1, 1]) {
    const veil = new T.Mesh(new T.PlaneGeometry(168, 42, 128, 1), mat)
    veil.position.set(-29, 29 + k * 6, -32)
    veil.rotation.y = k * 0.52 - 1
    aurora.add(veil)
  }
  return (t: number, done: boolean) => {
    mat.uniforms.time.value = t
    mat.uniforms.strength.value = done ? 1.65 : 0.16
  }
}

function lanternCity(root: T.Group, b: Brush) {
  const { column, box, pole, stonework } = b
  const { dx: x, dz: z } = havens.flame
  const jade = '#265763'
  // A vermilion pavilion with four layers of sweeping, tiled eaves.
  for (let floor = 0; floor < 4; floor++) {
    const y = 1 + floor * 6.8,
      r = 6.6 - floor * 0.89
    column('#9b3227', x, y + 2.7, z, r, r, 5.4, 8)
    for (let i = 0; i < 8; i++) {
      const a = (i * tau) / 8
      box('#ffbc5b', x + cos(a) * r, y + 2.95, z + sin(a) * r, 0.28, 3.1, r * 0.5, -a)
      pole(rose, v(x + r * cos(a), y, z + r * sin(a)), v(x + r * cos(a), y + 5, z + r * sin(a)), 0.37)
      const tip = v(x + r * 1.61 * cos(a), y + 6.9, z + r * 1.61 * sin(a))
      pole(gold, v(x + r * 0.79 * cos(a), y + 7, z + r * 0.79 * sin(a)), tip, 0.23, 0.08)
      stonework('#ed592f', tip.x, y + 5.7, tip.z, 0.48, 0.97, 0.48, 1)
    }
    column(gold, x, y + 5.2, z, r * 1.48, r * 1.53, 0.42, 8)
    column(jade, x, y + 6.3, z, r * 0.77, r * 1.53, 2, 8)
  }
  column(jade, x, 30, z, 0, 4.6, 6, 8)
  column(gold, x, 34, z, 0.1, 0.4, 5, 8)
  stonework(gold, x, 36, z, 0.54, 0.83, 0.54, 1)
  for (const dx of [-1, 1]) {
    column(rose, -23, 6, dx * 7, 0.69, 1, 12)
    column(ink, -23, 1, dx * 7, 1.04, 1.2, 2)
    box(gold, -23, 10, 0, 1, 0.44, 18)
    box('#97252f', -23, 12, dx * 5, 2, 1.03, 11, 0, 0, dx * 0.09)
    box(ink, -23, 12.7, dx * 5, 2.6, 0.4, 12, 0, 0, dx * 0.09)
  }
  for (let i = 0; i < 16; i++) {
    const a = (i * tau) / 16
    const u = 30 * cos(a),
      w = 30 * sin(a)
    column(rose, u, 3, w, 0.18, 0.22, 6)
    stonework('#ff7038', u, 6, w, 1.23, 1.81, 1.23, 1)
    column(gold, u, 4.45, w, 0.54, 0.61, 0.38)
  }
  const lightPool = haze(root, 144, '#ff902e')
  const lamps = new T.InstancedMesh(new T.CylinderGeometry(0.71, 0.51, 1.58, 8), glow('#ff843a'), 144)
  const fire = new T.InstancedMesh(new T.SphereGeometry(0.27, 6, 5), glow('#fffddc'), 144)
  const m = new T.Object3D()
  for (const batch of [lamps, fire]) {
    batch.frustumCulled = false
    root.add(batch)
  }
  return (t: number, done: boolean, burst: number, lights: number) => {
    const n = done ? 144 : 12 + lights * 24
    lightPool.count = lamps.count = fire.count = n
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996 + t * 0.04,
        f = (i * 0.41759 + t * 0.039) % 1,
        r = 25 + f * 28 + 8 * sin(i * 7)
      m.position.set(cos(a) * r, 2 + f * 52 + sin(a * 6), sin(a) * r)
      m.rotation.z = sin(2 * a) * 0.19
      // The closest lamps drift upwards before crossing the panorama lens.
      const nearLens = T.MathUtils.smoothstep(cos(a-2.33),.87,.98)
      m.position.y += nearLens*24
      m.scale.setScalar(0.54 + 0.66 * sin(Math.PI * f) + burst * 0.016)
      m.updateMatrix()
      lamps.setMatrixAt(i, m.matrix)
      m.position.y -= m.scale.y * 0.8
      m.updateMatrix()
      fire.setMatrixAt(i, m.matrix)
      m.scale.multiplyScalar(7)
      m.updateMatrix()
      lightPool.setMatrixAt(i, m.matrix)
    }
    lightPool.instanceMatrix.needsUpdate = lamps.instanceMatrix.needsUpdate = fire.instanceMatrix.needsUpdate = true
  }
}

function observatory(root: T.Group, b: Brush) {
  const { dx: x, dz: z } = havens.stars
  const { column, box, stonework, rand, pole } = b
  const pale = '#f7e5c8',
    slate = '#756783'
  for (let i = 0; i < 14; i++) {
    const a = (tau * i) / 14,
      u = 30 * cos(a),
      w = 30 * sin(a)
    const h = (i < 3 || i > 11 ? 1.7 : i === 6 || i === 7 || i === 9 || i === 10 ? 12 : 7) + rand() * 1.2
    column(slate, u, 0.75, w, 2.91, 3.12, 1.5, 8)
    column(stone, u, h / 2 + 1, w, 1.47, 1.92, h, 12)
    for (const y of [2, h + 0.53, h + 1.5]) column(y === h + 0.53 ? gold : pale, u, y, w, 2.1, 2.32, 0.68, 12)
    if (i === 6 || i === 9) {
      const arch = new T.TorusGeometry(6.7, 1.13, 6, 24, Math.PI)
      const mid = a + tau / 28
      b.add(arch, stone, 29.3 * cos(mid), 14, 29.3 * sin(mid), 0, -mid - Math.PI / 2)
    }
    if (h > 6) {
      column('#e2a049', u, 3, w, 1.99, 2, 0.37)
      column(pale, u, h - 0.18, w, 1.74, 1.72, 0.55)
      for (let j = 0; j < 5; j++) {
        const a = (j * tau) / 5
        pole('#bcc1bf', v(u + 1.89 * cos(a), 3, w + 1.89 * sin(a)), v(u + 1.49 * cos(a), h, w + 1.49 * sin(a)), 0.09)
      }
    }
    for (let n = 0; n < 6; n++) stonework(slate, u + rand() * 5 - 2, 1.18, w + rand() * 5 - 2, 1.66, 0.8, 1)
  }
  for (let i = 0; i < 15; i++)
    box(i % 3 ? pale : slate, -7 - i * 2.7, -i * 0.7, -34 - i * 1.4, 4.5, 0.71, 7, -0.46, i * 0.02)
  column(slate, x, 5, z, 5, 7, 10)
  column(gold, x, 11, z, 6, 5, 2)
  const axis = new T.Group()
  axis.position.set(x, 25, z)
  root.add(axis)
  const orb = new T.Mesh(new T.IcosahedronGeometry(3.9, 3), glow('#ffcd75'))
  axis.add(orb)
  const hoops = [0, 1, 2, 3].map((i) => {
    const m = ring(axis, 9 + i * 2, 0.36, i % 2 ? '#d89246' : '#ffe7a2')
    const moon = new T.Mesh(new T.SphereGeometry(1.11, 12, 8), glow(i % 2 ? '#d6fff8' : '#ffefcc'))
    moon.position.x = 9 + i * 2
    m.add(moon)
    return m
  })
  for (let i = 0; i < 24; i++) {
    const a = (tau * i) / 24
    const p = v(x + cos(a) * 8, 11, z + sin(a) * 8)
    pole(gold, p, p.clone().setY(13.8), 0.22, 0.032)
  }
  const core = haze(root, 1, '#ffd473')
  const corona = haze(root, 190, '#deb7ff')
  const meteors = new T.InstancedMesh(new T.OctahedronGeometry(0.21), glow('#ffefac'), 190)
  meteors.frustumCulled = false
  const m = new T.Object3D()
  root.add(meteors)
  return (t: number, done: boolean, burst: number) => {
    for (const [i, h] of hoops.entries()) {
      h.rotation.set(
        i * 0.77 + 0.24 * sin(t * 0.4),
        0.6 + i * 0.81 + t * (done ? 0.28 : 0.025),
        t * (i % 2 ? 1 : -1) * 0.78,
      )
    }
    axis.position.y = 25 + 1.1 * sin(t * 0.7)
    orb.material.color.set(done ? '#fff2a9' : '#779fbf')
    orb.scale.setScalar(done ? 1 + 0.1 * sin(t * 2) : 0.64)
    m.position.copy(axis.position)
    m.scale.setScalar(done ? 36 : 14)
    m.updateMatrix()
    core.setMatrixAt(0, m.matrix)
    core.instanceMatrix.needsUpdate = true
    corona.visible = meteors.visible = done
    if (!done) return
    for (let i = 0; i < 190; i++) {
      const a = i * 2.4,
        f = (t * (burst ? 0.24 : 0.075) + i * 0.47123 + 0.38 * sin(i * 5.7) + 1) % 1
      m.position.set(cos(a) * (25 + (i % 30)) + 16 * f, 64 - f * 63, sin(a) * (25 + (i % 30)))
      m.rotation.z = 0.31
      m.scale.set(0.66, burst ? 8 : 2, 0.66)
      m.updateMatrix()
      meteors.setMatrixAt(i, m.matrix)
      m.scale.setScalar(burst ? 7 : 3)
      m.updateMatrix()
      corona.setMatrixAt(i, m.matrix)
    }
    corona.instanceMatrix.needsUpdate = meteors.instanceMatrix.needsUpdate = true
  }
}

export function landscape(id: Haven) {
  const root = new T.Group()
  root.name = 'Cloud-' + id
  const h = havens[id]
  root.position.set(h.x, h.y, h.z)
  const b = paint(384 + ids.indexOf(id))
  platform(id, b)
  const animate = { wind: harbour, ice: glacier, flame: lanternCity, stars: observatory }[id](root, b)
  b.finish(root, id === 'ice' ? 0x113251 : id === 'stars' ? 0x27213e : 0x171422)
  const fog = haze(root, 42, id === 'ice' ? '#488ea8' : '#677b99')
  const puff = new T.Object3D()
  for (let i = 0; i < 42; i++) {
    const a = i * 2.4,
      r = 36 + 19 * sin(i)
    puff.position.set(cos(a) * r, -16 - b.rand() * 12, sin(a) * r)
    puff.scale.setScalar(12 + b.rand() * 18)
    puff.updateMatrix()
    fog.setMatrixAt(i, puff.matrix)
  }
  return { root, animate }
}
