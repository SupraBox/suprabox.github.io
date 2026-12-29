;(()=>{
 const el=id=>document.getElementById(id)
 const form=el('guide'),field=k=>form.elements.namedItem(k),pages=[...form.querySelectorAll('section')]
 const status=el('noticeSetup'),codec=field('DELIVERY_FORMAT')
 let step=0,config,session,busy=false,profileSaved=false
 const entry=(id,name,value)=>{
  const dt=document.createElement('dt'),dd=document.createElement('dd')
  dt.textContent=name
  dd.textContent=value
  el(id).append(dt,dd)
 }
 let features=window.supraModules||{}
 document.addEventListener('supra-setup-modules',e=>{features=e.detail;bitrate()})
 function bitrate(){
  const copies=features.imports!==false||features.multiformat!==false
  const heading=el('operatingProfile').nextElementSibling
  heading.hidden=heading.nextElementSibling.hidden=!copies
  codec.closest('label').hidden=codec.disabled=!copies
  const delay=field('STABILITY')
  el('formatHint').hidden=!copies
  el('formatHint').nextElementSibling.hidden=delay.closest('label').hidden=delay.disabled=features.imports===false
  el('automatic').hidden=delay.disabled
  for(const name of ['opus','mp3']){
   const input=field(name.toUpperCase()+'_KBPS')
   input.closest('label').hidden=input.disabled=!copies||name!==codec.value
  }
  el('formatHint').textContent=codec.value==='opus'?window.supraT('Opus à 256 kbit/s est un bon point de départ pour les lecteurs récents.','Opus at 256 kbps is a good starting point for modern players.'):window.supraT('Le MP3 convient aux appareils anciens. À 320 kbit/s, il occupe davantage de place.','MP3 works on older devices. At 320 kbps it uses more storage.')
 }
 codec.onchange=bitrate
 function review(){
  el('summary').replaceChildren()
  const profile=window.operatingProfile?.summary()
  if(profile)entry('summary',window.supraT('Profil de fonctionnement','Operating profile'),profile)
  if(!codec.disabled)entry('summary',window.supraT('Copies d’écoute','Listening copies'),codec.selectedOptions[0].textContent)
  if(!codec.disabled)entry('summary',window.supraT('Débit','Throughput'),field(codec.value.toUpperCase()+'_KBPS').value+' kbit/s')
  if(!field('STABILITY').disabled)entry('summary',window.supraT('Stabilisation','Stabilization'),field('STABILITY').value+' s')
  entry('summary',window.supraT('Thème','Theme'),field('THEME').selectedOptions[0].textContent)
  const v=config.values
  const active=['AUTO_PUBLISH','CLEAN_INPUT','DELETE_ZIP_AFTER_EXTRACT'].filter(k=>v[k])
  const labels={AUTO_PUBLISH:window.supraT('publication automatique','automatic publishing'),CLEAN_INPUT:window.supraT('nettoyage des sources','source cleanup'),DELETE_ZIP_AFTER_EXTRACT:window.supraT('suppression des ZIP','ZIP deletion')}
  el('automatic').textContent=active.length?window.supraT('Options déjà activées, conservées après validation · ','Options already enabled, kept after confirmation · ')+active.map(k=>labels[k]).join(', ')+'.':window.supraT('Publication et suppression automatiques désactivées.','Automatic publishing and deletion disabled.')
 }
 function show(i){
  step=i
  status.textContent=''
  if(i===2)review()
  pages.forEach((p,j)=>p.hidden=j!==i)
  Array.from(el('steps').children).forEach((li,j)=>j===i?li.setAttribute('aria-current','step'):li.removeAttribute('aria-current'))
  el('prev').hidden=i===0
  el('next').textContent=i===2?window.supraT('Enregistrer et terminer','Save and finish'):window.supraT('Continuer','Continue')
  if(i)[...pages[i].querySelectorAll('h2')].find(h=>h.getClientRects().length)?.focus()
 }
 async function load(){
  el('retrySetup').hidden=true
  try{
   session=await supraSession
   if(!session||session.user.role!=='admin')throw Error()
   const [prefs,storage]=await Promise.all(['/preferences','/api/storage'].map(async url=>{
    const r=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(10000)})
    if(!r.ok)throw Error()
    return r.json()
   }))
   config=prefs
   const mounts=storage.volumes.flatMap(v=>v.mounts)
   const paths=['/inbox','/archive',prefs.target==='direct'?'/demo/library/':'/export','/state']
   const find=path=>mounts.find(m=>m.path===path)
   el('mounts').replaceChildren()
   for(const path of paths){
    const mount=find(path)
    entry('mounts',(mount?.label||window.supraT('Dossier','Folder'))+' · '+path,mount?.access||window.supraT('Indisponible','Unavailable'))
   }
   const missing=paths.some(p=>!find(p)?.permissions.readable)
   el('rights').textContent=missing||!find('/state')?.permissions.writable?
    window.supraT('Accès incomplet. Vérifie les chemins et les droits dans Stockage avant tout import. Tu peux enregistrer tes préférences maintenant.','Limited access. Check paths and permissions in Storage before importing. You can save your preferences now.'):
    paths.slice(1,3).every(p=>find(p).permissions.writable)?
    window.supraT('Les destinations autorisent l’écriture. L’assistant ne publie aucun fichier.','Destinations are writable. The wizard does not publish files.'):
    window.supraT('Pour publier, autorise ensuite l’écriture sur les deux destinations dans Docker et vérifie les droits du compte.','To publish, enable write access to both destinations in Docker and check account permissions.')
   el('startIndex').disabled=['/archive','/demo/library/'].some(p=>!find(p)?.permissions.readable)
   if(el('startIndex').disabled)el('startIndex').title=window.supraT('Vérifie les accès dans Stockage','Check access in Storage')
   for(const input of form.querySelectorAll('[name]'))input.value=prefs.values[input.name]
   codec.querySelector('[value=mp3]').disabled=prefs.target!=='direct'
   bitrate()
   form.hidden=false
   show(0)
  }catch{
   status.textContent=window.supraT('Impossible de vérifier les accès. Vérifie ta session administrateur et la disponibilité de SupraBox.','Cannot verify access. Check your admin session and SupraBox availability.')
   el('retrySetup').hidden=false
  }
 }
 el('retrySetup').onclick=()=>location.reload()
 el('prev').onclick=()=>show(step-1)
 const post=(path,body)=>fetch(path,{method:'POST',headers:{'X-SupraBox':session.csrf,'Content-Type':'application/json'},body:JSON.stringify(body)})
 form.onsubmit=async e=>{
  e.preventDefault()
  if(busy)return
  if(step<2)return show(step+1)
  const changes={},previous={}
  for(const [k,raw] of new FormData(form)){
   const value=typeof config.values[k]==='number'?Number(raw):raw
   if(value!==config.values[k]){
    changes[k]=value
    previous[k]=config.values[k]
   }
  }
  busy=el('prev').disabled=el('next').disabled=el('later').hidden=true
  status.textContent=window.supraT('Enregistrement…','Saving…')
  try{
   if(window.operatingProfile){
    try{profileSaved=await window.operatingProfile.save()||profileSaved}
    catch(error){status.textContent=error.message;return}
   }
   const r=await post('/preferences',{changes,previous,finishSetup:true})
   if(!r.ok){
    status.textContent=[400,409].includes(r.status)?await r.text():window.supraT('Accès refusé. Recharge la page et vérifie ta session.','Access denied. Reload the page and check your session.')
    if(profileSaved)status.textContent=window.supraT('Profil enregistré. Autres réglages en attente. ','Profile saved. Other settings pending. ')+status.textContent
    return
   }
   form.hidden=el('steps').hidden=true
   el('setupImport').hidden=window.supraModules?.imports===false
   el('done').hidden=false
   status.textContent=''
   if(changes.THEME){
    parent.document.body.dataset.defaultTheme=changes.THEME
    followTheme()
   }
   el('done').querySelector('h2').focus()
  }catch{status.textContent=(profileSaved?window.supraT('Profil enregistré. ','Profile saved. '):'')+window.supraT('Enregistrement non confirmé. Vérifie les réglages avant de réessayer.','Save not confirmed. Check settings before trying again.')}
  finally{busy=el('prev').disabled=el('next').disabled=false;el('later').hidden=form.hidden}
 }
 el('startIndex').onclick=async()=>{
  el('startIndex').disabled=true
  try{
   const r=await post('/collection/scan/all',{})
   if(r.status!==202)throw Error()
   status.textContent=window.supraT('Indexation lancée. Retrouve sa progression sur le tableau de bord.','Indexing started. Follow progress on the dashboard.')
   el('startIndex').textContent=window.supraT('Indexation lancée','Indexing started')
  }catch{
   status.textContent=window.supraT('Démarrage non confirmé. Vérifie l’activité sur le tableau de bord avant de réessayer.','Start not confirmed. Check dashboard activity before trying again.')
   el('startIndex').disabled=false
  }
 }
 load()
})()
