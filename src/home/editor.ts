import * as T from 'three'
import { clamp, cos, sin, v } from '../math'
import type { Journey } from '../journey'
import type { homeRig } from './decor'
import { complete, havens } from '../clouds/routes'
import { species } from '../skyfolk/encounters'
import { plate } from '../skyfolk/plates'
import {
  starter,
  canPlant,
  plant,
  press,
  water,
  invite,
  present,
  trees,
  trims,
  tokens,
  guestIds,
  seeds,
  seedIds,
  type Home,
} from './state'
import './editor.css'

const el = (id: string) => document.getElementById('home-' + id)!
const poses = [
  { label: '全景', focus: v(0, -0.34, 0), yaw: 2.55, pitch: 0.31, range: 40 },
  { label: '花圃', focus: v(-5.99, 3.16, 0), yaw: 3.04, pitch: 0.39, range: 13.8 },
  { label: '树下', focus: v(-0.15, 4.76, 5.43), yaw: 1.76, pitch: 0.29, range: 11.6 },
  { label: '鸟舍', focus: v(-0.15, 4.54, -5.43), yaw: -1.76, pitch: 0.29, range: 11.6 },
  { label: '前舱', focus: v(4.93, 3.91, 0.1), yaw: 0.67, pitch: 0.29, range: 12.4 },
]
const labels = ['一号', '二号', '三号']
const stamp = (fill: string, heart: string) =>
  `<svg aria-hidden="true" viewBox="-24 -24 48 48">${Array.from({ length: 8 }, (_, i) => `<ellipse cy="-11" rx="5.8" ry="10.5" transform="rotate(${i * 45})" fill="${fill}"/>`).join('')}<circle r="7.4" fill="${heart}"/></svg>`
const swatches: Record<string, string> = {
  bare: '#7ea2a0',
  sakura: '#ff97a6',
  maple: '#f89a3e',
  pine: '#5eae8c',
  flags: '#f27b60',
  bells: '#e7be67',
  lamps: '#ff9a51',
  wind: '#ffcc7e',
  ice: '#87eafa',
  flame: '#ff987a',
  stars: '#d0b4ff',
}
const picture = (key: string) => {
  const c = swatches[key]
  const images: Record<string, string> = {
    bare: '<circle cx="20" cy="20" r="14" fill="none" stroke="#86aaa5" stroke-width="2"/><path d="M10 30L30 10" stroke="#86aaa5" stroke-width="2"/>',
    flags:
      '<path fill="#fcd08a" d="M2 7q19 9 36 0v3Q18 19 2 10z"/><path d="M2 10l5 16 6-13z"/><path fill="#ffdf93" d="M14 14l6 17 6-17z"/><path fill="#81e0c7" d="M27 13l6 13 5-16z"/>',
    bells:
      '<path d="M8 27q5-4 5-11a7 8 0 0 1 14 0q0 7 5 11z"/><circle cx="20" cy="29" r="4"/><path fill="#ffe8a1" d="M9 24h22v2H9z"/>',
    lamps:
      '<rect x="14" y="5" width="12" height="24" fill="#fcda8d"/><ellipse cx="20" cy="17" rx="12" ry="10"/><ellipse cx="20" cy="17" rx="6" ry="10" fill="#ffdd84"/><path d="M17 30h6l1 6h-8z"/>',
    pine: '<path d="M20 2L9 16h5L5 28h30l-9-12h5z"/><path d="M13 11l7-9 7 9-7-2z" fill="#fff5e0"/>',
    wind: '<path d="M12 34l4-19h8l4 19z"/><path fill="#fff2c3" d="M18 16h4V1H18zM18 16h4v15H18zM5 14h30v4H5z" transform="rotate(35 20 16)"/>',
    ice: '<path d="M8 32L4 11l10 6 5 11L15 9l6-8 5 10-3 16 8-15 5 3-8 17z"/>',
    flame: '<path d="M10 33V17h20v16zM3 17Q18 10 20 1q3 10 17 16z"/><path fill="#ffdd8a" d="M15 22h10v11H15z"/>',
    stars:
      '<g fill="none" stroke="#ffcc87" stroke-width="1.8"><circle cx="20" cy="20" r="14"/><ellipse cx="20" cy="20" rx="18" ry="7" transform="rotate(40 20 20)"/></g><circle cx="20" cy="20" r="5"/>',
  }
  return `<svg aria-hidden="true" viewBox="0 0 40 40"><g fill="${c}">${['sakura', 'maple', 'pine'].includes(key) ? '<path fill="#dca875" d="M14 35l5-5V15h3v15l6 5z"/>' : ''}${images[key] ?? '<circle cx="13" cy="17" r="9"/><circle cx="27" cy="17" r="9"/><circle cx="20" cy="11" r="10"/><circle cx="19" cy="9" r="5" fill="#fff4d4" opacity=".52"/>'}</g></svg>`
}

export function homeEditor(
  j: Journey,
  hull: T.Group,
  rig: ReturnType<typeof homeRig>,
  clear: () => void,
  photo: (cam: T.PerspectiveCamera, p: T.Vector3) => void,
) {
  const panel = document.getElementById('homestead') as HTMLDialogElement
  const stage = el('stage'),
    contents = el('contents')
  const view = new T.PerspectiveCamera(38, 1, 0.12, 950)
  const target = v()
  let draft: Home
  let light = 0
  let section = 0,
    bed = 0,
    seat = 0,
    angle = 0,
    yaw = 0,
    pitch = 0,
    zoom = 1,
    clock = 0
  const tabs = Array.from(el('tabs').querySelectorAll('button'))
  const pointers = new Map<number, T.Vector2>()
  function frame(full = false) {
    const { width, height } = document.documentElement.getBoundingClientRect()
    const bounds = stage.getBoundingClientRect()
    const w = full ? width : bounds.width,
      h = full ? height : bounds.height
    const pose = poses[angle]
    target.copy(pose.focus).applyMatrix4(hull.matrixWorld)
    view.position
      .set(cos(yaw) * cos(pitch), sin(pitch), sin(yaw) * cos(pitch))
      .multiplyScalar(pose.range * zoom)
      .applyQuaternion(hull.quaternion)
      .add(target)
    view.lookAt(target)
    view.fov = (2 * Math.atan((Math.tan((Math.PI * 19) / 180) * height) / Math.max(1, Math.min(w, h))) * 180) / Math.PI
    view.setViewOffset(
      width,
      height,
      full ? 0 : (width - w) * 0.5 - bounds.left,
      full ? 0 : (height - h) * 0.5 - bounds.top,
      width,
      height,
    )
    view.updateProjectionMatrix()
    return view
  }
  function pose(i: number) {
    angle = i
    yaw = poses[i].yaw
    pitch = poses[i].pitch
    zoom = 1
    for (const [k, b] of [...el('angles').children].entries()) b.setAttribute('aria-pressed', String(i === k))
  }
  function button(parent: HTMLElement, id: string, label: string, active: boolean, fn: () => void, art = '') {
    const b = document.createElement('button')
    b.id = 'home-' + id
    b.innerHTML = art + '<span>' + label + '</span>'
    b.setAttribute('aria-pressed', String(active))
    b.onclick = fn
    parent.append(b)
    return b
  }
  poses.forEach(({ label }, i) => button(el('angles'), 'angle-' + i, label, false, () => pose(i)))
  function group(title: string, cls = 'row') {
    const heading = document.createElement('h3')
    heading.textContent = title
    const grid = document.createElement('div')
    grid.className = 'home-' + cls
    if (title) contents.append(heading)
    contents.append(grid)
    return grid
  }
  function note(message: string) {
    el('tip').textContent = message
  }
  function style() {
    const preset = group('', 'preset')
    button(preset, 'fold', draft.built ? '收起家园' : '展开家园', false, () => {
      draft.built = !draft.built
      pose(0)
      render(draft.built ? '布置已展开。' : '收起后保留花圃和栖息安排，花朵暂停生长。')
    })
    button(preset, 'spring', '春日花信', draft.tree === 'sakura' && draft.trim === 'flags' && draft.built, () =>
      look('sakura', 'flags'),
    )
    button(preset, 'fall', '秋夜灯会', draft.tree === 'maple' && draft.trim === 'lamps' && draft.built, () =>
      look('maple', 'lamps'),
    )
    function look(tree: Home['tree'], trim: Home['trim']) {
      Object.assign(draft, { tree, trim, built: true })
      pose(0)
      render()
    }
    for (const [key, title, options] of [
      ['tree', '庭树', trees],
      ['trim', '檐下挂饰', trims],
      ['token', '云岛纪念品', tokens],
    ] as const) {
      const row = group(title, key === 'token' ? 'tokens' : 'row')
      for (const [id, label] of Object.entries(options)) {
        const locked = key === 'token' && id !== 'bare' && !complete(j.data.clouds, id as keyof typeof havens)
        const b = button(
          row,
          id,
          key === 'token' ? ['不摆放', '小风车', '晶树', '宫灯', '星盘'][Object.keys(tokens).indexOf(id)] : label,
          draft[key] === id && draft.built,
          () => {
            if (locked)
              return note('完成「' + havens[id as keyof typeof havens].name + '」的机关后可摆放。按 I 查看云端航图。')
            draft.built = true
            Object.assign(draft, { [key]: id })
            pose(key === 'token' ? 4 : key === 'tree' ? 2 : 0)
            render()
          },
          picture(id),
        )
        b.id = 'home-' + key + '-' + id
        if (locked) {
          b.classList.add('locked')
          b.ariaLabel = label + '，待解锁'
        }
      }
    }
  }
  function garden() {
    const plots = group('后舱花圃', 'plots')
    draft.beds.forEach((b, i) => {
      const seed = b && seeds[b.seed]
      button(
        plots,
        'plot-' + i,
        labels[i] + ' · ' + (b ? Math.floor(100 * b.growth) + '%' : '空'),
        bed === i,
        () => {
          bed = i
          pose(1)
          render()
        },
        seed ? stamp(seed.petal, seed.heart) : picture('bare'),
      )
    })
    const current = draft.beds[bed]
    const packet = group('种子  ·  直接换种会重新生长', 'seeds')
    for (const id of seedIds) {
      const s = seeds[id],
        locked = !canPlant(draft, id)
      const b = button(
        packet,
        'seed-' + id,
        s.name,
        current?.seed === id,
        () => {
          if (locked) return note('收集三种不同的花签，就能种下月露花。')
          draft.built = true
          plant(draft, bed, id)
          pose(1)
          render('种下了' + s.name + '。保存后随旅程生长，雨天和行进时长得更快。')
        },
        stamp(s.petal, s.heart),
      )
      if (locked) b.classList.add('locked')
    }
    const acts = group('', 'tend')
    button(acts, 'water', current?.watered ? '已浇水' : '浇水', false, () => {
      if (current && water(current)) {
        draft.built = true
        render('浇过水了，保存后继续旅行，等它开花。')
      }
    }).disabled = !current || current.growth === 1 || current.watered
    button(acts, 'press', current && draft.pressed.includes(current.seed) ? '已收录' : '压花留念', false, () => {
      if (press(draft, bed))
        render(
          draft.pressed.length === 3 ? '三种花签！月露花已解锁，夜晚会有萤光。' : '收下了新的花签，花还会留在枝头。',
        )
    }).disabled = !current || current.growth < 1 || draft.pressed.includes(current.seed)
    button(acts, 'remove', '移除', false, () => {
      plant(draft, bed, null)
      render()
    }).disabled = !current
    const archive = group('花签册  ·  ' + draft.pressed.length + ' / 5', 'stamps')
    for (const id of seedIds) {
      const s = seeds[id],
        art = document.createElement('span')
      art.innerHTML = stamp(s.petal, s.heart)
      art.title = s.name
      art.classList.toggle('empty', !draft.pressed.includes(id))
      archive.append(art)
    }
  }
  function guests() {
    const row = group('栖息位置', 'nests')
    draft.guests.forEach((id, i) => {
      button(row, 'seat-' + i, (i ? '鸟舍' : '树下') + ' · ' + (id ? species[id].name : '空位'), i === seat, () => {
        seat = i
        pose(2 + i)
        render()
      })
    })
    const guest = draft.guests[seat]
    if (guest) {
      const offers = group('送花给' + species[guest].name + '  ·  采下后会再开', 'offers')
      draft.beds.forEach((plot, index) => {
        const seed = plot && seeds[plot.seed]
        const btn = button(
          offers,
          'offer-' + index,
          plot && seed ? (plot.growth >= 1 ? seed.name : Math.floor(plot.growth * 100) + '%') : '空花圃',
          false,
          () => {
            if (!seed || !present(draft, seat, index)) return
            draft.built = true
            pose(2 + seat)
            rig.greet(seat, clock)
            render(species[guest].name + '收到了' + seed.name + '，栖台换上了新花环。')
          },
          seed ? stamp(seed.petal, seed.heart) : picture('bare'),
        )
        btn.disabled = !plot || plot.growth < 1
      })
    }
    const residents = group('可以入住的伙伴', 'guests')
    for (const id of guestIds) {
      const known = j.data.sky.bonded.includes(id)
      const b = button(
        residents,
        'invite-' + id,
        species[id].name,
        id === draft.guests[seat],
        () => {
          if (!known) return note(species[id].place + ' · ' + species[id].habit)
          draft.built = true
          invite(draft, seat, id, j.data.sky)
          rig.greet(seat, clock)
          pose(2 + seat)
          render('保存后，' + species[id].name + '会留在栖台。离开栖台的伙伴会回到飞行队伍。')
        },
        plate(id, known, 'resident-' + id + '-'),
      )
      if (!known) b.classList.add('locked')
    }
    button(
      residents,
      'free',
      '腾出栖台',
      false,
      () => {
        invite(draft, seat, null, j.data.sky)
        render('保存后，伙伴会重新加入飞行队伍。')
      },
      picture('bare'),
    ).disabled = !draft.guests[seat]
  }
  function render(message = '') {
    const focus=contents.contains(document.activeElement)?document.activeElement?.id:undefined
    const old = contents.scrollTop
    contents.replaceChildren()
    el('summary').textContent =
      '花签 ' + draft.pressed.length + '/5　栖息 ' + draft.guests.filter(Boolean).length + '/2'
    tabs.forEach((b, i) => b.setAttribute('aria-pressed', String(section === i)))
    const show = [style, garden, guests][section]
    show()
    if(focus)document.getElementById(focus)?.focus({preventScroll:true})
    contents.scrollTop = old
    note(
      message ||
        [
          '拖动环顾，滚轮或双指缩放。云岛遗物可摆在前舱。',
          '花开后压花，集满三种解锁月露花。每次换种可浇水一次。',
          '选栖台再选伙伴。点剪影查看相遇线索，按 N 可在旅途中打开图鉴。',
        ][section],
    )
  }
  tabs.forEach(
    (b, i) =>
      (b.onclick = () => {
        section = i
        contents.scrollTop = 0
        pose(i === 2 ? 2 + seat : i)
        render()
      }),
  )
  function open() {
    if (
      !j.active ||
      document.querySelector('dialog[open]') ||
      document.body.matches('.in-pasture,.in-cruise,.taking-photo')
    )
      return
    clear()
    draft = structuredClone(j.data.home)
    rig.greet(-1, clock)
    const first =
      !draft.built &&
      !draft.beds.some(Boolean) &&
      !draft.guests.some(Boolean) &&
      draft.tree === 'bare' &&
      draft.trim === 'bare' &&
      draft.token === 'bare' &&
      !draft.pressed.length
    if (first) starter(draft)
    section = bed = seat = 0
    panel.classList.remove('plain')
    el('clean').ariaLabel = '隐藏面板'
    document.body.classList.add('at-home')
    panel.showModal()
    pose(0)
    render(
      first ? '已试装春日花信，附赠三种盛开的花。点保存后随城堡出发。' : j.temporary ? '当前旅程仅在本页保留。' : '',
    )
    contents.scrollTop = 0
  }
  function close(save: boolean, camera = false) {
    if (save && !j.arrange(draft)) return note('请检查花圃和栖息安排后再次保存。')
    pointers.clear()
    panel.close()
    document.body.classList.remove('at-home')
    clear()
    if (camera) {
      rig.update(draft, clock, light, true)
      photo(frame(true), target)
    }
  }
  el('open').onclick = open
  el('cancel').onclick = () => close(false)
  el('save').onclick = () => close(true)
  el('camera').onclick = () => close(true, true)
  panel.oncancel = (e) => {
    e.preventDefault()
    close(false)
  }
  el('clean').onclick = () => {
    const plain = panel.classList.toggle('plain')
    el('clean').ariaLabel = plain ? '显示面板' : '隐藏面板'
  }
  el('reset').onclick = () => pose(angle)
  const resize = (q: number) => {
    zoom = clamp(zoom * q, 0.56, 1.85)
  }
  el('in').onclick = () => resize(0.83)
  el('out').onclick = () => resize(1.2)
  stage.onwheel = (e) => {
    e.preventDefault()
    resize(Math.exp(0.001 * clamp(e.deltaY, -250, 250)))
  }
  stage.onpointerdown = (e) => {
    if ((e.target as Element).closest('button')) return
    stage.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, new T.Vector2(e.clientX, e.clientY))
  }
  stage.onpointermove = (e) => {
    const p = pointers.get(e.pointerId)
    if (!p) return
    const other = [...pointers.values()].find((o) => o !== p)
    if (other) {
      const before = p.distanceTo(other)
      p.set(e.clientX, e.clientY)
      resize(Math.max(10, before) / Math.max(10, p.distanceTo(other)))
    } else {
      yaw += (e.clientX - p.x) * 0.009
      pitch = clamp(pitch + (e.clientY - p.y) * 0.008, -0.18, 1.43)
      p.set(e.clientX, e.clientY)
    }
  }
  stage.onpointercancel = stage.onlostpointercapture = stage.onpointerup = (e) => pointers.delete(e.pointerId)
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (!panel.open) {
        if (e.code === 'KeyU' && !e.repeat) open()
        return
      }
      e.stopImmediatePropagation()
      if (e.code === 'Tab' || e.code === 'Enter' || e.code === 'Space') return
      e.preventDefault()
      if (e.repeat) return
      if (e.code === 'KeyH') el('clean').click()
      if (e.code === 'KeyR') pose(angle)
      if (e.code === 'Escape' || e.code === 'KeyU') close(false)
      if (e.code === 'KeyK') close(true, true)
    },
    true,
  )
  return {
    get active() {
      return panel.open
    },
    preview(dt: number, night: number) {
      light = night
      clock += dt
      rig.update(draft, clock, night, true)
      return frame()
    },
  }
}
