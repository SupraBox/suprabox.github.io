;(()=>{
 const el=id=>document.getElementById(id)
 const labels={audio:window.supraT('Analyser si nécessaire','Analyse when needed'),index:window.supraT('Actualiser l’index','Refresh index'),health:window.supraT('Bilan de santé standard','Standard health check')}
 const intervals=[[3600,window.supraT('Chaque heure','Hourly')],[21600,window.supraT('Toutes les 6 heures','Every 6 hours')],[43200,window.supraT('Toutes les 12 heures','Every 12 hours')],[86400,window.supraT('Toutes les 24 heures','Every 24 hours')],[604800,window.supraT('Tous les 7 jours','Every 7 days')]]
 const statuses={waiting:window.supraT('En attente','Pending'),running:window.supraT('En cours','Running'),done:window.supraT('Terminé','Completed'),blocked:window.supraT('Accès retiré','Access revoked'),error:window.supraT('Échec','Failed'),interrupted:window.supraT('Interrompu','Interrupted')}
 const format=seconds=>new Date(seconds*1000).toLocaleString(window.supraT('fr-FR','en-US'),{dateStyle:'short',timeStyle:'short'})
 function local(seconds){
  const d=new Date(seconds*1000)
  return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16)
 }
 function notice(node,text,failed=false){
  node.textContent=text
  node.classList.toggle('failed',failed)
 }
 async function fetchJSON(url,options){
  const r=await fetch(url,options)
  const data=await r.json().catch(()=>null)
  if(!r.ok||!data)throw Error(data?.error||window.supraT('Service indisponible. Actualise la page.','Service unavailable. Refresh the page.'))
  return data
 }
 function describe(row,task){
  const status=task.status||'waiting'
  const info=[statuses[status]]
  if(task.finished)info.push((row.id==='schedule-audio'?window.supraT('Dernier contrôle le ','Last check on '):window.supraT('Dernière fin le ','Last finished on '))+format(task.finished))
  if(task.enabled&&status!=='running')info.push(window.supraT('Prochain départ le ','Next start on ')+format(task.next))
  if(!task.enabled)info.push(window.supraT('Désactivé','Disabled'))
  notice(row.querySelector('p'),info.join(' · '),['blocked','error','interrupted'].includes(status))
 }
 function formFor(name,task){
  const form=document.createElement('form')
  form.id='schedule-'+name
  form.innerHTML='<label><input type="checkbox" name="enabled"><strong></strong></label>'+
   window.supraT('<label>Fréquence<select name="interval"></select></label>','<label>Frequency<select name="interval"></select></label>')+
   window.supraT('<label>Prochain départ (heure locale)<input type="datetime-local" name="first" required></label>','<label>Next start (local time)<input type="datetime-local" name="first" required></label>')+
   window.supraT('<button class="primary">Enregistrer</button><p role="status"></p>','<button class="primary">Save</button><p role="status"></p>')
  form.querySelector('strong').textContent=labels[name]
  form.setAttribute('aria-label',labels[name])
  const {enabled,interval,first}=form.elements
  enabled.checked=!!task.enabled
  for(const [seconds,label] of intervals)interval.add(new Option(label,seconds))
  interval.value=task.interval||(name==='audio'?21600:86400)
  first.value=local(task.next>Date.now()/1000?task.next:Date.now()/1000+3600)
  const toggle=()=>{first.disabled=interval.disabled=!enabled.checked}
  enabled.onchange=toggle
  toggle()
  describe(form,task)
  form.onsubmit=async event=>{
   event.preventDefault()
   const body={name,enabled:enabled.checked,interval:Number(interval.value),first:Math.floor(new Date(first.value).getTime()/1000)}
   const status=form.querySelector('p')
   if(body.enabled&&(!Number.isFinite(body.first)||body.first<Date.now()/1000-60||local(body.first)!==first.value))
    return notice(status,window.supraT('Choisis une date de départ valide à venir.','Choose a valid future start date.'),true)
   if(!body.enabled)body.first=0
   for(const field of form.elements)field.disabled=true
   notice(status,window.supraT('Enregistrement…','Saving…'))
   try{
    const session=await fetchJSON('/auth/session')
    if(session.user?.role!=='admin')throw Error(window.supraT('Connexion administrateur requise.','Administrator sign-in required.'))
    const result=await fetchJSON('/admin/schedule',{method:'POST',
     headers:{'Content-Type':'application/json','X-SupraBox':session.csrf},body:JSON.stringify(body)})
    describe(form,result.tasks[name])
    status.textContent=window.supraT('Enregistré · ','Saved · ')+status.textContent
   }catch(e){notice(status,e.message,true)}
   finally{for(const field of form.elements)field.disabled=false;toggle()}
  }
  return form
 }
 async function loadSchedule(){
  const message=el('scheduleNotice')
  const button=el('scheduleReload')
  if(button.disabled)return
  button.disabled=true
  try{
   const data=await fetchJSON('/admin/schedule')
   notice(message,!data.running?window.supraT('Planificateur à l’arrêt.','Scheduler stopped.'):!data.indexed?window.supraT('Actualise l’index avant le premier bilan.','Refresh the index before the first check.'):window.supraT('Les horaires suivent des intervalles fixes à partir du premier départ.','Intervals are fixed from the first scheduled start.'),!data.running)
   el('scheduleRows').replaceChildren(...Object.keys(labels).map(name=>formFor(name,data.tasks[name]||{})))
  }catch(e){notice(message,e.message,true)}
  finally{button.disabled=false}
 }
 function audioControls(){
  const t=window.supraT,button=el('measure'),bar=el('audioBar'),message=el('audioMessage')
  el('audioHelp').textContent=t('Mesure le tempo, l’énergie et l’équilibre sonore pour la carte, les playlists et l’égaliseur Auto. Seuls les fichiers nouveaux, modifiés ou dont les mesures sont obsolètes sont traités.','Measures tempo, energy and tonal balance for the map, playlists and Auto EQ. Only new or changed files and outdated measurements are processed.')
  let timer,busy=false
  async function refresh(action){
   if(busy)return
   clearTimeout(timer)
   busy=true
   button.disabled=true
   try{
    if(action){
     const session=await fetchJSON('/auth/session')
     const r=await fetch('/api/playlists/audio',{method:'POST',headers:{'X-SupraBox':session.csrf,'Content-Type':'application/json'},body:JSON.stringify({action})})
     if(!r.ok&&r.status!==409)throw Error()
    }
    const s=await fetchJSON('/api/playlists/audio?pending=1')
    bar.hidden=!s.running
    bar.max=s.total||1
    bar.value=s.done||0
    const n=s.pending
    let label=s.running?t('En cours','Running')+' · '+s.done+' / '+s.total:
     s.indexed===false?t('En attente du premier inventaire','Waiting for the first scan'):
     n===0?t('À jour','Up to date'):n===1?t('1 fichier à analyser','1 file to analyse'):n+t(' fichiers à analyser',' files to analyse')
    if(s.errors)label+=' · '+s.errors+t(' erreur(s) au dernier passage',' error(s) in the last run')
    if(s.cancelled)label+=' · '+t('Analyse arrêtée','Analysis stopped')
    notice(message,label,!!s.errors)
    button.textContent=s.running?t('Arrêter après cette piste','Stop after this track'):t('Analyser maintenant','Analyse now')
    button.disabled=!s.running&&!n
    button.onclick=()=>refresh(s.running?'cancel':'pending')
    if(!document.hidden)timer=setTimeout(()=>refresh(),s.running?2500:60000)
   }catch{
    notice(message,t('État de l’analyse indisponible.','Analysis status unavailable.'),true)
    button.textContent=t('Réessayer','Retry')
    button.disabled=false
    button.onclick=()=>refresh()
   }finally{busy=false}
  }
  el('scheduleReload').addEventListener('click',()=>refresh())
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()})
  refresh()
 }
 async function loadRecovery(){
  const button=el('recoveryReload')
  if(button.disabled)return
  button.disabled=true
  try{
   const data=await fetchJSON('/admin/recovery')
   const checks=[[window.supraT('Outils hors ligne','Offline tools'),data.tools],[window.supraT('État de SupraBox','SupraBox state'),data.state],
     ...Object.entries(data.volumes).map(([name,ok])=>['/'+name,ok])]
   el('recoveryChecks').replaceChildren(...checks.map(([name,ok])=>{
    const item=document.createElement('li')
    notice(item,name+(ok?' · OK':window.supraT(' · À vérifier',' · Review')),!ok)
    return item
   }))
   notice(el('recoveryNotice'),window.supraT('Contrôle des accès à la racine uniquement. La clé, l’espace de destination et les sous-dossiers seront vérifiés hors ligne.','Root access only. The key, destination space and subfolders will be checked offline.'))
   const mounts=' --state /state --archive /archive --library /library --inbox /inbox'+('export' in data.volumes?' --export /export':'')
   const cmd='python recovery_cli.py '
   const render=()=>{
    const args=' /bundles/exemple'+mounts+(el('includeMedia').checked?' --include-media':'')
    el('backupCommands').textContent=[cmd+'keygen /keys/offline.key',cmd+'preview'+args,
     cmd+'create'+args+' --key /keys/offline.key',cmd+'inspect /bundles/exemple --key /keys/offline.key'].join('\n')
    el('backupCommands').hidden=false
   }
   el('includeMedia').onchange=render
   render()
  }catch(e){
   el('recoveryChecks').replaceChildren()
   el('backupCommands').hidden=true
   el('includeMedia').onchange=null
   notice(el('recoveryNotice'),e.message,true)
  }finally{button.disabled=false}
 }
 for(const [name,load] of [['schedule',loadSchedule],['recovery',loadRecovery]]){
  const box=el(name+'Box')
  if(!box)continue
  el(name+'Reload').onclick=load
  if(name==='schedule'){
   if(window.supraModules?.metadata===false){
    const link=document.querySelector('.subnav a[href="/demo/settings/?section=metadata"]')
    if(link)link.hidden=true
   }
   if(window.supraModules?.health===false)delete labels.health
   audioControls()
   loadSchedule()
   continue
  }
  box.ontoggle=()=>{if(box.open)load()}
  if(box.open)load()
 }
})()
