import { coastX, creekX } from '../east/terrain.ts'
import { random } from '../math.ts'
import { destinations, course, origin } from './route.ts'
import type { Pilot } from './pilot.ts'

// A north-up route card. The course and current marker share metre
// coordinates with the pilot. No saved fog or destinations are consulted.
export function routeCard(pilot?: Pilot) {
  const rand = random(713)
  const series = (n: number, fn: (i: number) => string) => Array.from({ length: n }, (_, i) => fn(i)).join('')
  const shore = series(94, (i) => {
    const z = i * 8 - 478
    return (i ? 'L' : 'M') + Math.round(coastX(z)) + ' ' + z
  })
  const bank = shore + 'H-132V-478Z'
  const river = series(28, (i) => {
    const z = i * 4 - 168
    return (i ? 'L' : 'M') + Math.round(creekX(z)) + ' ' + z
  })
  const use = (id: string, x: number, z: number, s = 1) =>
    '<use href="#cr-' +
    id +
    '" transform="translate(' +
    Math.round(x) +
    ' ' +
    Math.round(z) +
    ') scale(' +
    s.toFixed(2) +
    ')"/>'
  const label = (x: number, z: number, str: string, size: number, fill = '#244843', align = 'middle') =>
    '<text x="' +
    x +
    '" y="' +
    z +
    '" font-size="' +
    size +
    '" fill="' +
    fill +
    '" text-anchor="' +
    align +
    '">' +
    str +
    '</text>'
  const names: [number, number, string][] = [
    [76, -32, '风车村'],
    [247, 1, '水晶湖'],
    [-55, 93, '回音屿'],
    [-60, -127, '牧场'],
    [91, -418, '风铃峰'],
    [245, -230, '风帆港'],
    [247, -445, '琉璃庭'],
    [501, -443, '星盘遗迹'],
    [555, -211, '千灯洲'],
    [143, -159, '东坡'],
    [268, -141, '樱花谷'],
    [449, -79, '海边小镇'],
    [437, 114, '望潮灯塔'],
    [316, 67, '白石岬'],
    [153, 232, '迷雾森林'],
    [16, 235, '金色麦田'],
  ]
  function route(fly: boolean) {
    let d = '',
      drawing = false
    course.forEach(({ to }, i) => {
      if (to.altitude > 0 !== fly) {
        drawing = false
        return
      }
      const p = origin(i)
      if (!drawing) d += 'M' + p.x + ' ' + p.z
      d += 'L' + to.x + ' ' + to.z
      drawing = true
    })
    return (
      '<path d="' +
      d +
      '" stroke="#fff8df" stroke-width="8"/><path d="' +
      d +
      '" stroke-width="4.5" ' +
      (fly ? 'stroke="#276a89" stroke-dasharray="6 8"' : 'stroke="#b34d36"') +
      '/>'
    )
  }
  const pins = destinations
    .map(({ main }, i) => {
      const [x, z, title] = names[i]
      const fill = pilot?.chapter === i ? '#ad422a' : '#173f41'
      const pt = main.point
      const action = pilot
        ? ' role="button" tabindex="0" aria-label="从' + main.name + '开始巡航" data-jump="' + main.index + '"'
        : ''
      return (
        '<g' +
        action +
        '>' +
        '<circle cx="' +
        pt.x +
        '" cy="' +
        pt.z +
        '" r="27" fill="transparent"/>' +
        '<rect x="' +
        (x - title.length * 11) +
        '" y="' +
        (z - 21) +
        '" width="' +
        title.length * 22 +
        '" height="29" fill="transparent"/>' +
        '<circle class="pin" cx="' +
        pt.x +
        '" cy="' +
        pt.z +
        '" r="14.5" fill="' +
        fill +
        '" stroke="#fff8d7" stroke-width="2.5"/>' +
        label(pt.x, pt.z + 5.7, String(i + 1), 17, '#fff7da') +
        '<g stroke="#fcf3d3" stroke-width="5" paint-order="stroke" stroke-linejoin="round">' +
        label(x, z, title, 20) +
        '</g></g>'
      )
    })
    .join('')
  const marker = pilot
    ? '<g pointer-events="none" transform="translate(' +
      pilot.actor.position.x +
      ' ' +
      pilot.actor.position.z +
      ') rotate(' +
      (-pilot.actor.heading * 180) / Math.PI +
      ')"><circle r="21" fill="#ffdd74" fill-opacity=".55"/><path d="M16 0L-11 -10L-6 0L-11 10Z" fill="#ffb53d" stroke="#402e25" stroke-width="3" stroke-linejoin="round"/></g>'
    : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" role="${pilot ? 'group' : 'img'}" aria-label="天空环游巡航路线图" viewBox="-120 -475 760 735" style="stroke:none;fill:none;font-family:'Songti SC','Noto Serif CJK SC',serif;font-weight:700">
  <defs>
    <linearGradient id="cr-land" x2="0" y2="1"><stop stop-color="#cfe2e0"/><stop offset=".35" stop-color="#c6dbb8"/><stop offset=".7" stop-color="#afcd96"/><stop offset="1" stop-color="#96be88"/></linearGradient>
    <linearGradient id="cr-sea" x2=".8" y2=".25"><stop stop-color="#aadbc9"/><stop offset="1" stop-color="#589ea7"/></linearGradient>
    <pattern id="cr-ripples" width="49" height="23" patternUnits="userSpaceOnUse"><path d="M7 6q6 3 12 0m10 11q6 3 12 0" fill="none" stroke="#c0f2df" stroke-opacity=".48" stroke-width="1.7"/></pattern>
    <g id="cr-pine"><path fill="#476e53" d="M-6 6L-2 0H-5L0 -11L5 0H2L6 6Z"/><path fill="#72985f" d="M0 -10L5 0H2L6 6H0Z"/></g>
    <g id="cr-peak"><path fill="#8caaa6" d="M-25 17L0 -24L26 17Z"/><path fill="#698e90" d="M0 -24L26 17H10Z"/><path fill="#fffceb" d="M-14 -1L0 -24L14 -2L5 -7L0 1L-5 -6Z"/></g>
    <g id="cr-petal"><path fill="#e7868b" d="M-1 8C-15 11 -14 1 -9 -1Q-13 -12 -3 -9Q4 -18 8 -6Q18 0 10 6Q5 14 -1 8"/><circle r="3.6" fill="#ffdec3"/></g>
    <g id="cr-roof"><rect x="-7" y="-3" width="14" height="11" fill="#fff5d4"/><path d="M-10 -2L-5 -10H5L10 -2Z" fill="#ad5842"/><rect x="-2" width="4" height="8" fill="#8e7961"/></g>
    <g id="cr-boat"><path d="M-11 2H11L6 7H-6Z" fill="#9b5434"/><path fill="#fff5d2" d="M-8 0L0 -14V0ZM2 -11L9 0H2Z"/></g>
  </defs>
  <rect x="-120" y="-475" width="760" height="735" fill="url(#cr-sea)"/>
  <rect x="-120" y="-475" width="760" height="735" fill="url(#cr-ripples)"/>
  <path d="${bank}" fill="url(#cr-land)" stroke="#c4efd5" stroke-width="11"/>
  <path d="${shore}" stroke="#fff2ca" stroke-width="6"/>
  <path d="M-130 -480H490V-234C386 -271 270 -135 160 -184S39 -104 -130 -150Z" fill="#dfebe0"/>
  <path d="M-121 -476H477Q418 -378 266 -345T46 -289L-121 -219Z" fill="#e9efe2"/>
  <path d="M-132 58Q-12 26 86 125L125 263H-132Z" fill="#e1c97a"/>
  <path d="M119 260Q95 161 162 135T306 153Q394 196 393 260Z" fill="#7da27b"/>
  <path d="M136 -69Q210 -221 335 -163L406 -67Q294 -5 136 -69Z" fill="#f3bfaf"/>
  ${series(15, (i) => use('peak', i % 2 ? -80 + rand() * 32 : 106 + rand() * 74, -453 + Math.floor(i / 2) * 35, 0.68 + rand() * 0.75))}
  ${series(74, () => use('pine', -116 + rand() * 260, -384 + rand() * 248, 0.53 + rand() * 0.61))}
  ${series(60, () => use('pine', 121 + rand() * 171, 135 + rand() * 115, 0.83 + rand() * 0.64))}
  ${series(26, () => use('petal', 163 + rand() * 206, -157 + rand() * 75, 0.52 + rand() * 0.56))}
  ${series(13, () => use('roof', 365 + rand() * 86, -55 + rand() * 129, 0.64 + rand() * 0.5))}
  ${series(7, () => use('roof', 47 + rand() * 49, -20 + rand() * 39, 0.62 + rand() * 0.45))}
  ${series(25, () => use('pine', 298 + rand() * 60, 33 + rand() * 135, 0.54 + rand() * 0.79))}
  ${series(4, (i) => use('boat', 522 + rand() * 92, -117 + i * 46, 0.88 + rand() * 0.5))}
  <ellipse cx="29" cy="-269" rx="31" ry="22" fill="#83c7c5" stroke="#fffdf4" stroke-width="4"/>
  <path d="M129 -48Q127 9 151 72" stroke="#79bdbe" stroke-width="10" stroke-linecap="round"/>
  <ellipse cx="184" cy="63" rx="47" ry="43" fill="#71b6c4" stroke="#eee3b3" stroke-width="3"/>
  <path d="${river}" stroke="#79b3b7" stroke-width="13" stroke-linecap="round"/>
  <path d="M147 32q14 -17 24 5T147 32M192 70q17 -25 24 2T192 70" fill="#a1c77a"/>
  ${use('boat', 178, 61, 1)}${use('roof', 48, 174, 1.22)}
  <g stroke-linecap="round" stroke-linejoin="round">${route(false)}${route(true)}</g>
  <path fill="#eee0b1" d="M526 117L530 85H538L542 117Z"/><path fill="#ab5240" d="M524 85L534 75L544 85ZM529 93H539L540 101H528Z"/>
  ${[2,5,6,7,8].map((i)=>{
    const p=destinations[i].main.point
    return '<g transform="translate('+p.x+' '+p.z+')" fill="#fff9df" stroke="#8aa7ad" stroke-width="1.5"><path d="M-20 7Q-36-3-17-8Q-6-27 7-14Q20-20 22-7Q38 4 19 9Z"/></g>'
  }).join('')}
  ${pins}${marker}
  <g transform="translate(381 -349)">
    ${label(0, 0, '天空环游', 38)}
    ${label(0, 33, '约 17 分钟  ·  循环巡航', 18)}
    <path d="M-100 69h37" stroke="#b34d36" stroke-width="4.5"/>
    <path d="M12 69h37" stroke="#276a89" stroke-width="4.5" stroke-dasharray="6 5"/>
    ${label(-32, 75, '步行', 18)}${label(80, 75, '飞行', 18)}
  </g>
  <g transform="translate(592 -336)">
    <circle r="28" stroke="#fff6d6" stroke-width="1.5"/>
    <path d="M0 -39L-9 3L0 -1L9 3Z" fill="#fff6d6"/><path d="M0 38L-9 4L0 0L9 4Z" fill="#24545d"/>
    ${label(0, -45, 'N', 19, '#fff6d6')}
  </g></svg>`
}
