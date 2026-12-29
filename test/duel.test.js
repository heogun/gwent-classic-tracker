import test from 'node:test'
import assert from 'node:assert/strict'
import {byId,score,factions,pools} from '../docs/core/board.js'
import {start,execute,legal,submit,viewFor} from '../docs/core/duel.js'
import {valid,draft,starter} from '../docs/core/deck.js'
import {RNG} from '../docs/lib/rng.js'
import {interval,runBatch,emptyReport} from '../docs/core/sim.js'
import {decide} from '../docs/core/strategy.js'

function setup(hand=[],f='NOR',g='MON'){
  const b=start([starter(f),starter(g)],1234)
  b.phase='play'; b.turn=0
  b.players[0].hand=hand
  return b
}
function move(b,k,id,r) {
  const m=legal(b).find(m=>m.k===k&&(!id||m.id===id)&&(r===undefined||m.r===r))
  assert.ok(m,k+' '+id)
  execute(b,m)
}
test('draft and saved decks respect printing counts and side deck restrictions',()=>{
  const rng=new RNG(12345)
  for(const f of factions) {
    assert.ok(valid(starter(f)))
    for(let i=0;i<100;i++)assert.ok(valid(draft(f,rng)))
  }
  const d=starter('NOR')
  for(const id of [d.ids[0],'MON006','NOR020-1/2','NOR005','@2','invalid'])assert.ok(!valid({...d,ids:d.ids.concat(id)}))
  assert.ok(!valid({...d,ids:d.ids.slice(0,21)}))
  assert.ok(!valid({...d,ids:pools.NOR.filter(x=>!x.side&&x.type!=='leader').map(x=>x.id)}))
})
test('two mulligans do not return either card before the replacement draws',()=>{
  const b=start([starter('NOR'),starter('MON')],34)
  const a=b.players[0], originals=a.hand.slice(0,2)
  for(const id of originals) move(b,'swap',id)
  assert.equal(a.hand.length,10)
  assert.equal(b.turn,1)
  assert.ok(originals.every(id=>a.deck.includes(id)&&!a.hand.includes(id)))
  move(b,'ready')
  assert.equal(b.phase,'play')
})
test('Scoia first move and passive leader cancelled by Nilfgaard',()=>{
  const d=starter('SCO')
  d.leader='SCO001'
  const opposing=starter('NIL')
  assert.equal(start([d,opposing],4).players[0].hand.length,11)
  opposing.leader='NIL005'
  const b=start([d,opposing],4)
  assert.equal(b.players[0].hand.length,10)
  execute(b,legal(b)[1])
  move(b,'ready');move(b,'ready')
  assert.equal(b.turn,1)
})
test('a peer cannot play out of turn, repeat a packet or view hidden information',()=>{
  const b=setup(['NOR021'])
  const view=viewFor(b,1)
  assert.equal(view.seed,undefined)
  assert.equal(view.players[0].hand,undefined)
  assert.equal(view.players[1].deck,undefined)
  assert.equal(view.players[0].scouted,undefined)
  assert.deepEqual(view.moves,[])
  assert.equal(submit(b,0,0,-1),false)
  assert.equal(submit(b,1,0,0),false)
  assert.equal(submit(b,0,0,1),true)
  assert.equal(submit(b,1,0,0),false)
  assert.equal(score(b)[0].total,8)
})
test('spy placement and decoy can exchange sides and draw cards',()=>{
  const b=setup(['NOR041'])
  b.players[1].hand=['MON066-1/3']
  move(b,'play','NOR041')
  assert.equal(b.players[0].hand.length,2)
  assert.equal(score(b)[1].total,5)
  move(b,'play','MON066-1/3')
  assert.deepEqual(b.players[1].hand,['NOR041'])
  assert.equal(score(b)[1].total,0)
})
test('muster draws matching cards from both hand and deck',()=>{
  const b=setup(['MON024','MON025'],'MON','SKE')
  b.players[0].deck=['MON026','MON023']
  move(b,'play','MON024')
  assert.equal(score(b)[0].total,18)
  assert.deepEqual(b.players[0].deck,['MON023'])
  assert.equal(b.players[0].used.length,3)
})
test('medic lets controller choose a unit and its agile row before ending turn',()=>{
  const b=setup(['NOR029'])
  b.players[0].grave=['NOR008','NOR037','NOR020-1/2']
  move(b,'play','NOR029')
  assert.equal(b.phase,'medic')
  assert.equal(b.turn,0)
  assert.equal(legal(b).length,2)
  move(b,'medic','NOR037',1)
  assert.deepEqual(b.players[0].rows[1].ids,['NOR037'])
  assert.equal(b.turn,1)
})
test('trade leader requires two discards, then one deck card, all in one turn',()=>{
  const b=setup(['MON008','MON009'],'MON','NOR')
  const a=b.players[0]
  a.leader='MON004';a.deck=['MON037','MON006']
  move(b,'leader');move(b,'discard','MON008');move(b,'discard','MON009');move(b,'fetch','MON006')
  assert.equal(b.turn,1)
  assert.deepEqual(a.hand,['MON006'])
  assert.equal(a.spent,true)
})
test('scouting reveals cards only to the acting player',()=>{
  const b=setup([],'NIL','NOR')
  b.players[0].leader='NIL003'
  move(b,'leader')
  assert.equal(viewFor(b,0).players[0].scouted.length,3)
  assert.equal(viewFor(b,1).players[0].scouted,undefined)
})
test('leader weather and clear discard the correct physical cards',()=>{
  const b=setup([])
  b.players[0].leader='NOR001'
  b.players[0].deck=['NOR063-1/3']
  b.players[1].hand=['MON064-1/3']
  move(b,'leader')
  assert.deepEqual(b.weather,['fog'])
  move(b,'play','MON064-1/3')
  assert.deepEqual(b.weather,[])
  assert.deepEqual(b.players[0].grave,['NOR063-1/3'])
  assert.deepEqual(b.players[1].grave,['MON064-1/3'])
})
test('policy is independent of hidden enemy hand and future random state',()=>{
  const b=setup(['NOR021','NOR022','NOR029','NOR041','NOR064-1/3'])
  const m=decide(b)
  b.players[1].hand.fill('MON009')
  b.seed=112345
  b.players[0].deck.reverse()
  assert.deepEqual(decide(b),m)
})
test('all faction matchups finish with legal moves and compatible results',()=>{
  for(const f of factions) for(const g of factions) {
    const b=start([starter(f),starter(g)],41)
    while(!b.finished){
      assert.ok(b.seq<180)
      const action=decide(b)
      assert.ok(legal(b).some(x=>JSON.stringify(x)===JSON.stringify(action)))
      execute(b,action)
    }
    assert.ok(b.history.length>=2 && b.history.length<=3)
    assert.ok(b.players.some(a=>a.gems===0))
    assert.ok(b.players.every(a=>a.used.every(id=>byId[id])))
  }
})
test('balanced matchups, fixed deck observations and Wilson interval',()=>{
  const report=runBatch(emptyReport({seed:42}),100)
  for(const f of factions)assert.equal(report.factions[f].n,40)
  const fixed=runBatch(emptyReport({seed:1,custom:starter('NOR'),mode:'versusSaved',first:'NOR',second:'SKE'}),50)
  assert.equal(fixed.cards.NOR004.picked,50)
  assert.equal(fixed.cards.NOR003,undefined)
  assert.equal(interval(0,0),null)
  const [lo,hi]=interval(50,100)
  assert.ok(Math.abs(lo-0.40383)<0.001&&Math.abs(hi-0.59617)<0.001)
})
