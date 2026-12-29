const $=id=>document.getElementById(id)
const esc=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const num=n=>n.toLocaleString(window.supraT('fr-FR',"en-GB"))
const dashDiscovery=window.supraModules?.discovery!==false
const dashPlaylists=window.supraModules?.playlists!==false
const dashHealth=window.supraModules?.health!==false
const dashImports=window.supraModules?.imports!==false
const dashMetadata=window.supraModules?.metadata!==false
$('homeMix').hidden=!dashPlaylists
$('health').hidden=!dashHealth
$('imports').hidden=!dashImports
$('mismatches').hidden=!dashMetadata
if(!dashHealth)$('metric').querySelector('[value=health]')?.remove()
const dashJF=window.supraModules?.jellyfin!==false
const dashMB=window.supraModules?.musicbrainz!==false
const dashLB=window.supraModules?.listenbrainz!==false
$('notifications').hidden=$('profile').hidden=!dashJF
$('syncLink').hidden=!dashMB&&!dashLB
$('releases').hidden=$('releases').previousElementSibling.hidden=!dashMB
if(!dashDiscovery||(!dashMB&&!dashJF))$('profile').closest('.personalArea').hidden=document.querySelector('[data-jump=personalTitle]').hidden=true
let token,revision,loading=false
async function get(path){
 const r=await fetch(path)
 if(!r.ok)throw Error(window.supraT('Données indisponibles',"Data unavailable"))
 return r.json()
}
const homeText=window.supraT
const managing=()=>document.body.dataset.role==='admin'&&document.body.dataset.maintenance==='on'
$('welcome').textContent=homeText('À écouter','Listen now')
$('adminTitle').textContent=homeText('Maintenance','Maintenance')
$('scheduleLink').textContent=homeText('Planification →','Schedule →')
$('tempoTitle').textContent=$('tempoHeading').textContent=homeText('Tempo et énergie','Tempo and energy')
$('tempoCopy').textContent=!dashPlaylists?homeText('Explorer la carte →','Explore the map →'):homeText('Radio et playlist dynamique →','Radio and dynamic playlist →')
$('closeTempo').setAttribute('aria-label',homeText('Fermer la carte','Close map'))
document.querySelector('.meterArt').innerHTML=Array.from({length:48},(_,i)=>
 '<i style="height:'+Math.round(28+52*Math.sin(i*.22)**2+18*Math.cos(i*1.7)**2)+'%"></i>').join('')
function openMap(open){
 $('tempoArea').hidden=!open
 $('openTempo').setAttribute('aria-expanded',String(open))
 if(open){
  if($('dimension').value==='tempo'){$('dimension').value='genres';breakdown()}
  tempoCloud(true)
  $('tempoHeading').focus({preventScroll:true})
  $('tempoArea').scrollIntoView({block:'start'})
 }else{
  $('tempoBars').replaceChildren()
  $('openTempo').focus()
 }
}
$('openTempo').onclick=()=>openMap($('tempoArea').hidden)
$('closeTempo').onclick=()=>openMap(false)
$('tempoArea').onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();openMap(false)}}

let albumsHome=[],likes=[],playIntent=0,featureKey=''
const playIcon='<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24">'+supraPlayPath+'</svg>'
async function startAlbum(id,button){
 const intent=++playIntent
 button.disabled=true
 try{
  const a=await get('/collection/album/'+encodeURIComponent(id))
  if(intent===playIntent&&button.isConnected)playSelection(albumRun(a,albumRows(a).map(r=>r.item).filter(Boolean)))
 }catch(err){if(intent===playIntent)feedback(err.message)}
 finally{button.disabled=false}
}
$('recent').onclick=e=>{
 const b=e.target.closest('button[data-start]')
 if(b)startAlbum(b.dataset.start,b)
}
// Read the existing player only. Never restore a second queue or start playback on load.
function pausedSession(){
 if(parent===window||!parent.supraPlay)return
 const doc=parent.document,dock=doc.getElementById('dock'),play=doc.getElementById('play')
 if(!dock||dock.hidden||!play)return
 const mirror=parent.sharedOutput?.remote
 if(mirror){
  const track=mirror.tracks[mirror.index]
  if(track&&!mirror.playing&&!mirror.offline)return {title:track.title,cover:track.fileId,run:()=>parent.sharedOutput.command('toggle')}
 }else if(!play.disabled&&play.dataset.icon==='play'&&!dock.classList.contains('emptyPlayer')&&doc.getElementById('blind')?.hidden){
  return {title:doc.getElementById('track').textContent,run:()=>play.click()}
 }
}
function feature(){
 if(document.hidden)return
 const t=homeText,paused=pausedSession(),first=albumsHome[0],start=$('startMusic')
 const key=JSON.stringify([paused?.title,paused?.cover,likes.length,first?.id,revision])
 if(key===featureKey)return
 featureKey=key
 const title=paused?.title||(likes.length?t('Mes favoris','My favorites'):first?.album)
 $('featureKind').textContent=paused?t('Session en pause','Paused session'):likes.length?num(likes.length)+(likes.length===1?t(' titre',' track'):t(' titres',' tracks')):first?.artist||'SupraBox'
 $('featureName').textContent=title||t('Explore ta bibliothèque','Explore your library')
 start.hidden=!title
 start.innerHTML=playIcon+(paused?t('Reprendre','Resume'):likes.length?t('Écouter mes favoris','Play favorites'):t('Lire l’album','Play album'))
 start.onclick=()=>{
  ++playIntent
  if(paused){
   const live=pausedSession()
   if(live?.title===paused.title)live.run()
   feature()
  }else if(likes.length)playSelection(likes.slice())
  else if(first)startAlbum(first.id,start)
 }
 const covers=paused?[paused.cover]:likes.length?likes.map(r=>r.cover??r.files?.[0]?.id):[first?.cover]
 $('coverStack').innerHTML=[...new Set(covers.filter(x=>x!=null))].slice(0,3).reverse().map(c=>'<img alt="" src="/demo/art.svg#'+encodeURIComponent(c)+'">').join('')
 if(paused&&!paused.cover){
  const src=parent.document.getElementById('artwork')?.getAttribute('src')
  if(src?.startsWith('/demo/art.svg#'))$('coverStack').innerHTML='<img alt="" src="'+esc(src)+'">'
 }
}
$('coverStack').addEventListener('error',e=>e.target.remove(),true)
supraSession.then(async session=>{
 if(!session?.user)return
 try{likes=(await get('/api/listens/favorites')).tracks||[];feature()}catch{}
})
setInterval(()=>{if(parent!==window)feature()},1500)
function collection(c){
 const albums=c.albums
 $('subtitle').textContent=c.time?(c.partial?window.supraT('Index partiel · ',"Partial index · "):'')+num(c.files)+window.supraT(' fichiers · Index du '," files · Indexed on ")+new Date(c.time*1000).toLocaleString(window.supraT('fr-FR',"en-GB")):window.supraT('Lance un premier inventaire de la bibliothèque.',"Run an initial library scan.")
 const different=albums.filter(a=>a.evidence?.titleMismatches>0)
 const tracks=different.reduce((sum,a)=>sum+a.evidence.titleMismatches,0)
 item('mismatches',window.supraT('Titres différents',"Different titles"),tracks?num(tracks)+window.supraT(' piste'," track")+(tracks>1?'s':'')+window.supraT(' sur '," of ")+num(different.length)+' album'+(different.length>1?'s':'')+window.supraT(' · FLAC et Opus'," · FLAC and Opus"):window.supraT('Aucune divergence de titre détectée',"No title differences detected"))
 const cards=[[window.supraT('Artistes',"Artists"),new Set(albums.map(a=>a.artist)).size,'/demo/library/'],['Albums',albums.length,'/demo/library/'],[window.supraT('Sans source FLAC',"No FLAC source"),albums.filter(a=>!a.flac).length,'/demo/library/?filter=missing'],[window.supraT('FLAC + Opus vérifiés',"Verified FLAC + Opus"),albums.filter(a=>a.flac&&a.opus&&a.evidence?.state==='ok').length,'/demo/library/']]
 $('stats').innerHTML=cards.map(([label,n,url])=>'<a class="card" href="'+url+'"><span>'+label+'</span><b>'+num(n)+'</b></a>').join('')
 albumsHome=albums.slice().sort((a,b)=>(b.added||0)-(a.added||0))
 $('collectionSize').textContent=num(albums.length)+(albums.length===1?' album':' albums')+homeText(' · Bibliothèque →',' · Library →')
 const recent=albumsHome.filter(a=>a.added).slice(0,6)
 $('recent').parentElement.hidden=!recent.length
 $('recent').innerHTML=recent.map((a,i)=>
  '<div class="homeRecord"><a href="/demo/library/?album='+encodeURIComponent(a.id)+'"><div class="art"><img loading="'+(i<2?'eager':'lazy')+'" alt="" src="/demo/art.svg#'+encodeURIComponent(a.cover)+'"></div><b>'+esc(a.album)+'</b><span>'+esc(a.artist)+'</span></a>'+
  '<button data-start="'+esc(a.id)+'" aria-label="'+esc(homeText('Lire ','Play ')+a.album+' · '+a.artist)+'">'+playIcon+'</button></div>').join('')
 featureKey=''
 feature()
 $('readErrors').hidden=!c.count
 $('readErrors').querySelector('summary').textContent=c.count+window.supraT(' erreur(s) d’indexation'," indexing error(s)")
 $('readErrors').querySelector('div').innerHTML=c.errors.map(x=>'<p>'+esc(x)+'</p>').join('')
}
$('recent').addEventListener('error',e=>{if(e.target.tagName==='IMG')e.target.remove()},true)
function item(id,title,info){
 $(id).innerHTML='<b>'+title+' →</b><span>'+esc(info)+'</span>'
}
async function overview(){
 if(loading||document.hidden)return
 loading=true
 try{
  const s=await get('/collection/state')
  if(revision===undefined||revision!==s.revision){
   collection(await get('/collection'))
   revision=s.revision
   loadInsights()
  }
  $('live').textContent=s.busy?window.supraT('Opération en cours',"Operation in progress"):window.supraT('Index local',"Local index")
  $('progress').textContent=window.supraLanguage.message(s.error||s.indexing||(s.busy?s.message:''))
  $('scan').disabled=s.busy||!token
  $('feedback').textContent=''
  if(!managing())return
  const [q,h]=await Promise.all([dashImports?get('/api'):supraSession.then(s=>({token:s?.csrf})),dashHealth?get('/maintenance/health?summary=1').catch(()=>null):null])
  if(!managing())return
  token=q.token
  $('scan').disabled=s.busy||!token
  if(dashImports&&q.importsEnabled!==false){
   const review=q.jobs.filter(j=>['review','error'].includes(j.status)).length
   const done=q.jobs.filter(j=>j.status==='done').length
   const active=q.jobs.filter(j=>!['review','error','done','ignored','obsolete'].includes(j.status)).length
   item('imports','Import',review+window.supraT(' à vérifier · '," to review · ")+active+window.supraT(' en cours · '," in progress · ")+done+window.supraT(done>1?' publiés':' publié',' published'))
  }
  if(dashHealth)healthSummary(h)
  if(dashMB||dashLB)item('syncLink',dashMB&&dashLB?window.supraT('Notes et écoutes','Ratings and plays'):dashMB?window.supraT('Notes','Ratings'):window.supraT('Écoutes','Plays'),s.community.busy?s.community.done+' / '+s.community.total:s.community.message||window.supraT('Gérer la synchronisation',"Manage sync"))
  const j=s.jelly
  if(dashJF)$('notifications').innerHTML='<b>Jellyfin</b><span>'+esc(j.enabled?j.last||window.supraT('Notifications activées',"Notifications enabled"):window.supraT('Notifications désactivées',"Notifications disabled"))+'</span>'+(j.pending?window.supraT('<button id="retry">Réessayer · ',"<button id=\"retry\">Retry · ")+Number(j.pending)+window.supraT(' en attente</button>'," pending</button>"):'')
 }catch(e){
  $('feedback').textContent=e.message
  if(revision===undefined)$('insightState').textContent=window.supraT('Nouvelle tentative automatique dans quelques secondes.',"Retrying automatically in a few seconds.")
 }
 finally{loading=false}
}
async function storageOverview(){
 try{
  const s=await get('/api/storage')
  const v=s.volumes.find(v=>v.mounts.some(m=>m.path==='/demo/library/'))
  item('storage',window.supraT('Stockage et corbeille',"Storage and trash"),v?window.supraT('Volume musical · ','Music volume · ')+num(v.percent)+window.supraT(' % utilisés'," % used"):window.supraT('Consulter les volumes',"View volumes"))
 }catch{item('storage',window.supraT('Stockage et corbeille',"Storage and trash"),window.supraT('Mesure indisponible',"Measurement unavailable"))}
}
async function run(action){
 try{
  const r=await fetch('/collection/'+action+'/all',{method:'POST',headers:{'X-SupraBox':token}})
  if(!r.ok)throw Error(window.supraT('Opération indisponible. Vérifie les traitements en cours.',"Operation unavailable. Check current tasks."))
  await overview()
 }catch(e){feedback(e.message)}
}
$('scan').onclick=()=>run('scan')
$('notifications').onclick=e=>{if(e.target.id==='retry')run('retry')}
function healthSummary(h){
 const r=h?.report
 if(!r)return item('health',window.supraT('Santé de la bibliothèque',"Library health"),h?.message||(!h?window.supraT('Rapport indisponible',"Report unavailable"):window.supraT('Lancer une analyse',"Run analysis")))
 const current=r.indexed===h.indexed
 const score=r.files?Math.floor(100*(r.files-r.flagged)/r.files):null
 item('health',window.supraT('Santé de la bibliothèque',"Library health"),r.duplicates+window.supraT(' doublons d’albums possibles · '," possible duplicate albums · ")+num(r.flagged)+window.supraT(' fichiers signalés'," flagged files"))
 if(!current||score===null){
  $('health').append(!current?window.supraT('Rapport à actualiser',"Report out of date"):window.supraT('Aucun fichier contrôlé',"No files checked"))
  return
 }
 const result=document.createElement('div')
 result.className='healthScore'
 result.innerHTML='<strong>'+score+window.supraT(' / 100</strong><span>Fichiers sans anomalie · '," / 100</strong><span>Files without issues · ")+num(r.files-r.flagged)+window.supraT(' sur '," of ")+num(r.files)+window.supraT('<br>Analyse ',"<br>Scan · ")+(r.deep?window.supraT('approfondie',"deep"):window.supraT('rapide',"quick"))+'</span>'
 $('health').querySelector('b').after(result)
}
async function maintenanceSummary(){
 if(document.hidden||window.supraModules?.multiformat===false)return
 try{
  const s=await get('/batch?summary=1'),j=s.job
  $('batchLink').hidden=!j||j.status==='discarded'
  if(!j||j.status==='discarded')return
  const titles={simulate:window.supraT('Simulation en cours',"Preview in progress"),apply:window.supraT('Application en cours',"Applying changes"),restore:window.supraT('Restauration en cours',"Restoring"),paused:window.supraT('Maintenance en pause',"Maintenance paused"),review:window.supraT('Simulation à valider',"Review preview"),done:window.supraT('Maintenance terminée',"Maintenance complete")}
  $('batchTitle').textContent=s.pausing?window.supraT('Pause demandée',"Pause requested"):titles[j.status]||'Maintenance'
  const info=[num(j.cursor)+' / '+num(j.total)+' albums']
  if(s.running){
   info.push(s.active+window.supraT(' en parallèle'," in parallel"))
   if(!s.pausing)info.push(Number.isFinite(s.eta)?window.supraT('Encore environ ',"Estimated time left ")+(s.eta<60?s.eta+' s':Math.ceil(s.eta/60)+' min'):window.supraT('Estimation en cours…',"Estimating…"))
  }
  $('batchInfo').textContent=info.join(' · ')
  $('batchProgress').max=j.total||1
  $('batchProgress').value=j.cursor
 }catch{
  $('batchLink').hidden=false
  $('batchProgress').removeAttribute('value')
  $('batchTitle').textContent=window.supraT('Suivi indisponible',"Progress unavailable")
  $('batchInfo').textContent=''
 }
}
let personalRequest=0
async function loadPersonal(uid='local'){
 if(!dashDiscovery||(!dashMB&&!dashJF))return
 const seq=++personalRequest
 $('profileNote').textContent=window.supraT('Chargement du profil…',"Loading profile…")
 $('listening').hidden=true
 for(const id of ['recentPlays','topArtists','releases'])$(id).replaceChildren()
 try{
  const response=await fetch('/discover/home?summary=1&profile='+encodeURIComponent(uid))
  if(seq!==personalRequest)return
  if(response.status===404&&uid!=='local')return loadPersonal('local')
  if(!response.ok)throw Error()
  const data=await response.json()
  if(seq!==personalRequest)return
  $('profile').replaceChildren(...Object.entries(data.profiles).map(([id,label])=>new Option(label,id)))
  $('profile').value=uid
  $('profile').hidden=!dashJF||$('profile').options.length<2
  const date=d=>new Date(d).toLocaleDateString(window.supraT('fr-FR',"en-GB"),{day:'numeric',month:'short'})
  $('profileNote').textContent=!dashJF?window.supraT('Sélection basée sur ta bibliothèque.','Based on your library.'):data.updated?window.supraT('Jellyfin · Synchronisé le ',"Jellyfin · Synced on ")+date(data.updated*1000):
    !dashPlaylists?window.supraT('Sélection basée sur ta bibliothèque.','Based on your library.'):
    uid==='local'?window.supraT('Sélection basée sur ta bibliothèque. Pour tes écoutes, connecte Jellyfin dans Playlists puis choisis ton profil.',"Based on your library. For your listening history, connect Jellyfin in Playlists and select your profile."):window.supraT('Synchronise ce profil dans Découverte pour afficher ses écoutes.',"Sync this profile in Discovery to see your listening history.")
  const showHistory=dashJF&&data.updated&&(data.recent.length||data.artists.length)
  if(!dashJF)$('profileNote').textContent=''
  $('listening').hidden=!showHistory
  $('recentPlays').parentElement.hidden=!data.recent.length
  $('topArtists').parentElement.hidden=!data.artists.length
  $('releases').hidden=$('releases').previousElementSibling.hidden=!dashMB||!data.releases.length
  $('profile').closest('.personalArea').hidden=!showHistory&&$('releases').hidden&&(!dashJF||$('profile').options.length<2)
  document.querySelector('[data-jump=personalTitle]').hidden=$('profile').closest('.personalArea').hidden
  $('recentPlays').innerHTML=data.recent.map(r=>'<li><div><b>'+esc(r.title)+'</b><span>'+esc(r.artist)+'</span></div><time>'+date(r.last)+'</time></li>').join('')||window.supraT('<li>Aucune écoute datée.</li>',"<li>No dated plays.</li>")
  $('topArtists').innerHTML=data.artists.map(([name,n])=>'<li><b>'+esc(name)+'</b><span>'+num(n)+window.supraT(' écoute'," play")+(n>1?'s':'')+'</span></li>').join('')||window.supraT('<li>Aucune lecture comptabilisée.</li>',"<li>No plays recorded.</li>")
  if(dashMB)$('releases').innerHTML=data.releases.map(r=>{
   const url=r.amazon||r.search||''
   const safe=/^https:\/\/music\.amazon\.[a-z.]+\//i.test(url)
   return '<a href="'+(safe?esc(url):'/demo/discovery/')+'" title="'+esc(r.why)+'"><div class="art"><img alt="" loading="lazy" referrerpolicy="no-referrer" src="'+esc(r.cover)+'"><small>'+num(r.affinity)+' / 100</small></div><b>'+esc(r.title)+'</b><span>'+esc(r.artist)+'</span>'+(safe?'<em>Amazon Music ↗</em>':'')+'</a>'
  }).join('')||window.supraT('<p>Aucune sortie inédite sur 90 jours. Actualise les discographies dans Découverte.</p>',"<p>No new releases in the last 90 days. Refresh discographies in Discovery.</p>")
 }catch{
  if(seq===personalRequest)$('profileNote').textContent=!dashJF?'':window.supraT('Profil indisponible. Consulte les réglages Jellyfin.',"Profile unavailable. Check Jellyfin settings.")
 }
}
$('profile').onchange=()=>{
 loadPersonal($('profile').value)
}
$('releases').addEventListener('error',e=>{if(e.target.tagName==='IMG')e.target.remove()},true)

let insights,requestId=0,expanded=false
const bytes=n=>new Intl.NumberFormat(window.supraT('fr-FR',"en-GB"),{maximumFractionDigits:2}).format(n/(n>=1e9?1e9:1e6))+(n>=1e9?window.supraT(' Go'," GB"):window.supraT(' Mo'," MB"))
const dateLabel=t=>new Date(t*1000).toLocaleDateString(window.supraT('fr-FR',"en-GB"),{day:'numeric',month:'short',year:'numeric'})
function bar(label,value,ratio){
 return '<div><div class="barLabel"><span>'+esc(label)+'</span><b>'+esc(value)+'</b></div><div class="miniBar"><i style="width:'+Math.min(100,ratio*100)+'%"></i></div></div>'
}
function breakdown(){
 const insight=$('dimension').value
 if(insight==='tempo')return tempoCloud()
 const unit={genres:window.supraT('pistes',"tracks"),decades:'albums',formats:window.supraT('fichiers',"files"),resolutions:window.supraT('fichiers FLAC',"FLAC files"),bitrates:window.supraT('fichiers Opus',"Opus files")}[insight]
 const rows=[...(insights.breakdowns?.[insight]||[])].sort((a,b)=>b.count-a.count)
 $('barUnit').textContent=window.supraT('Nombre de ',"Number of ")+unit+window.supraT(' · Parcourir les albums par catégorie'," · Browse albums by category")
 $('bars').innerHTML=rows.slice(0,expanded?rows.length:5).map(r=>{
  const query=new URLSearchParams({insight,label:r.label})
  return '<a href="/demo/library/?'+esc(query)+'">'+bar(r.label,num(r.count),r.count/(rows[0].count||1))+'</a>'
 }).join('')||window.supraT('<p>Aucune donnée pour cette répartition.</p>',"<p>No data for this breakdown.</p>")
 $('moreBars').hidden=rows.length<=5
 $('moreBars').textContent=expanded?window.supraT('Réduire',"Show less"):window.supraT('Tout afficher (',"Show all (")+rows.length+')'
}
function trend(){
 const key=$('metric').value,days=Number($('period').value),current=insights.current
 const format=v=>key.endsWith('Bytes')?bytes(v):num(v)+(key==='health'?' %':'')
 const samples=new Map()
 for(const s of [...(insights.series||[]),current]){
  if(s.time>0&&(!days||s.time>=current.time-days*86400))samples.set(s.time,s[key])
 }
 const points=[...samples].filter(([,v])=>Number.isFinite(v)).sort(([a],[b])=>a-b)
 const slider=$('point'),plot=$('trend'),note=$('trendNote')
 plot.replaceChildren()
 plot.onclick=null
 slider.hidden=points.length<2
 $('trendValue').textContent=Number.isFinite(current[key])?format(current[key]):window.supraT('Non mesuré',"Not measured")
 if(points.length<2){
  note.textContent=points.length?window.supraT('Un seul relevé sur la période. Il en faut deux pour comparer.',"Only one measurement in this period. Two are needed for a comparison."):window.supraT('Aucun relevé disponible sur cette période.',"No measurements in this period.")
  return
 }
 const start=points[0][0],end=points.at(-1)[0],values=points.map(p=>p[1])
 const min=Math.min(...values),max=Math.max(...values)
 const x=t=>100*(t-start)/(end-start),y=v=>max===min?50:92-84*(v-min)/(max-min)
 const path=points.map(([t,v])=>x(t)+','+y(v)).join(' ')
 plot.innerHTML='<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polygon points="0,100 '+path+' 100,100" fill="currentColor" opacity=".1"/><polyline points="'+path+'" stroke="currentColor" stroke-width="2.5" vector-effect="non-scaling-stroke" fill="none"/><line y2="100" stroke="currentColor" vector-effect="non-scaling-stroke" stroke-width="2"/></svg>'
 slider.max=points.length-1
 function select(i){
  slider.value=i
  const [time,value]=points[i],label=dateLabel(time)+' · '+format(value)
  slider.setAttribute('aria-valuetext',label)
  $('trendValue').textContent=label
  const line=plot.querySelector('line')
  for(const attr of ['x1','x2'])line.setAttribute(attr,x(time))
 }
 slider.oninput=()=>select(slider.valueAsNumber)
 plot.onclick=e=>{
  const box=plot.getBoundingClientRect(),at=100*(e.clientX-box.left)/box.width
  select(points.reduce((best,[t],i)=>Math.abs(x(t)-at)<Math.abs(x(points[best][0])-at)?i:best,0))
 }
 select(points.length-1)
 note.textContent=dateLabel(start)+' · '+format(values[0])+' → '+dateLabel(end)+' · '+format(values.at(-1))
 if(!Number.isFinite(current[key]))note.textContent+=window.supraT(' · Dernier index non mesuré'," · Latest index not measured")
}
async function loadInsights(){
 const id=++requestId
 $('retryStats').hidden=true
 $('insightState').textContent=window.supraT('Chargement des statistiques…',"Loading statistics…")
 try{
  const data=await get('/collection/insights')
  if(id!==requestId)return
  insights=data
  const c=data.current
  $('charts').hidden=!c?.time
  $('insightState').textContent=c?.time?'':window.supraT('Les statistiques seront disponibles après le premier inventaire.',"Statistics will be available after the first scan.")
  if(!c?.time)return
  const a=c.pairedFlacBytes,b=c.pairedOpusBytes,delta=a-b
  $('pairs').innerHTML=a>0&&Number.isFinite(b)&&b>0?
   '<strong>Opus · '+bytes(Math.abs(delta))+(delta>=0?window.supraT(' de moins'," less"):window.supraT(' de plus'," more"))+window.supraT(' que les FLAC</strong><p>Paires vérifiées · FLAC '," than FLAC</strong><p>Verified pairs · FLAC ")+bytes(a)+' + Opus '+bytes(b)+' = '+bytes(a+b)+'</p>':
   window.supraT('<p>Aucune paire FLAC et Opus mesurable.</p>',"<p>No measurable FLAC and Opus pairs.</p>")
  $('disks').innerHTML=(data.storage||[]).filter(v=>v.total>0&&Number.isFinite(v.used)).map(v=>bar(v.root,bytes(v.used)+' / '+bytes(v.total),v.used/v.total)).join('')||window.supraT('<p>Volumes indisponibles.</p>',"<p>Volumes unavailable.</p>")
  trend()
  breakdown()
 }catch{
  if(id!==requestId)return
  $('charts').hidden=true
  $('insightState').textContent=window.supraT('Statistiques indisponibles.',"Statistics unavailable.")
  $('retryStats').hidden=false
 }
}
$('metric').onchange=$('period').onchange=trend
$('dimension').onchange=()=>{expanded=false;breakdown()}
$('moreBars').onclick=()=>{expanded=!expanded;breakdown()}
$('retryStats').onclick=loadInsights

for(const button of document.querySelectorAll('[data-jump]')){
 button.onclick=()=>{
  const title=$(button.dataset.jump)
  title.focus({preventScroll:true})
  title.scrollIntoView({block:'start'})
 }
}
overview()
loadPersonal()
setInterval(overview,8000)
function refreshAdmin(){
 if(!managing())return
 overview()
 maintenanceSummary()
 storageOverview()
}
supraSession.then(refreshAdmin)
window.addEventListener('supra-maintenance',()=>{
 if(!managing()&&['health','flacBytes','opusBytes'].includes($('metric').value)){
  $('metric').value='albums'
  if(insights)trend()
 }
 refreshAdmin()
})
setInterval(()=>{if(managing())maintenanceSummary()},8000)
setInterval(()=>{if(managing()&&!document.hidden)storageOverview()},60000)

// Playlist suggestions use the profile returned by the personal session.
;(()=>{
 if(!dashPlaylists)return
 const row=$('mixCards'),status=$('mixStatus'),retry=$('mixRetry')
 const prev=$('mixPrev'),next=$('mixNext')
 let timer,attempt=0
 function controls(){
  const remaining=row.scrollWidth-row.clientWidth
  $('mixControls').hidden=remaining<=1
  prev.disabled=row.scrollLeft<=1
  next.disabled=row.scrollLeft>=remaining-1
 }
 function move(direction){
  const cards=row.children
  if(cards.length>1)row.scrollBy({left:direction*(cards[1].offsetLeft-cards[0].offsetLeft)})
 }
 prev.onclick=()=>move(-1)
 next.onclick=()=>move(1)
 row.addEventListener('scroll',controls,{passive:true})
 new ResizeObserver(controls).observe(row)
 function renderMixes(items,profile){
  const focused=document.activeElement
  const index=[...row.children].indexOf(focused)
  const links=items.map(({name,count,title,description})=>{
   const params=new URLSearchParams({intent:name,profile})
   const label=title?.trim()
   if(label)params.set('ai','1')
   const a=document.createElement('a')
   a.href='/demo/playlists/?'+params
   const total=document.createElement('small'),heading=document.createElement('strong')
   total.textContent=num(count)+(count===1?window.supraT(' titre compatible'," matching track"):window.supraT(' titres compatibles'," matching tracks"))+(label?window.supraT(' · IA'," · AI"):'')
   heading.textContent=label||name
   a.append(total,heading)
   const detail=description?.trim()||(label&&label!==name?name:'')
   if(detail){
    const note=document.createElement('span')
    note.textContent=detail
    a.append(note)
   }
   a.title=[heading.textContent,detail].filter(Boolean).join(' · ')
   return a
  })
  row.replaceChildren(...links)
  if(index>=0)(links.find(a=>a.href===focused.href)||links[index]||$('homeMix').querySelector('a')).focus({preventScroll:true})
  controls()
 }
 async function load(){
  clearTimeout(timer)
  timer=null
  retry.hidden=true
  try{
   const response=await fetch('/api/playlists/home',{cache:'no-store',signal:AbortSignal.timeout(12000)})
   if(!response.ok)throw Error()
   const {suggestions,pending,profileId,message}=await response.json()
   if(!Array.isArray(suggestions)||!profileId)throw Error()
   const items=suggestions.filter(s=>s?.name&&Number.isInteger(s.count)&&s.count>0)
   renderMixes(items,profileId)
   const origin=profileId==='local'?window.supraT('Bibliothèque locale',"Local library"):window.supraT('Profil Jellyfin connecté',"Connected Jellyfin profile")
   status.textContent=pending?window.supraT('Préparation des suggestions…',"Preparing suggestions…"):items.length?
    origin+(message?window.supraT(' · Sélection classique, Ollama indisponible.'," · Standard selection, Ollama unavailable."):''):
    message||window.supraT('Pas encore de suggestion pour ce profil.',"No suggestions yet for this profile.")
   if(pending){
    if(attempt>=6){
     status.textContent=window.supraT('La préparation prend plus de temps que prévu.',"This is taking longer than expected.")
     retry.hidden=false
    }else{
     timer=setTimeout(()=>{if(!document.hidden)load()},Math.min(3000*2**attempt++,30000))
    }
   }
  }catch{
   status.textContent=window.supraT('Suggestions indisponibles pour le moment.',"Suggestions are currently unavailable.")
   retry.hidden=false
  }
 }
 retry.onclick=()=>{attempt=0;status.textContent=window.supraT('Recherche de playlists…',"Finding playlists…");load()}
 document.addEventListener('visibilitychange',()=>{
  if(!document.hidden&&timer){clearTimeout(timer);timer=null;load()}
 })
 load()
})()

async function tempoCloud(direct=false){
 const t=window.supraT,container=direct?$('tempoBars'):$('bars'),unit=direct?$('tempoUnit'):$('barUnit')
 if(!direct){
  $('moreBars').hidden=true
  $('tempoArea').hidden=true
  $('tempoBars').replaceChildren()
  $('openTempo').setAttribute('aria-expanded','false')
 }
 const view=document.createElement('div')
 view.className='tempoPlot'
 container.replaceChildren(view)
 unit.textContent=t('Lecture des mesures…','Loading measurements…')
 let data
 try{data=await get('/collection/insights/tempo')}
 catch{if(view.isConnected)unit.textContent=t('Mesures indisponibles.','Measurements unavailable.');return}
 if(!view.isConnected)return
 if(!Array.isArray(data.points)){unit.textContent=t('Mesures indisponibles.','Measurements unavailable.');return}
 const rows=data.points.sort((a,b)=>a.bpm-b.bpm||a.energy-b.energy)
 unit.textContent=num(rows.length)+' / '+num(data.total)+t(' pistes cartographiées',' tracks mapped')
 if(rows.length){
  const graph=document.createElement('canvas'),link=document.createElement('a')
  graph.tabIndex=0
  graph.setAttribute('role','slider')
  graph.setAttribute('aria-label',t('Tempo et énergie · flèches pour parcourir les titres','Tempo and energy · use arrows to browse tracks'))
  graph.setAttribute('aria-valuemin',1)
  graph.setAttribute('aria-valuemax',rows.length)
  view.append(graph,link)
  // Midranks keep identical values together and make the axes relative to this library.
  function ranks(key){
   const sorted=rows.map(r=>r[key]).sort((a,b)=>a-b),result=new Map()
   for(let i=0,j;i<sorted.length;i=j){
    j=i+1
    while(j<sorted.length&&sorted[j]===sorted[i])j++
    result.set(sorted[i],(i+j)/(2*sorted.length))
   }
   return result
  }
  const pace=ranks('bpm'),power=ranks('energy')
  const points=rows.map(r=>[r.x??pace.get(r.bpm),r.y??power.get(r.energy)])
  const labels=[t('Lent · intense','Slow · intense'),t('Rapide · intense','Fast · intense'),t('Lent · doux','Slow · gentle'),t('Rapide · doux','Fast · gentle')]
  const controls=document.createElement('div')
  controls.className='zoneControls'
  controls.innerHTML=`
   <div class="zonePresets">${labels.map(label=>'<button type="button" aria-pressed="false">'+label+'</button>').join('')}</div>
   <div class="zoneSummary"><strong aria-live="polite"></strong><button type="button">${t('Tout sélectionner','Select all')}</button></div>
   <details><summary>${t('Ajuster les limites','Adjust bounds')}</summary>
    <div class="zoneBounds">${[t('Tempo min.','Min tempo'),t('Tempo max.','Max tempo'),t('Énergie min.','Min energy'),t('Énergie max.','Max energy')].map((label,i)=>'<label>'+label+' (%)<input type="number" min="0" max="100" step="1" value="'+(i%2*100)+'"></label>').join('')}</div>
   </details>
    <small>${t('Position relative aux titres mesurés. Au centre, le tempo et l’intensité médians.','Relative to measured tracks. The centre marks the median tempo and intensity.')}</small>
   <div class="zoneActions">
    <button class="primary" type="button">${t('Lancer la radio','Start radio')}</button>
    <input type="text" maxlength="100" aria-label="${t('Nom de la playlist','Playlist name')}" placeholder="${t('Nom de la playlist','Playlist name')}">
    <button type="button">${t('Playlist dynamique','Dynamic playlist')}</button>
   </div>
   <div role="status"></div>
   <small>${t('Radio par lots de 15 jusqu’à épuisement. Playlist privée locale de 20 titres maximum par défaut, avec un objectif de 50 % de renouvellement hebdomadaire. Réglable dans Playlists.','Radio loads up to 15 tracks at a time until exhausted. Local private playlists default to 20 tracks maximum with a 50% weekly rotation target. Adjustable in Playlists.')}</small>`
  const hint=document.createElement('small')
  hint.textContent=!dashPlaylists?t('Touche un point ou utilise les flèches pour explorer les titres.','Tap a point or use the arrow keys to explore tracks.'):t('Trace un rectangle pour choisir une zone. Touche un point ou utilise les flèches pour explorer les titres.','Drag a rectangle to select a zone. Tap a point or use arrow keys to explore tracks.')
  const axis=document.createElement('div')
  axis.className='zoneAxis'
  axis.innerHTML='<span>'+t('Lent','Slow')+'</span><span>↑ '+t('Intense','Intense')+' · '+t('Doux','Gentle')+' ↓</span><span>'+t('Rapide','Fast')+' →</span>'
  view.prepend(hint,axis)
  if(dashPlaylists)view.append(controls)
  const presets=[...controls.querySelectorAll('.zonePresets button')],bounds=[...controls.querySelectorAll('.zoneBounds input')]
  const [radio,playlist]=controls.querySelectorAll('.zoneActions button'),name=controls.querySelector('[type=text]')
  const result=controls.querySelector('[role=status]'),count=controls.querySelector('strong')
  const keys=['x0','x1','y0','y1']
  let current=0,w,h,coords,zone,drag,busy=false,total=0
  const inside=([x,y])=>x>=zone.x0&&x<=zone.x1&&y>=zone.y0&&y<=zone.y1
  function buttons(){
   radio.disabled=busy||!total||zone.x0>=zone.x1||zone.y0>=zone.y1
   playlist.disabled=radio.disabled||!name.value.trim()
  }
  function update(values,preset=-1){
   zone=Object.fromEntries(keys.map((k,i)=>[k,values[i]]))
   bounds.forEach((b,i)=>b.value=Math.round(values[i]*100))
   presets.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===preset)))
   total=points.reduce((n,p)=>n+Number(inside(p)),0)
   count.textContent=num(total)+(total===1?t(' piste',' track'):t(' pistes',' tracks'))
   result.replaceChildren()
   buttons()
   if(total&&!inside(points[current]))select(points.findIndex(inside))
   else draw()
  }
  presets.forEach((b,i)=>b.onclick=()=>{
   const x=i%2/2,y=i<2 ? .5 : 0
   update([x,x+.5,y,y+.5],i)
  })
  controls.querySelector('.zoneSummary button').onclick=()=>update([0,1,0,1])
  bounds.forEach((b,i)=>b.onchange=()=>{
   const values=keys.map(k=>zone[k])
   const v=Math.max(0,Math.min(1,Math.round(Number(b.value))/100))
   values[i]=i%2?Math.max(v,values[i-1]):Math.min(v,values[i+1])
   update(values)
  })
  name.oninput=buttons
  async function launch(mode){
   if(busy)return
   busy=true
   buttons()
   result.textContent=t('Préparation…','Preparing…')
   try{
    if(typeof window.supraZone!=='function')throw Error(t('Service indisponible.','Service unavailable.'))
    const {count,url}=await window.supraZone(mode,{...zone},name.value.trim())
    if(!view.isConnected)return
    result.textContent=(mode==='radio'?t('Radio · premier lot','Radio · first batch'):t('Playlist créée','Playlist created'))+' · '+num(count)+(count===1?t(' piste',' track'):t(' pistes',' tracks'))
    if(url&&/^\/playlists(?:[?#]|$)/.test(url)){
     const open=document.createElement('a')
     open.href=url
     open.textContent=t('Ouvrir →','Open →')
     result.append(' · ',open)
    }
   }catch(error){result.textContent=error.message}
   finally{busy=false;buttons()}
  }
  radio.onclick=()=>launch('radio')
  playlist.onclick=()=>launch('playlist')
  const pad=12
  function draw(){
   w=graph.clientWidth;h=graph.clientHeight
   if(w<80)return
   const scale=window.devicePixelRatio||1
   graph.width=w*scale;graph.height=h*scale
   const ctx=graph.getContext('2d')
   ctx.scale(scale,scale)
   const ink=getComputedStyle(graph).color,light=document.body.dataset.theme==='light'
   const colors=light?['#9b4620','#7841b0','#177966','#225eaf']:['#ffa370','#daabff','#60efbd','#76baff']
   const width=w-2*pad,height=h-2*pad
   const px=x=>pad+x*width,py=y=>pad+(1-y)*height
   const columns=2*Math.floor(width/22),bands=24
   const density=new Uint32Array(columns*bands)
   coords=points.map(([x,y])=>{
    const col=Math.min(columns-1,Math.floor(x*columns)),row=Math.min(bands-1,Math.floor(y*bands))
    density[row*columns+col]++
    return [px(x),py(y)]
   })
   // Each lit segment represents actual tracks, with a logarithmic density scale.
   const peak=Math.log1p(Math.max(...density))
   density.forEach((n,i)=>{
    const col=i%columns,row=Math.floor(i/columns)
    ctx.fillStyle=colors[Number(col>=columns/2)+2*Number(row<bands/2)]
    ctx.globalAlpha=n ? .18+.5*Math.log1p(n)/peak : .075
    ctx.beginPath()
    ctx.roundRect(px(col/columns)+1,py((row+1)/bands)+1,width/columns-2,height/bands-2,2)
    ctx.fill()
   })
   ctx.strokeStyle=ink
   ctx.globalAlpha=.5
   ctx.beginPath();ctx.moveTo(pad,h/2);ctx.lineTo(w-pad,h/2)
   ctx.moveTo(w/2,pad);ctx.lineTo(w/2,h-pad);ctx.stroke()
   coords.forEach(([a,b],i)=>{
    ctx.globalAlpha=inside(points[i])?(rows.length>300?.55:1):.16
    ctx.fillStyle=colors[Number(a>=w/2)+2*Number(b>h/2)]
    ctx.beginPath();ctx.arc(a,b,rows.length>300?1.8:3.5,0,Math.PI*2);ctx.fill()
   })
   ctx.globalAlpha=1
   ctx.lineWidth=2
   if(zone.x0||zone.y0||zone.x1<1||zone.y1<1){
    const rect=[px(zone.x0),py(zone.y1),width*(zone.x1-zone.x0),height*(zone.y1-zone.y0)]
    ctx.fillStyle=ink;ctx.globalAlpha=.09;ctx.fillRect(...rect);ctx.globalAlpha=1
    ctx.strokeRect(...rect)
    for(const x of [zone.x0,zone.x1])for(const y of [zone.y0,zone.y1])ctx.fillRect(px(x)-3,py(y)-3,6,6)
   }
   ctx.beginPath();ctx.arc(...coords[current],6,0,Math.PI*2);ctx.stroke()
  }
  function select(index){
   current=(index+rows.length)%rows.length
   const r=rows[current]
   link.href='/demo/library/?album='+encodeURIComponent(r.album)
   link.textContent=r.artist+' · '+r.title+' · '+r.bpm+' BPM · '+t('Intensité ','Intensity ')+r.energy+'/100 →'
   graph.setAttribute('aria-valuenow',current+1)
   graph.setAttribute('aria-valuetext',link.textContent)
   draw()
  }
  graph.onkeydown=e=>{
   const index={ArrowLeft:current-1,ArrowDown:current-1,ArrowRight:current+1,ArrowUp:current+1,Home:0,End:rows.length-1}[e.key]
   if(Number.isInteger(index)){e.preventDefault();select(index)}
  }
  function position(e){
   const rect=graph.getBoundingClientRect()
   return [e.clientX-rect.left,e.clientY-rect.top]
  }
  function nearest([x,y]){
   let distance=Infinity,index=0
   coords?.forEach(([a,b],i)=>{
    const d=(a-x)**2+(b-y)**2
    if(d<distance){index=i;distance=d}
   })
   if(index!==current)select(index)
  }
  graph.onpointerdown=e=>{
   if(!dashPlaylists)return nearest(position(e))
   if(e.button!==0||drag)return
   graph.setPointerCapture(e.pointerId)
   drag={id:e.pointerId,start:position(e),previous:zone}
  }
  function move(e){
   const pos=position(e)
   if(!drag){if(e.pointerType==='mouse')nearest(pos);return}
   if(e.pointerId!==drag.id)return
   const [x,y]=drag.start,[a,b]=pos
   if(!drag.moved&&Math.hypot(x-a,y-b)<6)return
   drag.moved=true
   const rank=(p,size)=>Math.max(0,Math.min(100,Math.round((p-pad)*100/(size-2*pad))))/100
   update([rank(Math.min(x,a),w),rank(Math.max(x,a),w),rank(h-Math.max(y,b),h),rank(h-Math.min(y,b),h)])
  }
  graph.onpointermove=move
  graph.onpointerup=e=>{
   if(drag?.id!==e.pointerId)return
   move(e)
   if(!drag.moved)nearest(position(e))
   drag=null
  }
  graph.onlostpointercapture=e=>{
   if(drag?.id!==e.pointerId)return
   update(keys.map(k=>drag.previous[k]))
   drag=null
  }
  const theme=new MutationObserver(draw)
  theme.observe(document.body,{attributes:true,attributeFilter:['data-theme']})
  const observer=new ResizeObserver(()=>{
   if(view.isConnected)draw()
   else{observer.disconnect();theme.disconnect()}
  })
  observer.observe(graph)
  update([0,1,0,1])
  select(0)
 }
 if(!rows.length||rows.length<data.total){
  const hint=document.createElement('small')
  hint.textContent=!rows.length?t('Aucun titre analysé pour le moment.','No tracks analysed yet.'):t('Seuls les titres avec un tempo et une énergie mesurés sont affichés.','Only tracks with measured tempo and energy are shown.')
  view.append(hint)
  if(document.body.dataset.role==='admin'){
   const action=document.createElement('a')
   action.className='adminSchedule'
   action.href='/demo/settings/?section=schedule'
   action.textContent=t('Paramètres · Analyse audio →','Settings · Audio analysis →')
   view.append(action)
  }
 }
}
