import cards from '../data/cards.js'

export const factions = ['NOR','NIL','MON','SCO','SKE']
export const byId = Object.fromEntries(cards.map(c=>[c.id,c]))
// Quick entry records a printed, unmodified unit, separate from the physical catalogue.
export const quickValues = [1,2,3,4,5,6,7,8,9,10,12,15]
for (const strength of quickValues) {
  const id='@'+strength
  byId[id]={id,group:id,type:'unit',strength,abilities:[]}
}
export const groups = cards.filter(c=>c.group===c.id)
export const copies = Object.fromEntries(groups.map(c=>[c.id,cards.filter(x=>x.group===c.id)]))
export const pools = Object.fromEntries(factions.map(f=>[f,cards.filter(c=>c.faction===f)]))
export const has = (c,e) => c.abilities.includes(e)
export const sum = xs => xs.reduce((a,b)=>a+b,0)
export const weatherRows = {frost:[0],fog:[1],rain:[2],storm:[1,2]}
export const isCold = (weather,r) => weather.some(w=>weatherRows[w].includes(r))
export const lanes = [0,1,2]
export const sides = [0,1]
export const field = () => lanes.map(()=>({ids:[],horn:false,brew:false,manual:0}))
export const newGame = (a='NOR',b='MON') => ({
  players:[a,b].map(faction=>({faction,leader:'',gems:2,rows:field()})),
  weather:[],history:[],finished:false
})

export function leaderActive(board, p, id) {
  return board.players[p].leader === id && board.players[1-p].leader !== 'NIL005'
}

export function scoreRow(row,cold=false,bran=false,spies=false) {
  const units = row.ids.map(id=>byId[id])
  let morale = 0, horns = Number(row.horn)
  const bonds = {}
  for (const c of units) {
    if (has(c,'morale')) morale++
    if (has(c,'horn')) horns++
    if (has(c,'bond')) bonds[c.group] = (bonds[c.group] || 0) + 1
  }
  const values = units.map(c=>{
    if (c.type==='hero') return c.strength
    let power = c.strength
    if (cold) power = bran ? Math.floor(power/2) : 1
    if (spies && has(c,'spy')) power *= 2
    power *= bonds[c.group] || 1
    power += morale - Number(has(c,'morale'))
    if (horns > Number(has(c,'horn'))) power *= 2
    return power
  })
  // Manual values are final points. They may include bonuses applied on the physical board.
  return {values,total:sum(values)+row.manual}
}
export function score(board) {
  const spies = sides.some(p=>leaderActive(board,p,'MON001'))
  return board.players.map(({rows},p)=>{
    const bran = leaderActive(board,p,'SKE005')
    const results = rows.map((row,r)=>scoreRow(row,isCold(board.weather,r),bran,spies))
    return {rows:results,total:sum(results.map(row=>row.total))}
  })
}
export function verdict(board) {
  const totals = score(board).map(s=>s.total)
  const nil = board.players.map(p=>p.faction==='NIL')
  const winner = totals[0]!==totals[1] ? Number(totals[1]>totals[0])
    : nil[0]!==nil[1] ? Number(nil[1]) : -1
  return {totals,winner}
}
export function settle(board) {
  const round = verdict(board)
  board.history.push(round)
  board.players.forEach((player,i)=>{ if (i!==round.winner) player.gems-- })
  board.finished = board.players.some(p=>p.gems===0)
  return round.winner
}
export function matchWinner(board) {
  const [a,b] = board.players
  return a.gems===b.gems ? -1 : Number(a.gems<b.gems)
}

export function transform(row) {
  if (!row.brew && !row.ids.some(id=>has(byId[id],'brew'))) return
  row.ids = row.ids.map(id=>{
    const c = byId[id]
    return has(c,'berserk') ? pools[c.faction].find(x=>x.token===c.into).id : id
  })
}
export function summon(player,c) {
  if (!has(c,'summon')) return
  const to = pools[c.faction].find(x=>x.token===c.into)
  const row = player.rows[to.lanes[0]]
  if (to.token!=='champion' || !row.ids.includes(to.id)) row.ids.push(to.id)
}

// A single snapshot determines every tied target before any card leaves play.
export function burnTargets(board,opponent,lane) {
  const both = opponent === undefined
  const snapshot = score(board)
  if (!both && snapshot[opponent].rows[lane].total<10) return []
  let highest = -1, result = []
  for (const p of both ? sides : [opponent]) {
    for (const r of both ? lanes : [lane]) {
      const ids = board.players[p].rows[r].ids
      for (let i=ids.length-1;i>=0;i--) {
        const id = ids[i], power = snapshot[p].rows[r].values[i]
        if (byId[id].type!=='unit' || power<highest) continue
        if (power>highest) { result=[]; highest=power }
        result.push({p,r,i,id})
      }
    }
  }
  return result
}
export function burn(board,targets) {
  for (const {p,r,i} of targets) board.players[p].rows[r].ids.splice(i,1)
  for (const {p,id} of targets) summon(board.players[p],byId[id])
}

// Tracker users pick the physical survivor. Simulation supplies a seeded choice.
export function clearField(board, survivors=[]) {
  board.weather=[]
  return board.players.map((player,p)=>{
    const old = player.rows
    player.rows=field()
    let keep = survivors[p]
    const discarded=[]
    old.forEach((row,r)=>{
      for (const id of row.ids) {
        if (keep===id) { player.rows[r].ids.push(id); keep=null }
        else { discarded.push(id); summon(player,byId[id]) }
      }
    })
    return discarded
  })
}
