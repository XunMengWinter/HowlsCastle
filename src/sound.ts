import type { Flight } from './flight'

export class Soundscape {
  ctx?: AudioContext
  master?: GainNode
  wind?: GainNode
  noise?: AudioBuffer
  enabled = false
  next = 0
  tick = 0
  toggle() {
    if (!this.ctx) {
      const c = (this.ctx = new AudioContext())
      this.master = c.createGain()
      this.master.gain.value = 0
      this.master.connect(c.destination)
      const buf = (this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate)),
        data = buf.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
      const n = c.createBufferSource(),
        filter = c.createBiquadFilter()
      n.buffer = buf
      n.loop = true
      filter.frequency.value = 510
      this.wind = c.createGain()
      n.connect(filter).connect(this.wind).connect(this.master)
      n.start()
    }
    this.enabled = !this.enabled
    this.ctx.resume()
    this.master!.gain.setTargetAtTime(this.enabled ? 0.35 : 0, this.ctx.currentTime, 0.16)
    return this.enabled
  }
  tone(hz: number, to: number, volume: number, len: number, type: OscillatorType = 'sine', delay = 0) {
    if (!this.enabled) return
    const c = this.ctx!,
      start = c.currentTime + delay,
      o = c.createOscillator(),
      g = c.createGain()
    o.type = type
    o.frequency.setValueAtTime(hz, start)
    o.frequency.exponentialRampToValueAtTime(to, start + len)
    g.gain.setValueAtTime(0, start)
    g.gain.linearRampToValueAtTime(volume, start + 0.021)
    g.gain.exponentialRampToValueAtTime(0.0001, start + len)
    o.connect(g).connect(this.master!)
    o.start(start)
    o.stop(start + len)
  }
  land() {
    this.tone(102, 31, 0.49, 0.65)
    this.tone(179, 61, 0.15, 0.3, 'triangle')
    this.tone(650, 531, 0.037, 0.19, 'triangle', 0.11)
  }
  update(t: number, rain: number, flight: Flight, coast = 0) {
    if (!this.enabled) return
    const now = this.ctx!.currentTime
    const rush = flight.spread * (0.13 + 0.021 * Math.abs(flight.velocity) +
      0.48 * flight.power * Math.max(0, sin(flight.beat)) ** 2)
    const tide = coast * (.09 + .44 * (.5 + .5 * sin(t * 1.26 + .39 * sin(t * .61))) ** 3)
    this.wind!.gain.setTargetAtTime(0.18 + rain * 0.58 + 0.078 * sin(t * 0.46) + rush + tide, now, 0.12)
    if (now < this.next) return
    const i = this.tick++ % 24
    const key = [0, 7, 12, 16, 19, 23, 14, 7, -3, 4, 9, 12, 16, 21, 19, 12, -5, 2, 7, 11, 14, 19, 16, 7][i]
    const hz = 220 * 2 ** (key / 12)
    this.tone(hz, hz, 0.102, 2.8)
    this.tone(hz * 2, hz * 2.001, 0.025, 1.7)
    if (i % 8 === 0) this.tone(hz / 2, hz / 2, 0.12, 5, 'triangle')
    this.next = now + (i % 8 === 7 ? 2.6 : 0.56)
  }
}
const { sin } = Math
