import { routeAt, next, visible, hourHint } from '../clouds/routes'
import * as T from 'three'
import { cos, sin, v, damp, ground, tau } from '../math'
import { distance } from '../world'
import { sculpt } from './models'
import { awake, singers, songs, type Singer } from './songs'
import { deck, gate, routePoint } from './islet'
import type { SkyView } from './view'
import type { Walker } from '../walk'

const black = '#1a253c',
  ivory = '#fffbdf',
  gold = '#ffbf41',
  blue = '#44d9db'
const hues = ['#ff6357', '#ff9e3f', gold, '#76f6a9', '#4abbae', '#6684fa', '#c37ede']
export function shape(id: Singer) {
  const { oval: o, stroke: line, loft, finish } = sculpt()
  const fox = id === 'fox',
    deer = id === 'hart',
    rabbit = id === 'hare'
  const coat = fox ? '#f5feff' : deer ? '#bd692f' : '#ffdfdc'
  const signs = [-1, 1]
  if (fox || deer || rabbit) {
    const h = deer ? 1.17 : 0.47
    o(coat, -0.25, 0, 0, 1.14, 0.65, 0.61)
    o(ivory, -0.18, -0.28, 0, 0.85, 0.43, 0.52)
    o(coat, 0.64, h * 0.52, 0, 0.48, h * 0.8, 0.45, -0.35)
    o(coat, 1.02, h, 0, 0.64, 0.57, 0.59)
    o(ivory, 1.46, h - 0.15, 0, 0.45, 0.27, 0.33)
    o(black, 1.85, h - 0.09, 0, 0.107)
    for (const k of signs) {
      const ear = rabbit ? 1 : 0.43
      o(coat, 0.87, h + 0.37 + ear * 0.58, k * 0.32, 0.19, ear, 0.2, 0.37)
      o(
        rabbit ? '#ed8b99' : fox ? '#66bfec' : '#efcc79',
        0.95,
        h + 0.39 + ear * 0.58,
        k * 0.35,
        0.15,
        ear * 0.77,
        0.16,
        0.37,
      )
      for (const x of [-0.9, 0.38]) {
        const l = deer ? 1.11 : 0.63
        o(coat, x, -l * 0.57, k * 0.35, 0.21, l * 0.72, 0.18, x * 0.34)
        o(deer ? '#4d2e29' : ivory, x - 0.1, -l * 1.22, k * 0.35, 0.3, 0.18, 0.19)
      }
      if (deer) {
        line(gold, 0.072, [
          [0.95, 1.55, k * 0.2],
          [0.73, 1.96, k * 0.77],
          [0.1, 2.61, k * 1.13],
          [-0.67, 2.89, k * 1.38],
        ])
        line(gold, 0.051, [
          [0.56, 2.09, k * 0.9],
          [0.69, 2.57, k * 0.98],
          [0.53, 3, k * 1.14],
        ])
        line(gold, 0.042, [
          [0.15, 2.56, k * 1.16],
          [-0.2, 3.15, k * 1.25],
        ])
        for (let i = 0; i < 7; i++) o(ivory, -1 + i * 0.18, 0.19 + 0.13 * sin(i * 2), k * 0.53, 0.083)
      }
      if (rabbit)
        for (let i = 0; i < 5; i++)
          o('#e65a87', 1.08 + 0.19 * cos((i * tau) / 5), h + 0.27 + 0.19 * sin((i * tau) / 5), k * 0.52, 0.127)
    }
    if (fox)
      for (const k of [-1, 0, 1]) {
        o('#d2f7ff', -1.56, 0.35, k * 0.51, 1.07, 0.36, 0.36, -0.56, k * 0.47)
        o('#7cbdef', -2.33, 0.87, k * 0.93, 0.46, 0.24, 0.23, -0.62, k * 0.47)
      }
    else o(ivory, -1.41, 0.2, 0, 0.34)
  } else if (id === 'jelly') {
    o('#48abc7', 0, 0.53, 0, 1.17, 0.97, 1.17)
    o('#ffe49b', 0, 0.05, 0, 0.78, 0.54, 0.78)
    for (let i = 0; i < 12; i++) {
      const a = (i * tau) / 12
      o('#96f8ff', cos(a), 0.12, sin(a), 0.36, 0.3, 0.36)
      line(
        i % 2 ? '#ffbac1' : '#a4fff8',
        0.039,
        Array.from({ length: 9 }, (_, j) => [
          cos(a) * 0.89 + 0.23 * sin(j + i),
          -0.32 * j,
          0.87 * sin(a) + 0.22 * cos(j * 0.8 + i),
        ]),
      )
      o('#ffffc2', 0.9 * cos(a), 1.08, 0.9 * sin(a), 0.068)
    }
  } else if (id === 'ray') {
    o('#46409c', 0, 0, 0, 1.92, 0.48, 1.05)
    line(blue, 0.052, [
      [-1, 0, 0],
      [-3, -0.26, 0],
      [-5, 0.37, 0],
      [-6, 0.18, 0],
    ])
    for (const k of signs) {
      loft(
        [
          [0.19, 0, 0.37, 0.42, 1.6],
          [0.25, 0.06, 1, 0.33, 1.32],
          [0.02, 0.13, 2.15, 0.18, 0.72],
          [-0.76, 0.55, 3.44, 0.1, 0.32],
          [-1.1, 0.94, 3.97, 0.01, 0.01],
        ],
        (_, y, z) => new T.Color(z > 0.83 || y < -0.4 ? '#7cfbfc' : '#5344b8'),
        k,
        18,
        14,
      )
      for (let i = 0; i < 8; i++) o(ivory, 0.42 * cos(i * 3) - i * 0.09, 0.45, k * (0.8 + i * 0.3), 0.06)
    }
  } else if (id === 'carp') {
    o('#ff9631', 0, 0, 0, 1.42, 0.59, 0.51)
    o(ivory, 0.18, -0.28, 0, 1.06, 0.38, 0.4)
    o('#ffce38', -0.17, 0.55, 0, 0.56, 0.19, 0.061, 0.35)
    for (const k of signs) {
      o('#eb5332', -1.61, k * 0.29, 0, 0.73, 0.26, 0.11, -k * 0.59)
      o(gold, -0.24, -0.16, k * 0.72, 0.83, 0.09, 0.33, 0, k * 0.64)
      for (let i = 0; i < 3; i++) o('#d93a21', -0.65 + i * 0.61, 0.19, k * (i === 1 ? 0.43 : 0.36), 0.24, 0.23, 0.086)
      line(gold, 0.025, [
        [1.28, -0.13, 0.16 * k],
        [1.44, -0.36, 0.43 * k],
        [1.19, -0.53, 0.63 * k],
      ])
    }
  } else if (id === 'pip') {
    o('#127987', 0, 0, 0, 0.92, 0.72, 0.64)
    o('#ffe5a0', 0.25, -0.13, 0, 0.81, 0.59, 0.57)
    o('#143956', 0.59, 0.54, 0, 0.64)
    o(gold, 1.24, 0.48, 0, 0.35, 0.13, 0.17)
    for (const k of signs) {
      o(gold, 0.39, 1.06, k * 0.1, 0.47, 0.108, 0.118, -0.7)
      o('#ff8547', 0.77, 0.32, k * 0.53, 0.15)
      o(gold, -1.09, 0.03, 0.23 * k, 0.91, 0.1, 0.15, -0.13, k * 0.2)
      for (let i = 0; i < 5; i++)
        o(
          i === 4 ? ivory : '#23c4c2',
          -0.49 + i * 0.18,
          0.18,
          k * (1.33 - 0.15 * i),
          0.27,
          0.12,
          1.08,
          0.16,
          k * (-0.64 + i * 0.12),
        )
    }
  } else {
    line('#2c9d99', 0.33, [
      [-4, 0.32, 0],
      [-2.3, -0.2, 0],
      [-0.26, 0.09, 0],
      [1, 0.48, 0],
      [1.7, 0.78, 0],
    ])
    o('#3aa2a7', 0.12, 0, 0, 1.31, 0.65, 0.6)
    o('#6ddbba', 1.52, 0.75, 0, 0.84, 0.66, 0.7)
    o('#ffefc5', 2.09, 0.53, 0, 0.69, 0.33, 0.47)
    for (let i = 0; i < 7; i++) {
      o(hues[i], -3.9 + i * 0.58, 0.52 + 0.22 * cos(i), 0, 0.21, 0.34, 0.09, 0.3)
      for (const k of signs)
        o(hues[i], -0.99 + 0.24 * i, 0.04, k * (1.85 - 0.12 * i), 0.49, 0.14, 1.68, 0.26, k * (-0.78 + i * 0.14))
    }
    for (const k of signs)
      line(gold, 0.093, [
        [1.44, 1, k * 0.35],
        [0.83, 1.77, k * 0.65],
        [0.14, 2.03, k * 0.85],
      ])
  }
  if (id !== 'jelly')
    for (const k of signs) {
      const [x, y, z] =
        id === 'pip'
          ? [0.95, 0.67, 0.49]
          : id === 'drake'
            ? [1.93, 0.89, 0.54]
            : id === 'ray'
              ? [1.42, 0.16, 0.55]
              : id === 'carp'
                ? [1.03, 0.11, 0.35]
                : [1.39, (deer ? 1.17 : 0.47) + 0.09, 0.4]
      o(black, x, y, k * z, 0.128)
      o(ivory, x + 0.07, y + 0.065, k * (z + 0.076), 0.048)
    }
  return finish()
}

// Independent lanes in castle coordinates keep the eight families readable
// together. Flocks fan out behind the leader and turn inward at rest.
const lanes = {
  pip: [12, 12, 10],
  jelly: [19, 6, -18],
  fox: [3, 4, 14],
  carp: [15, 15, 23],
  hart: [11, 5, -17],
  hare: [10, 4, 25],
  ray: [20, 18, -13],
  drake: [17, 15, 13],
}
const counts = { pip: 6, fox: 2, hart: 2, hare: 3, jelly: 5, ray: 2, carp: 7, drake: 1 }
function flock(root: T.Group, id: Singer) {
  const [front, altitude, lateral] = lanes[id]
  const s = songs[id],
    number = counts[id],
    night = id === 'ray' || id === 'jelly'
  const m = night
    ? new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
    : new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, emissive: 0x201a16 })
  const model = new T.InstancedMesh(shape(id), m, number)
  model.visible = false
  model.name = 'Singer-' + id
  model.frustumCulled = false
  model.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const clock = { value: 0 }
  m.customProgramCacheKey = () => id
  m.onBeforeCompile = (shader) => {
    shader.uniforms.songTime = clock
    const deform =
      id === 'jelly'
        ? `
      transformed.x+=smoothstep(0.,2.4,-position.y)*.42*sin(phase+position.y);
      transformed.xz*=1.+.11*sin(phase);
      transformed.y*=1.-.13*sin(phase);`
        : id === 'pip' || id === 'drake' || id === 'ray'
          ? `
      float wing=smoothstep(.57, ${id === 'pip' ? '2.2' : '3.4'},abs(position.z));
      transformed.y+=wing*sin(phase)*${id === 'pip' ? '1.25' : '1.7'};
      transformed.y+=smoothstep(1.4,4.,-position.x)*sin(.65*phase+position.x)*.57;`
          : id === 'carp'
            ? `transformed.z+=smoothstep(.1,2.,-position.x)*sin(phase+position.x)*.42;`
            : `transformed.x+=smoothstep(.25,1.4,-position.y)*sin(phase+position.x*2.)*.29;
       transformed.z+=smoothstep(1.,2.5,-position.x)*sin(phase*.6)*.26;`
    shader.vertexShader =
      'uniform float songTime;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nfloat phase=songTime + instanceMatrix[3].z*.23;' + deform,
      )
  }
  root.add(model)
  const dummy = new T.Object3D(),
    points = Array.from({ length: number }, () => v())
  const target = v(),
    lift = v(),
    up = v(0, 1, 0)
  const animal = id === 'fox' || id === 'hart' || id === 'hare'
  let blend = 0,
    rest = 0
  return (j: SkyView, w: Walker, t: number, dt: number) => {
    const sky = j.sky,
      profile = j.data.sky,
      p = w.position,
      gap = distance(p, s)
    const side = profile.flying.includes(id)
    const route=side && w.flight.stage==='fly' && routeAt(j.data.target)
    const lead=route && !visible(j.data.clouds,route) && !hourHint(route,j.revisit.hour) &&
      ((route==='ice'&&id==='fox')||(route==='flame'&&id==='carp')||(route==='stars'&&id==='ray')) ? next(j.data.clouds,route):undefined
    const guide =
      id === 'pip' &&
      side &&
      profile.route > 0 &&
      profile.route < 3 &&
      j.data.target?.x === routePoint(profile.route).x &&
      j.data.target.z === gate.z
    const appear = !model.visible
    model.visible = side || (!j.cruising && gap < 98 && awake(id, j.revisit.hour, sky.weather, sky.rainbow))
    if (!model.visible) return
    const close = sky.near === id
    rest = damp(rest, w.horizontalSpeed < 0.6 ? 1 : 0, 2.5, dt)
    if (m instanceof T.MeshLambertMaterial) m.emissive.setScalar(j.revisit.hour === 3 ? 0.11 : 0.018)
    const alarm = close && sky.startled > 0
    const ready = close && (sky.answered || sky.listening)
    const pull = side ? 1 : ready ? (sky.answered ? 0.72 : 0.41) : 0
    blend = appear || gap > 80 ? pull : damp(blend, pull, 2.3, dt)
    const friend = (profile.trust[id] ?? 0) >= 60
    const group = singers.indexOf(id)
    const count = side && !friend ? Math.max(1, Math.ceil(number * 0.6)) : number
    model.count = count
    clock.value = t * (id === 'pip' ? 9 : night ? 2.35 : 4.2)
    for (let i = 0; i < count; i++) {
      const q = i / count,
        a = tau * q + t * (animal ? 0.29 : 0.52),
        k = i % 2 ? 1 : -1
      const radius = (alarm ? 30 : 11) + 2.7 * sin(i)
      const x = s.x + cos(a) * radius,
        z = s.z + sin(a) * radius
      const y = id === 'drake' ? deck + 14 : id === 'ray' ? 43 : animal ? 2.3 : 11
      const bob = sin(t * 2.3 + i * 4)
      target.set(x, (id === 'drake' ? 0 : ground(x, z)) + y + bob * (animal ? 0.49 : 2.2) + (alarm ? 7 : 0), z)
      const flying = w.flight.tuck
      const sign = k * Math.sign(lateral)
      lift.set(
        front - i * 4.5 + 1.4 * cos(a),
        altitude + bob * 1.65 + flying * (animal ? 4 : 2),
        sign * (Math.abs(lateral) + flying * 4 + 1.3 * cos(a) + 0.8 * i),
      )
      if (friend && w.horizontalSpeed < 0.55 && sky.bell > 0)
        lift.set(cos(a + group) * 23, 12 + group * 1.6, sin(a + group) * 23)
      lift.applyAxisAngle(up, w.heading).add(p)
      if (guide && i === 0) {
        const next = routePoint(profile.route)
        const f = Math.min(0.83, 21 / Math.max(1, distance(next, p)))
        lift.set(
          p.x + (next.x - p.x) * f,
          Math.max(p.y + 12, profile.route === 2 ? deck + 11 : 17),
          p.z + (next.z - p.z) * f - 10 + 3 * sin(t * 2),
        )
      }
      if(lead && i===0){
        const k=Math.min(.87,27/Math.max(1,distance(p,lead)))
        lift.set(p.x+(lead.x-p.x)*k+4*cos(t),p.y+10+2*bob,p.z+(lead.z-p.z)*k+4*sin(t))
      }
      target.lerp(lift, blend)
      const point = points[i]
      if (appear || point.distanceToSquared(target) > 115 ** 2) point.copy(target)
      point.lerp(target, 1 - Math.exp(-dt * (3 - q)))
      const floor = w.onIsland && distance(point,p)<28 ? w.terrain(point.x,point.z) : ground(point.x, point.z)
      point.y = Math.max(point.y, floor + 2)
      const dx = point.x - p.x,
        dz = point.z - p.z,
        r = Math.hypot(dx, dz)
      const buffer = (id === 'drake' || id === 'ray' ? 14 : 10) + flying * 5
      if (r < buffer && r > 0.001 && Math.abs(point.y - p.y - 10) < 12) {
        point.x = p.x + (buffer * dx) / r
        point.z = p.z + (buffer * dz) / r
      }
      const yaw = lead && i===0 ? Math.atan2(p.z-lead.z,lead.x-p.x) :
        guide && i === 0
          ? Math.PI
          : side
            ? w.heading + sign * (0.14 + 1.94 * rest) + (friend ? 0.32 : 0.12) * sin(a)
            : ready
              ? Math.atan2(point.z - p.z, p.x - point.x)
              : -a - Math.PI * 0.5
      dummy.position.copy(point)
      dummy.rotation.set(0.13 * bob, yaw, 0.12 * cos(a), 'YXZ')
      const scale =
        (i === 0 ? 1.42 : 0.88) * (id === 'drake' || id === 'ray' ? 1.64 : 1) * (1 + (close ? 0.11 * sky.pulse : 0))
      dummy.scale.setScalar(scale * (j.presence?.[id] ?? 1))
      dummy.updateMatrix()
      model.setMatrixAt(i, dummy.matrix)
    }
    model.instanceMatrix.needsUpdate = true
  }
}

export function wildlife(root: T.Group) {
  const groups = new Map<Singer, ReturnType<typeof flock>>()
  return (j: SkyView, w: Walker, t: number, dt: number) => {
    for (const id of singers) {
      if (
        !groups.has(id) &&
        (j.data.sky.flying.includes(id) ||
          (!j.cruising && distance(w.position, songs[id]) < 98 && awake(id, j.revisit.hour, j.sky.weather, j.sky.rainbow)))
      )
        groups.set(id, flock(root, id))
      groups.get(id)?.(j, w, t, dt)
    }
  }
}
