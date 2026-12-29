import {writeFileSync} from 'node:fs'
import {availableParallelism} from 'node:os'
import {isMainThread,Worker,workerData,parentPort} from 'node:worker_threads'
import {emptyReport,runBatch} from '../docs/core/sim.js'
import {factions} from '../docs/core/board.js'
import {rulesets} from '../docs/core/deck.js'

function part({settings,count,offset}) {
  const report=emptyReport(settings)
  while(report.games<count) {
    const n=Math.min(1000,count-report.games)
    runBatch(report,n,offset)
    parentPort?.postMessage({progress:n})
  }
  return report
}

function merge(total,part) {
  for(const key of ['games','rounds','draws'])total[key]+=part[key]
  for(const name of ['factions','cards'])for(const [id,counts] of Object.entries(part[name])){
    const row=total[name][id]??={}
    for(const [key,n] of Object.entries(counts))row[key]=(row[key]??0)+n
  }
}

async function main() {
  const [n='10000',s='20261229',mode='draft',first='',second='',output='stats.json',rules='classic']=process.argv.slice(2)
  if(!Number.isSafeInteger(+n) || +n<=0 || +n>1e7 || !Number.isInteger(+s) || +s<0 || +s>=2**32 ||
    !['draft','starter'].includes(mode) || !rulesets.includes(rules) || [first,second].some(f=>f&&!factions.includes(f))) {
    throw Error('node tools/simulate.js <1-10000000> <seed> [draft|starter] [NOR] [MON] [output.json] [classic|advanced]')
  }
  const settings={seed:+s,mode,first,second,rules}
  const workers=Math.max(1,Math.min(4,availableParallelism()-1,Math.floor(+n/2000)))
  let progress=0
  console.time('simulation')
  console.log(settings,n,'games,',workers,'workers')
  const report=emptyReport(settings)
  // Allocate consecutive chunks of one seed sequence. Merging in order keeps
  // every count identical to a single-threaded browser simulation.
  const parts=await Promise.all(Array.from({length:workers},(_,i)=>{
    const offset=Math.floor(+n*i/workers)
    const data={settings,offset,count:Math.floor(+n*(i+1)/workers)-offset}
    if(workers===1)return part(data)
    return new Promise((resolve,reject)=>{
      const w=new Worker(new URL(import.meta.url),{workerData:data})
      w.on('error',reject)
      w.on('exit',code=>{if(code)reject(Error('Worker exited with '+code))})
      w.on('message',msg=>{
        if(msg.report)return resolve(msg.report)
        const old=progress
        progress+=msg.progress
        if(Math.floor(old/10000)!==Math.floor(progress/10000))console.log(progress,'/',n)
      })
    })
  }))
  for(const batch of parts)merge(report,batch)
  if(report.games!==+n)throw Error('Incomplete report')
  writeFileSync(output,JSON.stringify(report,null,2)+'\n')
  console.table(report.factions)
  console.log(report.games,'matches,',report.rounds,'rounds,',report.draws,'draws,',Object.keys(report.cards).length,'card groups')
  console.timeEnd('simulation')
}

if(isMainThread)await main()
else parentPort.postMessage({report:part(workerData)})
