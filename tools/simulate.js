import { writeFileSync } from 'node:fs'
import { emptyReport,runBatch } from '../docs/core/sim.js'
import { factions } from '../docs/core/board.js'

const [n='10000',s='20261229',mode='draft',first='',second='',output='stats.json']=process.argv.slice(2)
if(!Number.isSafeInteger(+n) || +n<=0 || +n>1e7 || !Number.isInteger(+s) || +s<0 || +s>=2**32 ||
  !['draft','starter'].includes(mode) || [first,second].some(f=>f&&!factions.includes(f))) {
  throw Error('node tools/simulate.js <1-10000000> <seed> [draft|starter] [NOR] [MON] [output.json]')
}
const report=emptyReport({seed:+s,mode,first,second})
console.time('simulation')
while (report.games<+n) runBatch(report,Math.min(1000,+n-report.games))
writeFileSync(output,JSON.stringify(report,null,2)+'\n')
console.table(report.factions)
console.log(report.games,'matches,',report.draws,'draws,',Object.keys(report.cards).length,'card groups')
console.timeEnd('simulation')
