import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
let html = readFileSync('dist/index.html', 'utf8')
const inline = (path) => readFileSync('dist/' + path, 'utf8')
const data = (file, type, dir = 'dist/') => 'data:' + type + ';base64,' + readFileSync(dir + file).toString('base64')
const texture = (key) => data(key + '.webp', 'image/webp', 'assets/standalone/')
html = html.replace('/clouds.jpg', texture('clouds'))
html = html.replace(
  /<link rel="stylesheet"[^>]*href="\/?([^"]+)">/,
  (_, path) => '<style>' + inline(path) + '</style>',
)
html = html.replace(/<script type="module"[^>]*src="\/?([^"]+)"><\/script>/, (_, path) => {
  const code = inline(path)
    // The optional desktop texture is web-only, even if the single file is served over HTTP.
    .replace('/alpine.jpg', texture('alpine'))
    .replace('/pasture.jpg', texture('pasture'))
    .replace('/summits.jpg', texture('summits'))
    .replace('/enamel-8k.webp', '')
    .replace('/enamel.webp', texture('enamel'))
    .replace('/village.glb', data('village.glb', 'model/gltf-binary'))
    .replace('/lake.glb', data('lake.glb', 'model/gltf-binary'))
    .replace('/hull.glb', data('hull.glb', 'model/gltf-binary'))
    .replaceAll('</script', '<\\/script')
  return '<script type="module">' + code + '</script>'
})
assert.equal(html.match(/data:model\/gltf-binary;base64,/g)?.length, 3, '离线模型未完整内嵌')
assert.equal(html.match(/data:image\/webp;base64,/g)?.length, 5, '离线底色、云图或牧场贴图缺失')
assert(!html.includes('/enamel-8k.webp'), '离线版不能请求 8K')
const size = Buffer.byteLength(html)
console.log('Offline HTML', size, 'bytes ·', (size / 2 ** 20).toFixed(2), 'MiB')
if (size > 12 * 2 ** 20) console.warn('离线文件超过 12 MiB 建议值')
writeFileSync('哈尔的移动城堡.html', html)
// A direct opening for the reference shot. Both files retain the full world
// and the same offline controls. The reference frame itself is never bundled.
writeFileSync('山脊牧场.html', html.replace('<body>', '<body data-start="pasture">'))
