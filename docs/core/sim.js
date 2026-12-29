import {RNG,deriveSeed} from '../lib/rng.js'
import {factions,byId} from './board.js'
import {start,execute} from './duel.js'
import {decide} from './strategy.js'
import {pick,draft,starter} from './deck.js'

export function simulate(seed,mode='draft',first='',second='',custom=null) {
  const rng=new RNG(deriveSeed(seed,'draft'))
  const f=custom?.faction || first || pick(factions.filter(x=>x!==second),rng)
  const g=second || pick(factions.filter(x=>x!==f),rng)
  const decks=[f,g].map((x,p)=>!p && custom?custom:mode==='starter'?starter(x):draft(x,rng))
  const styles=[rng.int(4),rng.int(4)]
  const b=start(decks,seed)
  while(!b.finished){
    if(b.seq>350) throw Error('Move limit: '+seed)
    execute(b,decide(b,styles[b.turn]))
  }
  return {winner:b.winner,history:b.history,players:b.players.map((a,p)=>({
    faction:a.faction,picks:picked(decks[p]),used:new Set(a.used)
  }))}
}
export function picked(deck) {
  return new Set([deck.leader,...deck.ids.map(id=>byId[id].group)])
}
export function emptyReport({seed,mode='draft',first='',second='',custom=null}) {
  return {version:2,seed,mode,first,second,custom,games:0,rounds:0,draws:0,factions:{},cards:{}}
}
export function record(report,{history,players,winner}) {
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
export function runBatch(report,n) {
  const rng=new RNG(deriveSeed(report.seed,'matches'))
  rng.state=(rng.state+Math.imul(report.games,0x6D2B79F5))>>>0
  const pairs=factions.flatMap(f=>factions.filter(g=>g!==f).map(g=>[f,g]))
    .filter(([f,g])=>(!report.first||report.first===f) && (!report.second||report.second===g))
  for(let i=0;i<n;i++) {
    const [f,g]=pairs.length?pairs[(report.games+report.seed)%pairs.length]:[report.first,report.second]
    record(report,simulate(rng.uint32(),report.mode,f,g,report.custom))
  }
  return report
}
export function interval(wins,n){
  if(!n) return null
  const z=1.959964, p=wins/n, a=z*z/n
  const center=(p+a/2)/(1+a), half=z*Math.sqrt((p*(1-p)+a/4)/n)/(1+a)
  return [Math.max(0,center-half),Math.min(1,center+half)]
}
