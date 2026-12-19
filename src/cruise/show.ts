import { CloudJourney, freshClouds, ids, paths } from '../clouds/routes.ts'
import { Encounters, kinds, skyRecord, type Kind } from '../skyfolk/encounters.ts'
import { emptyHome, starter, type Home } from '../home/state.ts'
import { Revisit } from '../revisit.ts'
import type { Outfit } from './bookmark.ts'
import type { Pilot } from './pilot.ts'
import { chapters, course } from './route.ts'

const stageIndex = Object.fromEntries(ids.map((id) => [id, course.findIndex(({ to }) => to.highlight === id)]))

// The stage never receives a Journey or a store. Build only the visual facts
// for the current shot, so a jump and a reload give the same performance.
export class CruiseShow {
  readonly cruising = true
  readonly presence: Partial<Record<Kind, number>> = {}
  private fade: Partial<Record<Kind, number>> = {}
  readonly revisit = new Revisit()
  readonly clouds = new CloudJourney()
  readonly data = { sky: skyRecord(), clouds: freshClouds(), target: null }
  sky = new Encounters()
  private previous?: Pilot
  private spring = emptyHome()
  private autumn = emptyHome()
  private plain = emptyHome()
  constructor() {
    starter(this.spring)
    starter(this.autumn)
    this.autumn.tree = 'maple'
    this.autumn.trim = 'lamps'
    const c = this.data.clouds
    for (const id of ids) c.passed[id] = paths[id].length
  }
  appearance(outfit: Outfit, saved: Home) {
    return outfit === 'saved' ? saved : this[outfit]
  }
  update(p: Pilot, home: Home, dt: number) {
    const jump = this.previous !== p
    if (jump) {
      this.previous = p
      this.sky = new Encounters()
    }
    const { sky, clouds } = this
    const c = this.data.clouds
    const at = p.highlight,
      age = p.waiting
    this.revisit.hour = p.hour
    sky.weather = p.weather
    // Let one flock leave as the next joins. Named jumps start fully framed.
    const { cast } = chapters[p.chapter]
    const flock = this.data.sky.flying
    flock.length = 0
    for (const id of kinds) {
      const on = cast.includes(id) && (!home.built || !home.guests.some((guest) => guest === id))
      const prev = this.fade[id] ?? 0
      const n = jump ? +on : on ? Math.min(1, prev + dt * 0.65) : Math.max(0, prev - dt * 0.65)
      this.fade[id] = n
      this.presence[id] = n * n * (3 - 2 * n)
      if (this.presence[id]) flock.push(id)
    }
    this.data.sky.route = p.name === '回音屿' || p.name === '水晶湖泊' ? 3 : 0
    sky.bell = at === 'echo' ? Math.max(0, 8 - age) : 0
    sky.rainbow = p.name === '回音屿' ? 1 : 0
    sky.passage = at === 'whale' ? { ...p.point, y: p.actor.position.y, age, heading: Math.PI / 2 } : undefined
    // Reveal the set pieces at their approach. A chapter can be selected
    // without first playing through its predecessors.
    const phase = (id: (typeof ids)[number]) => (p.index > stageIndex[id] ? Infinity : at === id ? age : 0)
    c.sails = phase('wind') >= 1.5
    c.petals = [0, 1, 3, 7][Math.min(3, Math.floor(phase('ice')))]
    c.lights = Math.min(3, Math.floor(phase('flame') / 1.5))
    c.crowned = phase('stars') >= 2
    clouds.source = at === 'echo' || at === 'whale' ? undefined : at
    clouds.inlaid = at === 'stars' ? Math.min(3, Math.floor(age * 1.5)) : 0
    clouds.burst = clouds.source ? Math.max(0, 10 - age) : 0
  }
}
