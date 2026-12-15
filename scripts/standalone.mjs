import { readFileSync, writeFileSync } from 'node:fs'
let html = readFileSync('dist/index.html', 'utf8')
const inline = (path) => readFileSync('dist/' + path, 'utf8')
const data = (file, type) => 'data:' + type + ';base64,' + readFileSync('dist/' + file).toString('base64')
html = html.replace('/clouds.jpg', data('clouds.jpg', 'image/jpeg'))
html = html.replace(
  /<link rel="stylesheet"[^>]*href="\/?([^"]+)">/,
  (_, path) => '<style>' + inline(path) + '</style>',
)
html = html.replace(/<script type="module"[^>]*src="\/?([^"]+)"><\/script>/, (_, path) => {
  const code = inline(path)
    // The optional desktop texture is web-only, even if the single file is served over HTTP.
    .replace('/alpine.jpg', data('alpine.jpg', 'image/jpeg'))
    .replace('/enamel-8k.webp', '')
    .replace('/enamel.webp', data('enamel.webp', 'image/webp'))
    .replace('/village.glb', data('village.glb', 'model/gltf-binary'))
    .replace('/hull.glb', data('hull.glb', 'model/gltf-binary'))
    .replaceAll('</script', '<\\/script')
  return '<script type="module">' + code + '</script>'
})
writeFileSync('哈尔的移动城堡.html', html)
