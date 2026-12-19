import { complete, type CloudLog } from '../clouds/routes.ts'
import { kinds, type Kind, type SkyRecord } from '../skyfolk/encounters.ts'

export const seeds = {
  daisy: { name: '白雏菊', petal: '#fff9d8', heart: '#ffae27' },
  poppy: { name: '虞美人', petal: '#ff5f55', heart: '#562a38' },
  bell: { name: '蓝铃兰', petal: '#7198ff', heart: '#dcefff' },
  sun: { name: '小向日葵', petal: '#ffb519', heart: '#733524' },
  moon: { name: '月露花', petal: '#86ffdc', heart: '#fff5be' },
}
export type Seed = keyof typeof seeds
export const seedIds = Object.keys(seeds) as Seed[]
export const trees = { bare: '不种树', sakura: '晚樱', maple: '金枫', pine: '青松' }
export const trims = { bare: '不悬挂', flags: '彩旗', bells: '铜铃', lamps: '纸灯' }
export const tokens = { bare: '不摆放', wind: '风帆港风车', ice: '琉璃庭晶树', flame: '千灯洲宫灯', stars: '遗迹星盘' }
export type Guest = Exclude<Kind, 'whale'>
export const guestIds = kinds.filter((id): id is Guest => id !== 'whale')
export type Bed = { seed: Seed; growth: number; watered: boolean }
export type Home = {
  built: boolean
  tree: keyof typeof trees
  trim: keyof typeof trims
  token: keyof typeof tokens
  beds: (Bed | null)[]
  guests: (Guest | null)[]
  garlands: Partial<Record<Guest, Seed>>
  pressed: Seed[]
}
export function emptyHome(): Home {
  return {
    built: false,
    tree: 'bare',
    trim: 'bare',
    token: 'bare',
    beds: [null, null, null],
    guests: [null, null],
    garlands: {},
    pressed: [],
  }
}
export function starter(home: Home) {
  home.built = true
  home.tree = 'sakura'
  home.trim = 'flags'
  home.beds = (['daisy', 'poppy', 'bell'] as Seed[]).map((seed) => ({ seed, growth: 1, watered: false }))
}
export function canPlant(home: Home, id: Seed) {
  return id !== 'moon' || home.pressed.length >= 3
}
export function plant(home: Home, index: number, seed: Seed | null) {
  if (index < 0 || index >= 3 || !Number.isInteger(index) || (seed && !canPlant(home, seed))) return
  if (home.beds[index]?.seed === seed) return
  home.beds[index] = seed ? { seed, growth: 0, watered: false } : null
}
export function water(b: Bed) {
  if (b.watered || b.growth >= 1) return false
  b.watered = true
  b.growth = Math.min(1, b.growth + 0.45)
  return true
}
export function press(home: Home, i: number) {
  const bed = home.beds[i]
  if (!bed || bed.growth < 1 || home.pressed.includes(bed.seed)) return false
  home.pressed.push(bed.seed)
  return true
}
export function invite(home: Home, index: number, id: Guest | null, sky: SkyRecord) {
  if ((index !== 0 && index !== 1) || (id && !sky.bonded.includes(id))) return
  const prev = home.guests[index]
  if (id && home.guests[1 - index] === id) home.guests[1 - index] = prev
  home.guests[index] = id
}
export function present(home: Home, seat: number, index: number) {
  const id = home.guests[seat],
    bed = home.beds[index]
  if (!id || !bed || bed.growth < 1) return false
  home.garlands[id] = bed.seed
  bed.growth = 0.25
  bed.watered = false
  return true
}
export function validHome(h: Home, sky: SkyRecord, clouds: CloudLog) {
  if (
    !h ||
    typeof h.built !== 'boolean' ||
    !Object.hasOwn(trees, h.tree) ||
    !Object.hasOwn(trims, h.trim) ||
    !Object.hasOwn(tokens, h.token) ||
    (h.token !== 'bare' && !complete(clouds, h.token))
  )
    return false
  if (
    !Array.isArray(h.pressed) ||
    new Set(h.pressed).size !== h.pressed.length ||
    !h.pressed.every((id) => seedIds.includes(id)) ||
    (h.pressed.includes('moon') && h.pressed.length < 4)
  )
    return false
  if (
    !h.garlands ||
    typeof h.garlands !== 'object' ||
    Array.isArray(h.garlands) ||
    !Object.entries(h.garlands).every(
      ([id, seed]) =>
        guestIds.includes(id as Guest) &&
        sky.bonded.includes(id as Guest) &&
        seedIds.includes(seed) &&
        canPlant(h, seed),
    )
  )
    return false
  if (
    !Array.isArray(h.guests) ||
    h.guests.length !== 2 ||
    (h.guests[0] && h.guests[0] === h.guests[1]) ||
    !h.guests.every(
      (id) => id === null || (guestIds.includes(id) && sky.bonded.includes(id) && !sky.flying.includes(id)),
    )
  )
    return false
  return (
    Array.isArray(h.beds) &&
    h.beds.length === 3 &&
    h.beds.every(
      (b) =>
        b === null ||
        (b &&
          seedIds.includes(b.seed) &&
          canPlant(h, b.seed) &&
          Number.isFinite(b.growth) &&
          b.growth >= 0 &&
          b.growth <= 1 &&
          typeof b.watered === 'boolean'),
    )
  )
}
export function grow(h: Home, dt: number, weather: number, speed: number) {
  if (!h.built || dt <= 0) return false
  let flowered = false
  const rate = ((weather === 1 ? 2 : 1) * (speed > 0.5 ? 1.5 : 1)) / 45
  for (const b of h.beds)
    if (b && b.growth < 1) {
      b.growth = Math.min(1, b.growth + dt * rate)
      if (b.growth > 1 - 1e-8) {
        b.growth = 1
        flowered = true
      }
    }
  return flowered
}
