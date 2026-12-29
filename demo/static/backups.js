;(()=>{
 const date=t=>new Date(t*1000).toLocaleString(window.supraT('fr-FR','en-US'),{dateStyle:'short',timeStyle:'short'})
 const say=text=>$('backupMessage').textContent=text
 let days,working=false
 async function request(url,data){
  if(!token)token=(await api('/api')).token
  const r=await fetch(url,data?{method:'POST',headers:{'X-SupraBox':token,'Content-Type':'application/json'},body:JSON.stringify(data)}:{})
  if(!r.ok)throw Error((await r.json().catch(()=>({}))).error||window.supraT('Action indisponible. Vérifie les opérations en cours et actualise les sauvegardes.','Action unavailable. Check active operations and refresh backups.'))
  if(r.status===200)return r.json()
 }
 function render(j,i){
  const remaining=j.albums.filter(a=>!a.restored)
  const title=j.kind==='maintenance'?'Maintenance':window.supraT('Correction des tags','Tag correction')
  const state=j.purged?window.supraT('Purgée le ','Purged on ')+date(j.purged):j.protected?window.supraT('Lot protégé · opération en cours ou interrompue','Protected batch · operation running or interrupted'):
   j.expires?window.supraT('Expiration le ','Expires on ')+date(j.expires):window.supraT('Conservation illimitée','Unlimited retention')
  const enabled=!j.purged&&!j.protected
  return '<details data-index="'+i+'"><summary>'+title+' · '+date(j.time)+' · '+bytes(j.bytes)+'</summary>'+
   '<p>'+state+' · '+(j.albums.length-remaining.length)+' / '+j.albums.length+window.supraT(' albums restaurés</p>',' albums restored</p>')+
   window.supraT('<fieldset><legend>Albums du lot</legend>','<fieldset><legend>Albums in batch</legend>')+j.albums.map(a=>'<label>'+
   (enabled&&!a.restored?'<input type="checkbox" value="'+esc(a.id)+'">':'')+esc(a.name)+(a.restored?window.supraT(' · Restauré',' · Restored'):'')+'</label>').join('')+'</fieldset>'+
   (enabled?'<div class="actions">'+(remaining.length?window.supraT('<button data-op="some" disabled>Restaurer la sélection</button><button data-op="all">Restaurer tout le lot restant</button>','<button data-op="some" disabled>Restore selection</button><button data-op="all">Restore remainder of batch</button>'):'')+
    window.supraT('<button data-op="purge" class="danger">Purger la sauvegarde</button></div>','<button data-op="purge" class="danger">Purge backup</button></div>'):'')+'</details>'
 }
 async function load(){
  const data=await request('/api/backups')
  days=data.days
  $('backupDays').value=days
  $('backupDays').disabled=$('saveDays').disabled=false
  $('backupSize').textContent=' · '+bytes(data.bytes)
  $('backupHistory').innerHTML=data.jobs.map(render).join('')||window.supraT('<p>Aucune sauvegarde.</p>','<p>No backups.</p>')
  for(const d of $('backupHistory').querySelectorAll('details')){
   const job=data.jobs[d.dataset.index]
   const selected=()=>Array.from(d.querySelectorAll('input:checked'),x=>x.value)
   d.onchange=()=>{d.querySelector('[data-op="some"]').disabled=!selected().length}
   for(const b of d.querySelectorAll('button'))b.onclick=()=>{
    if(b.dataset.op==='purge'){
     confirmAction(window.supraT('Purger cette sauvegarde ?','Purge this backup?'),date(job.time)+' · '+bytes(job.bytes)+window.supraT(' de copies seront supprimées définitivement. Les fichiers de la bibliothèque et l’historique seront conservés.',' of copies will be permanently deleted. Library files and history will be kept.'),async()=>{
      await request('/api/backups',{kind:job.kind,id:job.id,confirm:true})
      return window.supraT('Sauvegarde purgée.','Backup purged.')
     },true)
    }else{
     const ids=b.dataset.op==='some'?selected():job.albums.filter(a=>!a.restored).map(a=>a.id)
     confirmAction(window.supraT('Restaurer ','Restore ')+ids.length+window.supraT(' album(s) ?',' album(s)?'), window.supraT('Les fichiers et leurs noms d’origine seront rétablis. Une modification ultérieure bloque le remplacement du fichier concerné.','Original files and names will be restored. Any file changed since the backup will be skipped.'),()=>restore(job,ids))
    }
   }
  }
 }
 async function restore(job,ids){
  const maintenance=job.kind==='maintenance'
  await request(maintenance?'/batch/restore':'/corrections/restore',maintenance?{id:job.id,ids}:{key:job.id,ids,confirm:true})
  say(window.supraT('Restauration en cours…','Restoring…'))
  for(;;){
   await new Promise(resolve=>setTimeout(resolve,1500))
   const state=await request(maintenance?'/batch':'/collection/state')
   if(maintenance){
    if(state.job?.id!==job.id)return window.supraT('Consulte l’historique de maintenance.','Check maintenance history.')
    if(state.running)continue
    if(state.job.status==='paused')return window.supraT('Restauration en pause. Reprends le lot dans Traitement → Maintenance.','Restore paused. Resume the batch in Processing → Maintenance.')
    const failed=state.job.entries.filter(e=>ids.includes(e.id)&&e.status!=='restored')
    if(failed.length)return failed.length+window.supraT(' album(s) non restauré(s) · ',' album(s) not restored · ')+(failed[0].note||window.supraT('Consulte la maintenance.','Check maintenance.'))
   }else{
    if(state.busy)continue
    if(state.error)return state.error
   }
   return window.supraT('Restauration terminée.','Restore complete.')
  }
 }
 async function perform(action){
  if(working)return
  working=true
  try{
   say('')
   const message=action?await action():''
   if(message)say(message)
   await load()
   if(action)measureStorage()
  }catch(e){say(e.message)}
  finally{working=false}
 }
 function confirmAction(title,text,action,danger=false){
  if(working)return
  $('backupPrompt').textContent=title
  $('backupInfo').textContent=text
  $('backupConfirm').className=danger?'danger':'primary'
  $('backupConfirm').onclick=()=>{$('backupDialog').close();perform(action)}
  $('backupDialog').showModal()
 }
 $('backupCancel').onclick=()=>$('backupDialog').close()
 $('backupPolicy').onsubmit=e=>{
  e.preventDefault()
  const n=$('backupDays').valueAsNumber
  if(n===days)return say(window.supraT('Durée déjà enregistrée.','Retention period already saved.'))
  confirmAction(window.supraT('Modifier la conservation ?','Change retention?'),n?window.supraT('Les sauvegardes de plus de ','Backups older than ')+n+window.supraT(' jours pourront être supprimées définitivement dès la prochaine purge.',' days may be permanently deleted at the next purge.'):window.supraT('La purge automatique sera désactivée.','Automatic purging will be disabled.'),async()=>{
   await request('/api/backups',{days:n,confirm:true})
   return window.supraT('Durée enregistrée.','Retention saved.')
  },n>0&&(!days||n<days))
 }
 $('backups').ontoggle=()=>{if($('backups').open&&days===undefined)perform()}
 $('reloadBackups').onclick=()=>perform()
})()
