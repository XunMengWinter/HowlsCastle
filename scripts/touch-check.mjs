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
const modal = '#book button,#counts,#map-tip,#clue,#postage,#card-title,#verse'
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
    if ([320, 390, 568].includes(width)) await shot('trips-' + width)
    await tap('cloud-tab')
    await layout('cloud-' + width, modal + ',#cloud-title,#cloud-clue')
    if ([320,390,568].includes(width)) await shot('cloud-'+width)
    await tap('sky-tab')
    await layout('sky-' + width, modal + ',#sky-art svg,#sky-title,#sky-task')
    if ([320, 390, 568].includes(width)) await shot('sky-' + width)
    await tap('letters-tab')
    await tap('letter-coast')
    await layout('letters-' + width, modal + ',#letter-art svg,#letter-name,#letter-stops')
    if ([320, 390, 568].includes(width)) await shot('letters-' + width)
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
  await p.evaluate(() => {
    const { journey, walker } = window.lab
    journey.data.opened = ['prairie', 'lake', 'forest', 'wheat']
    // West edge of the 15 m trigger. At the centre the rock's wing
    // clearance raises a 9 m flight into the valid observation band.
    walker.reset(206, 68, 0, false, true)
    Object.assign(walker.flight, { stage: 'fly', height: 9, spread: 1 })
    journey.mark({ x: 245, z: 65 })
  })
  await p.waitForSelector('#condition')
  for (const [width, height] of sizes) {
    await p.setViewportSize({ width, height })
    await p.waitForTimeout(100)
    await layout('clue-' + width, controls)
    await tap('map-button')
    await layout('map-pins-' + width, modal)
    await tap('moment-lake')
    assert(await p.locator('#verse').isVisible())
    await layout('hint-' + width, modal)
    if ([320, 568, 844].includes(width)) await shot('hint-' + width)
    await tap('mark-card')
    assert(await p.locator('#unmark').isVisible())
    await tap('resume')
  }
  await p.evaluate(() => {
    const { walker, hud, journey } = window.lab
    if (walker.flight.height !== 9 || journey.data.cards.length) throw Error('unexpected early receipt')
    walker.flight.height = 21
    for (let i = 0; i < 41; i++) hud.update(.05)
  })
  assert(await p.locator('#receipt').isVisible())
  for (const [width, height] of sizes) {
    await p.setViewportSize({ width, height })
    await p.waitForTimeout(75)
    await layout('receipt-' + width, controls)
    if (width === 320) {
      await p.waitForTimeout(420)
      await shot('receipt-320')
    }
  }
  await tap('receipt')
  assert(await p.locator('#print svg').isVisible())
  await tap('resume')
  await p.evaluate(() => {
    const { journey, walker } = window.lab
    journey.data.cards = [...journey.data.opened]
    walker.reset(56, 0, 0, false, true)
  })
  await tap('map-button')
  await tap('album-tab')
  for (const [width, height] of [...sizes, [960, 600]]) {
    await p.setViewportSize({ width, height })
    await tap('forest')
    await layout('seal-' + width, modal)
    assert(await p.locator('#seal').isVisible())
    if (await p.locator('#book').evaluate((b) => b.scrollHeight > b.clientHeight + 1)) {
      collisions.push('scroll required in album ' + width)
    }
    if ([320, 390, 568, 844, 960].includes(width)) await shot('seal-' + width)
    await tap('print')
    await layout('enlarged-' + width, modal)
    assert.equal(await p.locator('#print').getAttribute('aria-expanded'), 'true')
    if ([320, 568, 960].includes(width)) await shot('enlarged-' + width)
    await tap('print')
  }
  await tap('resume')
  // Complete the last collection action and check that the return button
  // is above the dialog fold without scrolling on short displays.
  await p.evaluate(() => {
    const { journey, walker } = window.lab
    walker.reset(56, 0, 0, false, true)
    journey.data.found = ['village', 'bridge', 'dock', 'cape', 'oak', 'gate', 'barn', 'scarecrow']
    journey.data.opened = ['lake', 'forest', 'wheat']
    journey.data.cards = []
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
  await tap('resume')
  // Inspect the landmark controls near the coast separately, since the
  // signal button shares the chest position and cannot appear at the mill.
  await p.evaluate(() => {
    const { walker: w, journey: j } = window.lab
    j.data.eastern = ['tunnel', 'crimson', 'ancient', 'piazza', 'port', 'beacon']
    w.reset(505, 111, 1.2, false, true)
    j.mark({ x: 284, z: 108 })
  })
  await p.waitForSelector('#ridge-view')
  await tap('ridge-view')
  for (const [width, height] of sizes) {
    await p.setViewportSize({ width, height })
    await p.waitForTimeout(170)
    await layout('lighthouse-' + width, controls)
    await tap('map-button')
    await tap('letters-tab')
    await tap('letter-blossom')
    await layout('opened-letter-' + width, modal + ',#letter-art svg,#letter-name,#letter-stops')
    if ([320, 390, 568].includes(width)) await shot('spring-letter-' + width)
    await tap('resume')
  }
  assert.deepEqual(errors, [])
  assert.deepEqual(collisions, [])
  console.log('Touch layout, two-finger map and stick + climb reset passed.')
} finally {
  await browser.close()
}
