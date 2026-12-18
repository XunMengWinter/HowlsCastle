// The three supplied Tripo figures are one unit tall, standing on Y=0, facing +X.
import assert from 'node:assert/strict'
import { NodeIO } from '@gltf-transform/core'
import { scenePack } from './scene-pack.mjs'

const io = new NodeIO()
const pack = scenePack('Companions')
for (const [name, file] of [['Howl', '哈尔'], ['Sophie', '苏菲'], ['Markl', '男孩']]) {
  const doc = await io.read('设计资产/人物模型/' + file + '3d模型.glb')
  const root = doc.getRoot()
  assert.equal(root.listMeshes().length, 1)
  assert.equal(root.listSkins().length + root.listAnimations().length, 0)
  const mesh = root.listMeshes()[0].listPrimitives()[0]
  const attr = key => mesh.getAttribute(key).getArray()
  const p = attr('POSITION'), n = attr('NORMAL'), uv = attr('TEXCOORD_0')
  const indices = mesh.getIndices().getArray()
  assert(uv.every(v => v >= 0 && v <= 1))
  assert(p.every(v => Math.abs(v) <= 1))
  pack.add(name, mesh, 1536, { p, n, uv, indices }, (x, y, z, nx, ny, nz) => ({
    point: [-z, y, x], dir: [-nz, ny, nx],
  }))
}
await pack.write('public/companions.glb')
