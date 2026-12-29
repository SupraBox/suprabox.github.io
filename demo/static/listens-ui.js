;(()=>{
 const t=window.supraT
 const el=id=>document.getElementById('listen'+id)
 const panel=document.getElementById('listens')
 const services=[...panel.querySelectorAll('[data-service]')]
 const base='/api/listens'
 let account,csrf,busy=false,events=[],shown=0,targets={}
 const duration=ms=>Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')
 const date=new Intl.DateTimeFormat(window.supraT('fr-FR','en-US'),{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
 async function api(url,body){
  const res=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(60000),
   ...(body?{method:'POST',body:JSON.stringify(body),headers:{'Content-Type':'application/json','X-SupraBox':csrf}}:{})})
  if(!res.ok)throw Error([401,403].includes(res.status)?window.supraT('Session modifiée. Recharge la page.','Session changed. Reload the page.'):
   res.status===409?window.supraT('Vérifie la connexion du compte puis réessaie.','Check the account connection and try again.'):window.supraT('Service indisponible. Réessaie dans un instant.','Service unavailable. Try again shortly.'))
  return res.status===204?null:res.json()
 }
 const tabs=[...panel.querySelectorAll('[data-tab]')]
 function select(tab){
  if(!tabs.some(b=>b.dataset.tab===tab))tab='history'
  for(const button of tabs){
   button.classList.toggle('active',button.dataset.tab===tab)
   button.setAttribute('aria-pressed',String(button.dataset.tab===tab))
  }
  for(const sheet of panel.querySelectorAll('[data-panel]'))sheet.hidden=sheet.dataset.panel!==tab
  const url=new URL(location.href)
  url.searchParams.set('tab',tab)
  history.replaceState(history.state,'',url)
  if(parent!==window&&parent.location.pathname==='/demo/account/')parent.history.replaceState(parent.history.state,'',url)
 }
 tabs.forEach(b=>b.onclick=()=>select(b.dataset.tab))
 select(new URL(location.href).searchParams.get('tab'))
 el('Profile').onclick=()=>document.querySelector('.accountToggle')?.click()
 el('Devices').hidden=!parent.openBrowserRemote
 el('Devices').onclick=()=>parent.openBrowserRemote()
 const node=(name,txt)=>{
  const element=document.createElement(name)
  element.textContent=txt||''
  return element
 }
 function stats(summary){
  const area=el('Stats')
  area.replaceChildren()
  if(!summary?.playedMs){
   area.append(node('p',t('Tes statistiques apparaîtront après tes premières écoutes enregistrées.','Your statistics will appear after your first saved plays.')))
   return
  }
  const metrics=node('div'),minutes=Math.floor(summary.playedMs/60000)
  metrics.className='listenMetrics'
  for(const [name,value] of [[t('Temps d’écoute','Listening time'),Math.floor(minutes/60)+' h '+String(minutes%60).padStart(2,'0')+' min'],[t('Écoutes comptabilisées','Counted plays'),summary.plays.toLocaleString(document.documentElement.lang)]]){
   const tile=node('div')
   tile.append(node('span',name),node('strong',value))
   metrics.append(tile)
  }
  area.append(metrics)
  for(const [key,title] of [['artists',t('Artistes','Artists')],['albums','Albums'],['genres','Genres']]){
   const card=node('section'),items=summary[key]||[]
   card.append(node('h2',title))
   if(!items.length)card.append(node('p',t('Aucune donnée disponible','No data available')))
   for(const item of items){
    const row=node('div'),bar=node('i')
    bar.style.width=Math.max(1,100*item.plays/items[0].plays)+'%'
    row.append(node('span',item.name),node('b',String(item.plays)),bar)
    card.append(row)
   }
   area.append(card)
  }
  area.append(node('p',t('Tout ton historique SupraBox. Les classements utilisent les titres encore identifiés dans ta bibliothèque.','Your entire SupraBox history. Rankings include tracks still identified in your library.')))
 }
 function more(){
  for(const event of events.slice(shown,shown+10)){
   const row=node('li'),text=window.listenTrack(event)
   const info=document.createElement('p'),time=document.createElement('time')
   const album=node('span',event.album)
   const reason=event.qualified?window.supraT('Écoute comptabilisée','Play counted'):event.reason==='skip'?window.supraT('Titre passé','Track skipped'):window.supraT('Écoute partielle','Partial play')
   info.textContent=event.qualified?duration(event.playedMs):reason+' · '+duration(event.playedMs)
   info.title=reason+' · '+duration(event.playedMs)+' / '+duration(event.durationMs)
   const delivery={
    sent:window.supraT('Écoute envoyée à Jellyfin','Play sent to Jellyfin'),
    reported:window.supraT('Session transmise à Jellyfin','Session reported to Jellyfin'),
    pending:window.supraT('En attente de connexion ou de synchronisation','Waiting for connection or sync'),
    conflict:window.supraT('Durée ou identifiants MusicBrainz différents dans Jellyfin. Vérifie l’édition et actualise la bibliothèque Jellyfin.','Jellyfin duration or MusicBrainz IDs differ. Check the release and refresh the Jellyfin library.'),
    unavailable:window.supraT('Fichier modifié ou correspondance Jellyfin absente ou ambiguë','File changed or Jellyfin match missing or ambiguous'),
    uncertain:window.supraT('Envoi non confirmé, sans nouvel essai pour éviter un doublon','Unconfirmed submission, no retry to avoid duplicates')
   }[event.delivery]
   if(delivery){
    const sent=['sent','reported'].includes(event.delivery)
    const details=node('span',sent?'✓ Jellyfin':delivery)
    details.title=delivery
    details.setAttribute('aria-label',delivery)
    details.className='delivery '+event.delivery
    info.append(details)
   }
   time.textContent=date.format(event.startedAt*1000)
   row.append(text,album,info,time)
   el('Rows').append(row)
   shown++
  }
  el('More').hidden=shown>=events.length
 }
 function render(data,session){
  const {enabled,links,outbox}=data
  targets=links
  const jf=links.jellyfin
  el('Owner').textContent=session.user.username
  el('Avatar').textContent=Array.from(session.user.username)[0]?.toUpperCase()||'♪'
  el('Jelly').hidden=window.supraModules?.jellyfin===false
  stats(data.stats)
  el('JF').textContent=jf.target?window.supraT('Connecté · ','Connected · ')+(jf.name||'Jellyfin'):window.supraT('Aucun profil connecté','No profile connected')
  el('Connect').hidden=window.supraModules?.playlists===false||!!jf.target
  el('DisconnectJF').hidden=window.supraModules?.playlists===false||!jf.target
  const suspended=[]
  for(const box of services){
   const service=box.dataset.service
   if(service==='live'){
    box.checked=!!data.live
    box.disabled=!box.checked&&!(enabled.history&&enabled.jellyfin&&jf.active)
    continue
   }
   box.checked=enabled[service]
   box.disabled=service!=='history'&&!box.checked&&(!enabled.history||!links[service].target)
   if(service!=='history'&&box.checked&&!links[service].active)suspended.push('Jellyfin')
  }
  el('Hint').textContent=suspended.length?window.supraT('Envoi suspendu pour ','Submissions paused for ')+suspended.join(window.supraT(' et ',' and '))+window.supraT('. Reconnecte le compte autorisé ou décoche puis autorise le nouveau compte.','. Reconnect the authorized account or uncheck the option and authorize the new account.'):
   data.live?window.supraT('Lecture en direct activée. Jellyfin décide du comptage.','Live playback enabled. Jellyfin determines play counts.'):
   enabled.history?window.supraT('Pour les titres de plus de 30 secondes, la moitié du morceau ou quatre minutes suffisent. Seules les nouvelles écoutes sont envoyées.','For tracks over 30 seconds, listening to half the track or four minutes is enough. Only new plays are submitted.'):
   t('Active ton historique privé pour pouvoir déclarer tes écoutes à Jellyfin.','Enable private history to report your plays to Jellyfin.')
  el('Hint').hidden=el('Jelly').hidden
  el('Queue').hidden=el('Jelly').hidden
  el('Queue').textContent=[['conflict',window.supraT('Correspondances à vérifier','Matches to review')],['reported',window.supraT('Sessions transmises','Sessions reported')],['pending',window.supraT('En attente','Pending')],['sent',window.supraT('Envoyées','Sent')],['unavailable',window.supraT('Indisponibles','Unavailable')],['uncertain',window.supraT('Incertaines, sans nouvel essai automatique','Unconfirmed, no automatic retry')]]
    .filter(([key])=>outbox[key]).map(([key,title])=>title+' · '+outbox[key]).join('   /   ')
  el('Flush').hidden=el('Jelly').hidden||!outbox.pending||!Object.values(links).some(link=>link.active)
  events=data.events
  shown=0
  el('Rows').replaceChildren()
  el('Empty').textContent=events.length?'':enabled.history?window.supraT('Aucune lecture enregistrée pour le moment.','No plays recorded yet.'):window.supraT('Historique désactivé.','History disabled.')
  if(!enabled.history){
   const link=node('button',t('Activer dans Synchronisation','Enable in Sync'))
   link.onclick=()=>select('sync')
   el('Empty').append(' ',link)
  }
  more()
  el('Body').hidden=false
 }
 async function run(action){
  if(busy)return
  busy=true
  panel.setAttribute('aria-busy','true')
  el('Body').inert=true
  el('Reload').disabled=true
  el('Message').textContent=window.supraT('Actualisation…','Refreshing…')
  try{
   const session=await api('/auth/session')
   if(!session.user||!session.csrf||(account&&account!==session.user.id))throw Error(window.supraT('Compte modifié. Recharge la page.','Account changed. Reload the page.'))
   account=session.user.id
   csrf=session.csrf
   let message=''
   if(action){
    try{message=await action()}
    catch(error){message=error.name==='Error'?error.message:window.supraT('Action interrompue. Vérifie le résultat.','Action interrupted. Check the result.')}
   }
   const data=await api(base+'?connections=1&stats=1')
   const check=await api('/auth/session')
   if(check.user?.id!==account||check.csrf!==csrf)throw Error(window.supraT('Session modifiée. Recharge la page.','Session changed. Reload the page.'))
   render(data,session)
   el('Message').textContent=message||''
  }catch(error){
   el('Body').hidden=true
   el('Owner').textContent=el('Avatar').textContent=''
   el('Rows').replaceChildren()
   el('Stats').replaceChildren()
   events=[]
   el('Message').textContent=error.name==='Error'?error.message:window.supraT('Impossible de joindre SupraBox. Actualise pour réessayer.','Cannot reach SupraBox. Refresh to try again.')
  }finally{
   busy=false
   el('Body').inert=false
   el('Reload').disabled=false
   panel.removeAttribute('aria-busy')
  }
 }
 for(const box of services)box.onchange=()=>{
  const service=box.dataset.service,enabled=box.checked
  box.checked=!enabled
  if(!enabled&&!confirm(service==='history'?'Masquer ton historique et annuler les envois en attente vers Jellyfin ?':window.supraT('Révoquer cet accord et annuler les envois en attente pour ce service ?','Withdraw consent and cancel pending submissions to this service?')))return
  run(async()=>{
   await api(base+'/consent',{service,enabled,target:targets[service==='live'?'jellyfin':service]?.target})
   return enabled?window.supraT('Accord enregistré.','Consent saved.'):window.supraT('Accord retiré.','Consent withdrawn.')
  })
 }
 el('DisconnectJF').onclick=()=>{
  if(!confirm(window.supraT('Déconnecter Jellyfin de ce navigateur et annuler les déclarations Jellyfin en attente ?','Disconnect Jellyfin from this browser and cancel pending Jellyfin submissions?')))return
  run(async()=>{
   await api(base+'/consent',{service:'jellyfin',enabled:false})
   await api('/api/playlists/session/logout',{})
   location.reload()
  })
 }
 el('Flush').onclick=()=>run(async()=>{
  const result=await api(base+'/flush',{})
  return result.sent+window.supraT(' envoi(s) confirmé(s).',' submission(s) confirmed.')
 })
 el('Clear').onclick=()=>{
  if(confirm(window.supraT('Supprimer tout ton historique local et les envois en attente ? Les accords et les écoutes déjà envoyées sont conservés.','Delete all local listening history and pending submissions? Permissions and plays already submitted will be kept.')))
   run(async()=>{await api(base+'/clear',{confirm:true});return window.supraT('Historique effacé.','History cleared.')})
 }
 el('Reload').onclick=()=>run()
 el('More').onclick=more
 run()
})()
