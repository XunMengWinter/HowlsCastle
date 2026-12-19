import { deckFloor, island, gate, islandTarget, routePoint } from './skyfolk/islet'
import { isSinger, songs } from './skyfolk/songs'
import type { Atmos } from './sky'
import { habitat, species, type Kind } from './skyfolk/encounters'
import { fieldGuide } from './skyfolk/guide'
import { pastureRoute } from './pasture/directions'
import { backToLake, books, destination, districtOf, districts, easternZone, nextVisit, places, touring, wayBack, type District } from './east/trails'
import { illustration } from './east/letters'
import { isCrestTarget, isPastureTarget, nextStop } from './pasture/range'
import { alpineTarget, descentEnd, nextStation, returning, stations, stationTarget } from './snow/terrain'
import { atlas } from './atlas'
import type { Director } from './camera'
import type { Journey } from './journey'
import { boxes, distance, inside, wayHome, regionIds, regions, type Point, type Region } from './world'
import { stampArt } from './stamps'
import { hourIcon, postcard } from './postcards'
import { bellRange, cards, hours, range, vicinity, watchSeconds } from './revisit'
import type { Soundscape } from './sound'
import './travel.css'
import { cloudUI } from './clouds/chart'
import { havens,names,routeAt,visible } from './clouds/routes'

const el = (id: string) => document.getElementById(id)!
const text = (id: string, value: string) => {
  if (el(id).textContent !== value) el(id).textContent = value
}
const temporary = '本次旅行仅在当前页面保留'

export function travel(j: Journey, d: Director, sound: Soundscape, clear: () => void, view: (i: number) => void, env: Atmos) {
  const w = d.walker
  const keyHint = matchMedia('(pointer:coarse)').matches ? '' : ' · J'
  const book = el('book') as HTMLDialogElement
  const map = atlas(j, w, (p) => {
    j.mark(p)
    if ((isPastureTarget(p) || alpineTarget(p) || touring(p)) && d.mode === 3) view(4)
    info()
  })
  const original = el('postage').innerHTML
  let selected: Region = 'prairie'
  let pending: Region | District | undefined
  let letter: District = 'blossom'
  const print = el('print') as HTMLButtonElement
  function enlarge(on: boolean) {
    el('album').classList.toggle('enlarged', on)
    print.setAttribute('aria-expanded', String(on))
    print.ariaLabel = print.title = on ? '缩小明信片' : '放大明信片'
  }
  print.onclick = () => enlarge(print.getAttribute('aria-expanded') !== 'true')
  function select(id: Region) {
    selected = id
    const owned = j.data.opened.includes(id)
    const collected = j.data.cards.includes(id)
    const card = cards[id]
    const item = regions[id]
    el('postage').innerHTML = stampArt(id, original)
    el('postage').classList.toggle('missing', !owned)
    text('stamp', owned ? item.stamp : item.name + ' · 未收集')
    text('clue', owned ? item.clue : item.hint)
    print.innerHTML = collected ? postcard(id) : owned ? hourIcon(card.hour) : ''
    print.classList.toggle('empty', !collected)
    print.disabled = !collected
    enlarge(false)
    if (!collected) print.ariaLabel = print.title = '未收录的明信片'
    text('card-title', owned ? hours[card.hour] + ' · ' + card.title : '未寄出的明信片')
    text('verse', collected ? card.caption : owned ? card.hint : '收下这里的邮票，就能读到重访线索。')
    el('mark-card').hidden = !owned
    text('mark-card', '标记' + vicinity(id).name + '附近')
    el('seal').hidden = j.data.cards.length !== regionIds.length
    for (const key of regionIds) {
      el(key).setAttribute('aria-pressed', String(key === id))
      el(key).classList.toggle('owned', j.data.opened.includes(key))
    }
  }
  el('mark-card').onclick = () => {
    j.mark(vicinity(selected))
    page(false)
  }
  for (const id of regionIds) {
    const tab = document.createElement('button')
    tab.id = id
    tab.textContent = regions[id].name
    tab.onclick = () => select(id)
    el('stamp-list').append(tab)
    const pin = document.createElement('button')
    pin.id = 'moment-' + id
    pin.ariaLabel = pin.title = vicinity(id).name + ' · ' + hours[cards[id].hour] + '线索'
    pin.innerHTML = hourIcon(cards[id].hour)
    pin.onclick = () => {
      selected = id
      page(true)
    }
    pin.hidden = true
    el('moments').append(pin)
  }
  let notice = 0, redraw = 0, chime = 0, region = 0
  function entry() {
    el('journey').hidden = j.active
    el('journey').querySelector('span')!.textContent = j.exists ? '继续探索' : '开始探索'
    el('travel').hidden = !j.active
    document.body.classList.toggle('exploring', j.active)
  }
  function announce(value: string, duration = 2, card?: Region | District) {
    if (el('hud').hidden) return
    if (pending && notice > 0 && !card) return
    pending = card
    text('announcement', card ? '' : value)
    el('receipt').hidden = !card
    if (card) text('receipt', value)
    el('discovery').hidden = false
    notice = duration
  }
  el('receipt').onclick = () => {
    if (!pending) return
    if (pending === 'blossom' || pending === 'coast') return showLetter(pending)
    selected = pending
    page(true)
  }
  function deliver() {
    const greeting = j.newLetter
    j.newLetter = undefined
    if (greeting) {
      letter = greeting
      announce('收到「' + books[letter].letter + '」· 查看', 6, letter)
    }
    const id = j.newCard
    j.newCard = undefined
    if (!id || j.celebration || el('hud').hidden) return
    selected = id
    announce('收录「' + cards[id].title + '」· 查看', 5, id)
  }
  function show(pages: boolean) {
    clear()
    pending = undefined
    notice = 0
    el('discovery').hidden = true
    el('pages').hidden = !pages
    el('welcome').hidden = pages
    el('cloud-page').hidden = true
    el('cloud-tab').setAttribute('aria-pressed','false')
    el('guide').hidden = true
    el('sky-tab').setAttribute('aria-pressed', 'false')
    el('letters').hidden = true
    el('letters-tab').setAttribute('aria-pressed', 'false')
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
    const platform = j.data.safe.island === true ? undefined : j.data.safe.island
    w.reset(x, z, heading, fresh, true, platform ? () => havens[platform].y : j.data.safe.island ? deckFloor : undefined)
    w.platform = platform
    w.clouds = j.data.clouds
    w.islandOpen = j.data.sky.route >= 2
    w.onIsland = !!j.data.safe.island
    selected = j.data.cards.at(-1) ?? j.data.opened.at(-1) ?? 'prairie'
    view(4)
    d.blend = 0
    d.range = 51
    d.tilt = 0.27
    d.level = 10.5
    d.az = -Math.PI / 2 - (d.cam.aspect < 0.9 ? -0.12 : 0.09)
    chime = region = 0
    entry()
    if (fresh) announce('打开地图 · 选择云端秘境', 4)
    else if (j.adjusted) announce('落脚点已调整到附近空地', 4)
    else announce('继续旅行 · 按 W 或推摇杆启程')
  }
  function welcome(confirm = false) {
    show(false)
    const warn = j.damaged ? '旅行记录损坏或版本不兼容。重新开始将覆盖原记录，关闭可保留原记录。' :
      '确定清空进度并重新出发？家园、图鉴、照片、邮票、明信片、地图和目的地都将清除。'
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
  const fillGuide = fieldGuide(j, id => {
    j.mark(id==='island' ? (j.data.sky.route ? routePoint(j.data.sky.route) : species.pip) : species[id])
    if (id==='island' && j.data.sky.route===1 && !j.data.sky.flying.includes('pip')) {
      j.recall('pip')
    }
    if (d.mode === 3 || d.ridge) view(4)
    close()
  })
  function guide(id?: Kind) {
    show(true)
    el('souvenir').hidden = el('album').hidden = el('chart').hidden = true
    el('guide').hidden = false
    for (const tab of ['album-tab', 'map-tab']) el(tab).setAttribute('aria-pressed', 'false')
    el('sky-tab').setAttribute('aria-pressed', 'true')
    fillGuide(id)
    text('map-tip', j.temporary ? temporary : '按 B 鸣笛 · Z 低音 / X 高音 · 跟随风铃雀寻找回音屿')
  }
  el('sky-button').onclick = () => j.clouds.hint && d.mode!==3 ? air.open() : guide(j.sky.near)
  el('sky-tab').onclick = () => guide()
  function showLetter(id: District) {
    show(true)
    letter = id
    el('souvenir').hidden = el('album').hidden = el('chart').hidden = true
    el('letters').hidden = false
    for (const tab of ['album-tab', 'map-tab']) el(tab).setAttribute('aria-pressed', 'false')
    el('letters-tab').setAttribute('aria-pressed', 'true')
    for (const district of districts) el('letter-' + district).setAttribute('aria-pressed', String(id === district))
    const item = books[id], missing = nextVisit(id, j.data.eastern)
    el('letter-art').innerHTML = illustration(id, !!missing)
    el('letters').classList.toggle('sealed', !!missing)
    text('letter-name', item.letter)
    text('letter-verse', missing ? '落地走过三站，就能拆开这封信。' : item.verse)
    el('letter-stops').innerHTML = item.stops.map(stop => '<span class="' + (j.data.eastern.includes(stop) ? 'seen' : '') + '">' +
      (j.data.eastern.includes(stop) ? '✓ ' : '○ ') + places[stop].name + '</span>').join('')
    text('letter-go', missing ? '指路 · ' + places[missing].name : '再访' + item.name)
    info()
    text('map-tip', j.temporary ? temporary :
      '已收来信 ' + districts.filter(k => !nextVisit(k, j.data.eastern)).length + '/2 · 足迹单独记录')
  }
  el('letters-tab').onclick = () => showLetter(letter)
  el('letter-go').onclick = () => guideEast(letter, false)
  for (const district of districts) {
    el('letter-' + district).onclick = () => showLetter(district)
    el(district + '-route').onclick = () => guideEast(district, true)
  }
  const eastReturn = () => easternZone(w.position.x, w.position.z) === 'coast' && !nextVisit('coast', j.data.eastern)
  function guideEast(id: District, returnAllowed: boolean) {
    const next = nextVisit(id, j.data.eastern)
    const home = id === 'coast' && returnAllowed && eastReturn()
    j.mark(home ? wayBack : places[next ?? books[id].stops[0]])
    if (d.mode === 3 || d.ridge) view(4)
    page(false)
  }
  function info() {
    const { visited, found, opened, target } = j.data
    text('counts', '区域 ' + visited.length + '/4　地标 ' + found.length + '/8　邮票 ' + opened.length +
      '/4　明信片 ' + j.data.cards.length + '/4')
    el('unmark').hidden = !target
    text('pasture-route', '牧场指路 · ' + j.data.pasture.length + '/2')
    const down = w.position.z < -120 && !easternZone(w.position.x, w.position.z) && !nextStation(j.data.snow)
    text('snow-route', (down ? '东坡返程' : '雪山指路') + ' · ' + j.data.snow.length + '/3')
    el('snow-route').setAttribute('aria-pressed', String(alpineTarget(target)))
    el('pasture-route').setAttribute('aria-pressed', String(isPastureTarget(target)))
    const spot = destination(target)
    for (const district of districts) {
      const item = books[district]
      const count = item.stops.filter(key => j.data.eastern.includes(key)).length
      const returning = district === 'coast' && eastReturn()
      const route = el(district + '-route')
      text(route.id, (returning ? '湖岸返程' : item.name) + ' · ' + count + '/3')
      route.setAttribute('aria-pressed', String(spot ? districtOf(spot) === district : district === 'coast' && backToLake(target)))
    }
    const tip = target ? '目的地 · ' + Math.round(distance(w.position, target)) + ' 米　点击其他位置可更换' :
      '点击地图标记目的地 · 拖动平移 · 滚轮或双指缩放'
    const albumTip = j.data.cards.length === regionIds.length ? '四时留影 · 点击明信片放大或缩小' :
      j.data.cards.length ? '选择地区，点击已收录的明信片放大或缩小' : '选择地区，查看邮票和重访线索'
    const instructions = spot ?
      (districtOf(spot) === 'blossom' ? '沿花径步行过红桥 · 三站落地收信' : '沿海岸抵达灯塔 · 三站落地收信') :
      backToLake(target) ? '向西沿滨海道路返回白石岬附近' : returning(target) ? '顺东坡下山 · 从溪源回到风车草原' :
      alpineTarget(target) ? '沿红白雪标前进 · 在三处缓坡落地留足迹' :
      isPastureTarget(target) ? '沿金色虚线驾驶 · 羊群和山脊均需落地' : tip
    text('map-tip', j.temporary ? temporary : el('album').hidden ? instructions : albumTip)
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
    if (!album) isPastureTarget(j.data.target) || alpineTarget(j.data.target) || touring(j.data.target) ? map.showTrail() : map.center()
  }
  el('locate').onclick = () => map.center(true)
  el('pasture-route').onclick = () => {
    j.mark(nextStop(j.data.pasture))
    if (d.mode === 3) view(4)
    info()
    map.showTrail()
  }
  el('snow-route').onclick = () => {
    const next = nextStation(j.data.snow)
    j.mark(next ? stations[next] : w.position.z < -120 && !easternZone(w.position.x, w.position.z) ? descentEnd : stations.summit)
    if (d.mode === 3 || d.ridge) view(4)
    info()
    map.showTrail()
  }
  el('ridge-view').onclick = () => {
    if (d.mode !== 4) view(4)
    d.toggleRidge()
  }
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
  function whistle(note:string, delay=0) {
    const hz=note==='高' ? 784 : 523
    sound.tone(hz*.89,hz,.2,.55,'sine',delay)
    sound.tone(hz*2,hz*2,.05,.48,'sine',delay+.035)
  }
  function answer(note:'高'|'低') {
    if(!j.active || d.mode===3 || el('hud').hidden) return
    const result=j.sky.echo(note)
    if(!result) return
    whistle(note)
    if(result==='retry') announce('再听一次 · 从头回应',1.4)
    if(result==='match') announce('它听懂了你的笛声',1.6)
    if(result==='retry' && isSinger(j.sky.near)) [...songs[j.sky.near].tune].forEach((n,i)=>whistle(n,.45+i*.36))
  }
  el('sky-low').onclick=()=>answer('低')
  el('sky-high').onclick=()=>answer('高')
  const air = cloudUI(j,d,sound,()=>show(true),close,()=>{ if(d.mode===3||d.ridge)view(4) },announce)
  function open() {
    if(w.platform && d.mode!==3) return air.act()
    if (j.canSignal(w)) {
      if (j.flash(w)) {
        sound.tone(698, 698, .13, .65)
        sound.tone(930, 929, .12, .74, 'sine', .54)
        announce('灯塔发出灯号 · 留意海上的白帆', 2.4)
      }
      return
    }
    if (!j.canOpen(w) && d.mode !== 3) {
      const call = j.sky.call(w, j.revisit.hour)
      if (call === 'bell') {
        j.data.sky.route=3
        j.save()
        announce('回音屿 · 古钟苏醒',3)
        for(const [i,hz] of [196,294,392,587,784].entries()) sound.tone(hz,hz,.18,4,'sine',i*.31)
      } else if (isSinger(call)) {
        Array.from(songs[call].tune).forEach((n,i)=>whistle(n,i*.36))
      } else if (call === 'whale') {
        view(4)
        sound.tone(143, 57, .28, 4.6)
        sound.tone(213, 109, .13, 5, 'sine', 1.3)
      } else if (call === 'luna') sound.tone(740, 988, .15, 1.5)
      return
    }
    if (!j.open(w)) return
    el('unlock').hidden = el('condition').hidden = el('bells').hidden = true
    sound.tone(660, 660, 0.18, 1.5)
    sound.tone(990, 990, 0.13, 1.6, 'sine', 0.14)
    if (j.newCard) return deliver()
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
  function condition(id: Region) {
    const card = cards[id]
    const r = j.revisit
    if (r.watching === id) return '正在留影 · ' + Math.max(.1, watchSeconds - r.elapsed).toFixed(1) + ' 秒'
    if (card.hour !== r.hour && !r.grace) return hours[card.hour] + '再来 · ' + card.title
    if (distance(w.position, card) > (id === 'forest' ? bellRange : range)) {
      const needed = id === 'forest' ? '落地开箱' : id === 'lake' ? '12～30 米悬停' : '停步两秒'
      return bearing(card) + ' · ' + needed
    }
    if (id === 'lake') return '离地 12～30 米，悬停两秒'
    if (w.flight.stage !== 'ground') return '请先在附近空地降落'
    if (id === 'forest') return r.grace ? '萤火将熄 · ' + Math.ceil(r.grace) + ' 秒' : '萤火之门 · 开启木箱'
    return '停步两秒，收录明信片'
  }
  entry()
  return {
    get paused() { return book.open },
    key(e: KeyboardEvent) {
      if (e.code === 'KeyI' && j.active) {
        if(!e.repeat)book.open && !el('cloud-page').hidden ? close() : air.open()
        return true
      }
      if (e.code === 'KeyN' && j.active) {
        if (!e.repeat) {
          if (book.open && !el('guide').hidden) close()
          else guide(j.sky.near)
        }
        return true
      }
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
      if(j.active && j.clouds.puzzle && d.mode!==3 && /^Digit[123]$/.test(e.code)){
        if(!e.repeat) air.insert(Number(e.code.at(-1))-1)
        return true
      }
      if (j.active && j.sky.listening && (e.code === 'KeyZ'||e.code === 'KeyX')) {
        if (!e.repeat) answer(e.code==='KeyZ'?'低':'高')
        return true
      }
      if (e.code === 'KeyJ' && j.active) {
        if (!e.repeat && (d.canFrameRidge || d.ridge)) el('ridge-view').click()
        else if (!e.repeat) announce('请先到路线取景点 · 地图可指路')
        return true
      }
      if (e.code === 'KeyB' && !e.repeat && !el('hud').hidden) open()
      return e.code === 'KeyB'
    },
    update(dt: number) {
      if (!j.active) return
      w.clouds = j.data.clouds
      const events = j.update(w, dt,env.weather)
      air.update(dt)
      const sky = j.sky
      const encounter = d.mode === 3 ? undefined : sky.step(w, j.revisit.hour, dt, j.data.sky,env.weather)
      if (encounter) {
        j.save()
        if (encounter === 'gate') {
          if(!j.data.target || islandTarget(j.data.target)) j.mark(island)
          events.push('云层散开了 · 回音屿就在西边')
          whistle('低')
          whistle('高',.3)
        } else if (encounter !== 'seen') {
          if (encounter==='pip' && (!j.data.target || habitat(j.data.target)==='pip')) {
            j.mark(gate)
            events.push('向西飞过金环')
          }
          events.push(species[encounter].name + (encounter === 'whale' ? ' · 鲸歌已记入图鉴' : '加入了旅程'))
          const note = isSinger(encounter) ? 523 : { wool: 440, fin: 587, luna: 784, whale: 146 }[encounter]
          for (const [i, scale] of [1, 1.5, 2].entries()) sound.tone(note * scale, note * scale, .12, 1.7, 'sine', .17 * i)
        }
      }
      el('sky-duet').hidden = !sky.listening || d.mode===3
      if(sky.listening && isSinger(sky.near)) {
        const tune=songs[sky.near].tune
        text('sky-score',[...tune].map((n,i)=> (i<sky.reply.length?'✓':i===sky.reply.length?'›':'')+n).join('  '))
      }
      const skyTip = d.mode === 3 ? '' : j.clouds.hint || sky.hint
      text('sky-hint', skyTip || '天空图鉴 · ' + Object.keys(j.data.sky.met).length + '/12')
      deliver()
      if (j.celebration && !el('hud').hidden) celebrate()
      const arrival = regionIds.find((id) => events.includes(id))
      if (arrival) {
        text('region', regions[arrival].name)
        region = 2
      }
      region -= dt
      el('region').hidden = region <= 0 || el('hud').hidden
      const messages = events.filter((value) => value !== arrival)
      if (messages.includes('海上的白帆回了灯号')) {
        sound.tone(294, 291, .16, 1.49, 'triangle')
        sound.tone(440, 437, .1, 1.23, 'sine', .23)
      }
      if (messages.length) announce(messages.join(' · '))
      notice -= dt
      if (notice <= 0 || el('hud').hidden) {
        pending = undefined
        el('discovery').hidden = true
      }
      const outside = !inside(w.position)
      const back = outside ? wayHome(w.position) : null
      const target = back ?? j.data.target
      el('course').hidden = !target
      if (target) {
        if (!back && (isPastureTarget(target) || alpineTarget(target) || touring(target))) {
          const point = w.flight.airborne ? target : pastureRoute(w.position, target)[0]
          const station = stationTarget(target)
          const site = destination(target)
          const name = point !== target ? '下一路口' : site ? places[site].name :
            backToLake(target) ? '白石岬' : station ? stations[station].name :
            returning(target) ? '溪源' : isCrestTarget(target) ? '山脊' : '羊群'
          const land = w.flight.airborne && !returning(target) && !backToLake(target) && distance(w.position, target) < 14
          text('course', name + ' · ' + (land ? site === 'crimson' ? '从桥头步行上桥' : '请在空地降落' : bearing(point)))
        } else {
          const animal = habitat(target)
          const cloud=routeAt(target)
          const route=cloud ? (visible(j.data.clouds,cloud)?havens[cloud].name:names[cloud]) : islandTarget(target) ? target.x===gate.x ? '风环 · 10 米以上' : '回音屿' : ''
          text('course', (back ? '返回' + back.name : route || (animal ? species[animal].place : '目的地')) + ' · ' + bearing(target))
        }
      }
      const frame = d.canFrameRidge
      el('ridge-view').hidden = !frame && !d.ridge
      if (frame || d.ridge) text('ridge-view', (d.ridge ? '回到跟随' : frame === 'flock' ? '羊群近景' :
        frame === 'isle' ? w.airfield!.name+'全景' : frame === 'crest' || !frame ? '山脊远眺' :
        (frame in places ? places[frame as keyof typeof places].name :
          stations[frame as keyof typeof stations].name) + '取景') + keyHint)
      const nearby = j.nearby(w)
      const moment = j.revisit.near
      el('condition').hidden = !moment || !!nearby
      if (moment && !nearby) text('condition', condition(moment))
      const beacon = j.canSignal(w)
      const call = d.mode !== 3 && (w.platform ? j.clouds.action : sky.action)
      const action = beacon ? '发送灯号' : j.canOpen(w) ? '开启' : call || '开启'
      text('action-label', action)
      if (el('unlock').ariaLabel !== action) el('unlock').ariaLabel = action
      el('unlock').hidden = beacon ? j.signal > 0 : !call && !j.canOpen(w)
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
