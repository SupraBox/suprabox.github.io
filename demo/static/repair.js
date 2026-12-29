;(()=>{
 const translate=window.supraT||(fr=>fr)
 async function request(action,body,signal,extra={}){
  const options={signal,cache:'no-store'}
  if(body){
   const csrf=typeof token!=='undefined'?token:typeof data!=='undefined'?data?.token:null
   if(!csrf)throw Error(translate('Session indisponible. Actualise la page.',"Session unavailable. Refresh the page."))
   Object.assign(options,{method:'POST',headers:{...extra,'X-SupraBox':csrf,'Content-Type':'application/json'},body:JSON.stringify(body)})
  }
  const response=await fetch('/repair/'+action,options)
  const result=await response.json().catch(()=>null)
  if(!response.ok||!result||result.error)throw Error(result?.error||translate('Réponse indisponible. Vérifie la connexion.',"No response. Check the connection."))
  return result
 }
 function add(parent,tag,text,cls){
  const node=document.createElement(tag)
  node.textContent=text
  if(cls)node.className=cls
  parent.append(node)
  return node
 }
 const display=v=>v==null||v===''?'—':v===true?translate('Oui',"Yes"):v===false?translate('Non',"No"):String(v)
 window.openRepair=async({job,album,mode}={})=>{
  if(window.supraModules?.imports===false||document.querySelector('#repairPanel[open]'))return
  const panel=document.createElement('dialog')
  panel.id='repairPanel'
  panel.setAttribute('aria-labelledby','repairTitle')
  panel.innerHTML=translate(`
   <div class="rpHead"><h2 id="repairTitle">Réparer un album</h2><button data-close aria-label="Fermer">×</button></div>
   <div class="rpBody">
    <fieldset disabled>
     <label>Import source<select name="job"></select></label>
     <label>Rechercher un album<input type="search" name="query" placeholder="Artiste, album, année, format…" autocomplete="off" aria-controls="rpAlbums"></label>
     <label class="rpWide">Album de la bibliothèque<select name="album" id="rpAlbums"></select><span aria-live="polite" id="rpMatches"></span></label>
     <div class="rpWide rpWarning" id="rpReason" hidden></div>
     <label>Intervention<select name="mode"><option value="complete">Compléter les pistes manquantes</option><option value="repair" selected>Réparer les pistes défectueuses</option><option value="replace">Remplacer tout l’album ou la piste fournie</option></select></label>
     <label hidden>Édition à compléter<select name="release"></select></label>
     <label>Position cible pour un single<input name="position" placeholder="Automatique ou 2-03" aria-describedby="rpHint"><span id="rpHint">Facultatif · disque et piste, par exemple 2-03.</span></label>
     <label class="rpCheck"><input type="checkbox" name="keep" checked>Conserver les tags et la pochette de la bibliothèque</label>
     <label class="rpCheck"><input type="checkbox" name="encode" checked>Réencoder les Opus des pistes sélectionnées</label>
    </fieldset>
    <div role="alert"></div><div class="rpPreview"></div>
   </div>
   <div class="rpFoot"><div role="status"></div><button class="primary" data-next disabled>Simuler</button></div>`,"\n   <div class=\"rpHead\"><h2 id=\"repairTitle\">Repair an album</h2><button data-close aria-label=\"Close\">×</button></div>\n   <div class=\"rpBody\">\n    <fieldset disabled>\n     <label>Source import<select name=\"job\"></select></label>\n     <label>Search for an album<input type=\"search\" name=\"query\" placeholder=\"Artist, album, year, format…\" autocomplete=\"off\" aria-controls=\"rpAlbums\"></label>\n     <label class=\"rpWide\">Library album<select name=\"album\" id=\"rpAlbums\"></select><span aria-live=\"polite\" id=\"rpMatches\"></span></label>\n     <div class=\"rpWide rpWarning\" id=\"rpReason\" hidden></div>\n     <label>Action<select name=\"mode\"><option value=\"complete\">Add missing tracks</option><option value=\"repair\" selected>Repair damaged tracks</option><option value=\"replace\">Replace the entire album or the supplied track</option></select></label>\n     <label hidden>Release to complete<select name=\"release\"></select></label>\n     <label>Target position for a single<input name=\"position\" placeholder=\"Automatic or 2-03\" aria-describedby=\"rpHint\"><span id=\"rpHint\">Optional · disc and track, e.g. 2-03.</span></label>\n     <label class=\"rpCheck\"><input type=\"checkbox\" name=\"keep\" checked>Keep library tags and cover</label>\n     <label class=\"rpCheck\"><input type=\"checkbox\" name=\"encode\" checked>Re-encode Opus files for selected tracks</label>\n    </fieldset>\n    <div role=\"alert\"></div><div class=\"rpPreview\"></div>\n   </div>\n   <div class=\"rpFoot\"><div role=\"status\"></div><button class=\"primary\" data-next disabled>Preview</button></div>")
  document.body.append(panel)
  const find=s=>panel.querySelector(s),fields=find('fieldset'),next=find('[data-next]'),close=find('[data-close]')
  const preview=find('.rpPreview'),status=find('[role=status]'),error=find('[role=alert]')
  const field=name=>find('[name='+name+']')
  const controller=new AbortController()
  let busy=false,applying=false,writable=false,plan=null,checks=[],done=false
  close.onclick=()=>panel.close()
  panel.oncancel=e=>{if(applying)e.preventDefault()}
  panel.onclose=()=>{controller.abort();panel.remove()}
  panel.showModal()
  function update(){
   const noMaster=field('album').selectedOptions[0]?.dataset.opusOnly==='true'
   find('#rpReason').hidden=!noMaster
   for(const name of ['mode','position','keep','encode'])field(name).disabled=noMaster
   if(field('job').selectedOptions[0]?.dataset.completeOnly==='true'){
    field('mode').value='complete'
    field('mode').disabled=true
   }
   const complete=field('mode').value==='complete'
   for(const name of ['position','keep','encode'])field(name).parentElement.hidden=complete
   const release=field('release')
   release.parentElement.hidden=!complete
   if(release.dataset.album!==field('album').value){
    release.dataset.album=field('album').value
    const ids=JSON.parse(field('album').selectedOptions[0]?.dataset.editions||'[]')
    release.replaceChildren(new Option(ids.length===1?translate('Choisir le MusicBrainz ID…',"Choose MusicBrainz ID…"):translate('Édition absente ou ambiguë',"Missing or ambiguous release"),''))
    if(ids.length===1)release.add(new Option(ids[0],ids[0]))
   }
   next.disabled=busy||(complete&&!release.value)||!field('job').value||!field('album').value||noMaster
   if(done){next.disabled=false;next.textContent=translate('Fermer',"Close");return}
   if(!plan){
    next.textContent=translate('Simuler',"Preview")
    if(noMaster){status.textContent=translate('Réparation indisponible · Opus uniquement',"Repair unavailable · Opus only");return}
    if(complete&&!release.value){status.textContent=translate('Choisis une parution MusicBrainz unique pour compléter cet album.',"Choose a single MusicBrainz release to complete this album.");return}
    status.textContent=writable?translate('La simulation travaille sur des copies.',"Preview uses copies."):translate('Lecture seule · simulation uniquement.',"Read-only · preview only.")
    return
   }
   const missing=checks.filter(c=>!c.checked).length
   const blocked=!writable||!plan.canApply||!plan.token||!plan.rows.some(r=>r.selected)
   next.disabled=busy||blocked||missing>0
   next.textContent=translate('Confirmer et appliquer',"Confirm and apply")
   status.textContent=!writable?translate('Lecture seule',"Read-only"):blocked?translate('Application bloquée',"Cannot apply"):missing?missing+(missing===1?translate(' position à valider'," position to confirm"):translate(' positions à valider'," positions to confirm")):complete?translate('Les pistes manquantes seront ajoutées.',"Missing tracks will be added."):translate('Les fichiers sélectionnés seront remplacés.',"Selected files will be replaced.")
  }
  function reset(){
   plan=null
   checks=[]
   preview.replaceChildren()
   error.textContent=''
   update()
  }
  fields.oninput=reset
  fields.onchange=reset
  function render(){
   const selected=plan.rows.filter(r=>r.selected).length
   const title=add(preview,'h3',selected+' / '+plan.rows.length+translate(' pistes sélectionnées'," selected tracks"))
   title.tabIndex=-1
   for(const warning of plan.warnings||[])add(preview,'div',warning,'rpWarning')
   const required=new Set((plan.required||[]).map(String))
   if(required.size&&writable&&plan.canApply){
    const jump=add(preview,'button',translate('Aller à la prochaine position à valider',"Go to next position to confirm"))
    jump.type='button'
    jump.onclick=()=>{
     const target=checks.find(c=>!c.checked)||next
     target.focus({preventScroll:true})
     target.scrollIntoView({block:'center'})
    }
   }
   const approvals=add(preview,'div','')
   function approve(node,pos){
    if(!writable||!plan.canApply||!plan.token)return
    const label=add(node,'label','','rpCheck rpWarning')
    const box=add(label,'input','')
    box.type='checkbox'
    box.value=pos
    box.onchange=()=>{
     const jump=preview.querySelector('button')
     if(jump)jump.hidden=checks.every(c=>c.checked)
     update()
    }
    label.append(translate('Je valide la position ',"I confirm position ")+pos)
    checks.push(box)
   }
   for(const r of plan.rows){
    const pos=String(r.position)
    const row=add(preview,'section','','rpTrack')
    const head=add(row,'div','','rpLine')
    add(head,'strong',pos+' · '+display(r.title))
    if(plan.release){
     add(head,'b',r.action,r.selected?'rpAccent':'')
     if(r.incoming)add(row,'div','Source · '+r.incoming)
     if(r.reference)add(row,'div',translate('Piste MusicBrainz · ',"MusicBrainz track · ")+r.reference)
     if(required.delete(pos))approve(row,pos)
     continue
    }
    add(head,'b',r.selected?translate('Remplacer',"Replace"):translate('Conserver',"Keep"),r.selected?'rpAccent':'')
    add(row,'div','Source · '+display(r.incoming)+(r.seconds!=null?' · '+Number(r.oldSeconds).toFixed(2)+' s → '+Number(r.seconds).toFixed(2)+' s':''))
    add(row,'div',translate('Qualité · ',"Quality · ")+display(r.oldQuality)+' → '+display(r.newQuality))
    add(row,'div',translate('Piste saine · ',"Healthy track · ")+display(r.healthy)+translate('   /   Concordance · ',"   /   Match · ")+display(r.match))
    add(row,'div',translate('Référence · ',"Reference · ")+display(r.reference)+translate('   /   Écart · ',"   /   Difference · ")+(r.delta==null?'—':Number(r.delta).toFixed(3)+' s'))
    if(r.reason)add(row,'div',r.reason,r.healthy===false||r.match===false?'rpWarning':'')
    if(required.delete(pos))approve(row,pos)
   }
   for(const pos of required)approve(approvals,pos)
   requestAnimationFrame(()=>{title.focus({preventScroll:true});title.scrollIntoView({block:'start'})})
  }
  async function load(){
   status.textContent=translate('Chargement des imports et des albums…',"Loading imports and albums…")
   try{
    const options=await request('options',null,controller.signal)
    writable=options.writable===true
    const jobs=field('job'),select=field('album'),query=field('query')
    jobs.replaceChildren(new Option(options.jobs.length?translate('Choisir…',"Choose…"):translate('Aucun choix disponible',"No options available"),''))
    for(const item of options.jobs){
     const choice=new Option(item.label,item.id)
     choice.dataset.completeOnly=String(!!item.completeOnly)
     jobs.add(choice)
    }
    jobs.value=String(job?.id??job??'')
    if(jobs.selectedIndex<0)jobs.selectedIndex=0
    const fold=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[’']/g,'')
    function filter(value){
     const terms=fold(query.value).trim().split(/\s+/)
     const suggested=options.jobs.find(j=>j.id===jobs.value)?.suggested
     const list=options.albums.filter(a=>terms.every(t=>fold([a.label,...(a.editions||[])].join(' ')).includes(t)))
     select.replaceChildren(new Option(list.length?translate('Choisir…',"Choose…"):translate('Aucun résultat',"No results"),''))
     for(const item of list){
      const option=new Option((item.id===suggested?translate('Suggéré · ',"Suggested · "):'')+item.label+(item.editions?.length?' · '+item.editions.join(' / '):''),item.id)
      option.dataset.editions=JSON.stringify(item.editions||[])
      option.dataset.opusOnly=String(item.flac===0)
      select.add(option)
     }
     select.value=value
     if(select.selectedIndex<0)select.selectedIndex=0
     find('#rpMatches').textContent=list.length+' / '+options.albums.length+' albums'
    }
    find('#rpReason').textContent=translate('Aucun FLAC archivé. Pour gérer cette édition Opus, ferme cette fenêtre et consulte les choix de la fiche d’import.',"No archived FLAC. To manage this Opus release, close this dialog and see the options on the import page.")
    function propose(){
     query.value=''
     const current=options.jobs.find(j=>j.id===jobs.value)
     filter(String(album?.id??album??current?.suggested??''))
     const target=options.albums.find(a=>a.id===select.value)
     if(target?.opus===0)field('encode').checked=false
    }
    if(mode==='repair'||mode==='complete')field('mode').value=mode
    propose()
    query.oninput=()=>filter(select.value)
    jobs.onchange=propose
    fields.disabled=false
    next.onclick=run
    update()
    if(!options.jobs.length||!options.albums.length)error.textContent=translate('Il faut un import et un album disponibles pour simuler.',"An import and an album are required for a preview.")
   }catch(e){
    error.textContent=e.message
    status.textContent=''
    next.textContent=translate('Réessayer',"Try again")
    next.disabled=false
    next.onclick=()=>{error.textContent='';next.disabled=true;load()}
   }
  }
  async function run(){
   if(done){panel.close();return}
   if(busy||next.disabled)return
   const body={job:field('job').value,album:field('album').value,mode:field('mode').value,
    keep:field('keep').checked,encode:field('encode').checked,position:field('position').value.trim()}
   if(body.mode==='complete')body.release=field('release').value
   applying=!!plan
   busy=fields.disabled=next.disabled=true
   close.disabled=applying
   for(const c of checks)c.disabled=true
   error.textContent=''
   status.textContent=applying?translate('Application en cours…',"Applying changes…"):translate('Analyse des pistes en cours. Cela peut prendre plusieurs minutes.',"Analyzing tracks. This may take several minutes.")
   next.textContent=applying?translate('Application…',"Applying…"):translate('Simulation…',"Previewing…")
   try{
    if(applying){
     const result=await request('apply',{token:plan.token,approved:checks.filter(c=>c.checked).map(c=>c.value),confirm:true},controller.signal)
     done=true
     preview.replaceChildren()
     status.textContent=result.message||translate('Réparation effectuée.',"Repair complete.")
     panel.dispatchEvent(new CustomEvent('repair:applied',{bubbles:true,detail:body}))
    }else{
     plan=await withSimulation(status,headers=>request('simulate',body,controller.signal,headers))
     if(!Array.isArray(plan.rows))throw Error(translate('Simulation incomplète.',"Incomplete preview."))
     render()
    }
   }catch(e){
    reset()
    error.textContent=e.message+(applying?translate(' Vérifie l’album avant toute nouvelle simulation.'," Check the album before running another preview."):'')
    error.scrollIntoView({block:'nearest'})
   }finally{
    busy=applying=close.disabled=false
    fields.disabled=done
    update()
    if(done)next.focus()
   }
  }
  await load()
 }
})()
