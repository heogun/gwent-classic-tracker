import {sound,toggleSound,soundEnabled,unlockAudio,stopSounds} from './sound.js'
import {symbol} from './marks.js'
import {initArt} from './art.js'
import {t} from './lib/i18n.js'
import {button,modal,main,detail,guide} from './ui.js'
import {icon} from './icons.js'
import {tracker,trackerAction} from './tracker.js'
import {catalog,statistics,statsAction} from './reports.js'

import {play,playAction} from './play.js'

const pages={play,tracker,library:catalog,stats:statistics}
let page
function soundButton() {
  const label=t(soundEnabled()?'soundOff':'soundOn')
  return button('sound',symbol('sfx',20),'sfx-toggle',`aria-label="${label}" title="${label}" aria-pressed="${soundEnabled()}"`)
}
function renderPage() {
  stopSounds()
  const key=location.hash.slice(1)
  page=Object.hasOwn(pages,key)?key:'play'
  document.title=t(page)+' · '+t('title')
  modal.close()
  document.querySelector('#top').innerHTML=`<div class="shell topbar">
    <a class="brand" href="#play"><img src="./assets/crest.svg" alt=""><strong>${t('brand')}</strong><span>${t('subtitle')}</span></a>
    <nav>${Object.keys(pages).map(k=>`<a href="#${k}" ${k===page?'aria-current="page"':''}>${icon(k)}${t(k)}</a>`).join('')}</nav>
    <div class="tools">${soundButton()}${button('help',icon('help',19)+'<span>'+t('help')+'</span>','help',`aria-label="${t('help')}"`)}</div>
  </div>`
  main.className='shell '+page
  pages[page]()
  window.scrollTo(0,0)
}
await initArt().catch(()=>{}) // Built-in illustrations also work without the optional image catalog.
window.addEventListener('hashchange',renderPage)
document.addEventListener('click',e=>{
  if(e.target===modal) {
    const box=modal.getBoundingClientRect()
    if(e.clientX<box.left || e.clientX>box.right || e.clientY<box.top || e.clientY>box.bottom) modal.close()
  }
  const target=e.target.closest('[data-act]')
  if(!target || target.disabled) return
  const [action,...args]=target.dataset.act.split(' ')
  if(action==='sound'){
    toggleSound()
    target.outerHTML=soundButton()
    document.querySelector('.sfx-toggle').focus({preventScroll:true})
    return
  }
  unlockAudio()
  if(['detail','card','chief','metric','grave','scout'].includes(action))sound('open')
  if(['bot','friend','factions','leaders'].includes(action))sound('menu_opening')
  if(['switch','lead','tab'].includes(action))sound('ui_card')
  if(action==='close') modal.close()
  else if(action==='help') guide(false,page==='play')
  else if(action==='detail') detail(args[0])
  else if(page==='play') playAction(action,...args)
  else if(page==='tracker') trackerAction(action,...args)
  else if(page==='stats') statsAction(action,...args)
})
renderPage()
