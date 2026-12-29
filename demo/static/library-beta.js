;(() => {
 const byId=id=>document.getElementById(id)
 function node(tag,text,style){
  const el=document.createElement(tag)
  if(text!=null)el.textContent=text
  if(style)el.className=style
  return el
 }
 async function load(url,options){
  const response=await fetch(url,{cache:'no-store',...options})
  if(!response.ok){
   const data=await response.json().catch(()=>({}))
   throw Error(data.error||({403:window.supraT('Accès refusé. Vérifie la session et les droits.',"Access denied. Check your session and permissions."),409:window.supraT('Lot modifié ou opération en cours. Actualise le suivi.',"Batch changed or operation in progress. Refresh progress.")}[response.status]||window.supraT('Données indisponibles. Réessaie.',"Data unavailable. Try again.")))
  }
  return response.status===202?null:response.json()
 }
 const issues={'missing-disc':window.supraT('Disque manquant',"Missing disc"),'missing-track':window.supraT('Piste manquante',"Missing track"),duplicate:window.supraT('Numéro en double',"Duplicate number"),
  'unknown-total':window.supraT('Total inconnu',"Unknown total"),'unknown-position':window.supraT('Position inconnue',"Unknown position"),'total-conflict':window.supraT('Total de pistes incohérent',"Inconsistent track count"),'disc-conflict':window.supraT('Disques incohérents',"Inconsistent discs")}
 function variantFiles(v,files){
  return files.filter(f=>f.root===v.root&&f.codec===v.codec&&(f.release||'')===(v.release||''))
 }
 function explainCopies(info,files){
  const t=window.supraT,notes=[]
  const variants=info.variants
  const known=variants.filter(v=>v.release)
  const shared=new Set(known.map(v=>v.release)).size===1&&known.length>1
  const groups=new Set(files.map(f=>f.groupId).filter(Boolean))
  if(shared)notes.push(t('Même édition MusicBrainz pour les copies identifiées.','Identified copies share the same MusicBrainz release.'))
  if(info.distinctReleases&&groups.size===1&&files.every(f=>!f.release||f.groupId))
   notes.push(t('Les éditions appartiennent au même groupe de parutions MusicBrainz.','The editions share a MusicBrainz release group.'))
  if(new Set(known.map(v=>v.layout?.join('+')).filter(Boolean)).size>1){
   notes.push(new Set(known.map(v=>v.count)).size===1?
    t('Même nombre de pistes, répartition différente entre les disques.','Same track count, different disc layout.'):
    t('Les éditions identifiées ne contiennent pas le même nombre de pistes.','Identified releases have different track counts.'))
  }
  if(new Set(known.flatMap(v=>v.years)).size>1)notes.push(t('Les années indiquées dans les tags diffèrent.','Tagged release years differ.'))
  if(info.conflicts.some(c=>c.field==='recording'))notes.push(t('Des pistes associées portent des identifiants d’enregistrement différents.','Some paired tracks have different recording IDs.'))
  const formats=new Set(files.map(f=>f.codec))
  if(formats.size>1){
   const gaps=[],extras=[]
   for(const copies of comparisonGroups({files})){
    if(copies.length===1){
     const f=copies[0]
     extras.push(f.codec+' · '+trackLabel(f)+' · '+f.title)
    }else if(copies.length===2&&copies[0].codec!==copies[1].codec){
     const [long,short]=copies.sort((a,b)=>b.seconds-a.seconds)
     const delta=long.seconds-short.seconds
     if(delta>2)gaps.push(trackLabel(short)+' · '+short.title+' · '+short.codec+t(' plus court de ',' shorter by ')+Number(delta.toFixed(1))+' s')
    }
   }
   for(const [label,items] of [[t('Sans autre copie associée','No matching copy'),extras],[t('Écart de durée','Duration difference'),gaps]]){
    if(items.length)notes.push(label+' · '+items.slice(0,2).join(' / ')+(items.length>2?' (+'+(items.length-2)+')':''))
   }
  }
  return notes
 }
 function edition(info,files=[]){
  const group=node('div',null,'betaEditions')
  const t=window.supraT
  if(info.distinctReleases)group.append(node('p',t('Les fichiers indiquent des éditions différentes. Les enregistrements peuvent être les mêmes.','Files point to different releases. They may share the same recordings.')))
  if(info.variants.some(v=>v.remasterHint))group.append(node('p',t('La mention « remaster » vient du titre. Les empreintes ne permettent pas de confirmer le mastering.','The remaster label comes from the title. Fingerprints cannot confirm mastering.')))
  if(files.length){
   const notes=explainCopies(info,files)
   if(notes.length){
    const list=node('ul',null,'copyReasons')
    for(const text of notes)list.append(node('li',text))
    group.append(list)
   }
  }
  const grid=node('div',null,'editionGrid')
  group.append(grid)
  for(const v of [...info.variants].sort((a,b)=>a.root.localeCompare(b.root))){
   const line=node('div',null,'betaVariant')
   const codec=node('em',v.codec,'codec')
   codec.dataset.codec=v.codec.toLowerCase()
   const head=node('div',null,'variantHead')
   head.append(codec,node('span',v.root==='archive'?'Archive':t('Bibliothèque','Library')))
   line.append(head,node('b',[...v.labels,...v.years].filter(Boolean).join(' · ')))
   const tracks=v.count+(v.count===1?t(' piste',' track'):t(' pistes',' tracks'))
   line.append(node('span',v.layout?.length>1?v.layout.length+t(' disques · ',' discs · ')+v.layout.join(' + ')+t(' pistes',' tracks'):tracks))
   const tracksHere=variantFiles(v,files)
   if(tracksHere.length&&tracksHere.every(f=>Number.isFinite(f.seconds))){
    const seconds=Math.round(tracksHere.reduce((n,f)=>n+f.seconds,0))
    line.append(node('span',t('Durée totale · ','Total time · ')+Math.floor(seconds/60)+' min '+String(seconds%60).padStart(2,'0')+' s'))
   }
   if(v.release){
    const link=node('a','MusicBrainz · '+v.release.slice(0,8)+' ↗')
    link.title=v.release
    link.href='https://musicbrainz.org/release/'+encodeURIComponent(v.release)
    link.target='_blank'
    link.rel='noopener noreferrer'
    line.append(link)
   }else line.append(node('small',window.supraT('Édition non identifiée',"Unidentified release")))
   if(v.issues.length)line.append(node('strong',v.issues.map(i=>issues[i]||i).join(' · '),'mid'))
   if(!v.release&&tracksHere.length&&tracksHere.length<=3)line.append(node('span',tracksHere.map(f=>trackLabel(f)+' · '+f.title).join(' / ')))
   grid.append(line)
  }
  if(files.length&&document.querySelector('#albumCare .albumEvidence')){
   const jump=node('button',t('Comparer les pistes ↑','Compare tracks ↑'))
   jump.type='button'
   jump.onclick=()=>{
    const table=document.querySelector('#albumCare .albumEvidence')
    if(!table)return
    table.open=true
    const heading=table.querySelector('summary')
    heading.focus({preventScroll:true})
    heading.scrollIntoView({block:'start'})
   }
   group.append(jump)
  }
  const diagnostics=node('details')
  if(info.conflicts.length){
   diagnostics.append(node('summary',info.conflicts.length+t(' écarts d’identifiants à examiner',' ID differences to review')))
   group.append(diagnostics)
  }
  for(const c of info.conflicts){
   const item=node('details')
   item.append(node('summary',c.disc+'-'+String(c.n).padStart(2,'0')+' · '+(c.field==='recording'?window.supraT('Enregistrements',"Recordings"):window.supraT('Pistes de parution',"Release tracks"))+window.supraT(' MusicBrainz différents'," Different MusicBrainz IDs")))
   for(const id of c.values)item.append(node('div',id))
   diagnostics.append(item)
  }
  return group
 }
 const open=byId('variantsOpen')
 if(open&&window.supraModules?.metadata!==false){
  const panel=byId('variantsPanel'),filter=byId('variantFilter'),list=byId('variantsList'),count=byId('variantsCount')
  const search=byId('variantSearch'),t=window.supraT
  search.placeholder=t('Artiste ou album','Artist or album')
  search.setAttribute('aria-label',search.placeholder)
  byId('editionGuide').textContent=t('Une édition correspond à une parution précise de l’album. Un remaster est une nouvelle version du son. Ici, « remaster » indique uniquement une mention dans le titre.','A release is a specific issue of an album. A remaster reworks its sound. Here, “remaster” only indicates a label in the title.')
  const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
  search.oninput=render
  let albums=[]
  function render(){
   const rows=albums.filter(a=>normalize(a.artist+' '+a.album).includes(normalize(search.value.trim()))).filter(({editionInfo:i})=>({all:true,distinct:i.distinctReleases,remaster:i.variants.some(v=>v.remasterHint),incomplete:i.incomplete,conflict:i.conflicts.length>0}[filter.value]))
   count.textContent=rows.length+' / '+albums.length+' albums'
   list.replaceChildren()
   for(const a of rows){
    const details=node('details')
    const i=a.editionInfo
    const summary=node('summary',a.artist+' · '+a.album)
    summary.append(node('small',[i.distinctReleases?t('Éditions différentes','Different releases'):'',i.incomplete?t('Incomplet','Incomplete'):'',i.variants.some(v=>v.remasterHint)?t('Remaster dans le titre','Remaster in title'):''].filter(Boolean).join(' · ')||i.variants.map(v=>v.codec).join(' / ')))
    details.append(summary)
    details.ontoggle=()=>{
     if(!details.open||details.children.length>1)return
     const link=node('a',window.supraT('Ouvrir la fiche →',"Open album →"))
     link.href='/demo/library/?album='+encodeURIComponent(a.id)
     details.append(edition(a.editionInfo),link)
    }
    list.append(details)
   }
  }
  filter.onchange=render
  open.onclick=async()=>{
   panel.hidden=!panel.hidden
   open.setAttribute('aria-expanded',String(!panel.hidden))
   if(panel.hidden)return
   count.textContent=window.supraT('Chargement des éditions…',"Loading releases…")
   try{
    albums=(await load('/collection/variants')).albums
    render()
   }catch(e){count.textContent=e.message}
  }
  function attachEditions(){
   if(typeof current==='undefined'||!current?.editionInfo||!byId('editionTools')||byId('albumVariants'))return
   const detail=node('details',null,'betaPanel')
   detail.id='albumVariants'
   const tools=byId('editionTools')
   detail.append(node('summary',window.supraT('Détail des copies','Copy details')),edition(current.editionInfo,current.files))
   const actions=tools.querySelector('.audioChoice')
   if(actions)detail.append(actions)
   detail.open=!!tools.dataset.compare
   tools.append(detail)
  }
  window.addEventListener('supra-page-change',attachEditions)
  window.addEventListener('supra-album-render',attachEditions)
 }
 const panel=byId('migrationPanel')
 if(!panel)return
 if(window.supraModules?.multiformat===false){panel.hidden=true;return}
 const url='/admin/library-migrations',box=byId('migrationContent'),status=byId('migrationStatus')
 const phases={review:window.supraT('Simulation',"Preview"),applying:'Migration',applied:window.supraT('Migration terminée',"Migration complete"),restoring:window.supraT('Restauration',"Restore"),restored:window.supraT('Restauration terminée',"Restore complete")}
 const size=n=>new Intl.NumberFormat(window.supraT('fr-FR','en-US'),{maximumFractionDigits:1}).format(n/1e6)+window.supraT(' Mo'," MB")
 const profile=p=>p.format.toUpperCase()+' · '+p.kbps+' kb/s'
 let timer,busy=false,batch=''
 function button(label,fn,primary=false){
  const b=node('button',label,primary?'primary':'')
  b.type='button'
  b.onclick=fn
  return b
 }
 function show(data){
  const {job,selected:s,detail:d,writable}=data
  box.replaceChildren()
  status.textContent=job.error||(!writable?window.supraT('Lecture seule ou publication directe indisponible.',"Read-only access or direct publishing unavailable."):job.running?
   (job.pausing?window.supraT('Pause demandée après cet album…',"Pause requested after this album…"):job.action==='simulate'?window.supraT('Vérification des archives…',"Checking archives…"):window.supraT('Traitement en cours…',"Processing…")):'')
  if(job.running&&s&&s.id===job.batch)status.textContent+=' '+s.done+' / '+s.total+window.supraT(' albums terminés.'," albums completed.")
  const actions=node('div',null,'betaActions')
  box.append(node('strong',window.supraT('Cible configurée · ',"Configured target · ")+profile(data.profile)),actions)
  const simulate=button(window.supraT('Simuler la migration',"Preview migration"),()=>send({action:'simulate'}),true)
  simulate.disabled=!writable||job.running
  actions.append(simulate,button(window.supraT('Actualiser',"Refresh"),refresh))
  if(job.running&&job.action!=='simulate'&&!job.pausing)
   actions.append(button(window.supraT('Suspendre après cet album',"Pause after this album"),()=>send({action:'pause',batch:job.batch})))
  if(!s)return
  const picker=node('select')
  picker.setAttribute('aria-label',window.supraT('Historique des migrations',"Migration history"))
  for(const h of data.history){
   picker.add(new Option(new Date(h.updated*1000).toLocaleString(window.supraT('fr-FR','en-US'))+' · '+phases[h.phase]+' · '+h.done+'/'+h.total,h.id,false,s.id===h.id))
  }
  picker.disabled=job.running
  picker.onchange=()=>{batch=picker.value;refresh()}
  box.append(node('h3',window.supraT('Historique des migrations',"Migration history")),picker)
  if(!d)return
  box.append(node('h3',profile(d.profile)+' · '+d.eligible.length+window.supraT(' album(s) retenu(s)',' album(s) selected')),
   node('p',d.unchanged+window.supraT(' déjà au format cible · '," already in target format · ")+d.blocked.length+window.supraT(' écarté(s) · '," skipped · ")+size(d.backupBytes)+window.supraT(' de sauvegardes'," of backups")))
  for(const v of d.volumes)box.append(node('p',v.mounts.map(x=>x==='state'?window.supraT('Données',"Data"):window.supraT('Bibliothèque',"Library")).join(' + ')+' · '+size(v.requiredBytes)+window.supraT(' requis sur '," required on ")+size(v.available)+window.supraT(' disponibles'," available"),v.missingBytes?'error':''))
  for(const [label,rows] of [[window.supraT('Albums retenus',"Selected albums"),d.eligible],[window.supraT('Albums écartés',"Skipped albums"),d.blocked]]){
   if(!rows.length)continue
   const details=node('details')
   details.append(node('summary',label+' ('+rows.length+')'))
   const list=node('div',null,'betaList')
   for(const r of rows)list.append(node('p',r.label+' · '+(r.reason||r.tracks+window.supraT(' piste(s) · '," track(s) · ")+size(r.estimatedBytes))))
   details.append(list)
   box.append(details)
  }
  for(const e of d.errors)box.append(node('p',e,'error'))
  if(!writable||job.running||d.errors.length)return
  const choices=node('div',null,'betaActions')
  function choice(action,label,question){
   choices.append(button(label,()=>{
    if(window.confirm(question))send({action,token:s.token,confirm:true})
   }))
  }
  if(s.phase==='review'){
   if(profile(d.profile)!==profile(data.profile))box.append(node('p',window.supraT('Profil modifié. Relance la simulation.',"Profile changed. Run the preview again."),'mid'))
   else{
    box.append(node('p',window.supraT('Les anciennes copies seront sauvegardées avant remplacement.','Existing copies will be backed up before replacement.')))
    choices.append(button(window.supraT('Appliquer la migration','Apply migration'),()=>send({action:'apply',token:s.token,confirm:true})))
   }
  }
  if(['applying','restoring'].includes(s.phase))
   choice('resume',window.supraT('Reprendre',"Resume"),window.supraT('Reprendre la ',"Resume ")+(s.phase==='applying'?'migration':window.supraT('restauration',"restore"))+window.supraT(' de ce lot ?'," for this batch?"))
  if(s.restorable)choice('restore',window.supraT('Restaurer les copies',"Restore copies"),window.supraT('Restaurer les anciennes copies des ',"Restore old copies of the ")+s.done+window.supraT(' album(s) déjà migrés ?'," album(s) already migrated?"))
  box.append(choices)
 }
 async function refresh(){
  if(busy||!panel.open)return
  clearTimeout(timer)
  busy=true
  try{
   const data=await load(url+(batch?'?batch='+encodeURIComponent(batch):''))
   show(data)
   if(data.job.running)timer=setTimeout(refresh,1500)
  }catch(e){
   status.textContent=e.message
   box.replaceChildren(button(window.supraT('Réessayer',"Try again"),refresh))
  }finally{busy=false}
 }
 async function send(body){
  if(busy)return
  busy=true
  try{
   const session=await supraSession
   await load(url,{method:'POST',headers:{'Content-Type':'application/json','X-SupraBox':session.csrf},body:JSON.stringify(body)})
   batch=''
  }catch(e){status.textContent=e.message;busy=false;return}
  busy=false
  refresh()
 }
 panel.ontoggle=()=>{if(panel.open)refresh();else clearTimeout(timer)}
 if(new URLSearchParams(location.search).get('migration')==='1')panel.open=true
})()
