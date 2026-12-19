// Real WebGL and DOM controls. Only the test build supplies a controllable clock.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import { lab } from './browser-lab.mjs'
import { slot } from '../src/journey.ts'
import { cruiseSlot } from '../src/cruise/bookmark.ts'
import { destinations, chapters } from '../src/cruise/route.ts'

const out = 'test-results/cruise'
mkdirSync(out, { recursive: true })
const sampled = process.argv.includes('--sampled')
const loop = sampled || process.argv.includes('--loop')
const viewport = { width: 1184, height: 666 }
const { browser, p, errors } = await lab(true, {
  viewport,
  hasTouch: true,
  isMobile: true,
  acceptDownloads: true,
})
const key = (k) => p.keyboard.press(k)
const click = (id) => p.locator('#' + id).click({ timeout: 5500 })
const tick = (n = 1) =>
  p.evaluate((n) => {
    for (let i = 0; i < n; i++) window.lab.tick(1 / 15)
  }, n)
const frame = () =>
  p.evaluate(() => {
    const { cruise } = window.lab
    return {
      pose: cruise.pilot.snapshot,
      signal: cruise.pilot.signal,
      chapter: cruise.pilot.chapter,
      follow: cruise.rig.follow,
      paused: cruise.paused,
    }
  })
const original = () =>
  p.evaluate((key) => {
    const { walker: w, director: d, journey: j } = window.lab
    return [
      w.position.toArray(),
      w.heading,
      w.phase,
      w.moving,
      w.flight.stage,
      w.flight.time,
      d.mode,
      d.ridge,
      d.az,
      d.range,
      d.cam.position.toArray(),
      JSON.stringify(j.data),
      j.active,
      j.signal,
      localStorage.getItem(key),
    ]
  }, slot)
const stored = () => p.evaluate((key) => JSON.parse(localStorage.getItem(key)), cruiseSlot)
const ready = async () => {
  await p.waitForFunction(() => window.lab && document.body.dataset.ready)
  await p.evaluate(() => window.lab.renderer.setAnimationLoop(null))
}
const shot = async (name) => {
  await p.waitForTimeout(240)
  await p.screenshot({ path: out + '/' + name + '.jpg', quality: 92 })
}
async function size(width, height) {
  await p.setViewportSize({ width, height })
  await p.waitForTimeout(140)
  await tick()
}
const list = destinations.flatMap(({ list }) => list)
async function jump(place, mode = 'list') {
  const entry = list.find((d) => d.name === place)
  if (!(await p.locator('#cruise-map').isVisible())) await key('m')
  const selector =
    mode === 'pin'
      ? '#cruise-card [data-jump="' + entry.index + '"] .pin'
      : '#cruise-index span button[data-jump="' + entry.index + '"]'
  await p.locator(selector).tap({ timeout: 5000 })
  const state = await frame()
  assert.equal(state.pose.index, entry.index, entry.name)
  assert.equal(state.paused, false)
  assert.equal(state.pose.x, entry.point.x)
  assert.equal(state.pose.z, entry.point.z)
  assert.equal(state.pose.flight.height, entry.point.altitude)
  assert.equal(state.pose.flight.stage, entry.point.altitude ? 'fly' : 'ground')
  assert.deepEqual((await stored()).pose, state.pose)
  await tick(2)
}
async function confirmResume() {
  const before = await frame()
  await key('t')
  assert(!(await p.locator('#cruise').isVisible()))
  assert.deepEqual((await stored()).pose, before.pose)
  await key('t')
  assert.deepEqual(await frame(), before)
}
async function checkFit(width, height) {
  await size(width, height)
  const issues = await p.evaluate(() => {
    const boxes = [...document.querySelectorAll('#cruise-bar button,#cruise-placeplate')]
    const errors = []
    for (const [i, button] of boxes.entries()) {
      const a = button.getBoundingClientRect()
      if (a.x < 0 || a.y < 0 || a.right > innerWidth || a.bottom > innerHeight) errors.push(button.id + ' clipped')
      for (const other of boxes.slice(i + 1)) {
        const b = other.getBoundingClientRect()
        if (
          Math.min(a.right, b.right) - Math.max(a.x, b.x) > 1 &&
          Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y) > 1
        )
          errors.push([button.id, other.id])
      }
    }
    return errors
  })
  assert.deepEqual(issues, [], width + '×' + height + JSON.stringify(issues))
  await shot('controls-' + width)
  await key('m')
  const layout = await p.evaluate(() => {
    const m = document.getElementById('cruise-map'),
      list = document.getElementById('cruise-index')
    return [
      m.scrollWidth - m.clientWidth,
      m.scrollHeight - m.clientHeight,
      list.scrollWidth - list.clientWidth,
      list.clientHeight,
    ]
  })
  assert(layout.slice(0, 3).every((n) => n <= 1) && layout[3] >= 64, width + '×' + height + ' ' + layout)
  await shot('chart-' + width)
  await jump('望潮灯塔', 'pin')
  await jump('风车村')
}
try {
  await ready()
  assert.equal(await stored(), null)
  await shot('welcome')
  const idle = await original()
  await click('cruise-start')
  await tick(15)
  await shot('begin')
  await key('p')
  const paused = await frame()
  assert(paused.paused)
  await tick(6)
  assert.deepEqual(await frame(), paused)
  await key('m')
  await shot('chart')
  assert.equal(await p.locator('#cruise-index span [data-jump]').count(), list.length)
  assert.equal(await p.locator('#cruise-card [data-jump]').count(), chapters.length)
  await key('Escape')
  assert((await frame()).paused)
  await key('Space')
  await tick(2)
  assert((await frame()).pose.elapsed > paused.pose.elapsed)
  await key('c')
  assert((await frame()).follow)
  await confirmResume()
  await click('cruise-look')
  await tick()
  for (const item of destinations) await jump(item.main.name, 'pin')
  for (const item of list) await jump(item.name)
  assert.deepEqual(await original(), idle)
  console.log('All 16 map markers and', list.length, 'individual stops resumed on their own segment')
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [568, 320],
    [844, 390],
    [768, 1024],
    [1024, 768],
  ])
    await checkFit(width, height)
  await size(1184, 666)
  await jump('千年樱')
  await key('h')
  await tick(80)
  assert.equal(
    (await frame()).chapter,
    chapters.findIndex((c) => c.name === '海边小镇'),
  )
  await key('p')
  assert((await frame()).paused)
  assert.equal(await p.locator('#cruise-place').innerText(), '海边小镇')
  await jump('朱红木桥')
  await tick(25)
  const bridge = await frame()
  await key('k')
  await tick(4)
  assert((await p.locator('#photo-place').innerText()).includes('樱花谷'))
  await shot('photo')
  const [file] = await Promise.all([p.waitForEvent('download', { timeout: 10000 }), click('shutter')])
  await file.saveAs(out + '/cruise-photo.png')
  await key('Escape')
  assert.deepEqual(await frame(), bridge)
  await key('m')
  await tick(25)
  assert.deepEqual((await frame()).pose, bridge.pose)
  await jump('望潮灯塔')
  await tick(120)
  assert((await frame()).signal > 0)
  await confirmResume()
  await tick(42)
  assert(await p.evaluate(() => window.lab.scene.getObjectByName('SignalAnswer').visible))
  await shot('signal')
  await tick(76)
  assert.equal((await frame()).pose.flight.stage, 'prepare')
  await confirmResume()
  await tick(21)
  assert.equal((await frame()).pose.flight.stage, 'takeoff')
  await confirmResume()
  await tick(90)
  assert.equal((await frame()).pose.flight.stage, 'fly')
  const air = await frame()
  await p.reload()
  await ready()
  await key('t')
  assert.deepEqual(await frame(), air)
  await tick(45)
  assert((await frame()).pose.elapsed > air.pose.elapsed)
  await jump('白石岬')
  let landed = false
  for (let i = 0; i < 60; i++) {
    await tick(5)
    const now = await frame()
    if (now.pose.flight.stage === 'descend' && !landed) {
      await confirmResume()
      landed = true
    }
    if (now.pose.flight.stage === 'ground') break
  }
  assert(landed && (await frame()).pose.flight.stage === 'ground')
  await click('cruise-close')
  assert.equal(await p.evaluate((k) => localStorage.getItem(k), slot), null)
  console.log('Photography, travel isolation, lamp, takeoff, actual page reload in flight, landing passed')

  await click('journey')
  await tick(16)
  await key('Space')
  await tick(86)
  const saved = await original()
  assert.equal(saved[4], 'fly')
  await p.locator('#selectors .select').last().locator(':scope > button').click()
  await p.locator('#selectors .options').last().getByText('自动巡航', { exact: true }).click()
  await tick(6)
  assert(await p.locator('#cruise').isVisible())
  await key('m')
  await click('cruise-begin')
  assert.equal((await frame()).pose.index, 0)
  if (loop) {
    await key('h')
    const samples = []
    let n = 0
    while (n++ < 105) {
      const record = await p.evaluate((sampled) => {
        const { cruise, tick, renderer, scene } = window.lab
        // Optional fast audit: keep all input and simulation steps but
        // submit just the last frame of each ten-second interval to WebGL.
        const draw = renderer.render
        try {
          if (sampled) renderer.render = () => {}
          for (let i = 0; i < 149; i++) tick(1 / 15)
        } finally {
          renderer.render = draw
        }
        tick(1 / 15)
        const a = cruise.pilot
        return {
          lap: a.laps,
          chapter: a.chapter,
          time: a.elapsed,
          name: a.name,
          position: a.actor.position.toArray(),
          stage: a.actor.flight.stage,
          stuck: a.stalled,
          ...renderer.info.memory,
          programs: renderer.info.programs.length,
          children: scene.children.length,
        }
      }, sampled)
      samples.push(record)
      assert(!record.stuck)
      if (n % 8 === 1) console.log('Continuous flight and walking', record.name, record.time.toFixed(1))
      if (samples.length === 1 || samples.at(-2).chapter !== record.chapter) await shot('leg-' + record.chapter)
      if (record.lap) break
    }
    assert.equal(samples.at(-1).lap, 1)
    assert.equal(new Set(samples.map((s) => s.chapter)).size, chapters.length)
    writeFileSync(out + (sampled ? '/loop-sampled.json' : '/loop.json'), JSON.stringify(samples, null, 2))
  }
  await key('Escape')
  assert.deepEqual(await original(), saved)
  await tick(2)
  assert.equal((await original())[4], 'fly')
  assert.deepEqual(errors, [])
  console.log('Unchanged flight and exploration data on exit')
} catch (error) {
  console.error('browser errors', errors)
  await shot('failure')
  throw error
} finally {
  await browser.close()
}

// Exercise the distributed single files with networking turned off.
const offline = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await offline.newPage({ viewport, hasTouch: true })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (req) => {
    if (/^https?:/.test(req.url())) errors.push(req.url())
  })
  await page.context().setOffline(true)
  for (const name of ['哈尔的移动城堡', '自动巡航']) {
    const direct = name === '自动巡航'
    await page.goto(pathToFileURL(name + '.html').href)
    await page.waitForSelector('[data-ready]')
    if (!direct) await page.getByRole('button', { name: '自动巡航', exact: true }).tap()
    await page.waitForSelector('#cruise')
    await page.keyboard.press('m')
    await page.locator('#cruise-index span').getByText('千年樱', { exact: true }).tap()
    await page.waitForTimeout(520)
    await page.reload()
    await page.waitForSelector('[data-ready]')
    if (!direct) await page.keyboard.press('t')
    assert.equal(await page.locator('#cruise-place').innerText(), '樱花谷')
    await page.waitForTimeout(4550)
    assert(await page.locator('#cruise').evaluate((node) => node.classList.contains('quiet')))
    await page.mouse.click(472, 303)
    assert(!(await page.locator('#cruise').evaluate((node) => node.classList.contains('quiet'))))
    await page.locator('#cruise-close').tap()
    assert(await page.locator('#hud').isVisible())
  }
  assert.deepEqual(errors, [])
  console.log('Offline cruise launch, stored stop, auto-hide and exit through both files passed')
} finally {
  await offline.close()
}
