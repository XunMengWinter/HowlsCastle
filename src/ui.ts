import { Director } from './camera'
import { Atmos } from './sky'
import { Soundscape } from './sound'
const paths: Record<string, string> = {
  cycle: '<path d="M4 9a8.5 8.5 0 0 1 15-3l2 3m0-5v5h-5M20 15a8.5 8.5 0 0 1-15 3l-2-3m0 5v-5h5"/>',
  sun: '<circle cx="12" cy="12" r="4.6"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4.2 4.2l2.1 2.1m11.4 11.4 2.1 2.1m0-15.6-2.1 2.1M6.3 17.7l-2.1 2.1"/>',
  dawn: '<path d="M2 16h20M5 20h14M7 16a5 5 0 0 1 10 0M2 9l2 2m16 0 2-2M12 8V2l-3 3m3-3 3 3"/>',
  dusk: '<path d="M2 16h20M5 20h14M7 16a5 5 0 0 1 10 0M2 9l2 2m16 0 2-2M12 2v6L9 5m3 3 3-3"/>',
  moon: '<path d="M21 14A9 9 0 0 1 10 3 9.2 9.2 0 1 0 21 14ZM17 3v5m-2.5-2.5h5"/>',
  cloud: '<path d="M7 19a5 5 0 1 1 0-10 6 6 0 0 1 11.7 1A4.5 4.5 0 0 1 18 19Z"/>',
  rain: '<path d="M5 15A4.5 4.5 0 0 1 7 6.5a6 6 0 0 1 11.7 1A4 4 0 0 1 20 15M9 14l-1 4m5-1-1 4m5-7-1 4"/>',
  fog: '<path d="M4 6h13M2 10h20M5 14h15M2 18h14"/>',
  camera:
    '<path d="M3 7h4l2-3h6l2 3h4a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13" r="4"/>',
  gear: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3"/>',
  film: '<rect x="2" y="5" width="14" height="14" rx="3"/><path d="M16 10l6-4v12l-6-4"/>',
  fly: '<path d="M21 3 3 10l8 3 3 8Z"/>',
  up: '<path d="m6 15 6-6 6 6"/>',
  yes: '<path d="m4 12 6 6L21 6"/>',
  pause: '<path stroke-width="4" d="M8 5v14M16 5v14"/>',
  play: '<path d="M6 4v16l13-8Z" fill="currentColor"/>',
  mute: '<path d="M3 9h4l5-4v14l-5-4H3ZM16 9l6 6m0-6-6 6"/>',
  sound: '<path d="M3 9h4l5-4v14l-5-4H3ZM16 9q3 3 0 6m3-9q6 6 0 12"/>',
  full: '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  exit: '<path d="M9 4v5H4m11-5v5h5m0 6h-5v5M4 15h5v5"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9 9c0-4 7-4 6 0 0 2-3 2-3 5m0 3v.1"/>',
  close: '<path d="m5 5 14 14M5 19 19 5"/>',
  eye: '<path d="M1.5 12Q12-4 22.5 12 12 28 1.5 12Z"/><circle cx="12" cy="12" r="3.2"/>',
}
const icon = (name: string) => '<svg aria-hidden="true" viewBox="0 0 24 24">' + paths[name] + '</svg>'
const $ = (id: string) => document.getElementById(id)!
export function interfaceUI(d: Director, e: Atmos, sound: Soundscape) {
  const w = d.walker,
    help = document.querySelector('dialog')!
  let timer = 0
  function toast(text: string) {
    $('toast').textContent = text
    $('toast').hidden = false
    clearTimeout(timer)
    timer = window.setTimeout(() => ($('toast').hidden = true), 2800)
  }
  function close() {
    document.querySelectorAll<HTMLElement>('.options').forEach((m) => {
      m.hidden = true
      m.previousElementSibling?.setAttribute('aria-expanded', 'false')
    })
  }
  const touch = matchMedia('(pointer:coarse)').matches
  const menus = [
    [
      ['dawn', '清晨'],
      ['sun', '午后'],
      ['dusk', '黄昏'],
      ['moon', '星夜'],
      ['cycle', '流转'],
    ],
    [
      ['cloud', '晴朗'],
      ['rain', '细雨'],
      ['fog', '薄雾'],
    ],
    [
      ['camera', '环绕视角'],
      ['gear', '机械特写'],
      ['film', '电影视角'],
      ['fly', '自由探索'],
    ],
  ]
  let auto = false,
    elapsed = 0
  function view(i: number) {
    close()
    d.switchTo(i)
    refresh()
    if (i === 3)
      toast(touch ? '拖动环顾 · 方向键飞行 · 罗盘返回' : '拖动环顾 · WASD 飞行 · Q / E 升降 · R 返回')
    $('pad').hidden = !touch || i !== 3
    $('compass').style.bottom = i === 3 && touch ? '229px' : ''
  }
  menus.forEach((opts, i) => {
    const wrap = document.createElement('div')
    wrap.className = 'select'
    const button = document.createElement('button'),
      panel = document.createElement('div')
    panel.className = 'options'
    panel.hidden = true
    button.setAttribute('aria-expanded', 'false')
    wrap.append(button, panel)
    $('selectors').append(wrap)
    button.onclick = () => {
      const show = panel.hidden
      close()
      panel.hidden = !show
      button.setAttribute('aria-expanded', String(show))
    }
    opts.forEach(([symbol, text], j) => {
      const b = document.createElement('button')
      b.innerHTML = icon(symbol) + text
      b.onclick = () => {
        if (i === 0) {
          auto = j === 4
          elapsed = 0
          if (!auto) e.time = j
          else toast('昼夜流转已开启 · 每 25 秒切换时段')
        } else if (i === 1) e.weather = j
        else view(j)
        close()
        refresh()
      }
      panel.append(b)
    })
  })
  function refresh() {
    const ids = [auto ? 4 : e.time, e.weather, d.mode]
    document.querySelectorAll('.select').forEach((wrap, i) => {
      const [symbol, text] = menus[i][ids[i]]
      wrap.firstElementChild!.innerHTML = icon(symbol) + text + icon('up')
      wrap.querySelectorAll('.options button').forEach((b, j) => {
        const [s, t] = menus[i][j]
        b.classList.toggle('selected', ids[i] === j)
        b.innerHTML = icon(s) + t + (ids[i] === j ? icon('yes') : '')
      })
    })
    $('walk').innerHTML = w.moving ? icon('pause') + '暂停行走' : icon('play') + '继续行走'
  }
  $('walk').onclick = () => {
    w.moving = !w.moving
    refresh()
  }
  $('compass').onclick = () => view(0)
  $('audio').innerHTML = icon('mute')
  $('audio').onclick = () => {
    const on = sound.toggle()
    $('audio').innerHTML = icon(on ? 'sound' : 'mute')
    $('audio').ariaLabel = on ? '关闭声音' : '开启声音'
    $('audio').title = $('audio').ariaLabel + ' M'
  }
  $('full').innerHTML = icon('full')
  $('full').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      toast('当前浏览器不支持全屏')
    }
  }
  document.onfullscreenchange = () => {
    $('full').innerHTML = icon(document.fullscreenElement ? 'exit' : 'full')
    $('full').ariaLabel = document.fullscreenElement ? '退出全屏' : '全屏'
    $('full').title = $('full').ariaLabel + ' F'
  }
  $('help').innerHTML = icon('help')
  $('help').onclick = () => {
    d.keys.clear()
    help.showModal()
  }
  $('close').innerHTML = icon('close')
  $('close').onclick = () => help.close()
  help.onclick = (e) => {
    if (e.target === help) help.close()
  }
  $('hide').innerHTML = icon('eye')
  $('hide').onclick = () => {
    close()
    const hide = ($('hud').hidden = !$('hud').hidden)
    $('hide').classList.toggle('quiet', hide)
    $('hide').ariaLabel = hide ? '显示界面' : '隐藏界面'
    if (hide) toast(touch ? '轻触右下角恢复界面' : '按 H 恢复界面')
  }
  for (const btn of document.querySelectorAll<HTMLElement>('[data-key]')) {
    btn.onpointerdown = (e) => {
      btn.setPointerCapture(e.pointerId)
      d.keys.add(btn.dataset.key!)
    }
    btn.onpointerup = btn.onpointercancel = () => d.keys.delete(btn.dataset.key!)
  }
  document.addEventListener('pointerdown', (e) => {
    if (!(e.target as HTMLElement).closest('.select')) close()
  })
  window.onkeydown = (ev) => {
    if (help.open || ev.metaKey || ev.ctrlKey || ev.altKey) return
    const k = ev.code
    if (k === 'Space') ev.preventDefault()
    if (ev.repeat) return
    d.keys.add(k)
    if (k === 'Space') $('walk').click()
    if (k === 'KeyC') view((d.mode + 1) % 4)
    if (k === 'KeyR') view(0)
    if (k === 'KeyM') $('audio').click()
    if (k === 'KeyF') $('full').click()
    if (k === 'KeyH' || (k === 'Escape' && $('hud').hidden)) $('hide').click()
    if (k === 'Escape') close()
    if (k === 'KeyS' && d.mode !== 3) {
      w.moving = false
      refresh()
    }
    if (k === 'KeyW' && d.mode !== 3) {
      w.moving = true
      refresh()
    }
  }
  window.onkeyup = (ev) => d.keys.delete(ev.code)
  refresh()
  return (dt: number) => {
    if (auto && (elapsed += dt) >= 25) {
      elapsed -= 25
      e.time = (e.time + 1) % 4
    }
    $('dial').setAttribute('transform', 'rotate(' + (-d.angle * 180) / Math.PI + ')')
  }
}
