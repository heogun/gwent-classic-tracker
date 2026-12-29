import {byId} from './core/board.js'
import {coverage,imageFor,imageKey} from './core/art-match.js'

// Folder scans use same-origin paths. Manual imports are private to this browser.
const folder=new Map(),imports=new Map(),images=new Map()
const suits={bond:5,spy:6,medic:7,horn:8,morale:9,muster:9,burn:10,decoy:11,
  frost:12,fog:13,rain:14,storm:14,clear:15,brew:7,summon:9,berserk:5}

function rebuild() {
  images.clear()
  for(const [key,url] of folder)images.set(key,url)
  for(const [key,url] of imports)images.set(key,url)
}

function remember({key,bytes,type}) {
  const blob=new Blob([bytes],{type})
  if(imports.has(key))URL.revokeObjectURL(imports.get(key))
  imports.set(key,URL.createObjectURL(blob))
}

function storage(mode,run) {
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('gwent-classic-art',1)
    request.onupgradeneeded=()=>request.result.createObjectStore('images',{keyPath:'key'})
    request.onerror=()=>reject(request.error)
    request.onblocked=()=>{request.onsuccess=()=>request.result.close();reject(new Error('Storage blocked'))}
    request.onsuccess=()=>{
      const db=request.result
      try {
        const tx=db.transaction('images',mode)
        const op=run(tx.objectStore('images'))
        tx.oncomplete=()=>resolve(op?.result)
        tx.onabort=()=>reject(tx.error)
      } catch(error) { reject(error) }
      finally {db.close()}
    }
  })
}

async function loadFolder() {
  const base=new URL('./img/',import.meta.url)
  const response=await fetch(new URL('catalog.json',base),{cache:'no-store'})
  if(!response.ok)return
  for(const path of await response.json()) {
    if(!/^(?:(?:lg|sm)\/)?[a-zA-Z0-9_-]+\.[a-zA-Z]+$/.test(path))continue
    const key=imageKey(path)
    if(key)folder.set(key,new URL(path,base).href)
  }
}

async function restore() {
  const rows=await storage('readonly',store=>store.getAll())
  for(const row of rows)if(row.bytes instanceof ArrayBuffer)remember(row)
}

export async function initArt() {
  // Storage restrictions or a missing optional folder should never prevent a match.
  await Promise.allSettled([loadFolder(),restore()])
  rebuild()
}

export function artStatus() {
  return {...coverage(images),saved:imports.size}
}

async function readImage([key,file]) {
  // A provider can need extra time to make a file from a large selection readable.
  const deadline=performance.now()+1200
  for(let attempt=0;attempt<18;attempt++) {
    try {
      const bytes=await file.arrayBuffer()
      if(bytes.byteLength===file.size)return {key,type:file.type,bytes}
    } catch(err) {
      if(!['NotFoundError','NotReadableError'].includes(err.name)||performance.now()>deadline)return
    }
  }
}

export async function assignArt(files,onProgress) {
  const selected=new Map()
  for(const file of files) {
    const key=imageKey(file.webkitRelativePath||file.name)
    if(!key || file.size===0 || file.size>8*1024*1024)continue
    if(file.type && !/^image\/(?:jpeg|png|webp|avif)$/.test(file.type))continue
    selected.set(key,file)
  }
  if(!selected.size)return {matched:0}
  // Copy the bytes while the file picker grants access. Safari may revoke the
  // original File handles, and not all IndexedDB implementations store Files.
  const entries=[...selected]
  let persistent=true,matched=0
  const batchSize=16
  for(let i=0;i<entries.length;i+=batchSize) {
    const rows=(await Promise.all(entries.slice(i,i+batchSize).map(readImage))).filter(Boolean)
    if(persistent) {
      try {
        await storage('readwrite',store=>{for(const row of rows)store.put(row)})
      } catch { persistent=false }
    }
    for(const row of rows)remember(row)
    matched+=rows.length
    onProgress?.(Math.min(i+batchSize,entries.length),entries.length)
  }
  rebuild()
  return {matched,skipped:selected.size-matched,persistent,...artStatus()}
}

export async function clearArt() {
  const cleared=await storage('readwrite',store=>store.clear()).then(()=>true,()=>false)
  for(const url of imports.values())URL.revokeObjectURL(url)
  imports.clear()
  rebuild()
  return cleared
}

// If an image is unreadable, keep the underlying suit illustration visible.
document.addEventListener('error',event=>{
  if(event.target.matches?.('.art img,.fullart'))event.target.remove()
},true)

export function art(id,{optional=false,large=false}={}) {
  const card=byId[id]
  const url=imageFor(images,id,large)
  if(!url&&optional)return ''
  if(url&&large)return `<img class="fullart" src="${url}" alt="">`
  const tile=card.type==='leader'?3:card.type==='hero'&&card.strength===15&&card.lanes[0]===0?0:
    card.abilities.map(a=>suits[a]).find(n=>n!=null)??(card.type==='hero'?4:card.lanes[0])
  const x=tile%4,y=Math.floor(tile/4)
  const thumbnail=url?`<img src="${url}" alt="" loading="lazy" decoding="async">`:''
  return `<span class="art" style="background-position:${(x+0.02)*100/3.04}% ${(y+0.02)*100/3.04}%">${thumbnail}</span>`
}
