import type { Region } from './world'
import { cards } from './revisit'

// Four small, self-contained prints. The album and the map use the same
// hour glyphs. No fonts, images or network requests are required for the art.
const symbols = [
  '<path d="M2 16h20M5 20h14M6 16a6 6 0 0 1 12 0M12 8V2M9 5l3-3 3 3M3 9l2 2m14 0 2-2"/>',
  '<circle cx="12" cy="12" r="5"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M20 4l-2 2M6 18l-2 2"/>',
  '<path d="M2 16h20M5 20h14M6 16a6 6 0 0 1 12 0M12 2v6M9 5l3 3 3-3M3 9l2 2m14 0 2-2"/>',
  '<path d="M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z"/><path d="M17 3v6m-3-3h6"/>',
]
export const hourIcon = (hour: number) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + symbols[hour] + '</svg>'

const repeat = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i)).join('')
const far = '<path d="M0 93 32 71l23 6 31-16 21 15 29-8 21 14 42-26 49 27 30-5 42-22v84H0Z"/>'
const clouds = '<path fill="#fff9df" opacity=".69" d="M8 46q12-7 20-5 17-19 34-6 7-3 13 4 10-4 20 5ZM185 38q19-5 34-4 9-11 24-3 21-5 33 5Z"/>'
const birds = '<path fill="none" stroke="#64404a" stroke-width="1.6" d="M141 49q6-3 10 3 3-8 10-8m7 13q4-2 7 1 2-6 7-6"/>'
const dawn = `
  <circle cx="231" cy="64" r="32" fill="#fff8cb"/>${clouds}${birds}
  <g fill="#a89088">${far}</g>
  <path fill="#678071" d="M0 71q61 31 116 13t130 8q41 9 74-8v96H0Z"/>
  <path fill="#c8bf62" d="M0 86q62-12 166 16 87-9 154 6v72H0Z"/>
  <path fill="#709c99" d="M235 104q-63 21 27 31l58 7v38H166q-8-31 45-43 12-6-6-10-36-13 30-23"/>
  <path fill="#735240" d="M145 138v-22q44-28 114-11v18l-22 2q-47-17-68 11Z"/>
  <path fill="#f9d09a" d="M143 114q42-29 120-12v6q-78-15-120 12Z"/>
  <path fill="#ffedbe" d="M60 113 77 57h29l16 56Z"/>
  <path fill="#b3442d" d="m68 62 24-25 22 25Zm15 51V99a8 8 0 1 1 16 0v14"/>
  <g transform="translate(91 63) rotate(27)">${repeat(4, (i) =>
    '<g transform="rotate(' + 90*i + ')"><path fill="#fff7cc" stroke="#714438" stroke-width="2" d="M0 0v-55h10v37H0Z"/></g>')}
    <circle r="5" fill="#9b4734"/></g>
  <path fill="#52906b" d="M0 108q76-8 140 21t180 23v28H0Z"/>
  <path fill="#e8c179" d="M99 111q-32 17 9 22 58 7 78 47h-47q-9-26-67-38-36-9 19-31Z"/>
  <g fill="#ffdfa0">${repeat(64, i => `<circle cx="${i*53%320}" cy="${141+i*79%39}" r="${1+i%3/2}"/>`)}</g>`
const noon = `
  <circle cx="72" cy="43" r="22" fill="#fff7be"/>${clouds}
  <path fill="#628aa2" d="M0 85 27 65l28 8 39-24 17 11 40-37 33 22 20-6 28 26 21-5 31 16 36-17v51H0Z"/>
  <path fill="#fffbeb" d="m111 60 40-37 33 22 20-6 28 26-29-14-9 6-14-6-12 5-17-16-14 15-5-6Z"/>
  <path fill="#467f70" d="M0 75q73-13 139 15T320 72v45H0Z"/>
  <path fill="#328da4" d="M0 95q58-6 147 4t173-8v89H0Z"/>
  <path fill="#8fdad1" d="m56 105 226 3-133 4 49 4-99-3Zm34 21 150-5-34 9-78-2 40 6-10 4Zm84 24 116 5-90 10Z"/>
  <g transform="translate(75 92)"><path fill="#fff0bd" d="M-20 2v-22l20-19 18 19V2Z"/>
  <path fill="#245183" d="m-28-16 28-29 29 29-10 1L0-34l-18 19Z"/>
  <path fill="#92553a" d="M-9 0v-12a9 9 0 1 1 18 0V0ZM-36 0h81v5h-81Z"/></g>
  <path fill="#fff5da" d="m122 119 26-38v38Z"/><path stroke="#764237" stroke-width="2" d="M149 78v46"/>
  <path fill="#a7452e" d="m115 121 49 1-9 9h-28Z"/>
  <path fill="#e1cbae" d="m236 105 6-23 11-4 3-21 15-9 16 10 17 29 16 2v17Z"/>
  <path fill="#fcf1d9" d="m231 107 8-18 25-4 4-18 12-9 12 19 6 20 22 2v8Z"/>
  <path fill="#508964" d="M0 127q71 13 136 53H0Z"/>
  <g stroke="#fff2b6" stroke-width="2">${repeat(16, i=>`<path d="M${171+i*47%85} ${111+i*4}h${i%4*4+4}"/>`)}</g>`
const sunset = `
  <circle cx="242" cy="71" r="34" fill="#ffeb99"/>${birds}
  <g fill="#b0624f">${far}</g>
  <path fill="#75424a" d="M0 89q94-29 166 3t154-12v100H0Z"/>
  <path fill="#de852f" d="M0 96q107-7 197 9t123-5v80H0Z"/>
  <path fill="#bd452c" d="m181 100 2-31 28-16 23 22v32Z"/>
  <path fill="#583d49" d="m173 75 33-30 37 31h-11l-26-21-23 20Z"/>
  <path fill="#ffe39a" d="M193 102V79h24v24Z"/><path stroke="#86433b" stroke-width="4" d="m193 79 24 24m-24 0 24-24"/>
  <path fill="#ffd364" d="M0 121q73-20 142 1t178-3v61H0Z"/>
  <path fill="#cd6820" d="M0 150q108-26 181 3t139-3v30H0Z"/>
  <path stroke="#663644" stroke-width="6" d="M80 137 94 70M56 83l68 14"/>
  <path fill="#31616d" d="M50 77 83 81l23 5 23 5-5 12-21-7 3 25-44-10 17-20-31-3Z"/>
  <circle cx="96" cy="70" r="13" fill="#f5b85a"/>
  <path fill="#603b37" d="m69 59 16 1 8-11 15 2 3 15 15 7-31-6Z"/>
  <path fill="#b62c1d" d="M84 76q17 10 37 3 21-11 43-5l-12 3 11 5q-20-5-31 2t-48 1Z"/>
  <g stroke="#ffdb7d" stroke-width="3">${repeat(39, i=>`<path d="M${i*29%320} 184l${14+i%6}-${16+i*11%28}l7-4"/>`)}</g>`
const stars = `
  <circle cx="200" cy="38" r="19" fill="#fffad4"/><circle cx="207" cy="32" r="17" fill="#183550"/>
  <g fill="#24525a">${far}</g>
  <g fill="#113c42">${repeat(19, i=>`<path d="M${i*18-20} 131l19-${48+i*47%44} 22 ${48+i*47%44}Z"/>`)}</g>
  <path fill="#0d282f" d="M0 0h87l7 22 70-22-64 40Q70 109 107 129l42 24L0 167ZM320 0h-54l-8 35-38-18 34 40q11 65-33 85l99 11Z"/>
  <path fill="#29725d" d="M0 122q73-25 140 7t180-2v53H0Z"/>
  <path fill="#75ad87" d="M172 126q-15 17 23 20t42 34h-98q59-16 26-31t7-23"/>
  <path fill="none" stroke="#adfbee" stroke-width="2" d="M132 132v-29a41 41 0 0 1 82 0v29"/>
  <g fill="#fff49e">${repeat(75, i => `<circle cx="${(173+43*Math.cos(i*.18)+5*Math.sin(i*7)).toFixed(1)}" cy="${(105-43*Math.sin(i*.18)+5*Math.cos(i*8)).toFixed(1)}" r="${1+i%4/3}"/>`)}</g>
  <path fill="#bd6536" stroke="#ffd776" stroke-width="2" d="M158 130v-18h29v18Zm0-12h29m-15 0v6"/>
  <g fill="#8bfce1">${repeat(20, i=>`<ellipse cx="${i*51%320}" cy="${140+i*23%40}" rx="${3+i%6}" ry="3"/>`)}</g>
  <g fill="#fffabe">${repeat(35,i=>`<circle cx="${i*41%320}" cy="${i*17%140}" r="1.2"/>`)}</g>`
const inks = [
  ['#e58b62', '#ffecaa', dawn], ['#5cbde2', '#e2f1e6', noon],
  ['#9b455d', '#ffbb60', sunset], ['#132849', '#357276', stars],
]
export function postcard(id: Region) {
  const card = cards[id]
  const [a, b, art] = inks[card.hour]
  return `<svg viewBox="0 0 320 180" role="img" aria-label="${card.title}插画">
    <defs><linearGradient id="ink-${id}" x2="0%" y2="100%">
      <stop stop-color="${a}"/><stop offset=".54" stop-color="${b}"/>
    </linearGradient></defs><path fill="url(#ink-${id})" d="M0 0h320v180H0Z"/>${art}</svg>`
}
