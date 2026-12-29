import {interval,cardMetrics,historyKey} from './core/sim.js'
import {savedDeck,rules,ruleSwitch} from './builder.js'
import {valid,rulesets} from './core/deck.js'
import {t} from './lib/i18n.js'
import {groups, copies, byId, factions} from './core/board.js'
import {icon,crest} from './icons.js'
import {main,modal,button,openModal,guide,toast,read,save,options,factionOptions,num,fname,name,esc,matchText,searchField,cardItem,detail} from './ui.js'

const types=['','unit','hero','special','leader']
const typeOptions=x=>options(types,x,v=>v?t('type.'+v):t('allTypes'))
const libraryState={query:'',faction:'',type:'',starter:false}
export function catalog() {
  const st=libraryState
  main.innerHTML=`<div class="sectiontitle"><h1>${t('library')}</h1><span id="count"></span></div>
    <div class="filters catalog">${searchField(st.query)}
    <select id="fac" aria-label="${t('select')}">${factionOptions(st.faction)}</select>
    <select id="type" aria-label="${t('allTypes')}">${typeOptions(st.type)}</select>
    <label class="check"><input type="checkbox" ${st.starter?'checked':''}>${t('deck')}</label></div>
    <div class="cardgrid"></div>`
  function update() {
    st.query=main.querySelector('input[type=search]').value
    st.type=main.querySelector('#type').value
    st.faction=main.querySelector('#fac').value
    st.starter=main.querySelector('[type=checkbox]').checked
    const matches=groups.filter(c=>(!st.faction || c.faction===st.faction) && (!st.type || st.type===c.type)
      && (!st.starter || copies[c.id].some(x=>x.starter)) && matchText(c,st.query))
    const count=matches.reduce((s,c)=>s+copies[c.id].filter(x=>!st.starter || x.starter).length,0)
    main.querySelector('#count').textContent=t('cardsCount',{n:matches.length,copies:count})
    main.querySelector('.cardgrid').innerHTML=matches.map(c=>cardItem(c,false,st.starter)).join('')||`<p>${t('empty')}</p>`
  }
  main.querySelector('.filters').oninput=update
  update()
}

const cols=['pickRate','winRate','playRate','usedRate','picks','uses']
const state={q:'',f:'',type:'',sort:'winRate',dir:-1}
const percent=value=>value==null?'—':(value*100).toFixed(1)+'%'
const savedKey=key=>key==='classic'?'report2':'report2-advanced'
const saved=Object.fromEntries(rulesets.map(key=>[key,read(savedKey(key),null)]))
const baselines={}
let selected=read('statsRules',null)
let report,job,progress=0,settings,revision=0,legacy=false
let source
function setStatsRules(key) {
  if(!rulesets.includes(key))return
  selected=key
  save('statsRules',selected)
  legacy=false
  if(source==='local'&&!saved[selected])source='sample'
}
const human=()=>source==='versusBot'||source==='versusPeer'
function confidence(m){
  return interval(m.wins,m.picks)?.map(percent).join(' – ')??'—'
}
function chooseReport(k){
  source=k
  legacy=false
  state.q=state.type=state.f=''
  statistics()
}
const showStats=()=>main.classList.contains('stats')
function metrics(c) {
  return cardMetrics(report,c)
}
function rows() {
  return groups.filter(c=>!c.side && (!state.f || c.faction===state.f) && (!state.type || c.type===state.type) && matchText(c,state.q))
    .map(metrics).sort((a,b)=>{
      const x=a[state.sort],y=b[state.sort]
      return x==null?(y==null?0:1):y==null?-1:state.dir*(x-y)||b.picks-a.picks
    })
}
function value(m,k) {
  return k.endsWith('Rate')?percent(m[k]):num(m[k])
}
function table() {
  const data=rows()
  const head=cols.map(k=>`<th>${button('sort '+k,t(k)+(state.sort===k?(state.dir>0?' ↑':' ↓'):''),state.sort===k?'gold':'')}</th>`).join('')
  main.querySelector('.tableslot').innerHTML=`<table><thead><tr><th>${t('cardName')}</th>${head}</tr></thead><tbody>${data.map(m=>
    `<tr><td>${button('metric '+m.id,`<span>${esc(name(m.id))}<small>${fname(m.f)} · ${t('includes',{n:num(m.picks)})}</small></span>`)}</td>
    ${cols.map(k=>`<td class="${k===state.sort?'gold':''}">${value(m,k)}</td>`).join('')}</tr>`
  ).join('')}</tbody></table>${data.length?'':'<p>'+t('empty')+'</p>'}`
}
function progressBar() {
  if (!showStats() || !main.querySelector('#progress')) return
  main.querySelector('#progress').innerHTML=job?`<div class="progress"><span>${t(settings.rules)} · ${t('running',{now:num(progress),n:num(settings.count)})}</span>
    <progress max="${settings.count}" value="${progress}"></progress>${button('stop',t('stop'),'plain')}</div>`:''
}
export async function statistics() {
  if(!rulesets.includes(selected))selected=rules
  source??=saved[selected]?'local':'sample'
  const request=++revision,rule=selected
  const older=human()?read(historyKey(source),null):null
  const title=`<div class="sectiontitle"><h1>${t('lab')}</h1>${button('setup',icon('begin',17)+t('run'),'primary',job?'disabled':'')}</div>
    ${ruleSwitch(legacy?'':rule,'statsRules')}
    <div id="progress"></div><div class="sources">${['sample',...(saved[rule]?['local']:[]),'versusBot','versusPeer'].map(k=>
      button('source '+k,t(k),'plain '+(source===k?'selected':''),`aria-pressed="${source===k}"`)).join('')}</div>
    ${older?button('legacy',t(legacy?'backRules':'legacy'),'quiet'):''}`
  if(source==='sample'&&!baselines[rule]) {
    main.innerHTML=title+'<p>'+t('stats')+' …</p>'
    progressBar()
    try {
      const path=rule==='advanced'?'report-advanced.json':'report.json'
      const res=await fetch('./data/'+path+'?v=3')
      if(!res.ok)throw Error()
      const data=await res.json()
      if((data.rules??'classic')!==rule)throw Error('Rules mismatch')
      baselines[rule]=data
    } catch {
      if(request===revision&&showStats())main.innerHTML=title+`<p>${t('failed')}</p>${button('retry',t('stats'),'plain')}`
      return
    }
    if(request!==revision||!showStats())return
  }
  if(human())report=legacy?older:read(historyKey(source,rule),null)
  else report=source==='local'?saved[rule]:baselines[rule]
  if(!report){
    main.innerHTML=title+`<div class="waitroom"><h2>${t('noGames')}</h2><p>${t('humanHelp')}</p><a href="#play">${t('play')}</a></div>`
    progressBar()
    return
  }
  const {games,draws,seed,mode,first,second}=report
  const match=first || second?' · '+(first?fname(first):t('random'))+' × '+(second?fname(second):t('random')):''
  main.innerHTML=title+`<div class="reportmeta"><span><b>${t(legacy?'legacy':rule)}</b> · ${human()?t('humanHelp'):t('estimate')+' · '+t(mode==='starter'&&rule==='advanced'?'advancedStarter':mode)+match}<br>${t(human()?'summaryHuman':'summary',{n:num(games),draws:num(draws),seed})}</span>
      ${button('method',icon('info',17)+t('method'),'quiet')}
      ${source==='sample'?`<a href="./data/card-comparison.csv" class="compare" download>${icon('down',16)}${t('compareRules')}</a>`:''}</div>
    <div class="facgrid">${factions.map(f=>{
      const x=report.factions[f]
      return button('filter '+f,`${crest(f)}<span>${fname(f)}<small>${x?t('games',{n:num(x.n)}):t('noData')}</small></span>
        <strong>${x?percent(x.wins/x.n):'—'}</strong>`,'fac '+(state.f===f?'active':''),`aria-pressed="${state.f===f}"`)
    }).join('')}</div>
    <div class="sectiontitle"><h2>${t('byCard')}</h2>${button('csv',icon('down',16)+t('download'),'plain')}</div>
    <div class="filters report">${searchField(state.q)}
      <select id="fac" aria-label="${t('select')}">${factionOptions(state.f)}</select>
      <select id="type" aria-label="${t('allTypes')}">${typeOptions(state.type)}</select>
      <select id="sort" aria-label="${t('sort')}">${options(cols,state.sort,v=>t(v)+(v===state.sort && state.dir>0?' ↑':' ↓'))}</select></div>
    <p class="hint">${t('statHint')}</p><div class="tableslot"></div>`
  main.querySelector('.search input').oninput=e=>{state.q=e.target.value; table()}
  main.querySelector('#fac').onchange=e=>{state.f=e.target.value;statistics()}
  main.querySelector('#type').onchange=e=>{state.type=e.target.value;table()}
  main.querySelector('#sort').onchange=e=>{state.sort=e.target.value;state.dir=-1;table()}
  progressBar()
  table()
}
function setup() {
  openModal(t('simsetup'),`<form id="sim">
    <div class="formgrid">
    <label>${t('count')}<select name="count">${options([100,1000,5000,10000,50000,100000],settings?.count||1000,num)}</select></label>
    <label>${t('policy')}<select name="mode">${options(['draft','starter','versusSaved'],report?.mode||'draft',t)}</select></label>
    <label>${t('ours')}<select name="first">${factionOptions(report?.first||'','random')}</select></label>
    <label>${t('theirs')}<select name="second">${factionOptions(report?.second||'','random')}</select></label>
    <label>${t('rulesTitle')}<select name="rules">${options(rulesets,selected,t)}</select></label>
    <label>${t('seed')}<input type="number" inputmode="numeric" name="seed" required min="0" max="4294967295" value="${report?.seed??20261229}"></label></div>
    <p id="sim-advice">${t('statsInfo.3.1')}</p><button class="primary">${icon('begin',16)}${t('run')}</button></form>`)
  const form=modal.querySelector('#sim')
  function updateMode() {
    const own=form.elements.mode.value==='versusSaved'
    const select=form.elements.first
    select.options[0].disabled=own
    if(own && !select.value) select.value=read('faction','NOR')
    const advanced=form.elements.rules.value==='advanced'
    form.elements.mode.querySelector('[value="starter"]').textContent=t(advanced?'advancedStarter':'starter')
    modal.querySelector('#sim-advice').textContent=(own?t('analysisHint'):t('statsInfo.3.1'))+(advanced?' '+t('advancedGuide'):'')
  }
  form.elements.rules.onchange=form.elements.mode.onchange=updateMode
  updateMode()
  form.onsubmit=e=>{
    e.preventDefault()
    const data=Object.fromEntries(new FormData(e.target))
    settings={...data,seed:+data.seed,count:+data.count}
    if(data.mode==='versusSaved') {
      settings.custom=savedDeck(data.first,data.rules)
      const ok=valid(settings.custom,false,data.rules)
      if(!ok||data.first===data.second){
        modal.querySelector('#sim-advice').textContent=t(!ok?(data.rules==='advanced'?'advancedError':'deckError'):'otherFaction')
        return
      }
    }
    setStatsRules(settings.rules)
    progress=0
    modal.close()
    try {
      job=new Worker(new URL('./core/worker.js',import.meta.url),{type:'module'})
      job.onmessage=({data})=>{
        if(!data.report) { progress=data.games;progressBar();return }
        const result=data.report
        if(result.rules!==settings.rules){stop();toast(t('failed'));return}
        saved[result.rules]=result
        save(savedKey(result.rules),result)
        if(selected===result.rules){
          source='local'
          legacy=false
          state.f=state.q=state.type=''
        }
        stop()
        toast(t('newData'))
      }
      job.onerror=()=>{stop();toast(t('failed'))}
      job.postMessage(settings)
      statistics()
    } catch {stop();toast(t('failed'))}
  }
}
function stop() {
  job?.terminate()
  job=null
  if(showStats()) statistics()
}
function exportCSV() {
  const fields=['id',t('select'),t('cardName'),t('matches'),...cols.map(k=>t(k)),t('wins'),t('usedWins'),t('uncertainty'),t('seed'),t('policy'),t('rulesTitle')]
  const data=rows().map(m=>[m.id,fname(m.f),name(m.id),m.n,...cols.map(k=>k.endsWith('Rate')?percent(m[k]):m[k]),m.wins,m.usedWon,confidence(m),report.seed,t(report.mode),t(legacy?'legacy':selected)])
  const lines=[fields,...data].map(line=>line.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(','))
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob(['\ufeff',lines.join('\r\n')],{type:'text/csv;charset=utf-8'}))
  link.download='gwent-'+(legacy?'legacy':selected)+'-'+report.games+'-'+report.seed+'.csv'
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
export function statsAction(action,arg) {
  switch(action) {
    case 'statsRules':setStatsRules(arg);statistics();break
    case 'legacy':legacy=!legacy;statistics();break
    case 'retry': statistics();break
    case 'source':chooseReport(arg);break
    case 'setup': setup();break
    case 'stop': stop();break
    case 'method': guide(true);break
    case 'filter': state.f=state.f===arg?'':arg;statistics();break
    case 'metric': {
      const m=metrics(byId[arg])
      const rest=m.n-m.picks
      const delta=rest && m.picks ? 100*(m.winRate-(report.factions[m.f].wins-m.wins)/rest) : null
      detail(arg,`<h3>${t(legacy?'legacy':selected)} · ${t(source)}</h3><div class="breakdown">${cols.map(k=>`<div>${t(k)}<b>${value(m,k)}</b></div>`).join('')}</div>
        <div class="difference">${t('uncertainty')}<b>${confidence(m)}</b></div><div class="difference">${t('delta')}<b>${delta===null?'—':(delta>0?'+':'')+delta.toFixed(1)+'%p'}</b></div>
        <p>${t('wins')} ${num(m.wins)} / ${num(m.picks)} · ${t('usedRate')} ${num(m.usedWon)} / ${num(m.uses)}</p>`)
      break
    }
    case 'sort':
      state.dir=state.sort===arg?-state.dir:-1
      state.sort=arg
      main.querySelector('#sort').innerHTML=options(cols,arg,v=>t(v)+(v===arg && state.dir>0?' ↑':' ↓'))
      table()
      break
    case 'csv': exportCSV();break
  }
}
