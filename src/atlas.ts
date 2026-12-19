import { ids,havens,visible,complete,available,next,routeAt } from './clouds/routes'
import { gate, island } from './skyfolk/islet'
import { pastureRoute } from './pasture/directions'
import { books, destination, districtOf, easternZone, placeIds, places, touring, type Place } from './east/trails'
import { gardenWeight } from './east/terrain'
import { alpineTarget, ascent, crags, iceRadius, snowLine, stationIds, stations, stationTarget,
  type Station } from './snow/terrain'
import { crest, crestTrail, isFarmTarget, isPastureTarget, pastureWeight, waterMeadow } from './pasture/range'
import { vicinity } from './revisit'
import type { Journey } from './journey'
import { area, cell, grid, rows, north, inside, tile, field, woodland, shore, paths, regions, sites, wayHome,
  siteIds, regionIds, type Point, type Site } from './world'
import { clamp, ground, noise, random, tau } from './math'
import type { Walker } from './walk'

const symbols = { village: '✣', bridge: '∩', dock: '⚓', cape: '▲', oak: '♣', gate: '✦', barn: '⌂', scarecrow: '✳' }
const side = grid * cell
const left = area.x - area.radius, top = north, span = rows*cell
const stops = [[waterMeadow, 'flock', '羊铃草地'], [crest, 'crest', '山脊牧场']] as const

// Bake a north-up relief from the same hills as the 3D meadow. Keep the
// unrevealed layer muted and free of icons, roads and treasure locations.
function terrain() {
  const map = document.createElement('canvas')
  map.width = side
  map.height = span
  const c = map.getContext('2d')!
  const rand = random(789)
  // Sample every two metres (half a discovery cell). The terrain is static;
  // navigation and markers remain vector overlays at full display density.
  for (let i = 0; i < side; i += 2) {
    for (let j = 0; j < span; j += 2) {
      const x = left + i, z = top + j
      const h = ground(x, z)
      const light = 65 + h * 1.8 + 12 * (ground(x + 1, z + 1) - h) + rand() * 4
      const bank = shore(x, z)
      const ice = snowLine(x,z)
      c.fillStyle = bank < 0 && x > 420 ? bank < -28 ? '#337d99' : '#54b6bb' :
        ice > .1 ? iceRadius(x, z) < 1 ? '#60b4c8' :
        'hsl(197,31%,' + (47 + ice*18 + h*.31 + rand()*6 + 19*(ground(x+1,z+1)-h)) + '%)' :
        bank < 0 ? (bank < -5 ? '#368ba4' : '#62b9b0') :
        bank < 3 ? (x > 134 && x < 280 && z > 15 ? '#a9cd71' : '#e6d396') :
        gardenWeight(x, z) > .37 ? '#e2acb4' : x > 368 ? '#ddc48c' : field(x, z) ? (i % 3 ? '#dbac50' : '#eac467') :
        woodland(x, z) < 1 ? '#548368' : 'hsl(' + (90 - h * 2) + ',34%,' + light + '%)'
      c.fillRect(i, j, 2, 2)
      if (Math.floor(h / 2) !== Math.floor(ground(x, z + 1) / 2)) {
        c.fillStyle = '#4858392a'
        c.fillRect(i, j, 2, 0.55)
      }
    }
  }
  c.translate(-left, -top)
  for (const [x,z,r] of crags) {
    c.fillStyle = '#3f657966'
    c.beginPath()
    c.moveTo(x-r,z+r*.72)
    c.lineTo(x,z-r*.83)
    c.lineTo(x+r,z+r*.72)
    c.fill()
    c.fillStyle = '#ffffffc9'
    c.beginPath()
    c.moveTo(x-r*.5,z-r*.055)
    c.lineTo(x,z-r*.83)
    c.lineTo(x+r*.55,z)
    c.lineTo(x,z-r*.21)
    c.fill()
  }
  for (let i = 0; i < 3500; i++) {
    const x = left + rand() * side, z = top + rand() * span
    if (z < -220) continue
    if (pastureWeight(x, z) > .05 || field(x, z) || shore(x, z) < 5 || (woodland(x, z) > 1 && noise(x / 23, z / 23) < 0.66)) continue
    c.fillStyle = '#31594b76'
    c.beginPath()
    c.moveTo(x - 1.36, z + 1)
    c.lineTo(x + 1.36, z + 1)
    c.lineTo(x, z - 2.8 - rand() * 1.4)
    c.fill()
  }
  c.beginPath()
  for (const path of paths) {
    c.moveTo(path[0].x, path[0].z)
    for (const p of path) c.lineTo(p.x, p.z)
  }
  c.lineCap = 'round'
  c.strokeStyle = '#96693699'
  c.lineWidth = 3.1
  c.stroke()
  c.strokeStyle = '#ffebbb'
  c.lineWidth = 2.2
  c.stroke()
  const fog = document.createElement('canvas')
  fog.width = map.width
  fog.height = map.height
  const f = fog.getContext('2d')!
  f.fillStyle = '#687e75'
  f.fillRect(0, 0, fog.width, fog.height)
  f.filter = 'blur(7px)'
  f.globalAlpha = 0.27
  f.drawImage(map, 0, 0)
  f.filter = 'none'
  f.globalAlpha = 1
  for (let i = 0; i < 28000; i++) {
    f.fillStyle = rand() > 0.5 ? '#f9efd81c' : '#16352c16'
    f.fillRect(rand() * fog.width, rand() * fog.height, 1.5, 1.5)
  }
  const layer = document.createElement('canvas')
  layer.width = map.width
  layer.height = map.height
  const g = layer.getContext('2d')!
  return (data: number[]) => {
    g.globalCompositeOperation = 'source-over'
    g.clearRect(0, 0, layer.width, layer.height)
    const size = layer.width / grid
    data.forEach((seen, i) => {
      if (seen) g.fillRect((i % grid) * size, Math.floor(i / grid) * size, size, size)
    })
    // Feather the edge of the square discovery cells without changing saved coverage.
    g.globalCompositeOperation = 'copy'
    g.filter = 'blur(3px)'
    g.drawImage(layer, 0, 0)
    g.filter = 'none'
    g.globalCompositeOperation = 'source-in'
    g.drawImage(map, 0, 0)
    g.globalCompositeOperation = 'destination-over'
    g.drawImage(fog, 0, 0)
    return layer
  }
}

export function atlas(j: Journey, w: Walker, onMark: (p: Point) => void) {
  const mini = document.querySelector<HTMLCanvasElement>('#mini')!
  const canvas = document.querySelector<HTMLCanvasElement>('#world')!
  let bake: ReturnType<typeof terrain>, layer: HTMLCanvasElement, version = -1
  let focus: Point = { ...area }, zoom = 1
  const scale = () => Math.max(1, Math.min(canvas.clientWidth - 8, canvas.clientHeight - 15)) / (2 * area.radius) * zoom
  const known = (id: Site) => {
    const { x, z } = tile(sites[id])
    return j.data.found.includes(id) || j.data.fog[z * grid + x]
  }
  const knownStop = ([site, id]: typeof stops[number]) => {
    const { x, z } = tile(site)
    return isPastureTarget(j.data.target) || j.data.pasture.includes(id) || j.data.fog[z * grid + x]
  }
  const knownStation = (id: Station) => {
    const { x, z } = tile(stations[id])
    return alpineTarget(j.data.target) || j.data.snow.includes(id) || j.data.fog[z * grid + x]
  }
  const knownVisit = (id: Place) => {
    const { x, z } = tile(places[id]), goal = destination(j.data.target)
    return (goal && districtOf(id) === districtOf(goal)) || j.data.eastern.includes(id) || j.data.fog[z * grid + x]
  }
  function draw(small = false) {
    if (version !== j.fogVersion) {
      bake ??= terrain()
      layer = bake(j.data.fog)
      version = j.fogVersion
    }
    const el = small ? mini : canvas
    const width = el.clientWidth, height = el.clientHeight
    if (!width || !height) return
    const dpr = Math.min(2, devicePixelRatio)
    if (el.width !== Math.round(width * dpr) || el.height !== Math.round(height * dpr)) {
      el.width = Math.round(width * dpr)
      el.height = Math.round(height * dpr)
    }
    const c = el.getContext('2d')!
    c.setTransform(dpr, 0, 0, dpr, width * dpr / 2, height * dpr / 2)
    const center = small ? w.position : focus
    const k = small ? width / 160 : scale()
    const X = (x: number) => (x - center.x) * k
    const Z = (z: number) => (z - center.z) * k
    c.fillStyle = '#405b55'
    c.fillRect(-width / 2, -height / 2, width, height)
    c.drawImage(layer, X(left), Z(top), side * k, span * k)
    if (!small) {
      c.strokeStyle = '#f8e9bb33'
      c.lineWidth = 1
      for (let i = 0; i <= 8; i++) {
        c.beginPath()
        c.moveTo(X(left + i * side / 8), Z(top))
        c.lineTo(X(left + i * side / 8), Z(top + span))
        c.stroke()
      }
      for (let z = top + span; z >= top; z -= side / 8) {
        c.beginPath()
        c.moveTo(X(left), Z(z))
        c.lineTo(X(left + side), Z(z))
        c.stroke()
      }
      c.strokeStyle = '#f9e6a085'
      c.strokeRect(X(left), Z(top), side * k, span * k)
    }
    const label = (text: string, x: number, z: number) => {
      c.font = k < 1 ? 'bold 11px "Songti SC",serif' : 'bold 14px "Songti SC",serif'
      c.textAlign = 'center'
      c.lineWidth = 4
      c.strokeStyle = '#223f36ec'
      c.strokeText(text, x, z)
      c.fillStyle = '#fff6cf'
      c.fillText(text, x, z)
    }
    if (!small) {
      for (const id of j.data.visited) {
        if (k < 0.77) continue
        const region = regions[id]
        label(region.name, X(region.x), Z(region.z))
      }
    }
    for (const id of siteIds) {
      if (!known(id)) continue
      const site = sites[id], found = j.data.found.includes(id)
      const x = X(site.x), z = Z(site.z)
      c.save()
      c.translate(x, z)
      if (small) c.scale(0.6, 0.6)
      c.fillStyle = found ? '#ffe6a5' : '#30463c'
      c.strokeStyle = found ? '#733a24' : '#deebc7'
      c.lineWidth = 1.6
      c.beginPath()
      c.arc(0, 0, 10, 0, tau)
      c.fill()
      c.stroke()
      c.fillStyle = c.strokeStyle
      c.textAlign = 'center'
      c.font = 'bold 13px Georgia,serif'
      c.fillText(symbols[id], 0, 4)
      c.restore()
      if (!small && found) label(site.name, x, z + (k < 1 ? 22 : 26))
    }
    if (!small) {
      for (const id of regionIds) {
        const pin = document.getElementById('moment-' + id)!
        const site = vicinity(id)
        const x = X(site.x) + width / 2 + (id === 'wheat' || id === 'prairie' ? -15 : 15)
        const y = Z(site.z) + height / 2 - 22
        const controls = y > height - 65 && (x > width - 127 || (j.data.target && x < 110))
        pin.hidden = !j.data.opened.includes(id) || x < 16 || x > width - 16 || y < 16 || y > height - 16 || !!controls
        pin.classList.toggle('collected', j.data.cards.includes(id))
        pin.style.left = x + 'px'
        pin.style.top = y + 'px'
      }
    }
    const navigating = isPastureTarget(j.data.target) || alpineTarget(j.data.target) || touring(j.data.target)
    const guide = navigating ? (w.flight.airborne ? [j.data.target!] : pastureRoute(w.position, j.data.target!)) : []
    if (navigating) {
      c.save()
      c.strokeStyle = '#ffdf85'
      c.lineWidth = small ? 2 : 3
      c.setLineDash([5, 4])
      c.beginPath()
      c.moveTo(X(w.position.x), Z(w.position.z))
      for (const p of guide) c.lineTo(X(p.x), Z(p.z))
      if (isFarmTarget(j.data.target) && !j.data.pasture.includes('crest')) {
        for (const p of crestTrail.slice(crestTrail.indexOf(waterMeadow) + 1)) c.lineTo(X(p.x), Z(p.z))
      }
      const station = stationTarget(j.data.target)
      if (station && !j.data.snow.includes('summit')) {
        for (const p of ascent.slice(ascent.indexOf(stations[station]) + 1)) c.lineTo(X(p.x), Z(p.z))
      }
      const stop = destination(j.data.target)
      if (stop) {
        let last = places[stop]
        for (const next of books[districtOf(stop)].stops) {
          if (next === stop || j.data.eastern.includes(next)) continue
          const target = places[next]
          for (const p of pastureRoute(last, target)) c.lineTo(X(p.x), Z(p.z))
          last = target
        }
      }
      c.stroke()
      c.restore()
    }
    for (const id of placeIds) {
      if (!knownVisit(id)) continue
      const place = places[id], x = X(place.x), y = Z(place.z)
      const found = j.data.eastern.includes(id), district = districtOf(id)
      c.save()
      c.translate(x, y)
      if (small) c.scale(.57, .57)
      c.fillStyle = district === 'blossom' ? '#b8546d' : '#145f79'
      c.strokeStyle = found ? '#ffe392' : '#fff9e8'
      c.lineWidth = 1.7
      c.beginPath()
      for (let j = 0; j < 10; j++) {
        const a = j * tau / 10 - Math.PI / 2, r = j % 2 ? 8.2 : 12.4
        c.lineTo(r * Math.cos(a), r * Math.sin(a))
      }
      c.closePath()
      c.fill()
      c.stroke()
      if (!small) {
        c.fillStyle = '#fff7dc'
        c.textAlign = 'center'
        c.font = 'bold 12px sans-serif'
        c.fillText(found ? '✓' : String(books[district].stops.findIndex(v => v === id) + 1), 0, 4)
        // At the scale of the entire trip the three coastal markers lie
        // almost vertically above one another. Keep their names shoreward.
        if (district === 'coast' && k < 1.32) label(place.name, k < 1 ? -40 : -48, 4)
        else if (id === 'piazza' || id === 'crimson') label(place.name, 0, -16)
        else label(place.name, 0, 24)
      }
      c.restore()
    }
    for (const id of stationIds) {
      if (!knownStation(id)) continue
      const site = stations[id], x = X(site.x), z = Z(site.z)
      const found = j.data.snow.includes(id)
      c.save()
      c.translate(x,z)
      if (small) c.scale(.6,.6)
      c.beginPath()
      c.moveTo(0,-11); c.lineTo(11,8); c.lineTo(-11,8); c.closePath()
      c.fillStyle = found ? '#c74d36' : '#21485c'
      c.strokeStyle = found ? '#ffdfa3' : '#f8fcff'
      c.lineWidth = 2
      c.fill()
      c.stroke()
      if (!small) {
        c.font = 'bold 11px sans-serif'
        c.textAlign = 'center'
        c.fillStyle = '#fff'
        c.fillText(found ? '✓' : String(stationIds.indexOf(id)+1), 0, 5)
        label(site.name, 45, 5)
      }
      c.restore()
    }
    for (const stop of stops) {
      if (!knownStop(stop)) continue
      const [site, id, name] = stop
      const found = j.data.pasture.includes(id)
      const x = X(site.x), y = Z(site.z)
      c.beginPath()
      c.arc(x, y, small ? 5 : 9, 0, tau)
      c.fillStyle = found ? '#ffe197' : '#203c3a'
      c.strokeStyle = found ? '#824a20' : '#ffdca0'
      c.lineWidth = 1.6
      c.fill()
      c.stroke()
      if (!small) {
        c.fillStyle = c.strokeStyle
        c.textAlign = 'center'
        c.font = 'bold 12px sans-serif'
        c.fillText(found ? '✓' : id === 'crest' ? '2' : '1', x, y + 4)
        label(name, x, y + 24)
      }
    }
    if (j.data.sky.route) {
      const step = j.data.sky.route
      const goal=step===1?gate:island
      const x=X(goal.x), y=Z(goal.z)
      c.beginPath()
      c.arc(x,y,step===1?8:Math.max(9, 32*k),0,tau)
      c.fillStyle='#22606abb'
      c.fill()
      c.strokeStyle='#ffd581'
      c.lineWidth=2
      c.stroke()
      c.fillStyle='#fff5bf'
      c.textAlign='center'
      c.font='bold 16px serif'
      c.fillText(step===3?'✦':'◎',x,y+5)
      if(!small)label(step===1?'风环':'回音屿',x,y+25)
    }
    const log=j.data.clouds
    for(const id of ids){
      if(!available(log,id))continue
      const known=visible(log,id)
      if(!known && routeAt(j.data.target)!==id)continue
      const h=havens[id],goal=next(log,id)
      const x=X(goal.x),y=Z(goal.z)
      c.beginPath()
      c.arc(x,y,known?Math.max(10,30*k):8,0,tau)
      c.fillStyle=complete(log,id)?'#8b6841e6':'#203858dc'
      c.fill()
      c.strokeStyle=h.colour
      c.lineWidth=1.6
      c.stroke()
      c.fillStyle=h.colour
      c.textAlign='center'
      c.font='bold 16px serif'
      c.fillText(known?h.icon:'◇',x,y+5)
      if(!small)label(known?h.name:'航标',x,y+24)
    }
    const current = j.data.target
    const target = !inside(w.position) ? wayHome(w.position) :
      current && navigating && small && !w.flight.airborne ? guide[0] : current
    if (target && (!navigating || small)) {
      let x = X(target.x), z = Z(target.z)
      const ratio = small ? Math.max(1, Math.hypot(x, z) / (width / 2 - 10)) : 1
      x /= ratio
      z /= ratio
      c.beginPath()
      c.moveTo(X(w.position.x), Z(w.position.z))
      c.lineTo(x, z)
      c.strokeStyle = '#fff1ac'
      c.lineWidth = 2
      c.setLineDash([4, 4])
      c.stroke()
      c.setLineDash([])
      c.fillStyle = '#be4e32'
      c.beginPath()
      c.arc(x, z, small ? 5 : 8, 0, tau)
      c.fill()
      c.stroke()
    }
    c.save()
    c.translate(X(w.position.x), Z(w.position.z))
    c.rotate(-w.heading)
    if (small) c.scale(0.76, 0.76)
    c.fillStyle = '#fff1b6'
    c.lineJoin = 'round'
    c.lineWidth = 2.6
    c.strokeStyle = '#193f42'
    c.beginPath()
    c.moveTo(14, 0)
    c.lineTo(-9, 9)
    c.lineTo(-5, 0)
    c.lineTo(-9, -9)
    c.closePath()
    c.fill()
    c.stroke()
    c.restore()
  }

  const pointers = new Map<number, Point>()
  let tap: Point | null = null
  const at = (e: MouseEvent) => {
    const box = canvas.getBoundingClientRect()
    return { x: e.clientX - box.left - box.width / 2, z: e.clientY - box.top - box.height / 2 }
  }
  function transform(before: Point, after: Point, factor: number) {
    const k = scale()
    zoom = clamp(zoom * factor, 0.28, 6)
    const limit = Math.max(side, Math.abs(w.position.x), Math.abs(w.position.z))
    focus.x = clamp(focus.x + before.x / k - after.x / scale(), -limit, limit + area.x)
    focus.z = clamp(focus.z + before.z / k - after.z / scale(), Math.min(top,-limit), limit)
    draw()
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    transform(at(e), at(e), Math.exp(-e.deltaY * 0.002))
  }
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, at(e))
    tap = pointers.size === 1 ? at(e) : null
  }
  canvas.onpointermove = (e) => {
    const a = pointers.get(e.pointerId)
    if (!a) return
    const b = at(e)
    const other = [...pointers.values()].find((p) => p !== a)
    if (tap && Math.hypot(b.x - tap.x, b.z - tap.z) > 5) tap = null
    if (other) {
      const mid = (p: Point) => ({ x: (p.x + other.x) / 2, z: (p.z + other.z) / 2 })
      const len = (p: Point) => Math.max(1, Math.hypot(p.x - other.x, p.z - other.z))
      transform(mid(a), mid(b), len(b) / len(a))
    } else if (!tap) transform(a, b, 1)
    pointers.set(e.pointerId, b)
  }
  canvas.onpointerup = (e) => {
    pointers.delete(e.pointerId)
    if (!tap) return
    const p = { x: focus.x + tap.x / scale(), z: focus.z + tap.z / scale() }
    tap = null
    const hit = siteIds.find((id) => known(id) && Math.hypot(p.x - sites[id].x, p.z - sites[id].z) * scale() < 15)
    const stop = stops.find(item => knownStop(item) &&
      Math.hypot(p.x - item[0].x, p.z - item[0].z) * scale() < 13)
    const station = stationIds.find(id => knownStation(id) &&
      Math.hypot(p.x - stations[id].x, p.z - stations[id].z) * scale() < 13)
    const trip = placeIds.find(id => knownVisit(id) && Math.hypot(p.x - places[id].x, p.z - places[id].z) * scale() < 14)
    if (trip) onMark(places[trip])
    else if (station) onMark(stations[station])
    else if (stop) onMark(stop[0])
    else if (hit) onMark(sites[hit])
    else if (inside(p)) onMark(p)
    draw()
  }
  canvas.onpointercancel = (e) => {
    pointers.delete(e.pointerId)
    tap = null
  }
  return {
    draw,
    showTrail() {
      tap = null
      pointers.clear()
      const eastern = touring(j.data.target), goal = destination(j.data.target)
      const route = [w.position, ...pastureRoute(w.position, j.data.target ?? crest)]
      if (!eastern) route.push(crest, waterMeadow)
      if (goal) for (const id of books[districtOf(goal)].stops) route.push(places[id])
      if (alpineTarget(j.data.target)) route.push(...ascent)
      const xs = route.map(p => p.x), zs = route.map(p => p.z)
      const x0 = eastern ? Math.min(...xs) - 10 : Math.min(-62, ...xs), x1 = eastern ? Math.max(...xs) + 10 : Math.max(72, ...xs)
      const z0 = eastern ? Math.min(...zs) - 18 : Math.min(-110, ...zs), z1 = eastern ? Math.max(...zs) + 18 : Math.max(18, ...zs)
      focus = { x: (x0+x1)/2, z: (z0+z1)/2 }
      zoom = 1
      const k = scale()
      const narrow = canvas.clientWidth < 420
      const padding = narrow ? 85 : canvas.clientHeight < 230 ? 45 : 76
      zoom = clamp(Math.min((canvas.clientWidth-86)/(x1-x0), (canvas.clientHeight-padding)/(z1-z0))/k, .28, 1.86)
      if (side * scale() < canvas.clientWidth - 80) focus.x = left + side / 2
      draw()
    },
    center(castle = false) {
      tap = null
      pointers.clear()
      const zone = easternZone(w.position.x, w.position.z)
      focus = castle ? { x: w.position.x, z: w.position.z } :
        zone === 'coast' ? { x: 439, z: 24 } : zone === 'blossom' ? { x: 272, z: -102 } :
        w.position.z < -120 ? { x: 54, z: -265 } : { ...area }
      zoom = castle ? 2 : 1
      draw()
    },
  }
}
