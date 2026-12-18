import { build } from 'vite'
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'

// Test-only hooks in an in-memory production build. The shipped files are untouched.
export async function lab(fixed = false, options = {}) {
  const { output } = await build({
    logLevel: 'error',
    build: { write: false },
    plugins: [{
      name: 'measure-driving',
      enforce: 'pre',
      transform(code, id) {
        if (id.endsWith('/src/meadow.ts')) return code.replace("let old = ''", "let old = ''; window.chunks = { grass, tiles }")
        if (!id.endsWith('/src/main.ts')) return
        return code
          .replace('let t = 0,', `window.lab = {
            walker, director, renderer, scene, journey, hud, env, pasture, cruise,
            tick: (dt) => frame(prev + 1000 * dt), rewind: (time = 0) => { t = time }
          }; let t = 0,`)
          .replace('if (displayed > 3 &&', fixed ? 'if (false &&' : 'if (displayed > 3 &&')
          .replace('const driving =', 'window.pilot?.(dt); const driving =')
          .replace('renderer.render(scene, cam)', 'renderer.render(scene, cam); window.sample?.(performance.now())')
      },
    }],
  })
  mkdirSync('test-results', { recursive: true })
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
  const p = await browser.newPage({ viewport: { width: 960, height: 600 }, ...options })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()) })
  await p.route('**/*', (route) => {
    const file = new URL(route.request().url()).pathname.slice(1) || 'index.html'
    const item = output.find((o) => o.fileName === file)
    if (item) return route.fulfill({
      contentType: file.endsWith('.js') ? 'text/javascript' : file.endsWith('.css') ? 'text/css' : 'text/html',
      body: item.type === 'chunk' ? item.code : item.source,
    })
    if (['hull.glb', 'village.glb', 'lake.glb', 'companions.glb', 'enamel.webp', 'enamel-8k.webp', 'clouds.jpg', 'alpine.jpg', 'summits.jpg', 'pasture.jpg'].includes(file)) {
      return route.fulfill({ path: resolve('public', file) })
    }
    return route.abort()
  })
  try {
    await p.goto('http://localhost/')
    await p.waitForFunction(() => window.lab && document.body.dataset.ready)
    assert.deepEqual(errors, [])
    return { browser, p, errors }
  } catch (error) {
    await browser.close()
    throw new Error([error, ...errors].join('\n'))
  }
}
