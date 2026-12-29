;(() => {
 const endpoint='/maintenance/health'
 const link=(id,text)=>'<a href="/demo/library/?album='+encodeURIComponent(id)+'">'+esc(text)+'</a>'
 const panel=$('healthPanel')
 panel.addEventListener('click',e=>{
  const button=e.target.closest('[data-repair-album]')
  if(button)window.openRepair({album:button.dataset.repairAlbum})
 })
 let timer,activeView
 function folders(r,section,stale){
  const f=r.folders
  if(!f)return window.supraT('<p>Relance une analyse pour contrôler le rangement.</p>','<p>Run a new scan to check organization.</p>')
  const labels={album:window.supraT('Artiste / Album','Artist / Album'),year:window.supraT('Artiste / Album (année)','Artist / Album (year)'),prefix:window.supraT('Artiste / Année - Album','Artist / Year - Album'),artist_year:window.supraT('Artiste / Artiste - Album (année)','Artist / Artist - Album (year)'),artist_prefix:window.supraT('Artiste / Artiste - Année - Album','Artist / Artist - Year - Album')}
  const title=x=>link(x.id,x.name)
  const paths=rows=>rows.map(path=>'<article>'+esc(path)+'</article>')
  const batches=[]
  for(const root of ['archive','library']){
   const ids=f.moves.filter(x=>x.root===root).map(x=>x.id)
   for(let i=0;i<ids.length;i+=300)batches.push({scope:root,ids:ids.slice(i,i+300),indexed:r.indexed,layout:f.layout})
  }
  $('auditReport').onclick=e=>{
   const button=e.target.closest('[data-folder-batch]')
   if(button&&!button.disabled)prepareFromAudit(batches[button.dataset.folderBatch])
  }
  return window.supraT('<h3>Rangement des dossiers</h3><p>Modèle contrôlé · ','<h3>Folder organization</h3><p>Checked template · ')+esc(labels[f.layout])+'</p>'+
   (stale?window.supraT('<p>Index ou modèle modifié. Relance une analyse avant de simuler.</p>','<p>Index or template changed. Run a new scan before simulating.</p>'):'')+
   (f.moves.length?window.supraT('<p>La simulation vérifie à nouveau les dossiers. Seul leur emplacement peut changer.</p>','<p>The simulation checks folders again. Only their location can change.</p>'):window.supraT('<p>Aucun déplacement proposé.</p>','<p>No moves proposed.</p>'))+
   (stale?'':batches.map((b,i)=>'<button data-folder-batch="'+i+window.supraT('">Préparer un lot · ','">Prepare batch · ')+(b.scope==='archive'?'FLAC':'Opus')+' · '+b.ids.length+' album(s)'+(batches.length>1?window.supraT(' · lot ',' · batch ')+(i+1)+'/'+batches.length:'')+'</button>').join(''))+
   section(window.supraT('Dossiers à déplacer','Folders to move'),f.moves.map(x=>'<article>'+title(x)+'<p>'+esc(x.root+'/'+x.source)+' → '+esc(x.dest)+'</p></article>'))+
   section(window.supraT('Déplacements bloqués','Blocked moves'),f.blocked.map(x=>'<article>'+title(x)+'<p>'+esc(x.root+'/'+x.source)+' · '+esc(x.reason)+'</p></article>'))+
   window.supraT('<p>Constats à vérifier. Les différences entre éditions peuvent être volontaires. Aucun renommage de piste ni aucune suppression.</p>','<p>Findings to review. Differences between editions may be intentional. Tracks will not be renamed or deleted.</p>')+
   section(window.supraT('Noms de pistes incohérents','Inconsistent track names'),f.names.map(x=>'<article>'+title(x)+'<p>'+esc(x.path)+window.supraT(' · Nom attendu · ',' · Expected name · ')+esc(x.expected)+'</p></article>'))+
   section(window.supraT('Arborescences FLAC et Opus différentes','Different FLAC and Opus folder structures'),f.trees.map(x=>'<article>'+title(x)+'<p>FLAC · '+esc(x.archive.join(', '))+'<br>Opus · '+esc(x.library.join(', '))+'</p></article>'))+
   section(window.supraT('Dossiers vides','Empty folders'),paths(f.empty))+section(window.supraT('Annexes potentiellement orphelines','Potentially orphaned extras'),paths(f.orphan))+
   section(window.supraT('Dossiers non contrôlés','Unchecked folders'),paths(f.errors))
 }
 function render(r,stale,layout,writable=[],days=0){
  if(!r){$('auditReport').textContent=window.supraT('Aucun rapport enregistré.','No saved report.');return}
  const cards=[
   [r.albums,window.supraT('Albums analysés','Albums scanned')],[r.projected?r.flagged:r.flagged+' / '+r.files,window.supraT('Fichiers signalés','Flagged files')],
   [r.pairs.length,window.supraT('Paires d’albums à comparer','Album pairs to compare')],[size(r.savings),window.supraT('Gain potentiel','Potential savings')]
  ]
  const section=(title,rows,open=false)=>rows.length?
   '<details '+(open?'open':'')+'><summary>'+title+' · '+rows.length+'</summary><div class="auditRows">'+rows.join('')+'</div></details>':''
  function version(p,index,side){
   const first=side==='A',folder=first?p.folder:p.otherFolder
   const title=first?p.album:p.newAlbum||p.album
   const rate=first?p.oldRate:p.newRate,codec=first?p.codec:p.newCodec||p.codec
   const amount=first?p.tracks:p.newTracks||p.total,bytes=first?p.oldSize:p.newSize
   const id=first?p.oldId:p.newId
   const editable=(!stale||p.current)&&p.oldId&&p.newId&&p.oldId!==p.newId&&
    ((codec==='FLAC'&&p.root==='archive')||(codec==='Opus'&&p.root==='library'))
   const canRemove=(!stale||p.current)&&p.removable&&writable.includes(p.root)
   return '<div class="duplicateEdition"><div class="editionHeading"><b>'+side+'</b>'+link(first?p.oldId:p.newId,title)+'</div>'+
    '<p>'+esc(codec)+' · '+rate+' kb/s · '+amount+window.supraT(' pistes',' tracks')+(bytes?' · '+size(bytes):'')+'</p>'+
    '<code>'+esc('/'+p.root+'/'+folder)+'</code>'+
    (editable?'<a class="editCopy" href="/demo/library/?album='+encodeURIComponent(id)+'&amp;tags='+side+'-'+codec+window.supraT('">Modifier les tags · ','">Edit tags · ')+side+'</a>':'')+
    (canRemove?'<button class="danger" data-pair="'+index+'" data-side="'+side+window.supraT('">Mettre la version ','">Move version ')+side+window.supraT(' à la corbeille…</button>',' to trash…</button>'):'')+'</div>'
  }
  const pairs=r.pairs.map((p,i)=>'<article class="albumPair"><b>'+esc(p.artist+' · '+p.album)+'</b><p>'+p.matched+'/'+p.total+
   window.supraT(' pistes rapprochées · ',' matched tracks · ')+p.confirmed+window.supraT(' concordances audio</p>',' audio matches</p>')+
   (p.oldId===p.newId?window.supraT('<p>Une seule fiche regroupe ces copies. Vérifie les chemins avant de modifier les tags de tout un format.</p>','<p>These copies share an album page. Check paths before editing tags for an entire format.</p>'):window.supraT('<p>Modifier les tags conserve les deux copies. Pour ne garder qu’une version, mets l’autre à la corbeille après vérification.</p>','<p>Editing tags keeps both copies. To keep just one version, move the other to trash after checking.</p>'))+
   '<div class="duplicateVersions">'+version(p,i,'A')+version(p,i,'B')+'</div>'+
   (stale&&!p.current?window.supraT('<p>Relance le contrôle pour comparer ces versions.</p>','<p>Run the check again to compare these versions.</p>'):p.removable===undefined?window.supraT('<p>Relance une analyse pour gérer ces versions.</p>','<p>Run a new scan to manage these versions.</p>'):
    !p.removable?window.supraT('<p>Vérification manuelle requise. Concordance partielle, pistes manquantes ou dossiers partagés.</p>','<p>Manual review required. Partial match, missing tracks or shared folders.</p>'):
    !writable.includes(p.root)?window.supraT('<p>Lecture seule ou index incomplet.</p>','<p>Read-only or incomplete index.</p>'):'')+'</article>')
  const common=(r.common||[]).map(t=>'<article><b>'+esc(t.root)+' · '+esc(t.score)+' %</b><p>'+link(t.oldId,t.first)+'<br>'+link(t.newId,t.second)+'</p></article>')
  const albums=[],files=[],spectra=[]
  const shared=(r.sharedFolders||[]).map(p=>{
   const missing=(!p.release?p.tracks:0)+(!p.newRelease?p.newTracks:0)
   const reason=missing?count(missing,window.supraT('piste','track'))+window.supraT(' sans identifiant de parution MusicBrainz.',' without a MusicBrainz release ID.'):window.supraT('Plusieurs parutions ou formats dans ce dossier.','Multiple releases or formats in this folder.')
   return '<article>'+link(p.oldId,p.artist+' · '+p.album)+'<p>'+esc('/'+p.root+'/'+p.folder)+'</p>'+
    reason+window.supraT(' Vérifie les tags dans la fiche de l’album.</article>',' Check tags on the album page.</article>')
  })
  for(const a of r.findings){
   const title=link(a.id,a.artist+' · '+a.album)
   if(a.issues.length)albums.push('<article>'+title+'<p>'+esc(a.issues.join(' · '))+'</p></article>')
   for(const f of a.tracks){
    const row='<article>'+title+(window.supraModules?.imports!==false&&/\.flac$/i.test(f.path)?' <button data-repair-album="'+esc(a.id)+window.supraT('">Réparer…</button>','">Repair…</button>'):'')+'<p>'+esc(f.path)+'</p>'
    if(f.issues.length)files.push(row+esc(f.issues.join(' · '))+'<p>'+esc(f.cover)+'</p></article>')
    if(f.suspicion!==null||f.reason)spectra.push([f.suspicion??-1,row+'<b>'+(f.suspicion===null?window.supraT('Indéterminé','Unknown'):esc(f.suspicion)+'/100')+'</b> · '+esc(f.reason)+'</article>'])
   }
  }
  function prepare(key,rows){
   if(stale||!rows.length||(key==='tags'&&window.supraModules?.metadata===false))return ''
   const ids=[...new Set(rows.map(a=>a.id))]
   return window.supraT('<p>Seuls les albums avec Opus seront sélectionnés. Choisis ensuite les corrections à simuler.</p>','<p>Only albums with Opus files will be selected. Then choose corrections to simulate.</p>')+
    '<button class="primary" id="prepare-'+key+window.supraT('">Préparer un lot · ','">Prepare batch · ')+count(ids.length,'album')+window.supraT(' à vérifier</button>',' to check</button>')
  }
  const groups={tags:r.findings.filter(a=>a.issues.length),files:r.findings.filter(a=>a.tracks.some(t=>t.issues.length))}
  const views=[
   ['duplicates',window.supraT('Doublons','Duplicates'),pairs.length,
    (pairs.length?window.supraT('<p>Compare les deux versions avant de choisir celle à retirer. Le gain estimé suppose une purge de la corbeille.</p>','<p>Compare both versions before choosing one to remove. Estimated savings assume the trash is emptied.</p>'):
     window.supraT('<p>Aucun album en double dans ce rapport.</p>','<p>No duplicate albums in this report.</p>'))+
    section(window.supraT('Albums en double à comparer','Duplicate albums to compare'),pairs,true)+section(window.supraT('Pistes communes · compilations possibles, hors estimation','Shared tracks · possible compilations, excluded from estimate'),common)],
   ['tags',window.supraT('Albums et tags','Albums and tags'),albums.length+shared.length,prepare('tags',groups.tags)+section(window.supraT('Dossiers partagés à vérifier','Shared folders to check'),shared,true)+section(window.supraT('Albums incomplets ou tags incohérents','Incomplete albums or inconsistent tags'),albums,true)],
   ['files',window.supraT('Fichiers','Files'),files.length+r.errors.length,prepare('files',groups.files)+
    section(window.supraT('Fichiers à vérifier','Files to check'),files,true)+section(window.supraT('Erreurs d’indexation','Indexing errors'),r.errors.map(e=>'<article>'+esc(e)+'</article>'),true)+
    (spectra.length?window.supraT('<p>Un indice élevé signale une possible compression avec pertes. Vérifie le mastering avant de conclure.</p>','<p>A high score suggests possible lossy compression. Check mastering before drawing conclusions.</p>'):'')+
    section(window.supraT('Suspicion de compression avec pertes','Possible lossy compression'),spectra.sort((a,b)=>b[0]-a[0]).map(x=>x[1]))],
  ]
  const organize=window.supraModules?.organize!==false
  if(organize)views.push(['folders',window.supraT('Rangement','Organization'),r.folders?.moves.length,folders(r,section,stale||r.folders?.layout!==layout)])
  if(!activeView)activeView=pairs.length?'duplicates':organize&&r.folders?.moves.length?'folders':albums.length||shared.length?'tags':'files'
  $('auditReport').innerHTML='<div class="auditDate">'+(r.deep?window.supraT('Analyse approfondie','Deep scan'):window.supraT('Analyse rapide','Quick scan'))+window.supraT(' du ',' from ')+new Date(r.time*1000).toLocaleString(window.supraT('fr-FR','en-US'))+'</div>'+
   (stale?'<p class="auditNotice">'+(r.projected?window.supraT('Doublons vérifiés sur l’index actuel. Relance une analyse pour contrôler les nouveaux fichiers et le rangement.','Duplicates checked against the current index. Run a new scan to check new files and organization.'):window.supraT('Index modifié depuis ce contrôle. Relance une analyse.','Index changed since this check. Run a new scan.'))+'</p>':'')+
   '<div class="stats">'+cards.map(([v,t])=>'<div class="card"><b>'+v+'</b><p>'+t+'</p></div>').join('')+'</div>'+
   window.supraT('<nav class="auditTabs subtabs" aria-label="Résultats de santé">','<nav class="auditTabs subtabs" aria-label="Health results">')+views.map(([key,title,n])=>'<button data-audit-view="'+key+'" aria-controls="audit-'+key+'">'+title+(n==null?'':' <span>'+n+'</span>')+'</button>').join('')+'</nav>'+
   views.map(([key,title,n,html])=>'<section class="auditSection" aria-label="'+title+'" id="audit-'+key+'">'+(html||window.supraT('<p>Aucune anomalie signalée dans cette rubrique.</p>','<p>No issues reported in this section.</p>'))+'</section>').join('')
  for(const [key,rows] of Object.entries(groups)){
   const button=$('prepare-'+key)
   if(button)button.onclick=()=>prepareFromAudit({ids:rows.map(a=>a.id)})
  }
  const tabs=panel.querySelector('.auditTabs')
  function select(key){
   activeView=key
   for(const b of tabs.children){
    const active=b.dataset.auditView===key
    b.setAttribute('aria-pressed',String(active))
    $(b.getAttribute('aria-controls')).hidden=!active
   }
  }
  select(activeView)
  tabs.onclick=e=>{
   const b=e.target.closest('button')
   if(b){
    const sticky=tabs.getBoundingClientRect().top<=parseFloat(getComputedStyle(tabs).top)+1
    select(b.dataset.auditView)
    if(sticky)$('audit-'+activeView).scrollIntoView({block:'start'})
   }
  }
  for(const button of $('auditReport').querySelectorAll('[data-pair]'))button.onclick=()=>{
   if(removing)return
   const p=r.pairs[+button.dataset.pair],side=button.dataset.side,a=side==='A'
   const msg=window.supraT('Mettre la version ','Move version ')+side+window.supraT(' de l’album à la corbeille ? /',' of the album to trash? /')+p.root+'/'+(a?p.folder:p.otherFolder)+
    ' · '+(a?p.tracks:p.newTracks)+window.supraT(' pistes · ',' tracks · ')+size(a?p.oldSize:p.newSize)+window.supraT('. La version ','. Version ')+(a?'B':'A')+
    window.supraT(' reste en place, ainsi que les autres formats et les fichiers annexes. ',' stays in place, along with other formats and extra files. ')+(days?window.supraT('Conservation de ','Retention of ')+days+window.supraT(' jours.',' days.'):window.supraT('Conservation illimitée.','Unlimited retention.'))
   confirmInline(button,msg,()=>removeDuplicate({confirm:true,report:r.time,a:p.version,b:p.newVersion,side,days},button))
  }
 }
 let removing=false
 async function removeDuplicate(body,button){
  if(removing)return
  removing=true
  const note=document.createElement('p')
  note.setAttribute('role','status')
  button.after(note)
  note.textContent=window.supraT('Contrôle des deux versions…','Checking both versions…')
  try{
   await api(endpoint+'/duplicate',body)
   for(;;){
    const s=await api('/collection/state')
    if(s.error)throw Error(s.error)
    if(!s.busy)break
    note.textContent=window.supraLanguage.message(s.message)||window.supraT('Copie de sécurité en cours…','Backing up…')
    await new Promise(resolve=>setTimeout(resolve,750))
   }
   await update()
   $('auditStatus').textContent='Version '+body.side+window.supraT(' envoyée à la corbeille. Restauration dans Paramètres → Stockage.',' moved to trash. Restore it in Settings → Storage.')
   $('auditStatus').scrollIntoView({block:'nearest'})
  }catch(e){note.textContent=e.message+window.supraT(' Vérifie la corbeille et actualise le rapport.',' Check the trash and refresh the report.')}
  finally{removing=false}
 }
 async function update(body){
  clearTimeout(timer)
  $('quickAudit').disabled=$('deepAudit').disabled=true
  try{
   if(body){
    if(!body.cancel)activeView=null
    await api(endpoint,body)
   }
   const s=await api(endpoint)
   $('quickAudit').disabled=$('deepAudit').disabled=s.running||!s.indexed||!token
   $('stopAudit').hidden=$('auditProgress').hidden=!s.running
   $('auditStatus').textContent=s.indexed?window.supraLanguage.message(s.message):window.supraT('Actualise d’abord l’index dans Bibliothèque.','Refresh the index in Library first.')
   $('healthSummary').textContent=s.running?(s.total?s.done+' / '+s.total:window.supraT('En attente','Pending')):
    s.report?count(s.report.pairs.length,window.supraT('paire','pair'))+window.supraT(' d’albums à comparer · ',' albums to compare · ')+count(s.report.flagged,window.supraT('fichier','file'))+window.supraT(' signalé',' flagged')+(s.report.flagged>1?'s':''):''
   if(s.running){
    $('auditReport').replaceChildren()
    $('auditProgress').max=s.total||1
    $('auditProgress').value=s.done
   }else render(s.report,s.report?.projected||s.report?.indexed!==s.indexed,s.layout,s.writable,s.trashDays)
   if(s.running||(!token&&panel.open))timer=setTimeout(()=>update(),2000)
  }catch(e){
   $('auditStatus').textContent=e.message
   if(body)timer=setTimeout(()=>update(),2500)
  }
 }
 $('quickAudit').onclick=()=>update({deep:false})
 $('deepAudit').onclick=()=>update({deep:true})
 $('stopAudit').onclick=()=>update({cancel:true})
 panel.ontoggle=()=>{if(panel.open)update()}
})()

;(()=>{
 const panel=$('syncPanel')
 let timer
 async function sync(action){
  clearTimeout(timer)
  $('sync').disabled=true
  try{
   if(action)await api('/collection/community',{action})
   const c=(await api('/collection/state')).community
   $('syncStatus').textContent=(c.busy?c.done+' / '+c.total+' · ':'')+(window.supraLanguage.message(c.message)||window.supraT('Aucune synchronisation en cours','No synchronization in progress'))+window.supraT(' · Cache de ',' · Cache of ')+c.days+window.supraT(' jours',' days')
   $('stopSync').hidden=!c.busy
   $('sync').disabled=c.busy||!token
   if(panel.open&&(c.busy||!token))timer=setTimeout(()=>sync(),2500)
  }catch(e){$('syncStatus').textContent=e.message;$('sync').disabled=!token}
 }
 panel.ontoggle=()=>{if(panel.open)sync()}
 $('sync').onclick=()=>sync('refresh')
 $('stopSync').onclick=()=>sync('stop')
 const target={health:$('healthPanel'),sync:panel}[new URLSearchParams(location.search).get('panel')]
 if(target instanceof HTMLDetailsElement&&!target.closest('section[hidden]')){target.open=true;target.scrollIntoView()}
})()
