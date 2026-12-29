import {t} from './lib/i18n.js'
import {factions,byId,score,isCold,lanes} from './core/board.js'
import {cardMarks,abilityIcon,rowIcon,symbol} from './marks.js'
import {duelSounds,soundFrame} from './core/feedback.js'
import {sound,stopSounds} from './sound.js'
import {valid,matchDraft,starter,musterTarget} from './core/deck.js'
import {start,submit,execute,viewFor} from './core/duel.js'
import {decide} from './core/strategy.js'
import {emptyReport,record,picked,historyKey} from './core/sim.js'
import {RNG} from './lib/rng.js'
import {openRoom,codePattern} from './room.js'
import {deck,savedDeck,builder,editDeck,portrait,rules,chooseRules,deckGuide} from './builder.js'
import {icon,crest,gem} from './icons.js'
import {art} from './art.js'
import {main,modal,esc,button,controls,openModal,read,save,toast,name,lane,options,factionOptions,typeLine,effect,fname,rulesFor} from './ui.js'

let board=read('solo2',null),room,remote,aiTimer,invite='',reported=false
let v,seat=0,lastRound=0,previousFrame
const playing=()=>main.classList.contains('play')
const random=()=>crypto.getRandomValues(new Uint32Array(1))[0]
const inviteURL=code=>location.href.split('#')[0]+'#join-'+code+(rules==='advanced'?'/advanced':'')
const normalize=s=>s.trim().split('#join-').at(-1).split('/')[0].toUpperCase()
const idName=id=>esc(name(id))
const cardText=id=>effect(id)==='-'?'':esc(effect(id))
const moveBtn=(i,label,cls='plain')=>button('move '+i,label,cls)
function recordSelf() {
  const mode=room?'versusPeer':'versusBot'
  const matchRules=v.rules??'classic'
  const key=historyKey(mode,matchRules)
  const report=read(key,emptyReport({mode,rules:matchRules,seed:0}))
  record(report,{history:v.history,winner:v.winner===-1?-1:Number(v.winner!==seat),
    players:[{faction:deck.faction,picks:picked(deck),used:new Set(v.players[seat].used)}]})
  save(key,report)
  reported=true
}
function refresh() {
  seat=room?.me??0
  v=room?remote.view:board?viewFor(board,0):null
  if(playing()&&v)sound(...duelSounds(previousFrame,v,seat))
  previousFrame=soundFrame(v,seat)
  if(board)save('solo2',board.finished?null:board)
  if(v?.finished&&!reported)recordSelf()
  if(playing()){
    if(v){
      fight()
      if(v.history.length>lastRound&&!v.finished){
        const h=v.history.at(-1)
        toast(t('roundChange',{n:v.history.length,a:h.totals[seat],b:h.totals[1-seat]}))
      }
      lastRound=v.history.length
    }
    else if(room)waiting()
    else builder(invite)
  }
  if(board && !board.finished && board.turn===1 && !aiTimer) {
    aiTimer=setTimeout(()=>{
      aiTimer=null
      execute(board,decide(board))
      refresh()
    },board.phase==='play'?780:330)
  }
}
const ruleInfo=()=>`<h3>${t(rules)} · ${t('rulesTitle')}</h3><p>${deckGuide()}</p>`
function botSetup() {
  openModal(t('vsBot'),`${ruleInfo()}<p id="bot-note">${t('aboutAI')}</p>
    <div class="formgrid"><label>${t('opFaction')}<select id="enemy">${factionOptions('','random')}</select></label>
    <label>${t('botDeck')}<select id="preset">${options(['draft','starter','savedDeck'],'draft',key=>t(key==='starter'&&rules==='advanced'?'advancedStarter':key))}</select></label></div>${controls('start','start')}`)
}
function friendSetup() {
  openModal(t('vsFriend'),`${ruleInfo()}<p>${t('linkHint')}</p>
    ${button('create',icon('online')+t('create'),'primary full')}
    <h3>${t('roomCode')}</h3><div class="joinbox"><input id="room-id" aria-label="${t('roomCode')}" autocomplete="off" autocapitalize="characters" placeholder="XXXXXXXXX" value="${invite}">${button('join',t('join'),'plain')}</div>
    <p id="room-error" role="alert"></p><p>${t('privacy')}</p>`)
}
function connect(code) {
  remote={status:'connecting',me:code?1:0}
  modal.close()
  room=openRoom(code,deck,data=>{
    if(!room)return
    const prev=remote.view
    remote=data
    if(playing() && prev?.seq!==data.view?.seq) modal.close()
    refresh()
  },rules)
  refresh()
}
function waiting(){
  const {status}=remote
  main.innerHTML=`<section class="waitroom"><h1>${t('vsFriend')} · ${t(rules)}</h1>
    <p>${t(status)}</p><strong>${room.code}</strong>
    ${room.me===0?`<input readonly value="${esc(inviteURL(room.code))}">${button('copy',t('copyInvite'),'primary')}`:''}
    ${['missing','disconnected','networkError'].includes(status)?button('retry',t('retry'),'plain'):''}
    ${['needClassic','needAdvanced'].includes(status)?button('roomRules',t('changeRules'),'primary'):''}
    ${button('exit',t('backDeck'),'quiet')}</section>`
}
function result(){
  const win=v.winner===-1?'tie':v.winner===seat?'winMatch':'lossMatch'
  return `<section class="outcome"><h1>${icon('trophy',30)} ${t(win)}</h1>
    ${v.history.map((h,i)=>`<div>${t('round',{n:i+1})} <b>${esc(h.totals[seat])} · ${esc(h.totals[1-seat])}</b></div>`).join('')}
    ${button('exit',t('backDeck'),'primary')} ${button('log',t('matchLog'),'plain')}</section>`
}
function commander(p,s){
  const a=v.players[p]
  return `<div class="commander p${p===seat?0:1}" data-faction="${esc(a.faction)}">
    <div class="identity">${crest(a.faction)}<b>${t(p===seat?'you':'opponent')} · ${fname(a.faction)}</b>
    <span class="gems">${gem(a.gems>=1)}${gem(a.gems===2)}</span></div>
    <strong>${s.total}</strong>${a.passed?`<span class="gold">${t('passed')}</span>`:''}
    <div class="counters"><span>${t('handLeft',{n:esc(a.handCount)})}</span><span>${t('deckLeft',{n:esc(a.deckCount)})}</span>
    ${button('grave '+p,t('grave')+' '+a.grave.length,'pile')}</div>
    ${button('chief '+p,icon('flag',16)+`<span>${idName(a.leader)}</span>`,'chief '+(a.spent?'spent':''))}</div>`
}
function ranks(p,s) {
  return `<section class="ranks p${p===seat?0:1}" data-faction="${esc(v.players[p].faction)}">${(p===seat?lanes:[2,1,0]).map(r=>{
    const row=v.players[p].rows[r],line=s.rows[r]
    return `<div class="rank ${isCold(v.weather,r)?'chill':''}"><div class="rankname">${rowIcon(r)}
      <span>${lane(r)}</span><b>${line.total}</b></div><div class="rankCards">
      ${row.horn?abilityIcon('horn'):''}${row.brew?abilityIcon('brew'):''}
      ${row.ids.map((id,j)=>button('detail '+id,`<span class="thumb">${art(id)}${cardMarks(byId[id],true)}</span><span>${idName(id)}</span><b>${line.values[j]}</b>`,'mini')).join('')}</div></div>`
  }).join('')}</section>`
}
function hand(a,can) {
  return `<div class="hand">${a.hand.map((id,i)=>{
    const c=byId[id],e=cardText(id).split(' / ')[0]
    const usable=can && v.moves.some(m=>m.id===id && ['play','swap','discard'].includes(m.k))
    return button('card '+i,portrait(id)+`<b>${idName(id)}</b><small>${c.lanes.map(lane).join('·')||t('type.'+c.type)}${e&&e.length<10?' · '+e:''}</small>`,'handcard '+(usable?'usable':''))
  }).join('')||'<p>'+t('nothing')+'</p>'}</div>`
}
function moveLabel(m) {
  if(m.k==='first') return t(m.first===seat?'startFirst':'startSecond')
  if(m.k==='swap') return t('redraw')
  if(m.k==='ready') return t('ready')
  if(m.k==='pass') return t('pass')
  const dest=m.r===undefined?'':lane(m.r)
  const target=m.target?idName(m.target):''
  if(['fetch','medic','revive','discard'].includes(m.k))return [idName(m.id),dest].filter(Boolean).join(' · ')
  return [m.k==='leader'?t('leaderGo'):t('playCard'),dest,target].filter(Boolean).join(' · ')
}
function moveText(item) {
  if(!item.id)return t('pass')
  const title=idName(item.id)
  if(!Number.isInteger(item.pulled))return title
  const target=musterTarget(item.id)
  const note=item.pulled===0?t('noMuster'):target?t('pulled',{name:idName(target)}):t('pulledMany',{n:item.pulled})
  return title+' · '+note
}
function fight(){
  const a=v.players[seat], other=1-seat, s=score(v)
  const can=v.turn===seat && !v.finished && (!room || remote.status==='connected'&&!remote.wait)
  const blocked=room && !v.finished && remote.status!=='connected'
  const title=v.finished?t('finished'):blocked?t(remote.status):remote?.wait?t('pending'):
    can?t(v.phase==='play'?'turn':v.phase):(room?t('theirTurn'):t('thinking'))
  const last=v.log.at(-1)
  const status=last?(last.p===seat?t('you'):t('opponent'))+' · '+moveText(last):''
  const choices=can?v.moves.map((m,i)=>{
    if(m.k==='pass')return button('pass '+i,t('pass'),'plain')
    if(['first','ready'].includes(m.k))return moveBtn(i,moveLabel(m),'primary')
    if(['fetch','medic','revive','discard'].includes(m.k))return moveBtn(i,portrait(m.id)+moveLabel(m))
    return ''
  }).join(''):''
  const pre=['first','swap'].includes(v.phase)
  const msg=v.phase==='swap'&&can?t('swapInfo',{n:2-a.swaps}):status||t('tapHint')
  const oldOffset=main.querySelector('.hand')?.scrollLeft||0
  main.innerHTML=`<div class="battlebar">${button('quit',symbol('exit',17)+t('leave'),'quiet')}<b>${t('round',{n:Math.min(3,v.history.length+(v.finished?0:1))})} · ${t(room?'online':'offline')}${v.rules==='advanced'?' · '+t('advanced'):''}</b>${button('log',symbol('history',17)+t('matchLog'),'quiet')}</div>
    ${v.finished?result():''}
    <div class="battle">${commander(other,s[other])}
    ${pre?'':ranks(other,s[other])}
    <div class="midline">${(v.weather.length?v.weather:['clear']).map(w=>abilityIcon(w)+t('effect.'+w)).join(' ')}</div>
    ${pre?'':ranks(seat,s[seat])}
    ${commander(seat,s[seat])}</div>
    ${v.finished?'':`<div class="turnbar" aria-live="polite"><div><strong>${title}</strong><small>${msg}</small></div>
    ${a.scouted.length?button('scout',symbol('view',15)+t('reveal'),'plain'):''}
    ${blocked?button('retry',t('retry'),'plain'):''}<div class="choices">${choices}</div></div>${hand(a,can)}`}`
  if(main.querySelector('.hand'))main.querySelector('.hand').scrollLeft=oldOffset
}
function cardMenu(id,leader=false) {
  const actions=v.moves.map((m,i)=>m.id===id&&(!leader||m.k==='leader')?moveBtn(i,moveLabel(m),'primary'):'').join('')
  const target=musterTarget(id),state=v.players[seat].companions?.[id]
  const note=target&&['deck','hand','field','grave','missing'].includes(state)?
    `<p class="muster-state">${t('musterState.'+state,{name:idName(target)})}</p>`:''
  openModal(name(id),`<div class="inspect">${portrait(id)}<div><b>${typeLine(byId[id])}</b><p>${cardText(id)}</p></div></div>
    <p>${rulesFor(id)}</p>${note}
    <div class="movechoices">${actions||`<p>${t(leader&&v.players[seat].spent?'spent':'noAction')}</p>`}</div>`)
}
function history(){
  const items=[...v.log].reverse().map(x=>`<div class="logline"><span>${t('round',{n:esc(x.round)})} · ${t(x.p===seat?'you':'opponent')}</span><b>${moveText(x)}</b></div>`)
  openModal(t('matchLog'),v.history.map((h,i)=>`<h3>${t('round',{n:i+1})} · ${esc(h.totals[seat])} – ${esc(h.totals[1-seat])}</h3>`).join('')+(items.join('')||t('noMoves')))
}
export function play(){
  const code=normalize(location.hash)
  invite=codePattern.test(code)?code:''
  if(invite&&!board&&!room)chooseRules(location.hash.endsWith('/advanced')?'advanced':'classic')
  refresh()
}

export function playAction(action,arg) {
  if(['bot','friend','join','create'].includes(action)&&!valid(deck,false,rules)){sound('warning');return toast(t(rules==='advanced'?'advancedError':'deckError'))}
  switch(action) {
    case 'bot':return botSetup()
    case 'friend':return friendSetup()
    case 'create':return connect('')
    case 'join':{
      const code=normalize(modal.querySelector('#room-id').value)
      if(!codePattern.test(code)){modal.querySelector('#room-error').textContent=t('invalidCode');return}
      return connect(code)
    }
    case 'roomRules':{
      const next=remote.status==='needAdvanced'?'advanced':'classic'
      invite=room.code
      room.close()
      room=remote=null
      chooseRules(next)
      window.history.replaceState(null,'',inviteURL(invite))
      refresh()
      return
    }
    case 'retry':return room.reconnect()
    case 'copy':
      navigator.clipboard?.writeText(inviteURL(room.code)).then(()=>toast(t('copied'))).catch(()=>main.querySelector('input').select())
      main.querySelector('input').select()
      return
    case 'start': {
      const rng=new RNG(random()),options=factions.filter(f=>f!==deck.faction)
      const f=modal.querySelector('#enemy').value||options[rng.int(options.length)],preset=modal.querySelector('#preset').value
      const opponent=preset==='draft'?matchDraft(f,rng,rules):preset==='starter'?starter(f,rules):savedDeck(f)
      if(!valid(opponent,false,rules)){modal.querySelector('#bot-note').textContent=t('enemyInvalid');return}
      board=start([deck,opponent],random(),rules)
      modal.close();refresh();return
    }
    case 'card':return cardMenu(v.players[seat].hand[+arg])
    case 'chief':return +arg===seat?cardMenu(v.players[seat].leader,true):openModal(name(v.players[+arg].leader),'<p>'+cardText(v.players[+arg].leader)+'</p>')
    case 'log':return history()
    case 'grave':case 'scout':{
      const list=action==='grave'?v.players[+arg].grave:v.players[seat].scouted
      return openModal(t(action==='grave'?'grave':'scouted'),list.map(id=>button('detail '+id,portrait(id)+idName(id),'item')).join('')||t('nothing'))
    }
    case 'pass':return openModal(t('pass'),`<p>${t('passAsk')}</p>${controls('move '+arg,'pass')}`)
    case 'move':{
      const index=Number(arg)
      modal.close()
      if(room)room.send(index)
      else if(submit(board,0,v.seq,index))refresh()
      return
    }
    case 'quit':return openModal(t('leave'),`<p>${t('quit')}</p>${controls('exit','leave')}`)
    case 'exit': {
      modal.close()
      stopSounds()
      room?.close()
      clearTimeout(aiTimer)
      board=room=remote=aiTimer=null
      save('solo2',null)
      lastRound=0
      reported=false
      if(invite)location.hash='play'
      refresh()
      return
    }
    default:editDeck(action,arg,invite)
  }
}
