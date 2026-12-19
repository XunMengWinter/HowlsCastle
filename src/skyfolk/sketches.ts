const eye = '<circle cx="193" cy="104" r="6" fill="#223145"/><circle cx="195" cy="102" r="2" fill="white"/>'
const feet = '<path d="M99 139l-9 57h10l23-53m38-2 15 49h9l-3-58" fill="#583745"/>'
const mammal = (color: string, ears: string, tail: string) =>
  tail +
  feet +
  '<ellipse cx="141" cy="139" rx="61" ry="36" fill="' +
  color +
  '"/>' +
  ears +
  '<path d="M150 92Q183 57 211 94L232 113 200 133Q143 146 150 92" fill="' +
  color +
  '"/><path fill="#fff7dd" d="M163 110Q177 122 224 111Q194 147 163 110"/><circle cx="225" cy="112" r="6" fill="#673841"/>' +
  eye
const rainbow = ['#de565f', '#f2984d', '#ffdd70', '#6bddb7', '#77b5eb', '#9274d4']
export const drawings = {
  pip: `<path fill="#f6b634" d="M120 131L21 172 74 167 42 198 144 151"/>
    <path fill="#144a5d" d="M74 143Q124 134 148 85Q171 34 221 81L229 107Q199 211 74 143"/>
    <path fill="#ffe8a3" d="M118 161Q201 150 202 98L225 102Q203 177 118 161"/>
    <path fill="#ffc14e" d="M215 80L255 92 216 102M161 68L152 35 176 58 180 28 197 68"/>
    <path fill="#51bdb1" d="M161 124Q153 71 49 47Q64 122 161 124"/>
    <circle cx="191" cy="81" r="9" fill="#ffd86a"/><circle cx="192" cy="81" r="5" fill="#162839"/>
    <circle cx="208" cy="115" r="10" fill="#ef774e"/>`,
  jelly:
    Array.from(
      { length: 7 },
      (_, i) =>
        `<path fill="none" stroke="${i % 2 ? '#ffafaa' : '#b3fff8'}" stroke-width="5" d="M${81 + i * 22} 107c-34 54 48 48 -2 ${75 + (i % 3) * 14}"/>`,
    ).join('') +
    `<path fill="#63e4ef" d="M57 116C45 5 242-7 244 116Q218 134 199 115Q170 139 147 117Q120 135 107 116Q81 135 57 116"/><ellipse fill="#ffeaaa" cx="150" cy="90" rx="51" ry="28"/><ellipse fill="white" cx="119" cy="55" rx="24" ry="7"/>`,
  fox: mammal(
    '#f8fbfa',
    '<path d="M153 97L144 48 180 80 205 44 210 99" fill="#d8f6ff"/>',
    [0, 32, 64]
      .map(
        (a) =>
          `<path transform="rotate(${a} 109 151)" d="M110 163Q27 184 24 92Q40 121 77 111Q102 102 110 163" fill="#dffbff" stroke="#60aecf" stroke-width="4"/>`,
      )
      .join(''),
  ),
  hart: mammal(
    '#b16b37',
    '<path d="M171 94Q161 25 100 27M152 52l2-30M147 49l-42 5M185 92Q187 42 215 20M190 52l-9-24M188 61l40-16" fill="none" stroke="#ffe897" stroke-width="8"/>',
    '<path fill="white" d="M104 144l-45-50Q56 143 104 144"/>',
  ),
  hare: mammal(
    '#ffe7db',
    '<path d="M184 82Q164 4 134 15Q106 26 167 93M185 86Q222 4 193 11Q167 17 178 89" fill="#fff1e5" stroke="#df8d9e" stroke-width="4"/>',
    '<circle cx="78" cy="127" r="23" fill="#fff6ec"/>',
  ),
  carp: `<path fill="#e35534" d="M113 133Q56 77 20 111L56 137 29 196Q80 197 113 133M112 92L122 52 190 77"/>
    <path d="M72 140Q154 23 255 105Q199 184 72 140" fill="#ffbe49"/>
    <path d="M108 142Q169 163 241 117Q196 177 108 142M195 122Q151 109 121 194Q174 184 195 122" fill="#fff9d6"/>
    <circle cx="151" cy="95" r="19" fill="#e25b3b"/><circle cx="198" cy="89" r="11" fill="#da6840"/><circle cx="224" cy="105" r="7" fill="#562b33"/>`,
  ray: `<path d="M147 130Q73 145 35 204" fill="none" stroke="#9ff2ff" stroke-width="5"/>
    <path d="M217 86Q130 31 30 55Q146 96 81 161Q173 132 214 203Q210 146 245 100Z" fill="#4a60bb" stroke="#8deeff" stroke-width="5"/>
    <path d="M118 77L155 104 212 100 162 117 183 149 135 110" fill="#cefbff"/><circle cx="211" cy="93" r="6" fill="#ffc758"/>`,
  drake: `<path d="M230 101C151 188 151 65 91 132Q65 167 25 144" fill="none" stroke="#084866" stroke-width="39"/>
    ${rainbow.map((color, i) => `<path transform="rotate(${i * 11} 148 117)" fill="${color}" d="M148 121Q95 57 29 76Q68 141 148 121"/>`).join('')}
    <path fill="#65dbc2" d="M174 128L198 48 214 75 248 45 243 84 278 98Q270 125 215 130Z"/><circle cx="230" cy="94" r="8" fill="#173552"/>`,
}
