import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { deck, gate, island, tower } from './islet'
import { cos, sin, tau, random, v, ground } from '../math'
import type { Journey } from '../journey'
import { distance } from '../world'

const gold = '#ffce64',
  mint = '#71fff6',
  bronze = '#965628',
  stone = '#e2cda0',
  teal = '#266070'
const glow = (color: string, opacity = 1) =>
  new T.MeshBasicMaterial({ color, side: T.DoubleSide, transparent: opacity < 1, opacity, depthWrite: opacity === 1 })
function hoop(group: T.Group, r: number, width: number, color: string, opacity = 1, arc = tau) {
  const ring = new T.Mesh(new T.TorusGeometry(r, width, 7, 88, arc), glow(color, opacity))
  group.add(ring)
  return ring
}

function garden() {
  const root = new T.Group()
  root.name = 'EchoIsle'
  root.position.set(island.x, deck, island.z)
  const rand = random(7415)
  const pieces: T.BufferGeometry[] = []
  function paint(g: T.BufferGeometry, color: string, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) {
    g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z)
    const geom = g.index ? g.toNonIndexed() : g
    geom.deleteAttribute('uv')
    const count = geom.attributes.position.count,
      c = new T.Color(color),
      colors = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) c.toArray(colors, i * 3)
    geom.setAttribute('color', new T.BufferAttribute(colors, 3))
    pieces.push(geom)
  }
  function rock(color: string, x: number, y: number, z: number, a: number, b: number, c: number, detail = 0) {
    paint(new T.IcosahedronGeometry(1, detail).scale(a, b, c), color, x, y, z, 0, rand() * tau)
  }
  function pillar(
    color: string,
    x: number,
    y: number,
    z: number,
    top: number,
    base: number,
    height: number,
    sides = 10,
  ) {
    paint(new T.CylinderGeometry(top, base, height, sides), color, x, y, z)
  }
  function beam(color: string, a: T.Vector3, b: T.Vector3, r: number, end = r) {
    const g = new T.CylinderGeometry(end, r, a.distanceTo(b), 8)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(v(0, 1, 0), b.clone().sub(a).normalize()))
    paint(g, color, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)
  }
  // A broken volcanic shelf with a flat inner lawn. Flight and feet use the
  // same level; the canopy, outcrops and tower are outside the walking disc.
  pillar('#90b958', 0, -0.62, 0, 35.6, 36.4, 1.24, 64)
  pillar('#786258', 0, -5.3, 0, 36, 24, 9.4, 25)
  pillar('#514852', 0, -14, 0, 24, 5, 11, 19)
  for (let i = 0; i < 66; i++) {
    const a = (i * tau) / 66,
      r = 31 + rand() * 3,
      x = r * cos(a),
      z = r * sin(a)
    const h = 3 + rand() * 5
    rock(['#766161', '#9a8065', '#604e56', '#98715a'][i % 4], x * 0.92, -h * 0.74, z * 0.92, 4 + rand() * 3, h, 5)
    rock(i % 3 ? '#76a34b' : '#a8c45c', x, -0.58, z, 4 + rand() * 2, 1 + rand() * 1.5, 4, 1)
    if (i % 3 === 0) {
      const base = v(x * 1.11, -1, z * 1.11)
      for (let k = 0; k < 8; k++)
        rock(
          k % 2 ? '#346945' : '#5b983d',
          base.x + 0.47 * sin(k),
          base.y - k * 0.9,
          base.z + 0.26 * k,
          1 - k * 0.08,
          1.4,
          0.82,
        )
    }
    if (i % 2) rock('#594959', x * 0.47, -11 - rand() * 4, z * 0.47, 5, 4 + rand() * 5, 5)
  }
  for (let i = 0; i < 18; i++) {
    const a = i * 2.4,
      r = 42 + rand() * 10,
      size = 0.4 + rand() * 2
    rock('#82706a', r * cos(a), -5 - rand() * 17, r * sin(a), size, size * 1.23, size)
  }
  for (let i = 0; i < 1180; i++) {
    const a = i * 2.4,
      r = 13 + rand() * 21
    const x = cos(a) * r,
      z = sin(a) * r
    paint(
      new T.ConeGeometry(0.19, 0.36 + rand() * 0.82, 3),
      i % 2 ? '#accf57' : '#649843',
      x,
      0.28,
      z,
      0,
      a,
      0.34 * sin(a),
    )
    if (i % 3 === 0) rock([ivory, '#ffbc38', '#f98685', '#b5c3ff'][i % 4], x, 0.49 + rand() * 0.45, z, 0.27, 0.22, 0.27)
  }
  for (let i = 0; i < 34; i++) {
    const a = (tau * i) / 34
    paint(new T.BoxGeometry(1.72, 0.116, 1.82), i % 2 ? stone : '#cbb889', 10 * cos(a), 0.015, 10 * sin(a), 0, -a)
  }
  const trees = [
    [-14, 26, 12, 1],
    [6, -29, 8, 0],
    [-17, -23, 13, 1],
    [21, 23, 8, 1],
    [-29, 9, 9, 0],
    [19, -25, 7, 0],
  ]
  for (const [x, z, h, pink] of trees) {
    const tree = v(x, 0, z)
    beam('#673e39', tree, v(x - 0.5, h * 0.69, z), 0.91, 0.5)
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4,
        leaf = v(x + cos(a) * 4, h * (0.65 + rand() * 0.42), z + sin(a) * 3.4)
      beam('#603c35', v(x - 0.24, h * 0.42, z), leaf, 0.46, 0.21)
      rock(pink ? '#e5788b' : '#ba7637', leaf.x, leaf.y, leaf.z, 4, 3.1, 4, 1)
      for (let k = 0; k < 8; k++) {
        const b = rand() * tau
        rock(
          pink ? (k % 3 ? '#ffacac' : '#ffdbca') : k % 3 ? '#ffbd41' : '#f8dc6a',
          leaf.x + cos(b) * 3,
          leaf.y + 1.8 * rand() + 0.6,
          leaf.z + sin(b) * 3,
          2.17,
          1.68,
          2,
          1,
        )
      }
    }
  }
  // Paired stone piers, verdigris spire, suspended bell and gilt ribs.
  const tx = tower.x - island.x,
    tz = tower.z - island.z
  for (const k of [-1, 1]) {
    pillar(stone, tx, 7, tz + k * 4.9, 1.29, 1.75, 14)
    for (const y of [1, 2, 12.6, 14]) pillar(y === 12.6 ? gold : '#ba895b', tx, y, tz + k * 4.9, 1.84, 2, 0.72)
  }
  paint(new T.BoxGeometry(7, 1.9, 14), stone, tx, 15, tz)
  for (const [y, r] of [
    [16, 9.2],
    [19, 6.4],
    [22, 4],
    [25, 2.2],
  ]) {
    pillar(bronze, tx, y, tz, r, r + 0.1, 0.42, 8)
    pillar(teal, tx, y + 1.82, tz, r * 0.46, r, 3.47, 8)
    for (let j = 0; j < 8; j++) {
      const a = (tau * j) / 8
      beam(
        '#78b6a5',
        v(tx + r * cos(a), y, tz + r * sin(a)),
        v(tx + r * 0.46 * cos(a), y + 3.4, tz + r * 0.46 * sin(a)),
        0.147,
      )
    }
  }
  pillar(bronze, tx, 29, tz, 0.12, 0.34, 6)
  rock(gold, tx, 32, tz, 1, 1.25, 1, 1)
  for (const k of [-1, 1]) {
    for (let j = 0; j <= 18; j++) {
      const f = j / 18,
        pos = v(tx + 39 * f, 14 - 5 * sin(Math.PI * f) - 6 * f, tz + k * (5 + 23 * f))
      if (j < 18) {
        const b = (j + 1) / 18
        beam('#624436', pos, v(tx + 39 * b, 14 - 5 * sin(Math.PI * b) - 6 * b, tz + k * (5 + 23 * b)), 0.045)
      }
      paint(
        new T.ConeGeometry(0.62, 1.75, 4),
        ['#da5439', ivory, '#eba435', '#44a19a'][j % 4],
        pos.x,
        pos.y - 0.83,
        pos.z,
        Math.PI,
        0,
        0.36,
      )
    }
    pillar(bronze, tx + 39, 4, tz + k * 28, 0.12, 0.22, 8)
  }
  // Small leaf sprays break the edge of the broad, painted canopy masses.
  const blooms = random(268)
  for (const [x, z, h, pink] of trees) {
    for (let i = 0; i < 320; i++) {
      const a = i * 2.4,
        r = 5 + 2.3 * blooms()
      const y = h * 0.89 + (blooms() - 0.5) * 7
      const tint = pink ? ['#ffd7bf', '#ff9193', '#ffe3da'] : ['#ffb341', '#ffe391', '#f4a343']
      rock(tint[i % 3], x + r * cos(a), y, z + r * sin(a) * 0.87, 0.26 + 0.47 * blooms(), 0.23 + 0.21 * blooms(), 0.44)
    }
  }
  const combined = new T.Mesh(
    mergeGeometries(pieces),
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
  )
  combined.receiveShadow = true
  root.add(combined)
  pieces.forEach((g) => g.dispose())
  const bell = new T.Group()
  bell.position.set(tx, 14, tz)
  root.add(bell)
  const bellShape = new T.LatheGeometry(
    [
      [0, 0],
      [1.45, -1],
      [2.12, -2],
      [2.38, -5],
      [3.18, -6],
      [3.1, -6.39],
      [2.73, -6.36],
      [2, -5],
      [0, -1],
    ].map(([x, y]) => new T.Vector2(x, y)),
    32,
  )
  const brass = new T.Mesh(
    bellShape,
    new T.MeshStandardMaterial({ color: '#ffbc51', roughness: 0.37, metalness: 0.52, side: T.DoubleSide }),
  )
  bell.add(brass)
  const clapper = new T.Mesh(new T.SphereGeometry(0.77), glow(gold))
  clapper.position.y = -6.5
  bell.add(clapper)
  for (const [height, r] of [
    [-3, 2.24],
    [-5, 2.41],
    [-6.2, 3.17],
  ]) {
    const ring = hoop(bell, r, 0.074, ivory)
    ring.rotation.x = Math.PI / 2
    ring.position.y = height
  }
  const sheets: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>[] = []
  for (const k of [-1, 1]) {
    const curtain = new T.Mesh(
      new T.PlaneGeometry(5.5, 31, 8, 27),
      new T.ShaderMaterial({
        transparent: true,
        side: T.DoubleSide,
        depthWrite: false,
        uniforms: { clock: { value: 0 } },
        vertexShader: `varying vec2 st;
      void main(){
        st=uv;
        vec3 p=position;
        p.z+=2.*sqrt(1.-uv.y)+.6*sin(uv.x*12.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
        fragmentShader: `varying vec2 st;
      uniform float clock;
      void main(){
        float fall=st.y*18.+clock*6.+17.*st.x;
        float ripples=sin(fall)*.07+sin(fall*1.51)*.07;
        float bands=.5+.5*sin(st.x*58.+ripples*4.);
        float alpha=smoothstep(0.,.64,st.y)*smoothstep(0.,.15,min(st.x,1.-st.x));
        gl_FragColor=vec4(.31+bands*.27,.81+ripples,.95,.69*alpha);
      }`,
      }),
    )
    curtain.position.set(25, -14.7, k * 28.5)
    curtain.rotation.y = k === 1 ? 0.74 : 2.4
    root.add(curtain)
    sheets.push(curtain)
  }
  const falls = new T.InstancedMesh(new T.CylinderGeometry(0.23, 0.07, 1, 5), glow('#adf7ff', 0.77), 150)
  falls.frustumCulled = false
  root.add(falls)
  const spray = new T.InstancedMesh(new T.OctahedronGeometry(0.27), glow('#feffed', 0.9), 180)
  spray.frustumCulled = false
  root.add(spray)
  const dummy = new T.Object3D()
  const arc = new T.Group()
  arc.position.set(-35, 1, 0)
  arc.rotation.y = Math.PI / 2
  root.add(arc)
  for (const [i, c] of ['#fa7d94', '#ffb051', '#ffee82', '#7bffa2', '#60dbee', '#8c90ff', '#d598ff'].entries())
    hoop(arc, 46 - i * 1.16, 0.63, c, 0.63, Math.PI)
  const seal = hoop(root, 8.5, 0.16, gold)
  seal.position.y = 0.19
  seal.rotation.x = Math.PI / 2
  const waves = [0, 1, 2].map(() => hoop(root, 1, 0.012, mint, 0.75))
  return {
    root,
    update(t: number, j: Journey) {
      const { bell: time, rainbow } = j.sky
      sheets.forEach((sheet) => (sheet.material.uniforms.clock.value = t))
      root.position.y = deck - 13 * T.MathUtils.smoothstep(j.sky.breeze, 2.4, 5)
      bell.rotation.x = sin(time * 4) * Math.min(0.7, time * 0.22)
      arc.visible = rainbow > 0
      seal.material.color.set(j.data.sky.route === 3 ? mint : gold)
      for (const [i, wave] of waves.entries()) {
        const f = ((8 - time) * 0.52 + i / 3) % 1
        wave.visible = time > 0
        wave.rotation.x = Math.PI / 2
        wave.position.y = 1 + f * 23
        wave.scale.setScalar(6 + f * 32)
        wave.material.opacity = 0.7 * (1 - f)
      }
      for (let i = 0; i < 150; i++) {
        const k = i % 2 ? 1 : -1,
          f = (i * 0.619 + t * 0.41) % 1
        dummy.position.set(24 + f * 5.2 + sin(i * 4) * 2.4, 1 - f * 31, k * (27 + f * 5.8 + 2 * cos(i)))
        dummy.scale.set(0.53, 0.7 + 4 * sin(i) ** 2, 0.57)
        dummy.rotation.set(-0.19 * k, 0, 0.17)
        dummy.updateMatrix()
        falls.setMatrixAt(i, dummy.matrix)
      }
      for (let i = 0; i < 180; i++) {
        const a = i * 2.4 + t * 0.22,
          r = 14 + 20 * sin(i) ** 2
        dummy.position.set(r * cos(a), 0.8 + ((i * 0.73 + t * 0.21) % 1) * (time ? 24 : 7), r * sin(a))
        dummy.scale.setScalar(0.63 + 0.42 * cos(i + t * 2))
        dummy.updateMatrix()
        spray.setMatrixAt(i, dummy.matrix)
      }
      falls.instanceMatrix.needsUpdate = spray.instanceMatrix.needsUpdate = true
    },
  }
}
const ivory = '#fff3cd'

export function sanctuary(parent: T.Group) {
  let isle: ReturnType<typeof garden> | undefined
  const portal = new T.Group()
  portal.rotation.y = Math.PI / 2
  portal.position.set(gate.x, ground(gate.x, gate.z) + 21, gate.z)
  const rim = hoop(portal, 14, 0.32, gold)
  hoop(portal, 14.9, 0.11, mint)
  for (let i = 0; i < 12; i++) {
    const mark = new T.Mesh(new T.OctahedronGeometry(i % 3 ? 0.57 : 1.24), glow(ivory))
    mark.position.set(14 * cos((tau * i) / 12), 14 * sin((tau * i) / 12), 0)
    portal.add(mark)
  }
  parent.add(portal)
  return (j: Journey, p: T.Vector3, t: number) => {
    const stage = j.data.sky.route
    portal.visible = stage === 1 && distance(gate, p) < 155
    rim.rotation.z = t
    portal.rotation.z = 0.23 * t
    if (stage >= 2 && distance(p, island) < 235 && !isle) {
      isle = garden()
      parent.add(isle.root)
    }
    if (!isle) return
    isle.root.visible = stage >= 2 && distance(p, island) < 235
    if (isle.root.visible) isle.update(t, j)
  }
}
