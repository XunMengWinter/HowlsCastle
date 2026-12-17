import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { readFileSync, mkdirSync } from 'node:fs'
import { lab } from './browser-lab.mjs'

const dir = 'test-results/photo'
mkdirSync(dir, { recursive: true })
const viewport = { width: 1152, height: 648 }
const chrome = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const p = await chrome.newPage({ viewport, acceptDownloads: true })
const errors = []
p.on('pageerror', (e) => {
  errors.push(e.message)
  console.log(e.message.slice(0, 400))
})
p.on('console', (m) => {
  if (m.type() === 'error') {
    errors.push(m.text().slice(0, 800))
    console.log(errors.at(-1))
  }
})
p.on('request', (r) => {
  if (/^https?:/.test(r.url())) errors.push(r.url())
})
const click = (id) => p.locator('#' + id).click({ timeout: 5000 })
const key = (k) => p.keyboard.press(k)
const shot = async (id) => {
  await p.waitForTimeout(370)
  await p.screenshot({ path: dir + '/' + id + '.jpg', quality: 91 })
}
const dial = async (id, value) => {
  await click('lens-' + id)
  await p.locator('#lens-dial').fill(String(value))
  await p.waitForTimeout(210)
}
const capture = async (name, action = () => click('shutter')) => {
  const [download] = await Promise.all([p.waitForEvent('download', { timeout: 12000 }), action()])
  assert(download.suggestedFilename().endsWith('.png'))
  const file = dir + '/' + name + '.png'
  await download.saveAs(file)
  const data = readFileSync(file)
  const w = data.readUInt32BE(16),
    h = data.readUInt32BE(20)
  const size = p.viewportSize()
  assert(Math.max(w, h) >= 1919 && data.length > 50000, name + ' ' + w + ' ' + h + ' ' + data.length)
  assert(Math.abs(w / h - size.width / size.height) < 0.004)
  console.log(name, w, h, data.length)
  return data
}
try {
  await p.context().setOffline(true)
  await p.goto(pathToFileURL('哈尔的移动城堡.html').href)
  await p.waitForSelector('[data-ready]', { timeout: 18000 })
  await key('p')
  await shot('before')
  await key('k')
  await shot('photo')
  assert(await p.locator('#photo').isVisible())
  const reference = await capture('first')
  await click('photo-grid')
  assert((await capture('grid')).equals(reference), 'guide lines must not be baked into the PNG')
  await p.mouse.click(540, 300)
  console.log('focus', await p.locator('#lens-m b').innerText())
  await dial('blur', 825)
  await shot('blur')
  const blurred = await capture('portrait')
  assert(!blurred.equals(reference))
  // Context restoration must redraw the frozen frame without closing photography.
  await p.evaluate(() => {
    const ext = document.querySelector('body > canvas').getContext('webgl2').getExtension('WEBGL_lose_context')
    ext.loseContext()
    setTimeout(() => ext.restoreContext(), 420)
  })
  await p.waitForSelector('#loading', { state: 'visible', timeout: 4000 })
  await p.waitForSelector('#loading', { state: 'hidden', timeout: 8000 })
  assert(await p.locator('#photo').isVisible())
  assert((await p.locator('#lens-blur b').innerText()).includes('83'))
  await shot('restored')
  await p.mouse.move(760, 270)
  await p.mouse.down()
  await p.mouse.move(919, 287, { steps: 10 })
  await p.mouse.up()
  await p.mouse.wheel(0, -130)
  await shot('turned')
  await key('h')
  await shot('hidden')
  const hidden = await capture('no-hud', () => key('Space'))
  await p.evaluate(() => {
    const f = HTMLCanvasElement.prototype.toBlob
    HTMLCanvasElement.prototype.toBlob = function (callback) {
      HTMLCanvasElement.prototype.toBlob = f
      callback(null)
    }
  })
  const frozen = await p.locator('#lens-tabs').innerText()
  await click('shutter')
  await p.getByText(/保存失败/).waitFor({ timeout: 3000 })
  assert.equal(await p.locator('#lens-tabs').innerText(), frozen)
  assert(await p.locator('#photo').isVisible())
  assert((await capture('retry')).equals(hidden), 'failed exports must leave the viewfinder untouched')
  await key('Escape')
  await click('journey')
  await key('p')
  await key('l')
  await p.waitForTimeout(650)
  await click('photo-open')
  await shot('lake')
  await capture('lake')
  await key('k')
  await key('g')
  await p.waitForSelector('#pasture[data-ready]')
  await key('p')
  await click('pasture-photo')
  await shot('movie')
  await capture('movie')
  await key('Escape')
  assert(await p.locator('#pasture').isVisible())
  await key('Escape')
  await key('r')
  await p.waitForTimeout(1500)
  for (const [width, height] of [
    [390, 844],
    [320, 568],
    [568, 320],
  ]) {
    await p.setViewportSize({ width, height })
    await p.waitForTimeout(400)
    await shot('normal-' + width)
    await click('photo-open')
    await shot('mobile-' + width)
    if (width === 390) await capture('vertical')
    await click('photo-close')
  }
  assert.deepEqual(errors, [])
} catch (error) {
  console.log(errors.slice(0, 3))
  await shot('failure')
  throw error
} finally {
  await chrome.close()
}

const run = await lab(true, { viewport, hasTouch: true, isMobile: true })
try {
  const page = run.p
  const tick = (n) =>
    page.evaluate((n) => {
      for (let i = 0; i < n; i++) window.lab.tick(1 / 30)
    }, n)
  const snap = () =>
    page.evaluate(() => {
      const { walker: w, director: d, journey: j } = window.lab
      return {
        p: w.position.toArray(),
        heading: w.heading,
        phase: w.phase,
        flight: { ...w.flight },
        cam: d.cam.position.toArray(),
        q: d.cam.quaternion.toArray(),
        fov: d.cam.fov,
        v: j.data.visited,
        s: j.data.found,
        cards: j.data.cards,
        fog: j.fogVersion,
        target: j.data.target,
        safe: j.data.safe,
        watch: j.revisit.elapsed,
        grace: j.revisit.grace,
        moving: w.moving,
      }
    })
  await page.evaluate(() => window.lab.renderer.setAnimationLoop(null))
  await page.locator('#journey').tap()
  await tick(10)
  await page.keyboard.press('m')
  await page.keyboard.press('k')
  assert(!(await page.locator('#photo').isVisible()))
  await page.keyboard.press('Escape')
  await page.locator('#photo-open').tap()
  await tick(2)
  const cdp = await page.context().newCDPSession(page)
  const mm = () => page.locator('#lens-mm b').innerText()
  const original = await mm()
  const pinch = (type, r) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: r ? [-1, 1].map((s, id) => ({ x: 555 + s * r, y: 300, id })) : [],
    })
  await pinch('touchStart', 40)
  await pinch('touchMove', 86)
  await pinch('touchEnd', 0)
  await tick(2)
  assert.notEqual(await mm(), original)
  await page.locator('#photo-reset').tap()
  assert.equal(await mm(), original)
  await page.locator('#photo-close').tap()
  for (const phase of ['ground', 'takeoff', 'fly', 'descend']) {
    if (phase === 'takeoff' || phase === 'descend') await page.keyboard.press('Space')
    await tick(phase === 'ground' ? 4 : phase === 'fly' ? 125 : 61)
    const before = await snap()
    assert.equal(before.flight.stage, phase)
    await page.locator('#photo-open').tap()
    await tick(1)
    await page.keyboard.down('w')
    for (const k of ['p', 'b', 'm', 'Space', 'l', 'g']) await page.keyboard.press(k)
    await tick(80)
    await page.keyboard.up('w')
    assert.deepEqual(await snap(), before)
    await page.keyboard.press('Escape')
    assert.deepEqual(await snap(), before)
    console.log('Photo pause and return', phase)
  }
  // Test-only fixed camera fixtures beside all four V2 discoveries. The
  // normal clock must be able to finish the same watch after the photo.
  for (const [place, hour, x, z, camera] of [
    ['bridge', 0, 102, -4, [69, 11, 31, 109, 5, -7]],
    ['silver', 1, 211, 68, [183, 17, 118, 222, 14, 69]],
    ['wheat', 2, -31, 114, [-3, 9, 154, -25, 7, 113]],
    ['forest', 3, 207, 194, [178, 9, 218, 211, 7, 191]],
  ]) {
    await page.evaluate(
      ([hour, x, z, cam]) => {
        const { walker: w, director: d, journey: j, env, tick, rewind } = window.lab
        j.data.opened = ['prairie', 'lake', 'wheat', 'forest']
        w.reset(x, z, 0, false, true)
        if (hour === 1) Object.assign(w.flight, { stage: 'fly', height: 18, spread: 1 })
        const [px, py, pz, tx, ty, tz] = cam
        d.free.set(px, py, pz)
        Object.assign(d, {
          mode: 3,
          az: Math.atan2(px - tx, pz - tz),
          tilt: Math.atan2(py - ty, Math.hypot(px - tx, pz - tz)),
          blend: 0,
        })
        env.time = hour
        j.setTime(hour, w)
        rewind()
        for (let i = 0; i < (hour === 3 ? 50 : 20); i++) tick(1 / 15)
      },
      [hour, x, z, camera],
    )
    const before = await snap()
    assert.equal(before.cards.length, hour)
    await page.keyboard.press('k')
    await tick(180)
    const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('#shutter').tap()])
    await dl.saveAs(dir + '/revisit-' + place + '.png')
    assert.deepEqual(await snap(), before)
    await page.keyboard.press('Escape')
    if (hour === 3) await page.keyboard.press('b')
    await tick(45)
    assert.equal((await snap()).cards.length, hour + 1)
  }
  console.log('Photo freeze, camera and independent rewards at all four revisits passed')
  const resources = () =>
    page.evaluate(() => {
      const { info } = window.lab.renderer
      return { textures: info.memory.textures, geometries: info.memory.geometries, programs: info.programs.length }
    })
  const warm = await resources()
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('k')
    await tick(2)
    await page.touchscreen.tap(560, 305)
    await tick(2)
    await page.keyboard.press('Escape')
  }
  assert.deepEqual(await resources(), warm)
  console.log('Stable after six camera cycles', warm)
  assert.deepEqual(run.errors, [])
} finally {
  await run.browser.close()
}
