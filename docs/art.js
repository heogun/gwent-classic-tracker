import {byId} from './core/board.js'
const custom=new Map()
const suits={bond:5,spy:6,medic:7,horn:8,morale:9,muster:9,burn:10,decoy:11,
  frost:12,fog:13,rain:14,storm:14,clear:15,brew:7,summon:9,berserk:5}
export function art(id) {
  const card=byId[id]
  const url=custom.get(card.group)
  if(url) return `<span class="art custom" style="background-image:url('${url}')"></span>`
  const tile=card.type==='leader'?3:card.type==='hero'&&card.strength===15&&card.lanes[0]===0?0:
    card.abilities.map(a=>suits[a]).find(n=>n!=null)??(card.type==='hero'?4:card.lanes[0])
  const x=tile%4,y=Math.floor(tile/4)
  return `<span class="art" style="background-position:${(x+0.02)*100/3.04}% ${(y+0.02)*100/3.04}%"></span>`
}
// Local files live in this tab. They are never uploaded or sent to a peer.
export async function assignArt(files) {
  let count=0
  for(const file of files) {
    if(file.size>8*1024*1024 || !['image/jpeg','image/png','image/webp','image/avif'].includes(file.type)) continue
    const code=file.name.toUpperCase().match(/^([A-Z]{3}\d{3})(?:-(\d+)[_-](\d+))?\./)
    if(!code) continue
    const id=code[1]+(code[2]?'-'+code[2]+'/'+code[3]:'')
    const c=byId[id]??Object.values(byId).find(x=>x.id.startsWith(code[1]+'-'))
    if(!c) continue
    if(custom.has(c.group))URL.revokeObjectURL(custom.get(c.group))
    custom.set(c.group,URL.createObjectURL(file))
    count++
  }
  return count
}
