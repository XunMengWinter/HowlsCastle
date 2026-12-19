import type { Kind } from './encounters'
import type { Journey } from '../journey'

// The same renderers work with a live trip and a cruise stage. In particular
// they cannot call Journey.update, mark, collect or save.
export type SkyView = {
  readonly data: Pick<Journey['data'], 'sky' | 'clouds' | 'target'>
  readonly sky: Journey['sky']
  readonly clouds: Journey['clouds']
  readonly revisit: Journey['revisit']
  readonly cruising?: boolean
  readonly presence?: Partial<Record<Kind, number>>
}
