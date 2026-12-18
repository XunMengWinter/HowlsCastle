import { Pilot } from './pilot.ts'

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
        if (record?.version === 1 && typeof record.follow === 'boolean') {
          return { pilot: Pilot.resume(record.pose), follow: record.follow }
        }
      } catch {
        /* Discard only this route's incompatible bookmark. */
      }
    }
    return { pilot: new Pilot(), follow: false }
  }
  save(pilot: Pilot, follow: boolean) {
    this.recent = JSON.stringify({ version: 1, pose: pilot.snapshot, follow })
    try {
      this.store?.setItem(cruiseSlot, this.recent)
    } catch {
      this.store = undefined
    }
  }
}
