// Frozen turn policy of commit 266850a. Only used by tools/benchmark.js.
import {GameRNG as streams} from '../docs/lib/rng.js'
import {byId,has,sides,lanes,leaderActive,score,scoreRow,isCold,weatherRows,burnTargets} from '../docs/core/board.js'
function best(list,weight) {
  let item, max=-Infinity
  for (const c of list) {
    const value=weight(c)
    if (value>max) { item=c; max=value }
  }
  return item
}
const unitValue = c => has(c,'spy') ? 14-c.strength/2 :
  c.strength + (has(c,'medic')?6:0) + (has(c,'bond') || has(c,'muster') ? 3:0) + (has(c,'horn')?4:0)
const revivable = c => c.type==='unit' && !c.side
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
export function decide(b,p,agents,passed) {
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
