const el=id=>document.getElementById(id)
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const size=x=>x>1e9?(x/1e9).toFixed(2)+window.supraT(' Go'," GB"):(x/1e6).toFixed(1)+window.supraT(' Mo'," MB")
const group=j=>['review','error','precheck'].includes(j.status)?2:j.status==='done'?3:['ignored','obsolete'].includes(j.status)?4:1
let sync=0,detailTime,data,tab=1,chosen,previous=''
function hideImports(){
 previous=''
 data=null
 el('overview').hidden=el('detail').hidden=true
 el('feedback').textContent=window.supraT('Imports désactivés. La file est conservée.','Imports disabled. The queue is preserved.')
}
async function refresh(){
 if(window.supraModules?.imports===false)return hideImports()
 try{
  const res=await fetch('/api')
  if(!res.ok)throw Error()
  const raw=await res.text()
  el('live').textContent=window.supraT('●  En ligne',"●  Online")
  const key=raw.replace(/\x22now\x22:\d+/, '')
  if(key===previous)return
  data=JSON.parse(raw)
  if(data.importsEnabled===false)return hideImports()
  if(!previous||el('overview').hidden&&el('detail').hidden){
   el('feedback').textContent=''
   el(visiblePage==='detail'?'detail':'overview').hidden=false
  }
  updateUpload()
  sync=Date.now()
  render()
  if(visiblePage==='detail'&&(!el('release')||data.jobs.find(j=>j.id===chosen)?.updated!==detailTime))detail(chosen)
  previous=key
 }catch{el('live').textContent=window.supraT('Connexion interrompue',"Connection lost")}
}
const outputName=j=>j?.delivery==='mp3'?'MP3':'Opus'
function seconds(j){
 return Math.max(0, data.stability+j.updated-data.now-Math.floor((Date.now()-sync)/1000))
}
function clocks(){
 if(!data)return
 for(const node of document.querySelectorAll('[data-wait]')){
  const j=data.jobs.find(item=>item.id===node.dataset.wait)
  if(!j)continue
  if(isZip(j)){node.textContent=window.supraT('ZIP incomplet · copie en attente',"Incomplete ZIP · waiting for transfer");continue}
  const n=seconds(j)
  node.textContent=n?window.supraT('Stabilisation · ',"Waiting for file stability · ")+Math.floor(n/60)+' min '+String(n%60).padStart(2,'0')+' s':window.supraT('En attente du prochain contrôle',"Waiting for next check")
  const bar=node.parentElement.querySelector('i')
  if(bar)bar.style.width=(100-100*n/Math.max(1,data.stability))+'%'
 }
}
const isZip=j=>/\.zip$/i.test(j.name)&&!j.zipRemoved
function phase(j){
 return j.status==='waiting'?'<span data-wait="'+j.id+'"></span>':esc(window.supraLanguage.message(j.phase))
}
setInterval(clocks,1000)
function render(){
 if(!data)return
 const jobs=data.jobs.filter(j=>tab===4||j.status!=='obsolete'),done=jobs.filter(j=>group(j)===3)
 const modules=window.supraModules||{}
 const paused=data.target==='lidarr'&&modules.lidarr===false
 const offline=modules.musicbrainz===false
 const noAcoustid=offline||modules.acoustid===false
 el('route').textContent='FLAC → '+(data.delivery?.format==='mp3'?'MP3 '+data.delivery.kbps+' kbit/s CBR':'Opus '+data.kbps+' kbit/s VBR')+'  ·  '+(data.target==='direct'?window.supraT('Jellyfin en direct',"Direct to Jellyfin"):window.supraT('Import par Lidarr',"Import via Lidarr"))+'  ·  '+(data.auto&&!paused&&!offline&&!(noAcoustid&&data.acoustid==='always')?window.supraT('Automatique',"Automatic"):window.supraT('Validation manuelle',"Manual approval"))+'  ·  AcoustID '+({off:window.supraT('désactivé',"disabled"),fallback:window.supraT('en secours',"fallback"),always:window.supraT('systématique',"always")}[noAcoustid?'off':data.acoustid]||'')
 el('notice').textContent=!data.writable?window.supraT('Destination en lecture seule. Tu peux examiner les albums avant d’activer la publication.',"Read-only destination. You can review albums before enabling publishing."):data.clean?window.supraT('Retrait des FLAC de travail activé après vérification.',"Working FLAC files will be removed after verification."):window.supraT('Les fichiers sources sont conservés.',"Source files are kept.")
 if(paused)el('notice').textContent=window.supraT('Lidarr désactivé. Les préparations restent disponibles. Réactive Lidarr pour publier.',"Lidarr is disabled. Your staged imports are kept. Enable Lidarr to publish.")
 if(offline)el('notice').textContent+=window.supraT(' MusicBrainz désactivé. Seuls les albums simples déjà identifiés peuvent être préparés localement.'," MusicBrainz is disabled. Only fully tagged single-disc releases can be prepared locally.")
 if(data.jelly.pending)el('notice').textContent+=' Jellyfin · '+data.jelly.pending+window.supraT(' demande(s) en attente sur le tableau de bord.'," pending request(s) on the dashboard.")
 if(data.zipDelete&&!offline&&!paused&&!(noAcoustid&&data.acoustid==='always'))el('notice').textContent+=window.supraT(' Les ZIP à plat sont supprimés après extraction vérifiée. Les ZIP avec dossiers CD passent à la corbeille après publication directe vérifiée si le nettoyage des sources est activé. Les ZIP contenant de l’ALAC, du WAV ou de l’AIFF restent dans le dossier d’entrée.'," Flat ZIP files are removed after extraction is verified. ZIP files with CD folders go to trash after verified direct publishing if source cleanup is enabled. ZIP files containing ALAC, WAV or AIFF stay in the inbox.")
 el('stats').innerHTML=[window.supraT('En traitement',"Processing"),window.supraT('À vérifier',"Needs review"),window.supraT('Albums publiés',"Published albums"),window.supraT('Volume diffusé',"Published size")].map((label,i)=>'<div class="card"><span class="sub">'+label+'</span><b>'+(i<3?jobs.filter(j=>group(j)===i+1).length:size(done.reduce((s,j)=>s+j.encoded,0)))+'</b></div>').join('')
 el('tabs').innerHTML=[window.supraT('Tous',"All"),window.supraT('En cours',"In progress"),window.supraT('À vérifier',"Needs review"),window.supraT('Publiés',"Published"),window.supraT('Écartés',"Skipped")].map((s,i)=>'<button data-tab="'+i+'" aria-pressed="'+(tab===i)+'" class="'+(tab===i?'active':'')+'">'+s+'</button>').join('')
 const q=el('search').value.toLowerCase()
 const items=jobs.filter(j=>(!tab||group(j)===tab)&&[j.name,j.artist,j.album].join(' ').toLowerCase().includes(q))
 el('rows').innerHTML=items.map(j=>'<article class="row"><span class="record" style="--tone:#'+j.id.slice(0,6)+'"></span><div class="meta"><b>'+esc(j.album||j.name)+'</b><span class="sub">'+esc(j.artist||'Source')+' · '+(j.count?j.count+(j.count===1?window.supraT(' piste · '," track · "):window.supraT(' pistes · '," tracks · ")):'')+new Date(j.updated*1000).toLocaleDateString(window.supraT('fr-FR','en-US'))+'</span></div><div class="state '+j.status+'"><div>'+phase(j)+'</div>'+(group(j)===1?'<div class="track"><i style="width:'+j.progress+'%"></i></div>':'')+'</div><button data-id="'+j.id+window.supraT('">Détails ↗</button></article>',"\">Details ↗</button></article>")).join('')||'<section class="empty"><b>'+(jobs.length?window.supraT('Aucun album dans cette sélection',"No albums in this selection"):window.supraT('Prêt pour le premier album',"Ready for your first album"))+'</b><p>'+(jobs.length?window.supraT('Change de filtre ou de recherche.',"Change the filter or search."):window.supraT('Dépose un FLAC seul, un dossier d’album ou une archive ZIP, RAR ou 7z dans <code>/inbox</code>.',"Drop a FLAC file, album folder or ZIP, RAR or 7z archive into <code>/inbox</code>."))+'</p></section>'
 clocks()
}
function scoreBadge(n){
 if(!Number.isFinite(n))return window.supraT('<span class="unrated">Non calculé</span>',"<span class=\"unrated\">Not calculated</span>")
 const text=n.toLocaleString(window.supraT('fr-FR','en-US'),{maximumFractionDigits:1})+' %'
 return '<span class="score '+(n>=95?'high':n>=85?'mid':'low')+'">'+text+'</span>'
}
function heading(j){
 const cover=j.preview?'<img class="cover" src="/demo/art.svg#'+j.id+window.supraT('" alt="Pochette de ',"\" alt=\"Cover of ")+esc(j.album)+'">':''
 const link=window.supraModules?.musicbrainz!==false&&j.release?'<a rel="noreferrer" href="https://musicbrainz.org/release/'+encodeURIComponent(j.release)+window.supraT('">Édition MusicBrainz ↗</a>',"\">MusicBrainz release ↗</a>"):''
 return '<div class="summary">'+cover+'<div><small>'+esc(j.artist||window.supraT('DOSSIER',"FOLDER"))+'</small><h2>'+esc(j.album||j.name)+'</h2>'+
 (j.album?window.supraT('<p>Dossier · ',"<p>Folder · ")+esc(j.name)+'</p>':'')+'<strong>'+phase(j)+'</strong>'+link+'</div></div>'
}
function comparisonView(j){
 const c=j.comparison
 if(!c){
  const legacy=j.status==='review'&&!j.submitted
  return (j.comparisonWarning?'<p class="error">'+esc(j.comparisonWarning)+'</p>':'')+
   (legacy?window.supraT('<button class="compare" data-action="compare">Afficher la pochette et comparer les tags</button>',"<button class=\"compare\" data-action=\"compare\">Show cover and compare tags</button>"):'')+
   (j.titles?.length?'<h3>'+(j.release?window.supraT('Titres préparés',"Prepared titles"):window.supraT('Titres source ou noms de fichiers',"Source titles or filenames"))+'</h3><ol>'+j.titles.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ol>':'')
 }
 const diffs=c.rows.map(r=>titleDiff(r.source.title,r.output.title))
 const changed=diffs.filter(d=>d.level).length
 const output=j.status==='done'?window.supraT('Titre publié',"Published title"):window.supraT('Titre proposé',"Proposed title")
 const sourceAlbum=[...new Set(c.rows.map(r=>r.source.album||window.supraT('Non renseigné',"Not provided")))].join(' · ')
 const outputAlbum=c.rows[0].output.album
 const mode=j.mapping?window.supraT('Association manuelle',"Manual matching"):j.choice?window.supraT('Édition sélectionnée manuellement',"Manually selected release"):Number.isFinite(c.score)?window.supraT('Recherche automatique',"Automatic search"):window.supraT('Tags repris ou score indisponible',"Copied tags or score unavailable")
 return window.supraT('<div class="summaryScore"><div><b>Similarité Beets</b> ',"<div class=\"summaryScore\"><div><b>Beets similarity</b> ")+scoreBadge(c.score)+'<p>'+mode+'</p></div><div><b>'+changed+' / '+c.rows.length+window.supraT('</b><p>Titres modifiés</p></div></div>',"</b><p>Changed titles</p></div></div>")+
 (c.criteria?'<div class="evidence">'+[[window.supraT('Artiste',"Artist"),'artist'],['Album','album'],[window.supraT('Titres',"Titles"),'title']].map(([label,key])=>'<div><span>'+label+'</span>'+scoreBadge(c.criteria[key])+'</div>').join('')+'</div>':'')+
 (c.rows.some(r=>r.delta!=null)?window.supraT('<p>Durées à ±2 s de MusicBrainz · ',"<p>Durations within 2 seconds of MusicBrainz · ")+c.rows.filter(r=>r.delta!=null&&r.delta<=2).length+' / '+c.rows.length+window.supraT(' pistes · '," tracks · ")+c.rows.filter(r=>r.delta==null).length+window.supraT(' sans durée de référence</p>'," without reference duration</p>"):'')+
 (c.chroma?'<p>AcoustID · '+c.rows.filter(r=>r.audio===true).length+' / '+c.rows.length+window.supraT(' enregistrements concordants · édition à vérifier</p>'," matching recordings · check release</p>"):'')+
 window.supraT('<details class="help"><summary>Comment lire le score ?</summary><p>Les indicateurs Artiste, Album et Titres comparent les textes des tags source et proposés. Beets compare les métadonnées source à la parution retenue. Le calcul tient compte notamment des titres, des durées et de la numérotation. Le score de l’album inclut aussi des critères comme l’artiste et la date. Une forte similarité ne garantit ni le bon pressage ni le bon master. Sans comparaison, aucun pourcentage n’est attribué.</p></details>',"<details class=\"help\"><summary>How is the score calculated?</summary><p>Artist, Album and Titles compare source and proposed tag text. Beets compares the source metadata with the selected release, taking titles, durations and numbering into account. The album score also considers the artist and date. A high score cannot guarantee the right pressing or master. No percentage is shown without a comparison.</p></details>")+
 (j.comparisonWarning?'<p class="error">'+esc(j.comparisonWarning)+'</p>':'')+
 (j.status==='review'&&j.comparisonWarning?window.supraT('<button data-action="compare">Réessayer la comparaison</button>',"<button data-action=\"compare\">Retry comparison</button>"):'')+
 (sourceAlbum!==outputAlbum?'<p class="albumDiff">Album · '+esc(sourceAlbum)+' → <b>'+esc(outputAlbum)+'</b></p>':'')+
 (changed?'<div class="titleLegend">'+Object.entries(titleLevels).map(([level,[icon,label]])=>'<span data-level="'+level+'"><b aria-hidden="true">'+icon+'</b> '+label+'</span>').join('')+'</div>'+
 window.supraT('<details class="help"><summary>Comment lire les différences ?</summary><p>Les retraits sont signalés à gauche, les ajouts à droite. Une substitution apparaît des deux côtés. Le vert indique un changement de casse, d’accent, de ponctuation ou d’espacement. Pour les autres changements, moins de 60 % de caractères en commun dans le même ordre déclenche une alerte rouge. Le niveau est indépendant du score Beets.</p></details>',"<details class=\"help\"><summary>How do I read differences?</summary><p>Removals appear on the left and additions on the right. Replacements appear on both sides. Green marks changes to case, accents, punctuation or spacing. For other changes a red warning appears if fewer than 60% of the characters match in order. This rating is independent of the Beets score.</p></details>"):'')+
 window.supraT('<table class="titleComparison"><thead><tr><th>N°</th><th>Titre source</th><th>',"<table class=\"titleComparison\"><thead><tr><th>No.</th><th>Source title</th><th>")+output+window.supraT('</th><th>Similarité</th></tr></thead><tbody>',"</th><th>Similarity</th></tr></thead><tbody>")+
 c.rows.map(({output:dest,file,score,audio,delta},i)=>{
  const diff=diffs[i]
  return '<tr'+(diff.level?' data-level="'+diff.level+'"':'')+'><td>'+esc(+dest.disctotal>1?dest.discnumber+'-'+dest.tracknumber.padStart(2,'0'):dest.tracknumber)+titleMarker(diff.level)+'</td><td title="'+esc(file)+'">'+(diff.source||window.supraT('<em>Tag absent</em>',"<em>Missing tag</em>"))+'</td><td>'+diff.proposal+'</td><td>'+scoreBadge(score)+(Number.isFinite(delta)&&Math.abs(delta)>2?window.supraT('<br>Écart de durée · ',"<br>Duration difference · ")+Math.round(Math.abs(delta))+' s':'')+(c.chroma?'<br>Audio · '+(audio===true?window.supraT('concordant',"matching"):audio===false?window.supraT('divergent',"different"):window.supraT('indisponible',"unavailable")):'')+'</td></tr>'
 }).join('')+'</tbody></table>'
}

async function previewEdition(button){
 const id=chosen,version=data.jobs.find(j=>j.id===id).duplicateVersion
 const area=button.closest('.duplicateBox').querySelector('[data-edition]')
 button.disabled=true
 area.textContent=window.supraT('Comparaison des pistes et vérification des copies en cours…',"Comparing tracks and checking copies…")
 try{
  const deadline=Date.now()+180000
  let p
  while(true){
   const res=await fetch('/edition-preview/'+id,{method:'POST',headers:{'X-SupraBox':data.token},body:new URLSearchParams({version})})
   p=await res.json()
   if(res.ok)break
   if(res.status!==409||!p.busy)throw Error(p.error||window.supraT('Comparaison impossible.',"Unable to compare."))
   if(Date.now()>=deadline)throw Error(p.error+window.supraT('. Relance uniquement la simulation après cette opération.',". Run only the preview again after this operation."))
   area.textContent=p.error+window.supraT('. La simulation reprendra automatiquement. Aucun remplacement ne sera effectué.',". Preview will resume automatically. No files will be replaced.")
   await new Promise(resolve=>setTimeout(resolve,3000))
   if(!area.isConnected||chosen!==id||visiblePage!=='detail')return
  }
  const names={removed:window.supraT('Ancienne piste sans correspondance',"Unmatched old track"),added:window.supraT('Nouvelle piste seule',"New track only"),ok:window.supraT('Audio concordant',"Audio matches"),different:window.supraT('Audio différent',"Audio differs"),uncertain:window.supraT('Audio incertain',"Uncertain audio match"),missing:window.supraT('Empreinte indisponible',"Fingerprint unavailable")}
  const track=t=>t?esc(t.position)+' · '+esc(t.title)+' ('+Math.floor(t.seconds/60)+':'+String(Math.floor(t.seconds%60)).padStart(2,'0')+')':'—'
  const missing=p.rows.filter(r=>r.old&&r.state!=='ok').map(r=>r.old.position+' · '+r.old.title)
  const comparison=(r,i)=>'<article class="editionRow'+(r.state==='ok'?'':' editionAlert')+'"><b>'+names[r.state]+(r.score!=null?' · '+esc(r.score)+' %':'')+window.supraT('</b><div class="editionGrid"><div>Avant<strong>',"</b><div class=\"editionGrid\"><div>Before<strong>")+track(r.old)+window.supraT('</strong></div><div>Après<strong>',"</strong></div><div>After<strong>")+track(r.new)+'</strong></div></div>'+
   (r.previewId&&r.existingId?'<button type="button" data-audition="'+i+window.supraT('">Écouter les deux Opus en A/B</button>',"\">Compare both Opus tracks in A/B</button>"):'')+'</article>'
  const differences=p.rows.map((r,i)=>r.state!=='ok'?comparison(r,i):'').join('')
  const matching=p.rows.map((r,i)=>r.state==='ok'?comparison(r,i):'').join('')
  const warning=p.unconfirmed?(p.unconfirmed===1?window.supraT('Une piste à vérifier. ',"One track needs review. "):p.unconfirmed+window.supraT(' pistes à vérifier. '," tracks need review. "))+missing.join(' · '):window.supraT('Tous les anciens Opus ont un équivalent audio confirmé.',"All existing Opus tracks have a confirmed audio match.")
  area.innerHTML=window.supraT('<h3 tabindex="-1">Simulation du remplacement</h3>',"<h3 tabindex=\"-1\">Replacement preview</h3>")+
   window.supraT('<p>Ancienne édition · ',"<p>Old release · ")+esc(p.source)+' · '+p.oldCount+window.supraT(' Opus</p><p>Nouvelle édition · '," Opus</p><p>New release · ")+esc(p.destination)+' · '+p.newCount+window.supraT(' FLAC et autant d’Opus</p>'," FLAC files and as many Opus files</p>")+
   (p.incomplete?window.supraT('<p class="error">L’édition existante paraît incomplète. Vérifie les numéros de disque.</p>',"<p class=\"error\">The existing release appears incomplete. Check disc numbers.</p>"):'')+
   '<p><strong>'+esc(warning)+window.supraT('</strong> Aucun fichier modifié.</p>',"</strong> No files changed.</p>")+
   (p.audioReview?window.supraT('<p>La comparaison A/B remplace la file du lecteur. Bascule entre Avant et Après pour écouter la même piste. La simulation reste disponible pendant 15 minutes.</p>',"<p>A/B comparison replaces the playback queue. Switch between Before and After to hear the same track. The preview stays available for 15 minutes.</p>"):'')+
   differences+(matching?window.supraT('<details><summary>Pistes concordantes (',"<details><summary>Matching tracks (")+p.rows.filter(r=>r.state==='ok').length+')</summary>'+matching+'</details>':'')+
   window.supraT('<p>Après contrôle des deux nouvelles copies, les ',"<p>Once both new copies have been checked, the ")+p.oldCount+window.supraT(' anciens Opus seront sauvegardés dans la corbeille ('," old Opus files will be backed up in trash (")+size(p.backupBytes)+window.supraT('). Les anciens FLAC restent en place.</p>',"). Existing FLAC files stay in place.</p>")+
   window.supraT('<p>Restauration dans Paramètres → Stockage, ',"<p>Restore in Settings → Storage, ")+(p.days?window.supraT('pendant ',"for ")+p.days+window.supraT(' jours sauf vidage manuel'," days unless emptied manually"):window.supraT('jusqu’au vidage manuel',"until emptied manually"))+window.supraT('. Restaurer les anciens Opus conserve la nouvelle édition.</p>',". Restoring old Opus files keeps the new release.</p>")+
   (data.writable?'<label class="editionConsent"><input type="checkbox">'+(p.audioReview?window.supraT('J’accepte les écarts audio signalés. ',"I accept the reported audio differences. "):'')+window.supraT('Je veux retirer les ',"I want to remove the ")+p.oldCount+window.supraT(' anciens Opus'," old Opus files")+(p.unconfirmed?window.supraT(', y compris les pistes sans équivalent confirmé',", including tracks with no confirmed match"):'')+window.supraT('.</label><div class="actions"><button data-apply-edition disabled>Remplacer cette édition…</button></div>',".</label><div class=\"actions\"><button data-apply-edition disabled>Replace this release…</button></div>"):window.supraT('<p>Lecture seule · simulation uniquement.</p>',"<p>Read-only · preview only.</p>"))
  area.querySelector('h3').focus()
  for(const button of area.querySelectorAll('[data-audition]'))button.onclick=()=>{
   const r=p.rows[+button.dataset.audition],job=data.jobs.find(j=>j.id===id)
   if(!job||chosen!==id||job.duplicateVersion!==version)return feedback(window.supraT('Import modifié. Relance la simulation.',"Import changed. Run the preview again."))
   if(parent.supraCasting?.())return feedback(window.supraT('Sélectionne la sortie locale du lecteur pour comparer les deux Opus.',"Select local output on the player to compare both Opus tracks."))
   const files=[{id:r.existingId,codec:'Opus',root:window.supraT('Avant',"Before"),automatic:true,...r.old},
                {id:r.previewId,codec:'Opus',root:window.supraT('Après',"After"),...r.new}]
   playSelection([{title:r.old.title,artist:job.artist,album:job.album,files}],false,true)
  }
  const check=area.querySelector('input'),apply=area.querySelector('[data-apply-edition]')
  if(!check)return
  check.onchange=()=>{area.querySelector('.confirm')?.remove();apply.disabled=!check.checked}
  if(data.clean)apply.parentElement.before(Object.assign(document.createElement('p'),{textContent:window.supraT('Les FLAC de travail seront retirés après contrôle.','Working FLAC files will be removed after verification.')}))
  apply.onclick=()=>{
   if(check.checked&&chosen===id&&area.isConnected){
    check.disabled=apply.disabled=true
    send('edition',id,version,p.ticket,p.audioReview?'audio-difference':'edition')
   }
  }
 }catch(e){area.textContent=e.message}
 finally{button.disabled=false}
}

function importAdvice(j,manual=false){
 const t=window.supraT,early=j.status==='precheck',hits=early?j.earlyMatches:j.duplicates,h=hits[0]
 const same=h.release&&h.release===h.newRelease
 let kind=hits.length!==1?'choose':same?h.guidance||'compare':'compare'
 if(data.target!=='direct'&&['complete','repair'].includes(kind))kind='compare'
 const choices={
  complete:['repair',t('Compléter les pistes manquantes…','Add missing tracks…')],
  repair:['repair',t('Vérifier et réparer les pistes…','Check and repair tracks…')],
  keep:[early?'skip':'ignore',t('Conserver l’existant','Keep existing album')],
  choose:['inspect',t('Choisir une édition…','Choose a release…')],
  compare:[manual?'editionPreview':'inspect',manual?t('Comparer et simuler le remplacement…','Compare and preview replacement…'):t('Comparer les éditions…','Compare releases…')]
 }
 if(early&&kind!=='complete'&&kind!=='keep')return ['encode',t('Préparer les copies pour comparer','Prepare copies to compare')]
 return choices[kind]||choices.compare
}

function recommended([action,label]){
 return '<button class="primary" data-action="'+action+'">'+label+'</button>'
}

function duplicateView(j){
 if(j.status!=='review'||!j.duplicates?.length)return ''
 const rows=j.duplicates.map(h=>'<article><b>'+esc(h.artist)+' · '+esc(h.album)+'</b>'+
 '<p>'+esc(h.folder)+' · '+(h.release&&h.release===h.newRelease?window.supraT('Même édition',"Same release"):h.sameGroup?window.supraT('Éditions distinctes du même groupe MusicBrainz',"Different releases in the same MusicBrainz group"):window.supraT('Édition à vérifier',"Check release"))+'</p>'+
 window.supraT('<div class="editionGrid"><div>Existant<strong>',"<div class=\"editionGrid\"><div>Existing<strong>")+esc(h.codec)+' · '+h.oldRate+' kb/s</strong>'+h.tracks+window.supraT(' pistes</div>'," tracks</div>")+
 window.supraT('<div>Nouvel import<strong>FLAC + ',"<div>New import<strong>FLAC + ")+outputName(j)+' · '+h.newRate+' kb/s</strong>'+j.count+window.supraT(' pistes</div></div>'," tracks</div></div>")+
 '<p>'+h.matched+'/'+h.total+window.supraT(' pistes rapprochées · '," matched tracks · ")+(h.matched?h.confirmed+'/'+h.matched+window.supraT(' concordances audio'," audio matches"):window.supraT('Aucune paire à comparer',"No pairs to compare"))+'</p>'+
 (h.tracks!==j.count?window.supraT('<p>Nombre de pistes différent. Le remplacement automatique exige une correspondance complète.</p>',"<p>Different track counts. Automatic replacement requires a complete match.</p>"):'')+
 (h.existingFlac===0?window.supraT('<p>Aucun FLAC archivé pour cet album. La réparation de pistes nécessite un FLAC existant.</p>',"<p>No archived FLAC for this album. Track repair needs an existing FLAC.</p>"):'')+
 '<a href="/demo/library/?album='+encodeURIComponent(h.oldId)+window.supraT('">Voir l’album existant →</a></article>',"\">View existing album →</a></article>")).join('')
 const h=j.duplicates[0],same=h.release&&h.release===h.newRelease
 const replace=j.duplicates.length===1&&h.replaceable&&same
 const discrepancy=same&&h.existingFlac===0&&h.tracks===j.count&&h.tracks===h.total&&h.matched===h.total&&h.confirmed>0&&h.confirmed<h.total
 const manual=j.delivery!=='mp3'&&data.target==='direct'&&j.duplicates.length===1&&!replace&&h.codec==='Opus'&&h.release&&h.newRelease&&
  (same?discrepancy||(h.tracks>0&&h.tracks<h.total&&h.confirmed===h.tracks):h.sameGroup)
 const advice=importAdvice(j,manual)
 return window.supraT('<section class="duplicateBox"><h2>Album déjà présent</h2>',"<section class=\"duplicateBox\"><h2>Album already present</h2>")+rows+
 '<p>'+(advice[0]==='repair'?window.supraT('La simulation vérifie les FLAC et prépare les changements sur des copies.','The preview checks FLAC files and stages changes on copies.'):
 advice[0]==='ignore'?window.supraT('Même parution et audio concordant. La source restera disponible.','Same release and matching audio. The source will remain available.'):
 advice[0]==='inspect'?window.supraT('Vérifie les identifiants de parution avant de choisir. Aucun remplacement automatique.','Check release IDs before choosing. No automatic replacement.'):
 replace?(h.better?window.supraT('Le débit augmente sur chaque piste. ',"Bitrate increases on every track. "):window.supraT('Le débit ne progresse pas sur toutes les pistes. ',"Bitrate does not improve on all tracks. "))+
 window.supraT('Remplacer enverra uniquement les anciens Opus à la corbeille après vérification des deux nouvelles copies. Les FLAC existants restent en place.',"Replacement moves only old Opus files to trash after both new copies are checked. Existing FLAC files stay in place."):
 manual?(discrepancy?window.supraT('Remplacement automatique bloqué. Compare les pistes non concordantes avant de décider si tu veux remplacer les anciens Opus.',"Automatic replacement blocked. Compare unmatched tracks before deciding whether to replace the old Opus files."):same?window.supraT('Les anciens Opus font partie de la même édition. Simule le remplacement pour compléter l’album.',"The old Opus files belong to the same release. Preview replacement to complete the album."):window.supraT('Simule le remplacement et vérifie les pistes absentes avant de confirmer. Tu peux aussi conserver les deux éditions.',"Preview replacement and check missing tracks before confirming. You can also keep both releases.")):
 window.supraT('Remplacement automatique bloqué. Tu peux conserver les deux éditions ou annuler l’import.',"Automatic replacement blocked. Keep both releases or cancel the import."))+'</p><div class="actions">'+
 recommended(advice)+'</div><div data-candidates hidden></div><details data-options><summary>'+window.supraT('Autres choix','Other options')+'</summary><div class="actions">'+
 (manual&&advice[0]!=='editionPreview'?'<button data-action="editionPreview">'+window.supraT('Comparer les éditions','Compare releases')+'</button>':'')+
 (advice[0]!=='repair'?'<button data-action="repair">'+window.supraT('Choisir un album à réparer…','Choose an album to repair…')+'</button>':'')+
 (data.writable?((replace&&same?'<button data-action="replace">'+window.supraT('Remplacer les anciens Opus','Replace old Opus files')+'</button>':'')+
 '<button data-action="keep">'+window.supraT('Conserver les deux','Keep both')+'</button>'):'')+
 '</div></details><div data-edition></div></section>'
}
function importGuide(j){
 if(j.status==='waiting'){
  if(isZip(j))return window.supraT('<p>Le ZIP sera analysé dès que sa copie sera complète. Si l’attente persiste, vérifie que l’archive s’ouvre.</p>',"<p>The ZIP will be analyzed once the transfer is complete. If the wait continues, check that the archive opens.</p>")
  return window.supraT('<p>Chaque modification relance le délai de ',"<p>Each change resets the timer of ")+data.stability+window.supraT(' s. Si la copie est terminée, tu peux lancer l’analyse maintenant.</p><button class="primary" data-action="start">Analyser maintenant</button>'," s. If the transfer is complete, you can analyze now.</p><button class=\"primary\" data-action=\"start\">Analyze now</button>")
 }
 if(j.status==='error'&&!j.submitted){
  if(j.suggestedRelease||j.phase?.includes('identification acoustique incomplète'))return window.supraT('<p>Identification à confirmer avant la recherche de doublons. Sélectionne une édition puis vérifie ses pistes.</p>',"<p>Confirm identification before checking for duplicates. Select a release and check its tracks.</p>")
  const help=j.archiveLayoutError?window.supraT('Prépare un ZIP par album. Place les FLAC ensemble ou dans des dossiers CD1, CD2 sous un même dossier.',"Prepare one ZIP per album. Put the FLAC files together or in CD1, CD2 folders under a single folder."):
   j.zipRemoved?window.supraT('Le dossier extrait reste disponible. Corrige les fichiers avant de relancer l’analyse.',"The extracted folder remains available. Fix the files before running the analysis again."):
   window.supraT('Vérifie la source et relance l’analyse dès que la copie est complète.',"Check the source and rerun the analysis when the transfer is complete.")
  return '<p>'+help+'</p>'
 }
 if(j.status!=='precheck')return ''
 const rows=j.earlyMatches.map(h=>'<article><b>'+esc(h.artist)+' · '+esc(h.album)+'</b><br><code>'+esc(h.folder)+'</code><p>'+
  (h.release&&h.release===h.newRelease?window.supraT('Même édition MusicBrainz. ',"Same MusicBrainz release. "):'')+
  (h.confirmed===h.total?window.supraT('Audio concordant sur toutes les pistes.',"Audio matches on all tracks."):h.confirmed+' / '+h.total+window.supraT(' correspondances audio confirmées. Vérifie les deux éditions.'," confirmed audio matches. Check both releases."))+'</p></article>').join('')
 const advice=importAdvice(j)
 return '<section class="duplicateBox"><h2>'+window.supraT('Déjà dans la bibliothèque ?','Already in the library?')+'</h2>'+rows+
 '<p>'+window.supraT('Aucun encodage effectué. Écarter conserve la source.','Nothing encoded yet. Discarding keeps the source.')+'</p><div class="actions">'+recommended(advice)+
 (advice[0]==='encode'?'':'<button data-action="encode">'+window.supraT('Préparer les copies','Prepare copies')+'</button>')+
 (advice[0]==='skip'?'':'<button data-action="skip">'+window.supraT('Écarter cet import','Discard import')+'</button>')+'</div></section>'
}
function destinationView(j){
 const path=j.status==='precheck'?j.earlyPath:j.plannedPath
 if(!path||!['precheck','review','queued_publish','done','comparing','queued_compare'].includes(j.status))return ''
 const formats=j.target==='lidarr'?window.supraT('FLAC · Opus gérés par Lidarr',"FLAC · Opus managed by Lidarr"):window.supraT('FLAC et ',"FLAC and ")+outputName(j)
 return '<p><b>'+(j.status==='done'?window.supraT('Dossier de publication',"Publishing folder"):window.supraT('Destination prévue',"Planned destination"))+' · '+formats+'</b><br><code>'+esc(path)+'</code>'+
  (j.discCount>1?'<br>'+j.discCount+window.supraT(' disques regroupés dans un album'," discs grouped into one album"):'')+
  (j.status==='review'?window.supraT('<br>Pour appliquer un autre modèle de rangement, modifie le réglage de maintenance puis relance l’analyse.',"<br>To use a different folder layout, change the maintenance setting and run the analysis again."):'')+'</p>'
}
function detail(id){
 chosen=id
 const j=data.jobs.find(x=>x.id===id)
 if(!j)return
 const btn=(a,t)=>'<button data-action="'+a+'">'+t+'</button>'
 detailTime=j.updated
 el('contents').innerHTML=heading(j)+
 (j.converted?.length?window.supraT('<details class="help"><summary>Conversion FLAC · ',"<details class=\"help\"><summary>FLAC conversion · ")+j.converted.length+window.supraT(' piste(s) vérifiée(s) · source conservée</summary>'," verified track(s) · source kept</summary>")+
 window.supraT('<p>Les échantillons audio sont identiques. Les champs non repris restent dans les originaux.</p><ul>',"<p>Audio samples are identical. Fields not copied remain in the originals.</p><ul>")+
 j.converted.map(r=>'<li>'+esc(r.source)+' · '+esc(r.codec)+' · '+r.bits+' bits / '+r.rate+' Hz · '+r.unmapped+window.supraT(' champ(s) non repris</li>'," field(s) not copied</li>")).join('')+'</ul></details>':'')+
 (j.discNotice?'<p class="albumDiff">'+esc(j.discNotice)+window.supraT(' Vérifie les titres et les durées avant validation.</p>'," Check titles and durations before confirming.</p>"):'')+duplicateView(j)+
 importGuide(j)+
 (['error','review'].includes(j.status)&&!j.duplicates?.length&&!j.submitted?btn('repair',window.supraT('Compléter ou réparer un album de la bibliothèque…',"Complete or repair a library album…")):'')+
 (j.encoded?'<p>'+size(j.original)+' FLAC → '+size(j.encoded)+' '+outputName(j)+' · '+Math.round(100*(1-j.encoded/j.original))+window.supraT(' % de réduction</p>'," % smaller</p>"):'')+
 (Number.isInteger(j.reused)&&j.encoded?'<p>'+j.reused+' / '+j.count+' '+outputName(j)+window.supraT(' réutilisés · '," reused · ")+(j.count-j.reused)+(j.count-j.reused===1?window.supraT(' nouvel encodage'," new encode"):window.supraT(' nouveaux encodages'," new encodes"))+'</p>':'')+
 destinationView(j)+
 (j.opusPath?window.supraT('<details class="help"><summary>Emplacement des ',"<details class=\"help\"><summary>Location of working ")+outputName(j)+window.supraT(' de travail</summary><code>'," files</summary><code>")+esc(j.opusPath)+'</code></details>':'')+
 (j.zipRemoved?window.supraT('<p>ZIP supprimé après extraction vérifiée · ',"<p>ZIP removed after verified extraction · ")+esc(j.fromZip)+'</p>':'')+
 (j.status==='review'?window.supraT('<button id="audition">▶ Préécouter les ',"<button id=\"audition\">▶ Preview ")+outputName(j)+'</button>':'')+
 comparisonView(j)+
 (['error','review'].includes(j.status)&&!j.submitted&&!j.archiveLayoutError&&window.supraModules?.musicbrainz!==false?'<details class="selectEdition" '+(j.status==='error'?'open':'')+window.supraT('><summary>Choisir une édition MusicBrainz</summary><div class="edition">',"><summary>Choose a MusicBrainz release</summary><div class=\"edition\">")+btn('findEditions',window.supraT('Rechercher les éditions de cet album',"Find releases for this album"))+'<div id="importCandidates" role="status"></div><a id="mbSearch" rel="noreferrer" href="https://musicbrainz.org/search?type=release&amp;query='+encodeURIComponent([j.sourceHint?.artist||j.artist,j.sourceHint?.album||j.album].filter(Boolean).join(' ')||j.name)+window.supraT('">Chercher dans MusicBrainz ↗</a>',"\">Search MusicBrainz ↗</a>")+(j.suggestedRelease&&!j.choice?window.supraT('<p>Suggestion de Beets à vérifier · <a rel="noreferrer" href="https://musicbrainz.org/release/',"<p>Check Beets suggestion · <a rel=\"noreferrer\" href=\"https://musicbrainz.org/release/")+encodeURIComponent(j.suggestedRelease)+window.supraT('">Voir la parution ↗</a></p>',"\">View release ↗</a></p>"):'')+window.supraT('<label for="release">Lien ou identifiant de la parution</label><input id="release" placeholder="https://musicbrainz.org/release/…" value="',"<label for=\"release\">Release link or ID</label><input id=\"release\" placeholder=\"https://musicbrainz.org/release/…\" value=\"")+esc(j.choice||j.suggestedRelease)+window.supraT('"><p>Pour un album numéroté en continu, choisis une édition avec le même nombre de pistes. La répartition par disque sera vérifiée avant validation manuelle.</p>',"\"><p>For an album with continuous numbering, choose a release with the same track count. Disc layout will be checked before manual approval.</p>")+btn('choose',window.supraT('Vérifier cette édition',"Check this release"))+btn('associate',window.supraT('Associer les pistes à la main',"Match tracks manually"))+'<section id="mapping"></section>'+'</div></details>':'')+'<div class="actions">'+
 (j.submitted?(j.status==='done'?window.supraT('Import vérifié',"Import verified"):window.supraT('Contrôler la commande Lidarr ',"Check Lidarr order ")+esc(j.command)):((j.status==='review'&&!j.duplicates?.length&&data.writable?window.supraT('<button class="primary" data-action="publish">Publier</button>',"<button class=\"primary\" data-action=\"publish\">Publish</button>"):'')+
 (['review','error','ignored'].includes(j.status)?btn('retry',window.supraT('Réanalyser maintenant',"Analyze again now")):'')+(['review','error','queued','waiting'].includes(j.status)&&!(j.status==='review'&&j.duplicates?.length&&importAdvice(j)[0]==='ignore')?btn('ignore',window.supraT('Écarter',"Discard")):'')+
 (j.status==='ignored'||(j.status==='done'&&j.repairBackup&&!j.sourceTrashed)?window.supraT('<button class="removeSource" data-action="removal">Mettre la source à la corbeille…</button>',"<button class=\"removeSource\" data-action=\"removal\">Move source to trash…</button>"):'')))+'</div>'
 clocks()
 if(el('audition'))el('audition').onclick=async()=>{
  const response=await fetch('/listen/preview/'+j.id)
  if(!response.ok)return feedback(window.supraT('Préécoute indisponible',"Preview unavailable"))
  playSelection((await response.json()).map(file=>({title:file.title,files:[file]})))
 }
 navigate('detail')
}
async function send(a,id,version,ticket,confirm){
 if(!data)return
 const early=['encode','skip','start'].includes(a)
 const body=a==='edition'?new URLSearchParams({ticket,version,confirm}):early?new URLSearchParams({version:data.jobs.find(j=>j.id===id)?.earlyVersion||''}):['keep','replace'].includes(a)?new URLSearchParams({version}):a==='choose'?new URLSearchParams({release:el('release').value}):undefined
 try{
  const r=await fetch((early?'/import/decision/':'/action/')+a+'/'+id,{method:'POST',body,headers:{'X-SupraBox':data.token}})
  if(r.status===409)return feedback(window.supraT('L’import a changé ou la copie est incomplète. Actualise la liste et vérifie la source.',"The import has changed or the transfer is incomplete. Refresh the list and check the source."))
  if(r.status===400)return feedback(window.supraT('Colle le lien MusicBrainz d’une parution précise ou son identifiant.',"Paste the MusicBrainz link or ID of a specific release."))
  if(!r.ok)throw Error()
  if(visiblePage==='detail')history.back()
  await refresh()
 }catch{feedback(window.supraT('Action impossible. Vérifie la connexion et l’état de l’album.',"Action unavailable. Check your connection and album status."))}
}
el('tabs').onclick=e=>{if(e.target.dataset.tab){tab=Number(e.target.dataset.tab);render()}}
el('rows').onclick=e=>{if(e.target.dataset.id)detail(e.target.dataset.id)}
el('contents').onclick=e=>{
 const a=e.target.dataset.action
 if(a==='findEditions')return findImportEditions(chosen,e.target)
 if(a==='associate')return associateTracks(chosen,e.target)
 if(a==='editionPreview')return previewEdition(e.target)
 if(a==='inspect'){
  const box=e.target.closest('.duplicateBox'),area=box.querySelector('[data-candidates]')
  const j=data.jobs.find(j=>j.id===chosen),t=window.supraT
  area.hidden=false
  area.innerHTML='<h3 tabindex="-1">'+t('Parutions MusicBrainz','MusicBrainz releases')+'</h3><p>'+t('Source · ','Source · ')+esc(j.release||j.duplicates[0].newRelease||'—')+'</p>'+
   j.duplicates.map((h,i)=>'<article><b>'+esc(h.folder)+'</b><p>'+esc(h.release||'—')+'</p>'+
    (h.existingFlac&&h.release&&h.release===h.newRelease&&h.guidance!=='choose'?
     '<button data-action="candidate" data-index="'+i+'">'+t('Examiner cette édition…','Inspect this release…')+'</button>':
     '<a href="/demo/library/?album='+encodeURIComponent(h.oldId)+'">'+t('Voir cette édition','View this release')+'</a>')+'</article>').join('')
  box.querySelector('[data-options]').open=true
  area.querySelector('h3').focus()
  return
 }
 if(a==='candidate'){
  const h=data.jobs.find(j=>j.id===chosen).duplicates[+e.target.dataset.index]
  return window.openRepair({job:chosen,album:h.oldId,mode:h.guidance})
 }
 if((a==='ignore'&&e.target.closest('.duplicateBox'))||a==='skip'){
  const id=chosen
  return confirmInline(e.target,window.supraT('Écarter cet import en conservant la source ?','Discard this import and keep the source?'),()=>send(a,id))
 }
 if(a==='repair'){
  const j=data.jobs.find(j=>j.id===chosen),hits=j.status==='precheck'?j.earlyMatches:j.duplicates
  return window.openRepair({job:chosen,mode:hits?.length===1?hits[0].guidance:undefined})
 }
 if(a==='removal')checkRemoval(e.target,chosen)
 else if(a==='keep'||a==='replace'){
  const id=chosen,version=data.jobs.find(j=>j.id===id).duplicateVersion
  confirmInline(e.target,(a==='keep'?window.supraT('Publier une édition supplémentaire ?',"Publish an additional release?"):window.supraT('Publier et placer les anciens Opus dans la corbeille ?',"Publish and move old Opus files to trash?"))+(data.clean?window.supraT(' Les FLAC de travail seront retirés après contrôle.'," Working FLAC files will be removed after verification."):''),()=>send(a,id,version))
 }
 else if(a==='publish')confirmInline(e.target,window.supraT('Publier les FLAC et les ',"Publish the FLAC and ")+outputName(data.jobs.find(j=>j.id===chosen))+window.supraT(' de cet album ? '," files for this album? ")+(data.clean?window.supraT('Les FLAC de travail seront retirés après contrôle.',"Working FLAC files will be removed after verification."):''),()=>send(a,chosen))
 else if(a)send(a,chosen)
}
el('search').oninput=render
el('scan').onclick=async()=>{el('scan').disabled=true;await send('scan','all');el('scan').textContent=window.supraT('Actualisation demandée',"Refresh requested");setTimeout(()=>{el('scan').disabled=false;el('scan').textContent=window.supraT('↻  Actualiser la liste',"↻  Refresh list")},1800)}
refresh();setInterval(refresh,3500)

async function checkRemoval(button,id){
 const headers={'X-SupraBox':data.token}
 try{
  const res=await fetch('/action/removal/'+id,{method:'POST',headers})
  if(!res.ok)return feedback(res.status===409?await res.text():window.supraT('Vérification impossible.',"Unable to verify."))
  const info=await res.json()
  if(id!==chosen||!button.isConnected)return
  const msg=info.version==='absent'?window.supraT('Source absente. Retirer la fiche « ',"Missing source. Remove “ ")+info.name+window.supraT(' » de la liste ?'," ” from the list?"):
   window.supraT('Déplacer vers la corbeille /inbox/',"Move to trash /inbox/")+info.name+' ? '+info.files+window.supraT(' fichier(s) · '," file(s) · ")+size(info.size)+window.supraT('. Fichiers annexes inclus. ',". Additional files included. ")+(info.repair?window.supraT('Toute la source sera déplacée, y compris les pistes non utilisées. La réparation et ses sauvegardes restent en place. ',"The entire source will be moved, including unused tracks. Repairs and their backups stay in place. "):'')+window.supraT('Restauration dans Paramètres → Stockage → Corbeille. ',"Restore in Settings → Storage → Trash. ")+(info.days?window.supraT('Conservation en jours · ',"Retention in days · ")+info.days:window.supraT('Conservation illimitée.',"Unlimited retention."))
  confirmInline(button,msg,async()=>{
   try{
    const r=await fetch('/action/remove/'+id,{method:'POST',headers,body:new URLSearchParams({confirm:info.version})})
    if(!r.ok)return feedback(r.status===409?await r.text():window.supraT('Déplacement refusé.',"Move denied."))
    if(chosen===id&&visiblePage==='detail')history.back()
    await refresh()
   }catch{feedback(window.supraT('Connexion interrompue. Vérifie la liste des imports.',"Connection lost. Check the import list."))}
  })
 }catch{feedback(window.supraT('Vérification de la source impossible.',"Unable to check the source."))}
}

async function associateTracks(id,button){
 const area=el('mapping'),input=el('release'),release=input.value.trim()
 if(!release){area.textContent=window.supraT('Colle d’abord le lien ou l’identifiant de la parution.',"Paste the release link or ID first.");input.focus();return}
 input.oninput=()=>area.replaceChildren()
 const post=async fields=>{
  const res=await fetch('/import/mapping/'+id,{method:'POST',headers:{'X-SupraBox':data.token,'Content-Type':'application/json'},body:JSON.stringify({release,...fields})})
  if(!res.ok){
   const text=await res.text()
   throw Error([400,422].includes(res.status)?text:window.supraT('Import indisponible ou modifié. Actualise la liste.',"Import missing or changed. Refresh the list."))
  }
  return res
 }
 area.textContent=window.supraT('Lecture des pistes et de l’édition…',"Reading tracks and release…")
 button.disabled=true
 try{
  const {version,rows,sources,artist,album}=await (await post({})).json()
  if(!area.isConnected||release!==input.value.trim())return
  const time=s=>s==null?window.supraT('durée inconnue',"unknown duration"):Math.floor(Math.round(s)/60)+':'+String(Math.round(s)%60).padStart(2,'0')
  const pos=r=>r.d+'-'+String(r.n).padStart(2,'0')
  const explicit=sources.some(s=>s.d>1)
  const options=sources.map((s,i)=>'<option value="'+i+'">'+esc((s.raw||'?')+' · '+s.file+' · '+time(s.seconds))+'</option>').join('')
  area.innerHTML='<h3>'+esc(artist)+' · '+esc(album)+window.supraT('</h3><p>Choisis un FLAC par piste MusicBrainz. Les numéros servent de suggestion. Choisir un fichier déjà utilisé échange les deux associations.</p>',"</h3><p>Choose one FLAC per MusicBrainz track. Numbers are suggestions. Choosing a file already assigned swaps the two matches.</p>")+
   rows.map((r,i)=>(r.n===1?window.supraT('<h4>Disque ',"<h4>Disc ")+r.d+' · '+r.total+window.supraT(' pistes</h4>'," tracks</h4>"):'')+
    '<div class="mapTrack"><label for="track-'+i+'"><b>'+pos(r)+' · '+esc(r.title)+'</b><br>'+esc(r.artist)+' · '+time(r.seconds)+'</label><div><select id="track-'+i+window.supraT('"><option value="-1">Choisir un fichier…</option>',"\"><option value=\"-1\">Choose a file…</option>")+options+'</select><div></div></div></div>').join('')+
   window.supraT('<p role="status"></p><p>Seules des copies seront préparées. La publication restera à valider.</p><button class="primary">Préparer ces associations</button><p role="alert"></p>',"<p role=\"status\"></p><p>Only copies will be prepared. Publishing will still require approval.</p><button class=\"primary\">Prepare these matches</button><p role=\"alert\"></p>")
  const selects=[...area.querySelectorAll('select')],apply=area.querySelector('button')
  const order=rows.map((r,i)=>{
   const matches=sources.map((s,k)=>(explicit?s.d===r.d&&s.n===r.n:s.n===i+1)?k:-1).filter(k=>k>=0)
   return matches.length===1?matches[0]:-1
  })
  function update(){
   let warnings=0
   selects.forEach((select,i)=>{
    const s=sources[order[i]],r=rows[i],info=select.nextElementSibling
    select.value=String(order[i])
    const gap=s&&r.seconds!=null?Math.abs(s.seconds-r.seconds):null
    const warn=s&&((s.recording&&s.recording!==r.recording)||gap>2||gap==null)
    if(warn)warnings++
    info.className=warn?'mapWarning':''
    info.textContent=s?(s.title||s.file)+(gap>2?window.supraT(' · Écart de durée de '," · Duration difference of ")+Math.round(gap)+' s':gap==null?window.supraT(' · Durée à vérifier'," · Check duration"):'')+(s.recording&&s.recording!==r.recording?window.supraT(' · Identifiant incompatible'," · Conflicting ID"):''):window.supraT('Non associée',"Unmatched")
   })
   const count=order.filter(k=>k>=0).length
   area.querySelector('[role=status]').textContent=count+' / '+rows.length+window.supraT(' pistes associées · '," tracks matched · ")+warnings+window.supraT(' à vérifier'," to check")
   apply.disabled=count!==rows.length||new Set(order).size!==rows.length
  }
  selects.forEach((select,i)=>select.onchange=()=>{
   const next=Number(select.value),other=order.indexOf(next)
   if(next>=0&&other>=0)order[other]=order[i]
   order[i]=next
   update()
  })
  update()
  apply.onclick=async()=>{
   apply.disabled=true
   selects.forEach(s=>s.disabled=true)
   try{
    await post({version,order})
    if(area.isConnected)area.textContent=window.supraT('Associations enregistrées. Préparation en cours…',"Matches saved. Preparing…")
    await refresh()
   }catch(e){
    area.querySelector('[role=alert]').textContent=e.message
    selects.forEach(s=>s.disabled=false)
    update()
   }
  }
 }catch(e){area.textContent=e.message}
 finally{button.disabled=false}
}

async function findImportEditions(id,button){
 const area=el('importCandidates'),input=el('release'),link=el('mbSearch')
 button.disabled=true
 area.textContent=window.supraT('Recherche à partir des tags du FLAC…',"Searching from FLAC tags…")
 try{
  const response=await fetch('/import/editions/'+id,{method:'POST',headers:{'X-SupraBox':data.token}})
  if(!response.ok)throw Error(response.status===422?await response.text():window.supraT('Recherche indisponible. Vérifie la source ou réessaie plus tard.',"Search unavailable. Check the source or try again later."))
  const result=await response.json()
  if(!area.isConnected)return
  link.href='https://musicbrainz.org/search?type=release&query='+encodeURIComponent(result.artist+' '+result.album)
  const {artist,album,date,count,existing,rows}=result
  area.innerHTML='<strong>'+esc([artist,album,date].filter(Boolean).join(' · '))+'</strong>'+
   existing.map(a=>'<p><a href="/demo/library/?album='+encodeURIComponent(a.id)+window.supraT('">Album possible en bibliothèque · ',"\">Possible album in library · ")+esc(a.opus)+window.supraT(' Opus →</a> · audio à vérifier</p>'," Opus →</a> · check audio</p>")).join('')+
   (rows.length?window.supraT('<label for="editionList">Éditions MusicBrainz · ',"<label for=\"editionList\">MusicBrainz releases · ")+count+window.supraT(' pistes attendues</label><select id="editionList"><option value="">Choisir une édition…</option>'," tracks expected</label><select id=\"editionList\"><option value=\"\">Choose a release…</option>")+
    rows.map(r=>'<option value="'+esc(r.id)+'">'+esc([r.tracks===count?'✓ '+count+window.supraT(' pistes'," tracks"):r.tracks+window.supraT(' pistes'," tracks"),r.date,r.country,r.format,r.comment,r.label,r.catalog].filter(Boolean).join(' · '))+'</option>').join('')+'</select>':window.supraT('<p>Aucune édition trouvée.</p>',"<p>No release found.</p>"))
  const select=area.querySelector('select')
  if(select)select.onchange=()=>{
   input.value=select.value
   input.dispatchEvent(new Event('input'))
   el('mapping').replaceChildren()
  }
 }catch(e){area.textContent=e.message}
 finally{button.disabled=false}
}
