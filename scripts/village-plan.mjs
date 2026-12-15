import { mkdirSync, writeFileSync } from 'node:fs'
import { bridgeSize, villageSolids } from '../src/village.ts'
import { boxes, loop, sites } from '../src/world.ts'
import { room, walkingRadius, flyingRadius } from '../src/collision.ts'

import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { Walker } from '../src/walk.ts'
import { bindWings } from '../src/wings.ts'
import { rig } from '../src/metal.ts'
import { mount, unit } from '../src/chassis.ts'
import { v } from '../src/math.ts'

const bytes = await readFile('public/hull.glb')
const model = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  .parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), '')
const geometry = (name) => model.scenes.find((s) => s.name === name).children[0].geometry
const near = geometry('Detail'), far = geometry('Distant')
const hull = new T.Group()
const body = new T.SkinnedMesh(near), legs = new T.SkinnedMesh(geometry('Legs'))
for (const mesh of [body, legs]) {
  mesh.scale.setScalar(8 * unit)
  mesh.position.copy(mount(0, 0, 0))
  hull.add(mesh)
}
const flap = bindWings(body, far, hull)
const walker = new Walker()
const animate = rig(legs, hull, walker)
// Collect the radial silhouette of the posed GLB and the maximum over a full beat and turn.
function survey(mode) {
  walker.reset(35, 0, 0, true, true)
  const span = Array(120).fill(0)
  const point = v()
  let maxR = 0, maxY = 0, toe = 0, minY = Infinity
  for (let i = 0; i < 36; i++) {
    const f = walker.flight
    if (mode === 'ground') walker.step(1 / 15, i < 18 ? 0 : 1, true, () => {})
    else Object.assign(f, {
      stage: mode, spread: 1, power: 1, beat: i * Math.PI / 9,
      height: mode === 'fly' ? 4 : 0, bank: mode === 'fly' ? 0.24 : 0, pitch: mode === 'fly' ? -0.15 : 0,
    })
    flap(f)
    animate(i / 15)
    hull.updateMatrixWorld()
    for (const mesh of [body, legs]) {
      for (let k = 0; k < mesh.geometry.attributes.position.count; k++) {
        mesh.getVertexPosition(k, point).applyMatrix4(mesh.matrixWorld).sub(walker.position)
        const r = Math.hypot(point.x, point.z)
        maxR = Math.max(maxR, r)
        maxY = Math.max(maxY, point.y)
        minY = Math.min(minY, point.y)
        if (mesh === legs) toe = Math.max(toe, r)
        if (!i) {
          const a = Math.round(Math.atan2(point.z, point.x) * 60 / Math.PI + 120) % 120
          span[a] = Math.max(span[a], r)
        }
      }
    }
  }
  console.log(mode, { maxR, maxY, minY, toe })
  assert(maxR < (mode === 'ground' ? walkingRadius : flyingRadius))
  return span.map((r, i) => {
    const a = i * Math.PI / 60
    return [(Math.cos(a) * r).toFixed(2), (Math.sin(a) * r).toFixed(2)].join(',')
  }).join(' ')
}
const standing = survey('ground'), wings = survey('prepare')
survey('fly')
const palette = { wall: '#8e4936', eaves: '#d88d65', tower: '#8e4936', sails: '#b72d42', rail: '#615953', lantern: '#d98b13' }
function solid(s) {
  const shape = s.radius ? `<circle r="${s.radius}"/>` :
    `<rect x="${-s.halfX}" y="${-s.halfZ}" width="${2 * s.halfX}" height="${2 * s.halfZ}"/>`
  return `<g transform="translate(${s.x} ${s.z}) rotate(${-s.yaw * 180 / Math.PI})" fill="${palette[s.kind]}">${shape}</g>`
}
const chest = boxes.prairie
assert(room({ x: 52, z: 0 }, flyingRadius) && room({ x: 151, z: 0 }, flyingRadius))
const diagram = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1440 756" font-family="PingFang SC, sans-serif" fill="#223931">
<rect width="1440" height="756" fill="#f7f3e8"/>
<text x="48" y="54" font-size="30" font-weight="bold">风车村至石桥 · 驾驶净空</text>
<text x="1386" y="52" text-anchor="end" font-size="20">北 ↑　每格 10 米</text>
<defs><pattern id="grid" width="10" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="#e1e9d2" stroke="#f6f4e7" stroke-width=".24"/></pattern></defs>
<g transform="translate(64 520) scale(7.7)">
<rect x="-3" y="-56" width="176" height="78" fill="url(#grid)"/>
<path d="M125 -54 Q118 -33 128 0 L131 22" stroke="#88c5cb" stroke-width="11" fill="none"/>
<rect x="${sites.bridge.x - bridgeSize.length / 2}" y="-12.5" width="${bridgeSize.length}" height="25" fill="#dad1b9"/>
<polyline points="${loop.slice(0,17).map(p => p.x + ',' + p.z).join(' ')}" fill="none" stroke="#fdf1c8" stroke-width="4"/>
<path d="M0 0H165" stroke="#64865c" stroke-dasharray="1.1 1" stroke-width=".25"/>
${villageSolids.map(solid).join('')}
<circle cx="${chest.x}" cy="${chest.z}" r="12" stroke="#b57712" stroke-width=".26" stroke-dasharray=".8 .5" fill="#f1b736" fill-opacity=".14"/>
<rect x="56.5" y="-9" width="3" height="2" fill="#ae6713"/>
<g fill="#206953" stroke="#206953" stroke-width=".24">
<circle cx="52" r="${walkingRadius}" fill="none"/><polygon transform="translate(52 0)" points="${standing}"/>
<circle cx="151" r="${flyingRadius}" fill="none"/><polygon transform="translate(151 0)" points="${wings}"/>
<circle r=".85"/><circle cx="52" r=".8" fill="white"/><circle cx="151" r=".8" fill="white"/>
</g>
<g font-size="2.55"><text x="0" y="5">出生点</text><text x="52" y="16" text-anchor="middle">开箱点 (52, 0)</text>
<text x="151" y="20" text-anchor="middle">起降点 (151, 0)</text>
<text x="45" y="-37" text-anchor="middle">石屋和屋檐</text><text x="74" y="-39">塔身</text>
<text x="60" y="-51">风帆扫掠区</text><text x="128" y="-17" text-anchor="middle">桥栏和灯柱</text>
<text x="72" y="5">默认巡航 →</text><text x="59" y="-10">木箱</text></g></g>
<text x="48" y="726" font-size="19">金色虚线为 12 米开箱范围　　深绿轮廓取自模型投影　　实线圆为转身保护半径，站立 ${walkingRadius} 米，展翼 ${flyingRadius} 米</text></svg>`
mkdirSync('test-results/v2-a', { recursive: true })
writeFileSync('test-results/v2-a/plan.svg', diagram)
