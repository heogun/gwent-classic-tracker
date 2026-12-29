import {byId} from './core/board.js'
import {imageFor,imageKey} from './core/art-match.js'

const suits={bond:5,spy:6,medic:7,horn:8,morale:9,muster:9,burn:10,decoy:11,
  frost:12,fog:13,rain:14,storm:14,clear:15,brew:7,summon:9,berserk:5}

const folder=new Map()
export async function initArt() {
  const base=new URL('./img/',import.meta.url)
  const response=await fetch(new URL('catalog.json?v=1',base),{cache:'no-store'})
  if(!response.ok)return
  for(const path of await response.json()) {
    if(!/^(?:(?:lg|sm)\/)?[a-zA-Z0-9_-]+\.[a-zA-Z]+$/.test(path))continue
    const key=imageKey(path)
    if(key)folder.set(key,new URL(path,base).href)
  }
}

// If an image is unreadable, keep the underlying suit illustration visible.
document.addEventListener('error',event=>{
  if(event.target.matches?.('.art img,.fullart'))event.target.remove()
},true)

export function art(id,{optional=false,large=false}={}) {
  const card=byId[id]
  const url=imageFor(folder,id,large)
  if(!url&&optional)return ''
  if(url&&large)return `<img class="fullart" src="${url}" alt="">`
  const tile=card.type==='leader'?3:card.type==='hero'&&card.strength===15&&card.lanes[0]===0?0:
    card.abilities.map(a=>suits[a]).find(n=>n!=null)??(card.type==='hero'?4:card.lanes[0])
  const x=tile%4,y=Math.floor(tile/4)
  const thumbnail=url?`<img src="${url}" alt="" loading="lazy" decoding="async">`:''
  return `<span class="art" style="background-position:${(x+0.02)*100/3.04}% ${(y+0.02)*100/3.04}%">${thumbnail}</span>`
}
