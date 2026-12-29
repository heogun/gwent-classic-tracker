// Local statistical model. It uses the same field and round scoring as the tracker.
import { GameRNG as streams, RNG, deriveSeed } from '../lib/rng.js'
import { factions, pools, byId, has, sides, lanes, newGame, leaderActive, score,
  scoreRow, isCold, weatherRows, burnTargets, burn, transform, settle, clearField, matchWinner } from './board.js'

const choose = (list,rng=streams.game) => list[rng.int(list.length)]
function shuffle(list,rng) {
  for(let i=list.length-1;i>0;i--){
    const j=rng.int(i+1)
    ;[list[i],list[j]]=[list[j],list[i]]
  }
  return list
}
function best(list,weight) {
  let item, max=-Infinity
  for (const c of list) {
    const value=weight(c)
    if (value>max) { item=c; max=value }
  }
  return item
}
function remove(list,c) { return list.splice(list.indexOf(c),1)[0] }
const unitValue = c => has(c,'spy') ? 14-c.strength/2 :
  c.strength + (has(c,'medic')?6:0) + (has(c,'bond') || has(c,'muster') ? 3:0) + (has(c,'horn')?4:0)
const isUnit = c => c.type==='hero' || c.type==='unit'
const revivable = c => c.type==='unit' && !c.side
function draw(agent,n) {
  while(n-- && agent.deck.length) agent.hand.push(agent.deck.pop())
}
function sample(pool,n,rng) {
  // Independent random preferences plus a shared group preference for combos.
  const synergy = {}
  return pool.map(c=>{
    const bias = (synergy[c.group] ??= rng.float())
    return {c,w:rng.float()*16 + bias*6 + (isUnit(c)?unitValue(c)*0.64:0)}
  }).sort((a,b)=>b.w-a.w).slice(0,n).map(x=>x.c)
}
function prepare(player,rng,mode) {
  const pool = pools[player.faction].filter(c=>!c.side)
  const starter=mode==='starter'
  player.leader = (starter ? pool.find(c=>c.starter && c.type==='leader') :
    choose(pool.filter(c=>c.type==='leader'),rng)).id
  const deck = starter ? pool.filter(c=>c.starter && c.type!=='leader') :
    [...sample(pool.filter(isUnit),24,rng), ...sample(pool.filter(c=>c.type==='special'),6,rng)]
  const picks = new Set([player.leader,...deck.map(c=>c.group)])
  const agent = {rng,deck:shuffle(deck,rng),picks,used:new Set(),hand:[],grave:[],spent:false,specials:[]}
  draw(agent,10)
  const swap = agent.hand.filter(c=>c.type==='unit' && unitValue(c)<4 || c.allies?.includes(c.group) &&
    agent.hand.some(x=>x!==c && x.group===c.group)).slice(0,2)
  for(const c of swap) remove(agent.hand,c)
  draw(agent,swap.length)
  agent.deck.push(...swap)
  shuffle(agent.deck,rng)
  return agent
}
const leaders = {
  NOR001:'fog',NOR002:'clear',NOR003:'burn1',NOR004:'horn2',NOR005:'burn2',
  NIL001:'rain',NIL002:'passive',NIL003:'scout',NIL004:'steal',NIL005:'passive',
  MON001:'passive',MON002:'recover',MON003:'horn0',MON004:'trade',MON005:'weather',
  SCO001:'passive',SCO002:'shift',SCO003:'frost',SCO004:'burn0',SCO005:'horn1',
  SKE001:'ally',SKE002:'reset',SKE003:'storm',SKE004:'brew',SKE005:'passive'
}
const weather = Object.keys(weatherRows)
const specialInDeck = (a,e) => a.deck.find(c=>c.type==='special' && has(c,e))
const unitsOn = player => player.rows.flatMap(row=>row.ids.map(id=>byId[id]))
const cheapest = a => [...a.hand].sort((x,y)=>unitValue(x)-unitValue(y)).slice(0,2)
function boost(row,r,b,p) {
  const evaluate = flag => scoreRow({...row,horn:flag},isCold(b.weather,r),leaderActive(b,p,'SKE005'),
    sides.some(i=>leaderActive(b,i,'MON001'))).total
  return row.horn ? 0 : evaluate(true)-evaluate(false)
}
function weatherGain(b,p,e,current) {
  const next = e==='clear' ? [] : [...b.weather,e]
  if (e!=='clear' && b.weather.includes(e)) return 0
  const after=score({...b,weather:next})
  return after[p].total-current[p].total+current[1-p].total-after[1-p].total
}
function decide(b,p,agents,passed) {
  const me=b.players[p], a=agents[p], other=agents[1-p]
  const totals=score(b)
  const lead=totals[p].total-totals[1-p].total
  if (passed && (lead>0 || lead===0 && me.faction==='NIL')) return null
  const late=me.gems===1
  if (!late && lead < -19 && a.hand.length<9) return null
  if (!late && !passed && lead>=14 && a.hand.length<=8) return null
  const actions=[]
  function offer(value,c,e,r,target) {
    if(value>0) actions.push({c,e,r,target,weight:value*(0.84+streams.ai.float()*0.32)})
  }
  function special(c,e) {
    if (e==='horn') lanes.forEach(r=>offer(boost(me.rows[r],r,b,p),c,e,r))
    if (e==='brew') lanes.forEach(r=>offer(me.rows[r].ids.filter(id=>has(byId[id],'berserk')).length*9,c,e,r))
    if (e==='burn') {
      const amount=burnTargets(b).reduce((n,t)=>n+(t.p===p?-1:1)*totals[t.p].rows[t.r].values[t.i],0)
      offer(amount,c,e)
    }
    if (e==='decoy') me.rows.forEach((row,r)=>row.ids.forEach((id,i)=>{
      const unit=byId[id]
      if (unit.type==='unit' && (has(unit,'spy') || has(unit,'medic') && a.grave.some(revivable)))
        offer(has(unit,'spy') ? 13 : 5,c,e,r,i)
    }))
    if (weather.includes(e) || e==='clear') offer(weatherGain(b,p,e,totals),c,e)
  }
  for(const c of a.hand) {
    if (c.type==='special') { special(c,c.abilities[0]); continue }
    for (const r of c.lanes) {
      let value=unitValue(c)
      if (has(c,'spy')) value= a.deck.length ? 17-c.strength/2 : -1
      else if (c.type!=='hero') {
        if (isCold(b.weather,r)) value=Math.max(1,value*0.3)
        if (me.rows[r].horn) value*=1.6
        if (has(c,'bond') && me.rows[r].ids.some(id=>byId[id].group===c.group)) value+=9
        if (has(c,'medic') && !a.grave.some(revivable)) value=Math.max(0.1,value-8)
      }
      if (has(c,'burn') && !c.globalBurn && burnTargets(b,1-p,r).length) value+=8
      if (passed && value>-lead && !has(c,'spy')) value=30-value*0.3
      offer(Math.max(0.05,value),c,'unit',r)
    }
  }
  if (!a.spent) {
    const e=leaders[me.leader], c=byId[me.leader], r=Number(e.at(-1))
    if (e.startsWith('horn')) offer(boost(me.rows[r],r,b,p),c,'horn',r)
    if (e.startsWith('burn') && burnTargets(b,1-p,r).length) offer(10,c,'target',r)
    if (e==='clear') special(c,e)
    for (const w of [...weather,'brew']) {
      if ((e===w || e==='weather' && w!=='brew') && specialInDeck(a,w)) special(c,w)
    }
    if (e==='recover' || e==='steal') {
      const target=best((e==='recover'?a:other).grave.filter(x=>revivable(x)||x.type==='special'),unitValue)
      if (target) offer(10,c,e,null,target)
    }
    if (e==='ally') {
      const allies=unitsOn(me).filter(x=>has(x,'bond'))
      const match=a.deck.find(x=>allies.some(y=>y.group===x.group))
      if (match) offer(15,c,e,null,match)
    }
    if (e==='trade' && a.hand.length>=2 && a.deck.length &&
      cheapest(a).reduce((s,x)=>s+unitValue(x),0)<7) offer(6,c,e)
    if (e==='shift' && unitsOn(me).some(x=>has(x,'agile')) && (b.weather.length || me.rows.some(x=>x.horn))) offer(5,c,e)
    if (e==='reset' && other.grave.some(revivable) && other.grave.length>a.grave.length) offer(4,c,e)
    if (e==='scout' && other.hand.length) offer(5,c,e)
  }
  const action=best(actions,x=>x.weight)
  if (a.scouted && !late && !passed && lead<0 && a.scouted+lead*-1>24) return null
  return action
}
function destroy(b,agents,p,r) {
  const targets=burnTargets(b,p,r)
  burn(b,targets)
  for (const t of targets) if (!byId[t.id].side) agents[t.p].grave.push(byId[t.id])
}
function deploy(b,agents,p,c,r=c.lanes[0]) {
  const a=agents[p]
  a.used.add(c.group)
  const holder=has(c,'spy') ? 1-p : p
  const row=b.players[holder].rows[r]
  row.ids.push(c.id)
  if (has(c,'spy')) draw(a,2)
  if (has(c,'burn')) c.globalBurn ? destroy(b,agents) : destroy(b,agents,1-p,r)
  if (has(c,'berserk') || has(c,'brew')) transform(row)
  if (c.allies) {
    const matches=[]
    for (const source of [a.deck,a.hand]) {
      for (let i=source.length-1;i>=0;i--) if (c.allies.includes(source[i].group)) matches.push(source.splice(i,1)[0])
    }
    for (const ally of matches) deploy(b,agents,p,ally)
    shuffle(a.deck,a.rng)
  }
  if (has(c,'medic')) {
    const options=a.grave.filter(revivable)
    const target=sides.some(i=>leaderActive(b,i,'NIL002')) ? choose(options) : best(options,unitValue)
    if (target) deploy(b,agents,p,remove(a.grave,target))
  }
}
function act(b,agents,p,{c,e,r,target}) {
  const a=agents[p], me=b.players[p], row=me.rows[r]
  if (c.type==='leader') {
    a.spent=true
    if (weather.includes(e) || e==='brew') {
      const fromDeck=remove(a.deck,specialInDeck(a,e))
      a.used.add(fromDeck.group)
      a.specials.push(fromDeck)
      shuffle(a.deck,a.rng)
    }
  } else {
    remove(a.hand,c)
    if (c.type==='special') a.specials.push(c)
  }
  a.used.add(c.group)
  switch(e) {
    case 'unit': deploy(b,agents,p,c,r); break
    case 'horn': row.horn=true; break
    case 'brew': row.brew=true; transform(row); break
    case 'decoy': a.hand.push(byId[row.ids.splice(target,1)[0]]); break
    case 'target': destroy(b,agents,1-p,r); break
    case 'burn': destroy(b,agents); break
    case 'clear': b.weather=[]; break
    case 'recover': case 'steal': a.hand.push(remove(agents[e==='recover'?p:1-p].grave,target)); break
    case 'ally': deploy(b,agents,p,remove(a.deck,target)); break
    case 'trade':
      for (const x of cheapest(a)) a.grave.push(remove(a.hand,x))
      a.hand.push(remove(a.deck,best(a.deck,unitValue)))
      shuffle(a.deck,a.rng)
      break
    case 'scout': a.scouted=shuffle([...agents[1-p].hand],streams.ai).slice(0,3).reduce((s,x)=>s+unitValue(x),0); break
    case 'reset':
      for (const x of agents) { x.deck.push(...x.grave); x.grave=[]; shuffle(x.deck,x.rng) }
      break
    case 'shift':
      for (const from of [0,1]) {
        const source=me.rows[from], dest=me.rows[1-from]
        for (const id of [...source.ids]) {
          if (!has(byId[id],'agile')) continue
          const before=score(b)[p].total
          dest.ids.push(remove(source.ids,id))
          if (score(b)[p].total<=before) source.ids.push(dest.ids.pop())
        }
      }
      break
    default: if (weather.includes(e)) b.weather.push(e)
  }
}

export function simulate(seed,mode='draft',first='',second='') {
  streams.reset(seed)
  const f=first || choose(factions.filter(x=>x!==second))
  const g=second || choose(factions.filter(x=>x!==f))
  const b=newGame(f,g)
  const agents=b.players.map((player,p)=>prepare(player,streams.deckFor(p?'guest':'host'),mode))
  let turn=f==='SCO' ? 1 : g==='SCO' ? 0 : streams.game.int(2)
  for (const p of sides) {
    const me=b.players[p], a=agents[p]
    a.spent=!leaderActive(b,p,me.leader) || leaders[me.leader]==='passive'
    if (leaderActive(b,p,'SCO001')) draw(a,1)
    if (a.spent && leaderActive(b,p,me.leader)) a.used.add(me.leader)
  }
  while (!b.finished) {
    const passed=[false,false]
    let moves=0
    while (!passed[0] || !passed[1]) {
      if (++moves>200) throw Error('Move limit: '+seed)
      const action=decide(b,turn,agents,passed[1-turn])
      if (action) act(b,agents,turn,action)
      else passed[turn]=true
      if(!passed[1-turn]) turn=1-turn
    }
    const winner=settle(b)
    if(b.finished) break
    const survivors=b.players.map(player=>player.faction==='MON' ? choose(unitsOn(player).filter(c=>c.type==='unit'))?.id : null)
    const discarded=clearField(b,survivors)
    agents.forEach((a,p)=>{
      a.grave.push(...discarded[p].map(id=>byId[id]).filter(c=>!c.side),...a.specials)
      a.specials=[]
      a.scouted=0
      if (winner===p && b.players[p].faction==='NOR') draw(a,1)
    })
    if (b.history.length===2) {
      agents.forEach((a,p)=>{
        if (b.players[p].faction!=='SKE') return
        const choices=shuffle(a.grave.filter(revivable),streams.game).slice(0,2)
        for (const c of choices) remove(a.grave,c)
        for (const c of choices) deploy(b,agents,p,c)
      })
    }
    turn=winner===-1 ? streams.game.int(2) : winner
  }
  return {winner:matchWinner(b),history:b.history,players:agents.map(({picks,used},p)=>({faction:b.players[p].faction,picks,used}))}
}

export function emptyReport({seed,mode='draft',first='',second=''}) {
  return {version:1,seed,mode,first,second,games:0,rounds:0,draws:0,factions:{},cards:{}}
}
export function runBatch(report,n) {
  const rng=new RNG(deriveSeed(report.seed,'matches'))
  // Advance directly to the next game so chunk sizes never affect the report.
  rng.state=(rng.state+Math.imul(report.games,0x6D2B79F5))>>>0
  for(let i=0;i<n;i++) {
    const {history,players,winner}=simulate(rng.uint32(),report.mode,report.first,report.second)
    report.games++
    report.rounds+=history.length
    if(winner===-1) report.draws++
    players.forEach(({faction,picks,used},p)=>{
      const f=(report.factions[faction]??={n:0,wins:0})
      f.n++
      if(winner===p) f.wins++
      for (const id of picks) {
        const row=(report.cards[id]??={picked:0,won:0,used:0,usedWon:0})
        row.picked++
        if(winner===p) row.won++
        if (used.has(id)) { row.used++; if(winner===p) row.usedWon++ }
      }
    })
  }
  return report
}
