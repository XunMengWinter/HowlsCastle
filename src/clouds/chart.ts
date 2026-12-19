import type { Journey } from '../journey'
import type { Director } from '../camera'
import type { Soundscape } from '../sound'
import {
  ids,
  havens,
  advice,
  paths,
  complete,
  available,
  visible,
  names,
  next,
  relics,
  routeAt,
  type Haven,
} from './routes'
import './chart.css'

const el = (id: string) => document.getElementById(id)!
const engravings = {
  wind: `<path fill="#f2ce90" d="M-18 0l6-38h20L15 0Z"/><path fill="#aa4933" d="M-18-37L-2-59 14-37Z"/>
    <g transform="translate(-3 -34) rotate(21)">${[0, 90, 180, 270].map((a) => `<path transform="rotate(${a})" fill="#fff5c9" d="M-2 1V-31h9L2 1Z"/>`).join('')}</g>
    <path fill="#c57839" d="M13-7h36l-6 8H24Z"/><path fill="#ffeec4" d="M30-10V-35L47-10ZM27-10H16l11-19Z"/>`,
  ice: `<path fill="#b4faff" d="M-30 0L-47-37-22-32-7-4-14-51 0-68 15-46 9-15 24-39 39-41 29 0Z"/>
    <path fill="#4884ad" d="M-30 0L-47-37-17 0ZM0 0V-68L15-46 9 0ZM11 0L39-41 29 0Z"/>
    <path fill="#e0faff" d="M-15 0L-30-24-14-20 0-5 6-31 12-17 28-21 14 0Z"/>`,
  flame: `<path fill="#d45b32" d="M-14 0v-48h28V0Z"/><path fill="#ffe184" d="M-7 0v-39H7V0Z"/>
    ${[0, 1, 2].map((i) => `<path transform="translate(0 ${-15 - i * 17}) scale(${1 - i * 0.13})" fill="#272c44" stroke="#e6b269" d="M-31 0Q-12 1 0-21Q12 1 31 0L20 6H-20Z"/>`).join('')}
    ${[-37, 31, 43].map((x, i) => `<ellipse cx="${x}" cy="${-33 + i * 9}" rx="5" ry="7" fill="#ffb354"/>`).join('')}`,
  stars: `<path d="M-36 0v-33m12 33v-40M24 0v-40M36 0v-33" stroke="#c8bdb8" stroke-width="6"/>
    <g transform="translate(0 -34)" fill="none" stroke="#ffdf87" stroke-width="2"><circle r="28"/><ellipse rx="35" ry="12" transform="rotate(36)"/><ellipse rx="11" ry="31" transform="rotate(32)"/></g>
    <path fill="#fff3c7" d="M0-57L5-39 17-34 5-30 0-11-5-30-18-34-5-39Z"/>`,
}
function sketch(id: Haven) {
  return `<svg viewBox="-62 -75 124 112" aria-hidden="true">
    <path fill="#273e56" d="M-52 0L-27 21-12 17 3 34 13 22 24 24 52 0Z"/>
    <path fill="#57778a" d="M-46 2L-19 15-22 4 6 32 0 5 15 21 31 1Z"/>
    <ellipse rx="53" ry="8" fill="${havens[id].colour}"/>${engravings[id]}
    <path stroke="#fff3cd" stroke-width="1.6" d="M-57 9h30m44 3h39m-27 6h12" opacity=".8"/></svg>`
}
export function cloudUI(
  j: Journey,
  d: Director,
  sound: Soundscape,
  show: () => void,
  close: () => void,
  follow: () => void,
  announce: (s: string, t?: number) => void,
) {
  const w = d.walker
  let selected: Haven = 'wind'
  const buttons = ids.map((id) => {
    const button = document.createElement('button')
    button.id = 'cloud-' + id
    button.innerHTML = sketch(id) + '<span></span>'
    button.onclick = () => select(id)
    el('cloud-atlas').append(button)
    return button
  })
  function select(id: Haven) {
    selected = id
    const c = j.data.clouds,
      h = havens[id],
      found = visible(c, id)
    buttons.forEach((b, i) => {
      const k = ids[i]
      b.classList.toggle('lost', !visible(c, k))
      b.setAttribute('aria-pressed', String(k === id))
      b.querySelector('span')!.textContent = (complete(c, k) ? '✓ ' : '') + (visible(c, k) ? havens[k].name : names[k])
    })
    el('cloud-title').textContent = found ? h.name : names[id]
    el('cloud-stage').textContent = complete(c, id)
      ? h.seal + ' · 已收录'
      : c.landed.includes(id)
        ? '已登岛 · 寻找' + h.seal
        : found
          ? '已显现 · 等待降落'
          : available(c, id)
            ? '航标 ' + c.passed[id] + ' / ' + paths[id].length
            : '航线未显现'
    el('cloud-clue').textContent = advice(c, id)
    const buddy = { wind: '', ice: '雪尾狐', flame: '晚霞锦鲤', stars: '星河鳐' }[id]
    el('map-tip').textContent = j.temporary
      ? '本次旅程仅在当前页面保留'
      : buddy && !found && available(c, id)
        ? '若已结识' + buddy + '，召回它一起飞，它会在前面领路。'
        : '点岛屿查看线索 · 指路会更换目的地'
    const mark = available(c, id) ? id : ids.find((k) => !complete(c, k))!
    el('cloud-go').textContent = '指路 · ' + (visible(c, mark) ? havens[mark].name : names[mark])
    el('cloud-go').onclick = () => {
      j.mark(next(c, mark))
      follow()
      close()
    }
    el('cloud-seals').innerHTML = ids
      .map((key) => `<span class="${complete(c, key) ? 'lit' : ''}">${havens[key].icon} ${havens[key].seal}</span>`)
      .join('')
  }
  function open() {
    show()
    const c = j.data.clouds
    for (const id of ['guide', 'chart', 'album', 'letters', 'souvenir']) el(id).hidden = true
    for (const id of ['album', 'map', 'letters', 'sky']) el(id + '-tab').setAttribute('aria-pressed', 'false')
    el('cloud-tab').setAttribute('aria-pressed', 'true')
    el('cloud-page').hidden = false
    el('counts').textContent =
      '云端秘境　登岛 ' + c.landed.length + '/4　遗物 ' + ids.filter((id) => complete(c, id)).length + '/4'

    select(
      routeAt(j.data.target) ??
        (w.platform && !complete(c, w.platform) ? w.platform : (ids.find((id) => !complete(c, id)) ?? selected)),
    )
  }
  el('cloud-tab').onclick = open
  function notify(value: string) {
    announce(value, 2.6)
    j.save()
    const done = j.data.clouds.crowned && w.platform === 'stars'
    for (let i = 0; i < (done ? 7 : 3); i++) {
      const hz = 330 * 2 ** ([0, 4, 7, 12, 16, 19, 24][i] / 12)
      sound.tone(hz, hz, 0.13, done ? 2.8 : 1.2, 'sine', i * 0.16)
    }
  }
  function insert(i: number) {
    const msg = j.clouds.insert(relics[i], j.data.clouds)
    if (msg) notify(msg)
  }
  relics.forEach((key, i) => {
    const b = document.createElement('button')
    b.innerHTML = havens[key].icon + ' ' + havens[key].seal + ' <kbd>' + (i + 1) + '</kbd>'
    b.onclick = () => insert(i)
    el('cloud-keys').append(b)
  })
  return {
    open,
    insert,
    act() {
      const result = j.clouds.activate(w, j.data.clouds, j.revisit.hour)
      if (result === 'chart') open()
      else if (result) notify(result)
    },
    update(dt: number) {
      const q = j.clouds,
        c = j.data.clouds,
        goal = routeAt(j.data.target),
        driving = d.mode !== 3
      if (driving) {
        const msg = q.step(w, c, j.revisit.hour, dt, j.data.target)
        if (msg) {
          if (goal && j.data.target && !w.platform) j.mark(next(c, goal))
          notify(msg)
        }
      }
      el('cloud-keys').hidden = !driving || !q.puzzle
      if (q.puzzle)
        el('cloud-code').textContent = q.pattern.map((k, i) => (i < q.inlaid ? '✓' : havens[k].icon)).join('　')
      const showGauge = driving && w.platform === 'flame' && !!q.action && !complete(c, 'flame')
      el('cloud-meter').hidden = !showGauge
      if (showGauge) el('cloud-light').style.left = 5 + 90 * q.level + '%'
    },
  }
}
