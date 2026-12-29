import {byId} from './board.js'
import {leaders} from './duel.js'

export const rows=['close','ranged','siege']
export const abilities={
  agile:'agile',summon:'avenger',berserk:'berserker',bond:'bond',clear:'clear',decoy:'decoy',
  fog:'fog',frost:'frost',horn:'horn',brew:'mardroeme',medic:'medic',morale:'morale',
  muster:'muster',rain:'rain',burn:'scorch',spy:'spy',storm:'storm'
}

// Only public, visible changes produce feedback. Never inspect an opponent's hand.
export function leaderAbility(id) {
  const effect=leaders[id]?.replace(/\d$/,'')
  return Object.hasOwn(abilities,effect)?effect:null
}

export function marks(card) {
  if(card.type==='leader')return [leaderAbility(card.id)].filter(Boolean)
  return card.abilities
}

export function effectSound(key) {
  // There is no storm recording. Use rain for the combined rain/fog effect.
  return {storm:'rain',summon:'muster',berserk:'mardroeme'}[key]??abilities[key]
}

export function cardSounds(id,lane,brewed=false) {
  const card=byId[id]
  if(!card)return []
  const effect=card.abilities.find(k=>k!=='agile')
  if(card.type==='special'||effect==='spy')return [effectSound(effect)]
  if(effect==='berserk'&&brewed)return ['mardroeme']
  const placement=card.type==='hero'?'hero':'common_'+rows[lane??card.lanes[0]]
  if(!effect||effect==='summon'||effect==='berserk')return [placement]
  return [placement,effectSound(effect)]
}

// viewFor shares some mutable arrays with the local engine. Take just the
// primitives needed to distinguish a new action from a redraw/reconnection.
export function soundFrame(v,seat) {
  if(!v)return null
  return {seq:v.seq,phase:v.phase,turn:v.turn,round:v.history.length,
    weather:[...v.weather],hand:v.players[seat].hand.join('|')}
}

export function duelSounds(prev,v,seat) {
  if(!v)return []
  if(!prev)return v.seq===0?['game_start']:[]
  if(v.seq<=prev.seq)return []
  if(v.finished)return v.winner<0?['pass']:[v.winner===seat?'game_win':'game_lose']
  if(v.history.length>prev.round) {
    const winner=v.history.at(-1).winner
    return winner<0?['pass']:[winner===seat?'round_win':'round_lose']
  }
  if(v.seq!==prev.seq+1)return []
  if(prev.phase==='first')return ['game_opening']
  const turn=v.turn===seat?'turn_me':'turn_op'
  if(prev.phase==='swap') {
    const swapped=prev.turn===seat&&prev.hand!==v.players[seat].hand.join('|')
    if(v.phase==='play')return ['round1_start',turn]
    return swapped?['redraw']:[]
  }
  if(prev.phase==='discard')return ['discard']
  if(prev.phase==='fetch')return ['draw']
  const last=v.log.at(-1)
  if(!last)return []
  let cues
  if(last.k==='pass')cues=['pass']
  else if(last.k==='leader') {
    const ability=leaderAbility(last.id)??v.weather.find(w=>!prev.weather.includes(w))
    cues=[ability?effectSound(ability):'hero']
  } else {
    const row=v.players[prev.turn].rows[last.r]
    const brewed=row?.brew||row?.ids?.some(id=>byId[id].abilities.includes('brew'))
    cues=cardSounds(last.id,last.r,brewed)
    if(last.pulled===0)cues=cues.filter(key=>key!=='muster')
  }
  if(prev.turn!==v.turn&&v.phase==='play')cues.push(turn)
  return cues
}
