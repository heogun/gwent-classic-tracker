import aliases from '../data/art-names.js'
import {byId,copies,groups} from './board.js'

// Use the printed card ID as the stable key even when the selected UI language changes.
const variants=new Map(groups.map(c=>[c.id,[]]))
for (const [stem,ids] of Object.entries(aliases)) {
  for(const id of ids) variants.get(id).push(stem)
}
const normalized=id=>id.toLowerCase().replace('/','_')
const recognized=new Set(Object.keys(aliases))
const lookup=new Map()
for(const [group,list] of Object.entries(copies)) {
  const files=variants.get(group)
  const serials=list.map(c=>normalized(c.id))
  const bases=serials.map(id=>id.split('-')[0])
  list.forEach((card,i)=>{
    recognized.add(serials[i])
    recognized.add(bases[i])
    const matches=[serials[i],bases[i],files[i]??files[0],...files,...serials,...bases]
    lookup.set(card.id,[...new Set(matches.filter(Boolean))])
  })
}

export function imageKey(path) {
  const parts=path.replaceAll('\\','/').split('/')
  const file=parts.pop().normalize('NFC').toLowerCase()
  const match=file.match(/^([a-z0-9_-]+)\.(?:jpe?g|png|webp|avif)$/)
  if(!match)return null
  const stem=match[1].replace(/^([a-z]{3}\d{3}-\d)-(\d)$/,'$1_$2')
  if(!recognized.has(stem))return null
  const folder=parts.at(-1)?.toLowerCase()
  const size=folder==='sm'?'sm':folder==='lg'?'lg':'any'
  return size+'/'+stem
}

// Prefer the right variant over the resolution. One available image can cover all copies.
export function imageFor(index,id,large=false) {
  if(!byId[id])return
  const order=large?['lg','any','sm']:['sm','any','lg']
  for(const stem of lookup.get(id)??[]) {
    for(const size of order){
      const ref=index.get(size+'/'+stem)
      if(ref)return ref
    }
  }
}

export function coverage(index) {
  let count=0,groupsCovered=0
  for(const c of groups) {
    if(!imageFor(index,c.id))continue
    groupsCovered++
    count+=copies[c.id].length
  }
  return {count,groupsCovered}
}
