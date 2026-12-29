import {byId,copies,factions,pools,has} from './board.js'

// A named, unique companion (e.g. Roach) can be identified without translation keys.
export function musterTarget(id) {
  const c=byId[id]
  const target=c?.allies?.[0]
  if(c?.allies?.length===1&&target!==c.group&&copies[target].length===1)return target
}

export const rulesets=['classic','advanced']
export const limits={
  classic:{units:22,specials:10},
  advanced:{units:22,specials:5,spies:2,medics:2,power:130}
}
export function starter(faction,rules='classic') {
  let specials=0
  const list=pools[faction].filter(c=>c.starter&&!c.side&&
    (c.type!=='special'||++specials<=limits[rules].specials))
  return {faction,leader:list.find(c=>c.type==='leader').id,ids:list.filter(c=>c.type!=='leader').map(c=>c.id)}
}

export function counts(deck) {
  let specials=0,power=0,spies=0,medics=0
  for(const id of deck.ids) {
    if(byId[id].type==='special') specials++
    else power+=byId[id].strength
    if(has(byId[id],'spy'))spies++
    if(has(byId[id],'medic'))medics++
  }
  return {units:deck.ids.length-specials,specials,power,spies,medics}
}
export function valid(deck,editing=false,rules='classic') {
  if(!rulesets.includes(rules))return false
  if(!deck || !factions.includes(deck.faction) || typeof deck.leader!=='string' ||
    byId[deck.leader]?.type!=='leader' || byId[deck.leader].faction!==deck.faction ||
    !Array.isArray(deck.ids) || deck.ids.length>100 || new Set(deck.ids).size!==deck.ids.length) return false
  for(const id of deck.ids){
    const c=byId[id]
    if(typeof id!=='string' || !c || c.faction!==deck.faction || c.type==='leader' || c.side) return false
  }
  if(editing)return true
  const {units,specials,power,spies,medics}=counts(deck),cap=limits[rules]
  return units>=cap.units&&specials<=cap.specials&&
    (rules==='classic'||(power<=cap.power&&spies<=cap.spies&&medics<=cap.medics))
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

// Build a legal match deck without mutating saved decks or changing the historical simulation sampler.
export function matchDraft(faction,rng,rules='classic') {
  const d=draft(faction,rng)
  const cap=limits[rules]
  const selected=d.ids.map(id=>byId[id])
  const special=selected.filter(c=>c.type==='special').slice(0,cap.specials)
  let units=selected.filter(c=>c.type!=='special')
  if(rules==='advanced') {
    let spies=0,medics=0
    const pool=shuffled(pools[faction].filter(c=>!c.side&&c.strength!=null&&!d.ids.includes(c.id)),rng)
    const allowed=[...units,...pool].filter(c=>
      (!has(c,'spy')||++spies<=cap.spies)&&(!has(c,'medic')||++medics<=cap.medics))
    units=allowed.slice(0,cap.units)
    const reserve=allowed.slice(cap.units).sort((a,b)=>a.strength-b.strength)
    let total=units.reduce((sum,c)=>sum+c.strength,0)
    while(total>cap.power){
      const replacement=reserve.shift()
      const index=units.reduce((best,c,i)=>c.strength>units[best].strength?i:best,0)
      if(!replacement||replacement.strength>=units[index].strength)return starter(faction,rules)
      total+=replacement.strength-units[index].strength
      units[index]=replacement
    }
  }
  const ally=units.map(c=>musterTarget(c.id)).find(Boolean)
  if(ally&&!units.includes(byId[ally])){
    // Keep the named companion in the recommended deck at no extra strength cost.
    const i=units.findLastIndex(c=>!musterTarget(c.id)&&!has(c,'spy')&&!has(c,'medic')&&c.strength>=byId[ally].strength)
    if(i>=0)units[i]=byId[ally]
  }
  return {...d,ids:[...units,...special].map(c=>c.id)}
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
