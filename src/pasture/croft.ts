import { wallSpans } from './range'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { cos, random, sin, tau } from '../math'
import { hillside, house, shed } from './layout'

// A rounded, hipped roof built up from successive courses. Use the same
// straw coordinates for all the courses, even around the curved corners.
function thatch() {
  const n = 144, rows = 25
  const geo = new T.PlaneGeometry(1, 1, n, rows)
  const pos = geo.attributes.position
  const tones: number[] = []
  const squircle = (x: number, k: number) => Math.sign(x) * Math.abs(x) ** k
  const straw = new T.Color()
  for (let i = 0; i <= rows; i++) {
    const u = Math.max(0, (i - 1) / (rows - 1))
    const r = Math.sqrt(1 - u ** 1.5)
    for (let j = 0; j <= n; j++) {
      const angle = j / n * tau, c = cos(angle), s = sin(angle)
      const sweep = (1 + sin(angle * 12) * .009 + .0041 * cos(angle * 31)) * (i ? 1 : .96)
      const x = squircle(c, .29 + .27 * u) * (3.3 + 5.85 * r) * sweep
      const z = squircle(s, .29 + .27 * u) * 6.13 * r * sweep
      const y = 3.55 + u * 4.71 + sin(angle * 6) * .043 + .088 * cos(x * .63)
        - (i === 0 ? .43 : 0) - (i < 3 ? .109 * cos(angle * 53) : 0)
      pos.setXYZ(i * (n + 1) + j, x, y, z)
      straw.setHex(i ? 0xeab363 : 0x6f4d33).multiplyScalar((i === 1 ? .52 : .93)
        + .08 * sin(51 * angle) + .02 * sin(u * 53) + .057 * sin(angle * 15 + u))
      tones.push(straw.r, straw.g, straw.b)
    }
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(tones, 3))
  geo.computeVertexNormals()
  const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  mat.onBeforeCompile = (s) => {
    s.vertexShader = 'varying vec3 straw;\n' + s.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      straw=position;
    `)
    s.fragmentShader = 'varying vec3 straw;\n' + s.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      float angle=atan(straw.z,straw.x);
      float w=straw.x-.04*sin(straw.y*1.8)+angle*.29;
      float strokes=sin(49.*w+straw.y*.69)*.046+sin(83.*w)*.054+sin(18.*w+straw.y*.33)*.06;
      float grain=fract(sin(dot(floor(vec2(w*22.,straw.y*8.)),vec2(23.43,76.11)))*32978.8);
      diffuseColor.rgb*=.92+strokes+.18*grain;
    `)
  }
  const mesh = new T.Mesh(geo, mat)
  mesh.name = 'StrawRoof'
  return mesh
}

export function croft(parent: T.Group) {
  const rand = random(4874)
  const stones: T.BufferGeometry[] = []
  const color = new T.Color()
  const wood = 0x61452f, shade = 0x382e26
  const plank = new T.BoxGeometry()
  const rock = new T.DodecahedronGeometry(1)
  const coat = (geo: T.BufferGeometry, tone: number) => {
    const count = geo.attributes.position.count
    const shades = new Float32Array(count * 3)
    color.setHex(tone).multiplyScalar(.89 + rand() * .21)
    for (let i = 0; i < count; i++) color.toArray(shades, i * 3)
    geo.setAttribute('color', new T.BufferAttribute(shades, 3))
    stones.push(geo)
  }
  function block(tone: number, x: number, y: number, z: number, w: number, h: number, d: number, angle = 0) {
    coat(plank.toNonIndexed().scale(w, h, d).rotateZ(angle).translate(x, y, z), tone)
  }
  function finish(name: string, x: number, z: number, yaw: number) {
    const group = new T.Group()
    group.name = name
    group.position.set(x, hillside(x,z), z)
    group.rotation.y = yaw
    group.add(new T.Mesh(mergeGeometries(stones), new T.MeshLambertMaterial({ vertexColors: true })))
    stones.length = 0
    parent.add(group)
    return group
  }
  function pebble(x: number, y: number, z: number, w: number, h: number, tone: number, depth: number) {
    const g = rock.clone().scale(w * .64, h * .64, depth).rotateZ((rand() - .5) * .18)
    coat(g.translate(x, y, z), tone)
  }
  const plaster = [0xeee3d0, 0xfdf1d7, 0xf9f1e4, 0xd8d0b7, 0xfff7e1, 0xf9efdf]
  const grey = [0x887665,0xa0927a,0xaca48e,0xb4ab93,0x706355]
  // Lime-washed stone, a plank door, a square window under a heavy lintel.
  block(0xfff4de, 0, 1.46, 0, 15.7, 4.18, 9.05)
  block(0x78634a, -7.88, 1.4, 0, .12, 4.1, 9.05)
  for (let j = 0; j < 34; j++) {
    const h = .13 + .42 * rand()
    block(j % 3 ? 0x927759 : 0x998060, -7.94, rand() * 3.16, (rand()-.5)*8.5, .125, h, .61)
  }
  for (let row = 0; row < 8; row++) {
    let x = -7.78
    while (x < 7.72) {
      const w = Math.min(7.79 - x, .46 + rand() * 1.18)
      const tone = row === 7 ? 0x927658 : plaster[Math.floor(rand() * plaster.length)]
      pebble(x + w / 2, row * .44 + .097, 4.48, w, .47, tone, .13)
      x += w
    }
  }
  block(wood, 0, 3.14, 4.6, 15.97, .52, .33)
  block(shade, 0, 3.02, 4.82, 16.13, .2, .27)
  for (let i = 0; i < 16; i++) block(shade, -7.66 + i, 3.13, 5.14, .17, .25, 1.65)
  block(shade, 4.31, 1.16, 4.64, 2.09, 2.8, .21)
  for (let i = 0; i < 5; i++) block(0x876444, 3.67 + i * .322, 1.13, 4.79, .3, 2.29, .105)
  for (const y of [.48, 1.8]) block(wood, 4.32, y, 4.88, 1.61, .15, .095)
  block(0x423932, 4.82, 1.06, 4.94, .13, .14, .13)
  block(0xb0a58b, 4.34, .05, 5.05, 2.03, .23, .85)
  block(shade, -2.95, 2.03, 4.67, 2.33, 1.51, .24)
  for (const y of [1.29, 2.70]) block(wood, -2.95, y, 4.86, 2.89, .207, .4)
  for (const dx of [-1.08, -.38, .38, 1.08]) block(0x60412b, -2.95 + dx, 2, 4.91, .144, 1.55, .17)
  block(0xa78047, -2.95, 2.07, 4.91, 2.1, .1, .13)
  block(0xf0e8c9, 1.78, 8.21, .14, .86, 3.55, .92, -.044)
  block(0x9c805e, 1.86, 9.93, .13, 1.11, .18, 1.09)
  block(shade, 1.86, 10.04, .13, .78, .09, .78)
  const hut = finish('Croft', house.x, house.z, house.yaw)
  hut.add(thatch())
  hut.rotation.z = -.033
  hut.scale.x = .957

  // A lower timber hay shed behind the farm wall.
  block(0xa37c61, 0, 1.44, 0, 11, 4.38, 8.7)
  for (let i = -15; i <= 15; i++) {
    const h = 7.35 - Math.abs(i) * .245
    block(i % 3 ? 0xb48a71 : 0xac815e, i * .349, h * .5, 4.41, .344, h, .27)
  }
  block(0x38251e, .52, 3.43, 4.63, .75, .98, .19)
  for (const side of [-1, 1]) {
    block(0x73503b, side * 2.9, 5.13, 0, 7.44, .62, 10.24, -.64 * side)
    block(0x48372d, side * 2.9, 5.1, 5.14, 7.5, .43, .37, -.64 * side)
    block(wood, side * 5.33, 1.7, 4.48, .28, 3.72, .33)
  }
  block(0x604938, 0, 7.54, 0, .54, .54, 10.71)
  const hay = finish('HayShed', shed.x, shed.z, shed.yaw)
  hay.scale.set(.963,.85,.958)

  for (const [left, right] of wallSpans) {
    const z = -171
    block(0x9f9276, (left + right) / 2, .75, z, right - left, 2.6, .78)
    for (let j = 0; j < 5; j++) {
      let x = left
      while (x < right - .01) {
        const w = Math.min(.57 + rand() * .87, right - x)
        const y = hillside(x, z) + j * .475 + .12
        pebble(x + w / 2, y, z + .34, w, .55, grey[Math.floor(rand() * grey.length)], .49)
        x += w
      }
    }
    block(0xc5bf9a, (left + right) / 2, 2.28, z, right - left + .23, .26, 1.14)
  }
  for (const x of [-48, -43.7]) {
    block(wood, x, 1.23, -170.92, .32, 3.18, .39)
    block(0xb9b492, x, 1.91, -170.86, .16, 1.69, .53)
  }
  block(0x67563e, -47.28, 3.52, -170.7, .18, 7.47, .24, -.037)
  block(0xae9e7b, -47.6, 6.42, -170.62, .97, .14, .26)
  const wall = finish('DryStoneWall', 0, 0, 0)
  rock.dispose()
  plank.dispose()
  return { hut, hay, wall }
}
