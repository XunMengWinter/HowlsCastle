import type { RangeArt } from './pasture/explore'
import { pastureWeight } from './pasture/range'
import { gardenWeight, tide } from './east/terrain'
import { red, bridgeZ, halfSpan, houses, oldCherry, teaHouse } from './east/trails'
import { snowLine } from './snow/terrain'
import { sightline } from './planting'
import { pier } from './landmarks'
import { pathDistance } from './lake-path'
import { village } from './village'
import { streamBed, sites, field, roadDistance, shore, woodland } from './world'
import type { Flight } from './flight'
import type { Atmos } from './sky'
import * as T from 'three'
import { v, ground, noise, cos, sin, tau, random, hash } from './math'
const green = new T.Color(0x469638),
  sunlit = new T.Color(0xbada3d),
  deep = new T.Color(0x236d45)
function tint(x: number, z: number, c: T.Color) {
  const u =
    noise(x * 0.058, z * 0.058) * 0.71 + noise(x * 0.18, z * 0.18) * 0.22 + noise(x * 0.72, z * 0.72) * 0.17
  return c
    .copy(deep)
    .lerp(green, Math.min(1, u * 1.84))
    .lerp(sunlit, Math.max(0, u * 2 - 0.88))
}
const exploring = { value: 0 }
const snow = { value: 0 }, wet = { value: 0 }
const wash = { value: 0 }
const time = { value: 0 }
const anchor = { value: v() }
const feet = { value: [v(), v(), v(), v()] }
function cloudShadow(s: T.WebGLProgramParametersWithUniforms) {
  s.uniforms.feet = feet
  s.uniforms.exploring = exploring
  s.uniforms.snow = snow
  s.uniforms.anchor = anchor
  s.uniforms.time = time
  s.vertexShader =
    'varying vec3 posWS;\n' +
    s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nposWS=position;')
  s.fragmentShader =
    `
 varying vec3 posWS;
 uniform vec3 anchor,feet[4]; uniform float time, exploring, snow;
 float hash21(vec2 p){
   vec3 p3=fract(vec3(p.xyx)*.1031);
   p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);
 }
 float grain(vec2 p){
   vec2 i=floor(p), f=fract(p);f=f*f*(3.-2.*f);
   return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+vec2(1)),f.x),f.y);
 }
 ` +
    s.fragmentShader.replace(
      '#include <color_fragment>',
      `
 #include <color_fragment>
 vec2 p=posWS.xz;
 float band=grain(p*.047+time*.012)*.64+grain(p*.12)*.27+.12*grain(p*.5);
 float sunlit=smoothstep(.28,.67,band);
 float shade=1.-.32*(1.-smoothstep(1.,7.5,distance(posWS,anchor)));
 for(int i=0;i<4;i++){
   shade*=1.-.61*(1.-smoothstep(.32,1.72,distance(feet[i],posWS)));
 }
 if(exploring>.5) {
   vec2 mill=p-vec2(${village.tower.x}.,${village.tower.z}.);
   shade*=.52+.48*smoothstep(2.4,6.8,length(mill));
   shade*=.66+.34*smoothstep(0.,2.6,length(p-vec2(58.,-8.)));
 }
 float flecks=grain(p*vec2(4.,8.))-.5;
 if(snow>.005){
   float cover=smoothstep(.03,.65,grain(p*.27)+.3*flecks);
   vec3 frost=vec3(.68,.79,.91)*(.47+.73*diffuseColor.g);
   diffuseColor.rgb=mix(diffuseColor.rgb,frost,snow*(.54+.4*cover));
 }
 diffuseColor.rgb*=shade*mix(vec3(.56,.71,.84),vec3(1.11,1.04,.99),sunlit)*(.91+.27*grain(p*vec2(.9,2.2))+.34*flecks);
 `,
    )
}

function plants() {
  const material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  material.onBeforeCompile = (s) => {
    cloudShadow(s)
    s.uniforms.t = time
    s.uniforms.wash = wash
    s.vertexShader =
      'attribute float flex; uniform float t, wash, exploring; uniform vec3 anchor;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
    vec3 transformed=position;
    float wave=sin(position.x*.83+position.z*.55+t*2.3)+.4*sin(position.z*1.7+t*4.);
    transformed.x+=(wave*.086-.12)*flex;
    transformed.z+=cos(position.x+position.z+t*1.8)*.045*flex;
    vec2 radial=position.xz-anchor.xz;
    float gust=wash*flex*(1.-smoothstep(5.,16.,length(radial)));
    transformed.xz+=radial*gust*.042;
    transformed.y-=gust*.22;
    float verge=abs(position.z+.14*position.x-2.5*sin(position.x*.11));
    if(position.x>-4. && position.x<67.) transformed.y-=exploring*flex*1.1*(1.-smoothstep(1.6,2.4,verge));
    transformed.y-=smoothstep(32.,46.,distance(cameraPosition,position))*.95*flex;
   `,
      )
    s.fragmentShader = s.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\nnormal*=faceDirection;',
    )
  }
  return material
}
function patch(ix: number, iz: number, mat: T.Material, active: boolean) {
  const rand = random((hash(ix, iz) * 4294967296) >>> 0),
    colors: number[] = [],
    pos: number[] = [],
    flex: number[] = [],
    idx: number[] = []
  const col = new T.Color(),
    tip = new T.Color(),
    shadow = new T.Color()
  function point(x: number, y: number, z: number, c: T.Color, weight: number) {
    pos.push(x, y, z)
    colors.push(c.r, c.g, c.b)
    flex.push(weight)
  }
  const petals = [0xfffbea, 0xffbf0b, 0xff4b2b, 0xc2a2ff, 0xf17da0].map((x) => new T.Color(x))
  const white = new T.Color(0xfff8df)
  const middle = new T.Color(0xffac0e),
    pollen = new T.Color(0x553025)
  for (let j = 0; j < 2950; j++) {
    const x = (ix + rand()) * 16,
      z = (iz + rand()) * 16
    if (z < -125 && snowLine(x,z) > rand() * .72) continue
    const y = (active ? villageFloor(x, z, ground(x, z), true) : ground(x, z)) - 0.046
    if (active && ((x > 353 && x < 479 && z > -99 && z < 108) || (x > 420 && tide(x, z) < 7) ||
      (Math.abs(x - red.x) < halfSpan + .65 && Math.abs(z - red.z) < bridgeZ + .7))) continue
    const pasture = active ? pastureWeight(x, z) : 0
    const verge = active ? roadDistance(x, z) : 30
    const lakeside = active && x > 134 && x < 242 && z > 15 && z < 114 && shore(x,z) < 9
    if (pasture > .8 && x > -56 && x < -5 && z < -58 && z > -70) continue
    if (active && Math.abs(x - pier.x) < 8.52 && z > pier.z - 13.8 && z < pier.z) continue
    if (active && (shore(x, z) < (lakeside ? .28 : 1) || streamBed(x, z) < 1.5 || field(x, z) || verge < 2.1 ||
      (Math.abs(x - sites.bridge.x) < 11.5 && Math.abs(z) < 13))) continue
    tint(x, z, col)
    // Keep the same seeded flower pattern, with shorter stems around the three figures.
    const cut = active ? .35 + .65 * T.MathUtils.smoothstep(pathDistance(x, z), 1.7, 3.6) : 1
    const h = cut * (1 - .66 * pasture) * (0.25 + rand() * 0.41) * (0.45 + noise(x * 0.44, z * 0.44))
    const a = rand() * tau
    const flower = j < (lakeside ? 630 : pasture > .5 ? 86 : 305) && noise(x * 0.24, z * 0.24) + rand() * 0.58 > 0.78
    const b = (flower ? cut * (1 - .71 * pasture) * (0.55 + rand() * 0.51) * (lakeside ? .77 : 1) : h * (lakeside ? .74 : 1)) * (0.28 + 0.72 * T.MathUtils.smoothstep(verge, 2, 3.5)),
      w = flower ? 0.014 : 0.021 + rand() * 0.044
    const dx = w * cos(a),
      dz = w * sin(a),
      l = flower ? 0.12 : rand() * 0.23
    shadow.copy(col).multiplyScalar(0.36)
    tip
      .copy(col)
      .lerp(sunlit, 0.17)
      .multiplyScalar(0.64 + rand() * 0.83)
    let n = flex.length
    point(x - dx, y, z - dz, shadow, 0)
    point(x + dx, y, z + dz, shadow, 0)
    point(x + l, y + b, z, tip, b)
    idx.push(n, n + 1, n + 2)
    if (lakeside) {
      const count = verge > 4 ? 3 : 1
      for (let k = 1; k <= count; k++) {
        const m = flex.length
        const u = cos(a+k*2.4), v = sin(a+k*2.4)
        const height = h * (.51 + .13*k)
        point(x-.021*v,y,z+.021*u,shadow,0)
        point(x+.021*v,y,z-.021*u,shadow,0)
        point(x+u*.2,y+height,z+v*.2,tip,height)
        idx.push(m,m+1,m+2)
      }
    }
    if (!flower) continue
    const type = Math.floor(5 * ((0.76 * noise(x * 0.38, z * 0.38) + 0.62 * rand()) % 1))
    const r = Math.sqrt(cut) * (0.103 + rand() * 0.091) * (lakeside ? .74 : 1),
      pc = petals[lakeside && type === 2 ? 4 : type],
      cc = type === 2 ? pollen : middle
    const ax = rand() * 1.42 - 0.71,
      az = rand() * 1.42 - 0.71
    const floret = (a: number, s: number, dh: number, c: T.Color) => {
      const u = cos(a) * s * r,
        w = sin(a) * s * r
      point(x + l + u, y + b + dh * r + u * ax + w * az, z + w, c, b)
    }
    if (lakeside) {
      // A crossed stem with nonzero tip width keeps the petals attached edge-on.
      for (const [sx,sz] of [[.012,0],[0,.012]]) {
        const k = flex.length
        point(x-sx,y,z-sz,shadow,0)
        point(x+sx,y,z+sz,shadow,0)
        point(x+l+sx,y+b,z+sz,col,b)
        point(x+l-sx,y+b,z-sz,col,b)
        idx.push(k,k+1,k+2,k,k+2,k+3)
      }
      // Rounded outer lobes and a raised centre read even against the sky reflection.
      const light = tip.copy(pc).lerp(white, .28)
      for (let i = 0; i < 7; i++) {
        const a = tau * i / 7
        const k = flex.length
        floret(a, 0, .03, cc)
        floret(a-.49, .65, .14, pc)
        floret(a-.19, 1, .26, light)
        floret(a+.19, 1, .26, light)
        floret(a+.49, .65, .14, pc)
        idx.push(k,k+1,k+2,k,k+2,k+3,k,k+3,k+4)
      }
      continue
    }
    n = flex.length
    floret(0, 0, 0.16, cc)
    for (let i = 0; i < 6; i++) {
      const q = (tau * i) / 6
      floret(q, 0.32, 0, cc)
      floret(q - 0.43, 1, 0.43, pc)
      floret(q + 0.43, 1, 0.43, pc)
    }
    for (let i = 0; i < 6; i++) {
      const j = n + 1 + i * 3,
        k = n + 1 + ((i + 1) % 6) * 3
      idx.push(n, k, j, j, j + 2, j + 1, j, k, j + 2)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setAttribute('flex', new T.Float32BufferAttribute(flex, 1))
  const normals = new Float32Array(pos.length)
  for (let i = 1; i < normals.length; i += 3) normals[i] = 1
  g.setAttribute('normal', new T.BufferAttribute(normals, 3))
  g.setIndex(idx)
  const mesh = new T.Mesh(g, mat)
  mesh.layers.set(1)
  mesh.receiveShadow = true
  return mesh
}
function fir() {
  const rand = random(789),
    pos: number[] = [],
    colors: number[] = []
  function vertex(x: number, y: number, z: number, k: number) {
    pos.push(x, y, z)
    colors.push(k * 0.89 + k * k * 0.11, k, k * 0.91)
  }
  for (let j = 0; j < 8; j++) {
    const y = 0.1 + j * 0.095,
      w = 0.267 * (1 - 0.098 * j)
    for (let i = 0; i < 11; i++) {
      const a = tau * (i / 11 + rand() * 0.07) + j
      const r = w * (0.61 + rand() * 0.52),
        h = y + rand() * 0.12
      const k = 0.54 + j * 0.063 + rand() * 0.44
      vertex(0.02, y + 0.32, 0, k * 1.47)
      vertex(cos(a + 0.51) * r, h, sin(a + 0.51) * r, k * 0.63)
      vertex(cos(a - 0.58) * r, h + rand() * 0.069, sin(a - 0.58) * r, k)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.computeVertexNormals()
  return g
}
const pine = fir()
// Blend the terrain into the foundations only inside the protected footprints.
const pads = [village.tower, ...village.houses].map(({ x, z, scale }) =>
  ({ x, z, y: ground(x, z), radius: scale * 3.1 }))
function villageFloor(x: number, z: number, height: number, grass = false) {
  if (x < 35 || x > 108 || z > -13 || z < -54) return height
  for (const pad of pads) {
    const d = Math.hypot(x - pad.x, z - pad.z)
    if (d < pad.radius + 3) {
      const blend = T.MathUtils.smoothstep(d, pad.radius, pad.radius + 3)
      const sink = grass ? 1.3 * (1 - T.MathUtils.smoothstep(d, pad.radius * 0.82, pad.radius + 0.5)) : 0
      return T.MathUtils.lerp(pad.y, height, blend) - sink
    }
  }
  return height
}
// The distant index uses every second vertex except along the four seams.
// Boundary fans keep every metre on a shared edge, even against a near tile.
const tileSize = 80
const nearCount = tileSize * tileSize * 6
let indices: Uint16Array | undefined
function terrainIndex(geo: T.PlaneGeometry) {
  if (!indices) {
    const n = tileSize, stride = n + 1
    const data = Array.from(geo.index!.array)
    for (let z = 0; z < n; z += 2) for (let x = 0; x < n; x += 2) {
      const a = z*stride+x, b = a+2*stride, c = b+2, d = a+2
      if (x && z && x < n-2 && z < n-2) {
        data.push(a,b,d, b,c,d)
        continue
      }
      const rim = [a]
      if (!x) rim.push(a+stride)
      rim.push(b)
      if (z === n-2) rim.push(b+1)
      rim.push(c)
      if (x === n-2) rim.push(d+stride)
      rim.push(d)
      if (!z) rim.push(a+1)
      for (let i=0; i<rim.length; i++) data.push(a+stride+1,rim[i],rim[(i+1)%rim.length])
    }
    indices = new Uint16Array(data)
  }
  // The CPU array can be shared. Each chunk owns its GPU buffer lifetime.
  geo.setIndex(new T.BufferAttribute(indices,1))
}
function landscape(ix: number, iz: number, mat: T.Material, forest: T.Material, active: boolean) {
  const group = new T.Group()
  const size = tileSize,
    n = tileSize
  const geo = new T.PlaneGeometry(size, size, n, n).rotateX(-Math.PI / 2)
  const p = geo.attributes.position,
    col = new T.Color(),
    colors = []
  const alpine = new Float32Array(p.count * 2)
  const facades = houses.filter(h => Math.abs(h.x - ix * size) < 60 && Math.abs(h.z - iz * size) < 60)
  const grassland = new T.Color(0xaec94d)
  const paving = new T.Color(0xd4c5a9), petals = new T.Color(0xfcd0cb), golden = new T.Color(0xfcd795)
  const sand = new T.Color(0xd8b67b), gold = new T.Color(0xe2a437), shade = new T.Color(0x215745)
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + ix * size,
      z = p.getZ(i) + iz * size
    const height = active ? villageFloor(x, z, ground(x, z)) : ground(x, z)
    const bed = active ? T.MathUtils.smoothstep(streamBed(x, z), -0.5, 1.5) : 1
    p.setXYZ(i, x, T.MathUtils.lerp(-5.5, height, bed), z)
    tint(x, z, col)
    alpine[2*i] = snowLine(x,z)
    if (active) {
      if (x > 35 && x < 108 && z > -54 && z < -13) {
        for (const pad of pads) {
          const d = Math.hypot(x - pad.x, z - pad.z)
          col.multiplyScalar(0.52 + 0.48 * T.MathUtils.smoothstep(d, pad.radius * 0.63, pad.radius + 1.2))
        }
      }
      col.lerp(shade, 1 - T.MathUtils.smoothstep(woodland(x, z), 0.7, 1.15))
      if (field(x, z)) {
        const plot = Math.floor((x + 53) / 39) + Math.floor((z - 102) / 33) * 2
        col.copy(gold).multiplyScalar(.82 + .09 * (plot % 4) + sin(x * 2) * .13)
      }
      const pasture = pastureWeight(x, z)
      if (pasture) col.lerp(grassland, .64 * pasture)
      const bank = shore(x,z)
      if (x > 134 && z > 15 && z < 119 && x < 240) {
        col.lerp(sunlit, .4 * (1 - T.MathUtils.smoothstep(bank, 4, 14)))
        col.lerp(deep, 1 - T.MathUtils.smoothstep(bank, 0, 1.5))
      } else col.lerp(sand, 1 - T.MathUtils.smoothstep(bank, 0, 6))
      const verge = roadDistance(x,z)
      alpine[2*i+1] = verge
      if (x > 160) {
        const flowers = gardenWeight(x, z)
        const street = T.MathUtils.smoothstep(x, 342, 364) * (1 - T.MathUtils.smoothstep(x, 466, 500)) *
          (1 - T.MathUtils.smoothstep(Math.abs(z), 87, 115))
        if (street) col.lerp(paving, street)
        if (x > 420) col.lerp(golden, 1 - T.MathUtils.smoothstep(bank, 5, 13))
        if (flowers > 0) col.lerp(petals, flowers * (.12 + .55 * noise(x * .14, z * .15)) * (1 - T.MathUtils.smoothstep(verge, 4, 25)))
      }
      col.lerp(sand, 1 - T.MathUtils.smoothstep(verge + hash(x, z) * 0.55, 1.9, 3.3))
    }
    if (active && x > 292) {
      for (const f of facades) {
        const dx = x - f.x, dz = z - f.z
        if (Math.abs(dx) > 15 || Math.abs(dz) > 15) continue
        const u = Math.max(0, Math.abs(dx * cos(f.yaw) - dz * sin(f.yaw)) - f.width * .39)
        const w = Math.max(0, Math.abs(dx * sin(f.yaw) + dz * cos(f.yaw)) - f.depth * .4)
        col.multiplyScalar(.4 + .6 * T.MathUtils.smoothstep(u * u + w * w, 0, 16))
      }
      col.multiplyScalar(.45 + .55 * T.MathUtils.smoothstep(Math.hypot(x - teaHouse.x, z - teaHouse.z), 4, 11))
      col.multiplyScalar(.54 + .46 * T.MathUtils.smoothstep(Math.hypot(x - oldCherry.x, z - oldCherry.z), 2, 15))
    }
    col.multiplyScalar(0.9 + 0.2 * hash(i, 100))
    colors.push(col.r, col.g, col.b)
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  terrainIndex(geo)
  const land = new T.Mesh(geo, mat)
  if (ix >= 2 && ix <= 7 && iz >= -3 && iz <= 3) land.layers.enable(2)
  land.receiveShadow = true
  group.add(land)
  const rand = random(100 + hash(ix, iz) * 4294967296),
    dummy = new T.Object3D()
  const trees = new T.InstancedMesh(pine, forest, 84)
  const occlusion = new Float32Array(p.count)
  let j = 0
  for (let i = 0; i < 4; i++) {
    const x = (ix + rand() - 0.5) * size,
      z = (iz + rand() - 0.5) * size
    for (let k = 0; k < 21; k++) {
      const a = x + rand() * 23 - 11,
        b = z + rand() * 16 - 8
      const h = 2 + rand() * 6,
        y = ground(a, b)
      {
        const w = h * (0.55 + rand() * 0.46)
        const color = rand()
        if (snowLine(a, b) > .05 || active && (gardenWeight(a, b) > .07 || a > 342 || pastureWeight(a, b) > .07 ||
          (a > -84 && a < 25 && b > -160 && b < 11) || (a > 37 && a < 105 && b > -50 && b < -14) ||
          shore(a, b) < 8 || field(a, b) || roadDistance(a, b) < 13 || woodland(a, b) < 1)) continue
        dummy.position.set(a, y - 0.64, b)
        dummy.scale.set(w, h, w)
        dummy.updateMatrix()
        trees.setMatrixAt(j, dummy.matrix)
        // Bake a soft canopy shadow into the same mesh as the slope.
        const cx = Math.round(a - ix * size + size * 0.5),
          cz = Math.round(b - iz * size + size * 0.5)
        for (let dz = -6; dz <= 4; dz++)
          for (let dx = -4; dx <= 5; dx++) {
            const i = cx + dx,
              k = cz + dz
            if (i < 0 || k < 0 || i > n || k > n) continue
            const m = k * (n + 1) + i
            const x = p.getX(m) - a - 0.05 * h,
              z = p.getZ(m) - b + 0.26 * h
            occlusion[m] = Math.min(0.73, occlusion[m] + 0.58 * Math.exp(-(x * x * 11 + z * z * 5) / (h * h)))
          }
        trees.setColorAt(j++, col.setHex(0x153e40).lerp(green, color * 0.34))
      }
    }
  }
  geo.setAttribute('canopy', new T.BufferAttribute(occlusion, 1))
  geo.setAttribute('alpine', new T.BufferAttribute(alpine, 2))
  trees.count = j
  group.add(trees)
  return { group, trees, geo, x: ix*size, z: iz*size }
}
export function meadow(scene: T.Scene, env: Atmos, art: RangeArt) {
  const valley = { value: false }
  const field = plants(),
    mat = new T.MeshLambertMaterial({ vertexColors: true }),
    frozen = new T.MeshLambertMaterial({ vertexColors: true }),
    forest = new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true })
  // Keep the ice, snow and scenic skyline branch out of the southern
  // shader entirely. The lake also renders the meadow in its reflection.
  const terrain = (s: T.WebGLProgramParametersWithUniforms, alpine: boolean) => {
    cloudShadow(s)
    s.uniforms.wet = wet
    s.uniforms.brush = art.brush
    s.uniforms.paintMix = art.amount
    s.uniforms.valleyFrame = valley
    if (alpine) s.fragmentShader = 'uniform bool valleyFrame; varying vec2 frostLine;\n' + s.fragmentShader.replace('if(snow>.005){', `
      if(valleyFrame && p.y< -120.) discard;
      if(frostLine.x>.0001) {
        if(exploring>.5) {
          vec2 cabin=max(abs(p-vec2(-14.,-197.))-vec2(6.8,4.6),vec2(0.));
          shade*=.39+.61*smoothstep(.03,4.5,length(cabin));
          shade*=.45+.55*smoothstep(4.,8.4,length(p-vec2(6.,-414.)));
        }
        float powder=smoothstep(.14,.92,frostLine.x+.38*(grain(p*.18)-.5)+.11*flecks);
        float drift=grain(p*vec2(.13,.43)+band)*.67+grain(p*.056)*.33;
        vec3 floe=mix(vec3(.50,.68,.84),vec3(.97,.99,1.),smoothstep(.16,.81,drift));
        if(exploring>.5) {
          float verge=frostLine.y+.32*flecks+.54*(drift-.5);
          float path=(1.-smoothstep(2.1,3.6,verge));
          float line=1.-smoothstep(.11,.35,abs(verge-1.42));
          floe=mix(floe,vec3(.33,.46,.62),path*(.64+.33*line));
        }
        if(p.y< -239. && p.y> -299. && p.x> -9. && p.x<67.) {
          vec2 q=p-vec2(29.,-269.);
          float bank=length((q+vec2(1.31*sin(q.y*.24),1.6*sin(q.x*.17)))/vec2(32.,23.));
          float cover=1.-smoothstep(.86,1.,bank+.065*(drift-.5));
          float vein=abs(fract(q.x*.053+q.y*.107+.44*grain(p*.21))-.5);
          float mirror=pow(1.-max(0.,normalize(cameraPosition-posWS).y),3.);
          float shine=sin(q.y*2.2+.3*q.x+grain(p*.5)*5.+time*.57);
          vec3 glass=mix(vec3(.035,.31,.56),vec3(.30,.86,.97),.22*drift+.71*bank);
          glass+=.078*smoothstep(.78,.99,shine)+.22*(1.-smoothstep(.002,.014,vein));
          glass+=vec3(.39,.32,.25)*mirror;
          floe=mix(floe,glass,cover);
        }
        diffuseColor.rgb=mix(diffuseColor.rgb,floe,powder);
        flecks*=1.-.82*powder;
      }
      if(snow>.005){`)
    s.fragmentShader = 'uniform sampler2D brush; uniform float paintMix,wet;\n' + s.fragmentShader
    s.fragmentShader = s.fragmentShader.replace('float flecks=', `
      if(exploring>.5 && p.x>350. && p.x<482. && abs(p.y)<108.) {
        float street=smoothstep(351.,371.,p.x)*(1.-smoothstep(457.,482.,p.x))*(1.-smoothstep(86.,108.,abs(p.y)));
        vec2 q=p*vec2(.83,1.46); q.x+=.5*mod(floor(q.y),2.);
        vec2 line=abs(fract(q)-.5);
        float joint=smoothstep(.416,.5,max(line.x,line.y));
        diffuseColor.rgb*=1.-street*(.16*joint+.16*hash21(floor(q))+.17*wet);
        shade*=.48+.52*smoothstep(5.3,10.,length(p-vec2(390.,-18.)));
      }
      if(exploring>.5 && p.x>494.)shade*=.48+.52*smoothstep(6.,13.,length(p-vec2(534.,112.)));
      if(exploring>.5 && p.x>175. && p.x<372. && p.y< -65. && p.y> -153.) {
        float petal=smoothstep(.86,.96,grain(p*vec2(5.4,8.2)));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.48,.58),petal*.57);
        shade*=.5+.5*smoothstep(3.,13.,length(p-vec2(337.,-146.)));
      }
      if(exploring>.5 && paintMix>.001 && p.x<34. && p.x>-105. && p.y< -8. && p.y> -166.) {
        float weight=smoothstep(-105.,-66.,p.x)*(1.-smoothstep(3.,34.,p.x))*smoothstep(-166.,-123.,p.y)*(1.-smoothstep(-33.,-8.,p.y));
        vec2 uv=p*vec2(.043,.052)+.026*grain(p*.16);
        vec3 paint=texture2D(brush,uv).rgb;
        float pasture=weight*paintMix*smoothstep(.0,.22,diffuseColor.g-diffuseColor.r+.052);
        diffuseColor.rgb=mix(diffuseColor.rgb,pow(paint,vec3(2.2)),pasture*.73);
        shade*=.63+.37*smoothstep(3.,8.,length(p-vec2(-25.3,-65.4)));
        shade*=.7+.3*smoothstep(2.,6.,length(p-vec2(-32.45,-67.6)));
      }
      if(exploring>.5 && p.x>=0. && p.x<118. && abs(p.y)<15.){
        float mid=p.x<60.?-.14*p.x+2.5*sin(.11*p.x):
          p.x<88.?mix(-7.621,-4.,(p.x-60.)/28.):mix(-4.,0.,clamp((p.x-88.)/21.,0.,1.));
        float rut=abs(p.y-mid)+.15*(grain(p*1.9)-.5);
        float wheel=1.-smoothstep(.24,.46,abs(rut-1.17));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.89,.66,.34),wheel*.93);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.27,.39,.085),.59*(1.-smoothstep(.21,.84,rut)));
      }
      if (exploring>.5 && p.x>-54. && p.x<105. && p.y>101. && p.y<236.) {
        vec2 edging=mod(p+vec2(53.,-102.),vec2(39.,33.));
        float berm = 1.-smoothstep(1.,2.8,min(edging.x,edging.y));
        diffuseColor.rgb *= (1.-wet*(.19+.34*berm));
      }
      float flecks=`)
    s.vertexShader =
      'attribute float canopy; uniform vec3 anchor;\n' +
      (alpine ? 'attribute vec2 alpine; varying vec2 frostLine;\n' : '') +
      s.vertexShader.replace(
        '#include <color_vertex>',
        `
     #include <color_vertex>
     ${alpine ? 'frostLine=alpine;' : ''}
     float fade=smoothstep(19.,43.,distance(position.xz,anchor.xz))*smoothstep(7.,23.,distance(position.xz,cameraPosition.xz));
     vColor.rgb*=1.-canopy*fade;
   `,
      )
  }
  mat.onBeforeCompile = s => terrain(s, false)
  frozen.onBeforeCompile = s => terrain(s, true)
  const focus = { value: v() }
  forest.onBeforeCompile = (s) => sightline(s, focus)
  const grass = new Map<string, T.Mesh>(),
    tiles = new Map<string, ReturnType<typeof landscape>>()
  let old = ''
  return (cam: T.Vector3, t: number, castle: T.Vector3, steps: { position: T.Vector3 }[], flight: Flight,
    active: boolean, framed = false, print = false) => {
    // The valley telephoto view uses the original painted skyline beyond
    // the pass. All interactive surfaces up to the crest remain live.
    valley.value = framed
    exploring.value = +active
    snow.value = env.snow
    wet.value = env.rain
    time.value = t
    anchor.value = castle
    focus.value.copy(castle)
    focus.value.y += 9
    wash.value = flight.spread * (1 - T.MathUtils.smoothstep(flight.height, 1, 9)) *
      (0.63 + 0.37 * sin(flight.beat))
    steps.forEach(({ position }, i) => {
      feet.value[i].copy(position)
      feet.value[i].y += flight.height
    })
    const a = Math.floor(cam.x / 16),
      b = Math.floor(cam.z / 16)
    // Above all hills plus the shader's 46 m grass fade, no blades are visible.
    const high = cam.y > 65
    const tileKey = a + ',' + b + ':' + active + ':' + high
    if (old !== tileKey) {
      old = tileKey
      const keep = new Set<string>()
      for (let i = a - 3; !high && i <= a + 3; i++)
        for (let j = b - 3; j <= b + 3; j++) {
          if ((i - a) ** 2 + (j - b) ** 2 > 13) continue
          if (j <= -14 && j >= -32 && i >= -8 && i <= 18) continue
          if (active && (i > 35 || (i >= 23 && i <= 28 && j >= -5 && j <= 5))) continue
          const key = i + ',' + j + ':' + active
          keep.add(key)
          if (!grass.has(key)) {
            const m = patch(i, j, field, active)
            grass.set(key, m)
            scene.add(m)
          }
        }
      grass.forEach((m, key) => {
        if (!keep.has(key)) {
          scene.remove(m)
          m.geometry.dispose()
          grass.delete(key)
        }
      })
      keep.clear()
      const x = Math.round(cam.x / tileSize),
        z = Math.round(cam.z / tileSize)
      for (let i = x - 3; i <= x + 3; i++)
        for (let j = z - 3; j <= z + 3; j++) {
          const key = i + ',' + j + ':' + active
          keep.add(key)
          if (!tiles.has(key)) {
            const m = landscape(i, j, j <= -2 && j >= -9 ? frozen : mat, forest, active)
            tiles.set(key, m)
            scene.add(m.group)
          }
        }
      tiles.forEach(({ group, trees }, key) => {
        if (!keep.has(key)) {
          scene.remove(group)
          trees.dispose()
          ;(group.children[0] as T.Mesh).geometry.dispose()
          tiles.delete(key)
        }
      })
    }
    for (const {geo,x,z} of tiles.values()) {
      const near = print || framed || (x-cam.x)**2+(z-cam.z)**2 < 166**2
      geo.setDrawRange(near ? 0 : nearCount, near ? nearCount : geo.index!.count-nearCount)
    }
    // A camera can move within one tile without any chunk being recycled.
    for (const patch of grass.values()) {
      if (!patch.geometry.boundingSphere) patch.geometry.computeBoundingSphere()
      const bounds = patch.geometry.boundingSphere!
      patch.visible = bounds.center.distanceToSquared(cam) <= (bounds.radius + 46) ** 2
    }
  }
}
