import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'

const port = Number(process.argv[2] ?? 4173)
assert(Number.isInteger(port) && port > 0 && port < 65536)
const url = 'http://127.0.0.1:' + port + '/'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const p = await browser.newPage({ viewport: { width: 1160, height: 740 } })
const errors = [], requests = []
p.on('pageerror', (e) => errors.push(e))
p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
p.on('request', (r) => {
  if (r.url().startsWith('http')) requests.push(r.url())
})
p.on('response', (r) => { if (!r.ok() && r.status() !== 304) errors.push(r.status() + ' ' + r.url().slice(0, 100)) })
mkdirSync('test-results', { recursive: true })
const shot = (name) => p.screenshot({ path: 'test-results/preview-' + name + '.jpg', quality: 91 })
const count = (name) => requests.filter((r) => r === url + name).length
try {
  await p.goto(url)
  await p.waitForSelector('[data-ready]')
  await p.waitForTimeout(650)
  for (const asset of ['clouds.jpg', 'alpine.jpg', 'hull.glb', 'village.glb', 'lake.glb', 'enamel.webp']) assert.equal(count(asset), 1)
  assert.equal(count('enamel-8k.webp'), 0)
  for (const key of ['summits.jpg', 'pasture.jpg', 'companions.glb']) assert.equal(count(key), 0)
  const capable = await p.evaluate(() => {
    const gl = document.querySelector('body > canvas').getContext('webgl2')
    return gl.getParameter(gl.MAX_TEXTURE_SIZE) >= 8192 && navigator.deviceMemory >= 8 &&
      matchMedia('(pointer: fine)').matches && !navigator.connection?.saveData
  })
  await p.mouse.dblclick(580, 340)
  await p.waitForTimeout(2800)
  await shot('detail')
  await p.mouse.wheel(0, 1800)
  await p.waitForTimeout(800)
  await shot('far')
  await p.mouse.wheel(0, -1800)
  await p.waitForTimeout(1800)
  await shot('back')
  assert.equal(count('enamel-8k.webp'), +capable)
  await p.locator('#journey').click()
  await p.waitForTimeout(1250)
  for (const key of ['summits.jpg', 'pasture.jpg', 'companions.glb']) assert.equal(count(key), 1)
  for (const name of ['lake', 'harbour', 'headland']) {
    await p.keyboard.press('l')
    await p.waitForTimeout(350)
    await shot(name)
  }
  await p.keyboard.press('k')
  await p.waitForSelector('#photo')
  assert((await p.locator('#photo-place').innerText()).includes('水晶湖泊'))
  const [image] = await Promise.all([p.waitForEvent('download'), p.locator('#shutter').click()])
  assert(image.suggestedFilename().endsWith('.png'))
  assert.equal(await image.failure(), null)
  await image.saveAs('test-results/preview-photo.png')
  await p.keyboard.press('Escape')
  await p.keyboard.press('r')
  assert.equal(count('lake.glb'), 1)
  assert.equal(count('enamel-8k.webp'), +capable)
  await p.keyboard.press('m')
  for (const stop of ['blossom', 'coast']) {
    await p.locator('#' + stop + '-route').click()
    assert.equal(await p.locator('#' + stop + '-route').getAttribute('aria-pressed'), 'true')
    await shot(stop + '-route')
  }
  await p.locator('#letters-tab').click()
  await p.locator('#letter-coast').click()
  assert.equal(await p.locator('#letter-name').innerText(), '潮汐来信')
  await p.locator('#map-tab').click()
  await p.locator('#snow-route').click()
  assert.equal(await p.locator('#snow-route').getAttribute('aria-pressed'), 'true')
  await shot('snow-route')
  await p.locator('#pasture-route').click()
  assert.equal(await p.locator('#snow-route').getAttribute('aria-pressed'), 'false')
  assert(await p.locator('#unmark').isVisible())
  await shot('ranch-route')
  const world = p.locator('#world')
  await world.click()
  assert(await p.locator('#unmark').isVisible())
  await shot('map')
  await p.keyboard.press('Escape')
  await p.waitForSelector('#course')
  for (let i = 0; i < 2; i++) {
    await p.keyboard.press('g')
    await p.waitForSelector('#pasture[data-ready]')
    await p.waitForTimeout(350)
    if (!i) await shot('pasture')
    await p.keyboard.press('Escape')
    await p.waitForSelector('#pasture', { state: 'hidden' })
  }
  for (const key of ['summits.jpg', 'pasture.jpg', 'companions.glb', 'hull.glb', 'enamel.webp']) assert.equal(count(key), 1)
  assert.equal(count('enamel-8k.webp'), +capable)
  assert(requests.every((r) => r.startsWith(url)))
  assert.deepEqual(errors, [])
  console.log('Web assets and map passed', requests.map((r) => r.slice(url.length)))
} finally {
  await browser.close()
}
