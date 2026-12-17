import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { cos, random, sin, tau, v } from '../math'
import { beat, herder, hillside, meadowPoint } from './layout'

// Screen landmarks measured at the opening pose. Invert the ground projection
// once, then let the flock graze entirely in 3D without following the camera.
const positions = [
  [583, 648], [609, 633], [669, 641], [665, 654], [680, 665], [696, 658],
  [706, 650], [720, 643], [736, 651], [742, 641], [761, 642], [763, 657],
  [764, 669], [777, 645], [787, 634], [804, 636], [815, 639], [794, 644],
  [784, 655], [804, 652], [822, 657], [834, 645], [844, 659], [861, 637],
  [879, 639], [868, 650], [865, 663], [861, 678], [877, 692], [896, 642],
  [914, 644], [891, 653], [913, 657], [891, 668], [914, 683], [916, 669],
  [934, 660], [941, 675], [950, 652], [958, 667], [971, 660], [980, 650],
  [986, 684], [1002, 670], [1028, 667], [1054, 676],
]
export const flockSize = positions.length
export const grazingSpots = positions.map(([u, y]) => meadowPoint(u, y + 8.6))
const wool = 0xfff6e7, umber = 0x49342f, ink = 0x382832
const mix = T.MathUtils.smoothstep

function ball(x: number, y: number, z: number, rx: number, ry: number, rz: number, color: number, n = 10) {
  const geo = new T.SphereGeometry(1, n, Math.max(5, Math.round(n * .69)))
  const p = geo.attributes.position, c = new T.Color(color)
  const data = new Float32Array(3 * p.count)
  for (let i = 0; i < p.count; i++) {
    const light = .52 + mix(p.getY(i), -.85, .55) * .53
    data[3*i] = c.r * light
    data[3*i+1] = c.g * light
    data[3*i+2] = c.b * (.16 + light * .88)
  }
  geo.setAttribute('color', new T.BufferAttribute(data, 3))
  return geo.scale(rx, ry, rz).translate(x, y, z)
}

function fleece() {
  const body = ball(0, 0, 0, 1, 1, 1, wool, 24)
  const p = body.attributes.position
  const edge = (x: number) => Math.sign(x) * Math.abs(x) ** .77
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    const tufts = 1 + .049 * cos(11 * x + 5 * z) * sin(12 * z + 6 * y) + .021 * sin(16 * y - x * 14)
    p.setXYZ(i, edge(x) * .531 * tufts, edge(y) * .344 * tufts - .019 * x, edge(z) * .344 * tufts)
  }
  body.computeVertexNormals()
  return mergeGeometries([body, ball(.51, -.07, 0, .115, .143, .093, 0xf1dcbb)])
}

function sheepHead() {
  const parts = [
    ball(-.071, -.062, 0, .18, .17, .151, 0xb29c88),
    ball(-.221, -.1, 0, .166, .145, .137, umber),
    ball(-.33, -.16, 0, .107, .095, .098, 0x30232b),
    ball(-.171, .016, 0, .14, .088, .16, wool),
  ]
  for (const s of [-1, 1]) {
    parts.push(ball(-.139, -.032, s * .165, .064, .06, .119, 0x523836))
    parts.push(ball(-.268, -.081, s * .122, .027, .027, .022, 0x130f12, 6))
  }
  return mergeGeometries(parts)
}

type GrazingSite = {
  floor: typeof hillside
  keeper: { x: number, z: number }
  shift: (i: number, x: number, z: number) => { x: number, z: number, alarm: number, stride: number, heading: number }
}
export function flock(root: T.Group, site?: GrazingSite) {
  const floor = site?.floor ?? hillside
  const guide = site?.keeper ?? herder
  const rand = random(864)
  const sheep = grazingSpots.map((anchor, i) => ({
    ...anchor,
    size: i % 13 === 0 ? .78 : .896 + rand() * .155,
    angle: (rand() - .5) * 1.12 + (i % 7 === 0 ? Math.PI : 0),
    stride: .28 + rand() * .22,
    phase: rand() * tau,
    start: rand() * 14 + .25,
  }))
  const pigment = new T.MeshLambertMaterial({ vertexColors: true })
  const line = new T.MeshBasicMaterial({ side: T.BackSide, color: ink })
  line.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `
      vec3 transformed=position+normal*.041;
    `)
  }
  // All five batches move together. A shared live bound also covers the
  // shepherd's shadow and lets Three skip the flock when driving away.
  const bounds = new T.Sphere(v(guide.x, floor(guide.x, guide.z), guide.z))
  const batch = (shape: T.BufferGeometry, count: number, mat: T.Material, name: string) => {
    const group = new T.InstancedMesh(shape, mat, count)
    group.name = name
    group.boundingSphere = bounds
    group.instanceMatrix.setUsage(T.DynamicDrawUsage)
    root.add(group)
    return group
  }
  const body = batch(fleece(), flockSize, pigment, 'Flock')
  const rim = batch(body.geometry, flockSize, line, 'FleeceOutline')
  const head = batch(sheepHead(), flockSize, pigment, 'GrazingHeads')
  const legs = batch(new T.CylinderGeometry(.065, .041, 1, 6), flockSize * 4,
    new T.MeshLambertMaterial({ color: 0x443431 }), 'Hooves')
  const shade = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec2 delta;
      void main(){
        delta=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader: `varying vec2 delta;
      void main(){
        gl_FragColor=vec4(.18,.205,.093,(1.-smoothstep(.06,1.,dot(delta,delta)))*.56);
      }`,
  })
  const shadow = batch(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), flockSize + 1, shade, 'PastureShadows')
  const dummy = new T.Object3D()
  const c = new T.Color()
  sheep.forEach(({ phase }, i) => {
    c.setRGB(.959 + .04 * sin(phase), .953 + .044 * sin(phase), .94 + .055 * cos(phase))
    body.setColorAt(i, c)
  })
  dummy.position.set(guide.x - .36, floor(guide.x, guide.z) + .04, guide.z)
  dummy.scale.set(1.87, 1, .85)
  dummy.updateMatrix()
  shadow.setMatrixAt(flockSize, dummy.matrix)
  const up = v(0,1,0), vector = v()
  return (t: number) => {
    let radiusSq = 0
    sheep.forEach(({ x: bx, z: bz, angle, phase, size, start, stride }, i) => {
      const sheep = site?.shift(i, bx, bz)
      const x = sheep?.x ?? bx, z = sheep?.z ?? bz
      const alarm = sheep?.alarm ?? 0
      const trot = sheep?.stride ?? 0
      const a = angle + (sheep?.heading ?? 0), ca = cos(a), sa = sin(a)
      // One small step and one step back, with diagonal pairs supporting
      // the body in alternation. No foot moves while it bears weight.
      const returning = t > start + 5.8
      const u = (t - start - (returning ? 5.8 : 0)) / 1.71
      const travel = (s: number) => (returning ? 1 - mix(s, 0, 1) : mix(s, 0, 1)) * stride
      const step = travel(u)
      const cx = x - ca * step, cz = z + sa * step
      const y = floor(cx, cz)
      const breath = .034 * trot * sin(t * 15 + phase) + .011 * sin(12 * beat * t + phase)
      const bob = .027 * sin(Math.PI * 2 * u) * +(u > 0 && u < 1)
      const h = y + (.524 + bob + breath) * size
      dummy.scale.setScalar(size)
      dummy.rotation.set(0, a, .024 * sin(phase + 4 * beat * t), 'YXZ')
      dummy.position.set(cx, h, cz)
      radiusSq = Math.max(radiusSq, bounds.center.distanceToSquared(dummy.position))
      dummy.updateMatrix()
      body.setMatrixAt(i, dummy.matrix)
      rim.setMatrixAt(i, dummy.matrix)
      // A few look towards the castle, the rest nip at the grass in waves.
      const glance = Math.max(alarm, mix(sin(phase * 4 + t * beat * 2), .53, .99))
      const graze = .89 - glance * 1.36 + .067 * sin(phase + 16 * beat * t)
      dummy.rotation.set(0, a + .18 * sin(phase * 1.2 + t * beat * 5), graze, 'YXZ')
      dummy.position.set(cx - .423 * ca * size, h + (.048 + .099 * glance) * size, cz + .423 * sa * size)
      dummy.updateMatrix()
      head.setMatrixAt(i, dummy.matrix)
      for (let j = 0; j < 4; j++) {
        const front = j < 2, side = j % 2 ? 1 : -1
        const move = T.MathUtils.clamp((u - (front === (side === 1) ? 0 : .5)) * 2, 0, 1)
        const hoof = travel(move)
        const kick = (front === (side === 1) ? 1 : -1) * trot
        const dx = (front ? -.308 : .318) * size - hoof + .134 * kick * sin(t * 12 + phase), dz = side * .168 * size
        const fx = x + dx * ca + dz * sa, fz = z - dx * sa + dz * ca
        const fy = floor(fx, fz) + .077 * sin(Math.PI * move) + .13 * Math.max(0, kick * cos(t*12 + phase))
        vector.set((hoof - step) * ca, h - fy - .09 * size, -(hoof - step) * sa)
        dummy.position.set(fx, fy, fz).addScaledVector(vector, .5)
        dummy.scale.set(size, vector.length(), size)
        dummy.quaternion.setFromUnitVectors(up, vector.normalize())
        dummy.updateMatrix()
        legs.setMatrixAt(4 * i + j, dummy.matrix)
      }
      dummy.position.set(cx - .19, y + .034, cz)
      dummy.scale.set(size * 1.89, 1, size * .96)
      dummy.rotation.set(0, a, 0)
      dummy.updateMatrix()
      shadow.setMatrixAt(i, dummy.matrix)
    })
    bounds.radius = Math.sqrt(radiusSq) + 2
    for (const batch of [body, rim, head, legs, shadow]) batch.instanceMatrix.needsUpdate = true
  }
}

export function shepherd(root: T.Group) {
  const figure = new T.Group()
  figure.name = 'Shepherd'
  const { x, z } = herder
  figure.position.set(x, hillside(x, z), z)
  figure.rotation.y = .37
  figure.scale.setScalar(1.117)
  root.add(figure)
  const midnight = 0x23253c, blue = 0x383d63, boots = 0x342b2b, ochre = 0xbd7752
  const paints = new Map<number, T.MeshLambertMaterial>()
  function put(parent: T.Object3D, shape: T.BufferGeometry, color: number, x: number, y: number, z: number) {
    if (!paints.has(color)) paints.set(color, new T.MeshLambertMaterial({ color, side: T.DoubleSide }))
    const part = new T.Mesh(shape, paints.get(color))
    part.position.set(x,y,z)
    parent.add(part)
    return part
  }
  function oval(parent: T.Object3D, color: number, x: number, y: number, z: number, a: number, b: number, d: number) {
    return put(parent, new T.SphereGeometry(1, 12, 9).scale(a,b,d),color,x,y,z)
  }
  function limb(parent: T.Object3D, color: number, r: number, a: T.Vector3, b: T.Vector3) {
    const mid = a.clone().lerp(b,.5)
    const mesh = put(parent, new T.CylinderGeometry(r*.77,r,a.distanceTo(b),9), color,mid.x,mid.y,mid.z)
    mesh.quaternion.setFromUnitVectors(v(0,1,0),b.clone().sub(a).normalize())
  }
  for (const s of [-1,1]) {
    limb(figure, boots, .106, v(0, .88, s*.11), v(s*.122, .096, s*.13))
    oval(figure, boots, s*.122-.046, .082, s*.13, .196, .087, .098)
  }
  // A heavy indigo cape hangs from the shoulders. The lower edge alone
  // catches the gusts, with extra fullness downwind of the figure.
  const cape = new T.PlaneGeometry(1,1,32,14)
  const pos = cape.attributes.position
  put(figure, cape, blue, 0,0,0)
  const head = new T.Group()
  head.position.set(-.105, 1.624, 0)
  figure.add(head)
  oval(head, ochre, -.024, 0, 0, .138,.187,.139)
  oval(head, 0x372c34, .022,.055,0,.156,.15,.157)
  oval(head, ochre, -.15,-.023, .012, .049,.036,.032)
  oval(head, midnight, .048, .145, 0, .2,.098,.18)
  oval(head, 0x1e2037, -.06, .112, 0, .26,.032,.177)
  oval(figure, midnight, -.055, 1.438, 0, .292,.118,.335)
  limb(figure, blue, .113, v(-.035,1.37,.26), v(-.23,1.14,.37))
  limb(figure, blue, .099, v(-.23,1.14,.37), v(-.403,1.357,.352))
  oval(figure, ochre, -.43,1.364,.353,.078,.089,.069)
  limb(figure, midnight, .1, v(-.03,1.35,-.24), v(-.37,1.012,-.26))
  limb(figure, ochre, .059, v(-.37,1.012,-.26), v(-.526,1.066,-.09))
  // Crook tip and shaft form one continuous curve.
  const stick = new T.CatmullRomCurve3([v(-.96,0,.35), v(-.43,1.36,.35),
    v(-.21,2.085,.35), v(-.063,2.234,.35), v(.059,2.185,.35), v(.066,2.07,.35)])
  put(figure, new T.TubeGeometry(stick, 29, .034, 7, false), 0x543a2d, 0,0,0)
  return (t: number, glance = 0) => {
    head.rotation.y = -.23 + .28 * sin(beat * 2 * t) + glance
    head.rotation.z = -.093 * sin(beat*3*t) - .15
    for (let row = 0; row <= 14; row++) {
      const u = row / 14, swing = u * u * (.09 * sin(t * beat * 7 + u * 5) + .057 * cos(t * beat * 11 - u * 4))
      for (let j = 0; j <= 32; j++) {
        const a = j / 32 * tau
        const r = .21 + u * .21 + .026 * cos(a * 8 - u)
        const x = -.093 + u*u*.31 + r * cos(a) + swing
        const y = 1.48 - 1.19*u + u*u*(.064*cos(a*4) + .098*cos(a)) + swing*.37
        pos.setXYZ(row * 33 + j,x,y,r * .93 * sin(a) + swing * .42)
      }
    }
    pos.needsUpdate = true
    cape.computeVertexNormals()
  }
}
