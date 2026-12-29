const navHasMaintenance=()=>['metadata','health','organize','multiformat'].some(k=>window.supraModules?.[k]!==false)
function updateFeatureNavigation(){
 const features=window.supraModules||{}
 for(const a of document.querySelectorAll('header .sections a,nav.subnav a')){
  const path=a.dataset.featurePath||a.pathname
  if(path==='/demo/discovery/'||path==='/demo/playlists/')a.hidden=features[path.slice(1)]===false
  if(path==='/demo/maintenance/')a.hidden=!navHasMaintenance()
  if(path==='/demo/traitement/'){
   a.dataset.featurePath=path
   const alternate=features.imports===false&&navHasMaintenance()&&a.closest('.sections')
   a.href=alternate?'/demo/maintenance/':path
   a.hidden=features.imports===false&&!alternate
  }
  if(a.getAttribute('href')==='/demo/settings/?section=metadata')a.hidden=features.metadata===false
 }
}
updateFeatureNavigation()
window.addEventListener('supra-features',updateFeatureNavigation)
const dashboardBrand=document.querySelector('header .brand')
if(dashboardBrand){
 const homeLink=document.createElement('a')
 homeLink.href='/demo/dashboard/'
 if(['/', '/demo/dashboard/'].includes(location.pathname))homeLink.setAttribute('aria-current','page')
 homeLink.title=window.supraT('Tableau de bord',"Dashboard")
 homeLink.setAttribute('aria-label',window.supraT('SupraBox · Tableau de bord',"SupraBox \u00b7 Dashboard"))
 homeLink.className='brand'
 homeLink.append(...dashboardBrand.childNodes)
 dashboardBrand.replaceWith(homeLink)
}
if(window!==parent){
 const route=new URL(location.href)
 route.searchParams.delete('embedded')
 history.replaceState(null,'',route)
 document.addEventListener('click',e=>{
  const a=e.target.closest('a[href]')
  if(a&&a.origin===location.origin&&['/','/demo/traitement/','/demo/dashboard/','/demo/account/','/demo/library/','/demo/maintenance/','/demo/settings/','/demo/storage/','/demo/performance/','/demo/discovery/','/demo/playlists/','/demo/users/'].includes(a.pathname)&&!e.metaKey&&!e.ctrlKey){
   const url=new URL(a.href)
   url.searchParams.set('embedded','1')
   a.href=url
  }
 },true)
}
const pages=['overview',...Array.from(document.querySelectorAll('.page'),p=>p.id)]
const offsets={}
const origins=new Map()
function focusPage(target){
 if(!target)return
 target.tabIndex=-1
 target.focus({preventScroll:true})
}
const skipContent=document.createElement('button')
skipContent.className='skipContent'
skipContent.textContent=window.supraT('Aller au contenu',"Skip to content")
skipContent.onclick=()=>{
 const page=document.getElementById(visiblePage)
 focusPage(page)
 window.scrollTo(0,0)
}
document.body.prepend(skipContent)
let visiblePage='overview'
const initialLibraryView=parent.history.state?.libraryView
history.scrollRestoration='manual'
history.replaceState({page:'overview'},'',location.pathname+location.search)
function feedback(text){
 document.getElementById('feedback').textContent=text
 if(text)window.scrollTo(0,0)
}
function navigate(page,push=true){
 if(!pages.includes(page))page='overview'
 if(page===visiblePage)return
 feedback('')
 if(push)origins.set(page,document.activeElement)
 offsets[visiblePage]=window.scrollY
 if(push)history.pushState({page},'',location.pathname+'#'+page)
 for(const id of pages)document.getElementById(id).hidden=id!==page
 let origin=origins.get(visiblePage)
 if(!push&&origin?.matches('.tile[data-album]')&&!origin.isConnected){
  origin=document.querySelector('.tile[data-album="'+CSS.escape(origin.dataset.album)+'"]')
 }
 visiblePage=page
 window.dispatchEvent(new Event('supra-page-change'))
 if(!push&&origin?.isConnected&&document.getElementById(page).contains(origin))origin.focus({preventScroll:true})
 else focusPage(document.getElementById(page))
 window.scrollTo(0,push?0:offsets[page]||0)
}
window.addEventListener('popstate',e=>navigate(e.state?.page,false))
document.querySelectorAll('[data-back]').forEach(b=>b.onclick=()=>history.back())
// Keep the scope and the decision together while browsing long comparisons.
function decisionBar(actions,scope){
 const bar=document.createElement('div')
 bar.className='decisionBar'
 actions.before(bar)
 if(typeof scope==='string'){
  const label=document.createElement('strong')
  label.textContent=scope
  bar.append(label)
 }else bar.append(scope)
 bar.append(actions)
}
function confirmInline(button,message,action){
 const block=document.createElement('section')
 block.className='confirm'
 block.innerHTML='<p></p><button class="primary">Confirmer</button> <button>Annuler</button>'
 window.supraLanguage.translate(block)
 block.querySelector('p').textContent=message
 button.disabled=true
 button.parentElement.after(block)
 block.scrollIntoView({block:'nearest'})
 const [yes,no]=block.querySelectorAll('button')
 block.setAttribute('role','group')
 block.setAttribute('aria-label',message)
 no.focus({preventScroll:true})
 no.onclick=()=>{block.remove();button.disabled=false;button.focus({preventScroll:true})}
 block.onkeydown=e=>{
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();no.click()}
 }
 yes.onclick=()=>{no.onclick();action()}
}

// Both screens render links dynamically, including after index refreshes.
function externalLinks(root){
 const links=root.matches?.('a[href]')?[root]:root.querySelectorAll('a[href]')
 for(const link of links){
  if(['http:','https:'].includes(link.protocol)&&link.origin!==location.origin){
   link.target='_blank'
   link.rel='noopener noreferrer'
  }
 }
}
externalLinks(document)
new MutationObserver(records=>{
 for(const record of records){
  if(record.type==='attributes')externalLinks(record.target)
  for(const node of record.addedNodes)if(node.nodeType===1)externalLinks(node)
 }
}).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['href']})

const supraPlayPath='<path d="M6 5.2a1.5 1.5 0 0 1 2.26-1.3l11.5 6.8a1.5 1.5 0 0 1 0 2.6l-11.5 6.8A1.5 1.5 0 0 1 6 18.8Z" fill="currentColor" stroke="none"/>'
function playSelection(tracks,append=false,compare=false){
 if(!tracks.length)return feedback(window.supraT('Aucune piste compatible disponible.',"No compatible tracks available."))
 if(!parent.supraPlay)return feedback(window.supraT('Ouvre cette page depuis le menu SupraBox pour accéder au lecteur.',"Open this page from the SupraBox menu to use the player."))
 parent.supraPlay(tracks,append,compare)
}

// Keep the player and the embedded page on the same resolved palette.
const systemLight=matchMedia('(prefers-color-scheme: light)')
const accents={green:window.supraT('Vert citron',"Lime"),orange:'Orange',red:window.supraT('Rouge',"Red"),blue:window.supraT('Bleu',"Blue"),violet:'Violet'}
const accentPicker=document.createElement('dialog')
const accentButton=document.createElement('button')
accentPicker.id='accentPicker'
accentPicker.setAttribute('aria-labelledby','accentTitle')
accentPicker.innerHTML='<div><h2 id="accentTitle">Couleur de l’interface</h2><button type="button" aria-label="Fermer">×</button></div><p>Sur cet appareil, en clair et en sombre.</p>'
window.supraLanguage.translate(accentPicker)
accentPicker.querySelector('button').onclick=()=>accentPicker.close()
accentButton.type='button'
accentButton.className='accentToggle'
accentButton.setAttribute('aria-haspopup','dialog')
accentButton.setAttribute('aria-controls','accentPicker')
accentButton.onclick=()=>{
 accentPicker.showModal()
 accentPicker.querySelector('[aria-pressed=true]').focus()
}
for(const [id,name] of Object.entries(accents)){
 const option=document.createElement('button')
 option.type='button'
 option.dataset.accent=id
 option.textContent=name
 option.onclick=()=>{
  window.SBDemo.prefs.setItem('supraAccent',id)
  applyTheme()
  accentPicker.close()
 }
 accentPicker.append(option)
 document.querySelector('select[name=ACCENT]')?.add(new Option(name,id))
}
const defaultAccent=document.createElement('button')
defaultAccent.type='button'
defaultAccent.onclick=()=>{
 window.SBDemo.prefs.removeItem('supraAccent')
 applyTheme()
 accentPicker.close()
}
accentPicker.append(defaultAccent)
document.body.append(accentPicker)
document.querySelector('.themeToggle')?.before(accentButton)
function applyAccent(){
 const saved=window.SBDemo.prefs.getItem('supraAccent')
 const admin=parent.document.body.dataset.defaultAccent||'green'
 const accent=Object.hasOwn(accents,saved)?saved:admin
 document.body.dataset.accent=accent
 if(window!==parent)parent.document.body.dataset.accent=accent
 accentButton.title=window.supraT('Changer de couleur · ',"Change color \u00b7 ")+accents[accent]
 accentButton.setAttribute('aria-label',accentButton.title)
 for(const option of accentPicker.querySelectorAll('[data-accent]')){
  option.setAttribute('aria-pressed',String(option.dataset.accent===accent))
 }
 defaultAccent.hidden=!saved
 defaultAccent.textContent=window.supraT('Reprendre la couleur par défaut · ',"Use default color \u00b7 ")+accents[admin]
}
function applyTheme(){
 applyAccent()
 const override=window.SBDemo.prefs.getItem('supraTheme')
 const mode=override||parent.document.body.dataset.defaultTheme||'dark'
 const value=mode==='light'||(mode==='auto'&&systemLight.matches)?'light':'dark'
 document.body.dataset.theme=value
 if(window!==parent)parent.document.body.dataset.theme=value
 const toggle=document.querySelector('.themeToggle')
 if(toggle){
  toggle.textContent=value==='dark'?'☼':'☾'
  toggle.title=value==='dark'?window.supraT('Thème clair',"Light theme"):window.supraT('Thème sombre',"Dark theme")
  toggle.setAttribute('aria-label',value==='dark'?window.supraT('Activer le thème clair',"Switch to light theme"):window.supraT('Activer le thème sombre',"Switch to dark theme"))
 }
 const status=document.getElementById('themeStatus')
 if(status){
  status.textContent=window.supraT('Thème actif · ',"Current theme \u00b7 ")+(value==='dark'?window.supraT('Sombre',"Dark"):window.supraT('Clair',"Light"))+
   (override?window.supraT(' (choix local)'," (this device)"):mode==='auto'?window.supraT(' (automatique)'," (automatic)"):window.supraT(' (administration)'," (administrator)"))
  document.getElementById('followTheme').hidden=!override
 }
}
function followTheme(){
 window.SBDemo.prefs.removeItem('supraTheme')
 applyTheme()
}
applyTheme()
systemLight.addEventListener('change',applyTheme)
window.addEventListener('storage',e=>{if(e.key==='supraTheme'||e.key==='supraAccent'||e.key===null)applyTheme()})
document.querySelector('.themeToggle')?.addEventListener('click',()=>{
 const theme=document.body.dataset.theme==='dark'?'light':'dark'
 window.SBDemo.prefs.setItem('supraTheme',theme)
 applyTheme()
})

// Keep section tabs below the header as its height changes on narrow screens.
const toolbars=[...document.querySelectorAll('#views,#importTools,.subnav')]
if(document.querySelector('header')){
 const header=document.querySelector('header')
 const accessTabs=document.getElementById('accessTabs')
 const subnav=document.querySelector('.subnav')
 // Keep focus or the current section visible on a horizontally scrolling strip.
 function alignSection(){
  if(!subnav||subnav.scrollWidth<=subnav.clientWidth)return
  const link=subnav.querySelector(':focus')||subnav.querySelector('[aria-current=page]')
  if(!link)return
  const box=link.getBoundingClientRect(),bounds=subnav.getBoundingClientRect()
  if(box.left<bounds.left)subnav.scrollLeft+=box.left-bounds.left
  else if(box.right>bounds.right)subnav.scrollLeft+=box.right-bounds.right
 }
 if(subnav){
  subnav.addEventListener('focusin',alignSection)
  new MutationObserver(alignSection).observe(subnav,{attributes:true,subtree:true,attributeFilter:['aria-current']})
 }
 const alignTools=()=>{
  let offset=header.getBoundingClientRect().height
  header.style.setProperty('--global-header-height',Math.ceil(offset)+'px')
  for(const bar of toolbars){
   bar.style.top=offset+'px'
   offset+=bar.getBoundingClientRect().height
  }
  document.documentElement.style.setProperty('--tools-bottom',Math.ceil(offset)+'px')
  document.documentElement.style.scrollPaddingTop=Math.ceil(offset+(accessTabs?.offsetHeight||0))+'px'
  alignSection()
 }
 const observer=new ResizeObserver(alignTools)
 observer.observe(header)
 if(accessTabs)observer.observe(accessTabs)
 for(const bar of toolbars)observer.observe(bar)
 alignTools()
 const sectionTools=toolbars[toolbars.length-1]
 sectionTools?.addEventListener('click',event=>{
  const button=event.target.closest('button[data-tab],button[data-view]')
  if(!button)return
  const gap=parseFloat(sectionTools.style.top)
  if(sectionTools.getBoundingClientRect().top<=gap+1){
   // The sticky element's own offset follows the viewport. Measure its normal position.
   sectionTools.style.position='static'
   const delta=sectionTools.getBoundingClientRect().top-gap
   sectionTools.style.removeProperty('position')
   if(delta<0)window.scrollBy(0,delta)
  }
 },true)
}

// The server enforces permissions. Do not start system polling before it confirms the role.
window.supraChecksSession=true
const supraSession=(()=>{
 const bar=document.querySelector('header .bar')
 if(!bar)return Promise.resolve(null)
 const button=document.createElement('button')
 button.className='accountToggle'
 button.type='button'
 button.setAttribute('aria-haspopup','dialog')
 button.setAttribute('aria-label',window.supraT('Mon compte',"My account"))
 button.title=window.supraT('Mon compte',"My account")
 button.innerHTML='<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 7 0 0 1 16 0"/></svg>'
 bar.append(button)
 const dialog=document.createElement('dialog')
 dialog.id='myAccount'
 dialog.setAttribute('aria-labelledby','accountHeading')
 dialog.innerHTML=`<form method="dialog"><h2 id="accountHeading">Mon compte</h2><button aria-label="Fermer" autofocus>×</button></form>
  <strong></strong><p role="status"></p><div class="accountLinks" hidden>
  <a href="/demo/users/">Utilisateurs et accès →</a>
  <a href="/demo/account/" data-listening>Mes écoutes</a>
  <a href="/demo/account/?tab=sync" data-jelly-link>Jellyfin</a>
  <button type="button" hidden data-maintenance role="switch" aria-checked="false"></button>
  <button type="button" data-color>Couleur de l’interface</button>
  <button type="button" data-theme-choice></button>
  <button type="button" data-install hidden aria-controls="installHelp" aria-expanded="false">Installer SupraBox</button>
  <p id="installHelp" role="status" hidden>Dans Chrome, ouvre ⋮ → Caster, enregistrer et partager → Installer la page en tant qu’appli. Si elle est déjà installée, ouvre-la depuis le Dock ou le lanceur d’applications. Dans Safari sur Mac, choisis Fichier → Ajouter au Dock. Sur iPhone ou iPad, choisis Partager → Sur l’écran d’accueil.</p>
  <button type="button" data-exit>Se déconnecter</button></div>
  <button type="button" data-retry hidden>Réessayer</button>`
 window.supraLanguage.translate(dialog)
 document.body.append(dialog)
 const text=dialog.querySelector('p'),links=dialog.querySelector('.accountLinks')
 window.supraLanguage.control(links,'profile')
 if(location.pathname==='/demo/settings/'&&!new URLSearchParams(location.search).has('section'))
  window.supraLanguage.control(document.querySelector('[name=THEME]')?.closest('section')?.querySelector('.configFields'),'default')
 const retry=dialog.querySelector('[data-retry]'),exit=dialog.querySelector('[data-exit]')
 let current,busy=false
 const actionIcon=(selector,path,label,detail)=>{
  const node=links.querySelector(selector)
  const name=detail||node.textContent.replace(/ →$/,'')||label
  node.title=name
  node.setAttribute('aria-label',name)
  node.innerHTML='<svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg><span></span>'
  node.lastChild.textContent=label
 }
 const t=window.supraT
 actionIcon('a','M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2 M12.5 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M16 4a4 4 0 0 1 0 7 M18 14a5 5 0 0 1 4 5v2',t('Accès','Users'))
 actionIcon('[data-listening]','M3 11a9 9 0 1 1 2 7 M3 5v6h6 M12 7v5l3 2',t('Mes écoutes','Listening history'))
 links.querySelector('[data-jelly-link]').hidden=window.supraModules?.jellyfin===false
 actionIcon('[data-jelly-link]','M9 15l6-6 M10 6l2-2a5 5 0 0 1 7 7l-2 2 M14 18l-2 2a5 5 0 0 1-7-7l2-2','Jellyfin',t('Ma synchronisation Jellyfin','My Jellyfin sync'))
 actionIcon('[data-color]','M12 3a9 9 0 1 0 0 18c2 0 3-2 2-4s0-3 2-3h2c6 0 3-11-6-11 M7 12h.2 M9 8h.2 M14 7h.2 M17 10h.2',t('Couleur','Color'))
 actionIcon('[data-install]','M12 3v12m-5-5 5 5 5-5 M4 16v4h16v-4',t('Installer','Install'))
 actionIcon('[data-exit]','M10 3H4v18h6 M10 12h11m-5-5 5 5-5 5',t('Déconnexion','Sign out'))
 if(parent!==window){
  const remote=document.createElement('button')
  remote.type='button'
  remote.dataset.browserRemote=''
  links.insertBefore(remote,exit)
  actionIcon('[data-browser-remote]','M3 4h18v13H3z M8 21h8 M12 17v4 M10 8l5 3-5 3z',t('Mes appareils','My devices'))
  remote.onclick=()=>{
   if(!parent.openBrowserRemote)return
   dialog.close()
   parent.openBrowserRemote()
  }
 }
 const maintenanceButton=links.querySelector('[data-maintenance]')
 function applyMode(enabled,save=false){
  if(current?.user.role!=='admin')return
  if(!navHasMaintenance()&&window.supraModules?.imports===false){
   maintenanceButton.hidden=true
   document.body.dataset.maintenance='off'
   return
  }
  const key='supra.album.maintenance.'+current.user.id
  if(save)try{window.SBDemo.prefs.setItem(key,enabled?'1':'0')}catch{}
  document.body.dataset.maintenance=enabled?'on':'off'
  maintenanceButton.hidden=false
  maintenanceButton.setAttribute('aria-checked',String(enabled))
  actionIcon('[data-maintenance]','M14 4a6 6 0 0 0-6 8l-5 5a2.8 2.8 0 0 0 4 4l5-5a6 6 0 0 0 8-7l-4 4-4-4 4-4Z','Maintenance',t('Mode maintenance','Maintenance mode')+' · '+(enabled?t('Activé','On'):t('Désactivé','Off')))
  window.dispatchEvent(new CustomEvent('supra-maintenance',{detail:enabled}))
 }
 window.addEventListener('supra-features',()=>{
  let enabled=false
  try{enabled=window.SBDemo.prefs.getItem('supra.album.maintenance.'+current.user.id)==='1'}catch{}
  applyMode(enabled)
 })
 window.setMaintenanceMode=enabled=>applyMode(enabled===true,true)
 maintenanceButton.onclick=()=>window.setMaintenanceMode(document.body.dataset.maintenance!=='on')
 window.addEventListener('storage',e=>{
  if(current&&e.key==='supra.album.maintenance.'+current.user.id)applyMode(e.newValue==='1')
 })
 const installer=parent.supraInstall,install=dialog.querySelector('[data-install]'),help=dialog.querySelector('#installHelp')
 function installState(){
  install.hidden=!installer?.available()
  help.hidden=true
  install.setAttribute('aria-expanded','false')
 }
 if(installer){
  parent.addEventListener('supra-install-change',installState)
  window.addEventListener('pagehide',()=>parent.removeEventListener('supra-install-change',installState))
  install.onclick=async()=>{
   install.disabled=true
   const accepted=await installer.prompt()
   install.disabled=false
   if(accepted||!installer.available())return installState()
   help.hidden=!help.hidden
   install.setAttribute('aria-expanded',String(!help.hidden))
  }
 }
 button.onclick=()=>{
  installState()
  const dark=document.body.dataset.theme==='dark'
  actionIcon('[data-theme-choice]',dark?'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0 M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1':'M20 15a9 9 0 0 1-11-11 9 9 0 1 0 11 11Z',dark?t('Clair','Light'):t('Sombre','Dark'),dark?t('Activer le thème clair','Switch to light theme'):t('Activer le thème sombre','Switch to dark theme'))
  dialog.showModal()
 }
 dialog.querySelector('[data-color]').onclick=()=>{dialog.close();accentButton.click()}
 dialog.querySelector('[data-theme-choice]').onclick=()=>{dialog.close();bar.querySelector('.themeToggle').click()}
 function login(reason){
  if(window!==parent&&parent.playerAccount){parent.playerAccount.end(reason);return}
  top.location.replace('/login?'+reason+'=1')
 }
 exit.onclick=async()=>{
  exit.disabled=true
  try{
   const r=await fetch('/auth/logout',{method:'POST',headers:{'Content-Type':'application/json','X-SupraBox':current.csrf},
    body:'{}',signal:AbortSignal.timeout(10000)})
   if(r.status===401)return login('expired')
   if(!r.ok||(await r.json()).user!==null)throw Error()
   login('logout')
  }catch{text.textContent=window.supraT('Déconnexion non confirmée. Réessaie.',"Sign-out not confirmed. Try again.")}
  finally{exit.disabled=false}
 }
 async function refresh(){
  if(busy)return
  busy=true
  try{
   const r=await fetch('/auth/session',{cache:'no-store',signal:AbortSignal.timeout(10000)})
   if(r.status===401||r.status===403)return login('expired')
   const data=await r.json()
   if(r.ok&&data.user===null)return login('expired')
   if(!r.ok||!data.user?.id||!data.csrf||!['admin','user'].includes(data.user.role))throw Error()
   if(window!==parent&&parent.playerAccount&&parent.playerAccount.csrf!==data.csrf){
    await parent.playerAccount.verify()
    if(parent.playerAccount.csrf!==data.csrf)return null
   }
   if(current&&current.user.id===data.user.id&&current.user.role===data.user.role&&current.csrf!==data.csrf){
    location.reload()
    return
   }
   if(current&&(current.user.id!==data.user.id||current.user.role!==data.user.role)){
    top.location.reload()
    return
   }
   if(!current&&!retry.hidden){top.location.reload();return}
   const first=!current
   current=data
   const user=data.user
   if(first&&user.role==='admin'){
    let enabled=false
    try{enabled=window.SBDemo.prefs.getItem('supra.album.maintenance.'+user.id)==='1'}catch{}
    applyMode(enabled)
   }
   document.body.dataset.role=user.role
   button.title=window.supraT('Mon compte · ',"My account \u00b7 ")+user.username
   dialog.querySelector('strong').textContent=user.username
   text.textContent=(user.role==='admin'?window.supraT('Administrateur',"Administrator"):window.supraT('Utilisateur',"User"))+' · '+(user.provider==='oidc'?'Authelia':window.supraT('Compte local',"Local account"))
   links.hidden=false
   return data
  }catch{
   if(!current){
    text.textContent=window.supraT('Session indisponible. Réessaie dans un instant.',"Session unavailable. Try again shortly.")
    retry.hidden=false
   }
   return null
  }finally{busy=false}
 }
 retry.onclick=refresh
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()})
 window.addEventListener('pageshow',e=>{if(e.persisted)refresh()})
 setInterval(()=>{if(!document.hidden)refresh()},60000)
 return refresh()
})()

// Global activity survives page-specific status changes without reading the full queue.
supraSession.then(session=>{
 if(session?.user.role!=='admin')return
 const live=document.querySelector('header #live')
 if(!live)return
 const wrap=document.createElement('div')
 wrap.className='activityWrap'
 wrap.innerHTML='<button type="button" class="activityToggle" aria-expanded="false" aria-controls="activityList"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M1 12h5l4-9 4 18 4-9h5"/></svg><span>Activité</span></button><section id="activityList" aria-label="Activité de SupraBox" hidden><strong>Activité</strong><div></div></section>'
 window.supraLanguage.translate(wrap)
 live.before(wrap)
 live.hidden=true
 const button=wrap.querySelector('button'),label=button.querySelector('span')
 const panel=wrap.querySelector('section'),list=panel.querySelector('div')
 let timer,busy=false,last=''
 function show(data){
  const count=data?.tasks.filter(t=>!t.waiting).length
  const title=!data?window.supraT('Hors ligne',"Offline"):count?count+window.supraT(' en cours'," running"):data.queued?data.queued+window.supraT(' en attente'," queued"):window.supraT('Activité',"Activity")
  label.textContent=title
  button.dataset.count=String(count||data?.queued||'')
  button.setAttribute('aria-label',window.supraT('Activité de SupraBox · ',"SupraBox activity \u00b7 ")+(!data?window.supraT('Connexion interrompue',"Connection lost"):count||data.queued?title:window.supraT('Aucun traitement',"No active jobs")))
  button.dataset.state=!data?'offline':count?'busy':data.queued?'waiting':'idle'
  const key=JSON.stringify(data)
  if(key===last)return
  last=key
  if(!data||!data.tasks.length){
   list.textContent=data?window.supraT('En ligne · Aucun traitement en cours.',"Online \u00b7 No active jobs."):window.supraT('Connexion interrompue. Nouvelle tentative automatique.',"Connection lost. Retrying automatically.")
   return
  }
  if(!list.children.length)list.replaceChildren()
  const anchors=[...list.children]
  data.tasks.forEach((task,i)=>{
   let a=anchors[i]
   if(!a){
    a=document.createElement('a')
    a.innerHTML='<b></b><span></span><progress></progress>'
    list.append(a)
   }
   a.href=task.path
   a.firstChild.textContent=task.path==='/demo/traitement/'&&!task.waiting?task.title:window.supraLanguage.message(task.title)
   const progress=a.lastChild
   progress.hidden=!task.total
   if(task.total){
    progress.max=task.total
    progress.value=task.done
    progress.setAttribute('aria-label',a.firstChild.textContent)
   }
   a.children[1].textContent=[window.supraLanguage.message(task.phase),task.total?task.done+' / '+task.total:''].filter(Boolean).join(' · ')
  })
  for(const a of anchors.slice(data.tasks.length))a.remove()
 }
 async function refresh(){
  clearTimeout(timer)
  if(document.hidden||busy||document.body.dataset.role!=='admin')return
  busy=true
  try{
   const r=await fetch('/api/activity',{cache:'no-store',signal:AbortSignal.timeout(7000)})
   if(!r.ok)throw Error()
   const data=await r.json()
   if(!Array.isArray(data.tasks))throw Error()
   show(data)
  }catch{show(null)}
  finally{
   busy=false
   timer=setTimeout(refresh,!panel.hidden?2500:button.dataset.state==='busy'?5000:12000)
  }
 }
 function toggle(open){
  panel.hidden=!open
  button.setAttribute('aria-expanded',String(open))
  if(open)refresh()
 }
 button.onclick=()=>toggle(panel.hidden)
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!panel.hidden){toggle(false);button.focus()}
 })
 for(const type of ['click','focusin'])document.addEventListener(type,e=>{
  if(!panel.hidden&&!wrap.contains(e.target))toggle(false)
 })
 document.addEventListener('visibilitychange',refresh)
 refresh()
})

// Shared album playback rules for Library and Home.
function playsFor(album,files){
 const counts=files.map(f=>album.community?.tracks?.[f.recording]?.lb?.plays).filter(n=>n!=null)
 return counts.length?Math.max(...counts):null
}
function albumRun(a,list,start=0){
 // Preserve explicit playback intent even if artists vary across a compilation.
 if(!a.id||!list.length)return list
 const anchor=(list[0].files.find(f=>f.automatic)||list[0].files[0]).id
 const run=list.slice(start).map(item=>({...item,eqAlbum:a.id,eqAnchor:anchor}))
 if(start&&run.length)run[0].skippedAlbumIds=list.slice(0,start).flatMap(t=>t.files.map(f=>f.id))
 return run
}
function albumRows(a){
 const tracks=new Map()
 for(const f of a.files){
  const decision=a.sourceChoices?.[f.id]
  // Never combine distinct editions or conflicting recordings for playback.
  const k=decision?.sources[0]?.fileId||f.row||(f.n?f.disc+'.'+f.n:f.id)
  if(!tracks.has(k))tracks.set(k,[])
  tracks.get(k).push(f)
 }
 return [...tracks.values()].sort((a,b)=>{
  const left=a.find(f=>f.root==='archive')||a[0],right=b.find(f=>f.root==='archive')||b[0]
  return left.disc-right.disc||left.n-right.n
 }).map((files,row)=>{
  files.sort((x,y)=>x.root.localeCompare(y.root))
  const f=files[0],s=Math.round(f.seconds)
  const ids=[...new Set(files.map(x=>x.recording).filter(Boolean))]
  const choice=a.sourceChoices?.[f.id]
  const audio=choice?choice.sources.filter(x=>!x.reason).map(x=>files.find(y=>y.id===x.fileId)).filter(Boolean)
   .map(file=>({...file,automatic:file.id===choice.selectedFileId})):
   files.filter(x=>['FLAC','Opus','MP3'].includes(x.codec))
  const item=audio.length?{title:f.title,artist:a.artist,album:a.album,cover:a.cover,files:audio,plays:playsFor(a,files)}:null
  return {files,f,s,ids,audio,item}
 })
}

// Shared character comparison for import and album metadata.
const titleLevels={
 typo:['Aa',window.supraT('Typographie',"Typography")],
 edit:['±',window.supraT('Modification significative',"Significant change")],
 check:['!',window.supraT('Divergence à vérifier',"Mismatch to check")]
}
const titleSegmenter=Intl.Segmenter&&new Intl.Segmenter('fr',{granularity:'grapheme'})
const titleChars=text=>titleSegmenter?Array.from(titleSegmenter.segment(text),s=>s.segment):Array.from(text)
// Keep the longest common subsequence in reading order. Trim shared ends first.
function commonChars(a,b){
 let left=0,endA=a.length,endB=b.length
 const pairs=[]
 while(left<endA&&left<endB&&a[left]===b[left]){
  pairs.push([left,left])
  left++
 }
 while(endA>left&&endB>left&&a[endA-1]===b[endB-1]){endA--;endB--}
 const n=endA-left,m=endB-left
 if(n&&m&&n*m<=1000000){
  const stride=m+1,grid=new Uint32Array((n+1)*stride)
  for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--){
   const k=i*stride+j
   grid[k]=a[left+i]===b[left+j]?1+grid[k+stride+1]:Math.max(grid[k+stride],grid[k+1])
  }
  let i=0,j=0
  while(i<n&&j<m){
   if(a[left+i]===b[left+j])pairs.push([left+i++,left+j++])
   else if(grid[(i+1)*stride+j]>=grid[i*stride+j+1])i++
   else j++
  }
 }else if(n&&m){
  // Bound memory and work on abnormally long metadata.
  const positions=new Map()
  for(let j=endB-1;j>=left;j--){
   if(!positions.has(b[j]))positions.set(b[j],[])
   positions.get(b[j]).push(j)
  }
  let next=left
  for(let i=left;i<endA;i++){
   const list=positions.get(a[i])
   while(list?.length&&list.at(-1)<next)list.pop()
   if(list?.length){const j=list.pop();pairs.push([i,j]);next=j+1}
  }
 }
 while(endA<a.length)pairs.push([endA++,endB++])
 return pairs
}
function titleDiff(source,proposal){
 const from=String(source??''),to=String(proposal??'')
 const a=from.normalize('NFC'),b=to.normalize('NFC')
 if(a===b)return {source:esc(from),proposal:esc(to)}
 const fold=s=>s.toLowerCase().normalize('NFD').replace(/[\p{M}\p{P}\s]/gu,'')
 const x=titleChars(fold(a)),y=titleChars(fold(b))
 const shared=commonChars(x,y).length
 const level=shared===x.length&&shared===y.length?'typo':2*shared>=.6*(x.length+y.length)?'edit':'check'
 const chars=[titleChars(from),titleChars(to)]
 const pairs=commonChars(...chars.map(line=>line.map(c=>c.normalize('NFC'))))
 function render(side,tag){
  let html='',start=0
  const line=chars[side]
  for(const pair of pairs){
   const index=pair[side]
   if(index>start)html+='<'+tag+'>'+esc(line.slice(start,index).join(''))+'</'+tag+'>'
   html+=esc(line[index])
   start=index+1
  }
  if(start<line.length)html+='<'+tag+'>'+esc(line.slice(start).join(''))+'</'+tag+'>'
  return html
 }
 return {level,source:render(0,'del'),proposal:render(1,'ins')}
}
function titleMarker(level){
 if(!level)return ''
 const [icon,label]=titleLevels[level]
 return '<span class="titleMarker" role="img" aria-label="'+label+'" title="'+label+'">'+icon+'</span>'
}
