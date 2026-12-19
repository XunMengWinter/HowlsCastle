import { distance, type Point } from '../world.ts'
import type { Walker } from '../walk.ts'

// The height is absolute, not clearance above the terrain. Coordinates of
// obstacles, ground markings, cameras, navigation and save points are shared.
export const havens = {
  wind: {
    x: 247,
    z: -263,
    y: 73,
    name: '风帆港',
    colour: '#ffcf6d',
    seal: '风帆',
    dx: -22,
    dz: -23,
    tower: '风车',
    icon: '✧',
  },
  ice: {
    x: 247,
    z: -423,
    y: 102,
    name: '琉璃庭',
    colour: '#64eaff',
    seal: '冰花',
    dx: -22,
    dz: -24,
    tower: '晶树',
    icon: '❄',
  },
  flame: {
    x: 554,
    z: -246,
    y: 45,
    name: '千灯洲',
    colour: '#ff9779',
    seal: '灯芯',
    dx: 23,
    dz: 22,
    tower: '灯楼',
    icon: '☼',
  },
  stars: {
    x: 554,
    z: -420,
    y: 46,
    name: '星盘遗迹',
    colour: '#b5a2ff',
    seal: '星冠',
    dx: -22,
    dz: -24,
    tower: '星盘',
    icon: '✦',
  },
}
export type Haven = keyof typeof havens
export const ids = Object.keys(havens) as Haven[]
export const paths = {
  wind: [],
  ice: [
    { x: 247, z: -312 },
    { x: 247, z: -349 },
  ],
  flame: [
    { x: 319, z: -259 },
    { x: 390, z: -255 },
    { x: 465, z: -251 },
  ],
  stars: [
    { x: 554, z: -293 },
    { x: 554, z: -345 },
  ],
}
export const names = { wind: '北境航港', ice: '冰羽小径', flame: '暮灯航道', stars: '星河天梯' }
export const shards = [9, 0, -9]
export const relics: Haven[] = ['wind', 'ice', 'flame']
export const freshClouds = () => ({
  passed: { wind: 0, ice: 0, flame: 0, stars: 0 },
  landed: [] as Haven[],
  sails: false,
  petals: 0,
  lights: 0,
  crowned: false,
})
export type CloudLog = ReturnType<typeof freshClouds>
export function complete(c: CloudLog, id: Haven) {
  return { wind: c.sails, ice: c.petals === 7, flame: c.lights === 3, stars: c.crowned }[id]
}
export function available(c: CloudLog, id: Haven) {
  return id === 'wind' || (id === 'stars' ? relics.every((k) => complete(c, k)) : c.sails)
}
export const visible = (c: CloudLog, id: Haven) => available(c, id) && c.passed[id] === paths[id].length
export const next = (c: CloudLog, id: Haven): Point => paths[id][c.passed[id]] ?? havens[id]
export const routeAt = (p: Point | null) =>
  p ? ids.find((id) => distance(p, havens[id]) === 0 || paths[id].some((k) => distance(p, k) === 0)) : undefined
export function validClouds(c: CloudLog) {
  return (
    !!c &&
    typeof c.sails === 'boolean' &&
    typeof c.crowned === 'boolean' &&
    !!c.passed &&
    Number.isInteger(c.petals) &&
    c.petals >= 0 &&
    c.petals <= 7 &&
    Number.isInteger(c.lights) &&
    c.lights >= 0 &&
    c.lights <= 3 &&
    Array.isArray(c.landed) &&
    new Set(c.landed).size === c.landed.length &&
    c.landed.every((id) => ids.includes(id) && visible(c, id)) &&
    ids.every(
      (id) =>
        Number.isInteger(c.passed[id]) &&
        c.passed[id] >= 0 &&
        c.passed[id] <= paths[id].length &&
        (!c.passed[id] || available(c, id)) &&
        (!(complete(c, id) || (id === 'ice' && c.petals) || (id === 'flame' && c.lights)) || c.landed.includes(id)),
    )
  )
}
export const count = (mask: number) => (mask & 1) + ((mask >> 1) & 1) + ((mask >> 2) & 1)
export const siteAt = (c: CloudLog, p: Point, r = 72) => ids.find((id) => distance(p, havens[id]) < r && visible(c, id))
export function hourHint(id: Haven, hour: number) {
  if (id === 'flame' && hour < 2) return '切换至黄昏或星夜'
  if (id === 'stars' && hour !== 3) return '切换至星夜'
  return ''
}

export function advice(c: CloudLog, id: Haven) {
  if (complete(c, id))
    return {
      wind: '北边的冰羽引向雪原，东边的灯盏只在暮色中相连。两件遗物会拼出最后的航线。',
      ice: '晶树已经开花。回到岛上，星夜可以看见极光。东南方还有一片漂在云上的灯海。',
      flame: '三盏母灯已升空。带齐风帆、冰花和灯芯，在星夜向北寻找断裂的拱门。',
      stars: '群星已归位。岛心可以再次唤醒星雨。试试全景取景，把浮在断柱上方的星盘拍下来。',
    }[id]
  if (!available(c, id))
    return id === 'stars'
      ? '石板上有三处空缺。先在风帆港、琉璃庭和千灯洲找齐遗物。'
      : '先去风帆港，让城堡朝向北方，张开沉睡的风帆。'
  if (!visible(c, id))
    return {
      wind: '',
      ice: '从风帆港向北，离地至少 24 米，依次掠过两片蓝色冰羽。最后一片会照亮晶树。',
      flame: '从风帆港向东，黄昏或星夜，离地至少 12 米，沿三盏浮灯飞向海面。',
      stars: '星夜从千灯洲向北，离地至少 36 米，穿过两道星门。星盘就藏在天梯尽头。',
    }[id]
  return {
    wind: '向东北飞，遇到岩峰就升至 55 米。移到岛心悬停降落，原地转向正北后扬帆。',
    ice: '降落后，沿南北方向步行经过三朵发光的冰花。顺序不限，每朵都会为晶树添上一层极光。',
    flame: '黄昏或星夜停在岛心。光标进入金色区域时放飞，连续点亮三盏母灯。错过就等下一次，不会丢失进度。',
    stars: '停在遗迹中心。读出断柱上的印记，从左到右依次嵌入三件遗物，再唤醒天上的星盘。',
  }[id]
}

export class CloudJourney {
  hint = ''
  action = ''
  nearby?: Haven
  puzzle = false
  inlaid = 0
  burst = 0
  source?: Haven
  clock = 0
  private cooldown = 0
  get level() {
    return 0.5 + 0.5 * Math.sin(this.clock * 1.65)
  }
  get aligned() {
    return this.level >= 0.72
  }
  readonly pattern: Haven[] = ['flame', 'wind', 'ice']
  private scan(w: Walker, c: CloudLog, hour: number) {
    this.hint = this.action = ''
    this.nearby = siteAt(c, w.position)
    const id = w.platform
    if (!id) {
      this.puzzle = false
      this.inlaid = 0
      if (this.nearby) {
        const h = havens[this.nearby]
        this.hint =
          w.flight.stage !== 'fly'
            ? h.name + ' · 从岛外起飞'
            : distance(w.position, h) <= 15
              ? '移到岛心 · 悬停降落'
              : '乘上升气流 · 飞向' + h.name
      }
      return
    }
    const h = havens[id]
    if (w.flight.stage !== 'ground') {
      this.puzzle = false
      this.inlaid = 0
      this.hint = h.name + ' · ' + (w.flight.stage === 'prepare' || w.flight.stage === 'takeoff' ? '启程' : '靠岸')
      return
    }
    if (id === 'ice' && !complete(c, id)) {
      const dz = shards
        .filter((_, i) => !(c.petals & (1 << i)))
        .sort((a, b) => Math.abs(h.z + a - w.position.z) - Math.abs(h.z + b - w.position.z))[0]
      const x = h.x - w.position.x,
        z = h.z + dz - w.position.z
      const dir = ['东', '东南', '南', '西南', '西', '西北', '北', '东北'][
        Math.round((Math.atan2(z, x) * 4) / Math.PI + 8) % 8
      ]
      this.hint = '冰花 ' + count(c.petals) + '/3 · 往' + dir + '走 ' + Math.ceil(Math.hypot(x, z)) + ' 米'
      return
    }
    if (distance(w.position, h) > 9 || w.horizontalSpeed > 0.55) {
      this.puzzle = false
      this.hint = '在' + h.name + '中心停稳'
      return
    }
    if (complete(c, id)) {
      this.hint = h.name + ' · ' + h.seal + '已收录'
      this.action = id === 'stars' ? '再看星雨' : '查看航线'
    } else if (id === 'wind') {
      const a = Math.PI / 2 - w.heading
      const delta = Math.atan2(Math.sin(a), Math.cos(a))
      this.hint =
        Math.abs(delta) < 0.31
          ? '风向已对准 · 可以扬帆'
          : '朝北 · ' + (delta > 0 ? '左转' : '右转') + Math.round((Math.abs(delta) * 180) / Math.PI) + '°'
      if (Math.abs(delta) < 0.31) this.action = '扬帆'
    } else if (id === 'flame') {
      this.hint = hourHint(id, hour) || '母灯 ' + c.lights + '/3 · 等光标进入金色区'
      if (hour >= 2 && this.cooldown <= 0) this.action = this.aligned ? '放飞母灯' : '等待升灯'
    } else if (id === 'stars') {
      this.hint = this.puzzle ? '按印记顺序嵌入遗物' : '三件遗物 · 星盘等待归位'
      if (!this.puzzle) this.action = '修复星盘'
    }
  }
  step(w: Walker, c: CloudLog, hour: number, dt: number, target: Point | null) {
    this.clock += dt
    this.cooldown = Math.max(0, this.cooldown - dt)
    this.burst = Math.max(0, this.burst - dt)
    this.scan(w, c, hour)
    const home = w.platform
    if (home && w.flight.stage === 'ground') {
      if (!c.landed.includes(home)) {
        c.landed.push(home)
        return '抵达' + havens[home].name
      }
      if (home === 'ice' && c.petals !== 7) {
        const i = shards.findIndex((dz) => distance(w.position, { x: havens.ice.x, z: havens.ice.z + dz }) <= 4.4)
        if (i >= 0 && !(c.petals & (1 << i))) {
          c.petals |= 1 << i
          this.source = home
          this.burst = 4
          return c.petals === 7 ? '冰花绽放 · 极光苏醒' : '点亮冰花 ' + count(c.petals) + '/3'
        }
      }
      return
    }
    for (const id of ids) {
      if (!available(c, id) || visible(c, id)) continue
      const d = distance(w.position, next(c, id))
      const height = id === 'ice' ? 24 : id === 'stars' ? 36 : 12
      const needed = hourHint(id, hour)
      if (!home && (d < 35 || (routeAt(target) === id && !this.nearby)))
        this.hint = needed || names[id] + ' · 离地至少 ' + height + ' 米'
      if (needed || d > 15 || w.flight.stage !== 'fly' || w.flight.height < height - 0.01) continue
      c.passed[id]++
      return visible(c, id)
        ? '云层打开 · ' + havens[id].name
        : names[id] + ' · ' + c.passed[id] + '/' + paths[id].length
    }
  }
  activate(w: Walker, c: CloudLog, hour: number) {
    this.scan(w, c, hour)
    if (!this.action || !w.platform) return
    if (this.action === '查看航线') return 'chart'
    if (this.action === '等待升灯') return '等光标进入金色区再放飞'
    if (this.action === '修复星盘') {
      this.puzzle = true
      this.inlaid = 0
      this.action = ''
      return '按顺序选择遗物'
    }
    if (w.platform === 'wind') c.sails = true
    if (w.platform === 'flame') {
      c.lights++
      this.cooldown = 1.45
    }
    this.source = w.platform
    this.burst = 10
    this.action = ''
    return w.platform === 'wind'
      ? '风帆升起 · 打开云端航图'
      : w.platform === 'stars'
        ? '星雨重临'
        : c.lights === 3
          ? '万灯齐明 · 获得灯芯'
          : '母灯升空 ' + c.lights + '/3'
  }
  insert(id: Haven, c: CloudLog) {
    if (!this.puzzle) return
    if (id !== this.pattern[this.inlaid]) {
      this.inlaid = 0
      return '顺序不对 · 请从第一枚重试'
    }
    if (++this.inlaid === 3) {
      this.puzzle = false
      c.crowned = true
      this.source = 'stars'
      this.burst = 15
      return '星盘归位 · 获得星冠'
    }
    return havens[id].seal + '已归位'
  }
}
