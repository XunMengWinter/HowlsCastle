import { build } from 'vite'
import { mkdirSync, readFileSync, writeFileSync, copyFileSync, renameSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'

const root = resolve('output/wallpaper-engine')
const folder = 'RidgePasture'
const dest = resolve(root, folder)
mkdirSync(dest, { recursive: true })
const [{ output }] = await build({
  configFile: false,
  publicDir: false,
  build: {
    write: false,
    lib: { entry: 'wallpaper/main.ts', name: 'RidgePasture', formats: ['iife'] },
  },
})
const [entry] = output
assert.equal(output.length, 1)
assert.equal(entry.type, 'chunk')
const data = (file, mime) => 'data:' + mime + ';base64,' + readFileSync(file).toString('base64')
const files = { '/hull.glb': data('public/hull.glb', 'model/gltf-binary') }
for (const name of ['clouds', 'pasture', 'summits', 'enamel']) {
  files['/' + name + (name === 'enamel' ? '.webp' : '.jpg')] = data('assets/standalone/' + name + '.webp', 'image/webp')
}
for (const name of Object.keys(files)) assert(entry.code.includes(name), '资源路径已变化 ' + name)
assert(!/village\.glb|lake\.glb|alpine\.jpg/.test(entry.code))
const html = `<!doctype html>
<html lang="zh-CN">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>山脊牧场 · Ridge Pasture</title>
<style>
html,body,canvas{width:100%;height:100%;margin:0;overflow:hidden;display:block}
body{background:#aacce0;color:#182e40}
</style>
<body>
<script type="application/json" id="assets">${JSON.stringify(files)}</script>
<script>${entry.code.replaceAll('</script', '<\\/script')}</script>
</body></html>`
writeFileSync(resolve(dest, 'index.html'), html)
copyFileSync('wallpaper/project.json', resolve(dest, 'project.json'))
copyFileSync('screenshots/pasture/wide.jpg', resolve(dest, 'preview.jpg'))
const read = path => readFileSync(path, 'utf8')
writeFileSync(resolve(dest, 'LICENSES.txt'), [
  'Ridge Pasture / 山脊牧场 · 非官方同人作品，仅供本地体验。源码许可不含美术素材的单独再授权。',
  'Code — Apache 2.0', read('LICENSE'), 'Three.js', read('node_modules/three/LICENSE'),
  'MeshoptDecoder — Copyright (C) 2016-2024, by Arseny Kapoulkine', read('node_modules/meshoptimizer/LICENSE.md'),
].join('\n\n'))
// Only package the four known files, even if the project was opened in the editor.
const archive = 'RidgePasture-' + process.pid + '.zip'
const items = ['index.html', 'project.json', 'preview.jpg', 'LICENSES.txt']
execFileSync('zip', ['-X', '-q', archive, ...items.map(file => folder + '/' + file)], { cwd: root })
renameSync(resolve(root, archive), resolve(root, 'RidgePasture.zip'))
console.log('output/wallpaper-engine/RidgePasture.zip · HTML', (Buffer.byteLength(html) / 2 ** 20).toFixed(2), 'MiB')
