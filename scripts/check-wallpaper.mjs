import { chromium } from 'playwright'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

const dir = resolve('test-results/wallpaper')
mkdirSync(dir, { recursive: true })
const extracted = mkdtempSync(dir + '/offline-')
execFileSync('unzip', ['-q', 'output/wallpaper-engine/RidgePasture.zip', '-d', extracted])
const folder = extracted + '/RidgePasture/'
const project = JSON.parse(readFileSync(folder + 'project.json'))
assert.equal(project.type, 'web')
assert.deepEqual(readdirSync(folder).sort(), ['LICENSES.txt', project.file, project.preview, 'project.json'].sort())
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, offline: true })
  const errors = []
  page.on('pageerror', error => errors.push(String(error)))
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text().slice(0, 300)) })
  page.on('request', req => { if (/^https?:/.test(req.url())) errors.push(req.url()) })
  // Count actual screen clears. Do not add test hooks to the shipped HTML.
  await page.addInitScript(() => {
    window.framesDrawn = 0
    const proto = WebGL2RenderingContext.prototype, clear = proto.clear
    proto.clear = function(mask) {
      if (!this.getParameter(this.FRAMEBUFFER_BINDING)) window.framesDrawn++
      return clear.call(this, mask)
    }
    window.AudioContext = class extends AudioContext {
      constructor() {
        super()
        window.sound = this
      }
    }
  })
  await page.goto(pathToFileURL(folder + project.file).href)
  const check = async () => {
    assert.deepEqual(errors, [])
    await page.waitForFunction(() => document.body.dataset.ready && window.framesDrawn, null, { timeout: 20000 })
  }
  await check()
  const count = () => page.evaluate(() => window.framesDrawn)
  const pause = value => page.evaluate(value => window.wallpaperPropertyListener.setPaused(value), value)
  const set = values => page.evaluate(values => window.wallpaperPropertyListener.applyUserProperties(
    Object.fromEntries(Object.entries(values).map(([key, value]) => [key, { value }]))
  ), values)
  const snapshot = async name => {
    const n = await count()
    await page.waitForFunction(n => window.framesDrawn > n + 1, n)
    return page.screenshot({ path: dir + '/' + name + '.jpg', quality: 90 })
  }
  assert.equal(await page.locator('canvas').count(), 1)
  assert.equal(await page.locator('button').count(), 0)
  assert.equal(await page.evaluate(() => !!window.sound), false)
  const wide = await snapshot('wide')
  await page.mouse.move(515, 412)
  await page.keyboard.press('g')
  await pause(true)
  const stopped = await count()
  await page.waitForTimeout(450)
  assert.equal(await count(), stopped)
  await pause(false)
  await page.evaluate(() => window.wallpaperPropertyListener.applyGeneralProperties({ fps: 10 }))
  const start = await count()
  await page.waitForTimeout(1100)
  const limited = (await count()) - start
  assert(limited > 0 && limited <= 13, '10 FPS limit: ' + limited)
  await set({ view: 'shot' })
  assert(!wide.equals(await snapshot('shot')))
  await set({ view: 'flock', volume: 15 })
  await page.mouse.click(55, 55)
  await page.waitForFunction(() => window.sound?.state === 'running')
  await snapshot('flock')
  await pause(true)
  await page.waitForFunction(() => window.sound.state === 'suspended')
  await pause(false)
  await page.waitForFunction(() => window.sound.state === 'running')
  await set({ volume: 0, view: 'wide', quality: 'eco' })
  await page.waitForFunction(() => window.sound.state === 'suspended')
  const size = () => page.locator('canvas').evaluate(c => [c.width, c.height])
  await page.setViewportSize({ width: 1920, height: 1080 })
  await snapshot('eco')
  assert.deepEqual(await size(), [1280, 720])
  await set({ quality: 'high' })
  await snapshot('hd')
  assert.deepEqual(await size(), [1920, 1080])
  for (const [name, width, height] of [['ultrawide', 1680, 720], ['dual', 1920, 540], ['portrait', 540, 960]]) {
    await page.setViewportSize({ width, height })
    await snapshot(name)
    assert.deepEqual(await size(), [width, height])
  }
  await page.evaluate(() => {
    const canvas = document.querySelector('canvas')
    window.loss = canvas.getContext('webgl2').getExtension('WEBGL_lose_context')
    canvas.addEventListener('webglcontextlost', () => { window.lost = true }, { once: true })
    window.loss.loseContext()
  })
  await page.waitForFunction(() => window.lost)
  await page.waitForTimeout(250)
  await page.evaluate(() => window.loss.restoreContext())
  await snapshot('restored')
  if (process.argv.includes('--loop')) {
    await page.setViewportSize({ width: 960, height: 540 })
    await page.reload()
    await check()
    const first = await count()
    const start = Date.now()
    for (const t of [0, 12, 20, 24, 26]) {
      await page.waitForTimeout(Math.max(0, start + t * 1000 - Date.now()))
      await snapshot('loop-' + t)
    }
    console.log('26s playback:', (await count()) - first, 'frames')
  }
  await check()
  console.log('Offline ZIP, views, pause, sound, quality, aspect ratios, WebGL recovery OK. 10 FPS sample:', limited, 'frames / 1.1s')
} finally {
  await browser.close()
}
