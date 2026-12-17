import { chromium } from 'playwright'
import { lab } from './browser-lab.mjs'
import { mkdirSync, readFileSync, statSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

const dir = 'test-results/pasture'
mkdirSync(dir, { recursive: true })
const viewport = { width: 1340, height: 724 }
const { browser, p, errors } = await lab(true, { viewport, hasTouch: true })
const shot = (name) => p.screenshot({ path: dir + '/' + name + '.jpg', quality: 93 })
const press = (key) => p.keyboard.press(key)
const tick = (n = 1) => p.evaluate((n) => {
  for (let i = 0; i < n; i++) window.lab.tick(1 / 30)
}, n)
const ready = () => p.waitForSelector('#pasture[data-ready]')
const stamp = () => p.evaluate(() => {
  const { walker, director, journey, env } = window.lab
  return [walker.position.toArray(), walker.phase, walker.heading, walker.flight.time,
    walker.flight.stage, walker.moving, director.az, director.mode, journey.data, env.time, env.weather]
})
const menu = p.locator('.select').last().locator('button').first()
const option = p.getByRole('button', { name: '山脊牧场', exact: true })
const elapsed = () => p.evaluate(() => window.lab.pasture.shot.time)
const memory = () => p.evaluate(() => {
  const { renderer } = window.lab
  return { ...renderer.info.memory, programs: renderer.info.programs.length }
})
try {
  await p.evaluate(() => window.lab.renderer.setAnimationLoop(null))
  await menu.click()
  await option.click()
  await ready()
  await p.evaluate(() => window.lab.tick(0))
  await shot('opening')
  assert.equal(await p.evaluate(() => window.lab.pasture.shot.scene.getObjectByName('Flock').count), 46)
  await press('v')
  await tick(2)
  assert.equal(await p.locator('#pasture-audio').getAttribute('aria-pressed'), 'true')
  await press('v')
  await press('p')
  const stopped = await elapsed()
  await tick(12)
  assert.equal(await elapsed(), stopped)
  await press('h')
  await press('c')
  await tick(32)
  await shot('wide')
  await press('c')
  await tick(32)
  await shot('flock')
  await press('r')
  await tick()
  assert.equal(await elapsed(), 0)
  const sample = (t) => p.evaluate(t => {
    const { pasture, tick } = window.lab
    const { scene, step, reset } = pasture.shot
    reset()
    step(t)
    tick(0)
    const flock = scene.getObjectByName('Flock')
    const hull = scene.children.find(child => child.children.some(c => c.isSkinnedMesh))
    const mist = scene.getObjectByName('PassingMist')
    return {
      pose: hull.position.toArray(),
      heads: Array.from(scene.getObjectByName('GrazingHeads').instanceMatrix.array),
      positions: Array.from(flock.instanceMatrix.array),
      mist: mist.visible && mist.material.uniforms.strength.value,
    }
  }, t)
  const opening = await sample(0)
  const later = await sample(8.7)
  assert.notDeepEqual(opening.heads, later.heads)
  assert.notDeepEqual(opening.positions, later.positions)
  assert(later.pose[0] < opening.pose[0])
  await shot('stride')
  const before = await sample(19.99)
  await shot('fog-before')
  const after = await sample(20.01)
  await shot('fog-after')
  assert(before.mist === 1 && after.mist === 1)
  assert.deepEqual(await sample(24), opening)
  await press('g')
  await tick(1)
  await p.locator('#journey').click()
  await tick(2)
  await press('Space')
  await tick(50)
  const saved = await stamp()
  assert.equal(saved[4], 'takeoff')
  await press('g')
  await ready()
  for (const key of ['w','m','b','l']) await press(key)
  await tick(14)
  assert.deepEqual(await stamp(), saved)
  await press('Escape')
  assert.deepEqual(await stamp(), saved)
  await tick(10)
  assert.notDeepEqual(await stamp(), saved)
  await press('g')
  await ready()
  await tick()
  const warm = await memory()
  for (let i = 0; i < 4; i++) {
    await press('Escape')
    await tick()
    await press('g')
    await ready()
    await tick()
  }
  const reloaded = await memory()
  for (const key of ['geometries', 'textures', 'programs']) assert(reloaded[key] <= warm[key] + 3, key)
  console.log('Repeated entry resource counts', warm, reloaded)
  await press('Escape')
  for (const [width, height] of [[390,844],[568,320],[320,568],[1920,1080]]) {
    await p.setViewportSize({ width, height })
    await menu.tap()
    const rect = await option.boundingBox()
    assert(rect.x >= 0 && rect.y >= 0 && rect.x + rect.width <= width && rect.y + rect.height <= height)
    await option.tap()
    await ready()
    await tick()
    await shot('screen-' + width)
    const stage = p.locator('#pasture-stage')
    await stage.tap()
    await p.locator('#pasture-play').tap()
    await tick()
    const bar = await p.locator('#pasture-controls').boundingBox()
    assert(bar.x >= 0 && bar.x + bar.width <= width && bar.y >= 0)
    if (width === 390) {
      await shot('controls')
      const cdp = await p.context().newCDPSession(p)
      const pinch = (distance) => [-1,1].map((side, id) => ({ x: 195 + side * distance, y: 396, id }))
      const fingers = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
      const lens = () => p.evaluate(() => window.lab.pasture.shot.cam.view.width)
      const original = await lens()
      await fingers('touchStart', pinch(33))
      await fingers('touchMove', pinch(64))
      await fingers('touchEnd', [])
      await tick(20)
      assert(await lens() < original * .67)
      await p.locator('#pasture-reset').tap()
      await tick()
      assert.equal(await lens(), original)
    }
    await p.locator('#pasture-close').tap()
    await tick()
  }
  await press('g')
  await ready()
  await tick()
  await p.evaluate(() => {
    const gl = window.lab.renderer.getContext()
    const loss = gl.getExtension('WEBGL_lose_context')
    gl.canvas.addEventListener('webglcontextlost', () => setTimeout(() => loss.restoreContext(), 470), { once: true })
    loss.loseContext()
  })
  await p.waitForSelector('#loading')
  await p.waitForSelector('#loading', { state: 'hidden', timeout: 10000 })
  await ready()
  await press('Escape')
  await p.waitForSelector('#hud')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}

const files = ['山脊牧场.html', '哈尔的移动城堡.html']
const offline = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await offline.newPage({ viewport })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  page.on('request', r => { if (/^https?:/.test(r.url())) errors.push(r.url()) })
  await page.context().setOffline(true)
  for (const [i, file] of files.entries()) {
    assert(statSync(file).size < 12 * 2 ** 20)
    const html = readFileSync(file, 'utf8')
    for (const key of ['summits', 'pasture']) assert(!html.includes('/' + key + '.jpg'))
    await page.goto(pathToFileURL(file).href)
    await page.waitForSelector('body[data-ready]')
    if (i) await page.keyboard.press('g')
    await page.waitForSelector('#pasture[data-ready]')
    await page.waitForTimeout(400)
    if (!i) await page.screenshot({ path: dir + '/offline.jpg', quality: 92 })
    await page.keyboard.press('Escape')
    await page.waitForSelector('#hud')
    assert.equal(await page.evaluate(() => localStorage.getItem('howls-castle.journey')), null)
  }
  assert.deepEqual(errors, [])
  console.log('Pasture composition, animation, camera, pause, input, context restoration and offline entries passed')
} finally {
  await offline.close()
}
