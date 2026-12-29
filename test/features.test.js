import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {byId,factions,pools,groups,score} from '../docs/core/board.js'
import {starter,counts,matchDraft,valid,musterTarget} from '../docs/core/deck.js'
import {start,execute,legal,viewFor} from '../docs/core/duel.js'
import {cardSounds,duelSounds,soundFrame,abilities,marks,rows} from '../docs/core/feedback.js'
import {RNG} from '../docs/lib/rng.js'

const advanced=d=>valid(d,false,'advanced')
const act=(b,k,id)=>execute(b,legal(b).find(m=>m.k===k&&m.id===id))

test('advanced checks count hero power and cap medics and spies even when they are heroes',()=>{
  const build=(f,include)=> {
    const base=starter(f,'advanced')
    const filler=pools[f].filter(c=>c.strength!=null&&!c.side&&!c.abilities.length&&!include.includes(c.id))
      .sort((a,b)=>a.strength-b.strength)
    const ids=[...include,...filler.slice(0,22-include.length).map(c=>c.id)]
    return {...base,ids}
  }
  for(const ability of ['spy','medic']) {
    const cards=pools.NIL.filter(c=>c.abilities.includes(ability)).slice(0,3)
    assert.equal(cards.length,3)
    assert.ok(cards.some(c=>c.type==='hero'))
    const d=build('NIL',cards.map(c=>c.id))
    assert.equal(counts(d).units,22)
    assert.ok(counts(d).power<=130)
    assert.ok(valid(d))
    assert.equal(advanced(d),false)
    assert.ok(advanced(build('NIL',cards.slice(0,2).map(c=>c.id))))
  }
  const base=starter('NOR','advanced')
  assert.ok(advanced(base))
  assert.equal(counts(base).specials,5)
  assert.equal(advanced(starter('NOR')),false)
  assert.ok(valid(starter('NOR')))
  assert.equal(valid(base,false,'unknown'),false)
  const exact={...base,ids:[...base.ids,'NOR009','NOR014']}
  assert.equal(counts(exact).power,130)
  assert.equal(counts(exact).medics,2)
  assert.equal(counts(exact).spies,2)
  assert.ok(advanced(exact))
  assert.equal(advanced({...exact,ids:[...exact.ids,'NOR038']}),false)
  const extra={...base,ids:[...base.ids,'NOR007','NOR009']}
  assert.equal(counts(extra).power,138)
  assert.equal(advanced(extra),false)
  assert.throws(()=>start([base,extra],5,'advanced'))
  assert.throws(()=>start([extra,base],5,'advanced'))
  assert.ok(start([base,extra],5,'classic'))
  const only21={...base,ids:base.ids.filter(id=>byId[id].type!=='special').slice(0,21)}
  assert.equal(advanced(only21),false)
})

test('recommended decks fit both rule sets and include a unique named muster target',()=>{
  for(const f of factions)for(const rules of ['classic','advanced']){
    const base=starter(f,rules)
    assert.ok(valid(base,false,rules))
    const rng=new RNG(567)
    for(let i=0;i<125;i++) {
      const deck=matchDraft(f,rng,rules)
      assert.ok(valid(deck,false,rules))
      for(const id of deck.ids){
        const ally=musterTarget(id)
        if(ally)assert.ok(deck.ids.includes(ally))
      }
    }
    const b=start([base,matchDraft(f,rng,rules)],3,rules)
    for(const seat of [0,1])assert.equal(viewFor(b,seat).rules,rules)
  }
})

test('Roach follows both heroes into melee only from hand or deck, in each faction',()=>{
  const cases={NOR:['NOR007','NOR009','NOR044'],MON:['MON007','MON009','MON051'],
    NIL:['NIL007','NIL008','NIL043'],SKE:['SKE008','SKE010','SKE040'],SCO:['SCO007','SCO009','SCO050']}
  for(const [f,[ciri,geralt,roach]] of Object.entries(cases)) {
    for(const id of [ciri,geralt]) for(const zone of ['deck','hand','field','grave','missing']) {
      const b=start([starter(f),starter('MON')],11)
      b.phase='play';b.turn=0
      const a=b.players[0]
      a.hand=[id]
      a.deck=[]
      if(zone==='field')a.rows[0].ids.push(roach)
      else if(zone!=='missing')a[zone].push(roach)
      if(f==='NOR')a.deck.push('NOR013') // Vernon Roche is a different card
      const own=viewFor(b,0)
      assert.equal(own.players[0].companions[id],zone)
      assert.equal(viewFor(b,1).players[0].companions,undefined)
      const frame=soundFrame(own,0)
      act(b,'play',id)
      const available=zone==='deck'||zone==='hand'
      assert.equal(a.rows[0].ids.filter(x=>x===roach).length,Number(available||zone==='field'))
      assert.equal(score(b)[0].total,available||zone==='field'?18:15)
      assert.equal(b.log.at(-1).pulled,Number(available))
      assert.equal(duelSounds(frame,viewFor(b,0),0).includes('muster'),available)
      if(f==='NOR')assert.ok(a.deck.includes('NOR013'))
    }
  }
})

test('audio events occur once per accepted move and are relative to each seat',()=>{
  const b=start([starter('NOR'),starter('MON')],4)
  b.phase='play';b.turn=0;b.players[0].hand=['NOR051']
  const frames=[0,1].map(p=>soundFrame(viewFor(b,p),p))
  act(b,'play','NOR051')
  assert.deepEqual(duelSounds(frames[0],viewFor(b,0),0),['spy','turn_op'])
  assert.deepEqual(duelSounds(frames[1],viewFor(b,1),1),['spy','turn_me'])
  const after=viewFor(b,0)
  assert.deepEqual(duelSounds(soundFrame(after,0),after,0),[])
  assert.deepEqual(duelSounds(null,after,0),[])
  act(b,'pass')
  const passed=soundFrame(viewFor(b,0),0)
  act(b,'pass')
  assert.deepEqual(duelSounds(passed,viewFor(b,0),0),['round_lose'])
  assert.deepEqual(duelSounds(passed,viewFor(b,1),1),['round_win'])
})

test('icons and placement recordings resolve to supplied files',()=>{
  const exists=path=>assert.ok(existsSync(new URL('../docs/'+path,import.meta.url)),path)
  for(const c of groups) {
    for(const ability of marks(c))exists('assets/icons/card_ability_'+abilities[ability]+'.png')
    if(c.type!=='leader')for(const lane of c.lanes.length?c.lanes:[undefined]){
      for(const key of cardSounds(c.id,lane))exists('sfx/'+key+'.mp3')
    }
  }
  for(const lane of [...rows,'agile'])exists('assets/icons/card_row_'+lane+'.png')
  for(const key of ['sfx','history','exit','view'])exists('svg/'+key+'.svg')
  assert.deepEqual(cardSounds('NOR065-1/3'),['rain'])
})
