import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {emptyReport,runBatch,simulate} from '../docs/core/sim.js'
import {pools,byId,sum} from '../docs/core/board.js'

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
test('stored result includes every draftable card and reconciles wins with draws',()=>{
  const baseline=JSON.parse(readFileSync(new URL('../docs/data/report.json',import.meta.url)))
  assert.equal(baseline.games,100000)
  assert.equal(Object.keys(baseline.cards).length,277)
  validate(baseline)
})
