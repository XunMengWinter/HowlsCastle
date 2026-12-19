import { kinds, species, type Kind } from './encounters'
import type { Journey } from '../journey'
import { plate } from './plates'
import './guide.css'

const el = (id: string) => document.getElementById(id)!
export function fieldGuide(j: Journey, go: (id: Kind | 'island') => void) {
  let selected: Kind = 'wool'
  const tabs = kinds.map((id, i) => {
    const tab = document.createElement('button')
    tab.innerHTML = '<small>' + String(i + 1).padStart(2, '0') + '</small>' + species[id].name
    tab.onclick = () => select(id)
    el('sky-tabs').append(tab)
    return tab
  })
  let print = false
  function select(id: Kind) {
    selected = id
    const s = j.data.sky,
      item = species[id],
      met = s.met[id]
    const joined = s.bonded.includes(id),
      on = s.flying.includes(id)
    const resident = j.data.home.guests.some(g=>g===id)
    tabs.forEach((tab, i) => {
      tab.hidden = Math.floor(i / 4) !== Math.floor(kinds.indexOf(id) / 4)
      tab.setAttribute('aria-pressed', String(id === kinds[i]))
      tab.classList.toggle('marked', s.bonded.includes(kinds[i]))
    })
    el('sky-art').innerHTML = plate(id, !!met)
    const photo = el('sky-photo') as HTMLImageElement
    print = false
    el('sky-art').hidden = false
    photo.hidden = true
    el('sky-flip').hidden = !s.photos[id]
    el('sky-flip').textContent = '看照片'
    if (s.photos[id]) photo.src = s.photos[id]!
    el('sky-title').textContent = item.name
    el('sky-facts').textContent = [item.rarity, item.time, item.place].join('  /  ')
    el('sky-note').textContent = item.clue
    el('sky-task').textContent = item.habit
    el('sky-first').textContent = met ? '初遇于 ' + item.place + '  ·  ' + met.x + '，' + met.z : '尚未相遇'
    el('sky-status').textContent = joined
      ? id === 'whale'
        ? '聆听过鲸歌'
        : on
          ? '正在同行'
          : resident ? '住在家园' : '正在休息'
      : met
        ? '已发现'
        : '待发现'
    el('sky-toggle').hidden = !joined || id === 'whale'
    el('sky-toggle').textContent = on ? '让它休息' : resident ? '离开栖台，随队飞行' : '召回身边'
    el('sky-paste').hidden = !met || !j.sky.latest || s.photos[id] === j.sky.latest
    el('sky-paste').textContent = s.photos[id] ? '换成最近照片' : '贴上最近照片'
    const stage = s.route
    const affinity = id !== 'whale' && joined ? Math.floor((s.trust[id] ?? 0) / 0.6) : 0
    if (joined && id !== 'whale')
      el('sky-first').textContent += affinity >= 100 ? '　✦ 挚友' : '　亲密 ' + affinity + '%'
    el('sky-go').textContent = '指路 · ' + item.place
    el('sky-island').textContent = stage === 0 ? '寻找浮空岛' : stage === 1 ? '追随风铃雀' : '重访回音屿'
    if (stage === 2) el('sky-island').textContent = '登上回音屿'
    if (id === 'drake' || (id === 'pip' && stage > 0)) el('sky-go').hidden = true
    else el('sky-go').hidden = false
    el('sky-island').hidden = (id !== 'drake' && id !== 'pip' && id !== 'wool') || (id === 'pip' && !stage)
    if (id === 'pip' && stage > 0)
      el('sky-task').textContent =
        stage === 1
          ? '从南风草坡向西飞。对准金环，离地至少 10 米，领头鸟会等你。'
          : '飞向回音屿，气流会托起城堡。移到草坪中心悬停降落，敲响古钟。'

    el('counts').textContent =
      ['初遇', '风与雨', '云上秘境'][Math.floor(kinds.indexOf(id) / 4)] +
      '　' +
      Object.keys(s.met).length +
      '/12 发现　' +
      s.flying.length +
      ' 种同行' +
      (s.bonded.length === 12
        ? '　✦ 天空合鸣'
        : ['wool', 'fin', 'luna', 'whale'].every((k) => s.bonded.includes(k as Kind))
          ? '　✦ 云端知己'
          : '')
  }
  el('sky-toggle').onclick = () => {
    const list = j.data.sky.flying
    if (list.includes(selected)) list.splice(list.indexOf(selected), 1)
    else j.recall(selected)
    j.save()
    select(selected)
  }
  for (const [key, offset] of [
    ['prev', -4],
    ['next', 4],
  ] as const) {
    el('sky-' + key).onclick = () =>
      select(kinds[(Math.floor(kinds.indexOf(selected) / 4) * 4 + offset + kinds.length) % kinds.length])
  }
  el('sky-island').onclick = () => {
    if (!j.data.sky.route && selected !== 'pip') select('pip')
    else go('island')
  }
  el('sky-go').onclick = () => go(selected)
  el('sky-paste').onclick = () => {
    j.data.sky.photos[selected] = j.sky.latest
    j.save()
    select(selected)
    el('sky-flip').click()
  }
  el('sky-flip').onclick = () => {
    print = !print
    el('sky-art').hidden = print
    el('sky-photo').hidden = !print
    el('sky-flip').textContent = print ? '看插画' : '看照片'
  }
  return (id = selected) => select(id)
}
