;(()=>{
 if(window.supraModules?.playlists===false)return
 const uiText=window.supraT||(fr=>fr)
 const jellyEnabled=window.supraModules?.jellyfin!==false
 if(!jellyEnabled){
  document.getElementById('plSession').hidden=true
  document.querySelector('.plLocal').textContent=uiText('Retrouve ta playlist dans Mes playlists.','Find your playlist in My playlists.')
 }
 // Translate only known API messages, never device names or music metadata.
 const messages={
  'Vérifie les playlists privées dans Paramètres → Jellyfin pour cette version du serveur.':'Check private playlists in Settings → Jellyfin for this server version.',
  'Connecte ton compte Jellyfin avec Quick Connect.':'Connect your Jellyfin account using Quick Connect.',
  'Choisis ta bibliothèque ou ton propre profil et vérifie ta liaison Jellyfin.':'Choose your library or your own profile and check your Jellyfin link.',
  'Ce nom existe déjà dans Jellyfin. Renomme ta playlist SupraBox avant de réessayer.':'This name already exists in Jellyfin. Rename your SupraBox playlist and try again.',
  'Création non confirmée. Vérifie la liaison dans la synchronisation manuelle avant de réessayer.':'Creation unconfirmed. Verify the link in manual sync before retrying.',
  'Certaines pistes sont absentes, ambiguës ou en double. Vérifie la simulation Jellyfin.':'Some tracks are missing, ambiguous or duplicated. Review the Jellyfin preview.',
  'La playlist a changé. Compare les versions dans la synchronisation manuelle.':'The playlist has changed. Compare versions in manual sync.',
  'La sélection a changé. Rouvre ta playlist.':'The selection has changed. Reopen your playlist.',
  'Impossible de vérifier la playlist privée Jellyfin. Vérifie la connexion et les droits.':'Could not verify the private Jellyfin playlist. Check the connection and permissions.',
  'Connexion Jellyfin indisponible. Réessaie plus tard.':'Jellyfin connection unavailable. Try again later.',
  'Quick Connect nécessite HTTPS. Pour un réseau de confiance, consulte Paramètres → Quick Connect.':'Quick Connect requires HTTPS. For trusted networks, see Settings → Quick Connect.',
  'Code expiré ou refusé par Jellyfin. Demande un nouveau code.':'Code expired or rejected by Jellyfin. Request a new code.',
  'Aucun profil Jellyfin autorisé dans les paramètres.':'No Jellyfin profiles authorized in settings.',
  'Les deux adresses Jellyfin ne correspondent pas au même serveur.':'The two Jellyfin addresses point to different servers.',
  'Quick Connect est désactivé sur Jellyfin.':'Quick Connect is disabled on Jellyfin.',
  'Trop de connexions en cours. Réessaie plus tard.':'Too many active connections. Try again later.',
  'Ce profil Jellyfin n’est pas autorisé.':'This Jellyfin profile is not authorized.',
  'Serveur différent. Dissocie Jellyfin avant de changer de serveur.':'Different server. Unlink Jellyfin before changing servers.',
  'Connexion expirée.':'Connection expired.',
  'Le serveur Jellyfin a changé.':'The Jellyfin server has changed.',
  'Dissocie d’abord la connexion enregistrée.':'Unlink the saved connection first.',
  'En attente de validation dans Jellyfin.':'Awaiting approval in Jellyfin.',
  'Session introuvable. Vérifie les cookies et l’adresse de SupraBox puis demande un nouveau code.':'Session not found. Check cookies and the SupraBox address, then request a new code.',
  'Jellyfin est temporairement indisponible. Réessaie avec « Revérifier ».':'Jellyfin is temporarily unavailable. Choose “Check again” to retry.',
  'Déconnexion locale effectuée. Vérifie les appareils dans Jellyfin.':'Signed out locally. Check devices in Jellyfin.'
 }
 const messageFor=text=>Object.hasOwn(messages,text)?uiText(text,messages[text]):text
 const $=id=>document.getElementById(id)
 let csrf,catalog,current,busy=false,saved=false
 let generation=0,entry=new URLSearchParams(location.search)
 const connectOnly=entry.get('connect')==='1'
 const syncUrl='/demo/account/?tab=sync'+(window!==parent?'&embedded=1':'')
 let excluded=[],pinned=[],examples=[]
 function add(parent,tag,text,cls){
  const node=document.createElement(tag)
  if(cls)node.className=cls
  node.textContent=text
  parent.append(node)
  return node
 }
 function button(parent,text,action,label){
  const b=add(parent,'button',text)
  b.type='button'
  if(label)b.setAttribute('aria-label',label)
  b.onclick=action
  return b
 }
 async function api(path,body){
  const res=await fetch('/api/playlists'+path,body?{method:'POST',headers:{'X-SupraBox':csrf,'Content-Type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store',signal:path==='/session'?AbortSignal.timeout(6000):undefined})
  if(res.status===204||res.status===202&&path==='/audio')return {}
  const result=await res.json().catch(()=>null)
  if(path.startsWith('/session')&&result?.reason)result.reason=messageFor(result.reason)
  if(!res.ok||!result||result.error)throw Error(messageFor(result?.error)||uiText('Réponse indisponible. Réessaie après actualisation.','Response unavailable. Refresh and try again.'))
  if(!jellyEnabled&&path===''){
   result.profiles=result.profiles.filter(p=>p.id==='local')
   result.drafts=result.drafts.filter(d=>d.profileIds.every(id=>id==='local'))
  }
  const now=Number(res.headers.get('X-SupraBox-Time'))
  if(path.startsWith('/session')&&now&&result.expiresAt)
   result.expiresAt=Date.now()/1000+Math.max(0,result.expiresAt-now)
  return result
 }
 async function run(task){
  if(busy)return
  busy=true
  const origin=document.activeElement
  const area=document.querySelector('.composer')
  area.inert=true
  area.setAttribute('aria-busy','true')
  feedback('')
  $('live').textContent=uiText('En cours…','Working…')
  try{await task()}catch(e){
   if(!catalog)$('notice').textContent=uiText('Recharge la page pour réessayer.','Reload the page to try again.')
   feedback(e.message)
  }finally{
   area.inert=false
   if(origin?.isConnected)origin.focus({preventScroll:true})
   area.removeAttribute('aria-busy')
   busy=false
   $('live').textContent=''
  }
 }
 const profiles=()=>[...$('participants').querySelectorAll('input:checked')].map(e=>e.value)
 const ref=()=>({draftId:current.draftId,revision:current.revision})
 // Preview responses do not always include the requested length.
 const requests=new WeakMap()
 const choices=()=>({name:$('intent').value,profileIds:profiles(),count:+$('amount').value,excluded,pinned,examples})
 const ids=()=>current.tracks.map(t=>t.fileId)
 const toggle=(list,id)=>list.includes(id)?list.filter(x=>x!==id):[...list,id]
 function cancelAI(){
  generation++
  $('aiStatus').textContent=''
  $('interpret').disabled=false
 }
 function clear(){
  cancelAI()
  current=null
  $('drafts').querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false')
  original=null
  excluded=[];pinned=[];examples=[]
  $('playlist').replaceChildren()
  $('plCriteria').hidden=true
  $('plCriteria').replaceChildren()
  $('heading').textContent=uiText('Ta sélection','Your selection')
  $('notice').textContent=uiText('Choisis une ambiance et au moins un profil.','Choose a mood and at least one profile.')
  $('generate').disabled=!profiles().length||!$('intent').value
 }
 let suggestionRequest=0
 function hint(message){
  const node=$('intentHint')
  if(node)node.textContent=message
 }
 function describe(){
  const count=Number($('intent').selectedOptions[0]?.dataset.count)
  if(count)hint(count===1?uiText('1 titre compatible dans ta bibliothèque.','1 matching track in your library.'):count+uiText(' titres compatibles dans ta bibliothèque.',' matching tracks in your library.'))
 }
 const refreshingProfiles=new Map()
 async function refreshSuggestions(preferred=current?.name||'',retried=false){
  if(!catalog.adaptive)return
  cancelAI()
  const ticket=++suggestionRequest,profileIds=profiles(),select=$('intent')
  select.replaceChildren()
  select.disabled=true
  $('generate').disabled=true
  if(!profileIds.length)return hint(uiText('Choisis un profil pour voir les ambiances disponibles.','Choose a profile to see available moods.'))
  hint(uiText('Recherche des ambiances dans ta bibliothèque…','Finding moods in your library…'))
  try{
   const {suggestions}=await api('/suggestions',{profileIds})
   if(ticket!==suggestionRequest)return
   for(const {name,count} of suggestions){
    const option=new Option(name,name)
    option.dataset.count=count
    select.add(option)
   }
   if(preferred&&current?.name===preferred&&!suggestions.some(s=>s.name===preferred))
    select.add(new Option(preferred,preferred))
   if(!select.options.length)return hint(uiText('Aucun titre disponible pour ce profil. Vérifie la bibliothèque et les accès.','No tracks available for this profile. Check the library and permissions.'))
   if(preferred&&[...select.options].some(o=>o.value===preferred))select.value=preferred
   select.disabled=false
   $('generate').disabled=false
   hint(uiText('Ambiance de la playlist enregistrée.','Mood from saved playlist.'))
   describe()
   if(entry){
    const params=entry
    entry=null
    if(!params.has('intent'))return
    if(params.get('profile')!==profileIds[0])return hint(uiText('Ce profil est déconnecté. Choisis une autre sélection.','This profile is disconnected. Choose another selection.'))
    const name=params.get('intent')
    if(!suggestions.some(s=>s.name===name))return hint(uiText('Cette ambiance a changé. Choisis une autre sélection.','This mood has changed. Choose another selection.'))
    select.value=name
    describe()
    const active=generation
    let extra={}
    if(params.get('ai')==='1'&&catalog.aiEnabled){
     const home=await api('/home').catch(()=>null)
     const pick=home?.profileId===profileIds[0]&&home.suggestions.find(s=>s.name===name)
     if(pick?.title)extra={title:pick.title,description:pick.description||''}
    }
    if(active===generation&&ticket===suggestionRequest&&!current)preview(extra)
   }
  }catch(e){
   if(ticket!==suggestionRequest)return
   hint(e.message)
   if(e.message.includes('Actualise les écoutes du profil')&&profileIds.length===1&&profileIds[0]!=='local'){
    const node=$('intentHint')
    const id=profileIds[0]
    const retry=()=>{
     if(ticket!==suggestionRequest)return
     hint(uiText('Actualisation Jellyfin impossible. ','Jellyfin refresh failed. '))
     const sync=add(node,'button',uiText('Réessayer','Retry'))
     sync.type='button'
     sync.onclick=()=>refreshSuggestions(preferred)
    }
    if(retried)return retry()
    hint(uiText('Actualisation des écoutes Jellyfin…','Refreshing Jellyfin listening data…'))
    if(!refreshingProfiles.has(id)){
     const task=fetch('/discover/sync?profile='+encodeURIComponent(id),{method:'POST',headers:{'X-SupraBox':csrf,'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(90000)})
      .then(res=>res.status===204).catch(()=>false).finally(()=>refreshingProfiles.delete(id))
     refreshingProfiles.set(id,task)
    }
    const ok=await refreshingProfiles.get(id)
    if(ticket!==suggestionRequest)return
    if(!ok)return retry()
    $('aiStatus').textContent=''
    await refreshSuggestions(preferred,true)
   }
  }
 }
 $('interpret').onclick=async()=>{
  const prompt=$('wish').value.trim(),profileIds=profiles()
  const status=$('aiStatus')
  if(!profileIds.length||!prompt||!$('intent').value){
   status.textContent=!profileIds.length?uiText('Choisis un profil.','Choose a profile.'):!prompt?uiText('Décris ta playlist.','Describe your playlist.'):$('intentHint').innerText
   return
  }
  const active=++generation
  $('interpret').disabled=true
  status.textContent=uiText('Ollama prépare les critères. Tu peux toujours choisir une ambiance.','Ollama is preparing the criteria. You can still choose a mood.')
  try{
   for(let i=0;i<65&&active===generation;i++){
    const result=await api('/compose',{profileIds,prompt})
    if(active!==generation)return
    if(result.pending){await new Promise(resolve=>setTimeout(resolve,2000));continue}
    const plan=result.plan
    if(!plan){
     status.textContent=result.message||uiText('Demande non reconnue. Reformule ou choisis une ambiance.','Request not recognized. Rephrase it or choose a mood.')
     return
    }
    if(![...$('intent').options].some(o=>o.value===plan.name)){
     status.textContent=uiText('Cette ambiance est indisponible pour le profil choisi. Sélectionne une autre ambiance.','Mood unavailable for this profile. Choose another mood.')
     return
    }
    clear()
    $('intent').value=plan.name
    describe()
    if(plan.count)$('amount').value=plan.count
    const {yearMin,yearMax,energyMin,title,description}=plan
    preview({title,description,filters:{yearMin,yearMax,energyMin}},undefined,{assisted:true,fallback:plan.fallback===true})
    return
   }
   if(active===generation)status.textContent=uiText('Délai dépassé. La sélection classique reste disponible.','Timed out. Classic selection is still available.')
  }catch(e){if(active===generation)status.textContent=e instanceof TypeError?uiText('Ollama est inaccessible. La sélection classique reste disponible.','Ollama is unreachable. Classic selection is still available.'):e.message}
  finally{if(active===generation)$('interpret').disabled=false}
 }
 $('criteria').oninput=e=>{
  if(e.target===$('wish')){cancelAI();return}
  clear()
  if(e.target.name==='playlistProfile')refreshSuggestions()
  if(e.target===$('intent'))describe()
 }
 $('criteria').onsubmit=e=>{e.preventDefault();preview({},undefined,{fresh:true})}
 function preview(changes={},focusIndex,options={}){
  cancelAI()
  run(async()=>{
   // A draft reference would reapply its filters and reuse its identifier.
   const editing=current&&!options.fresh
   const body=editing?{name:current.name,profileIds:profiles(),...ref(),...changes}:{...choices(),...changes}
   const result=await api('/preview',body)
   const context=editing?requests.get(current):{count:body.count,assisted:options.assisted,fallback:options.fallback}
   if(context)requests.set(result,context)
   if(!editing)original=null
   current=result
   saved=false
   ;({excluded,pinned,examples}={excluded,pinned,examples,...changes})
   draw(focusIndex)
  })
 }
 const search=$('findPlaylist')
 const fold=text=>String(text).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
 $('savedLabel').textContent=uiText('Enregistrées','Saved playlists')
 search.placeholder=uiText('Playlist, artiste ou titre','Playlist, artist or track')
 search.setAttribute('aria-label',search.placeholder)
 search.removeAttribute('aria-labelledby')
 search.oninput=drafts
 $('newPlaylist').textContent=uiText('+ Créer une playlist','+ Create playlist')
 $('newPlaylist').onclick=()=>{
  clear()
  $('criteria').hidden=false
  $('criteria').reset()
  showProfiles()
  $('criteria').scrollIntoView({block:'start'})
  $('participants').querySelector('input')?.focus({preventScroll:true})
 }
 function drafts(){
  const target=$('drafts')
  target.replaceChildren()
  $('savedLists').hidden=!catalog.drafts.length
  const query=fold(search.value.trim())
  for(const d of catalog.drafts){
   if(query&&![d.name,d.title,...d.tracks.flatMap(t=>[t.artist,t.title])].some(v=>v&&fold(v).includes(query)))continue
   const names=catalog.profiles.filter(p=>d.profileIds.includes(p.id)).map(p=>p.name||p.label).join(', ')
   const open=button(target,(d.title||d.name)+' · '+d.tracks.length+uiText(' titres · ',' tracks · ')+names,()=>{
    clear()
    for(const box of $('participants').querySelectorAll('input'))box.checked=d.profileIds.includes(box.value)
    $('intent').value=d.name
    $('amount').value=d.count||requests.get(d)?.count||d.tracks.length
    $('generate').disabled=false
    current=d
    $('criteria').hidden=true
    refreshSuggestions(d.name)
    saved=true
    draw()
    if(catalog.weekly?.[d.draftId])run(async()=>{
     const next=await api('/weekly',{...ref(),check:true})
     if(!next.tracks||current!==d)return
     original={draft:d,excluded,pinned,examples}
     current=next
     saved=false
     draw()
    })
   })
   open.dataset.draft=d.draftId
   open.setAttribute('aria-pressed',String(d.draftId===current?.draftId))
   if(catalog.dynamic?.[d.draftId]?.days)add(open,'small',uiText('Rotation active','Rotation on'))
   open.addEventListener('click',()=>{
    for(const b of target.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b===open))
    $('heading').focus()
   })
  }
  if(!target.children.length)add(target,'p',uiText('Aucune playlist trouvée.','No playlists found.'))
 }
 function play(list,append=false){
  playSelection(list.map(t=>({...t,files:t.files?.length?t.files:[{id:t.fileId,codec:t.codec||'Audio',seconds:t.durationMs/1000}]})),append)
 }
 function save(){
  run(async()=>{
   await api('/save',ref())
   if(catalog.dynamic?.[current.draftId])catalog.dynamic[current.draftId]={history:catalog.dynamic[current.draftId].history}
   original=null
   saved=true
   $('criteria').hidden=true
   search.value=''
   catalog.drafts=[current,...catalog.drafts.filter(d=>d.draftId!==current.draftId)]
   drafts()
   draw()
  })
 }
 let session={},pendingCode,expiryTimer,pollTimer,original
 const valid=s=>s.connected===true&&/^[a-f0-9]{32}$/.test(s.actor)&&(s.persistent===true||s.expiresAt*1000>Date.now())
 const time=epoch=>new Date(epoch*1000).toLocaleTimeString(uiText('fr-FR','en-US'),{hour:'2-digit',minute:'2-digit'})
 function refreshSync(){
  const slot=$('syncSlot')
  if(slot){
   const open=slot.firstElementChild?.open
   slot.replaceChildren()
   jellyfin(slot)
   if(open)slot.firstElementChild.open=true
  }
 }
 function showProfiles(){
  $('aiComposer').hidden=!catalog.aiEnabled
  $('wish').value=''
  const fromHome=entry?.get('profile')
  const selected=catalog.profiles.some(p=>p.id===fromHome)?fromHome:null
  $('participants').replaceChildren()
  for(const p of catalog.profiles){
   const label=add($('participants'),'label','')
   const box=add(label,'input','')
   box.type=catalog.singleProfile?'radio':'checkbox'
   box.name='playlistProfile'
   box.value=p.id
   box.checked=current?current.profileIds.includes(p.id):selected?p.id===selected:p.id==='local'||catalog.profiles.length===1
   label.append(p.name||p.label)
  }
  refreshSuggestions()
 }
 function updateSession(next,code=null){
  if(!code&&next.pending&&next.code)code={code:next.code,expiresAt:next.expiresAt}
  const previous=session.actor
  const ended=!!pendingCode&&!code&&!valid(next)
  clearTimeout(expiryTimer)
  clearTimeout(pollTimer)
  session=next
  pendingCode=code
  const connected=valid(session)
  if(connectOnly&&connected){
   location.replace(syncUrl)
   return
  }
  const actions=$('sessionActions')
  actions.replaceChildren()
  $('plSession').dataset.connected=String(connected)
  $('account').textContent=connected?'Jellyfin · '+(session.name||uiText('Compte personnel','Personal account')):'Jellyfin · '+(code?'Quick Connect':uiText('Mode local','Local mode'))
  $('rememberLabel').hidden=$('rememberHelp').hidden=connected||!!code||!session.available
  $('lanNotice').hidden=!session.lan
  $('quickCode').hidden=!code&&!ended
  $('quickCode').querySelector('p').hidden=!code
  $('codeTime').textContent=ended?uiText('Ce code ne peut plus être utilisé.','This code is no longer valid.'):''
  $('quickCode').querySelector('strong').textContent=code?.code||''
  const state=$('connection')
  if(code){
   state.textContent=uiText('En attente de validation jusqu’à ','Waiting for approval until ')+time(code.expiresAt)
   button(actions,uiText('Vérifier','Check'),()=>checkCode()).className='primary'
   button(actions,uiText('Annuler','Cancel'),logout)
   pollTimer=setTimeout(()=>checkCode(),4000)
  }else if(connected){
   state.textContent=(session.canPublish===true?uiText('Synchronisation privée','Private sync'):uiText('Lecture seule','Read only'))+(session.persistent?uiText(' · Compte lié sans expiration automatique',' · Linked account with no automatic expiration'):uiText(' · Session jusqu’à ',' · Session until ')+time(session.expiresAt)+uiText(' (8 h maximum, interrompue au redémarrage de SupraBox)',' (up to 8 hours, ends when SupraBox restarts)'))+(session.reason?' · '+session.reason:'')
   button(actions,session.persistent?uiText('Dissocier Jellyfin','Unlink Jellyfin'):uiText('Se déconnecter','Sign out'),logout)
  }else{
   state.textContent=session.reason||uiText('Tes playlists restent disponibles dans ton compte SupraBox.','Your playlists remain available in your SupraBox account.')
   if(session.needsUnlink)button(actions,uiText('Dissocier Jellyfin','Unlink Jellyfin'),logout)
   if(ended)button(actions,uiText('Fermer','Close'),()=>{$('quickCode').hidden=true;actions.querySelector('.closeCode')?.remove()}).className='closeCode'
   if(session.available===true)button(actions,uiText('Connexion Quick Connect','Quick Connect sign-in'),()=>run(async()=>{
    const result=await api('/session/start',{remember:$('rememberJelly').checked})
    if(!result.code||!(result.expiresAt*1000>Date.now()))throw Error(uiText('Code indisponible. Réessaie.','Code unavailable. Try again.'))
    updateSession(session,result)
   })).className='primary'
   else button(actions,uiText('Revérifier','Check again'),()=>run(async()=>updateSession(await api('/session'))))
  }
  if(code||(connected&&!session.persistent)){
   const deadline=(code||session).expiresAt*1000
   function expire(){
    const remaining=deadline-Date.now()
    if(remaining>0){
     if(code){
      const seconds=Math.ceil(remaining/1000)
      $('codeTime').textContent=uiText('Temps restant · ','Time left · ')+Math.floor(seconds/60)+' min '+String(seconds%60).padStart(2,'0')+' s'
     }
     expiryTimer=setTimeout(expire,Math.min(remaining,code?1000:2147483647))
    }
    else updateSession({available:true,lan:session.lan,reason:code?uiText('Code expiré. Demande un nouveau code.','Code expired. Request a new code.'):uiText('Session expirée. Reconnecte-toi pour synchroniser.','Session expired. Sign in again to sync.')})
   }
   expire()
  }
  if(connectOnly)return
  if(previous!==next.actor&&$('participants').childElementCount){
   if(current?.profileIds.some(p=>p!=='local'))clear()
   catalog.drafts=catalog.drafts.filter(d=>d.profileIds.every(p=>p==='local'))
   catalog.profiles=catalog.profiles.filter(p=>p.id==='local')
   showProfiles()
   drafts()
   if(connected)api('').then(updated=>{
    if(session!==next)return
    catalog=updated
    showProfiles()
    drafts()
   }).catch(()=>feedback(uiText('Recharge les playlists pour actualiser les profils.','Reload playlists to refresh profiles.')))
  }
  refreshSync()
 }
 async function checkCode(){
  const code=pendingCode
  if(!code||code.checking)return
  clearTimeout(pollTimer)
  if(busy||document.hidden){
   pollTimer=setTimeout(()=>checkCode(),2000)
   return
  }
  code.checking=true
  try{
   const next=await api('/session/check',{})
   if(pendingCode!==code||code.expiresAt*1000<=Date.now())return
   if(!next.connected&&next.pending!==false){
    if(!next.pending){
     $('connection').textContent=uiText('Réponse incomplète. Nouvelle vérification dans 4 secondes.','Incomplete response. Checking again in 4 seconds.')
     pollTimer=setTimeout(()=>checkCode(),4000)
     return
    }
    $('connection').textContent=uiText('Validation en attente dans Jellyfin · Code valable jusqu’à ','Waiting for Jellyfin approval · Code valid until ')+time(code.expiresAt)
    pollTimer=setTimeout(()=>checkCode(),4000)
   }else updateSession(next)
  }catch{
   if(pendingCode===code){
    $('connection').textContent=uiText('Connexion interrompue. Nouvelle vérification dans 4 secondes.','Connection interrupted. Checking again in 4 seconds.')
    pollTimer=setTimeout(()=>checkCode(),4000)
   }
  }finally{code.checking=false}
 }
 function logout(){
  if((session.persistent||session.needsUnlink)&&!confirm(uiText('Dissocier Jellyfin pour ce compte sur tous les appareils ? Les mises à jour Jellyfin de cette liaison seront interrompues.','Unlink Jellyfin for this account on all devices? Jellyfin updates through this connection will stop.')))return
  run(async()=>{
   clearTimeout(pollTimer)
   pendingCode=null
   const result=await api('/session/logout',{}).catch(()=>{
    updateSession({reason:uiText('Déconnexion non confirmée. Vérifie la session avant de quitter.','Sign-out not confirmed. Check your session before leaving.')})
    throw Error(uiText('Déconnexion non confirmée par Jellyfin.','Jellyfin did not confirm sign-out.'))
   })
   updateSession(result)
  })
 }
 function dynamicPlaylist(container){
  if(current.profileIds.length!==1)return
  const key=current.draftId,state=catalog.dynamic?.[key]||{}
  const active=!!state.days
  const panel=add(container,'details','','renewBox dynamicPlaylist')
  const date=t=>new Date(t*1000).toLocaleString(uiText('fr-FR','en-US'),{dateStyle:'short',timeStyle:'short'})
  add(panel,'summary',active?uiText('Playlist dynamique · ','Dynamic playlist · ')+state.status:uiText('Playlist dynamique','Dynamic playlist'))
  if(active){
   add(panel,'p',(state.last?uiText('Dernière sélection le ','Last selection on ')+date(state.last)+' · ':'')+uiText('Prochaine le ','Next on ')+date(state.next))
   add(panel,'p',state.days===1?uiText('Tous les jours','Daily'):uiText('Chaque semaine','Weekly'))
  }
  async function change(action,options={}){
   await api('/dynamic',{...ref(),action,...options})
   catalog=await api('')
   current=catalog.drafts.find(d=>d.draftId===key)
   drafts()
   if(!current){clear();return feedback(uiText('Sélection indisponible. Actualise ton profil.','Selection unavailable. Refresh your profile.'))}
   $('amount').value=current.count||current.tracks.length
   draw()
   const box=document.querySelector('.dynamicPlaylist')
   if(box)box.open=true
   feedback(uiText('Playlist mise à jour.','Playlist updated.'))
  }
  const controls=add(panel,'div','','rotationFields')
  const field=(title,type,value,min,max)=>{
   const label=add(controls,'label',title)
   const input=add(label,'input','')
   input.type=type
   if(type==='checkbox')input.checked=!!value
   else Object.assign(input,{min,max,value,required:true})
   return input
  }
  const days=add(add(controls,'label',uiText('Fréquence','Frequency')),'select','')
  for(const [d,title] of [[1,uiText('Tous les jours','Daily')],[7,uiText('Chaque semaine','Weekly')]])days.add(new Option(title,d))
  days.value=state.days||1
  const count=field(uiText('Titres souhaités','Desired tracks'),'number',state.count||current.tracks.length,1,150)
  const rate=field(uiText('Renouvellement cible (%)','Target rotation (%)'),'number',state.rate??30,0,100)
  const recent=field(uiText('Écoutes à éviter (jours)','Avoid recent plays (days)'),'number',state.recent??0,0,365)
  add(panel,'p',uiText('Le serveur renouvelle la sélection même navigateur fermé. Les titres épinglés restent prioritaires. Le nombre de nouveautés dépend des titres disponibles.','The server refreshes the selection even when the browser is closed. Pinned tracks take priority. The number of new tracks depends on availability.'))
  const historyNote=add(panel,'p',uiText('Le taux vise les titres non épinglés. Les écoutes récentes sont exclues en priorité, même au-delà de cette cible. Zéro jour désactive l’exclusion. Les autres valeurs nécessitent ton historique personnel. La rotation remplace la proposition du vendredi.','The target applies to unpinned tracks. Recent plays are excluded first, even above this target. Zero days disables the exclusion. Other values require listening history. Rotation replaces the Friday suggestion.'))
  add(historyNote,'a',uiText(' Gérer mon historique →',' Manage my history →')).href=syncUrl
  const remote=jellyEnabled?field(uiText('Actualiser aussi la playlist privée Jellyfin','Also update the private Jellyfin playlist'),'checkbox',state.remote):{checked:false}
  if(jellyEnabled&&state.remote)add(panel,'p',state.untilUnlinked?uiText('Envoi autorisé jusqu’à dissociation.','Updates allowed until unlinked.'):uiText('Envoi autorisé 30 jours à partir de la dernière configuration.','Updates allowed for 30 days after the last configuration.'))
  if(jellyEnabled)add(panel,'p',uiText('Sans liaison existante, SupraBox crée une playlist privée à ton nom dans Jellyfin. Un nom déjà pris bloque la création.','If not linked yet, SupraBox creates a private playlist in your Jellyfin account. An existing name blocks creation.'))
  const actions=add(panel,'div','','plActions')
  button(actions,active?uiText('Enregistrer la rotation','Save rotation'):uiText('Activer la rotation','Enable rotation'),()=>{
   if(![count,rate,recent].every(i=>i.reportValidity()))return
   if(remote.checked&&!valid(session))return feedback(uiText('Connecte ton compte Jellyfin avec Quick Connect.','Connect your Jellyfin account using Quick Connect.'))
   const untilUnlinked=remote.checked&&valid(session)&&session.persistent===true
   if(remote.checked&&!confirm('« '+(current.title||current.name)+' » · '+uiText('Autoriser ','Allow ')+(untilUnlinked?uiText('jusqu’à dissociation','until unlinked'):uiText('pendant 30 jours','for 30 days'))+uiText(' la création si nécessaire et la mise à jour automatique de cette playlist privée Jellyfin, y compris lors des restaurations ?',' creation if needed and automatic updates to this private Jellyfin playlist, including during restores?')))return
   run(()=>change('configure',{days:+days.value,count:+count.value,rate:+rate.value,recent:+recent.value,remote:remote.checked,confirm:remote.checked,createPrivate:remote.checked,untilUnlinked}))
  })
  if(active){
   button(actions,uiText('Renouveler maintenant','Refresh now'),()=>run(()=>change('now')))
   button(actions,uiText('Désactiver la rotation','Disable rotation'),()=>run(()=>change('disable')))
   add(panel,'p',uiText('Le renouvellement immédiat utilise les réglages enregistrés. Enregistrer une modification manuelle de la sélection désactive la rotation.','Immediate refresh uses saved settings. Saving manual changes to the selection disables rotation.'))
  }
  if(state.history?.length){
   const history=add(panel,'details','')
   add(history,'summary',uiText('Sélections précédentes (','Previous selections (')+state.history.length+')')
   for(const row of state.history)button(history,uiText('Restaurer · ','Restore · ')+date(row.created),()=>{
    if(confirm(uiText('Restaurer cette sélection ? La sélection actuelle sera conservée dans l’historique.','Restore this selection? The current selection will be kept in history.')+(state.remote?uiText(' Jellyfin sera aussi actualisé.',' Jellyfin will also be updated.'):'')))
     run(()=>change('restore',{restore:row.revision,confirm:true}))
   })
  }
 }
 function renewal(container){
  const box=add(container,'div','','renewBox')
  const label=add(box,'label',uiText('Part de découverte','Discovery share'))
  const value=add(label,'span','50 %')
  const slider=add(box,'input','')
  slider.type='range'
  slider.id='discoveryRate'
  label.htmlFor=slider.id
  slider.min=0
  slider.max=100
  slider.value=catalog.weekly?.[current.draftId]?.discovery??50
  slider.oninput=()=>{value.textContent=slider.value+' %';slider.setAttribute('aria-valuetext',value.textContent)}
  slider.oninput()
  const scale=add(box,'div','','scale')
  add(scale,'span',uiText('Familier','Familiar'))
  add(scale,'span',uiText('Aventurier','Adventurous'))
  if(current.profileIds.length===1&&current.profileIds[0]==='local'&&!catalog.dynamic?.[current.draftId]?.days){
   const key=current.draftId
   const toggle=add(box,'label','')
   const enabled=add(toggle,'input','')
   enabled.type='checkbox'
   enabled.checked=!!catalog.weekly?.[key]
   toggle.append(uiText(' Proposer une sélection chaque vendredi à l’ouverture de la playlist',' Suggest a selection every Friday when opening the playlist'))
   enabled.onchange=()=>run(async()=>{
    try{
     await api('/weekly',{...ref(),enabled:enabled.checked,weekday:4,discovery:+slider.value})
     catalog.weekly??={}
     if(enabled.checked)catalog.weekly[key]={weekday:4,discovery:+slider.value}
     else delete catalog.weekly[key]
    }catch(e){enabled.checked=!enabled.checked;throw e}
   })
  }
  button(box,uiText('Renouveler la sélection','Refresh selection'),()=>run(async()=>{
   const next=await api('/renew',{...ref(),discovery:Number(slider.value)})
   original={draft:current,excluded,pinned,examples}
   current=next
   saved=false
   draw()
  }))
 }
 function rotation(container){
  const box=add(container,'section','','renewBox')
  add(box,'strong',uiText('Proposition de renouvellement','Suggested refresh'))
  if(current.rotation){
   const counts=add(box,'div','','rotation')
   for(const [key,text] of [['kept',uiText('conservés','kept')],['added',uiText('ajoutés','added')],['removed',uiText('retirés','removed')]]){
    const cell=add(counts,'span','')
    add(cell,'b',current.rotation[key])
    cell.append(' '+(current.rotation[key]>1?text:text.slice(0,-1)))
   }
  }
  add(box,'p',uiText('La version enregistrée reste intacte jusqu’à ta validation.','The saved version will stay intact until you confirm.'))
  button(box,uiText('Revenir à la playlist','Back to playlist'),()=>{
   current=original.draft
   ;({excluded,pinned,examples}=original)
   original=null
   saved=true
   draw()
  })
 }
 function jellyfin(container){
  if(!jellyEnabled)return
  const panel=add(container,'details','','plSync')
  if(!valid(session)){
   add(panel,'summary',uiText('Jellyfin · simulation locale','Jellyfin · local simulation'))
   add(panel,'p',uiText('La simulation vérifie la présence des titres dans la bibliothèque locale. Aucun envoi à Jellyfin sans session personnelle vérifiée.','The simulation checks for tracks in the local library. Nothing is sent to Jellyfin without a verified personal session.'))
   const report=add(panel,'div','')
   report.setAttribute('role','status')
   button(panel,uiText('Simuler le transfert','Simulate transfer'),()=>run(async()=>{
    const r=await api('/jellyfin/preview',ref())
    if(!r.localOnly)throw Error(uiText('Simulation indisponible. Recharge la sélection.','Simulation unavailable. Reload the selection.'))
    report.replaceChildren()
    const n=r.matches.filter(m=>m==='unverified').length
    add(report,'p',n+' / '+current.tracks.length+uiText(' titres dans le dossier Jellyfin. Présence sur le serveur et droits non vérifiés.',' tracks in the Jellyfin folder. Server availability and permissions unverified.'))
    for(const i of r.exclusions)add(report,'p',uiText('Hors du dossier Jellyfin · ','Outside the Jellyfin folder · ')+current.tracks[i].title)
   }))
   return
  }
  add(panel,'summary',session.canPublish===true?uiText('Jellyfin · synchronisation privée','Jellyfin · private sync'):uiText('Jellyfin · lecture seule','Jellyfin · read only'))
  const actor=session.actor
  const identity=add(panel,'p',uiText('Propriétaire · ','Owner · ')+(session.name||actor),'syncState')
  const canWrite=()=>valid(session)&&session.actor===actor&&session.canPublish===true
  if(canWrite())add(panel,'p',uiText('Chaque participant autorise séparément cette version privée.','Each participant separately authorizes this private version.'))
  else add(panel,'p',uiText('Vérifie les titres sans modifier Jellyfin.','Check tracks without changing Jellyfin.'))
  const actions=add(panel,'div','','plActions')
  const report=add(panel,'div','')
  const status=add(report,'p','')
  status.setAttribute('role','status')
  const result=add(report,'div','')
  const call=(action,body)=>api('/jellyfin/'+action,body)
  const spec=()=>({...ref(),owner:actor})
  const problems={
   'manual-change':uiText('Modifications manuelles détectées. La playlist distante reste intacte.','Manual changes detected. The remote playlist remains intact.'),
   'creation-uncertain':uiText('Création incertaine. Recherche la playlist existante avant toute autre action.','Creation uncertain. Look for the existing playlist before taking further action.'),
   'consent-required':uiText('Accord de chaque participant requis pour cette version.','Each participant must consent to this version.'),
   'wrong-owner':uiText('Connecte la session du propriétaire choisi.','Sign in as the selected owner.'),
   'unsupported':uiText('Publication privée à vérifier pour ce serveur. Seule la comparaison est disponible.','Private publishing needs verification on this server. Only comparison is available.'),
   'no-session':uiText('Session propriétaire indisponible.','Owner session unavailable.'),
   'unresolved':uiText('Certaines pistes ne correspondent pas au catalogue du propriétaire.','Some tracks do not match the owner’s catalog.'),
   'no-backup':uiText('Aucune sauvegarde disponible.','No backup available.')
  }
  function execute(task){
   run(async()=>{
    result.replaceChildren()
    status.textContent=uiText('Vérification en cours…','Checking…')
    try{await task()}catch(e){
     status.textContent=(problems[e.message]||(e instanceof TypeError?uiText('Réponse perdue. Aucune nouvelle écriture automatique.','Response lost. No further automatic writes.'):e.message))+uiText(' Relance une simulation pour vérifier l’état actuel.',' Run another simulation to check current status.')
    }
    requestAnimationFrame(()=>status.scrollIntoView({block:'nearest'}))
   })
  }
  function preview(action){
   execute(async()=>{
    const data=await call(action,spec())
    if(!panel.isConnected||!valid(session)||actor!==session.actor)return
    const names={create:uiText('Création','Create'),update:uiText('Mise à jour','Update'),restore:uiText('Restauration','Restore'),unchanged:uiText('Aucun changement','No changes'),blocked:uiText('Synchronisation bloquée','Sync blocked'),reconcile:uiText('Rattachement de la playlist retrouvée','Relink recovered playlist')}
    status.textContent=(names[data.action]||'Simulation')+' · '+(data.name||current.title||current.name)
    if(data.readOnly)status.textContent=uiText('Aperçu en lecture seule · ','Read-only preview · ')+(current.title||current.name)
    if(Array.isArray(data.matches)){
     const found=data.matches.filter(m=>m==='matched').length
     add(result,'p',found+' / '+current.tracks.length+uiText(' titres identifiés sur Jellyfin',' tracks identified on Jellyfin'))
    }
    if(data.intervalHours!=null)schedule.value=String(data.intervalHours)
    if(data.previousName&&data.previousName!==data.name)add(result,'p',uiText('Ancien nom · ','Previous name · ')+data.previousName)
    if(data.localOnly)add(result,'p',uiText('Simulation locale uniquement. Les droits et la confidentialité ne sont pas vérifiés.','Local simulation only. Permissions and privacy are unverified.'))
    if(data.playlistId)add(result,'p',uiText('Playlist distante · ','Remote playlist · ')+data.playlistId)
    for(const issue of data.blockers||[])add(result,'p',problems[issue]||issue,'error')
    if(data.warnings)add(result,'p',uiText('Avertissements · ','Warnings · ')+data.warnings)
    for(const [key,text] of [['exclusions','Exclusion'],['ambiguities',uiText('Correspondance ambiguë','Ambiguous match')]]){
     for(const i of data[key]||[])add(result,'p',text+' · '+(i+1)+' · '+(current.tracks[i]?.title||uiText('Titre inconnu','Unknown track')))
    }
    for(const d of data.differences||[]){
     const line=add(result,'div','','plChange')
     const change={add:uiText('Ajout · position ','Add · position ')+d.destination,remove:uiText('Retrait · position ','Remove · position ')+d.source,
      move:uiText('Déplacement · ','Move · ')+d.source+' → '+d.destination}
     add(line,'strong',change[d.kind]||d.kind)
     add(line,'p',d.title||d.itemId)
    }
    if(!canWrite()||data.readOnly||data.localOnly)return
    if(data.canRestore)button(result,uiText('Simuler la restauration','Simulate restore'),()=>preview('restore'))
    if(data.blockers?.includes('creation-uncertain'))button(result,uiText('Rechercher la playlist créée','Find created playlist'),()=>preview('recover'))
    if(data.intervalHours)add(result,'p',uiText('Vérification toutes les ','Check every ')+data.intervalHours+' h'+(data.nextReview?uiText(' · Prochaine vérification le ',' · Next check on ')+new Date(data.nextReview*1000).toLocaleString(uiText('fr-FR','en-US')):''))
    if(data.canApply!==true||typeof data.simulationId!=='string'||!data.simulationId||data.blockers?.length||data.ambiguities?.length||!['create','update','restore','reconcile'].includes(data.action))return
    const checkLabel=add(result,'label','')
    const check=add(checkLabel,'input','')
    check.type='checkbox'
    checkLabel.append(uiText('Je confirme cette opération pour « ','I confirm this operation for “')+(data.name||current.title||current.name)+uiText(' » sur le compte de ','” on the account of ')+(session.name||actor)+'.')
    const apply=button(result,uiText('Confirmer · ','Confirm · ')+names[data.action],()=>execute(async()=>{
     status.textContent=uiText('Vérification de la modification…','Verifying change…')
     const fresh=await api('/session')
     if(!check.checked||!canWrite()||!valid(fresh)||fresh.actor!==actor||fresh.canPublish!==true){
      updateSession(fresh)
      feedback(uiText('La session a changé. Relance la simulation.','Session changed. Run the simulation again.'))
      return
     }
     const response=await call('apply',{simulationId:data.simulationId,confirm:true})
     if(response.verified!==true)throw Error(uiText('Résultat non vérifié. Ne relance pas l’écriture.','Result unverified. Do not retry the write.'))
     status.textContent=uiText('Opération vérifiée sur Jellyfin.','Operation verified on Jellyfin.')
     if(response.canRestore)button(result,uiText('Simuler la restauration','Simulate restore'),()=>preview('restore'))
    }))
    apply.className='primary'
    apply.disabled=true
    check.onchange=()=>apply.disabled=!check.checked
   })
  }
  button(actions,uiText('Simuler sur Jellyfin','Simulate on Jellyfin'),()=>preview('preview'))
  if(!canWrite())return
  const settings=add(panel,'details','')
  add(settings,'summary',uiText('Consentement et vérifications périodiques','Consent and periodic checks'))
  add(settings,'p',uiText('Ton accord porte sur cette version et ce propriétaire pendant 30 jours. Tu peux le retirer à tout moment.','Your consent applies to this version and owner for 30 days. Withdraw it at any time.'))
  const profile=add(settings,'select','')
  profile.setAttribute('aria-label',uiText('Profil pour mon accord','My consent profile'))
  for(const p of catalog.profiles.filter(p=>current.profileIds.includes(p.id)&&[actor,'local'].includes(p.id)))profile.add(new Option(p.name||p.label,p.id))
  const controls=add(settings,'div','','plActions')
  if(!profile.options.length)profile.hidden=controls.hidden=true
  function confirmAction(text,action,options){
   result.replaceChildren()
   status.textContent=text+' · '+(current.title||current.name)+' · '+identity.textContent
   const body={...spec(),confirm:true,...options}
   button(result,uiText('Confirmer','Confirm'),()=>execute(async()=>{
    if(!canWrite())return
    await call(action,body)
    status.textContent=uiText('Choix enregistré. Relance la simulation.','Choice saved. Run the simulation again.')
   }))
   button(result,uiText('Annuler','Cancel'),reset)
   report.scrollIntoView({block:'nearest'})
  }
  for(const grant of [true,false]){
   const title=grant?uiText('Donner mon accord','Give consent'):uiText('Retirer mon accord','Withdraw consent')
   button(controls,title,()=>confirmAction(title+' · '+profile.selectedOptions[0].textContent,'consent',{profileId:profile.value,grant}))
  }
  add(settings,'p',uiText('Les vérifications préparent uniquement un aperçu. Toute écriture reste manuelle.','Checks only prepare a preview. Changes must be applied manually.'))
  const schedule=add(settings,'select','')
  schedule.setAttribute('aria-label',uiText('Fréquence des vérifications','Check frequency'))
  for(const hours of [0,6,12,24,168])schedule.add(new Option(hours?uiText('Toutes les ','Every ')+hours+' h':uiText('Désactivées','Off'),hours))
  button(settings,uiText('Modifier la fréquence','Change frequency'),()=>confirmAction(uiText('Vérifications · ','Checks · ')+schedule.selectedOptions[0].textContent,'schedule',{intervalHours:+schedule.value}))
  function reset(){
   result.replaceChildren()
   status.textContent=''
  }
  profile.onchange=schedule.onchange=reset
 }
 function editLabel(container,trigger){
  const form=document.createElement('form')
  form.className='plEdit'
  trigger.disabled=true
  const title=add(add(form,'label',uiText('Nom de la playlist','Playlist name')),'input','')
  title.value=current.title||current.name
  title.maxLength=120
  title.required=true
  const description=add(add(form,'label','Description'),'textarea','')
  description.value=current.description||''
  description.maxLength=1000
  add(form,'button',uiText('Appliquer','Apply')).type='submit'
  button(form,uiText('Annuler','Cancel'),()=>{form.remove();trigger.disabled=false;trigger.focus()})
  form.onsubmit=e=>{
   e.preventDefault()
   if(!title.value.trim())return title.focus()
   run(async()=>{
    const context=requests.get(current)
    current=await api('/label',{...ref(),title:title.value.trim(),description:description.value.trim()})
    if(context)requests.set(current,context)
    saved=false
    draw()
    $('notice').textContent+=uiText(' · Enregistre les modifications pour les conserver.',' · Save your changes to keep them.')
   })
  }
  container.after(form)
  title.focus()
 }
 function drawCriteria(){
  const panel=$('plCriteria'),context=requests.get(current)
  const {yearMin,yearMax,energyMin}=current.filters||{}
  const years=yearMin&&yearMax?(yearMin===yearMax?String(yearMin):yearMin+' – '+yearMax):
   yearMin?uiText('Depuis ','From ')+yearMin:yearMax?uiText('Jusqu’en ','Until ')+yearMax:''
  const filtered=!!years||energyMin!=null
  const requested=current.count||context?.count
  const total=current.tracks.length
  const short=!total||total<requested
  const warnings=current.warnings||[]
  panel.replaceChildren()
  panel.hidden=false
  if(filtered||context?.assisted){
   add(panel,'strong',uiText('Critères compris','Interpreted criteria'))
   if(context?.fallback)add(panel,'p',uiText('SupraBox a interprété ta demande localement. Vérifie les critères proposés.','SupraBox interpreted your request locally. Review the suggested criteria.'))
   const list=add(panel,'dl','')
   function field(label,value){
    const row=add(list,'div','')
    add(row,'dt',label)
    add(row,'dd',value)
   }
   field(uiText('Ambiance','Mood'),current.name)
   if(requested)field(uiText('Titres demandés','Tracks requested'),requested)
   field(uiText('Années','Years'),years||uiText('Sans limite','Unlimited'))
   field(uiText('Énergie','Energy'),energyMin==null?uiText('Sans minimum','No minimum'):energyMin+uiText(' / 100 minimum',' / 100 minimum'))
  }else if(current.title&&current.title!==current.name)add(panel,'p',uiText('Ambiance · ','Mood · ')+current.name)
  if(short){
   const amount=requested?total+(total===1?uiText(' titre',' track'):uiText(' titres',' tracks'))+uiText(' sur ',' of ')+requested:uiText('Aucun titre compatible','No matching tracks')
   add(panel,'strong',amount,'plShort')
   if(filtered)add(panel,'p',uiText('Les filtres réduisent le choix. Un titre sans ','Filters narrow the selection. Tracks without a ')+(years&&energyMin!=null?uiText('date ou sans mesure d’énergie','date or energy measurement'):years?'date':uiText('mesure d’énergie','measured energy level'))+uiText(' peut être écarté.',' may be excluded.'))
   else if(!warnings.length)add(panel,'p',uiText('La bibliothèque et les critères du profil limitent la sélection. Essaie une autre ambiance ou vérifie tes repères musicaux.','The library and profile criteria limit this selection. Try another mood or check your music preferences.'))
  }
  if(warnings.length){
   const list=add(panel,'ul','','plReasons')
   for(const warning of warnings)add(list,'li',warning)
  }
  if(filtered){
   add(panel,'p',uiText('Garde cette ambiance et ces profils dans un nouvel aperçu. Les playlists enregistrées restent intactes.','Keep this mood and these profiles in a new preview. Saved playlists stay intact.'))
   button(panel,uiText('Retirer les filtres IA','Remove AI filters'),()=>preview({
    name:current.name,profileIds:current.profileIds,count:requested||+$('amount').value
   },undefined,{fresh:true}))
  }
  panel.hidden=!panel.childElementCount
 }
 function draw(index){
  const container=$('playlist'),tracks=current.tracks
  container.replaceChildren()
  cancelAI()
  $('heading').textContent=current.title||current.name
  drawCriteria()
  if(current.zone)add(container,'p',uiText('Zone musicale · Le tempo et l’intensité sont réévalués à chaque rotation selon ta bibliothèque.','Music zone · Tempo and intensity are reassessed against your library on each rotation.'),'plDescription')
  if(current.description)add(container,'p',current.description,'plDescription')
  $('notice').textContent=tracks.length?tracks.length+(tracks.length===1?uiText(' titre · ',' track · '):uiText(' titres · ',' tracks · '))+Math.round(tracks.reduce((n,t)=>n+t.durationMs,0)/60000)+' min · '+(saved?uiText('Enregistrée','Saved'):uiText('Aperçu privé','Private preview')):uiText('Aucun titre compatible avec cette sélection.','No tracks match this selection.')
  if(excluded.length)button(container,uiText('Réintégrer les exclusions (','Reinclude excluded tracks (')+excluded.length+')',()=>preview({excluded:[]}))
  if(original)rotation(container)
  if(!tracks.length)return focusResult($('heading'))
  const actions=add(container,'div','','plActions')
  button(actions,uiText('▶ Lire','▶ Play'),()=>play(tracks))
  button(actions,uiText('Ajouter à la file','Add to queue'),()=>play(tracks,true))
  const edit=button(actions,uiText('Renommer et décrire','Rename and describe'),()=>editLabel(actions,edit))
  if(!saved)button(actions,uiText('Enregistrer','Save'),save).className='primary'
  if(saved){
   dynamicPlaylist(container)
   renewal(container)
   const slot=add(container,'div','')
   slot.id='syncSlot'
   jellyfin(slot)
  }
  tracks.forEach((t,i)=>{
   const item=add(container,'article','','plItem')
   item.tabIndex=-1
   const line=add(item,'div','','plSong')
   button(line,'▶',()=>play([t]),uiText('Préécouter ','Preview ')+t.title)
   const info=add(line,'div','')
   add(info,'strong',(i+1)+' · '+t.title)
   const seconds=Math.round(t.durationMs/1000)
   add(info,'p',t.artist+' · '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'))
   for(const step of [-1,1]){
    const j=i+step
    button(line,step<0?'↑':'↓',()=>{
     const order=ids()
     order.splice(j,0,...order.splice(i,1))
     preview({order},j)
    },(step<0?uiText('Monter ','Move up '):uiText('Descendre ','Move down '))+t.title).disabled=j<0||j>=tracks.length
   }
   const detail=add(item,'details','')
   add(detail,'summary',uiText('Pourquoi ce titre ?','Why this track?')+(pinned.includes(t.fileId)?uiText(' · Épinglé',' · Pinned'):'')+(examples.includes(t.fileId)?uiText(' · Exemple',' · Example'):''))
   const reasons=add(detail,'ul','')
   for(const reason of t.reasons||[])add(reasons,'li',reason)
   const tools=add(detail,'div','','plActions')
   for(const [key,label,list] of [['pinned',uiText('Épingler','Pin'),pinned],['examples',uiText('Exemple','Example'),examples]]){
    button(tools,label,()=>preview({[key]:toggle(list,t.fileId)},i)).setAttribute('aria-pressed',String(list.includes(t.fileId)))
   }
   button(tools,uiText('Exclure et remplacer','Exclude and replace'),()=>preview({excluded:[...excluded,t.fileId],pinned:pinned.filter(x=>x!==t.fileId),examples:examples.filter(x=>x!==t.fileId)},i))
  })
  focusResult(container.querySelectorAll('article')[index]||$('heading'))
 }
 function focusResult(focus){
  requestAnimationFrame(()=>{
   if(!focus.isConnected)return
   focus.focus({preventScroll:true})
   const mobileStart=focus===$('heading')&&matchMedia('(max-width:780px)').matches
   focus.scrollIntoView({block:mobileStart?'start':'nearest'})
  })
 }
 if(connectOnly){
  const area=document.querySelector('.composer')
  const hero=$('personalLists').querySelector('.hero')
  hero.querySelector('h1').textContent=document.title='Jellyfin · Quick Connect'
  hero.querySelector('p').textContent=jellyEnabled
   ?uiText('Après connexion, tu reviendras aux réglages de synchronisation.','After sign-in, you will return to your sync settings.')
   :uiText('Jellyfin est désactivé.','Jellyfin is disabled.')
  add(hero,'a',uiText('Retour à la synchronisation','Back to sync settings')).href=syncUrl
  area.classList.add('connectOnly')
  if(!jellyEnabled)return
 }
 run(async()=>{
  if(connectOnly){
   csrf=(await supraSession)?.csrf
   if(!csrf)throw Error(uiText('Session indisponible. Recharge la page.','Session unavailable. Reload the page.'))
   updateSession(await api('/session').catch(()=>({reason:uiText('Connexion indisponible.','Connection unavailable.')})))
   return
  }
  csrf=(await (await fetch('/api')).json()).token
  catalog=await api('')
  if(jellyEnabled)updateSession(await api('/session').catch(()=>({reason:uiText('Connexion indisponible. Tes playlists locales restent accessibles.','Connection unavailable. Your local playlists are still accessible.')})))
  if(catalog.notesEnabled){
   $('notesPanel').hidden=false
   $('notesSearch').onsubmit=e=>{
    e.preventDefault()
    run(async()=>{
     const result=$('notesResult')
     result.replaceChildren()
     const r=await api('/notes',{query:$('notesQuery').value.trim()})
     add(result,'p',r.tracks.length+' / '+r.total+uiText(' titres',' tracks'))
     for(const t of r.tracks){
      const item=add(result,'details','','plItem')
      add(item,'summary',t.artist+' · '+t.title)
      button(item,uiText('Préécouter','Preview'),()=>play([t]))
      add(item,'p',uiText('Énergie · ','Energy · ')+(t.energy??'—')+' / 100 · Tempo · '+(t.bpm??'—')+' BPM')
      for(const [key,text] of Object.entries(r.labels)){
       const label=add(item,'label',''),box=add(label,'input','')
       box.type='checkbox'
       box.value=key
       box.checked=t.notes?.includes(key)||false
       label.append(text)
      }
      button(item,uiText('Enregistrer','Save'),()=>run(async()=>{
       await api('/notes',{fileId:t.fileId,stampKey:t.stampKey,notes:[...item.querySelectorAll('input:checked')].map(b=>b.value)})
       refreshSuggestions($('intent').value)
       item.open=false
       $('notice').textContent=uiText('Repères enregistrés. Relance la sélection pour les utiliser.','Preferences saved. Generate a new selection to use them.')
      }))
     }
    })
   }
  }
  for(const intent of catalog.intentions)$('intent').add(new Option(intent,intent))
  showProfiles()
  clear()
  if(!catalog.profiles.length)$('notice').textContent=uiText('Aucun profil autorisé.','No authorized profile.')
  drafts()
  $('criteria').hidden=!!catalog.drafts.length&&!entry?.has('intent')&&!entry?.has('profile')
  if($('criteria').hidden){
   $('heading').textContent=uiText('Quelle playlist veux-tu écouter ?','Which playlist would you like to play?')
   $('notice').textContent=uiText('Ouvre une playlist enregistrée ou crée une nouvelle sélection.','Open a saved playlist or create a new selection.')
  }
  const selected=entry?.get('draft')
  if(selected&&/^[a-f0-9]{32}$/.test(selected)){
   $('drafts').querySelector('[data-draft="'+selected+'"]')?.click()
  }
 })
})()
