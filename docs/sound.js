// The audio context must be started inside a user gesture on iOS.
const pref='gc1:sfx'
let enabled=true,context,generation=0
try {enabled=localStorage.getItem(pref)!=='off'} catch {}
const cache=new Map(),active=new Set()
const volumes={ui_card:.18,ui_card_bank:.22,open:.23,turn_op:.16,turn_me:.23,discard:.28}
export const soundEnabled=()=>enabled

export function unlockAudio() {
  if(!enabled)return
  try {
    const Context=window.AudioContext||window.webkitAudioContext
    if(Context&&(!context||context.state==='closed'))context=new Context()
    if(context&&context.state!=='running')context.resume().catch(()=>{})
  } catch { /* Sound is optional. Keep the game playable. */ }
}

export function stopSounds() {
  generation++
  for(const node of active) {
    if(node.pause)node.pause()
    else node.stop()
  }
  active.clear()
}

export function toggleSound() {
  enabled=!enabled
  try {localStorage.setItem(pref,enabled?'on':'off')} catch {}
  if(enabled){unlockAudio();sound('ui_card_bank')}
  else stopSounds()
}

function bufferFor(key,url) {
  if(!cache.has(key)){
    const loading=fetch(url).then(r=>{
      if(!r.ok)throw Error('Missing sound')
      return r.arrayBuffer()
    }).then(data=>context.decodeAudioData(data))
    cache.set(key,loading)
    loading.catch(()=>cache.delete(key))
  }
  return cache.get(key)
}

async function playClip(key,delay,token) {
  if(!key||!enabled||document.hidden)return
  const url=new URL('./sfx/'+key+'.mp3',import.meta.url)
  const level=volumes[key]??.42
  const at=performance.now()+delay
  const current=()=>enabled&&token===generation&&!document.hidden&&performance.now()-at<1500
  if(context){
    try {
      const buffer=await bufferFor(key,url)
      if(!current()||context.state!=='running')return
      const source=context.createBufferSource(),gain=context.createGain()
      source.buffer=buffer
      gain.gain.value=level
      source.connect(gain).connect(context.destination)
      source.onended=()=>{active.delete(source);source.disconnect();gain.disconnect()}
      source.start(context.currentTime+Math.max(0,at-performance.now())/1000)
      active.add(source)
      return
    } catch { /* Fall back to the browser's media element decoder. */ }
  }
  const play=()=>{
    if(!current())return
    const audio=new Audio(url.href)
    audio.volume=level
    active.add(audio)
    audio.onended=audio.onerror=()=>active.delete(audio)
    audio.play().catch(()=>active.delete(audio))
  }
  if(delay)setTimeout(play,Math.max(0,at-performance.now()))
  else play()
}

export function sound(...keys) {
  let delay=0
  for(const key of keys) {
    if(!key)continue
    if(key.startsWith('turn_'))delay+=130
    playClip(key,delay,generation).catch(()=>{})
    delay+=210
  }
}

document.addEventListener('visibilitychange',()=>{if(document.hidden)stopSounds()})
