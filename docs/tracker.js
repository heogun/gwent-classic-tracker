import {t} from './lib/i18n.js'
import {byId, groups, pools, sides, lanes, has, newGame, score, verdict, settle, matchWinner,
  quickValues, clearField, burnTargets, burn, transform, weatherRows, isCold, factions} from './core/board.js'
import {abilityIcon,cardMarks,rowIcon} from './marks.js'
import {sound} from './sound.js'
import {cardSounds,effectSound} from './core/feedback.js'
import {icon, gem, crest} from './icons.js'
import {main,modal,button,controls,openModal,toast,read,save,options,fname,name,lane,esc,
  searchField,matchText,cardItem,effect} from './ui.js'

let {board,undo}=read('game',{board:newGame(),undo:[]})
const who = p=>fname(board.players[p].faction)
const identity = p=>board.players[0].faction===board.players[1].faction ? t('player',{n:+p+1}) : who(p)
const winnerText = p=>p<0?t('tie'):t('win',{name:identity(p)})
function playerPanel(p,s) {
  const player=board.players[p]
  const lock=board.finished?'disabled':''
  const head=`<div class="scene">
    ${button('config '+p,crest(player.faction)+'<b>'+who(p)+'</b>'+icon('chevron',18),'faction',lock)}
    <div class="gems" role="img" aria-label="${t('life',{n:player.gems})}">${gem(player.gems>=1)}${gem(player.gems===2)}
      ${player.faction===board.players[1-p].faction?`<span class="seat-label">${identity(p)}</span>`:''}</div>
    <div class="total" aria-label="${t('total',{n:s.total})}">${s.total}</div>
    ${player.leader?`<small class="leader">${esc(name(player.leader))}</small>`:''}
  </div>`
  const rows=player.rows.map((row,r)=>{
    const val=s.rows[r].total
    const pr=p+' '+r
    const label=identity(p)+' '+lane(r)
    const cold=isCold(board.weather,r)
    const boosted=row.horn || row.ids.some(id=>has(byId[id],'horn'))
    return `<div class="line ${cold?'cold':''}">
      ${button('edit '+pr,rowIcon(r)+`<span>${lane(r)}</span>${row.ids.length?`<small>${row.ids.length}</small>`:''}`,'rowname',lock)}
      ${button('horn '+pr,abilityIcon('horn'),'horn '+(boosted?'active':''),`${lock} aria-label="${label} ${t('effect.horn')}" title="${t(row.horn?'hornOn':'hornOff')}" aria-pressed="${row.horn}"`)}
      <div class="step">
        ${button('minus '+pr,icon('minus'),'adjust',`aria-label="${label} −1" ${lock||(!row.manual?'disabled':'')}`)}
        ${button('edit '+pr,String(val),'value '+(val>999?'long':''),`aria-label="${label} ${t('pts',{n:val})} · ${t('change')}" ${lock}`)}
        ${button('plus '+pr,icon('plus'),'adjust inc',`aria-label="${label} +1" ${lock||(row.manual>=999?'disabled':'')}`)}
      </div>
    </div>`
  }).join('')
  return `<section class="player p${p}" data-faction="${esc(player.faction)}" aria-label="${t('player',{n:p+1})}">${head}<div class="rows">${rows}
    ${button('pick '+p,icon('add')+t('add'),'addcard',lock)}</div></section>`
}
export function tracker() {
  const snapshot=score(board), done=board.finished
  const rounds=board.history
  const weather=[...Object.keys(weatherRows),'clear'].map(w=>{
    const active=w==='clear'?!board.weather.length:board.weather.includes(w)
    return button('weather '+w,abilityIcon(w)+t('effect.'+w),'weatherBtn '+(active?'active':''),`aria-pressed="${active}" ${done?'disabled':''}`)
  }).join('')
  main.innerHTML=`<div class="roundbar">
    ${button('undo',icon('undo',18)+t('undo'),'quiet',undo.length?'':'disabled')}
    <h1>${done?t('finished'):t('round',{n:rounds.length+1})}</h1>
    ${button('reset',icon('reset',18)+t('reset'),'quiet')}
  </div>
  ${done?`<div class="result">${icon('trophy')}${winnerText(matchWinner(board))}</div>`:''}
  <div class="boards">${sides.map(p=>playerPanel(p,snapshot[p])).join('')}</div>
  <section class="weatherbar" aria-label="${t('weather')}"><strong>${t('weather')}</strong>${weather}</section>
  <div class="finish">${button(done?'reset':'end',icon(done?'reset':'flag')+t(done?'reset':'end'),'primary')}</div>
  ${rounds.length?`<section class="history"><h2>${icon('time')}${t('record')}</h2>${rounds.map(({winner,totals},i)=>`<div><span>${t('round',{n:i+1})}</span><b>${totals.join('  :  ')}</b><span>${winnerText(winner)}</span></div>`).join('')}</section>`:''}
  <span class="sr" role="status">${sides.map(p=>identity(p)+' '+snapshot[p].total).join(' / ')}</span>`
}
function change(fn,message) {
  const old=JSON.stringify(board)
  fn()
  if(JSON.stringify(board)!==old) undo=[...undo.slice(-79),JSON.parse(old)]
  modal.close()
  save('game',{board,undo})
  tracker()
  if(message) toast(message)
}
function configure(p) {
  const {faction,leader}=board.players[p],locked=board.history.length>0
  openModal(t('config'),`<label>${t('select')}<select id="faction" ${locked?'disabled':''}>${options(factions,faction,fname)}</select></label>
    <p id="perk"></p><label>${t('leader')}<select id="leader" ${locked?'disabled':''}></select></label>
    <p id="ability"></p><p>${t(locked?'locked':'leaderInfo')}</p>${controls('configure '+p,'save')}`)
  const f=modal.querySelector('#faction'),l=modal.querySelector('#leader')
  l.onchange=()=>modal.querySelector('#ability').textContent=l.value?effect(l.value):''
  f.onchange=()=>{
    modal.querySelector('#perk').textContent=t('perk.'+f.value)
    l.innerHTML=options(['',...pools[f.value].filter(c=>c.type==='leader').map(c=>c.id)],leader,v=>v?name(v):t('none'))
    l.onchange()
  }
  f.onchange()
}
function editRow(p,r) {
  const row=board.players[p].rows[r]
  const {total,values}=score(board)[p].rows[r]
  openModal(t('edit',{name:identity(p),row:lane(r)}),`<h3>${t('quick')}</h3>
    <p>${t('quickHint')}</p><div class="quick">${quickValues.map(v=>button('quick '+p+' '+r+' '+v,String(v),'plain')).join('')}</div>
    <h3>${t('manual')}</h3><label aria-label="${t('manual')}">
    <input id="manual" required aria-label="${t('manual')}" type="number" inputmode="numeric" min="0" max="999" value="${row.manual}"></label>
    <p>${t('manualHint')}</p>${controls('manual '+p+' '+r,'save')}
    <h3>${t('cardPoints')} · ${t('pts',{n:total-row.manual})}</h3>
    ${row.ids.map((id,i)=>`<div class="placed">${cardMarks(byId[id],true)}<span>${esc(name(id))}</span><b>${byId[id].strength} → ${values[i]}</b>${button('remove '+p+' '+r+' '+i,t('remove'),'plain')}</div>`).join('')||`<p>${t('noUnits')}</p>`}
    ${row.brew?button('brew '+p+' '+r,t('effect.brew')+' · '+t('remove'),'plain'):''}
    ${button('pick '+p+' '+r,icon('add')+t('add'),'addcard')}`)
  const input=modal.querySelector('#manual')
  input.onfocus=()=>input.select()
  input.onkeydown=e=>{ if(e.key==='Enter') modal.querySelector('[data-act^="manual"]').click() }
}
let picker
function pick(p,r) {
  picker={p,r}
  openModal(identity(p)+' · '+t('add'),`<div class="filters">${searchField()}
    <select aria-label="${t('select')}">${options(factions,board.players[p].faction,fname)}</select></div>
    <p>${t('searchHint')}</p><div class="picklist"></div>`,true)
  const input=modal.querySelector('input'),select=modal.querySelector('select')
  function update() {
    const items=groups.filter(c=>c.faction===select.value && c.type!=='leader' &&
      (r===undefined || c.lanes.includes(r) || c.type==='special') && matchText(c,input.value))
    modal.querySelector('.picklist').innerHTML=items.map(c=>cardItem(c,true)).join('')||`<p>${t('empty')}</p>`
    modal.querySelector('.picklist').scrollTop=0
  }
  input.oninput=select.onchange=update
  update()
}
function weather(w,toggle) {
  const next=w==='clear'?[]:board.weather.includes(w) ?
    (toggle?board.weather.filter(v=>v!==w):board.weather) : [...board.weather,w]
  const manual=board.players.some(player=>player.rows.some((row,r)=>row.manual && isCold(next,r)!==isCold(board.weather,r)))
  if(next.length!==board.weather.length)sound(next.length<board.weather.length?'clear':effectSound(w))
  change(()=>board.weather=next,manual?t('onlyManual'):'')
}
function place(id,chosen) {
  const {p,r}=picker,c=byId[id],e=c.abilities[0]
  const special=c.type==='special'
  if(special && (weatherRows[e] || e==='clear')) return weather(e,false)
  if(special && e==='burn') {
    const targets=burnTargets(board)
    openModal(name(id),`<p>${t('specialWarn')}</p><p>${targets.map(x=>identity(x.p)+' · '+esc(name(x.id))).join('<br>')||t('noTarget')}</p>${controls('burn','apply')}`)
    return
  }
  if(special && e==='decoy') {
    const items=board.players[p].rows.flatMap((row,k)=>row.ids.map((x,i)=>byId[x].type==='unit'?
      button('decoy '+p+' '+k+' '+i,lane(k)+' · '+esc(name(x)),'item'):'')).join('')
    openModal(name(id),`<p>${t('removeHint')}</p>${items||t('noTarget')}`)
    return
  }
  const choices=special?lanes:c.lanes
  const dest=chosen??r??(choices.length===1?choices[0]:undefined)
  if(dest===undefined) {
    openModal(name(id),`<p>${t('pickRow')}</p>${choices.map(k=>button('put '+id+' '+k,rowIcon(k)+lane(k),'item')).join('')}`)
    return
  }
  const holder=has(c,'spy')?1-p:p
  const row=board.players[holder].rows[dest]
  let message=holder!==p?t('spyAdded'):t('added',{name:name(id)})
  if (has(c,'muster')||has(c,'medic')) message+=' · '+t('extra')
  change(()=>{
    if(special) {
      if(e==='horn') row.horn=true
      if(e==='brew') row.brew=true
    } else {
      row.ids.push(id)
      if(has(c,'burn')) burn(board,c.globalBurn?burnTargets(board):burnTargets(board,1-p,dest))
    }
    transform(row)
  },row.manual && e==='horn'?t('onlyManual'):message)
  sound(...cardSounds(id,dest,row.brew))
}
function confirmRound() {
  const {winner,totals}=verdict(board)
  const last=sides.some(p=>p!==winner && board.players[p].gems===1)
  const survivors=last?'':sides.map(p=>{
    const player=board.players[p]
    if(player.faction!=='MON') return ''
    const list=player.rows.flatMap(row=>row.ids).filter(id=>byId[id].type==='unit')
    if(!list.length) return ''
    return `<label>${t('survive',{name:identity(p)})}<select id="survive${p}">${options([...new Set(list)],list[0],name)}</select></label>`
  }).join('')
  const notes=last?'':sides.map(p=>{
    const f=board.players[p].faction
    return (f==='NOR' && p===winner || f==='SKE' && board.history.length===1)?`<p>${fname(f)} · ${t('perk.'+f)}</p>`:''
  }).join('')
  openModal(t('end'),`<div class="versus">${totals.join('  :  ')}</div><h3>${winnerText(winner)}</h3>
    <p>${winner<0?t('everyone'):t('lose',{name:identity(1-winner)})}</p>${survivors}${notes}
    ${controls('settle',last?'finished':'next')}`)
}

export function trackerAction(action,x,y,z) {
  const p=Number(x),r=y===undefined?undefined:Number(y)
  const row=board.players[p]?.rows[r]
  if(action==='undo' && undo.length) {
    board=undo.pop()
    save('game',{board,undo})
    tracker()
    return
  }
  if(action==='reset') return openModal(t('reset'),`<p>${t('resetHint')}</p>${controls('restart','reset')}`)
  if(action==='restart') {
    const players=board.players
    board=newGame(...players.map(player=>player.faction))
    board.players.forEach((pl,i)=>pl.leader=players[i].leader)
    undo=[]
    return change(()=>{})
  }
  if(board.finished) return
  switch(action) {
    case 'config': configure(p); break
    case 'configure': change(()=>{
      board.players[p].faction=modal.querySelector('#faction').value
      board.players[p].leader=modal.querySelector('#leader').value
    }); break
    case 'quick': change(()=>row.ids.push('@'+z));sound('ui_card_bank');break
    case 'plus': change(()=>row.manual++); break
    case 'minus': change(()=>row.manual--); break
    case 'edit': editRow(p,r); break
    case 'manual': {
      const input=modal.querySelector('#manual')
      if(!input.value || !input.validity.valid || !Number.isInteger(input.valueAsNumber)) return input.reportValidity()
      change(()=>row.manual=input.valueAsNumber)
      break
    }
    case 'remove': case 'decoy':
      change(()=>row.ids.splice(+z,1))
      sound(action==='decoy'?'decoy':'discard')
      if(action==='remove') editRow(p,r)
      break
    case 'horn': sound(row.horn?'discard':'horn');change(()=>row.horn=!row.horn,row.manual?t('onlyManual'):''); break
    case 'brew': sound('discard');change(()=>row.brew=false,t('transformed')); break
    case 'pick': pick(p,r); break
    case 'put': place(x,r); break
    case 'weather': weather(x,true); break
    case 'burn': {
      const targets=burnTargets(board)
      change(()=>burn(board,targets),t('burnt',{n:targets.length}))
      sound('scorch')
      break
    }
    case 'end': confirmRound(); break
    case 'settle': change(()=>{
      const survivors=sides.map(i=>modal.querySelector('#survive'+i)?.value)
      settle(board)
      if(!board.finished) clearField(board,survivors)
    }); break
  }
}
