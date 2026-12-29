import test from 'node:test'
import assert from 'node:assert/strict'
import cards from '../docs/data/cards.js'
import strings from '../docs/lang/cards.ko.js'
import {byId,groups,copies,pools,field,newGame,scoreRow,score,settle,matchWinner,
  clearField,transform,burnTargets,burn,verdict} from '../docs/core/board.js'

test('all Korean printings resolve to a group, only one starter leader per faction',()=>{
  assert.equal(cards.length,436)
  assert.equal(groups.length,285)
  assert.equal(groups.filter(c=>!c.side).length,277)
  for(const c of cards) {
    assert.ok(strings[c.id].name)
    assert.ok(copies[c.group].includes(c))
    assert.ok(!c.side || c.token)
    if(c.allies) for(const group of c.allies) assert.equal(byId[group].faction,c.faction)
  }
  for(const pool of Object.values(pools)) assert.equal(pool.filter(c=>c.starter && c.type==='leader').length,1)
  assert.equal(copies.NOR021.length,2)
  assert.equal(byId.MON042.type,'unit')
  assert.equal(byId['SKE043-1/2'].side,true)
})
test('weather, bond, morale, horn, hero immunity, final manual points',()=>{
  const row=field()[2]
  row.ids=['NOR021','NOR022','NOR033','NOR034','NOR010']
  row.horn=true
  row.manual=7
  assert.deepEqual(scoreRow(row,true),{values:[8,8,4,4,10],total:41})
  assert.deepEqual(scoreRow(row).values,[36,36,4,4,10])
})
test('horn unit affects others only and horn bonuses do not stack',()=>{
  const row=field()[0]
  row.ids=['NOR027','@6','NOR008']
  assert.deepEqual(scoreRow(row).values,[2,12,10])
  row.horn=true
  assert.deepEqual(scoreRow(row).values,[4,12,10])
})
test('a hero still grants morale, and four same-name copies multiply by four',()=>{
  const row=field()[0]
  row.ids=['NIL031','NIL032','NIL033','NIL034','SCO011']
  assert.deepEqual(scoreRow(row).values,[13,13,13,13,10])
})
test('storm and rain do not stack, passive leader is cancellable',()=>{
  const b=newGame('SKE','NIL')
  b.players[0].leader='SKE005'
  b.players[0].rows.forEach(row=>row.ids=['@7'])
  b.weather=['storm','rain']
  assert.equal(score(b)[0].total,13)
  b.players[1].leader='NIL005'
  assert.equal(score(b)[0].total,9)
})
test('spy multiplier applies on both sides',()=>{
  const b=newGame('MON','NIL')
  b.players[0].leader='MON001'
  for(const player of b.players) player.rows[0].ids=['NIL045']
  assert.deepEqual(score(b).map(s=>s.total),[14,14])
})
test('row scorch threshold, tied removal, and hero immunity',()=>{
  const b=newGame()
  b.players[0].rows[0].ids=['NOR008','@6','@6']
  b.players[1].rows[0].ids=['@6']
  assert.equal(burnTargets(b,1,0).length,0)
  assert.equal(burnTargets(b,0,0).length,2)
  const targets=burnTargets(b)
  assert.equal(targets.length,3)
  burn(b,targets)
  assert.deepEqual(score(b).map(s=>s.total),[10,0])
})
test('berserker changes persist when brew leaves the field',()=>{
  const row=field()[1]
  row.ids=['SKE048-1/3','SKE048-2/3']
  row.brew=true
  transform(row)
  row.brew=false
  assert.equal(scoreRow(row).total,32)
})
test('chosen monster survivor and summons carry to an otherwise clean field',()=>{
  const b=newGame('MON','SKE')
  b.players[0].rows[0].ids=['MON024','MON025']
  b.players[0].rows[1].ids=['MON023']
  b.players[1].rows[0].ids=['SKE035']
  b.players[0].rows[1].manual=20
  b.weather=['storm']
  clearField(b,['MON024'])
  assert.deepEqual(b.weather,[])
  assert.deepEqual(score(b).map(s=>s.total),[14,11])
})
test('nilfgaard takes a tied round, double draw exhausts both gem supplies',()=>{
  const b=newGame('NOR','NIL')
  assert.equal(verdict(b).winner,1)
  settle(b)
  assert.deepEqual(b.players.map(p=>p.gems),[1,2])
  settle(b)
  assert.equal(matchWinner(b),1)
  const d=newGame()
  settle(d)
  assert.ok(!d.finished)
  settle(d)
  assert.ok(d.finished)
  assert.equal(matchWinner(d),-1)
})
