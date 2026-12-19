import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { lab } from './browser-lab.mjs'
import { slot } from '../src/journey.ts'
import { destinations } from '../src/cruise/route.ts'
import { routeCard } from '../src/cruise/chart.ts'
import { cruiseSlot } from '../src/cruise/bookmark.ts'

const out = 'test-results/cruise-sky'
mkdirSync(out, { recursive: true })
const { p, browser, errors } = await lab(true, {
  viewport: { width: 1200, height: 704 },
  hasTouch: true,
  isMobile: true,
})
const key = (k) => p.keyboard.press(k)
const tap = (id) => p.locator('#' + id).tap({ timeout: 4000 })
const tick = (n = 1) =>
  p.evaluate((n) => {
    const { renderer, tick } = window.lab
    const draw = renderer.render
    try {
      renderer.render = () => {}
      for (let i = 1; i < n; i++) tick(1 / 15)
    } finally {
      renderer.render = draw
      tick(1 / 15)
    }
  }, n)
const state = () =>
  p.evaluate(() => {
    const { cruise: c } = window.lab
    return [c.pilot.snapshot, c.show.sky.passage, c.show.sky.bell, c.show.clouds.burst, c.home]
  })
const store = (key) => p.evaluate((k) => localStorage.getItem(k), key)
const shot = async (name) => {
  await p.waitForTimeout(210)
  await p.screenshot({ path: out + '/' + name + '.jpg', quality: 87 })
}
async function boot() {
  await p.waitForSelector('body[data-ready]')
  await p.evaluate(() => window.lab.renderer.setAnimationLoop(null))
}
async function jump(place) {
  const entry = destinations.flatMap((d) => d.list).find((d) => d.name === place)
  await key('m')
  await p.locator('#cruise-index span button[data-jump="' + entry.index + '"]').tap()
  await tick()
}
try {
  await boot()
  const poster=await browser.newPage({viewport:{width:1520,height:1470}})
  await poster.setContent('<style>body{margin:0}svg{display:block;width:100%}</style>'+routeCard())
  await poster.screenshot({path:out+'/route.png'})
  await poster.close()
  await key('t')
  await tick(18)
  await shot('early')
  await key('m')
  await shot('chart')
  await tap('cruise-home')
  await tap('cruise-resume')
  await tick(3)
  assert.equal((await state())[4].tree, 'maple')
  const shows = ['花湖', '回音屿', '云海巨鲸', '风帆港', '琉璃庭', '星盘遗迹', '千灯洲', '萤火林口']
  for (const name of shows) {
    await jump(name)
    const n = name === '云海巨鲸' ? 178 : name === '萤火林口' ? 27 : name === '花湖' ? 10 : 83
    await tick(n)
    await key('h')
    await p.waitForTimeout(650)
    await shot(name)
    const [pose] = await state()
    assert(Number.isFinite(pose.elapsed))
    assert.equal(
      await p.evaluate(() => window.lab.cruise.pilot.name),
      name === '花湖' ? '水晶湖泊' : name === '云海巨鲸' ? '山脊牧场' : name === '萤火林口' ? '迷雾森林' : name,
    )
    await key('p')
    const frozen = await state()
    await tick(7)
    assert.deepEqual(await state(), frozen)
    if (name === '云海巨鲸') {
      assert(await p.evaluate(() => window.lab.scene.getObjectByName('CruiseSky').getObjectByName('Sky-whale').visible))
      await p.setViewportSize({width:390,height:844})
      await p.waitForTimeout(165)
      await tick()
      await shot('portrait')
      await p.setViewportSize({width:1200,height:704})
      await p.waitForTimeout(165)
      await tick()
      await key('k')
      await tick(4)
      assert((await p.locator('#photo-place').innerText()).includes('云海巨鲸'))
      await shot('lens')
      await key('Escape')
      assert.deepEqual(await state(), frozen)
      await key('t')
      assert.equal(JSON.parse(await store(cruiseSlot)).pose.index, pose.index)
      await p.reload()
      await boot()
      await key('t')
      await tick(1)
      assert(Math.abs((await state())[0].waiting - pose.waiting) < 0.08)
      assert.equal((await state())[4].tree, 'maple')
    }
  }
  await key('t')
  await tick()
  assert.equal(await store(slot), null)
  await tap('journey')
  await key('p')
  await tick(55)
  await key('u')
  await p.locator('#home-tabs button').nth(2).tap()
  await tap('home-invite-wool')
  await tap('home-offer-1')
  await tap('home-save')
  await tick(3)
  const old = await store(slot)
  const data = await p.evaluate(() => JSON.stringify(window.lab.journey.data))
  await key('t')
  await key('m')
  await tap('cruise-home')
  await tap('cruise-home')
  await tap('cruise-resume')
  await tick(1)
  assert.equal((await state())[4].guests[0], 'wool')
  await jump('回音屿')
  await tick(105)
  assert.equal((await state())[4].beds[1].growth, JSON.parse(data).home.beds[1].growth)
  await key('t')
  assert.equal(await store(slot), old)
  assert.equal(await p.evaluate(() => JSON.stringify(window.lab.journey.data)), data)
  assert.deepEqual(errors, [])
  console.log('Eight scenes, appearance, whale reload, photo freeze and household isolation passed')
} finally {
  console.log(errors.slice(0, 2))
  await browser.close()
}
