import { awake, isSinger, songs } from './songs.ts'
import { gate, island } from './islet.ts'
import { distance, type Point } from '../world.ts'
import type { Walker } from '../walk.ts'

const original = {
  wool: {
    name: '云朵羊',
    place: '风车村西坡',
    x: 21,
    z: 6,
    radius: 23,
    time: '全天',
    rarity: '常见',
    clue: '风车前那团云，怎么长了一双耳朵？',
    habit: '落地后在草坡停步两秒。它胆子小，喜欢先绕到城堡侧面，才肯露出鼻尖。',
  },
  fin: {
    name: '玻璃飞鱼',
    place: '水晶湖心',
    x: 188,
    z: 63,
    radius: 38,
    time: '全天',
    rarity: '少见',
    clue: '湖面碎成一片片蓝光，逆着风游动。',
    habit: '离地 4～16 米，在水面上向前飞两秒。它们会顺着双翼的气流排成两行。',
  },
  luna: {
    name: '月光蝶',
    place: '萤火林口',
    x: 160,
    z: 181,
    radius: 28,
    time: '星夜',
    rarity: '稀有',
    clue: '林口的星光很低，偶尔还会扇动翅膀。',
    habit: '星夜在林口空地停稳，点「点亮窗灯」。留在原地，等它们循着暖光飞来。',
  },
  whale: {
    name: '云海巨鲸',
    place: '牧场山脊',
    x: -28,
    z: -101,
    radius: 36,
    time: '清晨',
    rarity: '传说',
    clue: '清晨，山脊上方偶尔传来海潮般的歌声。',
    habit: '清晨在山脊上空离地 10 米以上悬停，点「呼唤巨鲸」。它只相伴一程，游远后可以再次呼唤。',
  },
}
export const species = { ...original, ...songs }
export type Kind = keyof typeof species
export const kinds = Object.keys(species) as Kind[]
export const habitat = (p: Point | null) => p && kinds.find((id) => p.x === species[id].x && p.z === species[id].z)
export function skyRecord() {
  return {
    // 0 unknown, 1 follow the bird, 2 revealed, 3 bell rung
    route: 0,
    trust: {} as Partial<Record<Kind, number>>,
    met: {} as Partial<Record<Kind, Point>>,
    bonded: [] as Kind[],
    flying: [] as Kind[],
    photos: {} as Partial<Record<Kind, string>>,
  }
}
export type SkyRecord = ReturnType<typeof skyRecord>

export function validSky(s: SkyRecord) {
  const list = (a: Kind[]) => Array.isArray(a) && new Set(a).size === a.length && a.every((id) => kinds.includes(id))
  const dictionary = (o: unknown) => o !== null && typeof o === 'object' && !Array.isArray(o)
  return (
    s &&
    [0, 1, 2, 3].includes(s.route) &&
    dictionary(s.trust) &&
    dictionary(s.met) &&
    dictionary(s.photos) &&
    list(s.bonded) &&
    list(s.flying) &&
    s.route > 0 === s.bonded.includes('pip') &&
    (!s.met.drake || s.route === 3) &&
    Object.entries(s.trust).every(
      ([id, n]) => s.bonded.includes(id as Kind) && Number.isFinite(n) && n >= 0 && n <= 60,
    ) &&
    s.flying.every((id) => id !== 'whale' && s.bonded.includes(id)) &&
    s.bonded.every((id) => s.met[id]) &&
    Object.entries(s.met).every(
      ([key, p]) => kinds.includes(key as Kind) && Number.isFinite(p.x) && Number.isFinite(p.z),
    ) &&
    Object.entries(s.photos).every(
      ([key, url]) =>
        kinds.includes(key as Kind) &&
        s.met[key as Kind] &&
        typeof url === 'string' &&
        url.length < 180000 &&
        /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(url),
    )
  )
}

export const crossing = 24
export class Encounters {
  near?: Kind
  hint = ''
  action = ''
  elapsed = 0
  light = false
  passage?: Point & { y: number; age: number; heading: number }
  latest = ''
  weather = 0
  rainbow = 0
  bell = 0
  breeze = 0
  listening = false
  reply = ''
  answered = false
  startled = 0
  pulse = 0
  private wet = false

  private quiet(w: Walker) {
    return w.horizontalSpeed < 0.65 && Math.abs(w.flight.climb) < 0.55
  }

  private resetTune() {
    this.reply = ''
    this.listening = this.answered = false
    this.elapsed = 0
  }

  echo(note: '低' | '高') {
    if (!this.listening || !isSinger(this.near)) return
    const tune = songs[this.near].tune
    this.pulse = 1
    if (tune[this.reply.length] !== note) {
      this.reply = ''
      return 'retry'
    }
    this.reply += note
    if (this.reply === tune) {
      this.answered = true
      this.listening = false
      return 'match'
    }
    return 'next'
  }

  private duet(id: keyof typeof songs, w: Walker, hour: number, dt: number, record: SkyRecord) {
    const s = songs[id],
      f = w.flight
    if (!awake(id, hour, this.weather, this.rainbow)) {
      this.resetTune()
      this.hint =
        id === 'drake'
          ? this.weather === 1
            ? '雨珠已满 · 切到晴朗'
            : '虹羽龙 · 先选细雨再转晴'
          : s.name + ' · 请选择' + s.time
      return
    }
    const first = !record.met[id]
    if (first) record.met[id] = { x: Math.round(w.position.x), z: Math.round(w.position.z) }
    const ground = f.stage === 'ground',
      fly = f.stage === 'fly'
    const low = s.motion === 'land' || s.motion === 'rise'
    const high = s.motion === 'high'
    const needFlight = high || s.motion === 'hover' || s.motion === 'soar'
    if (w.horizontalSpeed > 11 || ((id === 'fox' || id === 'hart') && ground && w.horizontalSpeed > 2.3))
      this.startled = 2.5
    if (this.startled > 0) {
      this.resetTune()
      this.hint = s.name + '受惊 · 停下等它回来'
    } else if (!this.answered) {
      const still = this.quiet(w)
      const ready = (low ? ground : needFlight ? fly : ground || fly) && (!high || f.height >= 30)
      if (!ready || !still) {
        this.resetTune()
        this.hint =
          s.name + ' · ' + (high ? '30 米以上悬停' : low ? '落地停步' : needFlight ? '空中悬停' : '停步或悬停')
      } else if (!this.listening) {
        this.hint = s.name + ' · 聆听叫声'
        this.action = '鸣笛'
      } else this.hint = s.name + ' · 跟着回应'
    } else {
      const ok =
        s.motion === 'soar'
          ? fly && f.velocity > 2 && f.height <= 20
          : this.quiet(w) &&
            (s.motion === 'land' ? ground : s.motion === 'still' ? ground || fly : fly && (!high || f.height >= 30))
      this.elapsed = ok ? this.elapsed + dt : 0
      this.hint = ok
        ? s.name + ' · 信任 ' + Math.min(100, Math.floor(this.elapsed * 50)) + '%'
        : s.motion === 'soar'
          ? '离地 4～20 米前飞两秒'
          : s.motion === 'land'
            ? '停步两秒'
            : high
              ? '30 米以上悬停两秒'
              : '起飞后悬停两秒'
      if (this.elapsed >= 2 - 1e-8) {
        record.bonded.push(id)
        record.flying.push(id)
        if (id === 'pip') record.route = 1
        this.resetTune()
        this.hint = ''
        return id
      }
    }
    if (first) return 'seen' as const
  }

  // Only the live exploration controller calls these methods. No scene or camera
  // location is used to grant discoveries.
  private ready(id: Kind, w: Walker, hour: number) {
    const f = w.flight
    if (distance(w.position, species[id]) > species[id].radius) return false
    if (id === 'whale')
      return hour === 0 && f.stage === 'fly' && f.height >= 10 && w.horizontalSpeed < 0.6 && Math.abs(f.climb) < 0.5
    if (id === 'fin') return f.stage === 'fly' && f.height >= 4 && f.height <= 16 && f.velocity > 2
    return (id !== 'luna' || hour === 3) && f.stage === 'ground' && w.horizontalSpeed < 0.45
  }

  call(w: Walker, hour: number) {
    const id = this.near
    if (this.action === '敲响古钟' && w.onIsland && w.flight.stage === 'ground' && this.quiet(w)) {
      this.bell = 8
      this.action = ''
      return 'bell'
    }
    if (!id || !this.action || this.action === '敲响古钟') return
    if (isSinger(id)) {
      if (!this.quiet(w) || !awake(id, hour, this.weather, this.rainbow)) return
      this.listening = true
      this.pulse = 1
      this.action = ''
      return id
    }
    if (!this.ready(id, w, hour)) return
    if (id === 'luna') this.light = true
    else if (id === 'whale') {
      const { x, y, z } = w.position
      this.passage = { x, y, z, age: 0, heading: w.heading }
    }
    this.action = ''
    return id
  }

  step(w: Walker, hour: number, dt: number, record: SkyRecord, weather = 0) {
    const p = w.position
    this.action = this.hint = ''
    if (this.passage) {
      this.passage.age += dt
      if (this.passage.age >= crossing) this.passage = undefined
    }
    this.weather = weather
    this.pulse = Math.max(0, this.pulse - dt)
    this.bell = Math.max(0, this.bell - dt)
    this.startled = Math.max(0, this.startled - dt)
    this.breeze = Math.max(0, this.breeze - dt)
    this.rainbow = Math.max(0, this.rainbow - dt)
    if (w.onIsland && !w.platform && record.route === 3 && weather === 1) this.wet = true
    else if (this.wet) {
      if (w.onIsland && !w.platform && weather === 0) this.rainbow = 90
      this.wet = false
    }
    if (weather !== 0 || !w.onIsland || w.platform) this.rainbow = 0
    for (const key of record.flying) {
      const old = record.trust[key] ?? 0
      record.trust[key] = Math.min(60, old + dt)
    }
    if (
      record.route === 1 &&
      w.flight.stage === 'fly' &&
      w.flight.height >= 10 &&
      Math.abs(p.x - gate.x) <= 6 &&
      Math.abs(p.z - gate.z) <= 13
    ) {
      record.route = 2
      w.islandOpen = true
      this.breeze = 5
      return 'gate' as const
    }
    const id = kinds.find(
      (k) => (k !== 'drake' || (w.onIsland && record.route === 3)) && distance(p, species[k]) <= species[k].radius,
    )
    if (this.near !== id) {
      this.elapsed = 0
      this.light = false
      this.resetTune()
      this.startled = 0
      this.near = id
    }
    if (w.platform) { this.resetTune(); return }
    if (w.onIsland) {
      if (!this.rainbow || w.flight.stage !== 'ground') this.resetTune()
      if (w.flight.stage !== 'ground') {
        this.hint = '回音屿 · 云上草坪'
        return
      }
      if (record.route === 2 || record.bonded.includes('drake') || (!this.rainbow && weather !== 1)) {
        if (distance(p, island) <= 9 && this.quiet(w) && !this.bell) this.action = '敲响古钟'
        this.hint =
          record.route === 2
            ? '到草坪中心停步敲钟'
            : record.bonded.includes('drake')
              ? '回音屿 · 天空合奏'
              : '虹羽龙 · 先选细雨再转晴'
        return
      }
    } else if (record.route >= 2 && distance(p, island) < 68 && (!id || id === 'pip')) {
      this.hint =
        w.flight.stage !== 'fly'
          ? '回音屿 · 从岛外起飞'
          : distance(p, island) <= 15
            ? '岛心 · 悬停后降落'
            : '上升气流 · 飞向岛心'
      return
    } else if (record.route === 1 && distance(p, gate) < 35) this.hint = '西行穿过金环 · 离地 10 米以上'
    if (!id || (id !== 'whale' && record.bonded.includes(id))) return
    if (isSinger(id)) return this.duet(id, w, hour, dt, record)
    const entry = species[id]
    const ready = this.ready(id, w, hour)
    if (id === 'whale' && this.passage) {
      this.hint = '鲸歌回响 · 可暂停摄影'
      if (this.passage.age < 3 || record.bonded.includes(id)) return
    } else {
      if (!ready || (id === 'luna' && !this.light) || id === 'whale') {
        this.elapsed = 0
        this.light = false
        if (ready) this.action = id === 'luna' ? '点亮窗灯' : '呼唤巨鲸'
        this.hint =
          id === 'wool'
            ? '云朵羊 · 停步两秒'
            : id === 'fin'
              ? '玻璃飞鱼 · 离地 4～16 米前飞'
              : id === 'luna'
                ? hour === 3
                  ? '月光蝶 · 林口停稳'
                  : '月光蝶 · 星夜再来'
                : hour === 0
                  ? '巨鲸 · 10 米以上悬停'
                  : '巨鲸 · 清晨再来'
        if (this.action) this.hint = entry.name + ' · 等待回应'
      } else {
        this.elapsed += dt
        this.hint =
          entry.name +
          ' · ' +
          (id === 'fin' ? '伴飞' : '靠近中') +
          ' ' +
          Math.min(100, Math.floor(50 * this.elapsed)) +
          '%'
      }
    }
    const complete = id === 'whale' ? !!this.passage : this.elapsed >= 2 - 1e-8
    const spotted = id === 'whale' ? complete : id === 'luna' ? hour === 3 : w.flight.height < 30
    const first = spotted && !record.met[id]
    if (first) record.met[id] = { x: Math.round(p.x), z: Math.round(p.z) }
    if (complete) {
      record.bonded.push(id)
      if (id !== 'whale') record.flying.push(id)
      this.elapsed = 0
      this.light = false
      this.hint = ''
      return id
    }
    if (first) return 'seen'
  }
}
