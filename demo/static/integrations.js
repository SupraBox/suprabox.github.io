// navigation.js resets the page fragment when it initializes history.
window.supraSettingsAnchor=location.hash
window.addEventListener('supra-ready',()=>{
 if(!integrationsPage)return
 const t=window.supraT,hub=$('integrationHub'),cards=$('hubCards'),search=$('hubSearch'),origin=$('hubOrigin')
 const filters=$('hubFilters'),empty=$('hubEmpty'),result=$('hubResult')
 const states=new Map([
  ['all',t('Tous','All')],['active',t('Actifs','Active')],['available',t('Disponibles','Available')],
  ['disabled',t('Désactivés','Disabled')],['error',t('En erreur','Error')]
 ])
 const badges={active:t('Actif','Active'),disabled:t('Désactivé','Disabled'),available:t('Disponible','Available'),error:t('En erreur','Error')}
 const origins={builtin:t('Intégré','Built-in'),'third-party':t('Tiers','Third-party')}
 const features=new Map([
  ['equalizer',t('Égaliseur','Equalizer')],
  ['charts',t('Classements','Charts')],['search-link',t('Recherche externe','External search')],['metadata',t('Métadonnées','Metadata')],
  ['favorites',t('Favoris','Favorites')],['notifications','Notifications'],['login',t('Connexion','Sign-in')],
  ['groups',t('Groupes','Groups')],['fingerprints',t('Empreintes','Fingerprints')],['import','Import'],
  ['cast',t('Diffusion','Casting')],['play',t('Lecture','Playback')],['analyze',t('Analyse','Analysis')],
  ['reencode',t('Réencodage','Re-encoding')],['organize',t('Rangement','Organization')],['restore',t('Restauration','Restore')],
  ['playlists','Playlists'],['listens',t('Écoutes','Plays')],['lyrics',t('Paroles','Lyrics')],
  ['auth',t('Connexion','Sign-in')],['search',t('Recherche','Search')],['discovery',t('Découverte','Discovery')],
  ['audio','Audio'],['recommendations',t('Suggestions','Recommendations')],['sync',t('Synchronisation','Sync')]
 ])
 const icons={
  storage:'M4 3h16l2 9v8H2v-8zm-2 9h20M6 16h1m4 0h6',
  cast:'M3 9V4h18v15h-7M3 13a7 7 0 0 1 7 7m-7-3a3 3 0 0 1 3 3',
  import:'M12 2v12m-5-5 5 5 5-5M3 14v6h18v-6',
  fingerprints:'M3 11a9 9 0 0 1 18 0M6 16q1-2 1-5a5 5 0 0 1 10 0q0 6-3 10m-3 0q3-5 3-10a2 2 0 0 0-4 0q0 6-3 8m14-5-1 4',
  audio:'M3 13v-2m4 7V6m5 16V2m5 15V7m4 7v-4',
  charts:'M4 20v-7h3v7zm7 0V8h3v12zm7 0V3h3v17z',
  links:'M10 6l2-2a5.7 5.7 0 0 1 8 8l-3 3m-3 3-2 2a5.7 5.7 0 0 1-8-8l3-3m1 7 8-8',
  auth:'M12 2 3 6v5q0 7 9 11 9-4 9-11V6zm-4 9 3 3 5-5',
  metadata:'M3 6l9-4 9 4-9 4zm0 6 9 4 9-4M3 18l9 4 9-4',
  recommendations:'M10 3Q9 11 2 12q7 1 8 9 1-8 8-9-7-1-8-9zm9 0v5m-2.5-2.5h5',
  playlists:'M3 5h15M3 10h10M3 15h6m7 2V9l5 2m-5 6a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  module:'M3 9V4h6a3 3 0 1 0 6 0h5v6a3 3 0 1 0 0 6v5h-6a3 3 0 1 0-6 0H3v-6a3 3 0 1 0 0-6Z'
 }
 function add(parent,tag,text,cls){
  const node=document.createElement(tag)
  if(text)node.textContent=text
  if(cls)node.className=cls
  parent.append(node)
  return node
 }
 const symbols=new Map([['jellyfin','playlists'],['musicbrainz','metadata'],['ollama','recommendations'],['oidc','auth'],
  ['listenbrainz','audio'],['storage','storage'],['lidarr','import'],['dlna','cast'],['equalizer','audio'],['acoustid','fingerprints']])
 function icon(parent,m){
  const kind=m.origin==='third-party'?(m.capabilities.includes('search-link')?'links':'module'):symbols.get(m.id)||'module'
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path')
  svg.setAttribute('viewBox','0 0 24 24')
  svg.setAttribute('aria-hidden','true')
  path.setAttribute('d',icons[kind])
  svg.append(path)
  add(parent,'div','','hubIcon').append(svg)
 }
 // Only link to known UI pages. Refuse protocol-relative, backslash and
 // encoded path tricks, even if a provider supplies its own destination.
 function destination(m){
  const href=m.href
  if(typeof href!=='string'||!/^\/(?!\/)/.test(href)||/[\\\x00-\x1f]/.test(href))return null
  const url=new URL(href,location.origin)
  if(m.origin==='third-party'&&href!=='/demo/settings/?section=extensions')return null
  if(url.origin!==location.origin||!['/demo/settings/','/demo/users/','/demo/storage/','/demo/performance/','/demo/discovery/','/demo/playlists/','/demo/library/','/demo/maintenance/','/demo/traitement/','/demo/dashboard/','/'].includes(url.pathname))return null
  if(url.pathname==='/demo/settings/'&&url.searchParams.get('section')==='integrations'){
   if(!url.hash&&m.id==='jellyfin')url.hash='jellyPanel'
   if(!url.hash)return null
  }
  return url
 }
 function jump(id){
  const target=$(id)
  if(!target||target.closest('[hidden]'))return false
  if(!target.matches('input,button,select,a'))target.tabIndex=-1
  target.focus({preventScroll:true})
  target.scrollIntoView({block:'start'})
  return true
 }
 function action(parent,label,url){
  const link=add(parent,'a',label)
  link.href=url
  if(link.pathname==='/demo/settings/'&&new URL(link.href).searchParams.get('section')==='integrations'&&link.hash){
   link.onclick=e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return
    e.preventDefault()
    if(!jump(link.hash.slice(1)))result.textContent=t('Réglage indisponible. Vérifie la connexion.','Setting unavailable. Check your connection.')
   }
  }
  return link
 }
 const effects={
  equalizer:t('La lecture locale retrouvera le son sans égalisation. Les profils seront conservés.','Local playback will bypass EQ. Saved profiles are kept.'),
  jellyfin:t('Les échanges avec Jellyfin s’arrêtent, y compris les favoris, les écoutes, les playlists et les notifications. La lecture locale reste disponible.','Stops Jellyfin favorites, plays, playlists and notifications. Local playback stays available.'),
  musicbrainz:t('Les recherches d’éditions, la vérification des imports et les retags qui en dépendent seront indisponibles.','Release searches, dependent import checks and retagging will be unavailable.'),
  acoustid:t('Les imports ne transmettront plus d’empreintes à AcoustID. Les comparaisons locales restent possibles.','Imports stop sending fingerprints to AcoustID. Local comparisons remain available.'),
  lidarr:t('Les transferts vers Lidarr seront bloqués. La destination des imports ne change pas.','Transfers to Lidarr will stop. The import destination stays unchanged.'),
  listenbrainz:t('Les classements et les statistiques ListenBrainz ne seront plus actualisés. Les autres fournisseurs restent disponibles.','ListenBrainz charts and statistics stop refreshing. Other providers remain available.'),
  oidc:t('La connexion via Authelia sera coupée. Vérifie que tu peux ouvrir une session administrateur locale.','Authelia sign-in will stop. Check that you can sign in as a local administrator.'),
  dlna:t('Les sessions de diffusion seront révoquées. Un appareil peut terminer la lecture de son tampon.','Casting sessions will be revoked. Devices may finish playing buffered audio.'),
  ollama:t('Les comparaisons seront interrompues. Les suggestions locales restent disponibles sans modèle.','Model comparisons will stop. Local suggestions remain available without a model.')
 }
 function confirmSwitch(m,on){
  const dialog=add(hub,'dialog','','hubConfirm')
  const verb=on?t('Activer','Enable'):t('Désactiver','Disable')
  add(dialog,'h2',verb+' '+m.name+' ?').id='hubConfirmTitle'
  dialog.setAttribute('aria-labelledby','hubConfirmTitle')
  add(dialog,'p',on&&m.id==='equalizer'?t('Le bouton EQ sera disponible dans le lecteur. Chaque utilisateur peut activer le son égalisé sur son appareil.','The EQ button will appear in the player. Each listener can enable EQ on their device.'):on?t('Le service pourra contacter ses destinations et reprendre les tâches configurées.','The service can contact its destinations and resume configured tasks.'):effects[m.id]||t('Le fournisseur ne sera plus utilisé.','The provider will no longer be used.'))
  add(dialog,'p',t('Les réglages et les identifiants sont conservés.','Settings and credentials are retained.'))
  const buttons=add(dialog,'footer')
  const cancel=add(buttons,'button',t('Annuler','Cancel'))
  cancel.autofocus=true
  cancel.onclick=()=>dialog.close()
  add(buttons,'button',verb,'primary').onclick=()=>dialog.close('yes')
  return new Promise(resolve=>{
   dialog.onclose=()=>{dialog.remove();resolve(dialog.returnValue==='yes')}
   dialog.showModal()
  })
 }
 let savingModule=false
 async function changeModule(m,button){
  if(savingModule)return
  savingModule=true
  const on=!m.allowed,external=m.origin==='third-party'
  try{
   let path='/admin/integrations/toggle',body={id:m.id,enabled:on,confirmed:true}
   if(external){
    path='/admin/extensions'
    const response=await fetch(path,{cache:'no-store'})
    if(!response.ok)throw Error()
    const item=(await response.json()).extensions.find(x=>'external:'+x.id===m.id)
    if(!item||item.enabled!==m.allowed)throw Error()
    const {id,url,version,enabled,hours}=item
    body={id,action:'configure',enabled:on,hours,expected:{url,version,enabled,hours}}
    if(on){
     if(!await window.reviewExternalModule(body,item))return
     body.thirdPartyAcknowledged=true
    }
   }
   if((!external||!on)&&!await confirmSwitch(m,on))return
   button.disabled=true
   const response=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json','X-SupraBox':(await supraSession).csrf},body:JSON.stringify(body)})
   if(!response.ok){
    if(m.id==='oidc'&&response.status===409){
     result.textContent=on?t('Vérifie la configuration Authelia et la connexion HTTPS dans Utilisateurs et accès.','Check Authelia configuration and HTTPS in Users and access.'):t('Ouvre une session administrateur locale via /login?local=1 et désactive Authelia depuis cette session.','Sign in as a local administrator via /login?local=1 and disable Authelia from that session.')
     return
    }
    throw Error()
   }
   if(!external){
    window.supraModules[m.id]=on
    document.documentElement.dataset.modulesOff=Object.keys(window.supraModules).filter(k=>!window.supraModules[k]).join(' ')
    if(window.parent!==window&&window.parent.supraModules)window.parent.supraModules[m.id]=on
    if(m.id==='equalizer')window.parent.document.dispatchEvent(new CustomEvent('supra-eq-module',{detail:on}))
   }
   await load()
   const replacement=[...cards.querySelectorAll('[role=switch]')].find(x=>x.dataset.key===m.id)
   ;(replacement||search).focus({preventScroll:true})
  }catch{
   result.textContent=t('Modification impossible. Actualise la page et vérifie tes accès.','Could not save. Refresh the page and check your access.')
  }finally{button.disabled=false;savingModule=false}
 }
 function card(m){
  const row=add(cards,'article'),top=add(row,'div','','hubTop')
  icon(top,m)
  const badge=add(top,'span',badges[m.status],'hubState')
  badge.dataset.state=m.status
  const title=add(row,'div','','hubName')
  add(title,'h3',m.name)
  add(title,'span',m.id==='storage'?t('Essentiel','Essential'):origins[m.origin],m.origin==='third-party'?'hubThird':'')
  add(row,'p',m.description[document.documentElement.lang]||m.description.fr||m.description.en)
  const tags=add(row,'div','','hubTags')
  for(const key of new Set(m.capabilities))add(tags,'span',features.get(key)||key)
  const footer=add(row,'div','','hubFoot')
  const url=destination(m)
  if(m.allowed===false&&['jellyfin','ollama','acoustid','listenbrainz'].includes(m.id)){
   add(footer,'span',t('Réactiver pour configurer','Enable to configure'),'hubUnavailable')
  }else if(url){
   const label=m.origin==='third-party'?t('Gérer les extensions','Manage extensions'):m.status==='error'?t('Vérifier','Review'):m.status==='available'?t('Configurer','Set up'):t('Réglages','Settings')
   const a=action(footer,label,url)
   a.setAttribute('aria-label',label+' · '+m.name+' · '+origins[m.origin])
   add(a,'span','→').setAttribute('aria-hidden','true')
  }else if(m.id==='equalizer')add(footer,'span',t('Réglages dans le lecteur','Settings in the player'))
  else add(footer,'span',t('Aucun réglage direct','No direct settings'),'hubUnavailable')
  if(typeof m.allowed==='boolean'&&m.id!=='storage'&&(url||m.id==='equalizer')){
   const b=add(footer,'button','','hubToggle')
   b.type='button'
   b.dataset.key=m.id
   b.setAttribute('role','switch')
   b.setAttribute('aria-checked',String(m.allowed))
   b.setAttribute('aria-label',t('Autoriser ','Allow ')+m.name+' · '+origins[m.origin])
   b.title=(m.allowed?t('Désactiver ','Disable '):t('Activer ','Enable '))+m.name
   b.onclick=()=>changeModule(m,b)
  }
 }
 let generation=0
 let data=[],state='all',ready=false
 const normalize=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
 function message(text,label,handler){
  empty.hidden=false
  empty.querySelector('p').textContent=text
  const b=empty.querySelector('button')
  b.hidden=!label
  b.textContent=label||''
  b.onclick=handler
 }
 function render(){
  if(!ready)return
  const term=normalize(search.value.trim())
  const matches=data.filter(m=>(!origin.value||origin.value===(m.id==="storage"?"essential":m.origin))&&
   normalize([m.name,m.id,m.description[document.documentElement.lang],...m.capabilities.map(k=>features.get(k)||k)].join(' ')).includes(term))
  for(const b of filters.children){
   b.setAttribute('aria-pressed',String(b.value===state))
   b.lastChild.textContent=b.value==='all'?matches.length:matches.filter(m=>m.status===b.value).length
  }
  const visible=matches.filter(m=>state==='all'||m.status===state)
  cards.replaceChildren()
  visible.forEach(card)
  empty.hidden=true
  result.textContent=visible.length+' / '+data.length+t(' modules affichés',' modules shown')
  if(!data.length)message(t('Aucun module disponible.','No modules available.'),t('Actualiser','Refresh'),load)
  else if(!visible.length)message(t('Aucun module ne correspond à ces filtres.','No modules match these filters.'),t('Effacer les filtres','Clear filters'),()=>{
   search.value=origin.value=''
   state='all'
   render()
   search.focus()
  })
 }
 async function load(){
  const requestId=++generation
  ready=false
  empty.hidden=true
  result.textContent=t('Chargement des intégrations…','Loading integrations…')
  cards.setAttribute('aria-busy','true')
  try{
   const r=await fetch('/admin/integrations',{cache:'no-store',signal:AbortSignal.timeout(10000)})
   if(!r.ok)throw Error()
   const {modules,switches={}}=await r.json()
   if(requestId!==generation)return
   if(!Array.isArray(modules)||!modules.every(m=>m&&typeof m.id==='string'&&typeof m.name==='string'&&
    Object.hasOwn(origins,m.origin)&&states.has(m.status)&&m.status!=='all'&&typeof m.description?.fr==='string'&&typeof m.description.en==='string'&&
    Array.isArray(m.capabilities)&&m.capabilities.every(c=>typeof c==='string')))throw Error()
   data=modules.map(m=>{
    m={...m,allowed:switches[m.id]}
    if(m.origin==='builtin'&&m.id==='equalizer')return {...m,name:t('Égaliseur','Equalizer')}
    if(m.id.startsWith('external:'))return {...m,origin:'third-party'}
    if(m.origin==='builtin'&&m.id==='storage')return {...m,name:t('Stockage local','Local storage')}
    return m
   })
   ready=true
   render()
  }catch{
   if(requestId!==generation)return
   cards.replaceChildren()
   result.textContent=t('Catalogue indisponible','Catalog unavailable')
   message(t('Les réglages restent accessibles ci-dessous.','Settings are still available below.'),t('Réessayer','Retry'),load)
  }finally{if(requestId===generation)cards.setAttribute('aria-busy','false')}
 }
 window.addEventListener('supra-integrations-changed',load)
 hub.hidden=false
 const hero=document.querySelector('.hero')
 action(hero,t('Gérer les extensions →','Manage extensions →'),'/demo/settings/?section=extensions').className='hubManage'
 filters.setAttribute('aria-label',t('Filtrer par état','Filter by status'))
 for(const [key,name] of states){
  const b=add(filters,'button',name)
  b.type='button'
  b.value=key
  b.setAttribute('aria-pressed',String(key===state))
  b.setAttribute('aria-controls','hubCards')
  add(b,'span')
  b.onclick=()=>{state=key;render()}
 }
 search.placeholder=t('Rechercher un module','Search modules')
 search.setAttribute('aria-label',search.placeholder)
 search.oninput=render
 origin.setAttribute('aria-label',t('Origine du module','Module origin'))
 origin.add(new Option(t('Origine','Origin'),''))
 origin.add(new Option(t('Essentiel','Essential'),'essential'))
 for(const [key,label] of Object.entries(origins))origin.add(new Option(label,key))
 origin.onchange=render
 const links=$('hubLinks')
 add(links,'h2',t('Accès direct','Quick access'))
 for(const [key,label] of [['transportPanel','HTTPS & proxy'],['jellyPanel','Jellyfin'],['quickConnect','Quick Connect']]){
  action(links,label,'/demo/settings/?section=integrations#'+key)
 }
 window.addEventListener('hashchange',()=>jump(location.hash.slice(1)))
 const hash=window.supraSettingsAnchor.slice(1)
 if(hash){
  const restore=()=>{
   if(!ready&&cards.getAttribute('aria-busy')!=='false')return
   if(jump(hash)||!$(hash))observer.disconnect()
  }
  const observer=new MutationObserver(restore)
  observer.observe($('overview'),{attributes:true,attributeFilter:['hidden','aria-busy'],subtree:true})
  restore()
 }
 load()
},{once:true})

// Service credentials are exchanged directly by the external application.
window.addEventListener('supra-ready',()=>{
 if(!integrationsPage)return
 const t=window.supraT
 const box=document.createElement('details')
 box.id='serviceAccess'
 box.className='box'
 box.innerHTML=`<summary>${t('Accès API en lecture seule','Read-only API access')}</summary>
 <p>${t('Autorise un service à lire les statistiques ou le catalogue partagé pendant 90 jours. Aucun fichier audio ni profil privé.','Allow a service to read statistics or the shared catalog for 90 days. No audio files or private profiles.')}</p>
 <div role="status"></div><div class="grants"></div>
 <form hidden><input required maxlength="48" placeholder="${t('Nom du service','Service name')}" aria-label="${t('Nom du service','Service name')}">
 <select aria-label="${t('Autorisation','Permission')}"><option value="stats">${t('Statistiques','Statistics')}</option><option value="catalog">${t('Statistiques et albums','Statistics and albums')}</option></select>
 <button>${t('Créer un code','Create code')}</button></form>
 <p hidden></p>`
 document.getElementById('integrationHub').append(box)
 const form=box.querySelector('form'),list=box.querySelector('.grants'),notice=box.querySelector('[role=status]'),secret=box.lastElementChild
 let timeout,generation=0
 function clear(){secret.hidden=true;secret.textContent='';clearTimeout(timeout)}
 async function update(body){
  const seq=++generation
  clear()
  form.hidden=true
  notice.textContent=''
  list.replaceChildren()
  try{
   const call=async options=>{
    const r=await fetch('/admin/service-access',options)
    if(!r.ok)throw Error()
    return r.status===204?null:r.json()
   }
   const data=body&&await call({method:'POST',headers:{'Content-Type':'application/json','X-SupraBox':(await supraSession).csrf},body:JSON.stringify(body)})
   const state=await call({cache:'no-store'})
   if(seq!==generation||!box.open)return
   if(!state.secure)notice.textContent=t('Ouvre SupraBox en HTTPS pour créer un code.','Open SupraBox over HTTPS to create a code.')
   form.hidden=!state.secure
   for(const item of [...state.grants,...state.pending]){
    const row=document.createElement('p'),remove=document.createElement('button')
    const scope=item.scope==='stats'?t('Statistiques','Statistics'):t('Statistiques et albums','Statistics and albums')
    row.textContent=[item.label,scope,state.pending.includes(item)?t('En attente','Pending'):t('Actif','Active'),new Date(item.expires*1000).toLocaleString()].join(' · ')
    remove.type='button'
    remove.textContent=t('Révoquer','Revoke')
    remove.onclick=()=>update({action:'revoke',id:item.id})
    row.append(remove);list.append(row)
   }
   if(data?.code&&state.pending.some(x=>x.id===data.id)){
    form.reset()
    secret.textContent=t('Code à usage unique, valable 5 minutes','One-time code valid for 5 minutes')+' · '
    const code=document.createElement('code')
    code.textContent=data.code;secret.append(code);secret.hidden=false
    timeout=setTimeout(()=>{clear();if(box.open)update()},300000)
   }
  }catch{if(seq===generation)notice.textContent=t('Accès indisponible. Rouvre le panneau pour vérifier.','Unavailable. Reopen this panel to check.')}
 }
 box.ontoggle=()=>{if(box.open)update();else{generation++;clear()}}
 form.onsubmit=e=>{e.preventDefault();update({action:'pair',label:form.querySelector('input').value.trim(),scope:form.querySelector('select').value})}
 window.addEventListener('pagehide',clear)
},{once:true})
