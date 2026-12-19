import type { Vector3 } from 'three'
import type { Atmos } from '../sky'
import type { Soundscape } from '../sound'
import type { Journey, SceneProgress } from '../journey'
import { hours, Revisit } from '../revisit'
import { icon } from '../ui'
import { CruiseCamera } from './camera'
import { CruiseBookmark, outfits, type Outfit } from './bookmark'
import { CruiseShow } from './show'
import { Pilot } from './pilot'
import { routeCard } from './chart'
import { chapters, destinations } from './route'
import './player.css'

const el = (id: string) => document.getElementById(id)!
const button = (name: string) => el('cruise-' + name) as HTMLButtonElement

export function cruisePlayer(env: Atmos, sound: Soundscape, journey: Journey, clear: () => void) {
  const panel = el('cruise'),
    bar = el('cruise-bar')
  const map = el('cruise-map') as HTMLDialogElement
  const rig = new CruiseCamera(),
    daylight = new Revisit()
  const memory = new CruiseBookmark()
  const show = new CruiseShow()
  let outfit: Outfit = 'saved'
  const home = () => show.appearance(outfit === 'saved' && !journey.exists ? 'spring' : outfit, journey.data.home)
  function outfitLabel() {
    const labels = {
      saved: journey.data.home.built ? '我的家园' : journey.exists ? '原貌' : '春日花信',
      spring: '春日花信',
      autumn: '秋夜灯会',
      plain: '原貌',
    }
    button('home').textContent = '外观 · ' + labels[outfit]
  }
  button('home').onclick = () => {
    do {
      outfit = outfits[(outfits.indexOf(outfit) + 1) % outfits.length]
    } while (
      (outfit === 'plain' && journey.exists && !journey.data.home.built) ||
      (outfit === 'spring' && !journey.exists)
    )
    outfitLabel()
    repaint = true
    save()
  }
  let pilot = new Pilot(),
    sinceSave = 0
  let backup: Atmos | undefined
  let stopped = false,
    timer = 0,
    shown = '',
    repaint = false
  const active = () => !!backup
  const paused = () => stopped || map.open || document.hidden
  const photographing = () => document.body.classList.contains('taking-photo')

  // Only visual state is shared with the landscape. The pilot cannot access
  // storage, issue rewards, consume the user's target or advance its clock.
  const scenery: SceneProgress = {
    get active() {
      return active() || journey.active
    },
    get cruising() {
      return active()
    },
    get data() {
      return journey.data
    },
    get signal() {
      return active() ? pilot.signal : journey.signal
    },
    get nightBox() {
      return active() ? env.night > 0.5 : journey.nightBox
    },
    get revisit() {
      return active() ? daylight : journey.revisit
    },
  }
  function save() {
    if (!active()) return
    memory.save(pilot, rig.follow, outfit)
    sinceSave = 0
  }
  function wake() {
    if (!active()) return
    // Pausing from a hidden HUD may suspend rendering before the next frame.
    if (panel.classList.contains('quiet')) updateInfo()
    panel.classList.remove('quiet')
    clearTimeout(timer)
    if (!paused()) timer = window.setTimeout(() => panel.classList.add('quiet'), 3800)
  }
  function toggleBar() {
    if (panel.classList.contains('quiet')) wake()
    else {
      clearTimeout(timer)
      panel.classList.add('quiet')
    }
  }
  function syncAudio() {
    if (sound.enabled && sound.ctx && !photographing()) {
      if (active() && paused()) void sound.ctx.suspend()
      else void sound.ctx.resume()
    }
    const b = button('audio')
    b.innerHTML = icon(sound.enabled ? 'sound' : 'mute')
    b.ariaLabel = sound.enabled ? '关闭声音' : '开启声音'
    b.title = b.ariaLabel + ' V'
  }
  function updateInfo() {
    const stage = pilot.actor.flight.stage
    const mode =
      stage === 'ground'
        ? '步行'
        : stage === 'fly'
          ? '飞行'
          : stage === 'prepare' || stage === 'takeoff'
            ? '起飞'
            : '降落'
    const id = pilot.laps + '/' + pilot.chapter + '/' + mode + '/' + pilot.hour + '/' + pilot.highlight
    if (id !== shown) {
      shown = id
      const chapter = chapters[pilot.chapter]
      el('cruise-place').textContent = pilot.highlight === 'whale' ? '云海巨鲸' : chapter.name
      el('cruise-summary').textContent = hours[pilot.hour] + ' · ' + mode + ' · 第 ' + (pilot.laps + 1) + ' 圈'
      el('cruise-number').textContent = String(pilot.chapter + 1).padStart(2, '0')
      el('cruise-detail').textContent = chapter.detail
    }
    el('cruise-progress').style.transform = 'scaleX(' + pilot.progress + ')'
  }
  function pause(value: boolean) {
    stopped = value
    if (stopped) save()
    const b = button('play')
    b.innerHTML = icon(stopped ? 'play' : 'pause')
    b.ariaLabel = stopped ? '继续巡航' : '暂停巡航'
    b.title = b.ariaLabel + ' P'
    syncAudio()
    wake()
  }
  function selectView(follow: boolean) {
    if (stopped) rig.reset()
    rig.follow = follow
    button('look').innerHTML = icon(follow ? 'wings' : 'film')
    button('look').title = follow ? '切换为运镜 C' : '切换为跟随 C'
    button('look').setAttribute('aria-pressed', String(follow))
    repaint = true
    wake()
  }
  function enter() {
    if (active() || document.querySelector('dialog[open]') || photographing()) return
    clear()
    backup = { ...env }
    const saved = memory.load()
    pilot = saved.pilot
    outfit = saved.outfit ?? 'saved'
    outfitLabel()
    sinceSave = 0
    rig.reset()
    shown = ''
    panel.hidden = false
    document.body.classList.add('in-cruise')
    panel.focus({ preventScroll: true })
    pause(false)
    selectView(saved.follow)
    updateInfo()
  }
  function leave() {
    if (!backup) return
    save()
    Object.assign(env, backup)
    backup = undefined
    clearTimeout(timer)
    if (map.open) map.close()
    panel.hidden = true
    document.body.classList.remove('in-cruise')
    syncAudio()
    clear()
  }
  function chart() {
    if (map.open) {
      map.close()
      return
    }
    save()
    el('cruise-card').innerHTML = routeCard(pilot)
    const list = el('cruise-index')
    list.innerHTML = chapters
      .map(({ name }, i) => {
        const stops = destinations[i]
        const links = stops.list
          .map((stop) => '<button data-jump="' + stop.index + '">' + stop.name + '</button>')
          .join('')
        return (
          '<li' +
          (i === pilot.chapter ? ' aria-current="step"' : '') +
          '><button class="district" data-jump="' +
          stops.main.index +
          '"><b>' +
          String(i + 1).padStart(2, '0') +
          '</b>' +
          name +
          '</button><span>' +
          links +
          '</span></li>'
        )
      })
      .join('')
    el('cruise-memory').textContent = memory.temporary ? '仅在本页记住进度' : '已记住位置，下次从这里继续'
    map.showModal()
    const current = list.children[pilot.chapter] as HTMLElement
    list.scrollTop = current.offsetTop - (list.clientHeight - current.clientHeight) / 2
    syncAudio()
    wake()
  }
  function jump(index: number) {
    const follow = rig.follow
    pilot = Pilot.at(index, pilot.laps)
    shown = ''
    rig.reset()
    selectView(follow)
    updateInfo()
    map.close()
    pause(false)
    save()
    panel.focus({ preventScroll: true })
  }
  map.onclose = () => {
    if (active()) {
      syncAudio()
      wake()
    }
  }
  map.onclick = (e) => {
    const dest = (e.target as Element).closest('[data-jump]')
    if (dest) return jump(Number(dest.getAttribute('data-jump')))
    const r = map.getBoundingClientRect()
    if (e.target === map && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom))
      map.close()
  }
  button('resume').onclick = () => map.close()
  button('start').onclick = enter
  button('close').onclick = leave
  button('play').onclick = () => pause(!stopped)
  button('route').onclick = chart
  button('look').onclick = () => {
    selectView(!rig.follow)
    save()
  }
  button('photo').innerHTML = icon('camera')
  button('photo').onclick = () => el('photo-open').click()
  button('full').innerHTML = icon('full')
  button('full').onclick = () => el('full').click()
  button('audio').onclick = () => {
    el('audio').click()
    syncAudio()
  }
  document.addEventListener('fullscreenchange', () => {
    button('full').innerHTML = icon(document.fullscreenElement ? 'exit' : 'full')
  })
  panel.onpointermove = panel.onpointerdown = wake
  panel.addEventListener('focusin', wake)
  bar.onclick = wake
  window.addEventListener('pagehide', save)
  document.addEventListener('visibilitychange', () => {
    if (active()) {
      if (document.hidden) save()
      syncAudio()
    }
  })
  window.addEventListener(
    'keydown',
    (e) => {
      if (!active() || e.metaKey || e.ctrlKey || e.altKey || photographing() || e.code === 'KeyK') return
      e.stopImmediatePropagation()
      if (e.code === 'Tab') {
        wake()
        return
      }
      if ((e.code === 'Enter' || (map.open && e.code === 'Space')) && e.target instanceof HTMLButtonElement) return
      e.preventDefault()
      if (e.repeat) return
      if (map.open) {
        const dest = e.target instanceof Element && e.target.closest('[data-jump]')
        if (dest && (e.code === 'Enter' || e.code === 'Space')) return jump(Number(dest.getAttribute('data-jump')))
        if (['KeyM', 'Escape', 'KeyT'].includes(e.code)) map.close()
        return
      }
      if (e.code === 'KeyT' || e.code === 'Escape') return leave()
      if (e.code === 'KeyH') return toggleBar()
      wake()
      if (e.code === 'Space' || e.code === 'KeyP') pause(!stopped)
      if (e.code === 'KeyM') chart()
      if (e.code === 'KeyC') button('look').click()
      if (e.code === 'KeyV') button('audio').click()
      if (e.code === 'KeyF') button('full').click()
    },
    true,
  )

  function step(dt: number, aspect: number, land: (p: Vector3) => void) {
    const last = pilot.signal,
      before = pilot.waiting
    pilot.step(dt, land)
    sinceSave += dt
    if (sinceSave >= 1) save()
    if (!last && pilot.signal) {
      sound.tone(698, 698, 0.13, 0.65)
      sound.tone(930, 929, 0.12, 0.74, 'sine', 0.54)
    }
    if (last > 3.2 && pilot.signal <= 3.2) {
      sound.tone(294, 291, 0.16, 1.49, 'triangle')
      sound.tone(440, 437, 0.1, 1.23, 'sine', 0.23)
    }
    if (pilot.highlight && before < 1 && pilot.waiting >= 1) {
      if (pilot.highlight === 'whale') {
        sound.tone(143, 57, 0.28, 4.6)
        sound.tone(213, 109, 0.13, 5, 'sine', 1.3)
      } else {
        const hz = { echo: 196, wind: 330, ice: 523, stars: 392, flame: 440 }[pilot.highlight]
        for (const [i, k] of [1, 1.5, 2, 3].entries()) sound.tone(hz * k, hz * k, 0.11, 2.6, 'sine', i * 0.28)
      }
    }
    env.time = daylight.hour = pilot.hour
    env.weather = pilot.weather
    rig.update(pilot, aspect, dt)
    show.update(pilot, home(), dt)
    if (!panel.classList.contains('quiet')) updateInfo()
    repaint = false
  }
  return {
    enter,
    step,
    scenery,
    show,
    get home() {
      return home()
    },
    rig,
    get pilot() {
      return pilot
    },
    get active() {
      return active()
    },
    get paused() {
      return paused()
    },
    get dirty() {
      return repaint
    },
  }
}
