import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {cardMetrics,emptyReport,historyKey,picked,runBatch,simulate} from '../docs/core/sim.js'
import {groups,pools,byId,sum} from '../docs/core/board.js'
import {starter} from '../docs/core/deck.js'

function validate(report) {
  const factions=Object.values(report.factions)
  assert.equal(sum(factions.map(f=>f.n)),report.games*2)
  assert.equal(sum(factions.map(f=>f.wins))+report.draws,report.games)
  assert.ok(report.rounds>=report.games*2 && report.rounds<=report.games*3)
  for(const [id,c] of Object.entries(report.cards)) {
    const f=report.factions[byId[id].faction]
    assert.ok(!byId[id].side && c.picked<=f.n && c.won<=f.wins)
    assert.ok(c.usedWon<=c.used && c.usedWon<=c.won && c.used<=c.picked && c.won<=c.picked)
  }
}
test('seed and batch boundaries are reproducible',()=>{
  const one=runBatch(emptyReport({seed:42}),250)
  const two=runBatch(runBatch(emptyReport({seed:42}),37),213)
  assert.deepEqual(one,two)
  validate(one)
})
test('only the requested starter decks are used and side decks are excluded',()=>{
  const sim=simulate(777,'starter','SKE','NOR')
  for(const {picks,faction} of sim.players) {
    const expected=new Set(pools[faction].filter(c=>c.starter&&!c.side).map(c=>c.group))
    assert.deepEqual(picks,expected)
  }
  const fixed=runBatch(emptyReport({seed:15,mode:'starter',first:'NIL',second:'MON'}),50)
  assert.equal(fixed.factions.NIL.n,50)
  assert.equal(fixed.factions.MON.n,50)
  assert.ok(Object.values(fixed.cards).every(c=>c.picked===50))
  validate(fixed)
})
for(const [rules,file,draws] of [['classic','report.json',1374],['advanced','report-advanced.json',1642]]){
  test(rules+' sample has balanced factions and all 277 draftable cards',()=>{
    const report=JSON.parse(readFileSync(new URL('../docs/data/'+file,import.meta.url)))
    assert.equal(report.rules??'classic',rules)
    assert.equal(report.games,100000)
    assert.equal(report.draws,draws)
    assert.equal(Object.keys(report.cards).length,277)
    validate(report)
    for(const [faction,{n,wins}] of Object.entries(report.factions)){
      assert.equal(n,40000)
      const leaders=pools[faction].filter(c=>c.type==='leader').map(c=>report.cards[c.id])
      assert.equal(sum(leaders.map(c=>c.picked)),n)
      assert.equal(sum(leaders.map(c=>c.won)),wins)
    }
    for(const c of groups.filter(c=>!c.side)){
      const m=cardMetrics(report,c)
      assert.ok(m.picks>0)
      assert.equal(m.pickRate,report.cards[c.id].picked/40000)
      assert.equal(m.winRate,report.cards[c.id].won/report.cards[c.id].picked)
    }
  })
}
test('advanced simulation validates both starter and custom decks under its limits',()=>{
  const sim=simulate(500,'starter','NOR','MON',null,'advanced')
  for(const {faction,picks} of sim.players)assert.deepEqual(picks,picked(starter(faction,'advanced')))
  assert.throws(()=>simulate(500,'draft','NOR','MON',starter('NOR'),'advanced'),/invalid deck/)
  const saved=starter('NOR','advanced')
  assert.deepEqual(simulate(500,'versusSaved','NOR','MON',saved,'advanced').players[0].picks,picked(saved))
})
test('advanced batches with separate offsets match one continuous simulation',()=>{
  const settings={seed:20261229,rules:'advanced'}
  const one=runBatch(emptyReport(settings),120)
  const left=runBatch(emptyReport(settings),53)
  const right=runBatch(runBatch(emptyReport(settings),21,53),46,53)
  validate(one)
  for(const key of ['games','rounds','draws'])assert.equal(one[key],left[key]+right[key])
  for(const table of ['cards','factions']){
    const ids=new Set([...Object.keys(left[table]),...Object.keys(right[table])])
    assert.deepEqual(ids,new Set(Object.keys(one[table])))
    for(const id of ids)for(const [key,n] of Object.entries(one[table][id])){
      assert.equal(n,(left[table][id]?.[key]??0)+(right[table][id]?.[key]??0))
    }
  }
})
test('AI and friend records stay separate by deck rule and preserve legacy records',()=>{
  const keys=['versusBot','versusPeer'].flatMap(mode=>[undefined,'classic','advanced'].map(rule=>historyKey(mode,rule)))
  assert.equal(new Set(keys).size,6)
  assert.equal(historyKey('versusBot'),'duel-bot')
  assert.equal(historyKey('versusPeer'),'duel-friend')
})
