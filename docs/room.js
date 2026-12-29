// Host owns the rules engine. A guest sends a menu index tied to a specific turn.
import {valid} from './core/deck.js'
import {byId,factions} from './core/board.js'
import {start,viewFor,submit} from './core/duel.js'

const random=()=>crypto.getRandomValues(new Uint32Array(1))[0]
const alphabet='ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const codePattern=/^[A-HJKMNP-Z2-9]{9}$/
const token=()=>Array.from({length:9},()=>alphabet[random()%alphabet.length]).join('')
const prefix='tableko2-'
function safeView(v) {
  if(!v || !Number.isInteger(v.seq)||!Array.isArray(v.players)||v.players.length!==2 ||
    !Array.isArray(v.moves) || !Array.isArray(v.history) || !Array.isArray(v.log)) return false
  const card=id=>typeof id==='string' && !!byId[id]?.faction
  const ids=list=>Array.isArray(list)&&list.length<250&&list.every(card)
  const index=x=>Number.isInteger(x)&&x>=0&&x<=2
  if(!['play','first','swap','discard','fetch','medic','revive','finished'].includes(v.phase)||
     ![0,1].includes(v.turn) || !Array.isArray(v.weather) || v.weather.length>4 ||
     !v.weather.every(w=>['frost','fog','rain','storm'].includes(w)) ||
     v.log.length>24 || !v.log.every(x=>!x.id||card(x.id)) ||
     v.history.length>3 || !v.history.every(h=>Array.isArray(h.totals)&&h.totals.every(Number.isInteger)))return false
  const guest=v.players[1]
  return ids(guest.hand)&&ids(guest.scouted)&&ids(guest.used)&&index(guest.swaps)&&
    v.players.every(a=>factions.includes(a.faction)&&card(a.leader)&&byId[a.leader].type==='leader'&&ids(a.grave)&&
      index(a.gems)&&Array.isArray(a.rows)&&a.rows.length===3&&a.rows.every(row=>
        ids(row.ids)&&row.manual===0&&typeof row.horn==='boolean'&&typeof row.brew==='boolean')) &&
    v.moves.length<1000&&v.moves.every(m=>(!m.id||card(m.id))&&(!m.target||card(m.target))&&
      (m.r===undefined||index(m.r))&&['play','leader','first','ready','swap','discard','fetch','medic','revive','pass'].includes(m.k))
}
export function openRoom(code,deck,notify,rules='classic') {
  const hosting=!code
  code=code||token()
  if(!codePattern.test(code)||!valid(deck,false,rules)) throw Error('Invalid room')
  const me=hosting?0:1, guestKey=token()+token()
  let peer,connection,board,view,lockedKey,closed=false,timer,retry,attempt=0,wait=false
  const report=(status)=>{if(!closed)notify({status,code,view,me,wait})}
  function publish() {
    view=viewFor(board,0)
    if(connection?.open) connection.send({type:'state',value:viewFor(board,1)})
    report('connected')
  }
  function receive(c,data){
    if(closed || !data || data.type==null) return
    if(hosting) {
      if(data.type==='join') {
        if((data.rules??'classic')!==rules){
          c.send({type:'rules',rules})
          return
        }
        if(!valid(data.deck,false,rules)||typeof data.key!=='string'||!/^\w{18}$/.test(data.key)||
          (lockedKey && lockedKey!==data.key)) {
          c.send({type:'busy'})
          return
        }
        lockedKey=data.key
        const prev=connection
        connection=c
        if(prev && prev!==c) prev.close()
        board??=start([deck,data.deck],random(),rules)
        publish()
      } else if(c===connection && board && data.type==='act'){
        submit(board,1,data.seq,data.index)
        publish()
      } else if(c===connection && data.type==='leave') report('left')
    } else if(c===connection) {
      if(data.type==='rules'){report(data.rules==='advanced'?'needAdvanced':'needClassic');return}
      if(data.type==='busy') {report('busy');return}
      if(data.type==='leave') {report('left');return}
      if(data.type!=='state'||!safeView(data.value)||(data.value.rules??'classic')!==rules||data.value.seq<(view?.seq??0))return
      clearTimeout(timer)
      wait=false
      attempt=0
      view=data.value
      report('connected')
    }
  }
  function dropped(c){
    if(closed || c!==connection || view?.finished) return
    connection=null
    clearTimeout(timer)
    report('disconnected')
    if(!hosting && attempt<3) retry=setTimeout(connect,1800)
  }
  function attach(c) {
    c.on('error',()=>dropped(c))
    c.on('close',()=>dropped(c))
    c.on('data',message=>{try{receive(c,message)}catch{c.close();dropped(c)}})
    if(!hosting) c.on('open',()=>c.send({type:'join',deck,key:guestKey,rules}))
  }
  function connect(){
    if(closed||!peer?.open)return
    clearTimeout(retry)
    clearTimeout(timer)
    report('connecting')
    attempt++
    const c=peer.connect(prefix+code,{reliable:true,serialization:'json'})
    connection=c
    attach(c)
    timer=setTimeout(()=>{dropped(c);c.close()},16000)
  }
  function init(){
    if(closed)return
    if(!globalThis.Peer){report('networkError');return}
    peer=new Peer(prefix+(hosting?code:token()+token()),{secure:true,debug:0})
    timer=setTimeout(()=>report('networkError'),18000)
    peer.on('open',()=>{
      clearTimeout(timer)
      if(hosting) report(board?(connection?.open?'connected':'disconnected'):'waiting')
      else if(!connection?.open) connect()
    })
    peer.on('connection',c=>hosting?attach(c):c.close())
    peer.on('disconnected',()=>{
      if(closed||peer.destroyed)return
      if(!connection?.open)report('disconnected')
      retry=setTimeout(()=>{if(!closed&&peer.disconnected&&!peer.destroyed)peer.reconnect()},2500)
    })
    peer.on('error',error=>{
      if(closed || connection?.open)return
      clearTimeout(timer)
      report(error.type==='peer-unavailable'?'missing':'networkError')
    })
  }
  if(globalThis.Peer) init()
  else {
    const tag=document.createElement('script')
    tag.src=new URL('./lib/peerjs.min.js',import.meta.url).href
    tag.onload=init
    tag.onerror=()=>report('networkError')
    document.head.append(tag)
  }
  return {
    code,me,
    reconnect(){
      if(closed)return
      if(!peer || peer.destroyed) init()
      else if(peer.disconnected)peer.reconnect()
      else if(!hosting)connect()
    },
    send(index){
      if(!connection?.open || view?.turn!==me || wait || !view.moves[index])return
      if(hosting) {if(submit(board,0,view.seq,index))publish()}
      else {
        wait=true
        connection.send({type:'act',seq:view.seq,index})
        timer=setTimeout(()=>{const c=connection;dropped(c);c?.close()},12000)
        report('connected')
      }
    },
    close(){
      closed=true
      clearTimeout(timer);clearTimeout(retry)
      if(connection?.open)connection.send({type:'leave'})
      setTimeout(()=>peer?.destroy(),80)
    }
  }
}
