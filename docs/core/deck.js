import {byId,factions,pools,has} from './board.js'

export function starter(faction) {
  const list=pools[faction].filter(c=>c.starter&&!c.side)
  return {faction,leader:list.find(c=>c.type==='leader').id,ids:list.filter(c=>c.type!=='leader').map(c=>c.id)}
}

export function counts(deck) {
  let specials=0,power=0
  for(const id of deck.ids) {
    if(byId[id].type==='special') specials++
    else power+=byId[id].strength
  }
  return {units:deck.ids.length-specials,specials,power}
}
export function valid(deck,editing=false) {
  if(!deck || !factions.includes(deck.faction) || typeof deck.leader!=='string' ||
    byId[deck.leader]?.type!=='leader' || byId[deck.leader].faction!==deck.faction ||
    !Array.isArray(deck.ids) || deck.ids.length>100 || new Set(deck.ids).size!==deck.ids.length) return false
  for(const id of deck.ids){
    const c=byId[id]
    if(typeof id!=='string' || !c || c.faction!==deck.faction || c.type==='leader' || c.side) return false
  }
  const {units,specials}=counts(deck)
  return editing || (units>=22 && specials<=10)
}

export const pick=(list,rng)=>list[rng.int(list.length)]
export function shuffled(list,rng){
  for(let i=list.length-1;i>0;i--){
    const j=rng.int(i+1)
    ;[list[i],list[j]]=[list[j],list[i]]
  }
  return list
}
export function cost(c){
  if(has(c,'spy')) return 19-0.75*c.strength
  if(c.type==='special') return ({decoy:9,horn:10,burn:9,storm:6,clear:6,brew:4})[c.abilities[0]]??4
  return c.strength+(c.type==='hero'?2:0)+(has(c,'medic')?9:0)+(has(c,'horn')?6:0)+
    (has(c,'summon')?5:0)+(has(c,'morale')?3:0)+(has(c,'burn')?3:0)
}

// Weight package preferences once per deck, so a bond or muster chain can be drafted together.
export function draft(faction,rng) {
  const all=pools[faction].filter(c=>!c.side)
  const weights={}
  const priority=k=>(weights[k]??=rng.float())
  const leader=pick(all.filter(c=>c.type==='leader'),rng).id
  const lane=({NOR004:2,SCO005:1,MON003:0})[leader]
  const diversity=rng.float()*8+7
  function rate(c) {
    const synergy=c.allies?.[0]??c.group
    const combo=has(c,'bond')||has(c,'muster')
    const bonus=(combo?13:3)*priority(synergy) + (c.lanes.includes(lane)?3:0)
    return cost(c)*0.84 + bonus + diversity*rng.float() + (has(c,'berserk')?4:0)
  }
  function take(list,n) {
    return list.map(c=>({c,v:rate(c)})).sort((a,b)=>b.v-a.v).slice(0,n).map(x=>x.c)
  }
  const units=take(all.filter(c=>c.strength!=null),22+rng.int(4))
  const specials=take(all.filter(c=>c.type==='special'),3+rng.int(5))
  const seek=leader==='SKE004'?'brew':({NOR001:'fog',NIL001:'rain',SCO003:'frost',SKE003:'storm'})[leader]
  if(seek && !specials.some(c=>has(c,seek))) specials[0]=all.find(c=>c.type==='special'&&has(c,seek))
  if(units.some(c=>has(c,'berserk')) && !specials.some(c=>has(c,'brew')) && !units.some(c=>has(c,'brew')))
    specials[1]=all.find(c=>c.type==='special'&&has(c,'brew'))
  return {faction,leader,ids:[...units,...specials].map(c=>c.id)}
}
