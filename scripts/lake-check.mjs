import { lab } from './browser-lab.mjs'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'

const dir = 'test-results/lake'
mkdirSync(dir, { recursive: true })
const { p, browser, errors } = await lab(true, { viewport: { width: 1280, height: 760 }, hasTouch: true })
const shot = (name) => p.screenshot({ path: dir + '/' + name + '.jpg', quality: 90 })
const viewMenu = p.locator('.select').nth(2).locator('button').first()
const lakeView = p.getByRole('button', { name: '花湖远眺' })
try {
  await viewMenu.click()
  assert(await lakeView.isHidden())
  await viewMenu.click()
  await p.locator('#journey').click()
  await p.keyboard.press('p')
  await p.waitForFunction(() => Math.abs(window.lab.walker.speed) < 1e-6)
  const progress = () =>
    p.evaluate(() => {
      const { journey, walker } = window.lab
      const { found, opened, fog, visited } = journey.data
      return [found, opened, fog, visited, walker.position.toArray().map((n) => n.toFixed(2))]
    })
  await p.waitForFunction(() => window.lab.journey.data.visited.length)
  await p.waitForFunction(() => !!window.lab.scene.getObjectByName('Companions'))
  const parked = await progress()
  await viewMenu.click()
  await lakeView.click()
  await p.waitForFunction(() => window.lab.director.lakeView === 0 && window.lab.scene.getObjectByName('Companions').parent.visible)
  await p.keyboard.press('h')
  await p.evaluate(() => {
    const { renderer, scene } = window.lab
    renderer.setAnimationLoop(null)
    document.getElementById('toast').hidden = true
    const water = scene.getObjectByName('AlpineWater')
    if (!water.isReflector || water.material.uniforms.strength.value < 0.99) throw Error('no reflection')
  })
  const snap = async (name, time, weather = 0, camera = null) => {
    await p.evaluate(
      ([time, weather, camera]) => {
        const { director: d, env, tick, rewind } = window.lab
        d.lookAcrossLake()
        if (camera) {
          d.switchTo(3)
          d.blend = 0
          const [x, y, z, az, tilt] = camera
          d.free.set(x, y, z)
          Object.assign(d, { az, tilt })
        }
        Object.assign(env, { time, weather })
        rewind()
        for (let i = 0; i < 5; i++) tick(1 / 30)
      },
      [time, weather, camera],
    )
    await shot(name)
  }
  for (const [time, label] of ['morning', 'noon', 'dusk', 'stars'].entries()) await snap(label, time)
  for (const [weather, label] of ['clear', 'showers', 'mist', 'snow'].entries())
    if (weather) await snap(label, 1, weather)
  await snap('aerial', 1, 0, [184, 58, 130, 0, 0.82])
  await snap('pier', 1, 0, [175, 3, 49, -0.45, 0.16])
  await snap('boathouse', 1, 0, [197, 1, 31, .29, .042])
  await snap('pier-night', 3, 0, [208, 2.5, 50, .44, .14])
  await snap('boats', 1, 0, [205, -.8, 44, .84, .17])
  await snap('cape', 1, 0, [206, 2.6, 44, -2.19, .094])
  await snap('near', 1, 0, [194, -0.5, 104, 0.47, 0.09])
  assert.deepEqual(await progress(), parked)
  await p.keyboard.press('h')
  await p.keyboard.press('r')
  await p.evaluate(() => window.lab.tick(0.033))
  assert.equal(await p.evaluate(() => window.lab.director.mode), 0)
  for (const [width, height] of [
    [390, 844],
    [568, 320],
  ]) {
    await p.setViewportSize({ width, height })
    await viewMenu.tap()
    const box = await lakeView.boundingBox()
    assert(box.y >= 0 && box.x >= 0 && box.x + box.width <= width && box.y + box.height <= height)
    await lakeView.tap()
    await p.evaluate(() => window.lab.tick(0.033))
    assert.equal(await p.evaluate(() => window.lab.director.lakeView), 0)
    await shot('touch-' + width)
    for (const [i, name] of ['蓝顶码头', '白石岬', '湖畔合影'].entries()) {
      await viewMenu.tap()
      const item = p.getByRole('button', { name, exact: true })
      const rect = await item.boundingBox()
      assert(rect.y >= 0 && rect.x >= 0 && rect.x + rect.width <= width && rect.y + rect.height <= height)
      await item.tap()
      await p.evaluate(() => window.lab.tick(.033))
      assert.equal(await p.evaluate(() => window.lab.director.lakeView), i + 1)
      await shot('touch-' + ['pier', 'cape', 'friends'][i] + '-' + width)
      if (i === 2 && width === 390) {
        for (const t of [3, 25, 78, 135, 240]) {
          await p.evaluate(t => { window.lab.rewind(t); window.lab.tick(.03) }, t)
          await shot('portrait-' + t)
        }
        await p.evaluate(() => window.lab.rewind())
      }
    }
  }
  await p.keyboard.press('r')
  await p.setViewportSize({ width: 1280, height: 760 })
  await p.keyboard.press('h')
  for (const i of [0, 1, 2, 3, 0]) {
    await p.keyboard.press('l')
    const view = await p.evaluate(() => {
      window.lab.tick(.033)
      document.getElementById('toast').hidden = true
      const { director: d, walker: w } = window.lab
      return [d.mode, d.lakeView, w.moving]
    })
    assert.deepEqual(view, [3, i, false])
    if (i === 3) {
      const framed = await p.evaluate(() => {
        const { director: { cam }, scene } = window.lab
        const people = scene.getObjectByName('Companions')
        return ['Howl', 'Markl', 'Sophie'].map(name => {
          const mesh = people.getObjectByName(name)
          const foot = mesh.position.clone().project(cam)
          const head = mesh.position.clone().addScaledVector(mesh.up, mesh.scale.y).project(cam)
          return mesh.material.isMeshLambertMaterial && mesh.material.map && people.parent.visible && foot.y > -1 && head.y < 1 &&
            Math.abs(head.x) < 1 && head.z < 1 && head.y - foot.y > .15
        })
      })
      assert(framed.every(Boolean), '湖畔合影须包含三位人物的全身和贴图')
      const motion = () => p.evaluate(() => {
        const { director, scene } = window.lab
        const boy = scene.getObjectByName('Markl')
        return [director.cam.position.x, boy.position.x, boy.skeleton.getBoneByName('ShoeL').position.z,
          scene.getObjectByName('Howl').position.x]
      })
      // Markl stops to call out, while Howl keeps walking. Then the boy catches up.
      await p.evaluate(() => { window.lab.rewind(2.5); window.lab.tick(.01) })
      const waiting = await motion()
      await p.evaluate(() => { window.lab.rewind(2.85); window.lab.tick(.01) })
      const others = await motion()
      assert.equal(waiting[1], others[1])
      assert(others[3] - waiting[3] > .25)
      await shot('wave')
      await p.evaluate(() => { window.lab.rewind(6); window.lab.tick(.01) })
      const start = await motion()
      await p.evaluate(() => { for (let j = 0; j < 6; j++) window.lab.tick(.06) })
      const walking = await motion()
      assert(Math.abs(walking[1] - start[1]) > .2 && Math.abs(walking[0] - start[0]) > .04)
      assert(Math.abs(walking[2] - start[2]) > .01)
      await p.keyboard.press('k')
      await p.waitForSelector('#photo')
      await p.evaluate(() => window.lab.tick(.05))
      assert.deepEqual(await motion(), walking)
      await p.keyboard.press('Escape')
      await p.keyboard.down('w')
      await p.evaluate(() => window.lab.tick(.05))
      await p.keyboard.up('w')
      const manual = await motion()
      await p.evaluate(() => window.lab.tick(.05))
      assert.equal((await motion())[0], manual[0])
      await p.evaluate(() => { window.lab.director.lookAcrossLake(3); window.lab.tick(.03) })
    }
    await shot('view-' + i)
  }
  assert.deepEqual(await progress(), parked)
  await p.keyboard.press('r')
  assert.equal(await p.evaluate(() => window.lab.director.lakeView), -1)
  assert.deepEqual(errors, [])
  console.log('Lake reflection, four times, weather, aerial, dock, touch and independent camera passed')
} finally {
  await browser.close()
}
