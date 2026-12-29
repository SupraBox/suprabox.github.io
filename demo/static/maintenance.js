const $=id=>document.getElementById(id)
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const norm=x=>x.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'')
const count=(n,label)=>n+' '+label+(n>1?'s':'')
const size=x=>x>=1e9?(x/1e9).toFixed(2)+window.supraT(' Go',' GB'):(x/1e6).toFixed(1)+window.supraT(' Mo',' MB')
const sum=(list,k)=>list.reduce((v,e)=>v+(e[k]||0),0)
const names={numbering:window.supraT('Numérotation seule · FLAC → Opus','Numbering only · FLAC → Opus'),harmonize:window.supraT('Harmoniser les éditions · FLAC → Opus','Align editions · FLAC → Opus'),encode:window.supraT('Réencodage sélectif','Selective re-encoding'),gain:'ReplayGain',clean:window.supraT('Nettoyage','Cleanup'),year:window.supraT('Année originale','Original year'),cover:window.supraT('Pochettes','Covers'),musicbrainz:'MusicBrainz'}
const labels={simulate:window.supraT('Simulation en cours','Simulating'),apply:window.supraT('Application en cours','Applying'),restore:window.supraT('Restauration en cours','Restoring'),review:window.supraT('Simulation terminée','Simulation complete'),paused:window.supraT('En pause','Paused'),done:window.supraT('Lot terminé','Batch complete'),discarded:window.supraT('Simulation écartée','Simulation discarded'),waiting:window.supraT('En attente','Pending'),ready:window.supraT('Prêt','Ready'),applied:window.supraT('Appliqué','Applied'),restored:window.supraT('Restauré','Restored'),error:window.supraT('Erreur','Error'),unchanged:window.supraT('Inchangé','Unchanged'),excluded:window.supraT('Écarté','Discarded')}
let limits={},state,token,albums=[],visible=[],unchecked=new Set(),pending=false,last='',showSetup=false,reviewIds=new Set()
async function api(url,body){
 const res=await fetch(url,body?{method:'POST',headers:{'X-SupraBox':token,'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
 if(res.status===409){
  const detail=await res.json().catch(()=>({}))
  if(detail?.conflict==='preview')throw Error(window.supraT('Préparation en attente dans la bibliothèque','Staged files pending in the library')+' · '+detail.preview.name)
  if(detail?.conflict==='batch')throw Error(window.supraT('Un lot attend déjà ta décision.','A batch already awaits your decision.'))
 }
 if(!res.ok)throw Error(({400:window.supraT('Sélection ou seuil invalide.','Invalid selection or threshold.'),403:window.supraT('Écriture refusée. Vérifie les droits ou recharge la page.','Write denied. Check permissions or reload the page.'),409:window.supraT('État modifié ou opération en cours. Vérifie le lot.','State changed or operation in progress. Check the batch.')})[res.status]||window.supraT('Connexion impossible.','Cannot connect.'))
 return body?null:res.json()
}
const maintenanceEnabled=key=>window.supraModules?.[key]!==false
const batchAvailable=['health','metadata','organize','multiformat'].some(maintenanceEnabled)
const canBatch=options=>(!options.organize||maintenanceEnabled('organize'))&&
 options.ops.every(op=>maintenanceEnabled(op==='gain'?'health':op==='encode'?'multiformat':'metadata'))
function omit(node){
 node.hidden=true
 for(const input of node.querySelectorAll('input,select,button')){
  input.disabled=true
  if(input.type==='checkbox')input.checked=false
 }
}
if(!maintenanceEnabled('imports')){
 document.querySelector('.subnav a[href="/demo/traitement/"]')?.setAttribute('hidden','')
 $('healthTask').querySelector('.auditHint').hidden=true
}
if(!maintenanceEnabled('metadata')){
 omit($('batchTags'))
 omit(document.querySelector('input[value="musicbrainz"]').closest('label'))
}
if(!maintenanceEnabled('health'))omit(document.querySelector('input[value="gain"]').closest('label'))
if(!maintenanceEnabled('multiformat')){
 omit(document.querySelector('input[value="encode"]').closest('label'))
 omit($('batchAudio').querySelector('a'))
 omit($('includeShort').closest('label'))
 omit($('migrationPanel'))
}
if(!maintenanceEnabled('health')&&!maintenanceEnabled('multiformat')){
 omit($('batchAudio'))
 if(!maintenanceEnabled('metadata'))omit($('batchAdvanced'))
}
for(const option of $('filter').options){
 const module={gain:'health',mono:'health',match:'metadata',uncertain:'metadata'}[option.value]
 if((module&&!maintenanceEnabled(module))||
    (option.value==='low'&&!maintenanceEnabled('health')&&!maintenanceEnabled('multiformat')))
  option.hidden=option.disabled=true
}
if(!maintenanceEnabled('organize')){
 omit($('batchFolders'))
 omit($('organize'))
}
const tasks=()=>[...document.querySelectorAll('.options input[value]:enabled:checked')].map(e=>e.value)
const selectionRule=()=>{
 if(aligning())return a=>!!a.opus&&(!a.alignment||a.alignment[0]==='renumber'||(harmonize.checked&&a.alignment[0]==='eligible'))
 const audio=tasks().length>0,folders=kinds().length>0,scope=$('moveScope').value
 if(!audio&&!folders)return a=>Boolean(a.opus||a.flac)
 return a=>Boolean((audio&&a.opus)||(folders&&
  (scope!=='library'&&a.flac||scope!=='archive'&&a.opus)))
}
const selected=()=>visible.filter(selectionRule()).filter(a=>!unchecked.has(a.id))
const kinds=()=>[...document.querySelectorAll('#folderOptions input:enabled:checked')].map(e=>e.dataset.kind)
const targetAlbum=maintenanceEnabled('organize')&&new URLSearchParams(location.search).get('organize')
const setupParams=new URLSearchParams(location.search)
setupParams.delete('panel')
const fromLibrary=maintenanceEnabled('metadata')&&['1','numbering'].includes(setupParams.get('harmonize'))
const requestedAlbums=setupParams.get('albums')?.split(',')
const harmonize=document.querySelector('input[value="harmonize"]')
const numbering=document.querySelector('input[value="numbering"]')
const aligning=()=>harmonize.checked||numbering.checked
function harmonizeOnly(mode=harmonize){
 for(const box of document.querySelectorAll('#setup .options input[type=checkbox]'))box.checked=box===mode
 $('filter').value='match'
 $('batchTags').open=true
 $('chooseAlbums').open=true
 $('search').value=$('artist').value=''
}
const setupKey='maintenance.setup.'+(setupParams.size?'?'+setupParams:'')
function readChoice(key){
 try{return JSON.parse(sessionStorage.getItem(key))}catch{return null}
}
function saveChoice(key,value){
 try{sessionStorage.setItem(key,JSON.stringify(value))}catch{}
}
const controls=()=>[...document.querySelectorAll('#setup .filters input,#setup .filters select,#setup .options input,#moveScope')].filter(e=>!e.closest('[hidden].taskGroup,label[hidden]'))
const taskNames={batch:window.supraT('Préparer un lot','Prepare a batch'),health:window.supraT('Diagnostiquer la bibliothèque','Check library health'),sync:window.supraT('Actualiser les notes et les écoutes','Refresh ratings and plays'),history:window.supraT('Historique et restauration','History and recovery')}
const taskButtons=[...$('views').querySelectorAll('[data-task]')]
const availableTasks={batch:batchAvailable,health:maintenanceEnabled('health'),
 sync:maintenanceEnabled('discovery'),history:batchAvailable}
for(const button of taskButtons)button.hidden=!availableTasks[button.dataset.task]
let activeTask
function taskFromUrl(){
 const params=new URLSearchParams(location.search)
 const key=params.get('panel')
 if(Object.hasOwn(taskNames,key))return key
 if(params.has('legacyOrganize')||readChoice('suprabox.organize')?.url===location.pathname+location.search)return 'history'
 return 'batch'
}
function taskStatus(){
 const job=state?.job
 const tracking=job&&!$('work').hidden
 const batch=taskButtons[0]
 let label=window.supraT('Mon lot','My batch'),heading=taskNames[activeTask]
 const restoring=tracking&&job.phase==='restore'
 const step=!tracking?1:job.status==='done'?4:job.status==='review'?2:job.phase==='apply'?3:2
 $('lotSteps').hidden=!!restoring||!batchAvailable
 for(const [i,item] of [...$('lotSteps').children].entries()){
  if(i+1===step)item.setAttribute('aria-current','step')
  else item.removeAttribute('aria-current')
  item.classList.toggle('passed',i+1<step)
 }
 if(tracking){
  label=({review:window.supraT('Aperçu','Preview'),done:window.supraT('Bilan','Summary')})[job.status]||window.supraT('Suivi','Progress')
  if(state.running)label+=' '+Math.floor(100*job.cursor/Math.max(1,job.entries.length))+' %'
 }
 if(activeTask==='batch'){
  if(restoring)heading=job.status==='done'?window.supraT('Bilan de la restauration','Restore summary'):window.supraT('Restaurer le lot','Restore batch')
  else heading=tracking&&job.status==='review'?window.supraT('Choisir les changements à appliquer','Choose changes to apply'):['',window.supraT('Préparer un lot','Prepare a batch'),window.supraT('Simuler sur des copies','Simulate on copies'),window.supraT('Appliquer la sélection','Apply selection'),window.supraT('Bilan du lot','Batch summary')][step]
 }
 if(batch.textContent!==label)batch.textContent=label
 batch.dataset.busy=String(!!state?.running)
 batch.title=tracking?labels[job.status]+' · '+job.cursor+' / '+job.entries.length:taskNames.batch
 $('mount').hidden=activeTask!=='batch'
 if($('taskTitle').textContent!==heading)$('taskTitle').textContent=heading
}
function showTask(key,push=false){
 if(!availableTasks[key])key=taskButtons.find(button=>!button.hidden)?.dataset.task
 if(!key){
  $('views').hidden=true
  for(const tab of taskButtons)$(tab.getAttribute('aria-controls')).hidden=true
  return
 }
 if(push&&activeTask!==key){
  const url=new URL(location.href)
  url.searchParams.set('panel',key)
  history.pushState({page:'overview'},'',url)
 }
 activeTask=key
 for(const tab of taskButtons){
  const current=tab.dataset.task===key
  $(tab.getAttribute('aria-controls')).hidden=!current
  tab.classList.toggle('active',current)
  tab.setAttribute('aria-pressed',String(current))
 }
 // health.js handles the initial deep link once its toggle handler is ready.
 if(key==='sync'&&$('syncPanel').ontoggle)$('syncPanel').open=true
 if(key==='history'&&state)loadHistory()
 taskStatus()
 if(push)window.scrollTo(0,0)
}
$('views').onclick=e=>{
 const tab=e.target.closest('[data-task]')
 if(tab)showTask(tab.dataset.task,true)
}
window.addEventListener('popstate',()=>showTask(taskFromUrl()))
$('chooseAlbums').open=matchMedia('(min-width:851px)').matches
if(targetAlbum)$('batchFolders').open=true
showTask(taskFromUrl())
const activity=new MutationObserver(()=>{
 taskButtons[1].dataset.busy=String(!$('auditProgress').hidden||!$('gainProgress').hidden)
 taskButtons[2].dataset.busy=String(!$('stopSync').hidden)
})
for(const id of ['auditProgress','gainProgress','stopSync'])activity.observe($(id),{attributes:true,attributeFilter:['hidden']})
function summarizeChoices(rows,n){
 const terms={...names,encode:window.supraT('Réencodage sous ','Re-encode below ')+limits.Opus+' kb/s',case:window.supraT('Casse','Case'),name:window.supraT('Nom','Name'),tree:window.supraT('Arborescence','Folder structure'),includeShort:window.supraT('Extraits inclus','Samples included'),force:window.supraT('Recontrôle','Recheck')}
 for(const group of document.querySelectorAll('.taskGroup')){
  const active=[...group.querySelectorAll('input[type=checkbox]:checked')].map(e=>terms[e.dataset.kind||e.id||e.value])
  if(group.id==='batchFolders'&&active.length)active.unshift($('moveScope').selectedOptions[0].textContent)
  group.querySelector('summary span').textContent=active.join(' · ')
 }
 const warnings=[]
 if(aligning())warnings.push(window.supraT('Les pistes doivent concorder. Pour passer d’un disque à plusieurs ou inversement, chaque correspondance doit être unique et suivre le même ordre. Un remaster peut avoir la même empreinte. Vérifie les éditions avant de valider.','Tracks must match. To switch between single and multiple discs, each match must be unique and in the same order. Remasters may share fingerprints. Check the editions before confirming.'))
 if(tasks().includes('musicbrainz'))warnings.push(window.supraT('Envoi de métadonnées à MusicBrainz et, en mode systématique, d’empreintes à AcoustID.','Metadata is sent to MusicBrainz and, in systematic mode, fingerprints to AcoustID.'))
 if(tasks().includes('encode')&&limits.Opus>state.kbps)warnings.push(window.supraT('Le seuil Opus dépasse la cible. Les pistes déjà à la cible ou au-dessus sont conservées.','The Opus threshold exceeds the target. Tracks at or above the target are kept.'))
 if(maintenanceEnabled('organize')&&rows.length&&!n&&!kinds().length)warnings.push(window.supraT('Sans Opus, sélectionne une correction de rangement.','Without Opus, choose a folder correction.'))
 $('batchAlert').hidden=!warnings.length
 $('batchAlert').textContent=warnings.join(' ')
}
const controlKey=e=>e.id||e.dataset.kind||e.value
function rememberSetup(){
 saveChoice(setupKey,{excluded:[...unchecked],fields:Object.fromEntries(controls().map(e=>[controlKey(e),e.type==='checkbox'?e.checked:e.value]))})
}
function foldersOnly(){
 document.querySelectorAll('#setup .options input[type=checkbox]').forEach(e=>e.checked=!!e.dataset.kind)
 filter()
 rememberSetup()
}
$('foldersOnly').onclick=foldersOnly
async function prepareFromAudit({ids,scope,gain=false}){
 try{
  if(!state||pending)return feedback(window.supraT('Chargement du lot en cours. Réessaie dans un instant.','Loading the batch. Try again shortly.'))
  if(state?.job&&!['done','discarded'].includes(state.job.status))return feedback(window.supraT('Termine ou écarte le lot en cours.','Finish or discard the current batch.'))
  if(!albums.length)await loadAlbums()
  const wanted=new Set(ids)
  const matches=albums.filter(a=>wanted.has(a.id)&&(scope||a.opus))
  if(!matches.length)return feedback(window.supraT('Aucun album compatible. Les corrections audio et de tags nécessitent des Opus.','No compatible albums. Audio and tag corrections require Opus.'))
  if(readChoice(setupKey)&&!confirm(window.supraT('Remplacer la sélection et les opérations préparées par celles du diagnostic ?','Replace the current selection and prepared operations with those from the health check?')))return
  showSetup=true
  render()
  $('search').value=$('artist').value=''
  $('filter').value='all'
  $('moveScope').value=scope||'both'
  const included=new Set(matches.map(a=>a.id))
  unchecked=new Set(albums.filter(a=>!included.has(a.id)).map(a=>a.id))
  for(const box of document.querySelectorAll('#setup .options input[type=checkbox]')){
   box.checked=scope?!!box.dataset.kind:gain&&box.value==='gain'
  }
  for(const group of document.querySelectorAll('.taskGroup'))group.open=group.id===(scope?'batchFolders':gain?'batchAudio':'batchTags')
  $('chooseAlbums').open=true
  filter()
  rememberSetup()
  feedback('')
  const hint=$('fromAudit')
  hint.hidden=false
  hint.textContent=window.supraT('Depuis le diagnostic · ','From health check · ')+(scope?window.supraT('Vérifie le rangement.','Check folder organization.'):gain?window.supraT('Vérifie le recalcul ReplayGain.','Check ReplayGain recalculation.'):window.supraT('Choisis les opérations à simuler.','Choose operations to simulate.'))+
   (included.size<wanted.size?window.supraT(' Albums indisponibles ou sans Opus écartés · ',' Skipped unavailable albums or albums without Opus · ')+(wanted.size-included.size):'')
  showTask('batch',true)
  $('chooseAlbums').querySelector('summary').focus({preventScroll:true})
 }catch(e){feedback(e.message)}
}
function entryStatus(e){
 if(e.status==='unchanged'&&e.eligibility==='blocked')return window.supraT('Bloqué','Blocked')
 if(e.status==='unchanged'&&e.eligibility==='manual')return window.supraT('À comparer','Compare')
 return labels[e.status]
}
function editionReport(e){
 if(!e.editions?.length)return e.titleDifferences&&e.eligibility==='eligible'&&e.status==='ready'?
  '<p>'+window.supraT('Même édition · vérifier les tags FLAC avant de remplacer les tags Opus. Titres différents · ','Same release · check FLAC tags before replacing Opus tags. Different titles · ')+Number(e.titleDifferences)+'</p>':''
 if(e.status==='applied'&&e.numberingOnly)return '<p><b>'+window.supraT('Numérotation appliquée · ','Numbering applied · ')+esc(e.opusDiscSizes.join(' + '))+' → '+esc(e.discSizes.join(' + '))+'</b></p>'
 const edition=x=>esc([x.album,x.year].filter(Boolean).join(' · '))+' '+(x.release?'<a target="_blank" rel="noopener noreferrer" href="https://musicbrainz.org/release/'+encodeURIComponent(x.release)+'">MusicBrainz ↗</a>':window.supraT('Sans identifiant','No identifier'))
 const scope=e.numberingOnly?window.supraT('Numéros et totaux uniquement · édition Opus conservée','Numbers and totals only · Opus release retained'):window.supraT('Édition FLAC · remplacement des tags Opus selon tes réglages','FLAC release · replace Opus tags according to your preferences')
 return '<b>'+scope+'</b>'+window.supraT('<p>Opus initial · ','<p>Original Opus · ')+edition(e.editions[1])+window.supraT('<br>Référence FLAC · ','<br>FLAC reference · ')+edition(e.editions[0])+'</p>'+
  (e.eligibility==='renumber'&&e.status==='ready'?window.supraT('<p><b>Renumérotation Opus · ','<p><b>Renumber Opus · ')+esc(e.opusDiscSizes?.join(' + ')||String(e.discSizes.reduce((a,b)=>a+b,0)))+' → '+esc(e.discSizes.join(' + '))+window.supraT('</b> · sans réencodage ni déplacement. Vérifie les positions dans le détail et coche cet album individuellement.</p>','</b> · without moving or re-encoding. Check the positions in the details and select this album individually.</p>'):'')+
  (e.titleDifferences&&['eligible','renumber'].includes(e.eligibility)?'<p>'+count(e.titleDifferences,window.supraT('titre','title'))+window.supraT(' à relire · voir le détail des écarts.</p>',' to review · see detailed differences.</p>'):'')
}
function moveReport(e){
 const labels={name:window.supraT('Nom','Name'),tree:window.supraT('Arborescence','Folder structure'),case:window.supraT('Casse','Case')}
 return (e.moves||[]).map(m=>'<div class="movePath"><b>'+(m.root==='archive'?'FLAC':'Opus')+' · '+(labels[m.kind]||window.supraT('Rangement','Organization'))+'</b><code>'+esc(m.source)+'</code><code class="green">→ '+esc(m.dest)+'</code>'+((m.extras||[]).map(x=>window.supraT('<p>Annexe · ','<p>Extra · ')+esc(x)+'</p>').join(''))+'</div>').join('')+
 (e.blockedMoves||[]).map(x=>window.supraT('<p class="error">Déplacement bloqué · ','<p class="error">Move blocked · ')+esc(x)+'</p>').join('')
}
function singleLabel(options){
 return window.supraT('Réencoder uniquement ','Re-encode only ')+options.title+' · '+options.oldSeconds.toFixed(1)+' s → '+options.newSeconds.toFixed(1)+' s · '+window.supraT('ReplayGain sur tout l’album.','ReplayGain across the album.')
}
function operationText(ops,organize){
 return [...ops.map(k=>names[k]||k),...(organize?[window.supraT('Rangement · ','Organization · ')+({both:window.supraT('FLAC et Opus','FLAC and Opus'),archive:'FLAC',library:'Opus'}[organize.scope]||'')]:[])].join(' · ')
}
function totals(){
 const rows=selected(),n=sum(rows,'opus'),volume=sum(rows,'opusBytes')
 summarizeChoices(rows,n)
 $('selectionCount').textContent=count(rows.length,'album')+' · '+n+' Opus · '+sum(rows,'flac')+' FLAC'
 $('estimate').textContent=count(rows.length,'album')+' · '+size(volume)+window.supraT('   /   Libre · ','   /   Free · ')+size(state.free)
 if(rows.length&&!tasks().length&&!kinds().length)$('estimate').textContent=window.supraT('Sélection conservée. Choisis une opération.','Selection kept. Choose an operation.')
 $('simulate').disabled=!!state.libraryPreview||!(n&&tasks().length||kinds().length&&rows.some(a=>$('moveScope').value==='both'||a[$('moveScope').value==='archive'?'flac':'opus']))||pending
}
function filter(){
 const q=norm($('search').value),artist=$('artist').value
 if(aligning())$('filter').value='match'
 $('filter').disabled=aligning()
 $('filter').querySelector('[value=match]').textContent=harmonize.checked?window.supraT('Éditions à confirmer ou titres différents','Unconfirmed editions or different titles'):window.supraT('Éditions à confirmer','Unconfirmed editions')
 if($('filter').selectedOptions[0]?.disabled)$('filter').value='all'
 const k=$('filter').value
 $('filterLimit').hidden=k!=='low'
 $('filterLimit').textContent=Object.entries(limits).map(([codec,limit])=>codec+' < '+limit+' kb/s').join(' · ')+(maintenanceEnabled('multiformat')?window.supraT('. Réencodage sélectif réservé aux Opus avec FLAC confirmé.','. Selective re-encoding requires Opus and a verified FLAC source.'):'')
 visible=albums.filter(a=>(k==='low'||a.opus||a.flac)&&(!artist||artist===a.artist)&&norm(a.artist+' '+a.album).includes(q)&&
 ({all:true,low:a.flags?.low,gain:a.missingGain,source:a.flac,missing:!a.flac,mono:a.opusMono,match:!a.audioConfirmed&&(a.match||harmonize.checked&&a.flac&&a.opus&&a.evidence?.titleMismatches),uncertain:!a.audioConfirmed&&a.flac&&a.opus&&(a.match||!a.exact||a.evidence?.state!=="ok")})[k])
 $('results').textContent=count(visible.length,'album')+(visible.length>1?window.supraT(' visibles',' visible'):' visible')
 const eligible=selectionRule()
 $('albums').innerHTML=visible.map(a=>'<label class="line"><input type="checkbox" data-album="'+a.id+'" '+(!eligible(a)?'disabled':unchecked.has(a.id)?'':'checked')+'><span>'+esc(a.album)+'<em>'+esc(a.artist)+' · '+esc(a.year)+'</em>'+(aligning()&&a.alignment?'<em>'+esc(window.supraLanguage.message(numbering.checked&&a.alignment[0]==='eligible'?'Numérotation déjà identique.':a.alignment[1]))+'</em>':'')+'</span><p>'+esc(a.formats?.join(' / ')||[a.opus&&'Opus',a.flac&&'FLAC'].filter(Boolean).join(' / '))+'</p><p>'+esc(k==='low'?Object.entries(a.lowRates||{}).map(([codec,rate])=>codec+' · '+rate+' kb/s').join(' / '):(a.minRate?'min. ≈ '+a.minRate+' kb/s':'—'))+'</p></label>').join('')||window.supraT('<p>Aucun album. Vérifie les filtres ou actualise l’index dans Bibliothèque.</p>','<p>No albums. Check filters or refresh the library index.</p>')
 totals()
}
async function loadAlbums(){
 const collection=await api(maintenanceEnabled('metadata')?'/collection?alignment=1':'/collection')
 for(const a of collection.albums)a.alignment=collection.alignment?.[a.id]
 limits=collection.bitrateLimits||{}
 albums=collection.albums.sort((a,b)=>a.artist.localeCompare(b.artist,'fr')||a.album.localeCompare(b.album,'fr'))
 $('artist').innerHTML=window.supraT('<option value="">Tous les artistes</option>','<option value="">All artists</option>')+[...new Set(albums.map(a=>a.artist))].map(x=>'<option>'+esc(x)+'</option>').join('')
 $('target').textContent='Opus < '+limits.Opus+' kb/s → '+state.kbps+window.supraT(' kb/s VBR depuis un FLAC confirmé uniquement.',' kbps VBR from confirmed FLAC only.')
 const saved=readChoice(setupKey)
 if(fromLibrary){
  harmonizeOnly(setupParams.get('harmonize')==='numbering'?numbering:harmonize)
  if(requestedAlbums)unchecked=new Set(albums.filter(a=>!requestedAlbums.includes(a.id)).map(a=>a.id))
 }else if(saved){
  unchecked=new Set(saved.excluded)
  // 0.7.0 saved positional controls including the retired year action.
  const legacy=['search','artist','filter','encode','threshold','gain','clean','year','cover','musicbrainz','includeShort','force','moveScope','case','name','tree']
  const fields=Array.isArray(saved.fields)?Object.fromEntries(legacy.map((key,i)=>[key,saved.fields[i]])):saved.fields||{}
  for(const e of controls()){
   const value=fields[controlKey(e)]
   if(e.type==='checkbox'&&typeof value==='boolean')e.checked=value
   else if(e.type!=='checkbox'&&typeof value==='string')e.value=value
  }
 }else if(targetAlbum){
  unchecked=new Set(albums.filter(a=>a.id!==targetAlbum).map(a=>a.id))
  foldersOnly()
  $('setup').scrollIntoView()
 }
 filter()
}
function button(key,text,primary=false){return '<button data-action="'+key+'" class="'+(primary?'primary':'')+'">'+text+'</button>'}
let checking=false,selectionError=''
async function checkReview(){
 $('review').querySelector('.confirm')?.remove()
 $('reviewTools').querySelector('.confirm')?.remove()
 selectionError=''
 if(!state.job.options.organize||!canBatch(state.job.options))return reviewTotal()
 const id=state.job.id
 checking=true
 reviewTotal()
 try{
  await api('/batch/select',{id,ids:[...reviewIds]})
  saveChoice('review.'+id,[...reviewIds])
 }catch(e){
  selectionError=window.supraT('Sélection non validée. Vérifie les collisions et les destinations. ','Selection not validated. Check collisions and destinations. ')+e.message
 }finally{
  checking=false
  if(state.job?.id===id)reviewTotal()
 }
}
function matchAction(e){
 if(!maintenanceEnabled('metadata'))return ''
 const match=state.numberingMatches?.[e.id],t=window.supraT
 if(e.status!=='applied'||!e.numberingOnly||!match)return ''
 const link='<a href="/demo/library/?album='+encodeURIComponent(e.id)+'">'+t('Fiche album','Album details')+' →</a>'
 if(match.confirmed)return '<p class="green">'+t('Correspondance audio confirmée','Audio match confirmed')+' · '+link+'</p>'
 return '<section class="matchResult"><b>'+Number(match.tracks)+' / '+Number(match.tracks)+t(' pistes concordantes',' tracks matched')+'</b><p>'+
 t('Les deux éditions sont conservées. Confirmer retire cet album des éditions à vérifier et autorise un futur réencodage depuis les FLAC. Les empreintes ne garantissent pas le même mastering.','Both releases are preserved. Confirming clears this album from review and allows future re-encoding from FLAC. Fingerprints cannot guarantee the same mastering.')+
 '</p><button data-match="'+esc(e.id)+'" data-version="'+esc(match.version)+'">'+t('Confirmer aussi la correspondance audio','Also confirm audio match')+'</button> '+link+'<span role="status"></span></section>'
}
function reviewTotal(){
 const rows=state.job.entries.filter(e=>reviewIds.has(e.id))
 const b=$('applyCount')
 if(!b)return
 if(!state.job.options.organize)saveChoice('review.'+state.job.id,[...reviewIds])
 for(const box of document.querySelectorAll('[data-include],#review [data-action],#reviewTools [data-action]'))box.disabled=checking
 b.setAttribute('role','status')
 const t=window.supraT
 b.textContent=rows.length?[count(rows.length,'album'),sum(rows,'changed')&&count(sum(rows,'changed'),t('fichier','file')),
  rows.flatMap(e=>e.moves||[]).length&&count(rows.flatMap(e=>e.moves||[]).length,t('déplacement','move')),
  sum(rows,'encoded')&&count(sum(rows,'encoded'),t('réencodage','re-encode')),
  sum(rows,'before')&&size(sum(rows,'before'))+t(' à sauvegarder',' to back up')].filter(Boolean).join(' · '):
  !state.writable?t('Lecture seule','Read only'):t('Coche un album pour appliquer les changements.','Select an album to apply changes.')
 const action=document.querySelector('[data-action="apply"]')
 if(action){
  const renumber=rows.filter(e=>e.eligibility==='renumber').length
  if(renumber)b.textContent+=t(' · Renuméroter les Opus de ',' · Renumber Opus files for ')+count(renumber,'album')
  const short=state.free<sum(rows,'before')+64*1024**2
  action.disabled=!!state.rulesChanged||!!state.libraryPreview&&!state.independentPreview||checking||!!selectionError||!rows.length||short
  if(short)b.textContent+=window.supraT(' · Espace insuffisant dans /state',' · Not enough space in /state')
 }
 if(checking)b.textContent+=window.supraT(' · Vérification des destinations…',' · Checking destinations…')
 if(selectionError)b.textContent+=' · '+selectionError
}
function remaining(seconds){
 if(!Number.isFinite(seconds))return ''
 const s=Math.max(1,Math.ceil(seconds))
 if(s<60)return window.supraT('Environ ','About ')+s+window.supraT(' s restantes',' s remaining')
 const mins=Math.ceil(s/60)
 return window.supraT('Temps restant estimé · ','Estimated time left · ')+(mins>=60?Math.floor(mins/60)+' h ':'')+(mins%60?mins%60+' min':'')
}
let reportPhase=''
function render(){
 const j=state.job
 $('live').textContent=state.running?window.supraT('En cours','Running'):'SupraBox 1.3.3'
 $('mount').textContent=(state.writable?window.supraT('Écriture activée','Write enabled'):window.supraT('Lecture seule · simulation disponible','Read-only · simulation available'))+' · '+(state.jelly.enabled?window.supraT('Jellyfin activé','Jellyfin enabled'):window.supraT('Notifications Jellyfin désactivées','Jellyfin notifications off'))
 const setup=!j||j.status==='discarded'||(showSetup&&j.status==='done')
 const box=$('previewConflict'),staged=state.libraryPreview
 box.hidden=!staged||!(setup||j?.status==='review')
 const previewKey=JSON.stringify([setup,staged,state.independentPreview])
 const previewChanged=box.dataset.key!==previewKey
 box.dataset.key=previewKey
 if(!box.hidden&&previewChanged){
  const t=window.supraT
  const label=[staged.artist,staged.name].filter(Boolean).join(' — ')
  const files=staged.kind==='opus'?staged.count+' Opus':count(staged.count,t('fichier','file'))
  const title=document.createElement('strong')
  title.textContent=label+' · '+files+t(' en attente',' pending')
  const message=document.createElement('p')
  message.textContent=state.independentPreview?
   t('Cet album est prêt à publier. Tu peux aussi terminer le réencodage de la piste ici. Les deux opérations sont indépendantes.','This album is ready to publish. You can also finish re-encoding the track here. The two operations are independent.'):setup?
   t('Applique ou écarte les copies préparées avant de lancer une simulation.','Apply or discard the staged copies before starting a simulation.'):
   t('Pour appliquer cette simulation, écarte les copies de « ','To apply this simulation, discard the staged copies of “')+staged.name+
   t(' ». Les originaux restent intacts. Pour publier ces copies, écarte plutôt la simulation ci-dessous.','”. Originals stay intact. To publish those copies, discard the simulation below instead.')
  const link=document.createElement('a')
  link.href='/demo/library/?preview='+encodeURIComponent(staged.id)
  link.textContent=t('Examiner les copies de ','Review staged files for ')+label+' →'
  box.replaceChildren(title,message,link)
 }
 $('setup').hidden=!setup
 $('work').hidden=setup
 taskStatus()
 if(setup){if(previewChanged&&albums.length)totals();return}
 $('phase').textContent=labels[j.status]
 $('progress').value=j.cursor/j.entries.length
 $('message').textContent=[j.cursor+' / '+count(j.entries.length,'album'),remaining(state.eta)||(!state.pausing&&state.running?window.supraT('Estimation en cours…','Estimating…'):''),window.supraLanguage.message(j.note),window.supraLanguage.message(j.notice),state.pausing?window.supraT('Pause après les albums en cours','Pause after current albums'):''].filter(Boolean).join(' · ')
 const resources=state.resources||{},fmt=(n,digits=1)=>Number.isFinite(n)?Number(n).toLocaleString(window.supraT('fr-FR','en-US'),{maximumFractionDigits:digits}):'—'
 const cpu=resources.cpu==null?'—':fmt(resources.cpu)+window.supraT(' cœurs',' cores')+(resources.cpuLimit==null?'':` / ${fmt(resources.cpuLimit)} ${window.supraT('cœurs','cores')}`)
 const memory=resources.memory==null?'—':`${fmt(resources.memory/1024**3,2)} ${window.supraT('Gio','GiB')}`+(resources.memoryLimit==null?'':` / ${fmt(resources.memoryLimit/1024**3,2)} ${window.supraT('Gio','GiB')}`)
 const active=Array.isArray(state.activeAlbums)?state.activeAlbums:[]
 $('runtime').hidden=!state.running&&!active.length
 $('resourceSummary').innerHTML=[state.workers==null?'':`${active.length} / ${esc(state.workers)} ${window.supraT('albums en cours','active albums')}`,`CPU ${esc(cpu)}`,`${window.supraT('Mémoire','Memory')} ${esc(memory)}`].filter(Boolean).map(x=>'<span>'+x+'</span>').join('')
 $('activeAlbums').innerHTML=active.map(a=>'<article class="activeAlbum"><strong>'+esc(a.artist||'')+' · '+esc(a.album||'')+'</strong><span>'+esc(window.supraLanguage.message(a.progress)||'')+'</span></article>').join('')
 const key=[j.id,j.status,j.cursor,state.rulesChanged,j.purgedAt,JSON.stringify(state.restorableIds),state.writable,state.running,state.pausing,JSON.stringify(state.numberingMatches),JSON.stringify(state.libraryPreview),state.independentPreview].join('/')
 if(key===last)return
 last=key
 const review=j.status==='review'
 $('ops').textContent=operationText(j.options.ops,j.options.organize)+(j.options.ops.includes('encode')?window.supraT(' · sous ',' · below ')+j.options.threshold+window.supraT(' kb/s → ',' kbps → ')+(j.kbps||state.kbps)+window.supraT(' kb/s VBR · ',' kbps VBR · ')+(j.options.includeShort?window.supraT('Extraits inclus','Samples included'):window.supraT('Extraits protégés · ','Protected samples · ')+sum(j.entries,'short')):'')
 $('controls').innerHTML=state.running?(state.pausing?'':button('pause',window.supraT('Mettre en pause','Pause'))):j.status==='paused'&&!state.rulesChanged&&(j.phase==='restore'||canBatch(j.options))?button('resume',window.supraT('Reprendre','Resume'),true):j.status==='done'?button('history',window.supraT('Consulter l’historique','View history'),true)+button('new',window.supraT('Nouvelle simulation','New simulation')):''
 if(j.options.singleOpus)$('ops').textContent=singleLabel(j.options)
 const entries=j.entries
 const cards=j.phase==='simulate'&&j.options.ops.some(k=>k==='harmonize'||k==='numbering')?[
  [window.supraT('Albums prêts','Ready albums'),entries.filter(e=>e.status==='ready').length],
  [window.supraT('Dont titres à relire','With titles to review'),entries.filter(e=>e.status==='ready'&&e.titleDifferences).length],
  [window.supraT('Découpage différent','Different disc layout'),entries.filter(e=>['manual','renumber'].includes(e.eligibility)).length],
  [window.supraT('Bloqués ou en erreur','Blocked or failed'),entries.filter(e=>e.eligibility==='blocked'||e.status==='error').length]
 ]:[[window.supraT('Fichiers prévus','Planned files'),sum(entries,'changed')],[window.supraT('Sources à vérifier','Sources to check'),sum(entries,'blocked')],[window.supraT('Réencodages prévus','Planned re-encodes'),sum(entries,'encoded')],[window.supraT('Albums en erreur','Failed albums'),entries.filter(e=>e.status==='error'||(e.status==='applied'&&e.note)).length]]
 $('totals').innerHTML=cards.map(([k,v])=>'<div class="card"><p>'+k+'</p><b>'+v+'</b></div>').join('')
 const phase=[j.id,j.phase].join('/')
 const sameReport=phase===reportPhase
 reportPhase=phase
 const openReports=new Map()
 if(sameReport){
  for(const detail of $('report').querySelectorAll('details[data-id]')){
   if(detail.open||detail.querySelector('.tagDiff'))openReports.set(detail.dataset.id,detail)
  }
 }
 if(review){
  if(!sameReport)selectionError=''
  const saved=j.selectedIds??readChoice('review.'+j.id)
  const keep=sameReport&&$('applyCount')?reviewIds:saved&&new Set(saved)
  reviewIds=new Set(entries.filter(e=>e.status==='ready'&&(keep?keep.has(e.id):!e.titleDifferences&&e.eligibility!=='renumber')).map(e=>e.id))
 }
 const finished=j.status==='done'?'<p>'+count(entries.filter(e=>e.status==='applied').length,'album')+window.supraT(' en version appliquée · Restaurations réussies · ',' applied · Successful restores · ')+entries.filter(e=>e.status==='restored').length+window.supraT(' · Albums écartés · ',' · Skipped albums · ')+entries.filter(e=>e.status==='excluded').length+'</p>':''
 const t=window.supraT
 const ready=entries.filter(e=>e.status==='ready')
 const manual=ready.filter(e=>e.eligibility==='renumber')
 const canSelect=review&&ready.length>0&&canBatch(j.options)
 const bulk=ready.length>1&&ready.length> manual.length
 const undo=new Set(state.restorableIds||[])
 const applied=entries.filter(e=>e.status==='applied')
 let notice=''
 if((review||j.status==='paused')&&j.phase!=='restore'&&!canBatch(j.options))
  notice='<p role="alert">'+t('Réactive les modules utilisés par ce lot pour continuer.','Enable the modules used by this batch to continue.')+'</p>'
 if(state.rulesChanged)notice='<p class="notice" role="alert">'+t('Règles modifiées ou aperçu ancien. Écarte cette simulation et relance-la avant d’appliquer.','Rules changed or preview outdated. Discard this simulation and run it again before applying.')+'</p>'
 if(j.status==='done'&&applied.length&&state.restorableIds){
  const reason=j.purgedAt?t('Sauvegarde purgée','Backup purged'):state.libraryPreview?
   t('Termine l’aperçu en cours avant de restaurer.','Finish the current preview before restoring.'):
   t('Certains volumes ne sont pas accessibles en écriture.','Some volumes are not writable.')
  notice=undo.size===applied.length?'<div class="historyActions"><button data-undo="'+esc(j.id)+'">'+t('Restaurer ce lot','Restore this batch')+'</button></div>':'<p>'+reason+'</p>'
 }
 $('reviewTools').innerHTML=finished+notice+(review?'<p>'+(!ready.length?t('Aucun changement à appliquer.','No changes to apply.'):
  t('Aucun fichier modifié. Déplie un album pour comparer les changements.','No files changed. Expand an album to compare changes.'))+'</p>':'')+
  (review&&!state.writable?'<p>'+t('Lecture seule. Tu peux examiner les changements.','Read only. You can review changes.')+'</p>':'')+
  '<div class="historyActions">'+(canSelect&&bulk?button('select',manual.length?t('Cocher hors renumérotation','Select except renumbering'):t('Tout cocher','Select all')):'')+
  (canSelect&&ready.length>1?button('clear',t('Décocher','Deselect')):'')+
  (j.phase==='simulate'&&!state.running?button('discard',t('Écarter la simulation','Discard simulation')):'')+'</div>'
 $('review').hidden=!canSelect
 $('review').scrollTop=0
 $('review').innerHTML=canSelect?'<div class="decisionRow"><p id="applyCount"></p>'+
  (state.writable?button('apply',j.options.singleOpus?t('Sauvegarder et remplacer la piste','Back up and replace track'):t('Sauvegarder et appliquer','Back up and apply'),true):'')+'</div>':''
 $('report').innerHTML=entries.filter(e=>e.status!=='waiting').map(e=>'<article class="entry"><div class="line">'+(canSelect&&e.status==='ready'?'<input type="checkbox" '+(reviewIds.has(e.id)?'checked':'')+window.supraT(' aria-label="Appliquer cet album"  data-include="',' aria-label="Apply to this album"  data-include="')+e.id+'">':'')+
 '<details data-id="'+e.id+'"><summary><b>'+esc(e.artist)+' · '+esc(e.album)+'</b><span class="'+(e.status==='error'||e.eligibility==='blocked'?'error':e.eligibility==='manual'?'':'green')+'">'+entryStatus(e)+'</span></summary><section></section></details></div>'+editionReport(e)+moveReport(e)+'<p>'+esc(window.supraLanguage.message(e.note)||(count(e.changed||0,'modification')+' · '+count(e.encoded||0,window.supraT('réencodage','re-encode'))+' · '+(e.blocked||0)+window.supraT(' sans source confirmée',' without confirmed source')+(e.short?window.supraT(' · Extraits protégés · ',' · Protected samples · ')+e.short:'')))+'</p>'+matchAction(e)+
 (undo.size&&applied.length>1&&undo.has(e.id)?'<div class="historyActions"><button data-undo="'+esc(j.id)+'" data-album="'+esc(e.id)+'">'+t('Restaurer cet album','Restore this album')+'</button></div>':'')+'</article>').join('')
 for(const detail of $('report').querySelectorAll('details[data-id]')){
  const old=openReports.get(detail.dataset.id)
  if(!old)continue
  const area=old.querySelector('section')
  if(area.querySelector('.tagDiff'))detail.querySelector('section').replaceWith(area)
  detail.open=old.open
 }
 reviewTotal()
}
async function refresh(){
 state=await api('/batch')
 render()
}
async function run(action,args={}){
 if(pending)return
 pending=true
 try{
  feedback('')
  await api('/batch/'+action,args)
  if(activeTask!=='batch')showTask('batch',true)
  showSetup=false
  last=''
  await refresh()
  if(!$('setup').hidden)await loadAlbums()
  window.scrollTo(0,0)
 }catch(e){feedback(e.message);await refresh().catch(()=>{})}finally{pending=false;if(!$('setup').hidden)totals()}
}
$('report').addEventListener('toggle',async e=>{
 const el=e.target
 if(!el.open||!el.dataset.id)return
 const area=el.querySelector('section')
 if(area.innerHTML)return
 try{
  const rows=await api('/batch/'+state.job.id+'/'+el.dataset.id)
  area.innerHTML=tagDiff(rows,r=>r.changes,(r,i,grid)=>'<div class="trackrow"><b>'+esc(r.title)+'</b> · '+r.rate+' kb/s '+(r.encode?'→ '+r.newrate+' kb/s':'')+'<p>'+esc(r.file)+'</p><p class="'+(r.encode?'green':'')+'">'+esc(r.reason)+(r.encode?' · '+esc(r.source):'')+'</p>'+grid+'</div>',{summary:true})||window.supraT('Aucune différence.','No differences.')
 }catch{area.textContent=window.supraT('Aucun aperçu disponible.','No preview available.')}
},true)
$('setup').oninput=e=>{
 if([harmonize,numbering].includes(e.target)&&e.target.checked)harmonizeOnly(e.target)
 else if(e.target!==harmonize&&e.target.matches('.options input[type=checkbox]:checked'))harmonize.checked=numbering.checked=false
 const id=e.target.dataset.album
 if(id){if(e.target.checked)unchecked.delete(id);else unchecked.add(id);totals()}
 else filter()
 rememberSetup()
}
$('all').onclick=()=>{visible.forEach(a=>unchecked.delete(a.id));filter();rememberSetup()}
$('none').onclick=()=>{visible.forEach(a=>unchecked.add(a.id));filter();rememberSetup()}
$('simulate').onclick=()=>run('simulate',{ids:selected().map(a=>a.id),ops:tasks(),...(kinds().length?{organize:{scope:$('moveScope').value,kinds:kinds()}}:{}),bitrateLimits:limits,force:$('force').checked,includeShort:$('includeShort').checked})
$('report').onchange=e=>{
 const id=e.target.dataset.include
 if(id){if(e.target.checked)reviewIds.add(id);else reviewIds.delete(id);checkReview()}
}
async function loadHistory(){
 $('runs').textContent=window.supraT('Chargement…','Loading…')
 try{
  const history=await api('/batch/history')
  if(activeTask!=='history')return
  $('runs').innerHTML=history.map(j=>'<article class="entry"><b>'+new Date(j.created*1000).toLocaleString(window.supraT('fr-FR','en-US'))+' · '+labels[j.status]+'</b><p>'+esc(operationText(j.ops,j.organize))+'</p><p>'+window.supraT('Applications · ','Applied · ')+j.applied+window.supraT(' / Restaurations · ',' / Restores · ')+j.restored+'</p>'+(j.purged?window.supraT('<p>Sauvegarde purgée</p>','<p>Backup purged</p>'):j.applied&&state.writable&&!state.running&&['done','discarded'].includes(state.job?.status)?'<div class="historyActions"><button data-restore="'+j.id+window.supraT('">Restaurer ce lot</button></div>','">Restore this batch</button></div>'):'')+'</article>').join('')||window.supraT('Aucun traitement.','No jobs.')

 }catch(e){feedback(e.message)}
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('button')
 if(!b)return
 const action=b.dataset.action,id=state?.job?.id
 if(b.dataset.undo){
  const album=b.dataset.album,args={id:b.dataset.undo}
  if(album)args.ids=[album]
  const question=album?window.supraT('Restaurer uniquement cet album ?','Restore only this album?'):window.supraT('Restaurer tous les albums appliqués de ce lot ?','Restore all applied albums in this batch?')
  return confirmInline(b,question+window.supraT(' Les fichiers modifiés depuis seront ignorés.',' Files changed since then will be skipped.'),()=>run('restore',args))
 }
 if(b.dataset.restore)confirmInline(b,window.supraT('Restaurer les chemins et les fichiers sauvegardés de ce lot ? Les fichiers modifiés depuis seront ignorés.','Restore paths and backed-up files for this batch? Files changed since then will be skipped.'),()=>run('restore',{id:b.dataset.restore}))
 if(b.dataset.match){
  if(pending)return
  pending=true
  b.disabled=true
  const note=b.parentElement.querySelector('[role=status]')
  try{
   await api('/collection/confirm-audio/'+encodeURIComponent(b.dataset.match),{enable:true,confirm:true,version:b.dataset.version,numberingJob:id})
   last=''
   await refresh()
  }catch(err){
   note.textContent=err.message
   b.disabled=false
  }finally{pending=false}
  return
 }
 if(!action)return
 if(action==='history')return showTask('history',true)
 if(action==='new'){$('fromAudit').hidden=true;showSetup=true;unchecked.clear();await loadAlbums();render();window.scrollTo(0,0);return}
 if(action==='apply'){
  const ids=[...reviewIds]
  const confirmRenumber=state.job.entries.filter(e=>e.eligibility==='renumber'&&reviewIds.has(e.id)).map(e=>e.id).sort()
  if(checking||pending||selectionError||!ids.length||b.disabled)return
  b.disabled=true
  const approval=state.job.options.singleOpus?{confirmSingle:state.job.options.singleOpus}:{confirmRenumber}
  return run('apply',{id,ids,...approval}).finally(()=>reviewTotal())
 }else if(['select','clear'].includes(action)){
  reviewIds.clear()
  const manual=new Set(state.job.entries.filter(e=>e.eligibility==='renumber').map(e=>e.id))
  document.querySelectorAll('[data-include]').forEach(x=>{x.checked=action==='select'&&(!manual.has(x.dataset.include)||x.checked);if(x.checked)reviewIds.add(x.dataset.include)})
  checkReview()
 }else if(action==='discard')return run(action,{id})
 else run(action,{id})
})
async function init(){
 try{
  token=(await api('/api')).token
  if(!batchAvailable){
   if(!activeTask)feedback(window.supraT('Aucun module de maintenance actif.','No active maintenance modules.'))
   $('lotSteps').hidden=true
   $('mount').hidden=true
   $('live').textContent=''
   return
  }
  await refresh()
  if(activeTask==='history')loadHistory()
  if((targetAlbum||fromLibrary)&&state.job?.status==='done'&&!readChoice(setupKey)){showSetup=true;render()}
  if(!$('setup').hidden)await loadAlbums()
  setInterval(async()=>{if(!pending)try{await refresh()}catch{$('live').textContent=window.supraT('Connexion interrompue','Connection lost')}},2500)
 }catch(e){feedback(e.message)}
}
init()

let inventoryTimer
async function inventory(check=false){
 clearTimeout(inventoryTimer)
 const btn=$('checkDeps')
 btn.disabled=true
 try{
  if(check)await api('/dependencies',{})
  const d=await api('/dependencies')
  $('depTime').textContent=d.busy?window.supraT('Vérification en cours…','Checking…'):d.time?window.supraT('Dernière vérification le ','Last checked on ')+new Date(d.time*1000).toLocaleString(window.supraT('fr-FR','en-US')):window.supraT('Versions installées · aucune vérification en ligne','Installed versions · no online check')
  const upgrades=d.rows.filter(r=>r.upgrade).length,unknown=d.rows.filter(r=>!r.candidate).length
  $('depSummary').textContent=d.rows.length+window.supraT(' composants',' components')+(d.time?' · '+upgrades+window.supraT(' à mettre à jour · ',' to update · ')+unknown+window.supraT(' sans réponse',' no response'):'')
  $('depRows').innerHTML=d.rows.map(r=>'<tr><td><b>'+esc(r.name)+'</b></td><td>'+esc(r.source)+'</td><td>'+esc(r.current)+'</td><td>'+esc(r.candidate||'—')+'</td><td class="'+(r.upgrade?'error':r.candidate?'green':'')+'">'+(r.upgrade?window.supraT('Mise à jour disponible','Update available'):r.candidate?window.supraT('À jour','Up to date'):d.time?window.supraT('Indisponible','Unavailable'):window.supraT('Non vérifié','Not checked'))+'</td></tr>').join('')
  if(d.busy)inventoryTimer=setTimeout(()=>inventory(),1800)
  else btn.disabled=false
 }catch(e){btn.disabled=false;$('depTime').textContent=e.message}
}
$('deps').ontoggle=()=>{if($('deps').open)inventory()}
$('checkDeps').onclick=()=>inventory(true)
