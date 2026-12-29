import {byId,has,score,scoreRow,sides,leaderActive,isCold} from './board.js'
import {RNG,deriveSeed} from '../lib/rng.js'
import {cost} from './deck.js'
import {execute,legal} from './duel.js'

const styles=[
  {reserve:1.1,risk:1.1,fold:18}, // conserve cards
  {reserve:0.78,risk:0.68,fold:25}, // push for two rounds
  {reserve:0.98,risk:1.45,fold:21}, // play around removal
  {reserve:0.93,risk:1,fold:22}
]
function best(moves,rate) {
  let top,high=-Infinity
  for(const move of moves) {
    const v=rate(move)
    if(v>high) { top=move;high=v }
  }
  return top
}
function keep(id,a) {
  const c=byId[id]
  let v=cost(c)
  if (has(c,'muster')) {
    const doubles=a.hand.filter(x=>x!==id&&c.allies.includes(byId[x].group)).length
    v+=doubles?-12:5
  }
  if(has(c,'bond') && a.hand.some(x=>x!==id&&c.group===byId[x].group)) v+=9
  if(has(c,'brew') && !a.hand.some(x=>has(byId[x],'berserk'))) v-=5
  if(c.type==='special' && a.hand.some(x=>x!==id&&c.group===byId[x].group)) v-=4
  return v
}

// The estimates cannot read the opponent's cards, draw order, or future random rolls.
function estimateState(b,p) {
  const players=b.players.map((a,i)=>({...a,
    hand:i===p?[...a.hand]:Array(a.hand.length).fill(null),
    deck:i===p?[...a.deck].sort():Array(a.deck.length).fill(null),
    grave:[...a.grave],used:[],specials:[...a.specials],scouted:[],
    rows:a.rows.map(row=>({...row,ids:[...row.ids]}))}))
  return {...b,players,seed:deriveSeed(b.seq,'estimate'),log:[],queue:[],weather:[...b.weather],weatherCards:[...b.weatherCards]}
}
function delta(b,p,m,current,spies,bran) {
  const a=b.players[p], c=byId[m.id]
  if(m.e==='unit' && !c.allies && !c.abilities.some(e=>['burn','brew','berserk','spy','medic'].includes(e))) {
    const row=a.rows[m.r]
    const next=scoreRow({...row,ids:row.ids.concat(m.id)},isCold(b.weather,m.r),bran,spies)
    return {gain:next.total-current[p].rows[m.r].total,extra:0}
  }
  const next=estimateState(b,p)
  execute(next,m)
  const after=score(next)
  const gain=after[p].total-current[p].total+current[1-p].total-after[1-p].total
  const extra=next.players[p].hand.length-a.hand.length+(m.k==='play'?1:0)
  const revived=next.phase==='medic'?Math.max(0,...a.grave.map(id=>byId[id].type==='unit' ? cost(byId[id]) : 0)):0
  return {gain:gain+revived,extra}
}

function setupChoice(b,p,list) {
  const a=b.players[p]
  if(b.phase==='first') return list.find(m=>m.first!==p)
  if(b.phase==='swap') {
    const bad=best(list.slice(1),m=>-keep(m.id,a))
    return bad && keep(bad.id,a)<5.5 ? bad : list[0]
  }
  if(b.phase==='discard') return best(list,m=>-keep(m.id,a))
  if(b.phase==='fetch') return best(list,m=>keep(m.id,a))
  return best(list,m=>{
    const c=byId[m.id]
    if(has(c,'spy')) return a.deck.length>=2?21-c.strength*0.5:-c.strength
    const row=a.rows[m.r]
    const v=scoreRow({...row,ids:row.ids.concat(m.id)},isCold(b.weather,m.r)).total-scoreRow(row,isCold(b.weather,m.r)).total
    return v+cost(c)-c.strength+(has(c,'burn')?4:0)
  })
}

export function decide(b,style=3) {
  const p=b.turn, a=b.players[p],o=b.players[1-p],list=legal(b)
  if(b.phase!=='play') return setupChoice(b,p,list)
  const pass=list[0]
  if(list.length===1) return pass
  const current=score(b)
  const lead=current[p].total-current[1-p].total
  const tie=(Number(a.faction==='NIL')-Number(o.faction==='NIL'))*0.5
  const ahead=lead+tie>0
  const profile=styles[style%styles.length], critical=a.gems===1, final=critical&&o.gems===1
  const handGap=a.hand.length-o.hand.length
  if(o.passed && ahead) return pass
  if(o.passed && !critical && lead+tie===0 && o.gems===1) return pass
  const bran=leaderActive(b,p,'SKE005'),spies=sides.some(i=>leaderActive(b,i,'MON001'))
  const noise=new RNG(deriveSeed(b.seq,'policy'+style+p))
  const knownBurn=a.scouted.some(id=>has(byId[id],'burn') && !b.log.some(x=>x.p===1-p && x.id===id))
  const plan=[]
  const memo=new Set()
  for(let i=1;i<list.length;i++) {
    const m=list[i], c=byId[m.id]
    const key=c.group+'/'+m.r+'/'+m.target
    if(memo.has(key)) continue
    memo.add(key)
    const {gain,extra}=delta(b,p,m,current,spies,bran)
    const win=lead+tie+gain>0
    const urgent=o.passed && win
    let value=gain+extra*(final?6:9.5)
    const spend=(m.k==='leader'?5:keep(m.id,a))
    if(urgent) value=100-spend+extra*6-Math.abs(gain+lead)*0.15
    else {
      if(!final) value-=spend*0.31*profile.reserve
      if(has(c,'spy') && extra>=2) value+=7
      if(m.e==='decoy') {
        const target=byId[m.target]
        value+=has(target,'spy')?10:has(target,'medic')?6:has(target,'burn')?3:-8
      }
      if(m.e==='trade') value=a.hand.slice().sort((x,y)=>keep(x,a)-keep(y,a)).slice(0,2)
        .reduce((n,id)=>n-keep(id,a),13)
      if(m.e==='reset') value=(o.grave.length-a.grave.length)*0.7+(o.faction==='SKE'?5:0)
      if(m.e==='scout') value=4.5
      if(m.e==='steal'||m.e==='recover') value+=cost(byId[m.target])*0.65
      if(m.e==='unit') {
        if(has(c,'bond')) {
          const group=a.hand.filter(id=>byId[id].group===c.group).length
          value+=Math.min(group-1,2)*5
        }
        if(has(c,'berserk') && a.hand.some(id=>has(byId[id],'brew'))) value+=6
        if(has(c,'summon')&&!final) value+=6
        if(has(c,'medic') && !a.grave.length && !final) value-=8
        if(c.type==='unit' && gain>=12 && !o.passed) value-=profile.risk*(knownBurn?10:3)
      }
      if((m.e==='horn'||m.e==='brew'||has(c,'burn')) && gain<7 && !o.passed) value-=5
      if(final && !o.passed && (m.e==='burn'||m.e==='horn'||m.e==='clear'||has(c,'burn')) && a.hand.length>2) value*=0.65
      if(!final && ahead && gain>8 && !has(c,'spy')) value-=0.42*gain
      if(win && !ahead) value+=3
      if(o.passed && !win && !critical && lead+gain+tie<0) value-=4
    }
    plan.push({m,win,gain,extra,value:value+noise.float()*1.35})
  }
  const top=best(plan,x=>x.value)
  if(!top) return pass
  if(!critical && !top.win && top.extra<2) {
    if(-lead>profile.fold + Math.max(top.gain-7,0) + 4*handGap) return pass
    if(o.passed && handGap<=0 && !ahead && lead+top.gain<0 && a.hand.length<8) return pass
  }
  if(!o.passed && !critical && top.extra<2) {
    if(ahead && lead>=10-handGap*2 && handGap>=-1 && a.hand.length<=8) return pass
    if(handGap<=-2 && a.hand.length<=6 && !ahead && !top.win) return pass
  }
  if(top.value<=0 && (ahead || !critical || !o.passed && a.hand.length===1)) return pass
  if(o.passed && !top.win && top.gain<=0 && top.extra<=0 && top.value<1) return pass
  return top.m
}
