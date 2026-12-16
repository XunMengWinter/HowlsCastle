import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
let html = readFileSync('dist/index.html', 'utf8')
const inline = (path) => readFileSync('dist/' + path, 'utf8')
const data = (file, type, dir = 'dist/') => 'data:' + type + ';base64,' + readFileSync(dir + file).toString('base64')
html = html.replace('/clouds.jpg', data('clouds.webp', 'image/webp', 'assets/standalone/'))
html = html.replace(
  /<link rel="stylesheet"[^>]*href="\/?([^"]+)">/,
  (_, path) => '<style>' + inline(path) + '</style>',
)
html = html.replace(/<script type="module"[^>]*src="\/?([^"]+)"><\/script>/, (_, path) => {
  const code = inline(path)
    // The optional desktop texture is web-only, even if the single file is served over HTTP.
    .replace('/alpine.jpg', data('alpine.jpg', 'image/jpeg'))
    .replace('/enamel-8k.webp', '')
    .replace('/enamel.webp', data('enamel.webp', 'image/webp', 'assets/standalone/'))
    .replace('/village.glb', data('village.glb', 'model/gltf-binary'))
    .replace('/lake.glb', data('lake.glb', 'model/gltf-binary'))
    .replace('/hull.glb', data('hull.glb', 'model/gltf-binary'))
    .replaceAll('</script', '<\\/script')
  return '<script type="module">' + code + '</script>'
})
assert.equal(html.match(/data:model\/gltf-binary;base64,/g)?.length, 3, '离线模型未完整内嵌')
assert.equal(html.match(/data:image\/webp;base64,/g)?.length, 2, '离线底色或云图缺失')
assert(!html.includes('/enamel-8k.webp'), '离线版不能请求 8K')
const size = Buffer.byteLength(html)
console.log('Offline HTML', size, 'bytes ·', (size / 2 ** 20).toFixed(2), 'MiB')
if (size > 12 * 2 ** 20) console.warn('离线文件超过 12 MiB 建议值')
writeFileSync('哈尔的移动城堡.html', html)
