import {t} from './lib/i18n.js'
import {byId,groups,copies,factions,pools} from './core/board.js'
import {sound} from './sound.js'
import {cardMarks} from './marks.js'
import {starter,counts,valid,matchDraft,musterTarget,limits,rulesets} from './core/deck.js'
import {RNG} from './lib/rng.js'
import {icon,crest} from './icons.js'
import {art} from './art.js'
import {main,modal,esc,button,controls,openModal,read,save,name,options,matchText,searchField,typeLine,effect,fname} from './ui.js'

export let rules=read('deckRules','classic')==='advanced'?'advanced':'classic'
const deckKey=(f,mode=rules)=>(mode==='advanced'?'advanced-deck-':'deck-')+f
export function savedDeck(f,mode=rules) {
  const d=read(deckKey(f,mode),null)
  return valid(d,true)?d:starter(f,mode)
}
export function chooseRules(next) {
  if(!rulesets.includes(next)||next===rules)return
  rules=next
  save('deckRules',rules)
  deck=savedDeck(deck.faction)
  query=filter=''
}
export const deckGuide=()=>t(rules==='advanced'?'advancedGuide':'deckGuide')
export const ruleSwitch=(selected=rules,action='rules')=>`<div class="rulebar"><b>${t('rulesTitle')}</b>
  <div role="group" aria-label="${t('rulesTitle')}">${rulesets.map(key=>button(action+' '+key,t(key),'',`aria-pressed="${selected===key}"`)).join('')}</div></div>`
let chosen=read('faction','NOR')
export let deck=savedDeck(factions.includes(chosen)?chosen:'NOR')
let filter='',query='',tab='collection'
const count=id=>copies[id].filter(x=>deck.ids.includes(x.id)).length
export function portrait(id) {
  const c=byId[id]
  return `<span class="portrait">${art(id)}${cardMarks(c)}${c.type==='special'?'':`<b class="${c.type}">${c.strength??icon('flag',15)}</b>`}</span>`
}
function adjust(id,minus,disabled=false) {
  return button((minus?'cut ':'add ')+id,icon(minus?'minus':'plus',18),'quantity',
    `aria-label="${esc(t(minus?'removeOne':'addOne',{name:name(id)}))}" ${disabled?'disabled':''}`)
}
function collection(c) {
  const n=count(c.id),max=copies[c.id].length
  const short=effect(c.id).split(' / ')[0]
  return `<div class="stock ${n?'selected':''}">
    ${button('detail '+c.id,portrait(c.id)+`<span class="stocktext"><b>${esc(name(c.id))}</b><small>${typeLine(c)}</small>
      ${short!=='-' && short.length<14?`<em>${esc(short)}</em>`:''}</span>`,'stockinfo')}
    <div class="counter">${adjust(c.id,true,!n)}<span>${n} / ${max}</span>${adjust(c.id,false,n>=max)}</div>
  </div>`
}
function deckRow(c) {
  const n=count(c.id),max=copies[c.id].length
  const controls=max>1?
    `${adjust(c.id,true)}<b>${n} / ${max}</b>${adjust(c.id,false,n>=max)}`:
    `<b>×1</b>${adjust(c.id,true)}`
  return `<div class="roster">${button('detail '+c.id,portrait(c.id)+`<span>${esc(name(c.id))}</span>`)}
    <div class="roster-count">${controls}</div></div>`
}
function list() {
  const all=groups.filter(c=>c.faction===deck.faction&&!c.side&&c.type!=='leader')
  const results=all.filter(c=>(!filter||c.type===filter)&&matchText(c,query))
  main.querySelector('.stocks').innerHTML=results.map(collection).join('')||`<p>${t('empty')}</p>`
  main.querySelector('.rosters').innerHTML=all.filter(c=>count(c.id)).map(deckRow).join('')||`<p>${t('nothing')}</p>`
  const missing=deck.ids.filter(id=>musterTarget(id)&&!deck.ids.includes(musterTarget(id)))
  const target=musterTarget(missing[0])
  main.querySelector('.muster-note').innerHTML=target?
    `<span>${t('missingAlly',{cards:missing.map(id=>esc(name(id))).join(' · ')})}</span>`+
    button('add '+target,icon('plus',16)+t('addAlly',{name:esc(name(target))}),'plain'):''
  const current=counts(deck),cap=limits[rules]
  const stat=(key,label)=>{
    const n=current[key],max=cap[key]
    const invalid=key==='units'?n<max:n>max
    return `<span class="${invalid?'invalid':''}">${t(label,{n,max})}</span>`
  }
  main.querySelector('.readout').innerHTML=stat('units','deckUnits')+stat('specials','limitSpecial')+
    stat('power',rules==='advanced'?'limitPower':'deckPower')+
    (rules==='advanced'?stat('spies','limitSpies')+stat('medics','limitMedics'):'')
  main.querySelectorAll('[data-size]').forEach(el=>el.textContent=t('deckCount',{n:deck.ids.length}))
}
export function builder(invite) {
  const f=deck.faction
  main.innerHTML=`${invite?`<div class="joincall">${t('joinPrompt',{code:invite})}${button('friend',t('join'),'primary')}</div>`:''}
  <section class="deckhero" data-faction="${f}" data-rules="${rules}">
    <div class="decksummary">
      ${button('factions',crest(f)+`<h1>${fname(f)}</h1>`+icon('chevron',22),'deckname')}
      <p>${t('perk.'+f)}</p><div class="readout"></div>
    </div>
    <div class="duelbuttons">${button('bot',icon('play')+t('vsBot'),'primary')}${button('friend',icon('online')+t('vsFriend'),'plain')}</div>
  </section>
  <div class="decktools">
    ${button('leaders',art(deck.leader)+`<span><small>${t('leader')}</small>${esc(name(deck.leader))}</span>`+icon('chevron',16),'leaderpick')}
    <div class="deck-actions">${ruleSwitch()}${button('suggest',icon('library',17)+t('fillDeck'),'quiet')}${button('restore',icon('reset',16)+t('resetDeck'),'quiet')}</div>
  </div>
  <div class="muster-note" role="status"></div>
  <div class="buildtabs">${button('tab collection',t('collection'),tab==='collection'?'active':'')}
    ${button('tab deck',t('myDeck')+' <span data-size></span>',tab==='deck'?'active':'')}</div>
  <div class="builder tab-${tab}"><section class="supply"><div class="supplybar"><h2>${t('collection')}</h2>
    ${searchField(query)}<select aria-label="${t('allTypes')}">${options(['','hero','unit','special'],filter,x=>x?t('type.'+x):t('allTypes'))}</select></div><div class="stocks"></div></section>
    <section class="owned"><h2>${t('myDeck')} <span data-size></span></h2><p>${deckGuide()}</p><div class="rosters"></div></section></div>`
  main.querySelector('.supply input').oninput=e=>{query=e.target.value;list()}
  main.querySelector('.supply select').onchange=e=>{filter=e.target.value;list()}
  list()
}
function update(next){
  deck=next
  save(deckKey(deck.faction),deck)
  save('faction',deck.faction)
  query=filter=''
  modal.close()
}
export function editDeck(action,arg,invite) {
  switch(action) {
    case 'rules':chooseRules(arg);break
    case 'tab': tab=arg;break
    case 'add': case 'cut': {
      const items=copies[arg].filter(c=>deck.ids.includes(c.id))
      if(action==='add'?items.length>=copies[arg].length:items.length===0)return
      if(action==='add') {
        const next=copies[arg].find(c=>!deck.ids.includes(c.id))
        if(next)deck.ids.push(next.id)
      } else if(items.length)deck.ids.splice(deck.ids.indexOf(items.at(-1).id),1)
      sound(action==='add'?'ui_card_bank':'discard')
      save(deckKey(deck.faction),deck)
      list()
      return
    }
    case 'restore':case 'suggest':
      return openModal(t(action==='restore'?'resetDeck':'fillDeck'),`<p>${t(action==='restore'&&rules==='advanced'?'advancedRestore':'replace')}</p>${controls('replace '+action)}`)
    case 'replace':update(arg==='restore'?starter(deck.faction,rules):matchDraft(deck.faction,new RNG(crypto.getRandomValues(new Uint32Array(1))[0]),rules));break
    case 'factions':
      return openModal(t('chooseFaction'),`<p>${t('chooseDeck')}</p>${factions.map(f=>button('switch '+f,crest(f)+`<span>${fname(f)}<small>${t('perk.'+f)}</small></span>`+(deck.faction===f?icon('tick'):''),'item')).join('')}`)
    case 'switch':update(savedDeck(arg));break
    case 'leaders':
      return openModal(t('changeLeader'),pools[deck.faction].filter(c=>c.type==='leader').map(c=>button('lead '+c.id,
        art(c.id)+`<span>${esc(name(c.id))}<small>${esc(effect(c.id))}</small></span>`+(deck.leader===c.id?icon('tick'):''),'item')).join(''))
    case 'lead': update({...deck,leader:arg});break
    default:return
  }
  builder(invite)
}
