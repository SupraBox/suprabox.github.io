;(()=>{
 if(window.supraModules?.organize===false)return
 const panel=$('organize'), result=$('orgResult'), status=$('orgStatus')
 const target=new URLSearchParams(location.search).get('legacyOrganize')
 let list=[], shown=[], ready=false
 const checked=new Set()
 const storageKey='suprabox.organize'
 const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))
 function remember(task){
  try{
   if(task)sessionStorage.setItem(storageKey,JSON.stringify(task))
   else sessionStorage.removeItem(storageKey)
  }catch{}
 }
 function saved(){
  try{return JSON.parse(sessionStorage.getItem(storageKey))}catch{return null}
 }
 function displayProgress(task,s){
  const title={apply:window.supraT('Rangement','Organization'),restore:window.supraT('Restauration','Restore'),simulate:'Simulation'}[task.action]
  const seconds=Math.max(0,Math.floor((Date.now()-task.started)/1000))
  const counter=s.total?Math.floor(100*s.done/s.total)+' % · '+s.done+'/'+s.total+' · ':''
  status.innerHTML='<strong>'+title+window.supraT(' en cours · ',' in progress · ')+seconds+' s</strong>'+
    window.supraT('<progress aria-label="Progression de l’étape" ','<progress aria-label="Step progress" ')+(s.total?'max="'+s.total+'" value="'+s.done+'"':'')+'></progress>'+
    '<span>'+counter+esc(window.supraLanguage.message(s.label))+'</span>'
 }
 async function follow(task,start){
  result.replaceChildren()
  displayProgress(task,{label:window.supraT('Préparation du lot…','Preparing batch…')})
  status.scrollIntoView({block:'center'})
  if(start){
   remember(task)
   try{await request(task.action,task.body,{'X-Organization':task.ticket})}
   catch(e){
    if(e.http){remember(null);throw e}
    // The response may have been lost. Only GET is safe from here on.
   }
  }
  let failures=0
  for(;;){
   let snapshot
   try{
    snapshot=await request('progress/'+task.ticket)
    failures=0
   }catch(e){
    if(e.http===404&&++failures>2){remember(null);throw e}
    displayProgress(task,{label:window.supraT('Suivi interrompu · nouvelle tentative automatique…','Monitoring interrupted · retrying automatically…')})
    await delay(1800)
    continue
   }
   if(!snapshot.running){
    if(snapshot.result?.error){remember(null);throw Error(snapshot.result.error)}
    if(!snapshot.result)throw Error(window.supraT('Suivi indisponible. Consulte l’historique.','Monitoring unavailable. Check history.'))
    return {...snapshot.result,seconds:snapshot.seconds}
   }
   displayProgress(task,snapshot)
   await delay(700)
  }
 }
 function createTask(action,body,batch){
  const ticket=Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('')
  return {ticket,action,body,url:location.pathname+location.search,started:Date.now(),layout:batch?.layout}
 }
 function totalsText(j){
  return j.tracks?count(j.folders,window.supraT('dossier','folder'))+' · '+j.tracks.archive+' FLAC · '+j.tracks.library+' Opus · '+j.harmonized+window.supraT(' avec casse harmonisée · ',' with consistent case · ')+j.blocked+window.supraT(' bloqué(s)',' blocked'):''
 }

 async function request(action,body,extra={}){
  const res=await fetch('/organize/'+action,body?{method:'POST',headers:{...extra,'X-SupraBox':token|| (await api('/api')).token,'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
  const data=await res.json()
  if(!res.ok)throw Object.assign(Error(data.error||window.supraT('Opération impossible. Recharge la page.','Operation failed. Reload the page.')),{http:res.status})
  return data
 }
 function update(){
  if(!$('orgFields').disabled)remember(null)
  result.replaceChildren()
  status.textContent=''
  $('orgCount').textContent=checked.size+window.supraT(' sélectionné(s) · ',' selected · ')+shown.length+window.supraT(' visible(s)',' visible')
  $('orgPreview').disabled=!checked.size||checked.size>300
  $('orgAll').disabled=shown.length>300
  if(checked.size>300)status.textContent=window.supraT('Limite de 300 albums par lot.','Limit of 300 albums per batch.')
 }
 function render(){
  const q=norm($('orgSearch').value),scope=$('orgScope').value
  shown=list.filter(a=>norm(a.artist+' '+a.album).includes(q)&&(scope==='both'||(scope==='archive'?a.flac:a.opus)))
  $('orgAlbums').innerHTML=shown.map(a=>'<label class="line"><input type="checkbox" value="'+esc(a.id)+'" '+(checked.has(a.id)?'checked':'')+'><span>'+esc(a.album)+'<em>'+esc(a.artist)+' · '+a.flac+' FLAC · '+a.opus+' Opus</em></span></label>').join('')||window.supraT('<p>Aucun album compatible.</p>','<p>No compatible albums.</p>')
  update()
 }
 async function history(){
  const jobs=await request('history')
  $('orgHistory').innerHTML=jobs.map(j=>'<article><b>'+new Date(j.time*1000).toLocaleString(window.supraT('fr-FR','en-US'))+'</b><p>'+esc(totalsText(j))+'</p><p>'+esc(j.names.join(' · '))+'</p>'+(j.status==='restored'?window.supraT('Annulé','Cancelled'):'<div><button data-undo="'+esc(j.id)+'">'+(j.status==='applied'?window.supraT('Annuler ce lot','Cancel this batch'):window.supraT('Rétablir les chemins après interruption','Restore paths after interruption'))+'</button></div>')+'</article>').join('')||window.supraT('<p>Aucun déplacement.</p>','<p>No moves.</p>')
 }
 async function run(message,fn){
  if($('orgFields').disabled)return
  $('orgFields').disabled=true
  status.textContent=message
  try{await fn()}catch(e){
   if(!ready)await load().catch(()=>{})
   status.textContent=e.message
   await history().catch(()=>{})
  }
  finally{$('orgFields').disabled=false}
 }
 async function load(batch){
  const collection=await api('/collection')
  list=collection.albums.filter(a=>a.flac||a.opus).sort((a,b)=>a.artist.localeCompare(b.artist,'fr')||a.album.localeCompare(b.album,'fr'))
  checked.clear()
  const album=list.find(a=>a.id===target)
  if(batch){
   $('orgScope').value=batch.scope
   $('orgSearch').value=''
   const available=new Set(list.map(a=>a.id))
   if(batch.indexed!==collection.time||batch.ids.some(id=>!available.has(id))){
    render()
    throw Error(window.supraT('Index modifié. Relance le contrôle de santé.','Index changed. Run the health check again.'))
   }
   batch.ids.forEach(id=>checked.add(id))
  }else if(album){checked.add(target);$('orgSearch').value=album.album}
  render()
  await history()
  ready=true
 }
 panel.ontoggle=()=>{if(panel.open&&!ready)run(window.supraT('Chargement…','Loading…'),load)}
 $('orgSearch').oninput=()=>{checked.clear();render()}
 $('orgScope').onchange=()=>{for(const a of list)if($('orgScope').value==='archive'&&!a.flac||$('orgScope').value==='library'&&!a.opus)checked.delete(a.id);render()}
 $('orgAlbums').onchange=e=>{const el=e.target;el.checked?checked.add(el.value):checked.delete(el.value);update()}
 $('orgAll').onclick=()=>{shown.forEach(a=>checked.add(a.id));render()}
 $('orgClear').onclick=()=>{checked.clear();render()}
 async function finish(task,start){
  const j=await follow(task,start)
  displayProgress(task,{label:window.supraT('Actualisation de la liste des albums…','Refreshing album list…')})
  let warning=''
  try{
   await load()
   if(!$('setup').hidden)await loadAlbums()
  }catch{warning+=window.supraT(' Actualise la page pour retrouver la liste des albums.',' Refresh the page to reload the album list.')}
  status.innerHTML='<strong>'+(task.action==='apply'?window.supraT('Déplacement terminé','Move complete'):window.supraT('Chemins d’origine rétablis','Original paths restored'))+
   ' · '+j.seconds+' s</strong><p>'+esc(totalsText(j))+'</p><small>'+esc(j.warning||window.supraT('Index actualisé.','Index refreshed.'))+
   ' · Jellyfin · '+esc(j.jelly)+'</small>'+(warning?'<p>'+esc(warning)+'</p>':'')+
   window.supraT('<button type="button">Fermer le bilan</button>','<button type="button">Close summary</button>')
  status.querySelector('button').onclick=()=>{remember(null);status.replaceChildren()}
  status.scrollIntoView({block:'center'})
 }
 function commit(action,body){
  run(window.supraT('Contrôle des dossiers…','Checking folders…'),()=>finish(createTask(action,{...body,confirm:true}),true))
 }
 $('orgHistory').onclick=e=>{
  const id=e.target.dataset.undo
  if(id)confirmInline(e.target,window.supraT('Rétablir les anciens chemins de tout ce lot ?','Restore the original paths for this entire batch?'),()=>commit('restore',{id}))
 }
 async function preview(batch,resume){
  const task=resume||createTask('simulate',{ids:[...checked],scope:$('orgScope').value},batch)
  const body=task.body
  const {rows,skipped,signature,layout,seconds}=await follow(task,!resume)
  if(task.layout&&task.layout!==layout){remember(null);throw Error(window.supraT('Modèle modifié. Relance le contrôle de santé.','Template changed. Run the health check again.'))}
  if(resume){
   await load()
   $('orgScope').value=body.scope
   $('orgSearch').value=''
   checked.clear()
   body.ids.forEach(id=>checked.add(id))
   render()
  }
  status.textContent=''
  const labels={case:window.supraT('Correction de casse','Case correction'),name:window.supraT('Harmonisation du nom','Name alignment'),tree:window.supraT('Changement d’arborescence','Folder structure change')}
  const kinds=Object.keys(labels).filter(k=>rows.some(r=>r.kind===k))
  const filters=kinds.map(k=>'<label class="line"><input type="checkbox" value="'+k+'" '+
   (!task.kinds||task.kinds.includes(k)?'checked':'')+'>'+labels[k]+' ('+rows.filter(r=>r.kind===k).length+')</label>').join('')
  result.innerHTML=window.supraT('<p>Simulation terminée · ','<p>Simulation complete · ')+seconds+' s · '+rows.length+window.supraT(' dossier(s) proposé(s) · ',' proposed folder(s) · ')+skipped.length+window.supraT(' bloqué(s)</p>',' blocked</p>')+
   skipped.map(s=>'<p class="error">'+esc(s)+'</p>').join('')+
   (rows.length?window.supraT('<fieldset id="orgKinds"><legend>Corrections à appliquer</legend><div class="filters">','<fieldset id="orgKinds"><legend>Corrections to apply</legend><div class="filters">')+filters+
    window.supraT('</div><small>Les dossiers décochés restent en place.</small></fieldset><p role="status" id="orgSelected"></p>','</div><small>Unchecked folders will stay in place.</small></fieldset><p role="status" id="orgSelected"></p>'):'')+
   rows.map(r=>'<article data-kind="'+r.kind+'"><b>'+(r.root==='archive'?'FLAC':'Opus')+' · '+r.tracks.length+window.supraT(' piste(s)</b>',' track(s)</b>')+
    '<span class="orgKind"> · '+labels[r.kind]+'</span><code>/'+esc(r.root+'/'+r.source)+'</code><code class="green">→ /'+esc(r.root+'/'+r.dest)+window.supraT('</code><details><summary>Contenu · ','</code><details><summary>Contents · ')+r.extras.length+window.supraT(' annexe(s)</summary>',' extra file(s)</summary>')+[...r.tracks,...r.extras].map(x=>'<code>'+esc(x)+'</code>').join('')+'</details></article>').join('')+
   (rows.length?window.supraT('<p>Pour restaurer une sauvegarde antérieure, annule d’abord ce déplacement. Les dossiers bloqués restent en place.</p><div><button class="primary">Déplacer les dossiers proposés</button></div>','<p>To restore an earlier backup, undo this move first. Blocked folders stay in place.</p><div><button class="primary">Move proposed folders</button></div>'):!skipped.length?window.supraT('<p>Aucun déplacement nécessaire pour ce format.</p>','<p>No moves needed for this format.</p>'):'')
  result.firstElementChild.scrollIntoView({block:'center'})
  if(!rows.length)return
  const button=result.querySelector('button')
  decisionBar(button.parentElement,$('orgSelected'))
  function filterRows(){
   result.querySelector('.confirm')?.remove()
   const selected=[...$('orgKinds').querySelectorAll('input:checked')].map(el=>el.value)
   task.kinds=selected
   remember(task)
   const visible=rows.filter(r=>selected.includes(r.kind))
   for(const article of result.querySelectorAll('article[data-kind]'))article.hidden=!selected.includes(article.dataset.kind)
   const total=visible.length
   $('orgSelected').textContent=total+window.supraT(' dossier(s) retenu(s) sur ',' folder(s) selected out of ')+rows.length+' · '+visible.filter(r=>r.root==='archive').length+' FLAC · '+visible.filter(r=>r.root==='library').length+' Opus'
   button.disabled=!total
   button.onclick=()=>commit('apply',{...body,signature,kinds:selected})
  }
  $('orgKinds').onchange=filterRows
  filterRows()
 }
 $('orgPreview').onclick=()=>run(window.supraT('Vérification des tags…','Checking tags…'),()=>preview())
 panel.addEventListener('auditPreview',({detail})=>{
  panel.open=true
  panel.scrollIntoView({block:'start'})
  run(window.supraT('Vérification des dossiers…','Checking folders…'),async()=>{
   result.replaceChildren()
   await load(detail)
   await preview(detail)

  })
 })
 const previous=saved()
 if(previous&&previous.url===location.pathname+location.search){
  panel.open=true
  run(window.supraT('Reprise du suivi…','Resuming monitoring…'),()=>previous.action==='simulate'?preview(null,previous):finish(previous,false))
 }else if(target){panel.open=true;panel.scrollIntoView({block:'center'})}
})()
