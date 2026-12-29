import {emptyReport,runBatch} from './sim.js'
self.onmessage=({data})=>{
  const {count}=data
  const report=emptyReport(data)
  while (report.games<count) {
    runBatch(report,Math.min(100,count-report.games))
    if (report.games<count) self.postMessage({games:report.games})
  }
  self.postMessage({report})
}
