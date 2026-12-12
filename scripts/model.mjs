import fs from 'node:fs'
import * as T from 'three'
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js'
import { Document, NodeIO } from '@gltf-transform/core'
import { execFileSync } from 'node:child_process'
globalThis.window = { URL }
T.TextureLoader.prototype.load = () => new T.Texture()
const path = [...fs.globSync('设计资产/*/*.fbx')][0]
const f = fs.readFileSync(path)
const model = new FBXLoader().parse(f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength), '')
model.updateMatrixWorld()
const box = new T.Box3().setFromObject(model)
console.log(box)
const doc = new Document()
const buf = doc.createBuffer()
const scene = doc.createScene()
model.traverse((m) => {
  if (!m.isMesh) return
  const geo = m.geometry.clone().applyMatrix4(m.matrixWorld)
  console.log(m.name, geo.attributes.position.count, geo.groups.length, geo.index?.count)
  const prim = doc.createPrimitive()
  for (let [key, name, size] of [
    ['position', 'POSITION', 3],
    ['normal', 'NORMAL', 3],
    ['uv', 'TEXCOORD_0', 2],
  ]) {
    const arr = geo.attributes[key].array
    if (key === 'uv') for (let i = 1; i < arr.length; i += 2) arr[i] = 1 - arr[i]
    prim.setAttribute(
      name,
      doc
        .createAccessor()
        .setType('VEC' + size)
        .setArray(arr)
        .setBuffer(buf),
    )
  }
  scene.addChild(doc.createNode('Hull').setMesh(doc.createMesh().addPrimitive(prim)))
})
await new NodeIO().write('public/hull.glb', doc)
if (!fs.existsSync('public/enamel.webp'))
  execFileSync('cwebp', [
    '-quiet',
    '-q',
    '91',
    '-resize',
    '4096',
    '4096',
    [...fs.globSync('设计资产/*/*/*.jpg')][0],
    '-o',
    'public/enamel.webp',
  ])
