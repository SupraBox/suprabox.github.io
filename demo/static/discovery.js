const $=id=>document.getElementById(id)
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const norm=x=>x.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'')
const fmt=n=>n.toLocaleString(window.supraT('fr-FR','en-US'))
const day=new Date()
const today=Date.UTC(day.getFullYear(),day.getMonth(),day.getDate())
const discoveryMB=window.supraModules?.musicbrainz!==false
const discoveryLB=window.supraModules?.listenbrainz!==false
const discoveryPlaylists=window.supraModules?.playlists!==false
if(!discoveryPlaylists){
 for(const link of document.querySelectorAll('main a[href="/demo/playlists/"]'))link.hidden=true
}
const discoveryJF=window.supraModules?.jellyfin!==false
if(!discoveryJF){
 $('profile').hidden=true
 document.querySelector('#personal details p').hidden=true
}
if(!discoveryMB||!discoveryLB){
 document.querySelector('[data-view="gems"]').hidden=true
 document.querySelector('#personal details p:last-child').hidden=true
 const notes=document.querySelectorAll('#settings p')
 notes[0].hidden=!discoveryLB
 notes[1].hidden=true
 notes[2].hidden=!discoveryMB
}
if(!discoveryMB){
 for(const mode of ['radar','missing'])document.querySelector('[data-view="'+mode+'"]').hidden=true
 $('auto').closest('label').hidden=true
}
const modes={home:window.supraT('Tes envies et tes prochaines découvertes','Your picks and new discoveries'),chart:window.supraT('Classements hebdomadaires',"Weekly charts"),rise:window.supraT('Albums en hausse depuis la semaine précédente',"Albums up since last week"),fr:window.supraT('Classements en France',"Charts in France"),world:window.supraT('Classements mondiaux et hors de France',"Global and international charts"),gems:window.supraT('Albums absents, notés au moins 3,5 sur 5 et sous les 10 000 écoutes',"Missing albums rated at least 3.5 out of 5 with fewer than 10,000 plays"),radar:window.supraT('Sorties récentes et annoncées de tes artistes','Recent and upcoming releases by your artists'),missing:window.supraT('Discographies comparées à tes archives et à Jellyfin','Discographies compared with your archive and Jellyfin')}
let view='home',token,state={},rows=[],limit=48,requestNo=0,stamp='',polling=false
async function api(url,data){
 const r=await fetch(url,data?{method:'POST',headers:{'X-SupraBox':token,'Content-Type':'application/json'},body:JSON.stringify(data)}:{})
 if(!r.ok)throw Error(r.status===409?window.supraT('Une actualisation est déjà en cours.','Refresh already in progress.'):window.supraT('Échec de la requête · ','Request failed · ')+r.status)
 return data?null:r.json()
}
function options(id,values,keep=false){
 const select=$(id),before=select.value
 select.replaceChildren(...values.map(([k,label])=>new Option(label,k)))
 if(keep&&values.some(x=>x[0]===before))select.value=before
}
const isChart=mode=>['chart','rise','fr','world'].includes(mode)
function selectChart(keepWeek=false){
 const sources=(state.sources||[]).filter(s=>discoveryLB||s.id!=='listenbrainz').filter(s=>view==='fr'?s.country==='FR':view==='world'?s.country!=='FR':true)
 options('chartSource',sources.map(s=>[s.id,s.name+' · '+s.country]),true)
 const source=sources.find(s=>s.id===$('chartSource').value)
 options('week',(source?.weeks||[]).map(w=>[w,window.supraT('Semaine ',"Week ")+w.slice(5)+' · '+w.slice(0,4)]),keepWeek)
 $('origin').textContent=source?.name||window.supraT('Aucune source disponible',"No source available")
 $('chartSource').disabled=$('week').disabled=!source
}
function setup(mode){
 if(!discoveryJF&&mode==='missing')modes.missing=window.supraT('Discographies comparées à ta collection','Discographies compared to your collection')
 view=mode
 $('coverSearch').hidden=true
 $('personal').hidden=mode!=='home'
 $('prefs').hidden=mode==='home'
 $('sync').hidden=mode==='home'
 rows=[]
 $('results').innerHTML=window.supraT('<p>Chargement…</p>','<p>Loading…</p>')
 $('counts').textContent=''
 $('more').hidden=true
 const chart=isChart(mode),radar=mode==='radar'
 document.querySelectorAll('[data-view]').forEach(b=>{b.classList.toggle('active',b.dataset.view===view);b.setAttribute('aria-pressed',String(b.dataset.view===view))})
 if(chart)selectChart()
 $('chartSource').hidden=$('week').hidden=$('origin').hidden=!chart
 $('artist').hidden=chart
 $('kind').hidden=chart||mode==='gems'
 $('period').hidden=!radar
 $('kind').querySelector('[value="Réédition"]').hidden=!radar
 if(!radar&&$('kind').value==='Réédition')$('kind').value='Album'
 $('sync').textContent=chart?window.supraT('Actualiser les classements',"Refresh charts"):$('artist').value?window.supraT('Actualiser cet artiste','Refresh this artist'):window.supraT('Actualiser mes artistes','Refresh my artists')
 $('query').value=''
 options('filter',[[ 'all',chart?window.supraT('Tous les albums','All albums'):radar?window.supraT('Toutes les sorties','All releases'):window.supraT('Absents de la collection','Missing from collection')],
 ...(chart?[...(mode==='rise'?[]:[['new',window.supraT('Nouvelles entrées','New entries')]]),['known',window.supraT('Artistes de ma collection','Artists in my collection')],['similar',window.supraT('Artistes similaires','Similar artists')],['up',window.supraT('En progression','Rising')],['steady',window.supraT('Déjà classés la semaine passée','Also charted last week')]]:[]),
 ...(mode==='gems'?[]:mode!=='missing'?[['missing',window.supraT('Absents de la collection','Missing from collection')],['owned',window.supraT('Dans ma collection','In my collection')]]:[['compare',window.supraT('Discographie complète','Full discography')]]),
 ['later',window.supraT('À importer','To import')],['ignored',window.supraT('Ignorés','Ignored')]])
 options('sort',chart?[['rank',window.supraT('Classement','Rank')],['affinity',window.supraT('Affinité','Affinity')],['rise',window.supraT('Fortes progressions','Biggest climbers')],['best',window.supraT('Meilleur rang','Peak position')]]:
 [['date',window.supraT('Date de sortie','Release date')],['rating',window.supraT('Meilleures notes','Top rated')],['plays',window.supraT('Plus écoutés','Most played')],['artist',window.supraT('Artiste','Artist')]])
 if(!discoveryLB){
  $('filter').querySelector('[value=similar]')?.remove()
  $('sort').querySelector('[value=plays]')?.remove()
 }
 if(mode==='rise')$('sort').value='rise'
 if(mode==='gems')$('sort').value='rating'
 updateInfo()
 load()
}
function updateInfo(){
 const n=Object.keys(state.artists||{}).length
 $('subtitle').textContent=modes[view]+(!discoveryMB||isChart(view)?'':' · '+(state.indexed||0)+' / '+n+window.supraT(' artistes synchronisés',' artists synced')+(state.unidentified?' · '+state.unidentified+window.supraT(' sans identifiant',' without an ID'):''))
 $('live').textContent=state.busy?window.supraT('Actualisation…','Refreshing…'):'SupraBox 1.3.3'
 $('sync').disabled=state.busy||(!isChart(view)&&!n)
 $('stop').hidden=!state.busy
 $('findCovers').disabled=state.busy
 $('auto').checked=!!state.auto
 $('progress').textContent=(state.busy&&state.total?state.done+' / '+state.total+' · ':'')+window.supraLanguage.message(state.message||'')+
  (state.errors?.length?window.supraT(' · Données incomplètes pour ',' · Incomplete data for ')+state.errors.join(', ')+window.supraT('. Dernières données disponibles conservées.','. Last available data retained.'):'')
}
async function poll(){
 if(polling)return
 polling=true
 try{
  state=await api('/discover/state')
  const version=JSON.stringify([state.version,state.revision,state.weeks,state.sources])
  if(version!==stamp){
   const latest=$('week').selectedIndex<=0
   selectChart(!latest)
   options('artist',[['',window.supraT('Tous mes artistes','All my artists')],...Object.entries(state.artists).sort((a,b)=>a[1].localeCompare(b[1],'fr'))],true)
   if(stamp)await load()
   stamp=version
  }
  updateInfo()
 }catch(e){feedback(e.message)}finally{polling=false}
}
async function load(keep=false){
 const seq=++requestNo
 try{
  if(view==='home'){
   const h=await fetch(scoped('/discover/home'))
   if(seq!==requestNo)return
   if(h.status===404&&profile!=='local'){profile='local';return load()}
   if(!h.ok)throw Error(window.supraT('Accueil indisponible','Home unavailable'))
   const result=await h.json()
   if(seq===requestNo)musicHome(result)
   return
  }
  const chart=isChart(view)
  const data=chart&&!$('week').value?[]:await api(scoped('/discover/list?'+(chart?'week='+$('week').value+'&source='+encodeURIComponent($('chartSource').value):'artist='+encodeURIComponent($('artist').value))))
  if(seq!==requestNo)return
  rows=data
  $('coverSearch').hidden=!chart||!discoveryMB||$('chartSource').value==='archive'||!rows.some(r=>!r.cover)
  rows.forEach((x,i)=>x.index=i)
  render(keep!==true)
 }catch(e){feedback(e.message)}
}
function matches(r){
 const f=$('filter').value
 if(f!=='ignored'&&!$('hidden').checked&&(r.ignore||r.pref==='ignored'))return false
 if(!norm(r.artist+' '+r.title).includes(norm($('query').value)))return false
 if(view==='rise'&&!(r.previous>r.rank))return false
 if(view==='gems'&&(r.kind!=='Album'||r.date>day.toISOString().slice(0,10)||r.local.length||!(r.plays>0&&r.plays<10000&&r.rating>=3.5)))return false
 if(!isChart(view)){
  if(view!=='gems'&&$('kind').value!=='all'&&r.kind!==$('kind').value)return false
  if(view==='missing'&&(r.kind==='Réédition'||(f!=='compare'&&r.local.length)))return false
  if(view==='radar'){
   const p=$('period').value
   const age=(today-Date.parse(r.date))/86400000
   if(!Number.isFinite(age)||(p==='future'?age>=0:r.date.length!==10||age<0||age>=Number(p)))return false
  }
 }
 return ({all:true,compare:true,new:r.new,known:r.known,similar:r.similar&&!r.known,up:r.previous>r.rank,steady:r.previous,
  missing:!r.local.length,owned:r.local.length,later:r.pref==='later',ignored:r.ignore||r.pref==='ignored'})[f]
}
function link(url,label){
 return '<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+label+' ↗</a>'
}
function movement(r){
 if(r.new)return window.supraT('<span class="fresh">Entrée</span>','<span class="fresh">New entry</span>')
 if(!r.previous)return '—'
 const delta=r.previous-r.rank
 return delta?'<span class="'+(delta>0?'fresh':'down')+'">'+(delta>0?'▲ ':'▼ ')+Math.abs(delta)+'</span>':'＝'
}
function card(r){
 const chart=isChart(view)
 const date=r.date?.length===10?r.date.split('-').reverse().join('/'):(r.date||window.supraT('Date inconnue','Unknown date'))
 const label=chart?'<div class="rank"><strong>'+r.rank+'</strong>'+movement(r)+'</div>':''
 const stats=chart?window.supraT('Précédent ','Previous ')+(r.previous||'—')+window.supraT(' · Record ',' · Peak ')+(r.best||'—'):
   [date,r.kind==='Réédition'?window.supraT('Réédition','Reissue'):r.kind,r.rating?'★ '+fmt(r.rating)+' / 5 · '+r.votes+' votes':'',r.plays!=null?fmt(r.plays)+window.supraT(' écoutes',' plays'):''].filter(Boolean).join(' · ')
 const own=r.local.map(a=>'<a class="own" href="/demo/library/?album='+encodeURIComponent(a.id)+'">'+esc(a.formats.join(' + '))+' →</a>').join(' ')
 const detail=own?(r.match==='probable'?window.supraT('Nom concordant · ','Name match · '):'')+own:r.known?r.known+window.supraT(' album(s) de cet artiste',' album(s) by this artist'):r.similar?window.supraT('Proche de ','Similar to ')+esc(r.similar):window.supraT('Absent de la collection','Missing from collection')
 const page=discoveryMB&&r.gid?link('https://musicbrainz.org/'+(r.rid?'release/'+r.rid:'release-group/'+r.gid),'MusicBrainz'):''
 const art=discoverySleeve(r.cover,r.fallbackCover)
 return '<article data-i="'+r.index+'">'+label+'<div class="sleeve">'+art+'</div><div class="main"><small>'+esc(r.artist)+'</small><h2>'+esc(r.title)+'</h2><p>'+esc(stats)+'</p><p>'+detail+'</p>'+
 explain(r)+'<div class="links">'+link(r.amazon||r.search,r.amazon?'Amazon Music':window.supraT('Rechercher sur Amazon Music','Search Amazon Music'))+page+'</div></div>'+
 '<div class="picks"><button data-act="favorite">'+(r.pref==='favorite'?window.supraT('♥ Favori','♥ Favorite'):window.supraT('♡ Favori','♡ Favorite'))+'</button><button data-act="later" aria-pressed="'+(r.pref==='later')+'">'+(r.pref==='later'?window.supraT('✓ À importer','✓ To import'):window.supraT('+ À importer','+ To import'))+'</button>'+
 '<button data-act="ignored">'+(r.pref==='ignored'?window.supraT('Réafficher','Unhide'):window.supraT('Ignorer','Ignore'))+'</button>'+
 '<button data-act="artist">'+(r.ignore?window.supraT('Réafficher l’artiste','Unhide artist'):window.supraT('Ignorer l’artiste','Ignore artist'))+'</button></div></article>'
}
function discoverySleeve(url,fallback){
 if(!url)return ''
 if(url.startsWith('/discover/art/'))return '<img alt="" data-art="'+esc(url)+'">'
 if(!discoveryMB&&!url.startsWith('/demo/art.svg#'))return ''
 const backup=fallback?.startsWith('/discover/art/')?' data-fallback="'+esc(fallback)+'"':''
 return '<img loading="lazy" referrerpolicy="no-referrer" alt=""'+backup+' src="'+esc(url)+'">'
}
// Keep capacity for audio and navigation even with a cold chart cache.
const artQueue=[]
let loadingArt=0
function nextArt(){
 while(artQueue.length&&loadingArt<2){
  const img=artQueue.shift()
  if(!img.isConnected)continue
  loadingArt++
  const done=()=>{loadingArt--;nextArt()}
  img.onload=done
  img.onerror=done
  img.src=img.dataset.art
 }
}
const artObserver=new IntersectionObserver(entries=>{
 for(const entry of entries)if(entry.isIntersecting){
  artObserver.unobserve(entry.target)
  artQueue.push(entry.target)
 }
 nextArt()
},{rootMargin:'250px'})
function loadArt(){
 artObserver.disconnect()
 artQueue.length=0
 for(const img of document.querySelectorAll('#results img[data-art]'))artObserver.observe(img)
}
function render(reset=true){
 if(reset)limit=48
 const by=$('sort').value
 const list=rows.filter(matches)
 const rise=r=>r.previous?r.previous-r.rank:-999
 list.sort((a,b)=>by==='artist'?a.artist.localeCompare(b.artist,'fr'):by==='rise'?rise(b)-rise(a):
  by==='rank'||by==='best'?(a[by]??999)-(b[by]??999):by==='date'?($('period').value==='future'&&view==='radar'?1:-1)*a.date.localeCompare(b.date):(b[by]??-1)-(a[by]??-1))
 $('counts').textContent=list.length+window.supraT(' résultat(s) sur ',' result(s) of ')+rows.length
 $('more').hidden=list.length<=limit
 $('results').innerHTML=list.slice(0,limit).map(card).join('')||'<section class="empty">'+
 (rows.length?window.supraT('Aucun album pour ces filtres.','No albums match these filters.'):view==='fr'&&!$('week').value?window.supraT('Aucun classement français disponible. Active une extension pour la France.',"No French chart available. Enable an extension for France."):isChart(view)?'Aucun classement en cache. Actualise les classements.':!Object.keys(state.artists||{}).length?window.supraT('Actualise l’index dans Bibliothèque pour lire les identifiants MusicBrainz de tes artistes.','Refresh your library index to load MusicBrainz IDs for your artists.'):window.supraT('Actualise tes artistes pour charger leurs discographies.','Refresh your artists to load their discographies.'))+'</section>'
 loadArt()
}
async function act(data){
 try{
  await api(scoped('/discover'),data)
  if(['mark','ignore','level'].includes(data.action))await load(true)
  await poll()
 }catch(e){feedback(e.message)}
}
$('views').onclick=e=>{if(e.target.dataset.view)setup(e.target.dataset.view)}
$('artist').onchange=()=>{ $('sync').textContent=$('artist').value?window.supraT('Actualiser cet artiste','Refresh this artist'):window.supraT('Actualiser mes artistes','Refresh my artists');load() }
$('chartSource').onchange=()=>{selectChart();load()}
$('week').onchange=load
for(const id of ['query','period','kind','filter','sort','hidden'])$(id).oninput=()=>render()
$('sync').onclick=()=>act(isChart(view)?{action:'chart'}:{action:'artists',artist:$('artist').value||null})
$('findCovers').onclick=()=>act({action:'artwork',source:$('chartSource').value,week:$('week').value})
$('stop').onclick=()=>act({action:'stop'})
$('auto').onchange=e=>act({action:'auto',enabled:e.target.checked})
$('more').onclick=()=>{limit+=48;render(false)}
document.addEventListener('error',e=>{
 const img=e.target
 if(!img.matches?.('.sleeve img'))return
 if(img.dataset.fallback){
  img.dataset.art=img.dataset.fallback
  delete img.dataset.fallback
  img.loading='eager'
  artObserver.observe(img)
 }else if(img.dataset.art&&!img.dataset.retry){
  img.dataset.retry='1'
  setTimeout(()=>{if(img.isConnected){artQueue.push(img);nextArt()}},1200)
 }else img.remove()
},true)
$('results').onclick=e=>{
 const b=e.target.closest('[data-act]')
 if(!b)return
 const r=rows[+b.closest('[data-i]').dataset.i],action=b.dataset.act
 if(action==='artist')act({action:'ignore',key:r.artistKey,enabled:!r.ignore})
 else act({action:'mark',key:r.mark,gid:action==='later'?r.gid:undefined,value:r.pref===action?null:action})
}
if(window.supraModules?.discovery!==false)api('/api').then(async data=>{token=data.token;await poll();setup(view);setInterval(poll,3500)}).catch(e=>feedback(e.message))
