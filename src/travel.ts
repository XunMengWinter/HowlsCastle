import { atlas } from './atlas'
import type { Director } from './camera'
import type { Journey } from './journey'
import { boxes, distance, inside, nearestSite, regionIds, regions, sites, type Point, type Region } from './world'
import { stampArt } from './stamps'
import type { Soundscape } from './sound'
import './travel.css'

const el = (id: string) => document.getElementById(id)!
const text = (id: string, value: string) => {
  if (el(id).textContent !== value) el(id).textContent = value
}
const temporary = '本次旅行仅在当前页面保留'

export function travel(j: Journey, d: Director, sound: Soundscape, clear: () => void, view: (i: number) => void) {
  const w = d.walker
  const book = el('book') as HTMLDialogElement
  const map = atlas(j, w, (p) => {
    j.mark(p)
    info()
  })
  const original = el('postage').innerHTML
  let selected: Region = 'prairie'
  function select(id: Region) {
    selected = id
    const owned = j.data.opened.includes(id)
    const item = regions[id]
    el('postage').innerHTML = stampArt(id, original)
    el('postage').classList.toggle('missing', !owned)
    text('stamp', owned ? item.stamp : item.name + ' · 未收集')
    text('clue', owned ? item.clue : item.hint)
    for (const key of regionIds) {
      el(key).setAttribute('aria-pressed', String(key === id))
      el(key).classList.toggle('owned', j.data.opened.includes(key))
    }
  }
  for (const id of regionIds) {
    const tab = document.createElement('button')
    tab.id = id
    tab.textContent = regions[id].name
    tab.onclick = () => select(id)
    el('stamp-list').append(tab)
  }
  let notice = 0, redraw = 0, chime = 0, region = 0
  function entry() {
    el('journey').hidden = j.active
    el('journey').querySelector('span')!.textContent = j.exists ? '继续探索' : '开始探索'
    el('travel').hidden = !j.active
    document.body.classList.toggle('exploring', j.active)
  }
  function announce(value: string, duration = 2) {
    if (el('hud').hidden) return
    text('discovery', value)
    el('discovery').hidden = false
    notice = duration
  }
  function show(pages: boolean) {
    clear()
    el('pages').hidden = !pages
    el('welcome').hidden = pages
    if (!book.open) book.showModal()
  }
  function close() {
    book.close()
    clear()
    redraw = 0
  }
  book.oncancel = (e) => {
    e.preventDefault()
    close()
  }
  book.onclick = (e) => {
    const box = book.getBoundingClientRect()
    if (e.target === book && (e.clientX < box.left || e.clientX > box.right ||
      e.clientY < box.top || e.clientY > box.bottom)) close()
  }
  el('book-close').onclick = el('resume').onclick = close

  function depart(reset = false) {
    const fresh = reset || !j.exists
    if (!j.start(reset)) return welcome(true)
    close()
    const { x, z, heading } = j.data.safe
    w.reset(x, z, heading, fresh, true)
    selected = j.data.opened.at(-1) ?? 'prairie'
    view(4)
    d.blend = 0
    d.range = 51
    d.tilt = 0.27
    d.level = 10.5
    d.az = -Math.PI / 2 - (d.cam.aspect < 0.9 ? -0.12 : 0.09)
    chime = region = 0
    entry()
    if (fresh) announce('靠近风车，点亮第一处地标', 4)
    else if (j.adjusted) announce('落脚点已调整到附近空地', 4)
    else announce('继续旅行 · 按 W 或推摇杆启程')
  }
  function welcome(confirm = false) {
    show(false)
    const warn = j.damaged ? '旅行记录损坏或版本不兼容。重新开始将覆盖原记录，关闭可保留原记录。' :
      '确定清空进度并重新出发？已有邮票、地图和目的地都将清除。'
    text('welcome-text', confirm ? warn : j.exists ? '从上次安全落脚的位置继续，已收集的邮票保留在旅行邮册里。' :
      '从风车草原出发，寻找村口风铃下的木箱，收集第一枚旅行邮票。')
    text('depart', confirm ? '确认重新开始' : j.exists ? '继续探索' : '开始探索')
    el('depart').onclick = () => depart(confirm)
  }
  el('journey').onclick = () => depart()
  el('restart').onclick = () => welcome(true)
  el('watch').onclick = () => {
    j.leave()
    close()
    entry()
    w.reset(0, 0, 0, true)
    view(0)
    d.blend = 0
  }
  function info() {
    const { visited, found, opened, target } = j.data
    text('counts', '区域 ' + visited.length + '/4　 地标 ' + found.length + '/8　 邮票 ' + opened.length + '/4')
    el('unmark').hidden = !target
    const tip = target ? '目的地 · ' + Math.round(distance(w.position, target)) + ' 米　点击其他位置可更换' :
      '点击地图标记目的地 · 拖动平移 · 滚轮或双指缩放'
    text('map-tip', j.temporary ? temporary : el('album').hidden ? tip : '四季之旅 · 选择地区查看邮票与线索')
  }
  function page(album: boolean) {
    show(true)
    el('souvenir').hidden = true
    el('chart').hidden = album
    el('album').hidden = !album
    el('album-tab').setAttribute('aria-pressed', String(album))
    el('map-tab').setAttribute('aria-pressed', String(!album))
    if (album) select(selected)
    info()
    if (!album) map.center()
  }
  el('locate').onclick = () => map.center(true)
  el('unmark').onclick = () => {
    j.mark(null)
    info()
    map.draw()
  }
  el('map-button').onclick = el('map-tab').onclick = () => page(false)
  el('album-tab').onclick = () => page(true)
  el('fold').onclick = () => {
    const folded = el('radar').classList.toggle('folded')
    text('fold', folded ? '＋' : '−')
    el('fold').ariaLabel = folded ? '展开小地图' : '收起小地图'
    redraw = 0
  }
  function celebrate() {
    j.celebration = false
    show(true)
    el('album').hidden = el('chart').hidden = true
    el('souvenir').hidden = false
    el('map-tab').setAttribute('aria-pressed', 'false')
    el('album-tab').setAttribute('aria-pressed', 'false')
    el('collection').innerHTML = regionIds.map((id) => stampArt(id, original)).join('')
    info()
    text('map-tip', '已发现全部地标，集齐四枚邮票')
  }
  function open() {
    if (!j.open(w)) return
    sound.tone(660, 660, 0.18, 1.5)
    sound.tone(990, 990, 0.13, 1.6, 'sine', 0.14)
    selected = j.data.opened.at(-1)!
    if (j.celebration) celebrate()
    else page(true)
  }
  el('unlock').onclick = open
  window.addEventListener('resize', () => {
    if (book.open && !el('chart').hidden) map.draw()
  })
  window.addEventListener('pagehide', () => j.save())
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      clear()
      j.save()
    }
  })
  function bearing(p: Point) {
    const a = Math.atan2(p.z - w.position.z, p.x - w.position.x)
    const dir = ['东', '东南', '南', '西南', '西', '西北', '北', '东北'][Math.round(a * 4 / Math.PI + 8) % 8]
    return dir + ' · ' + Math.round(distance(p, w.position)) + ' 米'
  }
  entry()
  return {
    get paused() { return book.open },
    key(e: KeyboardEvent) {
      if (e.code === 'KeyM') {
        if (!e.repeat) {
          if (book.open) close()
          else if (j.active) page(false)
          else welcome(j.damaged)
        }
        return true
      }
      if (book.open) {
        if (e.code === 'Space') e.preventDefault()
        return true
      }
      if (e.code === 'KeyB' && !e.repeat && !el('hud').hidden) open()
      return e.code === 'KeyB'
    },
    update(dt: number) {
      if (!j.active) return
      const events = j.update(w, dt)
      if (j.celebration && !el('hud').hidden) celebrate()
      const arrival = regionIds.find((id) => events.includes(id))
      if (arrival) {
        text('region', regions[arrival].name)
        region = 2
      }
      region -= dt
      el('region').hidden = region <= 0 || el('hud').hidden
      const messages = events.filter((value) => value !== arrival)
      if (messages.length) announce(messages.join(' · '))
      notice -= dt
      if (notice <= 0 || el('hud').hidden) el('discovery').hidden = true
      const outside = !inside(w.position)
      const back = outside ? sites[nearestSite(w.position)] : null
      const target = back ?? j.data.target
      el('course').hidden = !target
      if (target) text('course', (back ? '返回' + back.name : '目的地') + ' · ' + bearing(target))
      const nearby = j.nearby(w)
      el('unlock').hidden = !j.canOpen(w)
      el('bells').hidden = !nearby
      el('volatile').hidden = !j.temporary
      if (nearby) {
        text('bells', '风铃木箱 · ' + bearing(boxes[nearby]) + (w.flight.stage === 'ground' ? '' : ' · 请先降落'))
        chime -= dt
        if (chime <= 0 && sound.enabled) {
          sound.tone(1175, 1175, 0.11, 1.2)
          sound.tone(1568, 1568, 0.08, 1.6, 'sine', 0.18)
          chime = 3.8
        }
      } else chime = 0
      redraw -= dt
      if (redraw <= 0 && !el('hud').hidden) {
        map.draw(true)
        redraw = 0.12
      }
    },
  }
}
