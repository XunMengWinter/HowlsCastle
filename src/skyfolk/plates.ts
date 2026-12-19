import { drawings } from './sketches'
import { isSinger, songs } from './songs'
import type { Kind } from './encounters'

// Miniature field sketches. The outline is also the undiscovered silhouette.
const ink = {
  ...drawings,
  wool: `<path fill="#513139" d="M98 146l7 44q8 9 14 0l5-42m37 0 8 39q7 6 13-1l4-47"/>
    <path fill="#fff9db" d="M80 131C43 124 60 92 81 99Q73 64 110 66Q134 29 161 56Q196 34 208 76C251 74 247 118 226 121Q239 149 197 151Q170 181 143 160Q117 177 109 154Q81 154 80 131"/>
    <path fill="#e8c491" d="M79 123Q100 141 110 127Q134 159 157 132Q173 155 204 128L196 147Q170 174 147 155Q128 173 111 148Q86 151 79 123"/>
    <path fill="#b24b33" d="M148 118q32 23 65 9l-9 14q-24 13-55-9l-39 9 14-13-20-8Z"/>
    <circle cx="185" cy="149" r="9" fill="#ffbb47"/><path fill="#604049" d="M169 88q-35-13-34 0t31 15c-8 46 63 40 58-6q30-14 16-20l-21 4q-27-21-50 7"/>
    <path d="M167 86c-32 24-29-32 0-18q12-20 31-6 29-8 25 15-4 12-17 6-12 15-22 2Q167 99 167 86" fill="#fffbed"/>
    <path d="M151 100c-16-37 26-35 16-13q-8 10-10-2" stroke="#d59048" stroke-width="8" fill="none"/>
    <g fill="white"><circle cx="185" cy="105" r="4"/><circle cx="213" cy="101" r="4"/></g><path d="M199 114l6-1-2 4Z" fill="#efb498"/>`,
  fin: `<path fill="#ee9651" d="M110 124Q61 79 30 101L64 136 42 177Q96 165 110 124M162 98Q121 46 86 55L114 101M130 131L128 173Q178 157 193 116"/>
    <path fill="#1c8c99" d="M81 135Q158 38 264 79Q210 163 81 135"/>
    <path fill="#bcf8d7" d="M82 135Q163 150 264 79Q217 151 82 135"/>
    <path fill="#b3f8eb" d="M175 99Q134 19 64 35Q100 98 175 99"/>
    <path fill="#e8fff5" d="M192 114Q150 106 67 199Q183 185 192 114"/>
    <path stroke="#25abac" stroke-width="3" fill="none" d="M180 128L82 190M157 92L78 42M162 143L126 168"/>
    <circle cx="229" cy="86" r="9" fill="#ffdf81"/><circle cx="230" cy="85" r="5"/><circle cx="232" cy="83" r="2" fill="white"/>
    <path fill="none" stroke="#ffe392" stroke-width="3" d="M103 124Q176 85 213 92"/>`,
  luna: [-1, 1]
    .map(
      (k) => `<g transform="translate(150 114) scale(${k} 1)">
    <path d="M1 12Q15-68 111-76Q125-7 67 4Q99 67 48 65L28 97Q32 47 1 12" fill="#353461"/>
    <path d="M10 1Q35-57 103-66Q86 7 10 1M12 10Q73-4 66 46Q29 70 12 10" fill="#6de1d5"/>
    <path d="M19 0Q67-6 88-55Q35-32 19 0" fill="#e8ffdc"/>
    <circle cx="48" cy="31" r="14" fill="#6652a6"/><circle cx="52" cy="28" r="11" fill="#ffe39e"/>
    <path d="M0 8Q9-39 32-45" fill="none" stroke="#ffeaac" stroke-width="2"/>
    <ellipse rx="6" ry="26" cy="10" fill="#edc688"/></g>`,
    )
    .join(''),
  whale: `<path fill="#236182" d="M83 125Q46 126 17 102Q18 130 44 137L17 152Q54 166 83 145Q199 183 261 105Q306 51 235 58Q179 54 128 99L98 89L106 112Z"/>
    <path fill="#fff4ca" d="M58 136Q199 152 269 93Q212 182 58 136"/>
    <path fill="#4eabc3" d="M185 123Q121 132 93 196Q163 172 185 123"/>
    <path fill="none" stroke="#f7d590" stroke-width="2" d="M76 132Q129 124 161 105T233 79"/>
    <circle cx="221" cy="101" r="6" fill="#102933"/><circle cx="223" cy="99" r="2" fill="white"/>
    <path d="M199 63Q180 26 149 32Q177 15 201 49Q212 13 243 21Q214 24 199 63" fill="#dbffff"/>`,
}
export function plate(id: Kind, visible: boolean, prefix = '') {
  const night = id === 'luna' || id === 'ray'
  const sky = isSinger(id)
    ? songs[id].color
    : { wool: '#62acba', fin: '#438da7', luna: '#171d47', whale: '#8b9ccb' }[id]
  return `<svg viewBox="0 0 300 242" aria-hidden="true">
    <defs><linearGradient id="${prefix}wash" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset="1" stop-color="${night ? '#4a7b89' : '#ffe2aa'}"/></linearGradient>
    <filter id="${prefix}shadow-ink"><feFlood flood-color="#143844"/><feComposite in2="SourceGraphic" operator="in"/></filter></defs>
    <path fill="url(#${prefix}wash)" d="M0 0h300v242H0z"/>
    <circle cx="80" cy="66" r="45" fill="#fff7cf" opacity=".74"/>
    <path fill="#397984" opacity=".45" d="M0 184L49 163 104 191 193 148 233 164 300 123V242H0"/>
    <path fill="${night ? '#112942' : '#438a83'}" d="M0 184Q72 219 136 201T300 179V242H0"/>
    <path fill="${night ? '#22445d' : '#b6cf96'}" d="M0 217Q60 195 132 213T300 200V242H0"/>
    ${Array.from({ length: 29 }, (_, i) => `<path fill="#fff6bb" opacity=".86" transform="translate(${(i * 71 + 19) % 300} ${(i * 31 + 13) % 239}) scale(${0.23 + (i % 4) * 0.18})" d="M0-8Q1-1 6 0Q1 1 0 8Q-1 1-6 0Q-1-1 0-8"/>`).join('')}
    <g ${visible ? '' : 'filter="url(#' + prefix + 'shadow-ink)" opacity=".84"'}>${ink[id]}</g></svg>`
}
