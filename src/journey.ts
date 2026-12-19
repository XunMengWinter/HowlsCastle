import { emptyHome, grow, validHome, type Home } from './home/state.ts'
import { CloudJourney, freshClouds, havens, ids, routeAt, validClouds, visible, type Haven } from './clouds/routes.ts'
import { island, islandTarget, landingRadius } from './skyfolk/islet.ts'
import { Encounters, skyRecord, validSky } from './skyfolk/encounters.ts'
import { books, destination, districts, districtOf, nextVisit, places, placeIds, visitAt, type District, type Place } from './east/trails.ts'
import { atCrest, atFarm, crest, footprints, isCrestTarget, isFarmTarget, isPastureTarget,
  type Footprint } from './pasture/range.ts'
import { bellRange, cards, Revisit } from './revisit.ts'
import { relocate, room } from './collision.ts'
import { nextStation, stationAt, stationIds, stations, stationTarget, type Station } from './snow/terrain.ts'
import type { Walker } from './walk.ts'
import { area, boxes, cell, distance, grid, inside, north, oldGrid, oldNorth, regionAt, regionIds, rows,
  safeGround, sites, siteIds, tile, type Point, type Region, type Site, type Zone } from './world.ts'

export const slot = 'howls-castle.journey'

function blank() {
  return {
    home:emptyHome(), clouds:freshClouds(), sky: skyRecord(), version: 3, cards: [] as Region[], world: 'four-regions-3', seed: 789,
    safe: { x: 0, z: 0, heading: 0 } as Point & {heading:number,island?:true | Haven},
    pasture: [] as Footprint[],
    snow: [] as Station[], north: false,
    eastern: [] as Place[], trips: [] as District[],
    visited: [] as Region[], found: [] as Site[], opened: [] as Region[], completed: false,
    target: null as Point | null, fog: Array<number>(grid * rows).fill(0),
  }
}
type RecordData = ReturnType<typeof blank>
function point(p: Point) {
  return p && Number.isFinite(p.x) && Number.isFinite(p.z)
}
function validIds(ids: unknown, known: string[]) {
  return Array.isArray(ids) && ids.every((id) => known.includes(id)) && new Set(ids).size === ids.length
}
function restore(raw: string): RecordData {
  const data = JSON.parse(raw)
  const ref = blank()
  const legacy = data?.version === 1 && data.world === 'windmill-1'
  const south = data?.world === 'four-regions-1'
  const narrow = south || data?.world === 'four-regions-2'
  const oldRows = south ? oldGrid : rows
  if (!data || data.seed !== ref.seed || !Array.isArray(data.fog) ||
    data.fog.length !== (legacy ? 56 * 56 : narrow ? oldGrid * oldRows : grid * rows) ||
    !data.fog.every((n: unknown) => n === 0 || n === 1) ||
    (data.target !== null && (!point(data.target) || !inside(data.target) ||
      (south && data.target.z < oldNorth) || (narrow && data.target.x > area.x + area.radius))) ||
    (data.safe !== null && (!point(data.safe) || !Number.isFinite(data.safe.heading) ||
      Math.max(Math.abs(data.safe.x), Math.abs(data.safe.z)) > 1e7))) {
    throw new Error('不兼容的旅行记录')
  }
  if (!data.safe) data.safe = ref.safe
  if(data.clouds===undefined)data.clouds=freshClouds()
  if(!validClouds(data.clouds))throw Error('云端航图损坏')
  if(data.safe.island!==undefined && data.safe.island!==true) {
    const id=data.safe.island as Haven
    if(!ids.includes(id)||!visible(data.clouds,id)||distance(data.safe,havens[id])>landingRadius+.001)
      throw Error('云端落脚点损坏')
  }
  if(legacy && data.safe.island!==undefined) throw Error('旧记录损坏')
  if (legacy) {
    if (!['prairie', 'village', 'windChime'].every((k) => typeof data[k] === 'boolean')) throw Error('旧记录损坏')
    if (data.prairie) ref.visited.push('prairie')
    if (data.village) ref.found.push('village')
    if (data.windChime) ref.opened.push('prairie')
    ref.safe = data.safe
    ref.target = data.target
    // Both maps use four-metre cells. Copy by world coordinates, not array index.
    data.fog.forEach((seen: number, i: number) => {
      const p = tile({ x: -80 + i % 56 * 4, z: -112 + Math.floor(i / 56) * 4 })
      ref.fog[p.z * grid + p.x] = seen
    })
    return ref
  }
  if (data.version === 2) {
    data.version = ref.version
    data.cards = []
  }
  // The older surveys both begin at x = -92. Retain every original
  // cell's world position across the north extension and the new row stride.
  if (narrow) {
    const offset = rows - oldRows
    for (let z = 0; z < oldRows; z++) for (let x = 0; x < oldGrid; x++)
      ref.fog[(z + offset) * grid + x] = data.fog[z * oldGrid + x]
    data.fog = ref.fog
    data.world = ref.world
    if (south) {
      data.snow = []
      data.north = false
    }
    data.eastern = []
    data.trips = []
  }
  if (data.sky === undefined) data.sky = skyRecord()
  if (data.sky && typeof data.sky === 'object') {
    if(data.sky.route===undefined) data.sky.route=0
    if(data.sky.trust===undefined) data.sky.trust={}
  }
  if (data.safe.island === true && (data.sky?.route<2 ||
      distance(data.safe,island)>landingRadius+.001)) throw Error('岛上位置损坏')
  if (!validSky(data.sky)) throw Error('天空图鉴损坏')
  if (data.home === undefined) data.home=emptyHome()
  if (!validHome(data.home,data.sky,data.clouds)) throw Error('家园记录损坏')
  if (!validIds(data.eastern, placeIds) || !validIds(data.trips, districts)) throw Error('东部旅行记录损坏')
  if (typeof data.north !== 'boolean' || !validIds(data.snow, stationIds)) throw Error('雪山足迹损坏')
  // The two optional pasture stops never count towards the original eight sites.
  if (data.pasture === undefined) data.pasture = []
  if (!validIds(data.pasture, [...footprints])) throw Error('牧场足迹损坏')
  if (data.version !== ref.version || data.world !== ref.world ||
      !validIds(data.visited, regionIds) || !validIds(data.found, siteIds) || !validIds(data.opened, regionIds) ||
      !validIds(data.cards, regionIds) || !data.cards.every((id: Region) => data.opened.includes(id)) ||
      data.completed !== (data.found.length === siteIds.length && data.opened.length === regionIds.length)) {
    throw Error('探索进度损坏')
  }
  return data
}

type Store = Pick<Storage, 'getItem' | 'setItem'>
// Scene renderers can read travel state, but have no storage or reward actions.
export type SceneProgress = Pick<Journey, 'active' | 'nightBox' | 'signal' | 'data' | 'revisit'> & { readonly cruising?: boolean }

export class Journey {
  clouds = new CloudJourney()
  sky = new Encounters()
  data = blank()
  revisit = new Revisit()
  newCard?: Region
  newLetter?: District
  // A repeatable exchange between the lamp and the offshore sailboat.
  // This cue has no permanent reward and only advances during play.
  signal = 0
  canSignal(w: Walker) {
    return this.active && w.flight.stage === 'ground' && visitAt(w.position, 18) === 'beacon'
  }
  flash(w: Walker) {
    if (this.signal > 0 || !this.canSignal(w)) return false
    this.signal = 6
    return true
  }
  adjusted = false
  active = false
  exists = false
  damaged = false
  temporary = false
  fogVersion = 0
  private elapsed = 0
  private dwell = 0
  private current: Zone | null = null
  celebration = false
  private previous?: Point
  private store?: Store

  constructor(storage: () => Store = () => window.localStorage) {
    let raw: string | null
    try {
      this.store = storage()
      raw = this.store.getItem(slot)
    } catch {
      this.temporary = true
      return
    }
    if (raw === null) return
    try {
      this.data = restore(raw)
      this.exists = true
    } catch {
      this.damaged = true
    }
  }
  start(reset = false) {
    if (this.damaged && !reset) return false
    if (reset) {
      this.data = blank()
      this.damaged = this.exists = false
    }
    const safe = this.data.safe
    const next = safe.island ? safe : relocate(safe)
    this.adjusted = next !== safe
    if (this.adjusted) this.data.safe = { ...next, heading: safe.heading }
    this.clouds = new CloudJourney()
    this.sky = new Encounters()
    this.revisit = new Revisit()
    this.newCard = undefined
    this.newLetter = undefined
    this.signal = 0
    this.active = true
    this.dwell = this.elapsed = 0
    this.previous = undefined
    this.current = null
    this.celebration = false
    this.fogVersion++
    this.exists = true
    this.save()
    return true
  }
  arrange(home:Home) {
    if (!this.active) return false
    const sky=this.data.sky
    const flying=sky.flying.filter(id=>!home.guests.some(g=>g===id))
    if(!validHome(home,{...sky,flying},this.data.clouds))return false
    // Leaving a berth returns the old guest to its roaming flock.
    for(const old of this.data.home.guests){
      if(old&&!home.guests.includes(old)&&!flying.includes(old))flying.push(old)
    }
    sky.flying=flying
    this.data.home=home
    this.save()
    return true
  }
  recall(id: (typeof this.data.sky.flying)[number]){
    if (!this.active || id === 'whale' || !this.data.sky.bonded.includes(id)) return
    const slot=this.data.home.guests.findIndex(g=>g===id)
    if(slot>=0)this.data.home.guests[slot]=null
    if(!this.data.sky.flying.includes(id))this.data.sky.flying.push(id)
    this.save()
  }
  save() {
    if (!this.active || this.damaged || this.temporary) return
    try {
      this.store!.setItem(slot, JSON.stringify(this.data))
    } catch {
      this.temporary = true
    }
  }
  leave() {
    this.save()
    this.active = false
  }
  mark(p: Point | null) {
    if (!this.active || (p && !inside(p))) return
    this.data.target = p && { x: p.x, z: p.z }
    this.save()
  }
  nearby(w: Walker, radius = 30) {
    if (!this.active) return
    return regionIds.find((id) => !this.data.opened.includes(id) && distance(w.position, boxes[id]) <= radius)
  }
  setTime(hour: number, w: Walker, automatic = false) {
    if (!this.active) return
    this.revisit.setTime(hour, automatic, this.atNightBox(w))
  }
  get nightBox() {
    return this.active && this.revisit.night && this.data.opened.includes('forest')
  }
  private atNightBox(w: Walker) {
    return this.nightBox && w.flight.stage === 'ground' && distance(w.position, cards.forest) <= bellRange
  }
  canOpen(w: Walker) {
    return w.flight.stage === 'ground' && (!!this.nearby(w, bellRange) ||
      (this.atNightBox(w) && !this.data.cards.includes('forest')))
  }
  private collect(id: Region) {
    this.data.cards.push(id)
    this.save()
    this.newCard = id
  }
  private checkCompletion() {
    const d = this.data
    if (!d.completed && d.found.length === siteIds.length && d.opened.length === regionIds.length) {
      d.completed = true
      this.celebration = true
    }
  }
  open(w: Walker) {
    if (!this.canOpen(w)) return false
    const id = this.nearby(w, bellRange)
    if (!id) {
      this.collect('forest')
      return true
    }
    this.data.opened.push(id)
    this.checkCompletion()
    this.save()
    return true
  }
  private reveal(p: Point, radius: number) {
    if (!inside(p)) return
    const center = tile(p)
    const n = Math.ceil(radius / cell)
    for (let z = Math.max(0, center.z - n); z <= Math.min(rows - 1, center.z + n); z++) {
      for (let x = Math.max(0, center.x - n); x <= Math.min(grid - 1, center.x + n); x++) {
        const i = z * grid + x
        if (this.data.fog[i]) continue
        const dx = (x + 0.5) * cell + area.x - area.radius - p.x
        const dz = (z + 0.5) * cell + north - p.z
        if (dx * dx + dz * dz <= radius * radius) {
          this.data.fog[i] = 1
          this.fogVersion++
        }
      }
    }
  }
  update(w: Walker, dt: number, weather=0) {
    if (!this.active) return []
    const { position: p, heading, flight } = w
    const events: string[] = []
    if(grow(this.data.home,dt,weather,w.horizontalSpeed)){
      events.push('露台开花了 · 回家压制花签')
      this.save()
    }
    if (this.signal > 0) {
      const prior = this.signal
      this.signal = Math.max(0, prior - dt)
      if (prior > 3.2 && this.signal <= 3.2 && this.canSignal(w)) events.push('海上的白帆回了灯号')
    }
    if (flight.stage === 'ground') {
      if (w.onIsland) this.data.safe = {x:p.x,z:p.z,heading,island:w.platform??true}
      else if(safeGround(p) && room(p)) this.data.safe = {x:p.x,z:p.z,heading}
    }
    if(w.platform){
      if(flight.stage==='ground' && routeAt(this.data.target)===w.platform) this.data.target=null
      this.previous={x:p.x,z:p.z}
      this.elapsed+=dt
      if(this.elapsed>=5){this.save();this.elapsed=0}
      return events
    }
    const radius = flight.height > 0 ? 65 : 35
    const prev = this.previous ?? p
    const steps = Math.max(1, Math.ceil(distance(p, prev) / cell))
    for (let i = 1; i <= steps; i++) {
      const x = prev.x + (p.x - prev.x) * i / steps, z = prev.z + (p.z - prev.z) * i / steps
      this.reveal({ x, z }, radius)
      for (const id of siteIds) {
        if (!this.data.found.includes(id) && distance({ x, z }, sites[id]) <= 25) {
          this.data.found.push(id)
          events.push('发现' + sites[id].name + ' · 地标 ' + this.data.found.length + '/' + siteIds.length)
          this.checkCompletion()
        }
      }
      if (this.data.target && !routeAt(this.data.target) && !islandTarget(this.data.target) && !isPastureTarget(this.data.target) && !stationTarget(this.data.target) && !destination(this.data.target) &&
          distance({ x, z }, this.data.target) <= 15) {
        this.data.target = null
        events.push('已抵达目的地')
      }
    }
    if (flight.stage === 'ground') {
      const { pasture, target } = this.data
      if(w.onIsland && islandTarget(target)) this.data.target=null
      const visit = visitAt(p)
      if (visit) {
        const district = districtOf(visit), track = this.data.eastern
        if (!track.includes(visit)) {
          track.push(visit)
          const count = books[district].stops.filter(id => track.includes(id)).length
          events.push(places[visit].name + ' · ' + books[district].name + ' ' + count + '/3')
          if (count === 3) this.newLetter = district
        }
        if (destination(target) === visit) {
          const next = nextVisit(district, track)
          this.data.target = next ? { x: places[next].x, z: places[next].z } : null
          if (!events.length) events.push('已抵达' + places[visit].name)
        }
      }
      const station = stationAt(p)
      if (station) {
        const track = this.data.snow
        if (!track.includes(station)) {
          track.push(station)
          events.push(stations[station].name + ' · 雪山足迹 ' + track.length + '/3')
        }
        if (stationTarget(target) === station) {
          const next = nextStation(track)
          this.data.target = next ? { x: stations[next].x, z: stations[next].z } : null
          if (!events.length) events.push('已抵达' + stations[station].name)
        }
      }
      const stop = atCrest(p) && distance(p, crest) <= 15 ? 'crest' :
        atFarm(p) ? 'flock' : null
      if (stop) {
        if (!pasture.includes(stop)) {
          pasture.push(stop)
          events.push((stop === 'crest' ? '山脊远眺' : '牧羊人的问候') + ' · 牧场足迹 ' + pasture.length + '/2')
        }
        if ((stop === 'crest' && isCrestTarget(target)) || (stop === 'flock' && isFarmTarget(target))) {
          this.data.target = stop === 'flock' && !pasture.includes('crest') ? { ...crest } : null
          if (!events.length) events.push('已抵达目的地')
        }
      }
    }
    this.previous = { x: p.x, z: p.z }
    const region = regionAt(p)
    if (this.current !== region) this.dwell = 0
    this.current = region
    this.dwell += dt
    if (region === 'blossom' || region === 'coast') {
      if (this.dwell >= 1 && !this.data.trips.includes(region)) {
        this.data.trips.push(region)
        events.push(region === 'blossom' ? '进入樱花谷 · 沿花径走向红桥' : '进入海边小镇 · 沿石板路走向港口')
      }
    } else if (region === 'snow') {
      if (!this.data.north && this.dwell >= 1) {
        this.data.north = true
        events.push('进入北境雪山 · 沿红白雪标登山')
      }
    } else if (region && this.dwell >= 1 && !this.data.visited.includes(region)) {
      this.data.visited.push(region)
      events.push(region)
    }
    const card = this.revisit.update(w, dt, this.data.opened, this.data.cards)
    if (card) this.collect(card)
    this.elapsed += dt
    if (events.length || this.elapsed >= 5) {
      this.save()
      this.elapsed = 0
    }
    return events
  }
}
