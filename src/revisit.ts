import { distance, regionIds, sites, type Point, type Region, type Site } from './world.ts'
import type { Walker } from './walk.ts'

export const hours = ['清晨', '午后', '黄昏', '星夜']
export const cards = {
  prairie: {
    x: 102, z: -4, hour: 0, site: 'bridge', title: '第一缕风',
    hint: '清晨，在石桥西端的石碑旁停步两秒，看看风帆的影子。',
    caption: '桥灯还没睡醒，第一缕风已翻过草坡。',
  },
  lake: {
    x: 219, z: 68, hour: 1, site: 'cape', title: '湖面的第二片天',
    hint: '午后，飞到白石岬西侧的银色水光上方，离地 12～30 米悬停两秒。',
    caption: '一只船从云上驶过，水里又多了一片天。',
  },
  wheat: {
    x: -31, z: 114, hour: 2, site: 'scarecrow', title: '麦浪来信',
    hint: '黄昏，到稻草人坡西侧的田埂停步两秒，等红围巾随风展开。',
    caption: '麦浪一行接一行，写到天边的红屋顶。',
  },
  forest: {
    x: 214, z: 191, hour: 3, site: 'oak', title: '萤火之门',
    hint: '星夜，从林口沿蓝光走到古树南边。落地靠近萤火门下的木箱，点「开启」。',
    caption: '那些微小的光，今晚为你留了一扇门。',
  },
} as const satisfies Record<Region, Point & {
  hour: number, site: Site, title: string, hint: string, caption: string
}>

// Map pins are public landmarks. Do not expose the night chest in the chart or save target.
export const vicinity = (id: Region) => sites[cards[id].site]
export const range = 15, bellRange = 12, clueRange = 35
export const watchSeconds = 2
export const low = 12, high = 30

export function ready(w: Walker, id: Region) {
  const f = w.flight
  const settled = id === 'lake'
    ? f.stage === 'fly' && f.height >= low && f.height <= high
    : f.stage === 'ground'
  return settled && w.horizontalSpeed < .5
}

export class Revisit {
  hour = 1
  near: Region | undefined
  watching: Region | undefined
  elapsed = 0
  grace = 0

  // Manual selection invalidates any grace. The clock may finish a watch that
  // already started but can never start a new one in the wrong hour.
  setTime(hour: number, automatic: boolean, eligibleAtBox: boolean) {
    this.grace = automatic && this.hour === cards.forest.hour && eligibleAtBox ? 5 : 0
    if (!automatic) this.stop()
    this.hour = hour
  }
  private stop() {
    this.elapsed = 0
    this.watching = undefined
  }
  get night() {
    return this.hour === cards.forest.hour || this.grace > 0
  }
  update(w: Walker, dt: number, opened: Region[], collected: Region[]) {
    const atBox = distance(w.position, cards.forest) <= bellRange
    this.grace = atBox && this.grace > dt + 1e-8 ? this.grace - dt : 0
    this.near = regionIds.find((id) => opened.includes(id) && !collected.includes(id) &&
      distance(w.position, cards[id]) <= clueRange)
    const id = this.near
    if (id && id !== 'forest' && (this.hour === cards[id].hour || this.watching === id) &&
      distance(w.position, cards[id]) <= range && ready(w, id)) {
      if (this.watching !== id) this.elapsed = 0
      this.watching = id
      this.elapsed += dt
      if (this.elapsed + 1e-8 < watchSeconds) return
      this.stop()
      this.near = undefined
      return id
    }
    this.stop()
  }
}
