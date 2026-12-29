import {byId,lanes,sides,has,newGame,leaderActive,scoreRow,isCold,weatherRows,
  burnTargets,burn,transform,settle,clearField,matchWinner} from './board.js'
import {RNG,deriveSeed} from '../lib/rng.js'
import {valid,shuffled,pick,musterTarget} from './deck.js'

export const leaders = {
  NOR001:'fog',NOR002:'clear',NOR003:'burn1',NOR004:'horn2',NOR005:'burn2',
  NIL001:'rain',NIL002:'passive',NIL003:'scout',NIL004:'steal',NIL005:'passive',
  MON001:'passive',MON002:'recover',MON003:'horn0',MON004:'trade',MON005:'weather',
  SCO001:'passive',SCO002:'shift',SCO003:'frost',SCO004:'burn0',SCO005:'horn1',
  SKE001:'ally',SKE002:'reset',SKE003:'storm',SKE004:'brew',SKE005:'passive'
}
const weather=[...Object.keys(weatherRows),'clear']
const remove=(list,id)=>{
  const i=list.indexOf(id)
  if(i<0) throw Error('missing card')
  return list.splice(i,1)[0]
}
const eligible=id=>byId[id].type==='unit' && byId[id].token!=='guard'
const recoverable=id=>!byId[id].side && byId[id].type!=='hero'
const units=pl=>pl.rows.flatMap(row=>row.ids)
function draw(pl,n) {
  while(n-- && pl.deck.length) pl.hand.push(pl.deck.pop())
}
function used(pl,id) {
  const key=byId[id].group
  if(!pl.used.includes(key)) pl.used.push(key)
}
export function start(decks,seed,rules='classic') {
  if(decks.length!==2 || !decks.every(d=>valid(d,false,rules))) throw Error('invalid deck')
  const b=newGame(...decks.map(d=>d.faction))
  b.rules=rules
  const rng=new RNG(seed)
  for(const p of sides) {
    const {leader,ids}=decks[p]
    Object.assign(b.players[p],{leader,hand:[],deck:shuffled([...ids],new RNG(deriveSeed(seed,'deck'+p))),
      grave:[],specials:[],used:[],scouted:[],passed:false,swaps:[],spent:false})
  }
  for(const p of sides) {
    const a=b.players[p]
    const enabled=leaderActive(b,p,a.leader)
    a.spent=!enabled || leaders[a.leader]==='passive'
    if(enabled && a.spent) used(a,a.leader)
    draw(a,leaderActive(b,p,'SCO001')?11:10)
  }
  const elves=sides.filter(p=>b.players[p].faction==='SCO')
  b.first=rng.int(2)
  b.phase=elves.length===1?'first':'swap'
  b.turn=elves.length===1?elves[0]:0
  b.seed=rng.state
  b.seq=0
  b.log=[]
  b.queue=[]
  b.weatherCards=[]
  return b
}

function leaderMoves(b,p,list) {
  const a=b.players[p], other=b.players[1-p]
  if(a.spent) return
  const e=leaders[a.leader]
  const offer=(extra={})=>list.push({k:'leader',id:a.leader,e,...extra})
  if(e.startsWith('horn') || e.startsWith('burn')) {
    const r=Number(e.at(-1))
    if(e.startsWith('horn') ? !a.rows[r].horn : burnTargets(b,1-p,r).length) offer({r})
  } else if(e==='steal'||e==='recover') {
    for(const target of (e==='steal'?other:a).grave.filter(recoverable)) offer({target})
  } else if(e==='trade') {
    if(a.hand.length>=2 && a.deck.length) offer()
  } else if(e==='ally') {
    const allies=units(a).filter(id=>has(byId[id],'bond')).map(id=>byId[id].group)
    for(const target of a.deck) if(allies.includes(byId[target].group)) offer({target,r:byId[target].lanes[0]})
  } else if(e==='scout' || e==='shift' || e==='reset' || e==='clear') {
    if(e==='scout' && !other.hand.length || e==='clear' && !b.weather.length ||
      e==='reset' && !a.grave.length && !other.grave.length ||
      e==='shift' && !units(a).some(id=>has(byId[id],'agile'))) return
    offer()
  } else {
    const seen=new Set()
    for(const target of a.deck) {
      const card=byId[target], effect=card.abilities[0]
      if(card.type!=='special' || seen.has(effect) || !(effect===e || e==='weather' && weather.includes(effect))) continue
      seen.add(effect)
      if(effect==='brew') {
        for(const r of lanes) if(!a.rows[r].brew) offer({r,target})
      } else offer({target})
    }
  }
}
export function legal(b) {
  if(b.finished) return []
  const p=b.turn,a=b.players[p],list=[]
  switch(b.phase) {
    case 'first': return sides.map(first=>({k:'first',first}))
    case 'swap': return [{k:'ready'},...a.hand.map(id=>({k:'swap',id}))]
    case 'discard': return a.hand.map(id=>({k:'discard',id}))
    case 'fetch': return [...a.deck].sort().map(id=>({k:'fetch',id}))
    case 'medic': return a.grave.filter(eligible).flatMap(id=>byId[id].lanes.map(r=>({k:'medic',id,r})))
    case 'revive': return byId[b.revive].lanes.map(r=>({k:'revive',id:b.revive,r}))
    case 'play': break
    default: throw Error('invalid phase')
  }
  list.push({k:'pass'})
  for(const id of a.hand) {
    const c=byId[id],e=c.type==='special'?c.abilities[0]:'unit'
    if(e==='unit') {
      for(const r of c.lanes) list.push({k:'play',id,r,e})
    } else if(e==='horn'||e==='brew') {
      for(const r of lanes) if(!a.rows[r][e]) list.push({k:'play',id,r,e})
    } else if(e==='decoy') {
      a.rows.forEach((row,r)=>row.ids.forEach((target,j)=>{
        if(byId[target].type==='unit') list.push({k:'play',id,r,j,e,target})
      }))
    } else list.push({k:'play',id,e})
  }
  leaderMoves(b,p,list)
  return list
}
function destroy(b,p,r) {
  const targets=burnTargets(b,p,r)
  burn(b,targets)
  for(const x of targets) b.players[x.p].grave.push(x.id)
}
function deploy(b,p,id,r,rng,entry) {
  const a=b.players[p],c=byId[id]
  used(a,id)
  const row=b.players[has(c,'spy')?1-p:p].rows[r]
  row.ids.push(id)
  if(has(c,'spy')) draw(a,2)
  if(has(c,'burn')) c.globalBurn ? destroy(b) : destroy(b,1-p,r)
  if(has(c,'berserk') || has(c,'brew')) transform(row)
  if(c.allies) {
    const found=[]
    for(const source of [a.deck,a.hand]) {
      for(let i=source.length-1;i>=0;i--) if(c.allies.includes(byId[source[i]].group)) found.push(source.splice(i,1)[0])
    }
    if(entry)entry.pulled=found.length
    for(const ally of found) deploy(b,p,ally,byId[ally].lanes[0],rng)
    if(found.length) shuffled(a.deck,rng)
  }
  if(has(c,'medic') && a.grave.some(eligible)) {
    if(sides.some(i=>leaderActive(b,i,'NIL002'))) {
      const target=pick(a.grave.filter(eligible),rng)
      b.queue.unshift({p,id:remove(a.grave,target)})
    } else b.phase='medic'
  }
}
function clearWeather(b) {
  for(const {p,id} of b.weatherCards) b.players[p].grave.push(id)
  b.weatherCards=[]
  b.weather=[]
}
function special(b,p,{id,r,e,j}) {
  const a=b.players[p],row=a.rows[r]
  used(a,id)
  if(e==='burn' || e==='clear') {
    if(e==='burn') destroy(b)
    else clearWeather(b)
    a.grave.push(id)
  } else if(e==='horn'||e==='brew') {
    row[e]=true
    a.specials.push(id)
    if(e==='brew') transform(row)
  } else if(e==='decoy') {
    a.hand.push(row.ids.splice(j,1)[0])
    a.specials.push(id)
  } else if(b.weather.includes(e)) a.grave.push(id)
  else { b.weather.push(e); b.weatherCards.push({p,id}) }
}

// All agile placements are compared as one decision, including morale they give neighbours.
function redistribute(b,p) {
  const rows=b.players[p].rows.slice(0,2)
  const moving=[],fixed=rows.map((row,r)=>row.ids.filter(id=>{
    if(!has(byId[id],'agile')) return true
    moving.push({id,r})
    return false
  }))
  const bran=leaderActive(b,p,'SKE005'),spy=sides.some(i=>leaderActive(b,i,'MON001'))
  let best=-1,placement
  for(let mask=0;mask<2**moving.length;mask++) {
    const test=fixed.map(ids=>ids.slice())
    moving.forEach(({r,id},i)=>test[r^((mask>>i)&1)].push(id))
    const total=rows.reduce((n,row,r)=>n+scoreRow({...row,ids:test[r]},isCold(b.weather,r),bran,spy).total,0)
    if(total>best){best=total;placement=test}
  }
  rows.forEach((row,r)=>row.ids=placement[r])
}
function lead(b,p,m,rng){
  const {e,r,target}=m, a=b.players[p], other=b.players[1-p]
  a.spent=true
  used(a,a.leader)
  if(e.startsWith('horn')) a.rows[r].horn=true
  else if(e.startsWith('burn')) destroy(b,1-p,r)
  else if(e==='recover'||e==='steal') a.hand.push(remove((e==='steal'?other:a).grave,target))
  else if(e==='trade'){ b.phase='discard';b.remaining=2 }
  else if(e==='shift') redistribute(b,p)
  else if(e==='clear') clearWeather(b)
  else if(e==='scout') a.scouted=shuffled([...other.hand],rng).slice(0,3)
  else if(e==='reset') for(const pl of b.players){
    const returns=pl.grave.filter(id=>!byId[id].side)
    pl.deck.push(...returns)
    pl.grave=pl.grave.filter(id=>byId[id].side)
    shuffled(pl.deck,rng)
  }
  else {
    remove(a.deck,target)
    if(e==='ally') deploy(b,p,target,r,rng)
    else special(b,p,{id:target,e:byId[target].abilities[0],r})
    shuffled(a.deck,rng)
  }
}

function finishRound(b,rng) {
  const winner=settle(b)
  if(b.finished) { b.phase='finished';b.winner=matchWinner(b);return }
  clearWeather(b)
  const stay=b.players.map(a=>a.faction==='MON'?pick(units(a).filter(id=>byId[id].type==='unit'),rng):null)
  const discarded=clearField(b,stay)
  for(const p of sides) {
    const a=b.players[p]
    a.grave.push(...discarded[p],...a.specials)
    a.specials=[]
    a.passed=false
    if(a.faction==='NOR' && winner===p) draw(a,1)
    if(a.faction==='SKE' && b.history.length===2){
      const choices=shuffled(a.grave.filter(eligible),rng).slice(0,2)
      for(const id of choices) b.queue.push({p,id:remove(a.grave,id)})
    }
  }
  b.resume=winner<0?rng.int(2):winner
}
function advance(b,rng) {
  if(b.phase!=='play') return
  while(b.queue.length) {
    const {p,id}=b.queue.shift()
    b.turn=p
    if(byId[id].lanes.length>1) { b.phase='revive'; b.revive=id;return }
    deploy(b,p,id,byId[id].lanes[0],rng)
    if(b.phase!=='play') return
  }
  b.turn=b.resume
}
function ready(b,p,rng) {
  const a=b.players[p]
  a.deck.push(...a.swaps)
  a.swaps=[]
  shuffled(a.deck,rng)
  b.turn=p===0?1:b.first
  if(p===1) b.phase='play'
}

// The local player, remote player and simulation all submit indices into the same legal menu.
export function submit(b,p,seq,index){
  if(b.finished || p!==b.turn || seq!==b.seq || !Number.isInteger(index)) return false
  const m=legal(b)[index]
  if(!m) return false
  execute(b,m)
  return true
}
export function execute(b,m) {
  const p=b.turn,a=b.players[p],other=b.players[1-p],rng=new RNG(b.seed)
  b.seq++
  if(m.k==='first') { b.first=m.first;b.phase='swap';b.turn=0 }
  else if(m.k==='swap'||m.k==='ready') {
    if(m.k==='swap') { a.swaps.push(remove(a.hand,m.id));draw(a,1) }
    if(m.k==='ready'||a.swaps.length===2) ready(b,p,rng)
  } else {
    if(b.phase==='play') b.resume=other.passed?p:1-p
    if(['play','pass','leader','medic','revive'].includes(m.k)) {
      b.log.push({p,k:m.k,id:m.id,r:m.r,round:b.history.length+1})
      if(b.log.length>24) b.log.shift()
    }
    switch(m.k) {
      case 'pass':
        a.passed=true
        if(other.passed) finishRound(b,rng)
        break
      case 'leader': lead(b,p,m,rng); break
      case 'discard':
        a.grave.push(remove(a.hand,m.id))
        if(!--b.remaining) b.phase='fetch'
        break
      case 'fetch':
        a.hand.push(remove(a.deck,m.id))
        shuffled(a.deck,rng)
        b.phase='play'
        break
      case 'medic': case 'revive':
        if(m.k==='medic') remove(a.grave,m.id)
        else delete b.revive
        b.phase='play'
        deploy(b,p,m.id,m.r,rng,b.log.at(-1))
        break
      case 'play':
        remove(a.hand,m.id)
        if(m.e==='unit') deploy(b,p,m.id,m.r,rng,b.log.at(-1))
        else special(b,p,m)
        break
    }
    advance(b,rng)
  }
  b.seed=rng.state
  return b
}

function companionState(a) {
  const status={}
  for(const id of a.hand) {
    const target=musterTarget(id)
    if(!target)continue
    status[id]=a.hand.includes(target)?'hand':a.deck.includes(target)||a.swaps.includes(target)?'deck':
      a.rows.some(row=>row.ids.includes(target))?'field':a.grave.includes(target)?'grave':'missing'
  }
  return status
}

// The guest only receives public information and their own choices. Never send RNG or deck order.
export function viewFor(b,seat) {
  const {history,finished,winner,turn,seq,phase,weather,log}=b
  return {history,finished,winner,turn,seq,phase,weather,log,rules:b.rules??'classic',
    players:b.players.map((a,i)=>({
      rows:a.rows,leader:a.leader,faction:a.faction,gems:a.gems,passed:a.passed,spent:a.spent,
      handCount:a.hand.length,deckCount:a.deck.length,grave:a.grave,
      ...(i===seat?{hand:a.hand,scouted:a.scouted,swaps:a.swaps.length,used:a.used,companions:companionState(a)}:{})
    })),moves:turn===seat?legal(b):[]}
}
