/* Compare only server-identified sources. The browser never supplies a file path or a tag value. */
;(()=>{
 if(window.supraModules?.metadata===false)return
 const fields={title:window.supraT('Titre',"Title"),artist:window.supraT('Artiste',"Artist"),album:'Album',albumartist:window.supraT('Artiste de l’album',"Album artist"),date:'Date',originalyear:window.supraT('Année originale',"Original year"),genre:'Genre',composer:window.supraT('Compositeur',"Composer"),tracknumber:window.supraT('Piste',"Track"),discnumber:window.supraT('Disque',"Disc")}
 const body=$('correctBody')
 const tr=window.supraT
 const tabSize=new ResizeObserver(([entry])=>{
  body.style.setProperty('--modeHeight',entry.target.offsetHeight+'px')
 })
 function scope(){
  const output=$('fieldScope')
  if(!output||$('corrEdit').hidden)return
  const source=$('corrSource')
  if(!source.selectedOptions.length)return
  output.textContent=tr('Cible · ','Target · ')+$('corrTarget').value+tr(' · Par défaut · ',' · Default · ')+source.selectedOptions[0].text
 }

 const selected=q=>Array.from(body.querySelectorAll(q+':checked'),x=>x.value)
 const post=async(path,data)=>{
  const response=await fetch('/corrections/'+path,{method:'POST',headers:{'Content-Type':'application/json','X-SupraBox':token},body:JSON.stringify(data)})
  if(!response.ok)throw Error((await response.json().catch(()=>({}))).error||window.supraT('Opération refusée. Recharge la page.',"Request denied. Reload the page."))
  if(response.status===200)return response.json()
 }
 let drafts=new Map(),albums=[],generation=0,preview='',busy=false
 function status(message,error=false){
  $('corrStatus').textContent=message
  $('corrStatus').className=error?'error':''
 }
 function invalidate(){
  preview=''
  if($('fieldBar'))$('fieldBar').hidden=false
  $('corrPreview').replaceChildren()
 }
 async function historyList(){
  const host=$('corrHistory')
  const history=await api('/corrections/history')
  if(!host.isConnected)return
  const labels={purged:window.supraT('Sauvegarde purgée',"Backup purged"),applying:window.supraT('Application interrompue',"Application interrupted"),applied:window.supraT('Appliquée',"Applied"),restored:window.supraT('Restaurée',"Restored"),restoring:window.supraT('Restauration interrompue',"Restore interrupted")}
  $('corrHistory').innerHTML=history.map(j=>'<article><b>'+new Date(j.time*1000).toLocaleString(window.supraT('fr-FR','en-US'))+' · '+esc(labels[j.status])+'</b><p>'+esc(j.albums.join(' • '))+' · '+j.count+window.supraT(' fichier(s)</p>',' file(s)</p>')+
   '<details data-journal="'+esc(j.id)+window.supraT('"><summary>Voir les changements</summary><div></div></details>',"\"><summary>View changes</summary><div></div></details>")+
   (['restored','purged'].includes(j.status)?'':'<button data-restore-correction="'+esc(j.id)+'">'+(j.remaining<j.count?window.supraT('Restaurer le reste du lot',"Restore rest of batch"):window.supraT('Restaurer ce lot',"Restore this batch"))+'</button>')+'</article>').join('')||window.supraT('<p>Aucune correction enregistrée.</p>',"<p>No saved corrections.</p>")
  for(const d of $('corrHistory').querySelectorAll('[data-journal]')){
   d.ontoggle=async()=>{
    if(!d.open||d.querySelector('div').childElementCount)return
    try{d.querySelector('div').innerHTML=changes((await api('/corrections/history/'+d.dataset.journal)).items,true)}
    catch(e){d.querySelector('div').textContent=e.message}
   }
  }
 }
 function bindArtists(album){
  const host=$('artistChoices')
  $('artistFind').onclick=()=>requestWork(async seq=>{
   resetSelection()
   const ticket=generation
   host.replaceChildren()
   status(tr('Recherche dans la bibliothèque…','Searching the library…'))
   const {artists}=await post('compare',{artists:true,id:album?.id})
   if(ticket!==generation)return
   status(artists.length?'':tr('Aucune variante avec le même identifiant MusicBrainz.','No variants with the same MusicBrainz ID.'))
   for(const artist of artists){
    const box=document.createElement('fieldset')
    box.innerHTML='<legend>'+tr('Nom à conserver','Name to keep')+'</legend>'+
     '<a target="_blank" rel="noopener noreferrer" href="https://musicbrainz.org/artist/'+encodeURIComponent(artist.id)+'">MusicBrainz ↗</a>'+
     '<p>'+tr('Tous les albums de cet artiste, FLAC et Opus. Les invités et les chemins restent inchangés.','All albums by this artist, FLAC and Opus. Guest credits and paths stay unchanged.')+'</p>'+
     artist.names.map((n,i)=>'<label><input type="radio" name="artist-'+esc(artist.id)+'" value="'+i+'" '+(i?'':'checked')+'> <b>'+esc(n.name)+'</b> · '+n.count+tr(' fichiers',' files')+' · '+esc(n.albums.join(' · '))+'</label>').join('')+
     '<button class="primary">'+tr('Simuler l’harmonisation','Preview name changes')+'</button>'
    box.onchange=resetSelection
    box.querySelector('button').onclick=()=>{
     const name=artist.names[box.querySelector('input:checked').value].name
     resetSelection()
     requestWork(async ticket=>{
      status(tr('Vérification des crédits et des fichiers…','Checking credits and files…'))
      const result=await post('simulate',{artist:{id:artist.id,name}})
      if(ticket===generation)showPreview(result)
     })
    }
    host.append(box)
   }
  })
 }
 function enter(list,album=null,editionFirst=false,copy=''){
  if(busy)return feedback(window.supraT('Une correction est en cours.',"A correction is in progress."))
  generation++
  albums=[]
  preview=''
  navigate('correct')
  $('correct').querySelector('[data-back]').textContent=album?'← Album':window.supraT('← Bibliothèque',"← Library")
  drafts.clear()
  const single=list.length===1
  body.dataset.album=album?.id||''
  body.dataset.copyFormat=copy.split('-')[1]||''
  $('metadataHeading').textContent=album?window.supraT('Modifier les métadonnées',"Edit metadata"):window.supraT('Correction par lot',"Batch correction")
  tabSize.disconnect()
  const head=album?'<p class="metaAlbum">'+esc(album.artist)+' · '+esc(album.album)+'</p>'+
   '<nav class="metaModes subtabs" aria-label="'+tr('Type de correction','Correction type')+'">'+
   '<button id="metaEdition" aria-pressed="false" aria-controls="reconcile">MusicBrainz</button>'+
   '<button id="metaFields" aria-pressed="true" aria-controls="metaDetails">'+tr('Champs et titres','Fields and titles')+'</button></nav>':''
  const log=window.supraT('<details id="corrLog"><summary>Historique et restauration · corrections par champ</summary><div id="corrHistory"></div></details>',"<details id=\"corrLog\"><summary>History and restore · field corrections</summary><div id=\"corrHistory\"></div></details>")
  body.innerHTML=head+'<div id="corrPending"></div><section id="metaDetails" aria-labelledby="'+(album?'metaFields':'metadataHeading')+'">'+
   (album?window.supraT('<p>Garde l’édition actuelle. Corrige un titre à la main ou copie les champs choisis depuis un autre format ou MusicBrainz.</p>',"<p>Keep the current release. Edit a title manually or copy selected fields from another format or MusicBrainz.</p>"):'')+
   '<div class="actions"><button id="artistFind">'+tr('Harmoniser les noms d’artistes','Harmonize artist names')+'</button></div><div id="artistChoices"></div>'+
   '<fieldset id="corrPick"><legend>'+(album?window.supraT('Sources de comparaison',"Comparison sources"):window.supraT('Albums à comparer',"Albums to compare"))+'</legend>'+
   (single?'':window.supraT('<p>Albums de la sélection courante · 300 maximum par lot</p><div class="actions"><button id="corrAll">Tout cocher</button><button id="corrNone">Décocher</button></div>',"<p>Current selection · up to 300 albums per batch</p><div class=\"actions\"><button id=\"corrAll\">Select all</button><button id=\"corrNone\">Clear all</button></div>"))+
   '<div class="corrAlbums" '+(album?'hidden':'')+'>'+list.map(a=>'<label><input type="checkbox" class="corrAlbum" '+(single?'checked':'')+' value="'+esc(a.id)+'">'+esc(a.artist)+' · '+esc(a.album)+(a.genericTitles?window.supraT(' · Titre générique'," · Generic title"):'')+'</label>').join('')+'</div>'+
   window.supraT('<label><input type="checkbox" id="corrOnline" checked> Inclure les tags MusicBrainz des éditions actuelles</label>',"<label><input type=\"checkbox\" id=\"corrOnline\" checked> Include MusicBrainz tags for current releases</label>")+
   window.supraT('<button class="primary" id="corrCompare">Comparer les pistes</button></fieldset>',"<button class=\"primary\" id=\"corrCompare\">Compare tracks</button></fieldset>")+
   '<p role="status" id="corrStatus"></p><fieldset id="corrEdit" hidden></fieldset><div id="corrPreview"></div>'+log+'</section>'+
   (album?retagForm(album,copy):'')
  if(album){
   tabSize.observe(body.querySelector('.metaModes'))
   bindEditions(album)
   if(editionFirst)mode(true)
   function mode(edition){
    if(busy||workflowBusy)return
    $('metaFields').setAttribute('aria-pressed',String(!edition))
    $('metaEdition').setAttribute('aria-pressed',String(edition))
    $('metaDetails').hidden=edition
    $('reconcile').hidden=!edition
   }
   function switchMode(edition){
    mode(edition)
    body.querySelector('.metaModes').scrollIntoView({block:'start'})
   }
   $('metaFields').onclick=()=>switchMode(false)
   $('metaEdition').onclick=()=>switchMode(true)
  }
  updateWorkflow()
  historyList().catch(e=>status(e.message,true))
  if(!single)for(const id of ['corrAll','corrNone'])$(id).onclick=()=>{
   body.querySelectorAll('.corrAlbum').forEach(x=>x.checked=id==='corrAll')
   resetSelection()
  }
  bindArtists(album)
  $('corrPick').onchange=resetSelection
  $('corrCompare').onclick=()=>requestWork(compare)
 }
 function resetSelection(){
  generation++
  albums=[]
  invalidate()
  $('corrEdit').hidden=true
  status('')
 }
 async function requestWork(work){
  if(busy)return
  busy=true
  const seq=generation
  for(const node of body.querySelectorAll('fieldset,button'))node.disabled=true
  try{await work(seq)}catch(e){
   status(e.message,true)
   await refresh()
   $('corrStatus').scrollIntoView({block:'center'})
  }
  finally{
   busy=false
   scope()
   for(const node of body.querySelectorAll('fieldset,button'))node.disabled=false
   updateWorkflow()
  }
 }
 async function compare(seq){
  const ids=selected('.corrAlbum')
  if(!ids.length||ids.length>300)throw Error(window.supraT('Sélectionne de 1 à 300 albums.',"Select 1 to 300 albums."))
  albums=[]
  invalidate()
  $('corrEdit').hidden=true
  const online=$('corrOnline').checked
  for(const id of ids){
   status(window.supraT('Comparaison · ',"Comparison · ")+(albums.length+1)+' / '+ids.length)
   albums.push(await post('compare',{id,online}))
   if(seq!==generation||visiblePage!=='correct')return
  }
  const formats=['FLAC','Opus'].filter(k=>albums.some(a=>a.rows.some(r=>r.sources[k])))
  $('corrEdit').innerHTML=window.supraT('<legend>Champs à corriger</legend><div class="actions"><label>Copie à modifier <select id="corrTarget">',"<legend>Fields to correct</legend><div class=\"actions\"><label>Target copy <select id=\"corrTarget\">")+formats.map(k=>'<option>'+k+'</option>').join('')+window.supraT('</select></label><label>Valeur par défaut <select id="corrSource"></select></label></div>',"</select></label><label>Default value <select id=\"corrSource\"></select></label></div>")+
   '<div class="corrFields">'+Object.entries(fields).map(([k,v])=>'<label><input type="checkbox" class="corrField" value="'+k+'" '+(k==='title'?'checked':'')+'> '+v+'</label>').join('')+'</div>'+
   window.supraT('<label><input type="checkbox" id="corrRename"> Renommer les fichiers sélectionnés selon le titre final (02 - Titre), avec les paroles .lrc associées</label>',"<label><input type=\"checkbox\" id=\"corrRename\"> Rename selected files using the final title (02 - Title), including any associated .lrc lyrics</label>")+
   window.supraT('<p>Sur la piste à corriger, choisis « Saisie manuelle » pour le titre. « Conserver » laisse les autres valeurs intactes. MusicBrainz ne sera pas modifié.</p>',"<p>For the track to correct, choose “Manual entry” for the title. “Keep” leaves other values intact. MusicBrainz will not be modified.</p>")+
   window.supraT('<details><summary>Règles de copie</summary><p>Seules les valeurs renseignées sont copiées. Les titres génériques et les associations incertaines sont ignorés. Choisis les champs et la source du lot avant les exceptions par piste. Modifier ces réglages réinitialise les sources individuelles.</p></details>',"<details><summary>Copy rules</summary><p>Only populated values are copied. Generic titles and uncertain matches are ignored. Choose batch fields and source before setting track exceptions. Changing these settings resets individual sources.</p></details>")+
   window.supraT('<div id="corrRows"></div><button id="corrSim" class="primary">Simuler les modifications</button>',"<div id=\"corrRows\"></div><button id=\"corrSim\" class=\"primary\">Preview changes</button>")
  if(formats.includes(body.dataset.copyFormat))$('corrTarget').value=body.dataset.copyFormat
  const sim=$('corrSim')
  const actions=document.createElement('div')
  actions.className='actions'
  sim.before(actions)
  actions.append(sim)
  const output=document.createElement('strong')
  output.id='fieldScope'
  decisionBar(actions,output)
  output.parentElement.id='fieldBar'
  $('corrEdit').hidden=false
  $('corrEdit').scrollIntoView({block:'start'})
  function defaults(){
   const other=$('corrTarget').value==='Opus'?'FLAC':'Opus'
   $('corrSource').innerHTML=(online?'<option>MusicBrainz</option>':'')+(formats.includes(other)?'<option>'+other+'</option>':'')+window.supraT('<option value="keep">Conserver</option>',"<option value=\"keep\">Keep</option>")
   if(body.dataset.album)$('corrSource').value='keep'
   render()
  }
  $('corrEdit').oninput=e=>{
   if(!e.target.matches('[data-title]'))return
   invalidate()
   drafts.set(e.target.dataset.title,e.target.value)
   status(window.supraT('Titre modifié. Simule avant de valider.',"Title changed. Preview before applying."))
  }
  $('corrEdit').onchange=e=>{
   invalidate()
   if(e.target.matches('[data-choice]')){
    const input=e.target.parentElement.querySelector('[data-title]')
    if(input){
     input.hidden=e.target.value!=='manual'
     if(!input.hidden){input.focus();input.select()}
    }
   }
   if(e.target.id==='corrTarget')defaults()
   else if(e.target.classList.contains('corrField')||e.target.id==='corrSource')render()
   status(window.supraT('Choix modifiés. Simule avant de valider.',"Options changed. Preview before applying."))
  }
  defaults()
  $('corrSim').onclick=()=>requestWork(simulate)
  $('corrTarget').focus({preventScroll:true})
  status(window.supraT('Comparaison terminée. Les fichiers d’origine sont intacts.',"Comparison complete. Original files are intact."))
 }
 function render(){
  scope()
  const target=$('corrTarget').value
  const keys=selected('.corrField')
  const previous=new Map()
  for(const d of $('corrRows').querySelectorAll('details')){
   previous.set(d.dataset.comparison,{open:d.open,skip:new Set(Array.from(d.querySelectorAll('[data-track]:not(:checked)'),el=>el.dataset.track))})
  }
  const other=target==='FLAC'?'Opus':'FLAC'
  $('corrRows').innerHTML=albums.map((a,i)=>'<details data-comparison="'+i+'" '+((previous.get(String(i))?.open??(albums.length===1))?'open':'')+'><summary>'+esc(a.name)+' · '+a.rows.length+window.supraT(' piste'," track")+(a.rows.length>1?'s':'')+'</summary>'+
   a.notes.map(n=>'<p class="mid">'+esc(n)+'</p>').join('')+'<div class="corrTracks"></div></details>').join('')
  for(const d of $('corrRows').querySelectorAll('details')){
   const load=()=>{
    if((!d.open&&!previous.get(d.dataset.comparison)?.skip.size)||d.querySelector('.corrTracks').childElementCount)return
    const a=albums[Number(d.dataset.comparison)]
    d.querySelector('.corrTracks').innerHTML=a.rows.map((r,j)=>{
     const t=r.sources[target]
     if(!t)return window.supraT('<p>Piste sans ',"<p>Track without ")+target+window.supraT(' · ignorée</p>'," · skipped</p>")
     const generic=Object.values(r.sources).some(s=>s.generic)
     return '<section><label><input type="checkbox" data-track="'+j+'" '+(previous.get(d.dataset.comparison)?.skip.has(String(j))?'':'checked')+'> '+trackLabel(t.file)+' · '+esc(t.file.rel)+'</label>'+
      (generic?window.supraT('<span class="mid">Titre générique</span>',"<span class=\"mid\">Generic title</span>"):'')+
      (!r.pair&&r.sources[other]?window.supraT('<p>Correspondance à vérifier. Copie entre formats bloquée.</p>',"<p>Check match. Copying between formats is blocked.</p>"):'')+
      (t.file.release?'<a href="https://musicbrainz.org/release/'+encodeURIComponent(t.file.release)+window.supraT('">Édition ',"\">Release ")+target+' ↗</a>':'')+
      keys.map(k=>{
       const allowed=r.pair&&r.sources[other]?.values[k]&&(!['album','date','discnumber','tracknumber'].includes(k)||t.file.release===r.sources[other].file.release)
       const options=['keep',...(t.mb[k]?['MusicBrainz']:[]),...(allowed?[other]:[]),...(k==='title'?['manual']:[])]
       const key=target+'/'+a.key+'/'+j
       const manual=k==='title'?'<input hidden maxlength="500" data-title="'+esc(key)+window.supraT('" aria-label="Titre manuel · ',"\" aria-label=\"Manual title · ")+(j+1)+'" value="'+esc(drafts.get(key)??t.values.title?.[0]??'')+'">':''
       const original=t.values[k]?.join(' · ')||''
       const cells=['FLAC','Opus','MusicBrainz'].map(source=>{
        const text=(source==='MusicBrainz'?t.mb[k]:r.sources[source]?.values[k])?.join(' · ')||''
        const content=source===target||!text?esc(text||'—'):metadataPair(original,text).proposal
        return '<div'+(source===target?' class="currentField"':'')+'><small>'+source+(source===target?tr(' · actuel',' · current'):'')+'</small>'+content+'</div>'
       }).join('')
       return '<div class="corrLine"><b>'+fields[k]+'</b>'+cells+
        '<div><select data-choice="'+j+'/'+k+'" aria-label="Source · '+fields[k]+' · '+(j+1)+'">'+options.map(v=>'<option value="'+v+'" '+(v===$('corrSource').value?'selected':'')+'>'+(v==='keep'?window.supraT('Conserver',"Keep"):v==='manual'?window.supraT('Saisie manuelle',"Manual entry"):v)+'</option>').join('')+'</select>'+manual+'</div></div>'
      }).join('')+'</section>'
    }).join('')
   }
   d.ontoggle=load
   load()
  }
 }
 function changes(items,history=false){
  const significant=items.filter(r=>r.titleChange==='different').length
  const style=items.filter(r=>r.titleChange==='style').length
  return (significant+style?window.supraT('<p>Titres · ',"<p>Titles · ")+significant+window.supraT(' écart(s) significatif(s) · '," significant difference(s) · ")+style+window.supraT(' variation(s) de casse ou ponctuation</p>'," case or punctuation difference(s)</p>"):'')+
   tagDiff(items,r=>Object.fromEntries(Object.entries(r.updates).map(([k,v])=>[k,[r.before[k],v]])),(r,i,grid)=>'<article><b>'+esc(r.name)+'</b><p>'+(r.disc?trackLabel(r)+' · ':'')+esc(r.rel)+(r.titleChange==='style'?window.supraT(' · Casse ou ponctuation'," · Case or punctuation"):'')+(r.dest===r.rel?'':' → '+esc(r.dest))+'</p>'+
    grid+'</article>',{history})
 }
 async function simulate(seq){
  invalidate()
  const source=$('corrSource').value
  const selections=albums.map((a,i)=>{
   const detail=body.querySelector('[data-comparison="'+i+'"]')
   const choices={}
   for(const el of detail.querySelectorAll('[data-choice]'))if(el.value!==source)choices[el.dataset.choice]=el.value
   const titles={}
   for(const input of detail.querySelectorAll('[data-title]:not([hidden])')){
    titles[input.dataset.title.split('/').pop()]=input.value.trim()
   }
   return {key:a.key,target:$('corrTarget').value,source,choices,titles,fields:selected('.corrField'),rename:$('corrRename').checked,
    skip:Array.from(detail.querySelectorAll('[data-track]:not(:checked)'),el=>Number(el.dataset.track))}
  })
  status(window.supraT('Simulation et contrôle des fichiers…',"Previewing and checking files…"))
  $('fieldScope').textContent=$('corrStatus').textContent
  $('fieldScope').setAttribute('role','status')
  const result=await post('simulate',{selections})
  if(seq!==generation)return
  showPreview(result)
 }
 function showPreview(result){
  preview=result.key
  if($('fieldBar'))$('fieldBar').hidden=true
  $('corrPreview').innerHTML=window.supraT('<h2>Simulation · ',"<h2>Preview · ")+result.items.length+window.supraT(' fichier(s)</h2><p>',' file(s)</h2><p>')+mb(result.bytes)+window.supraT(' à sauvegarder · Aucun réencodage</p>'," to back up · No re-encoding</p>")+
   changes(result.items)+
   window.supraT('<div class="actions"><button class="primary" id="corrApply">Appliquer les corrections</button></div>',"<div class=\"actions\"><button class=\"primary\" id=\"corrApply\">Apply corrections</button></div>")
  decisionBar($('corrApply').parentElement,result.items.length+window.supraT(' fichier(s) · ',' file(s) · ')+mb(result.bytes)+window.supraT(' à sauvegarder',' to back up'))
  $('corrApply').onclick=()=>execute('apply',result.key)
  status(window.supraT('Simulation prête. Aucune écriture effectuée.',"Preview ready. Nothing has been written."))
  const heading=$('corrPreview').querySelector('h2')
  heading.tabIndex=-1
  heading.focus({preventScroll:true})
  $('corrPreview').scrollIntoView({block:'start'})
 }
 function execute(action,key){
  requestWork(async()=>{
   if(action==='apply'&&key!==preview)throw Error(window.supraT('Relance la simulation.',"Run the preview again."))
   const source=action==='apply'&&body.dataset.album===current?.id?current:null
   await post(action,{key,confirm:true})
   $('artistChoices').replaceChildren()
   invalidate()
   $('corrEdit').hidden=true
   $('corrStatus').scrollIntoView({block:'center'})
   let s
   do{
    s=await api('/collection/state')
    status(window.supraLanguage.message(s.message)||window.supraT('Traitement en cours…',"Processing…"))
    if(s.busy)await new Promise(resolve=>setTimeout(resolve,900))
   }while(s.busy)
   await historyList()
   status(window.supraLanguage.message(s.error||s.message),!!s.error)
   await refresh()
   if(source&&!s.error&&visiblePage==='correct'&&source===current){
    const anchor=source.files.find(f=>f.root==='archive')||source.files[0]
    const target=index.albums.find(a=>a.id===source.id)||index.albums.find(a=>a.cover===anchor?.id)
    if(target){
     await openAlbum(target.id,false)
     if(visiblePage==='correct')history.back()
     return
    }
   }
   if(current&&index.albums.some(a=>a.id===current.id)){
    await openAlbum(current.id,false)
    if(body.dataset.album===current.id)resetEdition(current)
   }
  })
 }
 body.addEventListener('metadata-published',()=>{
  generation++
  invalidate()
  drafts.clear()
  $('corrEdit').hidden=true
  if(body.dataset.album){
   if(!current||!index.albums.some(a=>a.id===current.id)){
    body.textContent=window.supraT('Album modifié. Retrouve son édition dans la bibliothèque.',"Album changed. Find its release in the library.")
    return
   }
   body.dataset.album=current.id
   body.querySelector('.corrAlbum').value=current.id
   body.querySelector('.metaAlbum').textContent=current.artist+' · '+current.album
   resetEdition(current)
  }
  status(window.supraT('Les fichiers ont changé. Recommence la comparaison.',"The files have changed. Compare again."))
 })
 document.addEventListener('click',e=>{
  const button=e.target.closest('button')
  if(!button)return
  if(button.id==='editTags')enter([current],current,!!button.dataset.copy&&window.supraModules?.musicbrainz!==false,button.dataset.copy)
  if(button.id==='correctMany')enter(correctionAlbums)
  if(button.dataset.restoreCorrection)confirmInline(button,window.supraT('Restaurer les fichiers et leurs noms d’origine pour ce lot ?',"Restore files and original names for this batch?"),()=>execute('restore',button.dataset.restoreCorrection))
 })
})()
