import { regions, type Region } from './world'

const pictures = {
  lake: `<rect width="180" height="205" fill="#9fdce1"/>
    <circle cx="48" cy="48" r="28" fill="#fff4b9"/>
    <path fill="#53858a" d="M0 105L55 63l40 30 44-55 41 48v40H0Z"/>
    <path fill="#218ca0" d="M0 107Q50 99 96 108T180 108V205H0Z"/>
    <path stroke="#684733" stroke-width="5" d="M91 112v16m49-16v14M66 115h99"/>
    <path fill="#fff3ca" d="M83 113V83l31-30 33 29v31Z"/>
    <path fill="#215891" d="M71 88l43-44 46 44Z"/>
    <path fill="#5b4741" d="M107 113V92h16v21Z"/>
    <path fill="none" stroke="#d7ffff" stroke-width="4" d="M8 123h45m-30 11h47m28 4h50M5 148h30m47 6h44"/> `,
  forest: `<rect width="180" height="205" fill="#254f4a"/>
    <path fill="#35695a" d="M0 120L26 12l29 109 39-105 37 125 25-125 24 124v40H0Z"/>
    <path fill="#fbe7c1" d="M51 148L63 75h18l7 73Zm55 3 7-48h12l8 48Z"/>
    <path fill="#e86643" d="M17 86Q68-20 126 81Q111 100 17 86Z"/>
    <path fill="#62ded2" d="M84 110Q120 42 157 111Q119 125 84 110Z"/>
    <g fill="#fff1ae"><circle cx="44" cy="68" r="6"/><circle cx="70" cy="50" r="8"/>
      <circle cx="94" cy="70" r="5"/><circle cx="129" cy="97" r="5"/>
      <path d="M142 18l4 14 12 4-12 4-4 13-4-13-13-4 13-4ZM30 111l4 10 9 3-9 4-4 10-3-10-10-4 10-3Z"/></g>`,
  wheat: `<rect width="180" height="205" fill="#f4ba66"/>
    <circle cx="120" cy="47" r="32" fill="#fff2b4"/>
    <path fill="#a27839" d="M0 112Q86 75 180 113V205H0Z"/>
    <path fill="#b84332" d="M71 112V69l38-27 39 27v43Z"/>
    <path fill="none" stroke="#fff2ce" stroke-width="6" d="M62 73l47-35 47 35M95 112V83h28v29m-28-29 28 29m0-29-28 29"/>
    <path fill="#e3a334" d="M0 130Q76 97 180 123V170H0Z"/>
    <g stroke="#74482c" stroke-width="3" fill="#ffdb68" transform="translate(22,6) rotate(-9)">
    <path d="M13 150V36M13 95Q-10 87-4 65Q13 74 13 95ZM13 71Q-9 63-3 42Q13 50 13 71ZM13 44Q-1 28 13 11Q29 29 13 44ZM13 80Q37 73 32 50Q13 57 13 80ZM13 107Q37 98 32 77Q13 86 13 107Z"/></g>`,
}

export function stampArt(id: Region, original: string) {
  if (id === 'prairie') return original
  return `<svg viewBox="0 0 180 205" role="img" aria-label="${regions[id].stamp}">
    ${pictures[id]}
    <path d="M0 152Q84 128 180 148V205H0" fill="#345e54"/>
    <text x="90" y="188" fill="#fff3d4" text-anchor="middle" font-size="19" letter-spacing="4">${regions[id].name}</text>
  </svg>`
}
