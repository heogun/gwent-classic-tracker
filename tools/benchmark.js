import {decide as legacy} from './legacy-policy.js'
import {byId,factions} from '../docs/core/board.js'
import {start,legal,execute} from '../docs/core/duel.js'
import {draft,starter} from '../docs/core/deck.js'
import {decide} from '../docs/core/strategy.js'
import {GameRNG,RNG} from '../docs/lib/rng.js'
let fallback=0
function baseline(b) {
  const list=legal(b)
  if(b.phase!=='play')return decide(b)
  const agents=b.players.map(a=>({...a,hand:a.hand.map(id=>byId[id]),deck:a.deck.map(id=>byId[id]),grave:a.grave.map(id=>byId[id]),scouted:a.scouted.reduce((s,id)=>s+byId[id].strength,0)}))
  const move=legacy(b,b.turn,agents,b.players[1-b.turn].passed)
  if(!move)return list[0]
  const choice=list.find(m=>m.id===move.c.id && (move.r==null||move.r===m.r) &&
    (move.target===undefined||move.e==='decoy'&&move.target===m.j||move.target?.id===m.target) &&
    (m.e!=='weather'||byId[m.target].abilities.includes(move.e)))
  if(!choice)fallback++
  return choice||list[0]
}
for (const mode of ['starter','draft']){
  let wins=0,draw=0,loss=0
  const f=factions.flatMap(x=>factions.filter(y=>x!==y).map(y=>[x,y]))
  for(let i=0;i<1000;i++){
    const seed=90000+i,rng=new RNG(seed)
    const decks=f[i%20].map(x=>mode==='starter'?starter(x):draft(x,rng))
    for(let newSeat=0;newSeat<2;newSeat++){
      const b=start(decks,seed)
      GameRNG.reset(seed)
      while(!b.finished){
        if(b.seq>350)throw Error('move limit')
        execute(b,b.turn===newSeat?decide(b):baseline(b))
      }
      if(b.winner===newSeat)wins++
      else if(b.winner===-1)draw++
      else loss++
    }
  }
  console.log({mode,wins,draw,loss,fallback})
}
