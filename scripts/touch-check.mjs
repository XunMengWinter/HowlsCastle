import { lab } from './browser-lab.mjs'
import assert from 'node:assert/strict'

const { p, browser, errors } = await lab(false, { hasTouch: true, isMobile: true })
const tap = (id) => p.locator('#' + id).tap()
const shot = async (name) => p.screenshot({ path: 'test-results/touch-' + name + '.jpg', quality: 88 })
const collisions = []
async function layout(state, selectors) {
  const problems = await p.evaluate((selectors) => {
    if (Math.abs(innerWidth - document.documentElement.clientWidth) > 1 || Math.abs(visualViewport.scale - 1) > 0.01) {
      return ['incorrect viewport ' + innerWidth + ' vs ' + document.documentElement.clientWidth]
    }
    const nodes = [...document.querySelectorAll(selectors)].filter((el) => el.getClientRects().length)
    const problems = []
    const name = (node) => node.id || node.dataset.key || node.innerText
    for (let i = 0; i < nodes.length; i++) {
      const box = nodes[i].getBoundingClientRect()
      if (box.left < -1 || box.right > innerWidth + 1 || box.top < -1 || box.bottom > innerHeight + 1) {
        problems.push('clipped ' + name(nodes[i]))
      }
      for (const other of nodes.slice(i + 1)) {
        const b = other.getBoundingClientRect()
        const x = Math.min(box.right, b.right) - Math.max(box.left, b.left)
        const y = Math.min(box.bottom, b.bottom) - Math.max(box.top, b.top)
        if (x > 4 && y > 4) problems.push(name(nodes[i]) + '/' + name(other) + ' ' + Math.round(x) + 'x' + Math.round(y))
      }
    }
    return problems
  }, selectors)
  if (problems.length) {
    collisions.push({ state, problems })
    console.log(state, problems)
  }
}
const controls = 'header,aside,#compass,#hide,#stick,#thrust,#radar,#altitude,nav,#unlock,#guidance > :not([hidden]),#discovery'
const modal = '#book button,#counts,#map-tip,#clue,#postage'
const sizes = [[320,568], [360,640], [390,844], [430,932], [568,320], [667,375], [740,360], [844,390], [932,430], [768,1024], [1024,768]]
try {
  await tap('journey')
  await p.evaluate(() => {
    const { walker, journey } = window.lab
    walker.reset(56, 0, 0, false, true)
    journey.mark({ x: 140, z: 0 })
  })
  for (const stage of ['ground', 'fly']) {
    if (stage === 'fly') {
      await tap('flight')
      await p.waitForFunction(() => window.lab.walker.flight.stage === 'fly')
    }
    for (const [width, height] of sizes) {
      await p.setViewportSize({ width, height })
      await p.waitForTimeout(150)
      await layout(stage + '-' + width, controls)
      if ([320, 390, 568, 667, 844].includes(width)) await shot(stage + '-' + width)
    }
  }
  await tap('map-button')
  for (const [width, height] of sizes) {
    await p.setViewportSize({ width, height })
    await tap('map-tab')
    await layout('map-' + width, modal)
    await tap('album-tab')
    await layout('album-' + width, modal)
    if ([320, 568, 844].includes(width)) await shot('album-' + width)
  }
  await tap('map-tab')
  const world = await p.locator('#world').boundingBox()
  const cdp = await p.context().newCDPSession(p)
  const fingers = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
  const pinch = (r) => [-1, 1].map((s, id) => ({
    x: world.x + world.width / 2 + s * r, y: world.y + world.height / 2, id,
  }))
  const snap = () => p.evaluate(() => {
    const { director, walker, journey } = window.lab
    return [director.az, director.range, walker.position.toArray(), walker.flight.time, journey.data.target]
  })
  const before = await snap()
  const map = () => p.locator('#world').evaluate((el) => el.toDataURL().length)
  const pixels = await map()
  await fingers('touchStart', pinch(40))
  await fingers('touchMove', pinch(80))
  await fingers('touchEnd', [])
  assert.notEqual(await map(), pixels)
  assert.deepEqual(await snap(), before)
  await tap('resume')
  const stick = await p.locator('#stick').boundingBox()
  const up = await p.locator('#thrust button').first().boundingBox()
  const pair = [{ x: stick.x + 60, y: stick.y + 14, id: 1 }, { x: up.x + 23, y: up.y + 23, id: 2 }]
  await fingers('touchStart', pair)
  await p.waitForFunction(() => window.lab.walker.flight.climb > 0 && window.lab.walker.throttle > 0)
  await p.keyboard.press('m')
  await fingers('touchEnd', [])
  await tap('resume')
  await p.waitForTimeout(150)
  assert(await p.evaluate(() => !window.lab.walker.vertical && !window.lab.walker.throttle))
  // Complete the last collection action and check that the return button
  // is above the dialog fold without scrolling on short displays.
  await p.evaluate(() => {
    const { journey, walker } = window.lab
    walker.reset(56, 0, 0, false, true)
    journey.data.found = ['village', 'bridge', 'dock', 'cape', 'oak', 'gate', 'barn', 'scarecrow']
    journey.data.opened = ['lake', 'forest', 'wheat']
  })
  await tap('unlock')
  await p.waitForSelector('#souvenir')
  for (const [width, height] of [...sizes, [960, 600]]) {
    await p.setViewportSize({ width, height })
    await p.waitForTimeout(100)
    await layout('complete-' + width, modal)
    if (await p.locator('#book').evaluate((b) => b.scrollHeight > b.clientHeight + 1)) {
      collisions.push('scroll required ' + width)
    }
    if (width === 960 || width === 568) await shot('complete-' + width)
  }
  assert.deepEqual(errors, [])
  assert.deepEqual(collisions, [])
  console.log('Touch layout, two-finger map and stick + climb reset passed.')
} finally {
  await browser.close()
}
