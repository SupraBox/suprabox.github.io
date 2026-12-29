;(()=>{
 if(window.supraModules?.playlists===false||new URLSearchParams(location.search).get('connect')==='1')return
 const uiText=window.supraT||(fr=>fr)
 const $=id=>document.getElementById(id)
 const root='/api/playlists/shared'
 const roles={owner:uiText('Propriétaire','Owner'),editor:uiText('Éditeur','Editor'),viewer:uiText('Lecture seule','Read only')}
 let view,epoch=0,station=0,seed=null,seen=[],music=[],list=null,busy=false
 function add(parent,tag,text='',cls=''){
  const node=document.createElement(tag)
  node.textContent=text
  if(cls)node.className=cls
  parent.append(node)
  return node
 }
 function button(parent,text,handler,cls=''){
  const node=add(parent,'button',text,cls)
  node.type='button'
  node.onclick=handler
  return node
 }
 function details(parent,title){
  const box=add(parent,'details')
  add(box,'summary',title)
  return box
 }
 function follow(node){
  node.focus({preventScroll:true})
  // Keep the status and first action together below the sticky navigation.
  const panel=node.closest('.musicDetail')
  const action=panel.querySelector('button:not([hidden])')||panel.querySelector('[role=status]')||node
  if(panel.getBoundingClientRect().top<$('musicViews').getBoundingClientRect().bottom||
     action.getBoundingClientRect().bottom>innerHeight)panel.scrollIntoView({block:'start'})
 }
 function errorText(e){
  return ({401:uiText('Session expirée. Reconnecte-toi.','Session expired. Sign in again.'),403:uiText('Accès refusé ou invitation révoquée.','Access denied or invitation revoked.'),404:uiText('Élément introuvable dans la bibliothèque ou la liste.','Item not found in library or playlist.'),400:uiText('Vérifie les informations saisies.','Check the information you entered.')})[e.status]||uiText('Service indisponible. Réessaie dans un instant.','Service unavailable. Try again shortly.')
 }
 async function request(url,body){
  const session=await supraSession
  if(!session?.csrf)throw {status:401}
  const options={cache:'no-store',signal:AbortSignal.timeout(15000)}
  if(body)Object.assign(options,{method:'POST',headers:{'Content-Type':'application/json','X-SupraBox':session.csrf},body:JSON.stringify(body)})
  const res=await fetch(url,options)
  if(!res.ok)throw {status:res.status}
  const data=res.status===204?null:await res.json()
  // The account may have changed in another tab while this result was pending.
  const check=await fetch('/auth/session',{cache:'no-store',signal:AbortSignal.timeout(6000)})
  if(!check.ok&&![401,403].includes(check.status))throw {status:check.status}
  const current=check.ok?await check.json():null
  if(!current?.user||current.user.id!==session.user.id||current.csrf!==session.csrf){
   epoch++
   if(current?.user)top.location.reload()
   else if(window!==parent&&parent.playerAccount)parent.playerAccount.end()
   else top.location.replace('/login')
   return null
  }
  return data
 }
 function play(rows,append=false){
  const playable=rows.filter(t=>!Array.isArray(t.files)||t.files.length)
  if(playable.length)playSelection(playable.map(t=>({title:t.title,artist:t.artist,cover:t.fileId,
   files:t.files||[{id:t.fileId,codec:t.codec||'Audio',seconds:t.durationMs/1000}]})),append)
 }
 function track(parent,t,listenTo=()=>play([t])){
  const row=add(parent,'div','','musicRow'),info=add(row,'div')
  add(info,'strong',t.title)
  const seconds=Math.round(t.durationMs/1000)
  add(info,'span',[t.artist,seconds&&Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')].filter(Boolean).join(' · '))
  if(t.reasons?.length)add(info,'span',t.reasons.join(' · '),'reason')
  const actions=add(row,'div','','musicButtons')
  const listen=button(actions,'▶',listenTo,'listen')
  listen.title=uiText('Écouter ','Play ')+t.title+' · '+t.artist
  listen.setAttribute('aria-label',listen.title)
  return actions
 }
 function search(form,results,render){
  let ticket=0
  form.onsubmit=async e=>{
   e.preventDefault()
   const query=form.querySelector('input').value.trim()
   if(!query)return
   const run=++ticket,page=epoch
   results.setAttribute('aria-busy','true')
   results.textContent=uiText('Recherche…','Searching…')
   try{
    const data=await request('/api/playlists/notes',{query})
    if(run!==ticket||page!==epoch||!form.isConnected)return
    results.replaceChildren()
    if(!data.tracks.length)add(results,'p',uiText('Aucun titre trouvé. Essaie un autre nom.','No tracks found. Try a different name.'))
    else render(data.tracks)
    if(data.total>data.tracks.length)add(results,'p',uiText('Affine la recherche pour voir les autres titres.','Refine your search to see other tracks.'))
   }catch(e){if(run===ticket&&page===epoch)results.textContent=errorText(e)}
   finally{if(run===ticket)results.removeAttribute('aria-busy')}
  }
 }
 // Preview pages never modify playback. Only the explicit start button hands
 // the seed to the parent, which owns its own history and continuous queue.
 function startRadio(){
  if(!seed)return
  if(parent===window){$('radioStatus').textContent=uiText('Ouvre les playlists dans SupraBox pour utiliser le lecteur.','Open playlists in SupraBox to use the player.');return}
  parent.postMessage({type:'supra-radio',...seed},location.origin)
  $('radioStatus').textContent=uiText('Demande envoyée au lecteur. La suite sera choisie automatiquement.','Request sent to the player. More tracks will be selected automatically.')
 }
 async function preview(next,label,more=false){
  const ticket=++station,page=epoch,status=$('radioStatus'),results=$('stationTracks')
  if(!more){
   seed=next
   seen=[]
   music=[]
   results.replaceChildren()
   $('stationName').textContent=label
   $('forYou').setAttribute('aria-pressed',String(!seed))
   $('stationActions').replaceChildren()
  }
  $('moreMusic').hidden=true
  status.textContent=uiText('Recherche de titres…','Looking for tracks…')
  try{
   const data=await request('/api/music/'+(seed?'radio':'recommendations'),{...seed,count:15,seen})
   if(ticket!==station||page!==epoch)return
   seen=data.seen
   music.push(...data.tracks)
   const actions=$('stationActions')
   actions.replaceChildren()
   if(music.length){
    if(seed)button(actions,uiText('Lancer la radio','Start radio'),startRadio,'primary')
    else button(actions,uiText('Tout écouter','Play all'),()=>{
     play(music)
     if(!data.exhausted&&data.tracks.length&&parent.supraRadio){
      parent.supraRadio.continueSelection(seen)
      status.textContent=uiText('La file se complète automatiquement. « Afficher la suite » permet de parcourir les suggestions.','The queue fills automatically. Choose “Show more” to browse suggestions.')
     }
    },'primary')
    button(actions,uiText('Ajouter à la file','Add to queue'),()=>play(music,true))
   }
   for(const t of data.tracks){
    const row=track(results,t)
    button(row,uiText('Radio du titre','Track radio'),()=>preview({fileId:t.fileId},t.title+' · '+t.artist))
    if(t.artist)button(row,uiText('Radio de l’artiste','Artist radio'),()=>preview({artist:t.artist},t.artist))
   }
   const end=data.exhausted||!data.tracks.length
   $('moreMusic').hidden=end
   status.textContent=music.length?music.length+uiText(' titre',' track')+(music.length>1?'s':'')+(end?uiText(' · Fin de la sélection',' · End of selection'):''):uiText('Pas de titre disponible. Essaie un autre point de départ.','No tracks available. Try a different starting point.')
   if(!more&&next)follow($('stationName'))
  }catch(e){
   if(ticket!==station||page!==epoch)return
   status.textContent=errorText(e)+' '
   button(status,uiText('Réessayer','Retry'),()=>preview(next,label,more))
  }
 }
 $('moreMusic').onclick=()=>preview(seed,$('stationName').textContent,true)
 $('forYou').onclick=()=>preview(null,uiText('Pour toi','For you'))
 search($('radioSearch'),$('radioMatches'),tracks=>{
  const results=$('radioMatches')
  for(const artist of new Set(tracks.map(t=>t.artist).filter(Boolean))){
   button(results,uiText('Artiste · ','Artist · ')+artist,()=>preview({artist},artist))
  }
  for(const t of tracks)button(results,t.title+' · '+t.artist,()=>preview({fileId:t.fileId},t.title+' · '+t.artist))
 })

 const status=$('sharedStatus'),detail=$('listDetail')
 function alertUser(text){
  status.textContent=text
  status.scrollIntoView({block:'nearest'})
 }
 function index(data,selected){
  $('memberCode').value=data.memberId
  const box=$('listIndex')
  box.replaceChildren()
  for(const item of data.lists){
   const b=button(box,item.name,()=>selectList(item))
   b.dataset.list=item.id
   b.setAttribute('aria-pressed',String(item.id===selected))
   add(b,'span',[item.pending?'Invitation':'',item.family?uiText('Famille','Family'):'',roles[item.role]].filter(Boolean).join(' · '))
  }
  if(!data.lists.length)add(box,'p',uiText('Aucune liste ni invitation.','No playlists or invitations.'))
 }
 function lock(value){
  busy=value
  $('shared').setAttribute('aria-busy',String(value))
  for(const node of $('shared').querySelectorAll('button,input,select')){
   if(value&&!node.disabled){node.dataset.waiting='';node.disabled=true}
   if(!value&&node.hasAttribute('data-waiting')){node.disabled=false;delete node.dataset.waiting}
  }
 }
 async function refresh(id=list?.id,notice=''){
  const page=++epoch
  lock(true)
  detail.replaceChildren()
  list=null
  status.textContent=uiText('Chargement…','Loading…')
  try{
   const data=await request(root)
   if(page!==epoch)return
   const item=data.lists.find(l=>l.id===id)
   index(data,item?.id)
   if(item)await selectList(item,notice)
   else{
    status.textContent=notice||uiText('Sélectionne une liste ou crée-en une pour commencer.','Choose a playlist or create one to get started.')
    $('newList').open=!data.lists.length
   }
  }catch(e){
   if(page!==epoch)return
   $('listIndex').replaceChildren()
   $('memberCode').value=''
   status.textContent=errorText(e)+uiText(' Utilise Actualiser pour recharger.',' Click Refresh to reload.')
  }finally{if(page===epoch)lock(false)}
 }
 async function selectList(item,notice=''){
  const page=epoch
  lock(true)
  status.textContent=uiText('Chargement…','Loading…')
  detail.replaceChildren()
  list=null
  try{
   const data=item.pending?item:await request(root+'/'+encodeURIComponent(item.id))
   if(page!==epoch)return
   list=data
   for(const b of $('listIndex').children)b.setAttribute('aria-pressed',String(b.dataset.list===item.id))
   renderList()
   status.textContent=notice
  }catch(e){
   if(page===epoch)status.textContent=errorText(e)+uiText(' Actualise les listes.',' Refresh playlists.')
  }finally{
   if(page===epoch){
    lock(false)
    if(list)follow(detail.querySelector('h2'))
   }
  }
 }
 async function change(action,fields={},notice=uiText('Modification enregistrée.','Changes saved.')){
  if(busy)return
  const page=epoch
  const ref=action==='create'?{}:{id:list.id,revision:list.revision}
  lock(true)
  status.textContent=uiText('Enregistrement…','Saving…')
  try{
   const result=await request(root,{action,...ref,...fields})
   if(page!==epoch)return
   if(action==='create'){
    $('createList').reset()
    $('newList').open=false
   }
   const id=['delete','leave'].includes(action)?null:result.id
   await refresh(id,notice)
  }catch(e){
   if(page!==epoch)return
   if(e.status===409){
    await refresh(ref.id,uiText('Action non appliquée. Liste actualisée. Vérifie la version, les doublons, les critères familiaux et la limite de 500 titres.','Change not applied. Playlist refreshed. Check the version, duplicates, family criteria and 500-track limit.'))
   }else if([403,404].includes(e.status))await refresh(null,errorText(e))
   else alertUser(errorText(e)+uiText(' Actualise avant de réessayer.',' Refresh before trying again.'))
  }finally{if(page===epoch)lock(false)}
 }
 function invite(parent){
  const box=details(parent,uiText('Invitations et membres','Invitations and members'))
  const form=add(box,'form'),label=add(form,'label',uiText('Identifiant de partage','Sharing ID'))
  const input=add(label,'input')
  input.required=true
  input.pattern='[a-f0-9]{64}'
  input.placeholder=uiText('Identifiant communiqué par le membre','ID provided by the member')
  input.autocomplete='off'
  input.oninput=()=>{input.value=input.value.trim().toLowerCase()}
  const role=add(add(form,'label',uiText('Droits','Permissions')),'select')
  role.id='inviteRole'
  role.add(new Option(uiText('Lecture seule','Read only'),'viewer'))
  role.add(new Option(uiText('Éditeur','Editor'),'editor'))
  add(form,'button',uiText('Inviter','Invite'))
  form.onsubmit=e=>{
   e.preventDefault()
   if(input.value===$('memberCode').value)return alertUser(uiText('Tu es déjà propriétaire de cette liste.','You already own this playlist.'))
   change('invite',{memberId:input.value,role:role.value},uiText('Invitation envoyée.','Invitation sent.'))
  }
  for(const member of list.members.filter(m=>m.role!=='owner')){
   const row=add(box,'div','','musicRow'),info=add(row,'div')
   add(info,'strong',roles[member.role]+' · '+(member.accepted?uiText('Accepté','Accepted'):uiText('En attente','Pending')))
   add(info,'span',member.memberId,'memberKey')
   const memberId=member.memberId,next=member.role==='editor'?'viewer':'editor'
   button(row,uiText('Passer à « ','Switch to “')+roles[next]+uiText(' »','”'),()=>{
    if(confirm(uiText('Cette personne devra accepter la nouvelle invitation. Modifier ses droits ?','This member will have to accept a new invitation. Change permissions?')))change('invite',{memberId,role:next})
   })
   button(row,uiText('Révoquer','Revoke'),()=>{
    if(confirm(uiText('Retirer cet accès à « ','Revoke access to “')+list.name+uiText(' » ?','”?')))change('revoke',{memberId},uiText('Accès retiré.','Access revoked.'))
   },'remove')
  }
 }
 function remove(row,fileId,title){
  button(row,uiText('Retirer','Remove'),()=>{
   if(confirm(uiText('Retirer « ','Remove “')+title+uiText(' » de cette liste ? Le fichier restera dans la bibliothèque.','” from this playlist? The file will stay in the library.')))change('remove',{fileId},uiText('Titre retiré.','Track removed.'))
  },'remove')
 }
 // Access, file versions and family eligibility can change while the tab is open.
 async function playShared(append=false,fileId=null,proposal=false){
  if(busy||!list)return
  const page=epoch,current=list
  lock(true)
  try{
   const fresh=await request(root+'/'+encodeURIComponent(current.id))
   if(page!==epoch)return
   if(fresh.revision!==current.revision){
    await refresh(current.id,uiText('La liste a changé. Vérifie son contenu avant de relancer la lecture.','The playlist has changed. Check its contents before resuming playback.'))
    return
   }
   const rows=proposal?fresh.proposals:fresh.tracks
   const playable=fileId?rows.filter(t=>t.fileId===fileId):rows
   if(!playable.length){
    await refresh(current.id,uiText('Sélection indisponible. La liste a été actualisée.','Selection unavailable. Playlist refreshed.'))
    return
   }
   play(playable,append)
  }catch(e){
   if(page!==epoch)return
   if([403,404].includes(e.status))await refresh(null,errorText(e))
   else alertUser(errorText(e))
  }finally{if(page===epoch)lock(false)}
 }
 function renderList(){
  const {name,role,family,pending}=list,owner=role==='owner'
  const heading=add(detail,'h2',name)
  heading.tabIndex=-1
  add(detail,'p',[family?uiText('Famille','Family'):'Collaborative',roles[role]].join(' · '))
  if(pending){
   add(detail,'p',uiText('Accepte l’invitation pour consulter les titres.','Accept the invitation to see the tracks.'))
   const actions=add(detail,'div','','musicButtons')
   button(actions,uiText('Accepter','Accept'),()=>change('accept',{},uiText('Invitation acceptée.','Invitation accepted.')),'primary')
   button(actions,uiText('Refuser','Decline'),()=>change('leave',{},uiText('Invitation refusée.','Invitation declined.')))
   return
  }
  if(family)add(detail,'p',uiText('Seules les versions approuvées et admissibles passent en lecture. Les titres explicites, trop énergiques ou sans mesure d’énergie restent exclus.','Only approved, eligible versions can play. Explicit tracks, high-energy tracks and tracks without energy measurements are excluded.'))
  if(list.tracks.length){
   const actions=add(detail,'div','','plActions')
   button(actions,uiText('Tout écouter','Play all'),()=>playShared(),'primary')
   button(actions,uiText('Ajouter à la file','Add to queue'),()=>playShared(true))
  }
  if(role!=='viewer'){
   const box=details(detail,family?uiText('Proposer un titre','Suggest a track'):uiText('Ajouter un titre','Add a track'))
   const form=add(box,'form'),query=add(add(form,'label',uiText('Artiste ou titre','Artist or track')),'input')
   query.type='search'
   query.required=true
   query.maxLength=120
   add(form,'button',uiText('Rechercher','Search'))
   const results=add(box,'div')
   results.setAttribute('role','status')
   search(form,results,tracks=>{
    for(const t of tracks){
     const actions=track(results,t)
     button(actions,family?uiText('Proposer','Suggest'):uiText('Ajouter','Add'),()=>change('add',{fileId:t.fileId},family?uiText('Proposition transmise pour validation.','Suggestion submitted for approval.'):uiText('Titre ajouté.','Track added.')))
    }
   })
  }
  if(owner){
   invite(detail)
   if(list.proposals.length){
    add(detail,'h3',uiText('À valider · ','Awaiting approval · ')+list.proposals.length)
    for(const t of list.proposals){
     const actions=track(detail,t,()=>playShared(false,t.fileId,true))
     button(actions,uiText('Approuver','Approve'),()=>{
      if(confirm(uiText('Valider cette version de « ','Approve this version of “')+t.title+uiText(' » pour la playlist familiale « ','” for the family playlist “')+name+uiText(' » ?','”?')))change('approve',{fileId:t.fileId,confirm:true},uiText('Version approuvée.','Version approved.'))
     })
     remove(actions,t.fileId,t.title)
    }
   }
   if(list.unavailable.length){
    add(detail,'h3',uiText('Versions indisponibles ou exclues','Unavailable or excluded versions'))
    for(const id of list.unavailable){
     const row=add(detail,'div','','musicRow')
     add(row,'span',id,'memberKey')
     remove(row,id,id)
    }
   }
  }
  add(detail,'h3',uiText('Titres en lecture · ','Playable tracks · ')+list.tracks.length)
  if(!list.tracks.length)add(detail,'p',uiText('Cette liste ne contient encore aucun titre lisible.','This playlist has no playable tracks yet.'))
  for(const t of list.tracks){
   const row=track(detail,t,()=>playShared(false,t.fileId))
   if(owner||role==='editor'&&!family)remove(row,t.fileId,t.title)
  }
  button(add(detail,'div','','listExit'),owner?uiText('Supprimer la playlist','Delete playlist'):uiText('Quitter la playlist','Leave playlist'),()=>{
   if(owner){
    if(confirm(uiText('Supprimer définitivement « ','Permanently delete “')+name+uiText(' » pour tous ses membres ?','” for all members?')))change('delete',{confirm:true},uiText('Playlist supprimée.','Playlist deleted.'))
   }else if(confirm(uiText('Quitter « ','Leave “')+name+uiText(' » ? Une nouvelle invitation sera nécessaire.','”? You’ll need a new invitation.')))change('leave',{},uiText('Playlist quittée.','You left the playlist.'))
  },'remove')
 }
 $('sharedRefresh').onclick=()=>refresh()
 $('copyMember').onclick=async()=>{
  try{
   if(!$('memberCode').value)return
   await navigator.clipboard.writeText($('memberCode').value)
   $('copyStatus').textContent=uiText('Identifiant copié.','ID copied.')
  }catch{
   $('memberCode').select()
   $('copyStatus').textContent=uiText('Sélectionné. Copie-le avec le clavier.','Selected. Copy it using the keyboard.')
  }
 }
 $('createList').onsubmit=e=>{
  e.preventDefault()
  const fields=e.currentTarget.elements,name=fields.title.value.trim()
  if(name)change('create',{name,family:fields.family.checked},uiText('Playlist créée. Invite les personnes de ton choix.','Playlist created. Invite others to join.'))
 }
 function show(id){
  if(view===id)return
  epoch++
  const matches=$('radioMatches')
  if(view==='radio'&&matches.hasAttribute('aria-busy')){
   matches.removeAttribute('aria-busy')
   matches.textContent=uiText('Recherche interrompue. Relance la recherche pour afficher les titres.','Search interrupted. Search again to see the tracks.')
  }
  view=id
  lock(false)
  for(const b of $('musicViews').children){
   const key=b.getAttribute('aria-controls')
   b.setAttribute('aria-pressed',String(key===id))
   $(key).hidden=key!==id
  }
  window.scrollTo(0,0)
  if(id==='radio')preview(null,uiText('Pour toi','For you'))
  if(id==='shared')refresh()
 }
 for(const b of $('musicViews').children)b.onclick=()=>show(b.getAttribute('aria-controls'))
 $('musicViews').hidden=false
 view='personalLists'
})()
