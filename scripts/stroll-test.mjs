// Inspect the actual skinned soles, not just the targets supplied to the IK.
import assert from 'node:assert/strict'
import * as T from 'three'
import { NodeIO } from '@gltf-transform/core'
import { EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'
import { ground, v } from '../src/math.ts'
import { shore } from '../src/world.ts'
import { bindWalker, walkers, stepPhase } from '../src/stroll.ts'
import { stroll, strollPeriod, lakeFrame } from '../src/lake-walk.ts'
import { pathDistance } from '../src/lake-path.ts'

await MeshoptDecoder.ready
const io = new NodeIO()
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
  .registerExtensions([EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization])
const root = (await io.read('public/companions.glb')).getRoot()
for (const fit of walkers) {
  const primitive = root.listMeshes().find(m => m.getName() === fit.name).listPrimitives()[0]
  const geo = new T.BufferGeometry()
  const p = new T.BufferAttribute(primitive.getAttribute('POSITION').getArray(), 3, true)
  geo.setAttribute('position', p)
  geo.setIndex(new T.BufferAttribute(primitive.getIndices().getArray(), 1))
  const { mesh, animate } = bindWalker(new T.Mesh(geo), fit)
  const weights = geo.attributes.skinWeight
  const soles = [[], []]
  for (let i = 0; i < p.count; i++) {
    const w = new T.Vector4().fromBufferAttribute(weights, i)
    assert(Math.abs(w.manhattanLength() - 1) < 1e-5 && w.toArray().every(value => value >= 0))
    if (p.getY(i) < .009) soles[+(p.getX(i) > 0)].push(i)
  }
  assert(soles.every(indices => indices.length > 1))
  let maxDrift = 0, maxGap = 0, minClearance = Infinity, maxLift = 0
  const point = v()
  const pose = t => {
    animate(t)
    mesh.updateMatrixWorld(true)
  }
  for (const fps of [15, 30, 60, 120]) {
    const previous = [null, null]
    for (let i = 0; i <= strollPeriod * fps; i++) {
      const t = i / fps
      pose(t)
      const cycle = stroll[fit.name].at(t).cycle
      for (const [side, indices] of soles.entries()) {
        const progress = stepPhase(fit, side ? 1 : -1, cycle)
        const planted = progress < .27 || progress > .73
        let height = Infinity
        for (const index of indices) {
          mesh.getVertexPosition(index, point).applyMatrix4(mesh.matrixWorld)
          height = Math.min(height, point.y - ground(point.x, point.z))
        }
        assert(shore(point.x, point.z) > 1)
        minClearance = Math.min(minClearance, height)
        maxLift = Math.max(maxLift, height)
        if (planted) maxGap = Math.max(maxGap, Math.abs(height))
        if (planted && previous[side]) maxDrift = Math.max(maxDrift, previous[side].distanceTo(point))
        previous[side] = planted ? point.clone() : null
      }
    }
  }
  assert(maxDrift < .0001 && maxGap < .005 && minClearance > -.005 && maxLift > .05)
  pose(3.8)
  const before = mesh.skeleton.bones.map(b => b.matrixWorld.clone())
  pose(8.6)
  pose(3.8 + strollPeriod)
  mesh.skeleton.bones.forEach((b, i) => {
    assert(b.matrixWorld.elements.every((n, j) => Math.abs(n - before[i].elements[j]) < 1e-6))
  })
  console.log(fit.name, { maxDrift, maxGap, minClearance, maxLift })
}

// Camera framing is tested separately from the player and skinned-foot probes.
let closest = Infinity, spread = 0
const states = new Set(), meetings = new Set()
for (let i = 0; i < strollPeriod * 10; i++) {
  const t = i / 10
  const party = walkers.map(fit => stroll[fit.name].at(t))
  states.add(party.map(p => +(p.speed > .2)).join(''))
  for (const [i, p] of party.entries()) {
    assert(pathDistance(p.x, p.z) < 1.9)
    const q = party[(i + 1) % 3]
    const gap = Math.hypot(p.x - q.x, p.z - q.z)
    closest = Math.min(closest, gap)
    spread = Math.max(spread, gap)
    if (gap < 2 && p.rest > .5) meetings.add(i)
  }
  for (const aspect of [390 / 844, 1, 16 / 9]) {
    const lens = lakeFrame(t, aspect, true, false)
    for (const p of party) {
      const x = p.x - lens.x, z = p.z - lens.z
      const depth = lens.back - x * lens.dx - z * lens.dz
      const width = depth * Math.tan(Math.PI / 9) * aspect / lens.zoom
      assert(Math.abs(x * lens.dz - z * lens.dx) + .28 < width, 'camera margin at ' + t)
    }
  }
}
assert(closest > .94 && spread > 7 && meetings.size === 3)
for (const state of ['011', '101', '110', '111']) assert(states.has(state))
console.log('Half lake', { closest, spread, states: states.size, meetings: meetings.size })
