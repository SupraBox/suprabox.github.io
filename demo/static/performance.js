;(()=>{
 const el=id=>document.getElementById(id)
 const fmt=(n,d=1)=>Number.isFinite(n)?n.toLocaleString(window.supraT('fr-FR','en-US'),{maximumFractionDigits:d}):'—'
 const duration=n=>n==null?'—':n>=1000?fmt(n/1000,2)+' s':fmt(n,1)+' ms'
 const size=n=>n>=2**30?fmt(n/2**30,2)+window.supraT(' Gio',' GiB'):fmt(n/2**20)+window.supraT(' Mio',' MiB')
 const names={
  'GET /demo/art.svg#<id>':window.supraT('Pochettes','Covers'),'GET /collection/tags/<id>':'Tags',
  'GET /listen/stream/<key>':window.supraT('Lecture audio','Audio playback'),'GET /listen/waveform/<key>':window.supraT('Forme d’onde','Waveform'),
  'GET /listen/signal/<key>':window.supraT('Trajet du signal','Signal path'),'GET /listen/lyrics/<key>':window.supraT('Paroles','Lyrics'),'GET /listen/gain/<key>':'ReplayGain',
  'GET /collection/album/<id>':window.supraT('Fiche album','Album details'),'GET /collection':window.supraT('Bibliothèque','Library'),
  'GET /collection/state':window.supraT('État de la bibliothèque','Library status'),'GET /collection/<kind>/<id>':window.supraT('Pochettes et tags','Covers and tags'),
  'GET /listen/<operation>/<key>':window.supraT('Lecture audio','Audio playback'),'GET /api/activity':window.supraT('Activité','Activity'),
  'GET /auth/session':window.supraT('Vérification de session','Session check'),'GET /api':window.supraT('Historique des imports','Import history')
 }
 const node=(parent,tag,text)=>{
  const child=document.createElement(tag)
  child.textContent=text
  parent.append(child)
  return child
 }
 function card(id,value,note,points,limit){
  const box=el(id),svg=box.querySelector('svg')
  box.querySelector('strong').textContent=value
  box.querySelector('p').textContent=note
  const max=Math.max(limit||0,...points.filter(Number.isFinite),.01)
  svg.replaceChildren()
  let path=''
  points.forEach((v,i)=>{
   if(!Number.isFinite(v))return
   const x=2+356*i/Math.max(1,points.length-1),y=62-60*v/max
   path+=(Number.isFinite(points[i-1])?'L':'M')+x+' '+y+'h0.1'
  })
  const line=document.createElementNS(svg.namespaceURI,'path')
  for(const [k,v] of Object.entries({d:path,stroke:'var(--chart)','stroke-width':'2.5','stroke-linecap':'round',fill:'none'}))line.setAttribute(k,v)
  svg.append(line)
 }
 const key='suprabox.performance.baseline.v1'
 let latest,reference
 try{
  const saved=JSON.parse(window.SBDemo.prefs.getItem(key))
  if(saved&&Array.isArray(saved.routes)&&Number.isFinite(saved.p95))reference=saved
 }catch{}
 function delta(current,base){
  if(!Number.isFinite(current)||!Number.isFinite(base)||base<=0)return '—'
  return (current>base?'+':'')+fmt(100*(current/base-1))+' %'
 }
 el('saveRef').onclick=()=>{
  if(!latest?.count)return
  const ref={at:Date.now(),version:latest.version,count:latest.count,p95:latest.p95,
   routes:latest.routes.map(({route,p95,count})=>({route,p95,count}))}
  try{window.SBDemo.prefs.setItem(key,JSON.stringify(ref))}
  catch{el('baseline').textContent=window.supraT('Stockage du navigateur indisponible.','Browser storage unavailable.');return}
  reference=ref
  render(latest)
 }
 el('removeRef').onclick=()=>{
  try{window.SBDemo.prefs.removeItem(key)}catch{return}
  reference=null
  render(latest)
 }
 let runLimit=5,runKey='',runs=[]
 const tr=window.supraT
 el('editionHeading').textContent=tr('Changements d’édition','Release changes')
 el('editionHelp').textContent=tr('Les 100 dernières simulations et applications de tags sont conservées après redémarrage. Déplie une opération pour voir chaque étape.','The last 100 tag previews and applications survive restarts. Expand a run to see its steps.')
 function renderRuns(rows){
  const key=JSON.stringify(rows)+runLimit
  if(key===runKey)return
  runs=rows
  const root=el('editionRuns')
  const opened=new Set([...root.querySelectorAll('details[open]')].map(e=>e.dataset.run))
  root.replaceChildren()
  if(!rows.length)node(root,'p',tr('Aucun changement d’édition mesuré pour le moment.','No release changes recorded yet.'))
  for(const r of rows.slice(0,runLimit)){
   const box=node(root,'details','')
   box.dataset.run=[r.operation,r.phase,r.at].join('-')
   box.open=opened.has(box.dataset.run)
   const head=node(box,'summary','')
   const phase=r.phase==='preview'?tr('Simulation','Preview'):tr('Application','Apply')
   const codec={'retag':'FLAC','retag-opus':'Opus','retag-both':'FLAC + Opus'}[r.kind]
   const title=[r.artist,r.album].filter(Boolean).join(' · ')
   node(head,'span',title||codec)
   node(head,'b',duration(r.total*1000))
   const stamp=new Date(r.at*1000).toLocaleString(tr('fr-FR','en-GB'))
   const count=r.count==null?'':r.changed+'/'+r.count+tr(' fichiers',' files')
   node(head,'small',[phase,codec,count,r.failed?tr('Échec','Failed'):'',stamp].filter(Boolean).join(' · '))
   const peak=Math.max(0,...r.steps.map(s=>s[1]))
   for(const [label,seconds] of r.steps){
    const row=node(box,'div','')
    node(row,'span',window.supraLanguage.message(label))
    node(row,'b',duration(seconds*1000))
    row.style.setProperty('--share',(peak?100*seconds/peak:0)+'%')
   }
  }
  el('moreRuns').hidden=rows.length<=runLimit
  el('moreRuns').textContent=tr('Afficher la suite','Show more')
  runKey=key
 }
 el('moreRuns').onclick=()=>{runLimit+=10;renderRuns(runs)}
 function render(data){
  renderRuns(data.retags||[])
  latest=data
  el('median').textContent=duration(data.median)
  el('p99').textContent=duration(data.p99)
  el('saveRef').disabled=!data.count
  el('removeRef').hidden=!reference
  el('saveRef').textContent=reference?window.supraT('Remplacer la référence','Replace baseline'):window.supraT('Garder comme référence','Keep as baseline')
  el('baseline').textContent=reference?
   window.supraT('Référence ','Baseline ')+reference.version+window.supraT(' du ',' from ')+new Date(reference.at).toLocaleString(window.supraT('fr-FR','en-US'))+' · '+fmt(reference.count)+window.supraT(' requêtes · P95 ',' requests · P95 ')+duration(reference.p95)+window.supraT(' · Écart actuel ',' · Current difference ')+delta(data.p95,reference.p95)+window.supraT('. Comparer à charge similaire.','. Compare under similar load.'):
   window.supraT('Enregistre les P95 dans ce navigateur avant la mise à jour. Reproduis ensuite les mêmes actions pour comparer.','Save P95 values in this browser before updating. Repeat the same actions afterward to compare.')
  const phases={disk:window.supraT('Disque','Disk'),sqlite:'SQLite',jellyfin:'Jellyfin',musicbrainz:'MusicBrainz',ollama:'Ollama'}
  const parts=el('parts')
  parts.replaceChildren()
  for(const r of [...data.routes,{route:window.supraT('En arrière-plan','Background'),parts:data.background}]){
   for(const [kind,v] of Object.entries(r.parts||{})){
    const line=node(parts,'div','')
    node(line,'b',phases[kind]||kind)
    node(line,'span',names[r.route]||r.route)
    node(line,'span',fmt(v.count)+window.supraT(' appels · P95 ',' calls · P95 ')+duration(v.p95))
   }
  }
  if(!parts.children.length)parts.textContent=window.supraT('Aucune opération mesurée dans cette période.','No operations measured in this period.')

  const points=data.points,last=points.at(-1)||{},http=last.http
  const pct=(n,total)=>total>0&&n!=null?fmt(n/total*100)+window.supraT(' % du quota de ',' % of quota of '):null
  const cpu=n=>fmt(n,2)+(n>1?window.supraT(' cœurs',' cores'):window.supraT(' cœur',' core'))
  const quota=(n,total,format)=>n==null?window.supraT('Mesure indisponible','Measurement unavailable'):total>0?pct(n,total)+format(total):window.supraT('Quota non renseigné','No quota set')
  card('cpu',last.cpu==null?'—':cpu(last.cpu),last.cpu==null&&points.length===1?window.supraT('Calcul en cours…','Calculating…'):quota(last.cpu,last.cpuLimit,cpu),points.map(x=>x.cpu),last.cpuLimit)
  card('memory',last.memory==null?'—':size(last.memory),quota(last.memory,last.memoryLimit,size),points.map(x=>x.memory),last.memoryLimit)
  card('occupancy',http?http.active+' / '+http.workers:'—',http?window.supraT('Traitements actifs · ','Active jobs · ')+http.queued+window.supraT(' en attente',' pending'):window.supraT('Mesure indisponible','Measurement unavailable'),points.map(x=>x.http?.active),http?.workers)
  const queues=points.flatMap(x=>x.http?[x.http.queued]:[])
  el('peak').textContent=queues.length?Math.max(...queues):'—'
  el('sampleNote').textContent=window.supraT('Conteneur SupraBox · Échantillons toutes les 5 s sur 15 min maximum. La mémoire inclut le cache de fichiers. Les pics entre deux mesures peuvent passer inaperçus.','SupraBox container · Samples every 5 seconds for up to 15 minutes. Memory includes file cache. Spikes between samples may be missed.')
  el('traffic').textContent=fmt(data.count)+window.supraT(' requêtes sur les 15 dernières minutes, dans la limite des ',' requests in the last 15 minutes, limited to the last ')+fmt(data.limit)+window.supraT(' dernières. Seuil de lenteur de ',' requests. Slow threshold ')+data.threshold+' ms.'
  el('delay').textContent=duration(data.p95)
  el('slow').textContent=fmt(data.slow)
  el('failures').textContent=fmt(data.errors)
  const routes=el('routes')
  routes.replaceChildren()
  if(!data.routes.length)routes.textContent=window.supraT('Aucune requête mesurée pour le moment.','No requests measured yet.')
  else{
   const table=node(routes,'table',''),head=table.createTHead().insertRow()
   for(const title of [window.supraT('Requête','Request'),window.supraT('Appels','Calls'),window.supraT('Médiane','Median'),'P95','P99','Max.',...(reference?[window.supraT('Réf. P95','P95 baseline'),window.supraT('Écart','Difference')]:[]),window.supraT('Lentes','Slow')])node(head,'th',title).scope='col'
   const body=table.createTBody()
   for(const r of data.routes){
    const row=body.insertRow()
    const old=reference?.routes.find(x=>x?.route===r.route)
    const cells=[names[r.route]||r.route,fmt(r.count),duration(r.median),duration(r.p95),duration(r.p99),duration(r.maximum),
     ...(reference?[old?duration(old.p95)+' ('+fmt(old.count)+')':'—',delta(r.p95,old?.p95)]:[]),fmt(r.slow)]
    cells.forEach((value,i)=>node(row,'td',value).dataset.label=head.cells[i].textContent)
    row.firstChild.title=r.route
    if(r.slow)row.lastChild.className='slow'
   }
  }
  el('cacheList').replaceChildren()
  for(const c of data.caches){
   const box=node(el('cacheList'),'div',''),total=c.hits+c.misses
   box.className='cacheItem'
   const labels={covers:window.supraT('Pochettes sur disque','Covers on disk'),health:window.supraT('Santé de la bibliothèque','Library health'),trash_dates:window.supraT('Dates de la corbeille','Trash dates'),
    playlist_inventory:window.supraT('Inventaire des playlists','Playlist inventory'),playlist_model:window.supraT('Suggestions du modèle','Model suggestions'),import_history:window.supraT('Historique des imports','Import history'),edition_opus:window.supraT('Comparaison des éditions','Edition comparison')}
   node(box,'b',labels[c.label]||c.label)
   const bar=node(box,'progress','')
   bar.setAttribute('aria-label',c.label)
   bar.max=total||1
   bar.value=c.hits
   node(box,'span',(total?fmt(100*c.hits/total)+' %':window.supraT('Aucun accès','No access'))+(c.capacity?' · '+fmt(c.used)+' / '+fmt(c.capacity)+window.supraT(' entrées',' entries'):' · '+fmt(total)+window.supraT(' accès',' hits')))
  }
  el('metrics').hidden=false
  el('perfStatus').textContent=window.supraT('Actualisé à ','Updated at ')+new Date().toLocaleTimeString(window.supraT('fr-FR','en-US'))+window.supraT(' · Serveur actif depuis ',' · Server uptime ')+fmt(Math.floor(data.uptime/60))+' min'
 }
 let busy=false,paused=false
 async function refresh(){
  if(paused||busy||document.hidden)return
  busy=true
  try{
   const response=await fetch('/api/performance',{cache:'no-store',signal:AbortSignal.timeout(8000)})
   if(!response.ok){
    if([401,403].includes(response.status))el('metrics').hidden=true
    throw Error()
   }
   const data=await response.json()
   if(!paused)render(data)
  }catch{el('perfStatus').textContent=window.supraT('Mesures indisponibles. Les valeurs affichées peuvent être anciennes.','Measurements unavailable. Values may be outdated.')}
  finally{busy=false}
 }
 el('pausePerf').onclick=()=>{
  paused=!paused
  el('pausePerf').setAttribute('aria-pressed',String(paused))
  el('pausePerf').textContent=paused?window.supraT('Reprendre l’affichage','Resume display'):window.supraT('Suspendre l’affichage','Pause display')
  if(!paused)refresh()
 }
 document.addEventListener('visibilitychange',refresh)
 refresh()
 setInterval(refresh,5000)
})()
