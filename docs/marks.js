import {abilities,marks,rows} from './core/feedback.js'
import {t} from './lib/i18n.js'

export function symbol(key,size=18) {
  return `<img class="tool-symbol" alt="" width="${size}" height="${size}" src="./svg/${key}.svg">`
}

function image(file,label) {
  return `<img class="mark" alt="${label}" title="${label}" src="./assets/icons/card_${file}.png">`
}
export function abilityIcon(key) {
  return Object.hasOwn(abilities,key)?image('ability_'+abilities[key],t('ability.'+key)):''
}
export function rowIcon(r) {
  return image('row_'+rows[r],t('lane.'+r))
}

// Agile units already carry the two-row emblem. Keep their other ability as well.
export function cardMarks(c,compact=false) {
  const keys=marks(c)
  const lane=!compact && c.lanes.length===1?rowIcon(c.lanes[0]):''
  const list=compact?keys.slice(-1):keys
  const html=lane+list.map(key=>!compact&&key==='agile'?image('row_agile',t('ability.agile')):abilityIcon(key)).join('')
  return html?`<span class="card-marks${compact?' compact':''}">${html}</span>`:''
}
