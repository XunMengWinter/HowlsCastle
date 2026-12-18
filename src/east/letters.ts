import { books, type District } from './trails'

// Small vector prints share no image or GPU memory with the landscape.
export function illustration(id: District, sealed: boolean) {
  const rose = id === 'blossom'
  const ink = rose ? '#a3465c' : '#195572'
  const strip = Array.from(
    { length: 26 },
    (_, i) => `<path d="M${i * 16} 218l7-9h7l-7 9" fill="${i % 2 ? ink : '#cc6752'}"/>`,
  ).join('')
  const scene = rose
    ? `
    <path fill="#809f87" d="M0 103 Q52 57 119 95T257 82T400 87V162H0Z"/>
    <path fill="#608576" d="M0 116Q54 99 122 117T262 110Q323 94 400 114V196H0Z"/>
    <path fill="#8ac6c5" d="M166 119Q192 143 129 155T66 210H398L274 164Q192 147 241 120"/>
    <g fill="none" stroke="#ffefca" stroke-width="2"><path d="M142 176h64m-34 9h41m13-13h32m-8 19h54m-151-28h35"/></g>
    <path fill="#873b38" d="M71 139Q202 75 328 139L328 153Q200 91 71 153"/>
    <g stroke="#c94b38" stroke-width="5" fill="none"><path d="M70 111Q205 49 327 111M73 139Q203 75 326 139"/>
    <path d="M75 104v36m40-54v37m42-49v37m44-43v39m44-34v38m42-25v38m37-22v39"/></g>
    <g stroke="#613a44" fill="none" stroke-linecap="round"><path d="M34 192Q69 121 34 68L20 21M360 164Q373 99 347 56" stroke-width="16"/>
    <path d="M42 94L92 49L148 28M363 96l-57-54-69-12" stroke-width="9"/></g>
    ${Array.from({ length: 62 }, (_, i) => {
      const x = (i * 71) % 157,
        y = (i * 37) % 60
      return `<circle cx="${i % 2 ? x : 400 - x}" cy="${y - x * 0.17}" r="${16 + (i % 15)}" fill="${['#e98c9d', '#ffe6e2', '#f6a8ba', '#ffcede'][i % 4]}"/>`
    }).join('')}
    ${Array.from({ length: 65 }, (_, i) => `<ellipse cx="${(i * 157) % 400}" cy="${((i * 89) % 190) + 14}" rx="4" ry="2" fill="${i % 3 ? '#ffe9eb' : '#eb839c'}" transform="rotate(-18 ${(i * 157) % 400} ${((i * 89) % 190) + 14})"/>`).join('')}`
    : `
    <path fill="#d8eae2" d="M0 83Q42 80 75 69L83 70L109 55L144 74L179 55L214 79Q297 66 400 99V134H0"/>
    <path fill="#2c84a4" d="M0 113H400V210H0Z"/>
    <path fill="#51b0bc" d="M0 146Q132 123 268 153T400 128V212H0"/>
    <path fill="#346960" d="M0 122Q95 106 170 128L208 140L0 158"/>
    <path fill="#526c75" d="M0 137l67-4 51 9-49 22-69 8"/>
    ${Array.from({ length: 7 }, (_, i) => {
      const x = i * 21 - 3,
        y = 87 + (i % 3) * 5
      return `<g transform="translate(${x} ${y})"><path fill="#ffdf9d" d="M0 6h24v28H0Z"/><path fill="#bd553f" d="M-2 7l14-14 14 14"/><path stroke="#426078" stroke-width="4" d="M7 13v7m9-7v7M12 25v8"/></g>`
    }).join('')}
    <path fill="#fff3c9" d="M137 130l10-72h19l10 72"/><path fill="#d44b39" d="M142 97h29l2 14h-33M145 72h23l1 14h-26M136 49l20-17 19 17M138 58h36v7h-36Z"/>
    <path stroke="#394e5b" stroke-width="3" fill="#fff49e" d="M145 49h22v12h-22ZM156 34V18"/>
    <path fill="#6e3640" d="M220 164h101l-19 14h-64"/><path fill="#fff4dc" d="M267 85v74h-42ZM274 109v50h37"/>
    <path stroke="#ffdf9a" fill="none" stroke-width="3" d="M120 175h63m-32 9h50m37-2h82m-45 9h28m-80-56h13m75 16h44"/>
    <path stroke="#395468" fill="none" stroke-width="3.5" stroke-linecap="round" d="M195 56q10-8 22 0 8-11 20-9M229 74q8-5 16 0 7-9 16-8"/>`
  return `<svg viewBox="0 0 400 218" role="img" aria-label="${books[id].letter}${sealed ? '· 未拆封' : '插画'}" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="letterSky" x2="0" y2="1"><stop stop-color="${rose ? '#97c6dd' : '#588eba'}"/><stop offset=".63" stop-color="#ffe4b4"/></linearGradient></defs>
    <rect width="400" height="218" fill="url(#letterSky)"/><circle cx="${rose ? 210 : 300}" cy="65" r="37" fill="#fff4c8"/>
    ${
      sealed
        ? `<path fill="#f9ecc5" d="M0 0H400V218H0Z"/><path d="M0 207l200-121 200 121" fill="none" stroke="#d5bb84" stroke-width="3"/>
      <path d="M0 0l200 142L400 0" fill="#f3e2ba" stroke="#c6a671" stroke-width="3"/>
      <circle fill="${ink}" cx="200" cy="137" r="32"/><circle cx="200" cy="137" r="25" stroke="#fae1a8" fill="none" stroke-width="2"/>
      <text x="200" y="147" font-size="28" text-anchor="middle" fill="#ffedbb">${rose ? '樱' : '海'}</text>`
        : scene
    }
    <rect y="209" width="400" height="9" fill="#ffedce"/>${strip}
  </svg>`
}
