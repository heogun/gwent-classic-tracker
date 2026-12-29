import {t} from './lib/i18n.js'
import {byId,groups,copies,factions,pools} from './core/board.js'
import {starter,counts,valid,draft} from './core/deck.js'
import {RNG} from './lib/rng.js'
import {icon,crest} from './icons.js'
import {art,assignArt,artStatus,clearArt} from './art.js'
import {main,modal,esc,button,controls,openModal,read,save,toast,name,options,matchText,searchField,typeLine,effect,fname} from './ui.js'

export function savedDeck(f) {
  const d=read('deck-'+f,null)
  return valid(d,true)?d:starter(f)
}
let chosen=read('faction','NOR')
export let deck=savedDeck(factions.includes(chosen)?chosen:'NOR')
let filter='',query='',tab='collection'
const count=id=>copies[id].filter(x=>deck.ids.includes(x.id)).length
export function portrait(id) {
  const c=byId[id]
  return `<span class="portrait">${art(id)}<b class="${c.type}">${c.strength??icon(c.type==='leader'?'flag':'library',15)}</b></span>`
}
function adjust(id,n,minus,disabled=false) {
  return button((minus?'cut ':'add ')+id,icon(minus?'minus':'plus',18),'quantity',
    `aria-label="${esc(t(minus?'removeOne':'addOne',{name:name(id)}))}" ${disabled?'disabled':''}`)
}
function collection(c) {
  const n=count(c.id),max=copies[c.id].length
  const short=effect(c.id).split(' / ')[0]
  return `<div class="stock ${n?'selected':''}">
    ${button('detail '+c.id,portrait(c.id)+`<span class="stocktext"><b>${esc(name(c.id))}</b><small>${typeLine(c)}</small>
      ${short!=='-' && short.length<14?`<em>${esc(short)}</em>`:''}</span>`,'stockinfo')}
    <div class="counter">${adjust(c.id,n,true,!n)}<span>${n} / ${max}</span>${adjust(c.id,n,false,n>=max)}</div>
  </div>`
}
function deckRow(c) {
  const n=count(c.id)
  return `<div class="roster">${button('detail '+c.id,portrait(c.id)+`<span>${esc(name(c.id))}</span>`)}
    <b>×${n}</b>${adjust(c.id,n,true)}</div>`
}
function list() {
  const all=groups.filter(c=>c.faction===deck.faction&&!c.side&&c.type!=='leader')
  const results=all.filter(c=>(!filter||c.type===filter)&&matchText(c,query))
  main.querySelector('.stocks').innerHTML=results.map(collection).join('')||`<p>${t('empty')}</p>`
  main.querySelector('.rosters').innerHTML=all.filter(c=>count(c.id)).map(deckRow).join('')||`<p>${t('nothing')}</p>`
  const {units,specials,power}=counts(deck)
  main.querySelector('.readout').innerHTML=`<span class="${units<22?'invalid':''}">${t('deckUnits',{n:units})}</span>
    <span class="${specials>10?'invalid':''}">${t('deckSpecials',{n:specials})}</span><span>${t('deckPower',{n:power})}</span>`
  main.querySelectorAll('[data-size]').forEach(el=>el.textContent=t('deckCount',{n:deck.ids.length}))
}
export function builder(invite) {
  const f=deck.faction
  main.innerHTML=`${invite?`<div class="joincall">${t('joinPrompt',{code:invite})}${button('friend',t('join'),'primary')}</div>`:''}
  <section class="deckhero" data-faction="${f}">
    <div class="decksummary">
      ${button('factions',crest(f)+`<h1>${fname(f)}</h1>`+icon('chevron',22),'deckname')}
      <p>${t('perk.'+f)}</p><div class="readout"></div>
    </div>
    <div class="duelbuttons">${button('bot',icon('play')+t('vsBot'),'primary')}${button('friend',icon('online')+t('vsFriend'),'plain')}</div>
  </section>
  <div class="decktools">
    ${button('leaders',art(deck.leader)+`<span><small>${t('leader')}</small>${esc(name(deck.leader))}</span>`+icon('chevron',16),'leaderpick')}
    <div>${button('suggest',icon('library',17)+t('fillDeck'),'quiet')}${button('restore',icon('reset',16)+t('resetDeck'),'quiet')}${button('images',icon('image',18)+`<span>${t('useImages')}</span>`,'quiet',`aria-label="${t('useImages')}"`)}</div>
  </div>
  <div class="buildtabs">${button('tab collection',t('collection'),tab==='collection'?'active':'')}
    ${button('tab deck',t('myDeck')+' <span data-size></span>',tab==='deck'?'active':'')}</div>
  <div class="builder tab-${tab}"><section class="supply"><div class="supplybar"><h2>${t('collection')}</h2>
    ${searchField(query)}<select aria-label="${t('allTypes')}">${options(['','hero','unit','special'],filter,x=>x?t('type.'+x):t('allTypes'))}</select></div><div class="stocks"></div></section>
    <section class="owned"><h2>${t('myDeck')} <span data-size></span></h2><p>${t('deckGuide')}</p><div class="rosters"></div></section></div>`
  main.querySelector('.supply input').oninput=e=>{query=e.target.value;list()}
  main.querySelector('.supply select').onchange=e=>{filter=e.target.value;list()}
  list()
}
function update(next){
  deck=next
  save('deck-'+deck.faction,deck)
  save('faction',deck.faction)
  query=filter=''
  modal.close()
}
function artDialog(invite) {
  const status=artStatus()
  const total=groups.reduce((n,c)=>n+copies[c.id].length,0)
  const directory='webkitdirectory' in document.createElement('input')
  openModal(t('useImages'),`<div class="artsummary">${icon('image',20)}${t('artCount',{...status,total})}</div>
    <p>${t('filesGuide')}</p>
    <div class="artcontrols">
      ${directory?`<button type="button" class="primary" data-pick="art-folder">${t('artFolder')}</button>
        <input type="file" id="art-folder" webkitdirectory multiple hidden>`:''}
      <button type="button" class="${directory?'plain':'primary'}" data-pick="art-input">${t('artFiles')}</button>
      <input type="file" multiple accept="image/jpeg,image/png,image/webp,image/avif" id="art-input" hidden>
    </div>
    <p class="artnote" role="status">${t('artPrivacy')}</p>
    ${status.saved?button('clearImages',t('artClear'),'quiet full'):''}`)
  const note=modal.querySelector('.artnote')
  const picks=modal.querySelectorAll('[data-pick]')
  for(const pick of picks) {
    const input=modal.querySelector('#'+pick.dataset.pick)
    pick.onclick=()=>input.click()
    input.onchange=async()=>{
      if(!input.files.length)return
      picks.forEach(b=>b.disabled=true)
      note.textContent=t('artLoading')
      const result=await assignArt(input.files,(n,total)=>{
        note.textContent=t('artLoading')+' '+n+' / '+total
      })
      if(!result.matched){
        note.textContent=t('artNone')
        picks.forEach(b=>b.disabled=false)
        input.value=''
        return
      }
      if(note.isConnected)modal.close()
      if(main.querySelector('.decktools'))builder(invite)
      toast(!result.persistent?t('artTemp'):result.skipped?t('artPartial',result):t('loaded',result))
    }
  }
}

export function editDeck(action,arg,invite) {
  switch(action) {
    case 'tab': tab=arg;break
    case 'add': case 'cut': {
      const items=copies[arg].filter(c=>deck.ids.includes(c.id))
      if(action==='add') {
        const next=copies[arg].find(c=>!deck.ids.includes(c.id))
        if(next)deck.ids.push(next.id)
      } else if(items.length)deck.ids.splice(deck.ids.indexOf(items.at(-1).id),1)
      save('deck-'+deck.faction,deck)
      list()
      return
    }
    case 'restore':case 'suggest':
      return openModal(t(action==='restore'?'resetDeck':'fillDeck'),`<p>${t('replace')}</p>${controls('replace '+action)}`)
    case 'replace':update(arg==='restore'?starter(deck.faction):draft(deck.faction,new RNG(crypto.getRandomValues(new Uint32Array(1))[0])));break
    case 'factions':
      return openModal(t('chooseFaction'),`<p>${t('chooseDeck')}</p>${factions.map(f=>button('switch '+f,crest(f)+`<span>${fname(f)}<small>${t('perk.'+f)}</small></span>`+(deck.faction===f?icon('tick'):''),'item')).join('')}`)
    case 'switch':update(savedDeck(arg));break
    case 'leaders':
      return openModal(t('changeLeader'),pools[deck.faction].filter(c=>c.type==='leader').map(c=>button('lead '+c.id,
        art(c.id)+`<span>${esc(name(c.id))}<small>${esc(effect(c.id))}</small></span>`+(deck.leader===c.id?icon('tick'):''),'item')).join(''))
    case 'lead': update({...deck,leader:arg});break
    case 'images':return artDialog(invite)
    case 'clearImages':return openModal(t('useImages'),`<p>${t('artConfirm')}</p>${controls('forgetImages')}`)
    case 'forgetImages':
      modal.close()
      return clearArt().then(ok=>{
        if(main.querySelector('.decktools'))builder(invite)
        toast(t(ok?'artCleared':'artClearFail'))
      })
    default:return
  }
  builder(invite)
}
