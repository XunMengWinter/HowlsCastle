import { Pilot } from './pilot.ts'

export const outfits = ['saved', 'spring', 'autumn', 'plain'] as const
export type Outfit = (typeof outfits)[number]
export const cruiseSlot = 'howls-castle.cruise'
type Store = Pick<Storage, 'getItem' | 'setItem'>

// No exploration key is read here. A storage-denied tab can still return to
// the last pose until the tab closes.
export class CruiseBookmark {
  private store?: Store
  private recent?: string
  constructor(storage: () => Store = () => window.localStorage) {
    try {
      this.store = storage()
    } catch {
      /* Private browsing may deny access entirely. */
    }
  }
  get temporary() {
    return !this.store
  }
  load() {
    let raw: string | null | undefined = this.recent
    try {
      if (this.store) raw = this.store.getItem(cruiseSlot)
    } catch {
      this.store = undefined
    }
    if (raw) {
      try {
        const record = JSON.parse(raw)
        if ([1, 2].includes(record?.version) && typeof record.follow === 'boolean') {
          const outfit: Outfit | undefined = outfits.includes(record.outfit) ? record.outfit : undefined
          return { pilot: Pilot.resume(record.pose, record.version), follow: record.follow, outfit }
        }
      } catch {
        /* Discard only this route's incompatible bookmark. */
      }
    }
    return { pilot: new Pilot(), follow: false, outfit: undefined }
  }
  save(pilot: Pilot, follow: boolean, outfit: Outfit = 'saved') {
    this.recent = JSON.stringify({ version: 2, pose: pilot.snapshot, follow, outfit })
    try {
      this.store?.setItem(cruiseSlot, this.recent)
    } catch {
      this.store = undefined
    }
  }
}
