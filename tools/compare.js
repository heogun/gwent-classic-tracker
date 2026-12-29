import {readFileSync,writeFileSync} from 'node:fs'
import {groups} from '../docs/core/board.js'
import {cardMetrics} from '../docs/core/sim.js'
import ko from '../docs/lang/ko.js'
import play from '../docs/lang/play.ko.js'
import cards from '../docs/lang/cards.ko.js'

const data=file=>new URL('../docs/data/'+file,import.meta.url)
const reports=['report.json','report-advanced.json'].map(file=>JSON.parse(readFileSync(data(file))))
const pct=rate=>rate==null?'':(100*rate).toFixed(2)+'%'
const rows=[['ID','진영',ko.cardName,'종류',...[play.classic,play.advanced].flatMap(label=>
  [ko.matches,ko.picks,ko.wins,ko.pickRate,ko.winRate].map(field=>label+' '+field))]]
for(const card of groups.filter(c=>!c.side)){
  rows.push([card.id,ko.faction[card.faction],cards[card.id].name,ko.type[card.type],...reports.flatMap(report=>{
    const m=cardMetrics(report,card)
    return [m.n,m.picks,m.wins,pct(m.pickRate),pct(m.winRate)]
  })])
}
const lines=rows.map(row=>row.map(value=>'"'+String(value).replaceAll('"','""')+'"').join(','))
writeFileSync(data('card-comparison.csv'),'\ufeff'+lines.join('\n')+'\n')
