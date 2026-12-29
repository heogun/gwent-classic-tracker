import {art} from './art.js'
import {cardMarks} from './marks.js'
import {t} from './lib/i18n.js'
import {factions,byId,copies} from './core/board.js'
import {icon,crest} from './icons.js'

export const main=document.querySelector('#main')
export const modal=document.querySelector('#modal')
export const esc = str=>String(str).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
export const num = n=>n.toLocaleString(document.documentElement.lang)
export const fname = f=>t('faction.'+f)
export const name = id=>id.startsWith('@')?t('unnamed',{n:id.slice(1)}):t('cards.'+id+'.name')
export const effect = id=>t('cards.'+id+'.effect')
export const lane = r=>t('lane.'+r)
export function options(values,current,label) {
  return values.map(v=>`<option value="${esc(v)}" ${v===current?'selected':''}>${esc(label(v))}</option>`).join('')
}
export function factionOptions(current,empty='allFactions') {
  return options(['',...factions],current,x=>x?fname(x):t(empty))
}
export function button(action,body,cls='',attrs='') {
  return `<button type="button" data-act="${action}" class="${cls}" ${attrs}>${body}</button>`
}
export const controls = (action,text='confirm')=>`<div class="controls">${button('close',t('cancel'),'plain')}${button(action,t(text),'primary')}</div>`
export function openModal(title,body,wide=false) {
  modal.className=wide?'wide':''
  modal.innerHTML=`<div class="dialogtop"><h2 id="modal-title">${esc(title)}</h2>${button('close',icon('close'),'square',`aria-label="${t('close')}"`)}</div><div class="dialogbody">${body}</div>`
  if(!modal.open) modal.showModal()
  modal.scrollTop=0
}
export function guide(stats=false,play=false) {
  const items=t(stats?'statsInfo':play?'duelHelp':'guide')
  openModal(t(stats?'method':'help'),items.map(([title,text])=>`<h3>${title}</h3><p>${text}</p>`).join('')+
    `<p>${t('unofficial')} · <a href="https://github.com/heogun/gwent-classic-tracker" target="_blank" rel="noopener">${t('source')}</a> · <a href="./lib/NOTICE.txt" target="_blank" rel="noopener">${t('license')}</a></p>`)
}
let timer
export function toast(message) {
  const el=document.querySelector('#toast')
  el.textContent=message
  el.classList.add('show')
  clearTimeout(timer)
  timer=setTimeout(()=>el.classList.remove('show'),2900)
}
export function read(key,fallback) {
  try { return JSON.parse(localStorage.getItem('gc1:'+key)) ?? fallback } catch { return fallback }
}
export function save(key,value) {
  try { localStorage.setItem('gc1:'+key,JSON.stringify(value)) } catch { toast(t('storageError')) }
}

export function rulesFor(id) {
  const c=byId[id]
  const rules=c.abilities.filter(key=>!['muster','summon','berserk'].includes(key))
    .map(key=>t('rule.'+(key==='burn'&&c.type==='unit'&&!c.globalBurn?'laneBurn':key)))
  if(c.type==='hero')rules.push(t('rule.hero'))
  return rules.map(esc).join(' ')
}
export function matchText(c,query) {
  const q=query.trim().toLowerCase()
  return !q || copies[c.id].some(({id})=>[id,name(id),effect(id)].some(v=>v.toLowerCase().includes(q)))
}
export function searchField(value='') {
  return `<label class="search">${icon('search')}<input type="search" placeholder="${t('search')}" value="${esc(value)}" aria-label="${t('search')}"></label>`
}
export function typeLine(c) {
  return [t('type.'+c.type),c.lanes.map(lane).join(' · '),c.side?t('side'):''].filter(Boolean).join(' · ')
}
export function badge(c) {
  return `<span class="power ${c.type}">${c.strength??icon(c.type==='leader'?'flag':'library')}</span>`
}
export function cardItem(c,pick=false,starter=false) {
  const count=copies[c.id].filter(x=>!starter || x.starter).length
  const e=effect(c.id).split(' / ')[0]
  return button((pick?'put':'detail')+' '+c.id,`<span class="thumb">${art(c.id)}${cardMarks(c,true)}</span>${badge(c)}<span class="itemtext"><b>${esc(name(c.id))}</b><small>${pick?typeLine(c):fname(c.faction)+' · '+c.id}${count>1?' ×'+count:''}</small></span>
    ${pick?(e!=='-'&&e.length<10?`<span class="tag">${e}</span>`:''):crest(c.faction)}${icon(pick?'plus':'right',16)}`,'item')
}
export function detail(id,extra='') {
  const c=byId[id]
  const image=art(id,{large:true,optional:true})
  openModal(name(id),`<div class="item detail">${image?'':art(id)}${badge(c)}${cardMarks(c)}<div>${fname(c.faction)}<small>${typeLine(c)}</small></div>${crest(c.faction)}</div>
    ${image}${effect(id)!=='-'?`<p class="ability">${esc(effect(id))}</p>`:''}<p>${rulesFor(id)}</p>${extra}
    <p class="flavor">${esc(t('cards.'+id+'.flavor'))}</p>
    <div class="ids">${copies[c.group].map(x=>`<div>${x.id}${x.starter?' · '+t('starter'):''}${x.side?' · '+t('side'):''}</div>`).join('')}</div>`)
}
