const linkT=(fr,en)=>window.supraT?.(fr,en)??fr
const $=id=>document.getElementById(id)
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const norm=x=>x.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'')
const mb=n=>(n/1e6).toFixed(1)+window.supraT(' Mo'," MB")
const badge=f=>'<em class="codec" data-codec="'+esc(f.toLowerCase())+'">'+esc(f)+'</em>'
function art(a,detail=false){
 const priority=detail?'loading="eager" fetchpriority="high" src':'loading="lazy" fetchpriority="low" data-src'
 return '<div class="art" style="--tone:#'+a.id.slice(0,6)+'"><img decoding="async" alt="" '+priority+'="/demo/art.svg#'+a.cover+'"><i>'+a.formats.map(badge).join('')+'</i></div>'
}
document.addEventListener('error',e=>{if(e.target.tagName==='IMG')e.target.remove()},true)
const dashboardParams=new URLSearchParams(location.search)
let insight=dashboardParams.get('insight')
const insightLabel=dashboardParams.get('label')
const insightNames={genres:'Genre',decades:window.supraT('Décennie',"Decade"),formats:'Format',resolutions:window.supraT('Résolution',"Resolution"),bitrates:window.supraT('Débit Opus',"Opus bitrate")}
let insightIds=null
if(dashboardParams.get('sort')==='added')$('sort').value='added'
let requestedPreview=dashboardParams.get('preview')
dashboardParams.delete('preview')
let requestedAlbum=dashboardParams.get('album')
const tagRequest=dashboardParams.get('tags')
dashboardParams.delete('tags')
dashboardParams.delete('album')
let locate=dashboardParams.get('locate')
const destination=dashboardParams.get('view')
dashboardParams.delete('locate')
dashboardParams.delete('view')
let token,state={},index,filter=dashboardParams.get('filter')==='titles'?7:dashboardParams.get('filter')==='missing'?1:0,current,rev=-1,socialRev=-1,loading=false
// The player hosts the library in an iframe. Only the frame pushes history
// entries. Mirror its address so reloading the player also restores the album.
function syncLibraryView(){
 const dest=new URL(location.pathname,location.origin)
 dest.search=dashboardParams.toString()
 let libraryView=null
 if(visiblePage==='album'&&current){
  dest.searchParams.set('album',current.id)
  libraryView={id:current.id,filter,query:$('query').value,quality:$('quality').value,sort:$('sort').value,y:offsets.overview}
 }
 history.replaceState({...history.state,libraryView},'',dest)
 if(window!==parent)parent.history.replaceState({libraryView},'',dest)
}
window.addEventListener('supra-page-change',syncLibraryView)
if(requestedAlbum){
 syncLibraryView()
 if(initialLibraryView?.id===requestedAlbum){
  filter=initialLibraryView.filter
  for(const key of ['query','quality','sort'])$(key).value=initialLibraryView[key]
 }
}
async function api(url,options){
 const r=await fetch(url,options)
 if(r.status===409){
  const detail=await r.json().catch(()=>({}))
  const t=window.supraT
  if(detail?.conflict==='batch')throw Object.assign(Error(t('Un lot de maintenance est en cours ou attend ta décision.','A maintenance batch is running or awaiting your decision.')),{target:'/demo/maintenance/'})
  if(detail?.conflict==='preview'&&detail.preview){
   const p=detail.preview
   throw Object.assign(Error([t('Copies en attente','Staged files'),p.artist,p.name].filter(Boolean).join(' · ')),{target:'/demo/library/?preview='+encodeURIComponent(p.id)})
  }
  throw Error(t('Opération indisponible. Vérifie le traitement en cours ou recharge la fiche.','Operation unavailable. Check current activity or reload the album.'))
 }
 if(!r.ok)throw Error(r.status===400?await r.text():window.supraT('Requête refusée · ',"Request denied · ")+r.status)
 return options&&url!=='/batch/recode'?null:r.json()
}
function libraryError(err){
 feedback(err.message)
 if(!err.target)return
 const link=document.createElement('a')
 link.href=err.target
 link.textContent=err.target==='/demo/maintenance/'?window.supraT('Voir le lot','View batch'):window.supraT('Voir la préparation','View staged files')
 $('feedback').append(' ',link)
}
const filters=[window.supraT('Tous',"All"),window.supraT('Sans FLAC',"Missing FLAC"),window.supraT('Sans copie d’écoute',"No playback copy"),window.supraT('À vérifier',"Needs review"),window.supraT('Sans gain',"Missing gain"),window.supraT('Éditions à confirmer',"Releases to confirm"),window.supraT('Incertains',"Uncertain"),window.supraT('Titres différents',"Different titles"),window.supraT('Titres génériques',"Generic titles")]
const libraryModules={
 metadata:window.supraModules?.metadata!==false,
 health:window.supraModules?.health!==false,
 organize:window.supraModules?.organize!==false,
 imports:window.supraModules?.imports!==false,
 multiformat:window.supraModules?.multiformat!==false
}
const libraryManagement=Object.values(libraryModules).some(Boolean)
if(!libraryModules.multiformat)document.querySelector('footer')?.setAttribute('hidden','')
const filterModules=[null,'multiformat','multiformat','health','health','metadata','multiformat','metadata','metadata']
const filterAllowed=i=>i===0||libraryModules[filterModules[i]]
const warning=a=>libraryModules.health&&a.evidence?.coverage?.kind!=='editions'&&!!(a.flac&&a.opus&&!a.audioConfirmed&&!a.exact||a.flac&&a.issue&&!a.evidence?.shortOnly)
$('quality').closest('label').hidden=!libraryModules.health
$('correctMany').hidden=!libraryModules.metadata
document.querySelector('#variantsPanel a[href^="/demo/maintenance/"]').hidden=!libraryModules.multiformat
function libraryPreviewAllowed(kind){
 if(!kind)return libraryModules.metadata&&libraryModules.multiformat
 return kind==='opus'?libraryModules.multiformat:kind.startsWith('retag')&&libraryModules.metadata
}
const hints={
 rate:window.supraT('Fréquence d’échantillonnage inférieure à 44,1 kHz.',"Sample rate below 44.1 kHz."),
 bits:window.supraT('Résolution FLAC inférieure à 16 bits.',"FLAC resolution below 16 bits."),
 mono:window.supraT('Un canal. Un enregistrement mono peut être fidèle à l’original.',"One channel. A mono recording can be true to the original.")
}
// Chrome chooses the initial request priority as soon as src is assigned.
// Measure once as a batch, before letting native lazy loading handle the rest.
const coverPriority=new IntersectionObserver(entries=>{
 for(const {target:image,isIntersecting} of entries){
  if(!image.isConnected)continue
  if(isIntersecting){
   image.fetchPriority='high'
   image.loading='eager'
   coverPriority.unobserve(image)
  }
  if(image.dataset.src){
   image.src=image.dataset.src
   image.removeAttribute('data-src')
  }
 }
})
let correctionAlbums=[]
function render(){
 if(!filterAllowed(filter)){filter=0;dashboardParams.delete('filter')}
 if(!libraryModules.health)$('quality').value=''
 const flag=$('quality').value
 hints.low=Object.entries(index.bitrateLimits||{}).map(([codec,limit])=>codec+' < '+limit+' kb/s').join(' · ')
 $('quality').querySelector('[value=low]').title=hints.low
 $('threshold').textContent=hints[flag]||(filter===2?window.supraT('Aucun fichier MP3 ou Opus dans la bibliothèque d’écoute.','No MP3 or Opus file in the playback library.'):'')
 const all=insightIds?index.albums.filter(a=>insightIds.has(a.id)):index.albums,q=norm($('query').value)
 const scoped=all.filter(a=>(!flag||a.flags[flag])&&norm([a.artist,a.album,a.year,...a.formats,...(a.match?.editions||[]).flatMap(e=>[e.artist,e.album,e.year])].join(' ')).includes(q))
 const groupsByFilter=filters.map(()=>[])
 for(const a of scoped){
  const include=[true,!a.flac,!a.opus&&!a.mp3,warning(a),a.missingGain>0,a.match&&!a.evidence?.coverage&&!a.audioConfirmed,!a.evidence?.coverage&&!a.audioConfirmed&&a.flac&&a.opus&&(a.match||!a.exact||a.evidence?.state!=='ok'&&!a.evidence?.shortOnly),a.evidence?.titleMismatches>0,a.genericTitles>0]
  include.forEach((yes,i)=>{if(yes&&filterAllowed(i))groupsByFilter[i].push(a)})
 }
 const list=groupsByFilter[filter]
 const candidates=list.filter(a=>a.flac&&a.opus&&!a.evidence?.coverage)
 $('harmonizeLink').hidden=!libraryModules.metadata||![5,7].includes(filter)||!candidates.length||document.body.dataset.role!=='admin'
 $('harmonizeLink').href='/demo/maintenance/?harmonize=1&albums='+candidates.map(a=>a.id).join(',')
 const mode=$('sort').value
 $('browse').classList.toggle('ranked',mode!=='artist')
 const groups=new Map()
 for(const a of list){
  const key=a.artistGroup||a.artist
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push(a)
 }
 const letters=new Map(),menu=[],sections=[]
 const tile=a=>'<div class="albumTile"><button class="tile" data-album="'+a.id+'">'+art(a)+'<b>'+esc(a.album)+'</b>'+cardStats(a)+'<p>'+(mode==='artist'?esc(a.displayArtist||a.artist)+' · ':'')+esc(a.year||'—')+'</p><p class="technical"'+(libraryModules.health?'':' hidden')+'>'+esc([...a.quality,a.bitrate?'≈ '+a.bitrate+' kb/s':''].filter(Boolean).join(' · ')||a.formats.join(' / '))+'</p>'+(flag?'<p class="flag">'+a.flags[flag]+window.supraT(' fichier(s) concerné(s)</p>'," affected file(s)</p>"):'') +(!a.match&&warning(a)?window.supraT('<span class="error">À vérifier</span>',"<span class=\"error\">Needs review</span>"):'')+'</button>'+(mode==='artist'?'':artistLink(a))+'<div class="playLayer">'+audioButton('play-album',a.id,'play','',window.supraT('Lire l’album ',"Play album ")+a.album+' · '+a.artist)+'</div></div>'
 for(const albums of groups.values()){
  const name=albums[0].displayArtist||albums[0].artist
  const i=sections.length,letter=initial(name)
  if(!letters.has(letter)){
   letters.set(letter,i)
   menu.push('<div class="divider">'+esc(letter)+'</div>')
  }
  menu.push('<button data-artist="'+i+'" title="'+esc(name)+'"><span>'+esc(name)+'</span><em>'+albums.length+'</em></button>')
  sections.push('<section class="artistGroup"><h2>'+artistLink(albums[0])+'</h2><div class="covers">'+albums.map(tile).join('')+'</div></section>')
 }
 correctionAlbums=list.filter(a=>a.flac||a.opus)
 $('filters').innerHTML=(insightIds?window.supraT('<button class="active" id="clearInsight" aria-label="Retirer ce filtre">',"<button class=\"active\" id=\"clearInsight\" aria-label=\"Remove this filter\">")+esc(insightNames[insight]+' · '+insightLabel)+' ×</button>':'')+filters.map((x,i)=>i!==0&&i!==filter&&!groupsByFilter[i].length?'':'<button data-filter="'+i+'" aria-pressed="'+(filter===i)+'" class="'+(filter===i?'active':'')+'">'+x+'</button>').join('')
 $('filters').hidden=!insightIds&&!filter&&!groupsByFilter.slice(1).some(group=>group.length)
 $('selection').textContent=groups.size+window.supraT(' artiste'," artist")+(groups.size>1?'s':'')+' · '+list.length+' album'+(list.length>1?'s':'')
 $('artists').innerHTML=menu.join('')
 $('alphabet').innerHTML=[...letters].map(([letter,i])=>'<button data-artist="'+i+window.supraT('" aria-label="Lettre ',"\" aria-label=\"Letter ")+esc(letter)+'">'+esc(letter)+'</button>').join('')
 coverPriority.disconnect()
 $('grid').innerHTML=(mode!=='artist'&&list.length?'<div class="covers">'+rankAlbums(list,mode).map(tile).join('')+'</div>':sections.join(''))||'<div class="blank">'+(index.time||!libraryManagement?window.supraT('Aucun album dans cette sélection.',"No albums in this selection."):window.supraT('Premier inventaire · lance « Actualiser l’index » pour lire les deux dossiers.',"First scan · select “Refresh index” to read both folders."))+'</div>'
 for(const img of $('grid').querySelectorAll('img[data-src]'))coverPriority.observe(img)
 groupsReady()
}
async function refresh(){
 if(loading)return
 loading=true
 try{
  state=await api('/collection/state')
  const version=state.community?.version||0
  if(rev!==state.revision||version!==socialRev){
   index=await api(locate?'/collection?locate='+encodeURIComponent(locate):'/collection')
   if(Object.hasOwn(insightNames,insight)&&insightLabel){
    insightIds=new Set(await api('/collection/insights/albums?'+new URLSearchParams({insight,label:insightLabel})))
   }
   index.albums.sort((a,b)=>compareArtists(a.displayArtist||a.artist,b.displayArtist||b.artist)||a.year.localeCompare(b.year)||a.album.localeCompare(b.album,'fr'))
   render()
   rev=state.revision
   if(socialRev!==version&&$('social')&&current){
    const id=current.id,updated=await api('/collection/album/'+id)
    if(current.id===id&&$('social')){
     current.community=updated.community
     current.personalPlays=updated.personalPlays
     $('social').outerHTML=communityPanel(current)
     albumStatistics(current)
     for(const track of albumPlaylist)track.plays=playsFor(current,track.files)
     updatePopular()
    }
   }
   socialRev=version
  }
  if(locate){
   const fid=locate
   locate=null
   const tile=index.located&&document.querySelector('.tile[data-album="'+CSS.escape(index.located)+'"]')
   syncLibraryView()
   if(!tile)feedback(window.supraT('Cette piste n’est plus dans la bibliothèque.',"This track is no longer in the library."))
   else{
    tile.focus({preventScroll:true})
    jump(groups.indexOf(tile.closest('.artistGroup')))
    if(destination==='artist')focusPage(tile.closest('.artistGroup')?.querySelector('h2'))
    else{
     await openAlbum(index.located)
     if(destination==='track'){
      const row=$('info').querySelector('[data-file="'+CSS.escape(fid)+'"]')?.closest('.song')
      if(row){
       row.classList.add('locatedSong')
       focusPage(row)
       row.scrollIntoView({block:'center'})
       condenseAlbum()
      }
     }
    }
   }
  }
  if(requestedAlbum){
   const id=requestedAlbum
   requestedAlbum=null
   if(index.albums.some(a=>a.id===id)){
    if(initialLibraryView?.id===id){
     document.querySelector('.tile[data-album="'+CSS.escape(id)+'"]')?.focus({preventScroll:true})
     window.scrollTo(0,initialLibraryView.y)
    }
    await openAlbum(id)
    if(/^[AB]-(FLAC|Opus)$/.test(tagRequest||'')&&(await supraSession)?.user.role==='admin'&&
       visiblePage==='album'&&current.id===id&&$('editTags')){
     $('editTags').dataset.copy=tagRequest
     $('editTags').click()
     delete $('editTags').dataset.copy
    }
   }
   else feedback(window.supraT('Album absent de cet index.',"Album missing from this index."))
  }
  if(requestedPreview&&!libraryPreviewAllowed(state.previewInfo?.kind))requestedPreview=null
  if(requestedPreview){
   const expected=requestedPreview
   requestedPreview=null
   syncLibraryView()
   if(state.preview===expected&&!state.busy){
    try{await preview(expected)}catch(err){libraryError(err)}
   }else feedback(linkT('Cette préparation n’est plus disponible. Vérifie les opérations en cours.','This preview is no longer available. Check current activity.'))
  }
  drawSync(state.community)
  updateWorkflow()
  $('live').textContent=libraryManagement&&state.indexing?window.supraT('Indexation',"Indexing"):libraryManagement&&state.busy?window.supraT('Traitement en cours',"Processing"):index.albums.length+' albums'
  const showActivity=libraryManagement&&(!state.preview||libraryPreviewAllowed(state.previewInfo?.kind))
  $('status').innerHTML=!showActivity?'':(!index.time||index.partial?window.supraT('<div class="notice"><a href="/">Actualiser l’index depuis le tableau de bord →</a></div>',"<div class=\"notice\"><a href=\"/\">Refresh index from dashboard →</a></div>"):'')+(state.indexing?'<div role="status" class="notice">'+esc(window.supraLanguage.message(state.indexing))+'</div>':'')+(state.error?'<div class="notice error">'+esc(window.supraLanguage.message(state.error))+'</div>':'')+((state.message||state.preview)?'<div class="notice"><span>'+esc(pendingTitle())+'</span>'+(state.preview&&!state.busy?window.supraT('<button class="primary" data-preview>Examiner les fichiers</button>',"<button class=\"primary\" data-preview>Review files</button>"):'')+'</div>':'')
 }catch(e){$('live').textContent=window.supraT('Connexion interrompue',"Connection lost");$('status').textContent=e.message}
 finally{loading=false}
}
function show(id,body){
 $(id==='album'?'info':'values').innerHTML=body
 navigate(id)
}
function format(f){
 return [f.codec,f.bits?f.bits+' bits':'',f.rate?(f.rate/1000)+' kHz':'',f.kbps?'≈ '+f.kbps+' kb/s':''].filter(Boolean).join(' · ')
}
function trackLabel(f,multi=true){
 if(!multi)return String(f.n)
 return f.disc+'-'+String(f.n).padStart(2,'0')
}
function copyNote(c){
 const t=window.supraT
 if(c.kind==='partial')return c.shared+' / '+c.expected+t(' pistes présentes. Numéros absents des FLAC et des Opus selon les tags · ',' tracks present. Missing from both formats according to the tags · ')+c.missing.join(', ')
 return t('Deux éditions complètes selon les tags. ','Two complete releases according to the tags. ')+c.shared+'/'+c.shared+
  t(' pistes communes concordantes. ',' shared tracks match. ')+c.extra[0].codec+t(' uniquement · ',' only · ')+
  c.extra.map(f=>f.disc+'-'+String(f.n).padStart(2,'0')+' '+f.title).join(', ')+t('. Harmonisation globale bloquée pour préserver les deux éditions.','. Full alignment is blocked to preserve both releases.')
}
function comparisonGroups(a){
 const groups=new Map()
 for(const f of a.files.slice().sort((x,y)=>x.disc-y.disc||x.n-y.n)){
  const key=f.row||(!f.n?f.id:f.disc+'-'+f.n)
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push(f)
 }
 return [...groups.values()]
}
function evidencePanel(a){
 const t=linkT
 const codecs=[...new Set(a.files.map(f=>f.codec))].sort((x,y)=>Number(y==='FLAC')-Number(x==='FLAC')||x.localeCompare(y))
 if(codecs.length<2)return ''
 const multi=a.files.some(f=>f.disc>1||f.discs>1)
 const clock=s=>Math.floor(Math.round(s)/60)+':'+String(Math.round(s)%60).padStart(2,'0')
 const pos=f=>f.n?trackLabel(f,multi):'—'
 let flagged=0
 const rows=comparisonGroups(a).map(files=>{
  const columns=codecs.map(c=>files.filter(f=>f.codec===c))
  const ref=columns[0].length===1?columns[0][0]:null
  const pair=columns.every(col=>col.length===1)
  const flac=files.filter(f=>f.codec==='FLAC'&&f.root==='archive')
  const opus=files.filter(f=>f.codec==='Opus'&&f.root==='library')
  const info=flac.length===1&&opus.length===1&&(flac[0].audio||opus[0].audio)
  const notes=[]
  if(columns.some(col=>!col.length))notes.push(t('Copie absente','Missing copy'))
  if(columns.some(col=>col.length>1))notes.push(t('Plusieurs copies','Multiple copies'))
  if(pair&&files.some(f=>f.title!==ref.title))notes.push(t('Titre différent','Different title'))
  if(pair&&files.some(f=>pos(f)!==pos(ref)))notes.push(t('Numérotation','Track numbering'))
  const cells=columns.map((col,i)=>{
   const parts=col.map(f=>{
    const delta=ref&&col.length===1?f.seconds-ref.seconds:0
    const diff=Math.abs(delta)>2
    if(diff)notes.push(esc(f.codec)+' '+(delta>0?'+':'−')+Number(Math.abs(delta).toFixed(1))+' s')
    return '<div><strong>'+esc(pos(f)+' · '+f.title)+'</strong><small><b>'+clock(f.seconds)+'</b>'+
     (f.kbps?' · '+esc(f.kbps)+' kb/s':'')+'</small></div>'
   })
   return '<td><span class="compareCodec">'+badge(codecs[i])+'</span>'+ (parts.join('')||'—')+'</td>'
  }).join('')
  const audio=info?(codecs.length>2?'FLAC / Opus · ':'')+esc(window.supraLanguage.message(info.label))+(info.score!=null?' · '+esc(info.score)+' %':''):''
  const alert=notes.length||info&&!info.short&&info.state!=='ok'
  if(alert)flagged++
  return '<tr class="comparisonRow'+(alert?' difference':'')+'">'+cells+'<td>'+
   (notes.length?'<strong>'+notes.join(' · ')+'</strong>':'')+
   (audio?'<small>'+audio+'</small>':!notes.length?t('Même titre et durée à ±2 s','Same title and duration within 2 s'):'')+'</td></tr>'
 })
 const e=a.evidence
 const summary=codecs.join(' / ')
 const pairing=a.match?t('Rapproché','Matched')+' · '+a.match.count+' / '+a.match.total:''
 const notes=[pairing,e?.coverage?esc(copyNote(e.coverage)):'',e&&e.total?t('Empreintes FLAC / Opus concordantes','Matching FLAC / Opus fingerprints')+' · '+e.ok+' / '+e.total:'',
   e&&a.exact?t('Même édition MusicBrainz','Same MusicBrainz release'):'',
   e&&!e.artist&&e.artist!=null?t('Artistes différents','Different artists'):'',
   e&&!e.album&&e.album!=null?t('Albums différents','Different albums'):''].filter(Boolean)
 const formats=codecs.map(codec=>'<span>'+badge(codec)+' × '+a.files.filter(f=>f.codec===codec).length+'</span>').join('')
 return '<details class="albumEvidence"><summary><span class="compareFormats">'+formats+'</span>'+
  (flagged?'<span class="compareCount">'+flagged+t(' à vérifier',' to review')+'</span>':'')+
  '<span class="compareAction">'+t('Comparer','Compare')+'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m5 9 7 7 7-7"/></svg></span></summary>'+
  (notes.length?'<p>'+notes.join(' · ')+'</p>':'')+
  (flagged&&flagged<rows.length?'<label class="compareFilter"><input type="checkbox"> '+t('Afficher uniquement les écarts','Show differences only')+'</label>':'')+
  '<table class="copyCompare" aria-label="'+esc(summary)+'"><thead><tr>'+codecs.map(c=>'<th scope="col">'+badge(c)+'</th>').join('')+
  '<th scope="col">'+t('Comparaison','Comparison')+'</th></tr></thead><tbody>'+rows.join('')+'</tbody></table>'+
  '<p><small>'+(e?t('Empreintes FLAC / Opus sur les 120 premières secondes au maximum. La durée est vérifiée séparément.','FLAC / Opus fingerprints cover up to the first 120 seconds. Duration is checked separately.') :
   t('Comparaison par position, titre et durée, sans vérification acoustique.','Compared by position, title and duration only. Audio not verified.'))+'</small></p></details>'
}
// Keep the track list at the same document coordinates in both layouts.
const albumPage=$('album'),albumHeader=document.querySelector('header')
// The preference is local to this browser and this administrator. A deep link
// may reveal tools temporarily but never changes the saved preference.
const modeButton=$('albumMode')
let modeKey='',maintenance=false
function setAlbumMode(enabled){
 const on=!!modeKey&&enabled
 albumPage.classList.toggle('managing',on)
 modeButton.setAttribute('aria-pressed',String(on))
 modeButton.title=on?linkT('Revenir à l’écoute','Return to listening'):linkT('Afficher les outils de maintenance','Show maintenance tools')
 if($('albumCare'))$('albumCare').hidden=!on
 if($('albumTools'))$('albumTools').hidden=!on
 if($('replaceOpus'))$('replaceOpus').hidden=!on
 if($('albumPlan')){
  const plan=on&&libraryModules.metadata&&!!(current.flac||current.opus)
  $('albumPlan').hidden=!plan
  if(plan)albumPlan(current,$('planFlow'))
 }
 if($('songHeading'))$('songHeading').textContent=on?linkT('Pistes et fichiers','Tracks and files'):linkT('Pistes','Tracks')
 measureAlbum()
}
function setupAlbumMode(user){
 if(!libraryManagement||user.role!=='admin'||!user.id)return
 modeKey='supra.album.maintenance.'+user.id
 modeButton.hidden=false
 const update=on=>{
  maintenance=on
  $('variantsOpen').hidden=!on||!libraryModules.metadata
  if($('variantsOpen').hidden){
   $('variantsPanel').hidden=true
   $('variantsOpen').setAttribute('aria-expanded','false')
  }
  setAlbumMode(on)
  if(!on){
   filter=0
   $('quality').value=''
   dashboardParams.delete('filter')
  }
 }
 update(document.body.dataset.maintenance==='on')
 window.addEventListener('supra-maintenance',event=>{
  update(event.detail)
  if(index){render();syncLibraryView()}
 })
 modeButton.onclick=()=>window.setMaintenanceMode(!albumPage.classList.contains('managing'))
}
function albumSummary(a,rows){
 const count=rows.length
 const seconds=rows.reduce((n,r)=>n+r.s,0)
 const time=seconds>0?Math.floor(seconds/60)+' min '+String(seconds%60).padStart(2,'0')+' s':''
 const tracks=count===1?linkT('1 piste','1 track'):count+linkT(' pistes',' tracks')
 return [esc(a.year),tracks,time].filter(Boolean).join(' · ')
}
let albumHeight=0
function condenseAlbum(){
 if(visiblePage!=='album'||!albumHeight)return
 const bottom=$('info').getBoundingClientRect().top+albumHeight
 const compact=bottom<=albumHeader.getBoundingClientRect().bottom+64
 albumPage.classList.toggle('condensed',compact)
}
function measureAlbum(){
 if(visiblePage!=='album')return
 const top=$('info').querySelector('.albumtop')
 albumPage.classList.remove('condensed')
 albumHeight=top?.getBoundingClientRect().height||0
 albumPage.style.setProperty('--album-height',albumHeight+'px')
 albumPage.style.setProperty('--header-bottom',albumHeader.getBoundingClientRect().height+'px')
 condenseAlbum()
}
const albumObserver=new ResizeObserver(measureAlbum)
albumObserver.observe(albumHeader)
albumObserver.observe(albumPage,{box:'border-box'})
window.addEventListener('scroll',condenseAlbum,{passive:true})
window.addEventListener('popstate',measureAlbum)
let audioEvents
function titleMismatch(files){
 const flac=files.find(x=>x.codec==='FLAC'&&(x.titleMismatchWith||x.titleStyleWith))
 const opus=flac&&files.find(x=>x.codec==='Opus'&&x.id===(flac.titleMismatchWith||flac.titleStyleWith))
 if(!opus)return ''
 return '<details class="titleMismatch"><summary>'+(flac.titleStyleWith?window.supraT('Casse ou ponctuation',"Case or punctuation"):window.supraT('Titres différents',"Different titles"))+'</summary>'+
  '<div><b>FLAC</b> '+esc(flac.title)+'</div><div><b>Opus</b> '+esc(opus.title)+'</div></details>'
}
const audioIcons={
 refresh:'<path d="M20 6v5h-5M4 18v-5h5M4.6 9a8 8 0 0 1 14.8-1L20 11M4 13l.6 3a8 8 0 0 0 14.8-1"/>',
 play:supraPlayPath,
 add:'<path d="M3 5h16M3 11h10M3 17h7m8-4v8m-4-4h8"/>',
 shuffle:'<path d="M3 6h2c5 0 8 12 13 12h3m-3-3 3 3-3 3M3 18h2q2 0 5-4m4-6q2-2 4-2h3m-3-3 3 3-3 3"/>',
 popular:'<path d="M4 13v6M9 5v14m5-10v10m5-16v16"/>'
}
function audioButton(action,key,icon,text,label){
 const svg=icon?'<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+audioIcons[icon]+'</svg>':''
 return '<button type="button" data-'+action+'="'+key+'" class="'+(key==='all'&&icon==='play'?'primary':'')+'" title="'+esc(label)+'" aria-label="'+esc(label)+'">'+svg+text+'</button>'
}
function albumButtons(){
 return window.supraT('<div id="audioActions" role="group" aria-label="Lecture de l’album">',"<div id=\"audioActions\" role=\"group\" aria-label=\"Album playback\">")+
  audioButton('listen','all','play',window.supraT('Lire l’album',"Play album"),window.supraT('Lire l’album',"Play album"))+
  audioButton('add','all','add',window.supraT('Ajouter à la file',"Add to queue"),window.supraT('Ajouter à la file · album entier',"Add to queue · entire album"))+
  audioButton('listen','random','shuffle',window.supraT('Aléatoire',"Shuffle"),window.supraT('Aléatoire · lire l’album dans un ordre aléatoire',"Shuffle · play the album in random order"))+
  audioButton('listen','popular','popular',window.supraT('Populaires',"Popular"),window.supraT('Populaires · lire jusqu’à cinq titres parmi les plus écoutés',"Popular · play up to five of the most played tracks"))+'</div>'
}
function updatePopular(){
 const button=document.querySelector('#audioActions [data-listen=popular]')
 if(!button)return
 const available=albumPlaylist.some(track=>track.plays>0)
 button.disabled=!available
 button.title=available?button.getAttribute('aria-label'):window.supraT('Aucune écoute disponible pour classer les pistes',"No plays available to rank tracks")
}
let albumPlaylist=[]
function albumStatistics(a){
 const rating=$('albumRating'),c=a.community,plays=$('albumPlays')
 plays.hidden=![c?.lb?.plays,c?.lb?.listeners].some(Number.isFinite)
 plays.textContent=plays.hidden?'':'ListenBrainz · '+counters(c.lb)
 const mbEnabled=window.supraModules?.musicbrainz!==false
 rating.hidden=!c||(!rated(c)&&(!mbEnabled||!c.group&&c.identified==null))
 rating.replaceChildren()
 if(!rating.hidden){
  const note=rated(c)?stars(c)+(featured(c)?'':linkT(' · Peu de votes',' · Few votes')):
   !c.identified&&!c.group?linkT('Note indisponible','Rating unavailable'):
   c.ratingChecked&&!c.votes?linkT('MusicBrainz · Aucun vote','MusicBrainz · No votes'):
   linkT('MusicBrainz · Note à actualiser','MusicBrainz · Refresh rating')
  rating.innerHTML=c.group&&mbEnabled?'<a target="_blank" rel="noopener noreferrer" href="https://musicbrainz.org/release-group/'+encodeURIComponent(c.group)+'">'+note+' ↗</a>':note
 }
 meters(a)
 const enabled=window.supraModules?.listenbrainz!==false
 const toggle=$('albumListens')
 toggle.hidden=!$('info').querySelector('.level')
 albumPage.classList.toggle('noListens',!enabled&&toggle.hidden)
 if(toggle.hidden)albumPage.classList.remove('showListens')
 toggle.setAttribute('aria-pressed',String(albumPage.classList.contains('showListens')))
 if($('oneSync'))$('oneSync').hidden=!enabled||window.supraModules?.musicbrainz===false
}
let playRequest=0
function canApplyOpusRelease(a){
 const ev=a.evidence||{}
 return a.opusReference&&a.version&&a.retag&&(!a.positionIssue||a.missingFlacTotal)&&ev.state==='ok'&&ev.ok===a.flac&&a.flac===a.opus
}
async function openAlbum(id,display=true){
 const a=current=await api('/collection/album/'+id)
 const explainedTotal=libraryModules.metadata&&a.missingFlacTotal&&canApplyOpusRelease(a)&&
  window.supraModules?.musicbrainz!==false&&!state.preview&&!state.busy&&a.issue?.includes('Consulte les pistes')
 const playable=[]
 const multidisc=a.files.some(f=>f.disc>1||f.discs>1)
 const rows=albumRows(a)
 const songs=rows.map(({files,f,s,ids,audio,item},row)=>{
  const index=playable.length
  if(item)playable.push(item)
  const controls=audio.length?audioButton('listen',index,'play','',window.supraT('Lire ',"Play ")+f.title)+
   audioButton('add',index,'add','',window.supraT('Ajouter à la file · ',"Add to queue · ")+f.title)+
   (audio.length>1?audioButton('compare',index,'','A/B',window.supraT('A/B · comparer les sources de ',"A/B · compare sources for ")+f.title):''):''
  const heart=audio.length?'<button type="button" data-heart="'+esc(audio[0].id)+'" data-song="'+esc(f.title)+'"></button>':''
  const title=esc((f.n?trackLabel(f,multidisc)+' · ':'')+f.title)
  const audioInfo=files.find(x=>x.audio)?.audio
  const warning=libraryModules.health&&audioInfo&&!audioInfo.short&&audioInfo.state!=='ok'?'<p class="audio '+esc(audioInfo.state)+'">'+esc(window.supraLanguage.message(audioInfo.label))+'</p>':''
  const duration=Math.floor(s/60)+':'+String(s%60).padStart(2,'0')
  const toggle='<button type="button" class="trackToggle" aria-expanded="false" aria-controls="plays-'+row+' files-'+row+window.supraT('" aria-label="Détails · écoutes et fichiers de ',"\" aria-label=\"Details · plays and files for ")+title+window.supraT('">Détails</button>',"\">Details</button>")
  const quality=files.some(x=>x.flags.includes($('quality').value))?'<p class="trackQuality">'+esc($('quality').selectedOptions[0].textContent)+'</p>':''
  return '<div class="song"><div><div class="trackIdentity">'+heart+'<strong>'+title+'</strong><p>'+duration+toggle+'</p></div><div class="trackChecks">'+(libraryModules.metadata?titleMismatch(files):'')+warning+((audioInfo&&!audioInfo.short&&audioInfo.state!=='ok'||files.some(x=>truncatedOpus(a,x)))?files.map(x=>recodeButton(a,x)).join(''):'')+quality+(libraryModules.multiformat&&a.match&&files.length===1?window.supraT('<p class="error">Sans correspondance</p>',"<p class=\"error\">No match</p>"):'')+'</div></div><div class="listenCell" role="group" aria-label="'+linkT('Lecture · ','Playback · ')+esc(f.title)+'">'+controls+'</div><div id="plays-'+row+'" class="meter" data-files="'+esc(files.map(file=>file.id).join(' '))+'" data-recording="'+esc(ids.length===1?ids[0]:'')+'"></div><div class="trackFiles" id="files-'+row+'">'+files.map(x=>'<button class="file '+(x.flags.includes($('quality').value)?'warn':'')+'" data-file="'+x.id+'">'+esc(format(x))+'<span>'+(a.match?window.supraT('Nº ',"No. ")+(x.n?trackLabel(x,multidisc):'—')+' · ':'')+(x.root==='archive'?'Archive':window.supraModules?.jellyfin===false?linkT('Bibliothèque','Library'):'Jellyfin')+' · Tags →</span></button>').join('')+'</div></div>'
 }).join('')
 const comparison=libraryModules.multiformat||libraryModules.metadata?evidencePanel(a):''
 $('info').innerHTML=('<div class="albumtop">'+art(a,true)+'<div><small>'+artistLink(a)+'</small><h2>'+esc(a.album)+'</h2><div id="albumRating" hidden></div><div id="albumPlays" hidden></div><p>'+albumSummary(a,rows)+'</p><div class="sourceSummary">'+(comparison?'':'<p>'+[a.flac&&a.flac+' FLAC',a.opus&&a.opus+' Opus',a.mp3&&a.mp3+' MP3'].filter(Boolean).join(' · ')+'</p>')+(libraryModules.metadata&&!a.audioConfirmed&&a.flac&&a.opus&&!a.exact?'<p class="mid">'+(a.match?window.supraT('Éditions à confirmer',"Releases to confirm"):window.supraT('Rapprochement par nom à vérifier',"Check name-based match"))+'</p>':'')+'</div></div>'+albumButtons()+'</div><div class="albumSpace" aria-hidden="true"></div>'+
 '<div id="albumCare" hidden>'+comparison+
 (libraryModules.multiformat&&a.flac&&a.issue&&!a.files.some(f=>truncatedOpus(a,f))&&!a.evidence?.shortOnly&&!a.audioVersion&&!explainedTotal?'<p class="'+(a.evidence?.coverage?.kind==='editions'?'':'error')+'">'+esc(a.evidence?.coverage?copyNote(a.evidence.coverage):window.supraLanguage.message(a.issue))+'</p>':'')+(libraryModules.health&&a.missingGain?'<p class="error">'+a.missingGain+window.supraT(' Opus sans gain de piste</p>'," Opus tracks without track gain</p>"):'')+
 (a.flac||a.opus?'<div class="careActions">'+(libraryModules.imports&&a.flac?window.supraT('<button id="repairAlbum">Réparer ou remplacer…</button>',"<button id=\"repairAlbum\">Repair or replace…</button>"):'')+(libraryModules.organize?'<a href="/demo/maintenance/?organize='+encodeURIComponent(a.id)+window.supraT('">Réorganiser les dossiers →</a>',"\">Organize folders →</a>"):'')+(libraryModules.metadata&&a.genericTitles?'<span class="mid">'+a.genericTitles+window.supraT(' fichier(s) avec un titre générique</span>'," file(s) with a generic title</span>"):'')+'</div>':'')+
 '<div class="albumRemoval"'+(libraryModules.organize?'':' hidden')+'>'+
 window.supraT('<button type="button" class="danger" id="removeAlbum" aria-label="Supprimer l’album de la collection" title="Supprimer l’album de la collection"><svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M9 6V3h6v3M5 6l1 14a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1l1-14M10 10v7m4-7v7"/></svg>Supprimer l’album de la collection</button></div>',"<button type=\"button\" class=\"danger\" id=\"removeAlbum\" aria-label=\"Remove album from collection\" title=\"Remove album from collection\"><svg aria-hidden=\"true\" width=\"21\" height=\"21\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M3 6h18M9 6V3h6v3M5 6l1 14a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1l1-14M10 10v7m4-7v7\"/></svg>Remove album from collection</button></div>")+'</div>'+
 '<section id="albumPlan" aria-label="'+linkT('Maintenance de l’album','Album maintenance')+'" hidden><div id="planFlow"></div><div id="editionTools">'+
 (libraryModules.metadata&&(a.flac||a.opus)?'<button type="button" id="editTags">'+linkT('Modifier les métadonnées','Edit metadata')+'</button>':'')+
 (a.match&&!a.editionInfo?'<section class="editions">'+a.match.editions.map(e=>'<div>'+badge(e.codec)+' '+esc([e.artist,e.album,e.year].filter(Boolean).join(' · '))+(e.release?' <a target="_blank" rel="noopener noreferrer" href="https://musicbrainz.org/release/'+encodeURIComponent(e.release)+window.supraT('">Édition ↗</a>',"\">Release ↗</a>"):window.supraT(' · Édition inconnue'," · Unknown release"))+'</div>').join('')+'</section>':'')+
 (libraryModules.metadata&&!state.preview&&!state.busy?audioChoice(a):'')+
 '</div></section>'+replacementControls(a)+'<div id="serviceStrip" hidden></div><div class="albumSection"><h3 id="songHeading" tabindex="-1"></h3><button id="albumListens" hidden aria-pressed="false">'+linkT('Écoutes','Plays')+'</button><button data-links="album" data-aid="'+esc(a.id)+'">'+esc(linkT('Liens album','Album links'))+' ↗</button>'+window.supraT('<button data-section="albumDetails">Fichiers et maintenance ↓</button></div>',"<button data-section=\"albumDetails\">Files and maintenance ↓</button></div>")+
 '<p class="meterNote"></p><div class="trackHead"><span>'+linkT('Piste et durée','Track and duration')+'</span><span>'+linkT('Lecture','Playback')+'</span><span>'+linkT('Écoutes et auditeurs','Plays and listeners')+'</span><span>'+linkT('Fichiers','Files')+'</span></div>'+songs+'<div id="albumTools" hidden>'+
 window.supraT('<div class="albumSection"><h3 id="albumDetails" tabindex="-1">Fichiers et maintenance</h3><button data-section="songHeading">Pistes ↑</button></div>',"<div class=\"albumSection\"><h3 id=\"albumDetails\" tabindex=\"-1\">Files and maintenance</h3><button data-section=\"songHeading\">Tracks ↑</button></div>")+
 communityPanel(a)+
 separateControls(a)+
 (libraryModules.multiformat&&a.flac&&!state.preview&&!state.busy&&!a.issue&&!a.replaceOpus?'<div class="actions"><button class="primary" data-run="opus">'+(a.opus?window.supraT('Réencoder',"Re-encode"):window.supraT('Créer',"Create"))+window.supraT(' les Opus · '," Opus files · ")+state.kbps+' kb/s</button></div>':'')+'<div id="albumProgress" role="status"></div></div>')
 if(document.body.dataset.role!=='admin'){
  const files=document.querySelectorAll('#info .file')
  for(const file of files)file.disabled=true
  supraSession.then(session=>{if(session?.user.role==='admin')for(const file of files)file.disabled=false})
 }
 albumPage.classList.add('showListens')
 setAlbumMode(maintenance)
 if(window.supraModules?.musicbrainz===false){
  if($('repairAlbum'))$('repairAlbum').hidden=true
 }
 if(window.supraModules?.listenbrainz===false){
  $('info').querySelector('[data-listen=popular]').hidden=true
 }
 window.bindHearts?.($('info'))
 window.albumLinks?.(a.id)
 if($('repairAlbum'))$('repairAlbum').onclick=()=>window.openRepair({album:a.id})
 bindAudioApproval(a)
 window.dispatchEvent(new Event('supra-album-render'))
 updateWorkflow()
 if(display)navigate('album')
 albumStatistics(a)
 measureAlbum()
 $('audioActions').hidden=!playable.length
 albumPlaylist=playable
 updatePopular()
 audioEvents?.abort()
 audioEvents=new AbortController()
 $('info').addEventListener('click',albumAudio,{signal:audioEvents.signal})
 function albumAudio(e){
  const button=e.target.closest('button')
  if(button?.id==='albumListens'){
   button.setAttribute('aria-pressed',String(albumPage.classList.toggle('showListens')))
   return
  }
  if(button?.matches('.trackToggle')){
   const expanded=button.closest('.song').classList.toggle('showDetails')
   button.setAttribute('aria-expanded',String(expanded))
   return
  }
  const d=button?.dataset
  if(!d)return
  if(d.section){
   const heading=$(d.section)
   heading.focus({preventScroll:true})
   heading.scrollIntoView({block:'start'})
   return
  }
  if(!button.closest('#audioActions,.listenCell'))return
  const key=d.listen??d.add??d.compare
  if(!key)return
  let list=playable.slice()
  if(key==='popular')list=list.filter(t=>t.plays>0).sort((a,b)=>b.plays-a.plays).slice(0,5)
  else if(key==='random'){
   for(let i=list.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1))
    ;[list[i],list[j]]=[list[j],list[i]]
   }
  }else if(key!=='all'){
   if(!/^\d+$/.test(key)||!list[+key])return
   if(d.listen!=null)return playSelection(albumRun(a,list,+key))
   list=[list[+key]]
  }
  playSelection(key==='all'?albumRun(a,list):list,d.add!=null,d.compare!=null)
 }
}
const repairKey='supraSingleRecode'
let repairTicket='',repairStarting=false
function truncatedOpus(album,file){
 const master=album.recode?.[file.id]
 return master&&album.files.find(f=>f.id===master)?.seconds>file.seconds+2
}
function recodeButton(album,file){
 if(!libraryModules.multiformat||document.body.dataset.role!=='admin'||!album.recode?.[file.id])return ''
 const longer=album.files.find(f=>f.id===album.recode[file.id])?.seconds
 const time=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')
 const duration=longer>file.seconds+2?' · '+time(file.seconds)+' → '+time(longer):''
 return '<div class="singleRecode"><button type="button" data-recode="'+esc(file.id)+'"'+
  (repairTicket||repairStarting||state.writeOpus===false?' disabled':'')+'>'+
  linkT('Réencoder cet Opus depuis le FLAC','Re-encode this Opus from FLAC')+duration+'</button>'+
  '<small>'+linkT('Sauvegarde et recalcul du gain de l’album inclus.','Includes backup and album gain recalculation.')+'</small></div>'
}
function recodeBusy(){
 document.querySelectorAll('[data-recode]').forEach(b=>b.disabled=!!repairTicket||repairStarting||state.writeOpus===false)
}
function repairNotice(fid,text,pending){
 if(!fid)return
 for(const root of [$('info'),$('values')]){
  const anchor=root.querySelector('[data-recode="'+CSS.escape(fid)+'"]')?.parentElement||
    root.querySelector('[data-file="'+CSS.escape(fid)+'"]')?.closest('.song')?.querySelector('.trackChecks')
  if(!anchor)continue
  let msg=anchor.querySelector('.recodeProgress')
  if(!msg){
   msg=document.createElement('div')
   msg.className='recodeProgress'
   msg.setAttribute('role','status')
   anchor.append(msg)
  }
  msg.textContent=text
  if(pending)msg.append(document.createElement('progress'))
 }
}
async function followRecode(ticket,fid){
 repairTicket=ticket
 recodeBusy()
 try{sessionStorage.setItem(repairKey,JSON.stringify([ticket,fid]))}catch{}
 for(;;){
  let job
  try{job=await api('/batch?single='+encodeURIComponent(ticket))}
  catch(e){libraryError(e);break}
  if(['simulate','apply'].includes(job.status)){
   repairNotice(fid,window.supraLanguage.message(job.progress)||(job.status==='apply'?
    linkT('Sauvegarde et remplacement…','Backing up and replacing…'):linkT('Vérification du FLAC…','Checking FLAC…')),true)
   await new Promise(resolve=>setTimeout(resolve,1100))
   continue
  }
  try{sessionStorage.removeItem(repairKey)}catch{}
  const ok=job.status==='done'&&job.result==='applied'
  const note=ok?linkT('Opus réencodé · Gain de l’album recalculé','Opus re-encoded · Album gain recalculated'):
   window.supraLanguage.message(job.note)||linkT('Consulte le suivi dans Maintenance.','Check progress in Maintenance.')
  if(ok&&current?.files.some(f=>f.id===fid)){
   if(visiblePage==='album')await openAlbum(current.id,false)
   if(visiblePage==='tags'&&$('values').querySelector('[data-recode="'+CSS.escape(fid)+'"]'))await openTags(fid)
  }
  repairNotice(fid,note,false)
  if(!ok)libraryError(Object.assign(Error(note),{target:'/demo/maintenance/'}))
  break
 }
}
function trackRecode(ticket,fid){
 followRecode(ticket,fid).catch(libraryError).finally(()=>{repairTicket='';recodeBusy()})
}
supraSession.then(session=>{
 if(!libraryModules.multiformat||session?.user?.role!=='admin')return
 try{
  const [ticket,fid]=JSON.parse(sessionStorage.getItem(repairKey)||'[]')
  if(ticket&&fid&&!repairTicket)trackRecode(ticket,fid)
 }catch{}
})
async function openTags(id){
 const f=current.files.find(f=>f.id===id),data=await api('/collection/tags/'+id)
 show('tags','<small>'+esc(format(f))+'</small><h2>'+esc(f.title)+'</h2><p>/'+f.root+'/'+esc(f.rel)+' · '+mb(f.stamp[0])+' · '+f.channels+' canal/canaux</p>'+recodeButton(current,f)+Object.entries(data).map(([k,v])=>'<div class="pair"><b>'+esc(k)+'</b><span>'+esc(v.join('\n'))+'</span></div>').join(''))
}
async function preview(expected=state.preview){
 const p=await api('/collection/preview'),flac=p.kind==='retag',both=p.kind==='retag-both',can=both?state.writeFlac&&state.writeOpus:flac?state.writeFlac:state.writeOpus
 if(!libraryPreviewAllowed(p.kind))return
 if(expected&&expected!==p.id)return feedback(linkT('Cette préparation a changé. Rouvre les fichiers en attente.','This preview changed. Reopen the staged files.'))
 const label=[p.artist,p.name].filter(Boolean).join(' — ')
 const changed=p.items[0].target,tags=flac||both||p.kind==='retag-opus'
 $('reviewBody').innerHTML=window.supraT('<small>VALIDATION · ',"<small>REVIEW · ")+(both?window.supraT('ÉDITION COMMUNE · FLAC ET OPUS',"SHARED RELEASE · FLAC AND OPUS"):flac?window.supraT('TAGS FLAC',"FLAC TAGS"):p.kind==='retag-opus'?window.supraT('TAGS OPUS · AUDIO INCHANGÉ',"OPUS TAGS · AUDIO UNCHANGED"):'OPUS')+'</small><h2>'+esc(label)+'</h2><a target="_blank" rel="noopener noreferrer" href="https://musicbrainz.org/release/'+encodeURIComponent(p.release)+'">Parution MusicBrainz ↗</a><p>'+p.items.length+window.supraT(' fichiers · '," files · ")+mb(p.items.reduce((s,x)=>s+x.size,0))+' · '+(changed?window.supraT('Sauvegarde avant remplacement',"Back up before replacing"):window.supraT('Création dans Jellyfin',"Create in Jellyfin"))+'</p>'+
 (p.replacement?replacementSummary(p.replacement):p.separate?separateSummary(p):'')+
 (tags?window.supraT('<h3>Avant et après · tags uniquement</h3><p>Ouvre un fichier pour vérifier les valeurs actuelles et proposées. L’audio reste inchangé.</p>',"<h3>Before and after · tags only</h3><p>Open a file to compare current and proposed values. Audio stays unchanged.</p>"):'')+
 tagDiff(p.items,row=>row.changes,(row,i,grid)=>'<details><summary>'+(both?badge(row.target.root==='library'?'Opus':'FLAC')+' ':'')+(row.source?.disc?trackLabel(row.source)+' · ':'')+(tags&&row.target?.root?esc('/'+row.target.root+'/'):'')+esc(row.rel)+'</summary><a href="/collection/output/'+p.id+'/'+i+window.supraT('">Télécharger la copie · ',"\">Download copy · ")+mb(row.size)+'</a>'+grid+'</details>')+
 '<div class="actions">'+(can?'<button class="primary" data-plan="'+p.id+'" data-run="publish">'+(tags?window.supraT('Appliquer les tags aux ',"Apply tags to "):changed?window.supraT('Remplacer les ',"Replace "):window.supraT('Publier les ',"Publish "))+(both?window.supraT('FLAC et les Opus',"FLAC and Opus"):flac?'FLAC':'Opus')+'</button>':window.supraT('<p>Destination en lecture seule. Vérifie les droits d’écriture puis recharge la fiche.</p>',"<p>Read-only destination. Check write permissions and reload the album.</p>"))+'<button data-plan="'+p.id+window.supraT('" data-run="cancel">Écarter la préparation</button></div><p role="status" id="reviewStatus"></p>',"\" data-run=\"cancel\">Discard staged files</button></div><p role=\"status\" id=\"reviewStatus\"></p>")
 const publish=$('reviewBody').querySelector('[data-run=publish]')
 const cancel=$('reviewBody').querySelector('[data-run=cancel]')
 if(p.kind==='opus'&&publish){
  publish.dataset.opusReview=''
  publish.textContent=p.items.length===1?(changed?linkT('Sauvegarder et remplacer l’Opus','Back up and replace the Opus file'):linkT('Publier l’Opus','Publish the Opus file')):(changed?linkT('Sauvegarder et remplacer les ','Back up and replace '):linkT('Publier les ','Publish '))+p.items.length+' Opus'
 }
 if(p.batchPending){
  publish?.remove()
  const note=document.createElement('p')
  note.className='notice'
  note.textContent=linkT('Un lot de maintenance bloque la publication. Écarter ces copies libère le lot et conserve les originaux.','A maintenance batch blocks publishing. Discard these copies to unblock the batch and keep the originals.')
  const link=document.createElement('a')
  link.href='/demo/maintenance/'
  link.textContent=linkT('Voir le lot de maintenance','View maintenance batch')
  note.append(' ',link)
  $('reviewBody').querySelector('h2').after(note)
  cancel.textContent=linkT('Écarter les copies de ','Discard staged copies of ')+p.name
 }
 if(publish||p.batchPending)decisionBar(cancel.parentElement,p.items.length+window.supraT(' fichier(s) · ',' file(s) · ')+label)
 const albumSteps=visiblePage==='album'?1:visiblePage==='correct'&&$('correctBody').dataset.album?2:0
 navigate('review')
 history.replaceState({...history.state,albumSteps},'')
 window.scrollTo(0,0)
}
const librarySearch=$('query')
let composingSearch=false
function filterSearch(){
 if(index)restart()
}
librarySearch.addEventListener('compositionstart',()=>{composingSearch=true})
librarySearch.addEventListener('compositionend',()=>{
 composingSearch=false
 filterSearch()
})
librarySearch.oninput=e=>{
 if(!composingSearch&&!e.isComposing)filterSearch()
}
function typeToSearch(e){
 if(visiblePage!=='overview'||$('overview').hidden||document.hidden||e.defaultPrevented||
    e.ctrlKey||e.altKey||e.metaKey||e.isComposing||e.keyCode===229||composingSearch)return
 const target=e.target
 if(target===librarySearch){
  if(e.key==='Escape'){
   e.preventDefault()
   if(librarySearch.value){
    librarySearch.value=''
    librarySearch.dispatchEvent(new Event('input',{bubbles:true}))
   }else librarySearch.blur()
  }
  return
 }
 // A key pressed before the iframe receives focus can originate in the
 // player shell. Never take focus from playback or another document.
 if(window!==parent){
  if(window.frameElement?.inert||parent.document.querySelector('dialog[open]'))return
  if(e.currentTarget===parent.document&&target!==parent.document.body&&target!==parent.document.documentElement)return
 }
 if(e.key!=='Dead'&&!/^[\p{L}\p{N}]$/u.test(e.key))return
 if(target.isContentEditable||target.closest?.('input,textarea,select,[role="textbox"],[role="combobox"],[role="slider"],[role="menu"],[role="listbox"],[role="spinbutton"]'))return
 if(!getSelection().isCollapsed)return
 const overlays='dialog[open],[role="dialog"],[aria-modal="true"],#activityList,.confirm'
 if([...document.querySelectorAll(overlays)].some(node=>node.getClientRects().length))return
 librarySearch.focus({preventScroll:true})
 if(document.activeElement!==librarySearch)return
 const end=librarySearch.value.length
 librarySearch.setSelectionRange(end,end)
 if(e.key==='Dead')return
 e.preventDefault()
 librarySearch.setRangeText(e.key,end,end,'end')
 librarySearch.dispatchEvent(new InputEvent('input',{bubbles:true,data:e.key,inputType:'insertText'}))
}
document.addEventListener('keydown',typeToSearch)
if(window!==parent){
 const attach=()=>parent.document.addEventListener('keydown',typeToSearch)
 attach()
 window.addEventListener('pageshow',attach)
 window.addEventListener('pagehide',()=>parent.document.removeEventListener('keydown',typeToSearch))
}
$('quality').onchange=restart
document.addEventListener('click',async e=>{
 const b=e.target.closest('button')
 if(!b)return
 const d=b.dataset
 try{
  if(d.artist!==undefined){jump(+d.artist)}
  if(b.id==='clearInsight'){
   dashboardParams.delete('insight')
   dashboardParams.delete('label')
   insight=insightIds=null
   syncLibraryView()
   restart()
   return
  }
  if(d.filter!==undefined){filter=+d.filter;restart()}
  if(d.playAlbum){
   const request=++playRequest
   b.disabled=true
   try{
    const a=await api('/collection/album/'+d.playAlbum)
    if(request===playRequest&&visiblePage==='overview')playSelection(albumRun(a,albumRows(a).map(r=>r.item).filter(Boolean)))
   }finally{b.disabled=false}
   return
  }
  if(d.album)await openAlbum(d.album)
  if(d.file)await openTags(d.file)
  if(libraryModules.multiformat&&d.recode){
   const album=current
   if(b.disabled||repairTicket||repairStarting)return
   repairStarting=true
   recodeBusy()
   try{
    const job=await api('/batch/recode',{method:'POST',headers:{'Content-Type':'application/json','X-SupraBox':token},body:JSON.stringify({ids:[album.id],ops:['encode'],singleOpus:d.recode,confirmSingle:d.recode,version:album.version})})
    trackRecode(job.id,d.recode)
   }finally{repairStarting=false;recodeBusy()}
   return
  }
  if(d.preview!==undefined&&!workflowBusy)await preview()
  if(d.run){
   if(['publish','cancel'].includes(d.run)&&state.preview!==d.plan)return feedback(linkT('La préparation a changé.','The staged files have changed.'))
   const id=['publish','cancel'].includes(d.run)?d.plan:['retag','retag-opus','retag-both','opus'].includes(d.run)?current.id:'all'
   await runWorkflow(b,d.run,id)
  }
 }catch(err){libraryError(err)}
})
// The sidebar and the alphabet address the same filtered artist sections.
const initial=name=>Array.from(norm(name.trim()).toUpperCase())[0]?.match(/\p{L}/u)?.[0]||'#'
const collator=new Intl.Collator('fr',{numeric:true})
function compareArtists(a,b){
 const x=initial(a),y=initial(b)
 return (x===y?0:x==='#'?-1:y==='#'?1:collator.compare(x,y))||collator.compare(a,b)
}
let groups=[],buttons=[],letters=[],active=-1,frame=0,hideTimer,topGap=0
let lastY=0,lastTime=0
function measure(){
 if(visiblePage!=='overview')return
 const headerHeight=Math.ceil(document.querySelector('header').getBoundingClientRect().height)
 $('libraryTools').style.top=headerHeight+'px'
 topGap=headerHeight+Math.ceil($('libraryTools').getBoundingClientRect().height)+14
 $('overview').style.setProperty('--top-gap',topGap+'px')
}
function groupsReady(){
 groups=[...document.querySelectorAll('.artistGroup')]
 buttons=[...$('artists').querySelectorAll('button')]
 letters=[...$('alphabet').children]
 active=-1
 $('initial').hidden=true
 measure()
 syncArtist()
}
function restart(){
 const pinned=$('libraryTools').getBoundingClientRect().top<=document.querySelector('header').getBoundingClientRect().bottom+1
 render()
 if(pinned)window.scrollBy(0,$('browse').getBoundingClientRect().top-topGap)
 $('artists').scrollTop=0
 $('alphabet').scrollTop=0
 syncArtist()
}
function reveal(button){
 if(!button)return
 const box=button.parentElement
 if(!box.clientHeight)return
 const item=button.getBoundingClientRect(),bounds=box.getBoundingClientRect()
 if(item.top<bounds.top||item.bottom>bounds.bottom)
  box.scrollTop+=item.top-bounds.top-(bounds.height-item.height)/2
}
function jump(i){
 if(!groups[i])return
 window.scrollBy(0,groups[i].getBoundingClientRect().top-topGap)
 syncArtist()
}
function syncArtist(){
 frame=0
 if(visiblePage!=='overview'||!groups.length)return
 let lo=0,hi=groups.length
 const line=topGap+Math.min(80,innerHeight*.09)
 while(lo+1<hi){
  const mid=(lo+hi)>>1
  if(groups[mid].getBoundingClientRect().top<=line)lo=mid
  else hi=mid
 }
 if(lo!==active){
  buttons[active]?.classList.remove('active')
  buttons[active]?.removeAttribute('aria-current')
  active=lo
  buttons[lo].classList.add('active')
  buttons[lo].setAttribute('aria-current','location')
  let letter
  for(const b of letters){
   b.removeAttribute('aria-current')
   if(+b.dataset.artist<=lo)letter=b
  }
  letter?.setAttribute('aria-current','location')
  $('initial').textContent=letter?.textContent||''
  reveal(buttons[lo])
  reveal(letter)
 }
}
function flash(){
 $('initial').hidden=false
 clearTimeout(hideTimer)
 hideTimer=setTimeout(()=>$('initial').hidden=true,1000)
}
window.addEventListener('popstate',()=>{
 if(visiblePage!=='overview')return
 lastY=scrollY
 $('initial').hidden=true
 measure()
 syncArtist()
 reveal(buttons[active])
})
window.addEventListener('scroll',()=>{
 if(visiblePage!=='overview')return
 if(!frame)frame=requestAnimationFrame(syncArtist)
 const now=performance.now(),distance=Math.abs(scrollY-lastY)
 if(distance&&groups.length&&$('browse').getBoundingClientRect().top<innerHeight&&
    (distance>120||distance>Math.max(14,(now-lastTime)*.95)||!$('initial').hidden))flash()
 lastTime=now
 lastY=scrollY
},{passive:true})
const layoutObserver=new ResizeObserver(()=>{
 measure()
 syncArtist()
 if(visiblePage==='overview'){
  reveal(buttons[active])
  reveal($('alphabet').querySelector('[aria-current]'))
 }
})
layoutObserver.observe($('libraryTools'))
layoutObserver.observe(document.querySelector('header'))
const rail=$('alphabet')
function scrub(e){
 const rows=letters.length
 if(!rows)return
 const button=letters.find(b=>b.getBoundingClientRect().bottom>e.clientY)||letters.at(-1)
 jump(+button.dataset.artist)
 flash()
}
// Touch scrubbing already jumped on pointerdown. The rail can move beneath
// the finger as the header sticks, so ignore the synthetic click that follows.
rail.addEventListener('click',e=>{
 if(e.detail && (e.pointerType==='touch'||e.pointerType==='pen'||e.sourceCapabilities?.firesTouchEvents))
  e.stopPropagation()
})
rail.addEventListener('pointerdown',e=>{
 if(e.pointerType==='mouse')return
 rail.setPointerCapture(e.pointerId)
 const target=e.target.closest('button[data-artist]')
 if(target){jump(+target.dataset.artist);flash()}
 else scrub(e)
})
rail.addEventListener('pointermove',e=>{
 if(rail.hasPointerCapture(e.pointerId))scrub(e)
})

window.addEventListener('supra-ready',async()=>{
 const session=await supraSession
 if(!session)return
 token=session.csrf
 setupAlbumMode(session.user)
 if(session.user.role!=='admin'){filter=0;$('quality').value=''}
 if(window.supraModules?.musicbrainz===false){
  document.body.classList.add('withoutMB')
  new MutationObserver(()=>{
   if($('corrOnline'))$('corrOnline').checked=false
  }).observe($('correctBody'),{childList:true})
 }
 refresh()
 setInterval(()=>{if(!document.hidden)refresh()},2500)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()})
},{once:true})

// Fetch the private list only when opened. Never put personal tracks in the shared index.
;(()=>{
 const open=$('likedOpen'),panel=$('likedPanel'),status=$('likedStatus'),rows=$('likedTracks')
 const actions=$('likedActions'),issues=$('likedIssues')
 const t=linkT
 let generation=0,tracks=[],result
 open.innerHTML='<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="currentColor"><path d="M12 21C9 18 2 14 2 8a5.5 5.5 0 0 1 10-3 5.5 5.5 0 0 1 10 3c0 6-7 10-10 13Z"/></svg>'+t('Mes titres favoris','My favorite tracks')
 rows.addEventListener('error',e=>{if(e.target.tagName==='IMG')e.target.remove()},true)
 function likedRow(item,i){
  const album=[item.artist,item.album].filter(Boolean).join(' · ')
  const name=[item.title,album].filter(Boolean).join(' · ')
  const id=item.cover||item.files?.[0]?.id
  const image=id?'<img loading="lazy" alt="" src="/demo/art.svg#'+encodeURIComponent(id)+'">':''
  const inlineAlbum=item.album?'<span class="likedAlbumInline">'+esc((item.artist?' · ':'')+item.album)+'</span>':''
  const info='<span class="likedArt">'+image+'</span><span><strong>'+esc(item.title)+'</strong><small>'+esc(item.artist||'')+inlineAlbum+'</small></span><span class="likedAlbumName">'+esc(item.album||'')+'</span>'
  const label=esc(t('Ouvrir l’album · ','Open album · ')+name)
  const link=id?'<a class="likedInfo" href="/demo/library/?locate='+encodeURIComponent(id)+'&amp;view=album" title="'+label+'" aria-label="'+label+'">'+info+'</a>':'<div class="likedInfo">'+info+'</div>'
  return '<div class="likedRow">'+link+audioButton('liked',i,'play','',t('Lire ','Play ')+name)+
   audioButton('queue',i,'add','',t('Ajouter à la file · ','Add to queue · ')+name)+'</div>'
 }
 function renderLikes(){
  const count=tracks.length
  const label=count===1?t('titre','track'):t('titres','tracks')
  const origin=result.status==='jellyfin'?'Jellyfin':result.status==='offline'?t('Jellyfin indisponible · dernier état connu','Jellyfin unavailable · last known state'):'SupraBox'
  status.textContent=origin+' · '+count+' '+label+(!count?t(' · Ajoute un cœur depuis une piste ou le lecteur.',' · Tap a heart on a track or in the player.'):'')
  actions.innerHTML=(count?audioButton('liked','all','play',t('Tout écouter','Play all'),t('Lire tous les favoris','Play all favorites'))+
   audioButton('liked','shuffle','shuffle',t('Aléatoire','Shuffle'),t('Mélanger les favoris','Shuffle favorites')):'')+
   audioButton('liked','refresh','refresh',count?'':t('Actualiser','Refresh'),t('Actualiser les favoris','Refresh favorites'))
  rows.innerHTML=tracks.map(likedRow).join('')
  issues.innerHTML=result.excluded?'<details><summary>'+t('Hors file de lecture','Not queued')+' · '+result.excluded+'</summary><p>'+t('Correspondance à vérifier ou fichier indisponible.','Check the match or file availability.')+'</p>'+result.conflicts.map(x=>'<p>'+esc(x.artist+' · '+x.title)+'</p>').join('')+'</details>':''
 }
 async function loadLikes(){
  const seq=++generation
  const focus=document.activeElement,scroll=rows.scrollTop
  const focused=panel.contains(focus)?focus.closest('button,a'):null
  const previous=focused?.closest('.likedRow')
  const id=previous&&tracks[[...rows.children].indexOf(previous)]?.files?.[0]?.id
  tracks=[]
  for(const node of [actions,rows,issues])node.replaceChildren()
  status.textContent=t('Chargement des favoris…','Loading favorites…')
  try{
   const data=await api('/api/listens/favorites')
   if(seq!==generation)return
   result=data
   tracks=data.tracks
   renderLikes()
   rows.scrollTop=scroll
  }catch{
   if(seq!==generation)return
   status.textContent=t('Favoris indisponibles.','Favorites unavailable.')
   actions.innerHTML='<button type="button" data-liked="refresh">'+t('Réessayer','Retry')+'</button>'
  }
  if(focused&&document.activeElement===document.body&&visiblePage==='overview'){
   const index=id?tracks.findIndex(item=>item.files?.[0]?.id===id):-1
   const selector=focused.matches('a')?'a':focused.hasAttribute('data-queue')?'[data-queue]':'[data-liked]'
   const target=rows.children[index]?.querySelector(selector)||actions.querySelector('[data-liked="refresh"]')
   target?.focus({preventScroll:true})
  }
 }
 panel.onkeydown=e=>{
  if(e.key==='Escape'){
   e.preventDefault()
   open.click()
   open.focus()
  }
 }
 open.onclick=()=>{
  panel.hidden=!panel.hidden
  open.setAttribute('aria-expanded',String(!panel.hidden))
  if(panel.hidden){generation++;tracks=[];result=null;rows.replaceChildren();issues.replaceChildren()}
  else loadLikes()
 }
 panel.onclick=e=>{
  const d=e.target.closest('button')?.dataset
  if(!d)return
  if(d.liked==='refresh')return loadLikes()
  if(d.queue!==undefined)return playSelection([tracks[+d.queue]],true)
  if(d.liked===undefined)return
  const list=tracks.slice()
  if(d.liked==='shuffle'){
   for(let i=list.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1))
    ;[list[i],list[j]]=[list[j],list[i]]
   }
  }else if(d.liked!=='all')return playSelection([tracks[+d.liked]])
  playSelection(list)
 }
 window.addEventListener('supra-heart',()=>{if(!panel.hidden)loadLikes()})
})()

// Use the same single-album batch and report as Maintenance. Never infer
// write permission, a track subset or a reversible operation from the index.
function albumPlan(a,box){
 if(box.dataset.ready){box.resumePlan?.();return}
 box.dataset.ready='1'
 const t=linkT,variants=a.editionInfo?.variants||[],ev=a.evidence||{}
 const ref=variants.filter(v=>v.codec==='FLAC'&&v.root==='archive')
 const duplicate=variants.some(v=>v.remasterHint||v.issues?.includes('duplicate'))||ref.length>1
 const conflict=duplicate||a.editionInfo?.conflicts?.length||a.editionInfo?.distinctReleases
 const verified=a.flac&&a.flac===a.opus&&ev.state==='ok'&&ev.ok===a.flac&&!a.audioConfirmed
 const numbering=verified&&a.positionIssue&&a.match&&a.audioVersion&&!duplicate
 const sameTagsDiffer=a.exact&&!a.match&&(ev.titleMismatches||ev.titleStyles||ev.album===false)
 const align=verified&&!conflict&&!a.positionIssue&&!a.issue&&(a.match&&a.audioVersion||sameTagsDiffer)
 const fromOpus=canApplyOpusRelease(a)
 let op=fromOpus?'retag':numbering?'numbering':'harmonize'
 const active=()=>current===a&&box.isConnected&&!box.parentElement.hidden&&maintenance&&modeKey
 const action=(id,label,primary=false)=>'<button type="button" data-plan-action="'+id+'" class="'+(primary?'primary':'')+'">'+label+'</button>'
 const history='<a href="/demo/maintenance/">'+t('Suivi et historique','Activity and history')+' →</a>'
 const translated=value=>value?esc(window.supraLanguage.message(value)):''
 let busy=false,timer,jobId,renumber=false,follow=false
 const edit=$('editTags'),tools=$('editionTools')
 function view(step,title,note,body='',buttons=''){
  if(edit)tools.prepend(edit)
  tools.hidden=true
  const steps=[t('Vérifier','Check'),t('Simuler','Preview'),t('Appliquer','Apply'),t('Bilan','Result')]
  box.innerHTML='<div class="planSteps">'+steps.map((s,i)=>'<span '+(i===step?'aria-current="step"':'')+'>'+(i+1)+' · '+s+'</span>').join('')+'</div>'+
   '<h3 tabindex="-1">'+esc(title)+'</h3><p role="status">'+note+'</p>'+body+'<div class="planActions">'+buttons+'</div>'
  if(follow){
   box.querySelector('h3').focus({preventScroll:true})
   box.parentElement.scrollIntoView({block:'start'})
  }
 }
 const mbEnabled=window.supraModules?.musicbrainz!==false
 const targets=[['retag','FLAC',a.retag],['retag-opus','Opus',a.retagOpus],
  ['retag-both',t('FLAC et Opus','FLAC and Opus'),a.retag&&a.retagOpus&&!a.positionIssue&&a.flac===a.opus]].filter(x=>x[2])
 const reference=codec=>{
  const ids=new Set(a.files.filter(f=>f.codec===codec).map(f=>f.release))
  return ids.size===1?[...ids][0]:null
 }
 const paired=verified&&!duplicate&&!a.positionIssue&&(a.audioVersion||a.exact)
 const flacRef=paired&&reference('FLAC'),opusRef=paired&&reference('Opus')
 const batchForward=!fromOpus&&(align||sameTagsDiffer&&flacRef&&!a.issue||a.match&&a.audioVersion&&!a.audioConfirmed&&!a.positionIssue&&!duplicate&&flacRef)
 let expectedTags=null
 function fieldSummary(rows){
  const counts=new Map()
  for(const row of rows)for(const [field,[before,after]] of Object.entries(row.changes||{})){
   if(JSON.stringify(before)!==JSON.stringify(after))counts.set(field,(counts.get(field)||0)+1)
  }
  if(!counts.size)return ''
  return '<details class="planFields"><summary>'+t('Champs modifiés','Changed fields')+' · '+counts.size+'</summary>'+
   [...counts].map(([key,n])=>'<span>'+esc(key)+' × '+n+'</span>').join('')+'</details>'
 }
 function overview(){
  const target=fromOpus?variants.find(v=>v.codec==='Opus'&&v.release===a.opusReference):ref.length===1?ref[0]:null
  const label=target?[...(target.labels||[]),...(target.years||[])].filter(Boolean).join(' · ')||a.album:a.album
  const formats=variants.length?variants.map(v=>[v.codec,v.root,v.count]):[['FLAC','archive',a.flac],['Opus','library',a.opus],['MP3','library',a.mp3]].filter(v=>v[2])
  const paths=[...new Set(a.files.filter(f=>f.rel).map(f=>'/'+f.root+'/'+f.rel.slice(0,f.rel.lastIndexOf('/')+1)))]
  const folders=paths.length?'<details><summary>'+t('Emplacements','Locations')+'</summary>'+paths.map(path=>'<div>'+esc(path)+'</div>').join('')+'</details>':''
  const meta='<div class="planSources"><div><small>'+t('Édition de référence','Reference release')+'</small><b>'+
   (target?.release&&!duplicate?esc(target.codec)+' · '+esc(label):t('À vérifier','Needs review'))+'</b>'+
   (target?.release?'<details><summary>MusicBrainz</summary>'+esc(target.release)+'</details>':'')+folders+'</div><div>'+
   formats.map(([codec,root,n])=>'<div class="planFormat">'+badge(codec)+' '+esc(root==='archive'?t('Archives','Archive'):root==='library'?t('Bibliothèque','Library'):root)+'<b>'+esc(n)+'</b></div>').join('')+'</div></div>'
  let title=t('Examiner les métadonnées','Review metadata'),note=t('Vérifie les champs et les titres avant toute modification.','Check fields and titles before making changes.'),cta='',labelCTA=''
  if(fromOpus){
   title=t('Édition identifiée sur les Opus','Release identified on Opus files')
   note=ev.ok+'/'+a.flac+t(' pistes concordantes. Vérifie les tags MusicBrainz proposés avant de les appliquer aux FLAC. Le son et les Opus restent inchangés.',' tracks matched. Review the proposed MusicBrainz tags before applying them to FLAC files. Audio and Opus files stay unchanged.')
   if(a.missingFlacTotal)note+=t(' Numérotation continue. Le total manquant sera renseigné sur les FLAC.',' Numbering is continuous. Missing FLAC track totals will be filled in.')
   if(window.supraModules?.musicbrainz===false)note=t('Active MusicBrainz pour préparer les tags FLAC.','Enable MusicBrainz to preview FLAC tags.')
   else if(state.preview||state.busy)note=t('Termine ou écarte la préparation en cours.','Finish or discard the current preview.')
   else{
    cta='simulate'
    labelCTA=t('Appliquer l’édition Opus aux FLAC','Apply the Opus release to FLAC files')
   }
  }else if(numbering||align){
   title=numbering?t('Découpage différent','Different disc layout'):ev.titleMismatches?t('Titres divergents','Title differences')+' · '+ev.titleMismatches:t('Harmoniser les tags','Align tags')
   note=numbering?t('Comparer les positions Opus aux disques FLAC. La renumérotation devra être approuvée.','Compare Opus positions with FLAC discs. Renumbering requires approval.'):t('Les tags FLAC servent de référence pour tous les Opus. D’autres champs peuvent changer en plus des titres.','FLAC tags are the reference for all Opus tracks. Fields other than titles may change.')
   cta='simulate'
   labelCTA=numbering?t('Simuler la numérotation','Preview numbering'):t('Appliquer l’édition FLAC aux Opus','Apply the FLAC release to Opus files')
  }else if(ev.coverage&&!duplicate){
   title=ev.coverage.kind==='partial'?t('Sélection partielle','Partial selection'):t('Deux éditions complètes','Two complete releases')
   note=esc(copyNote(ev.coverage))
  }else if(conflict||a.match||a.positionIssue){
   note=t('Vérifie les identifiants, les formats et les positions avant de choisir une édition.','Check identifiers, formats and positions before choosing a release.')
   title=t('Éditions à vérifier','Review releases')
  }else if(libraryModules.imports&&a.editionInfo?.incomplete&&a.flac&&window.supraModules?.musicbrainz!==false){
   title=t('Pistes manquantes','Missing tracks')
   note=t('Compare une autre source avant de compléter cet album.','Compare another source before completing this album.')
   cta='repair';labelCTA=t('Comparer une source','Compare a source')
  }else if(!a.flac&&!a.opus){
   title=t('Écoute uniquement','Playback only')
   note=t('Aucune copie FLAC ou Opus modifiable dans cette fiche.','No editable FLAC or Opus copy on this page.')
   cta=''
  }
  view(0,title,note,meta,cta?action(cta,labelCTA,true):'')
  tools.hidden=false
  if(conflict||a.match||a.positionIssue){
   tools.dataset.compare='true'
   if($('albumVariants'))$('albumVariants').open=true
  }
  if(cta==='simulate')tools.dataset.preview=op
  const menu=box.querySelector('.planActions')
  const available=!state.preview&&!state.busy
  const forwardLabel=batchForward?t('Appliquer l’édition FLAC aux Opus','Apply the FLAC release to Opus files'):t('Actualiser les Opus via MusicBrainz (identifiant FLAC)','Refresh Opus via MusicBrainz (FLAC release ID)')
  if(available&&!align&&!numbering&&batchForward)menu.insertAdjacentHTML('beforeend',action('forward',forwardLabel))
  if(available&&mbEnabled&&targets.length){
   if(!batchForward&&a.retagOpus&&flacRef)menu.insertAdjacentHTML('beforeend',action('referenceFlac',forwardLabel))
   if(!fromOpus&&flacRef&&a.retag&&opusRef)menu.insertAdjacentHTML('beforeend',action('referenceOpus',t('Appliquer l’édition Opus aux FLAC','Apply the Opus release to FLAC files')))
   menu.insertAdjacentHTML('beforeend',action('search',t('Rechercher une édition MusicBrainz','Search MusicBrainz releases')))
  }
  tools.classList.toggle('hasForward',!!batchForward)
  if(edit){
   edit.textContent=t('Modifier manuellement','Edit manually')
   edit.classList.toggle('primary',!menu.childElementCount)
   box.querySelector('.planActions').append(edit)
  }
 }
 function search(){
  view(0,t('Rechercher une édition MusicBrainz','Search MusicBrainz releases'),
   t('Choisis les fichiers à modifier et compare les pistes avant la simulation.','Choose the files to edit and compare tracks before previewing.'),
   '<form class="planQuery"><label>'+t('Cible','Target')+'<select>'+targets.map(([key,label])=>'<option value="'+key+'">'+label+'</option>').join('')+'</select></label>'+
   '<label>'+t('Album ou identifiant MusicBrainz','Album or MusicBrainz ID')+'<input maxlength="180" value="'+esc(a.album)+'"></label>'+territoryControl()+'<button>'+t('Rechercher','Search')+'</button></form><div class="planResults"></div>',
   action('overview',t('Retour','Back')))
  follow=false
  const form=box.querySelector('form'),target=form.querySelector('select'),input=form.querySelector('input')
  const region=form.querySelector('.releaseRegion select')
  const results=box.querySelector('.planResults'),note=box.querySelector('[role=status]')
  let seq=0,term='',selected=null
  function compare(){
   results.innerHTML=comparisonTable(selected,target.value)
   const use=results.querySelector('[data-use]')
   use.textContent=t('Simuler sur ','Preview on ')+target.selectedOptions[0].text
   use.onclick=()=>run('chosen',selected.id)
  }
  async function lookup(release='',offset=0){
   const n=++seq
   selected=null
   results.innerHTML='<progress></progress>'
   note.textContent=t('Consultation de MusicBrainz…','Checking MusicBrainz…')
   try{
    const params=releaseParams(release,term,offset,region)
    const r=await api('/collection/editions/album/'+a.id+'?'+params)
    if(n!==seq||!form.isConnected)return
    if(release){
     if(r.id!==release)throw Error(t('Édition inattendue.','Unexpected release.'))
     selected=r
     note.textContent=t('Aucun fichier modifié.','No files changed.')
     compare()
    }else{
     note.textContent=!r.total?noReleases(region):r.total===1?t('1 édition trouvée','1 release found'):r.total+t(' éditions trouvées',' releases found')
     results.innerHTML=r.rows.map(x=>'<article>'+describeEdition(x)+'<button type="button" data-compare-release="'+esc(x.id)+'">'+t('Comparer','Compare')+'</button></article>').join('')+
      (offset?'<button data-offset="'+Math.max(0,offset-50)+'">'+t('Précédentes','Previous')+'</button>':'')+
      (offset+r.rows.length<r.total&&r.rows.length?'<button data-offset="'+(offset+r.rows.length)+'">'+t('Suivantes','Next')+'</button>':'')
    }
    results.scrollTop=0
   }catch(err){
    if(n===seq){results.replaceChildren();note.textContent=err.message}
   }
  }
  results.onclick=e=>{
   const d=e.target.closest('button')?.dataset
   if(d?.compareRelease)lookup(d.compareRelease)
   if(d?.offset)lookup('',Number(d.offset))
  }
  region.onchange=()=>{if(input.value.trim()===(a.album||'')&&!term)lookup();else form.requestSubmit()}
  target.onchange=()=>{if(selected)compare()}
  input.oninput=()=>{seq++;selected=null;results.replaceChildren();note.textContent=''}
  form.onsubmit=e=>{
   e.preventDefault()
   term=input.value.trim()
   const id=term.match(/^(?:https:\/\/musicbrainz\.org\/release\/)?([0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})\/?$/i)
   lookup(id?id[1].toLowerCase():'')
  }
  lookup()
 }
 box.startTags=(cmd,release)=>{
  if(cmd.startsWith('retag'))expectedTags={kind:cmd,release}
  const format=targets.find(x=>x[0]===expectedTags?.kind)?.[1]||'FLAC'
  follow=true
  view(cmd.startsWith('retag')?1:2,cmd.startsWith('retag')?t('Simulation · ','Preview · ')+format:
   cmd==='publish'?t('Application · ','Applying · ')+format:t('Annulation','Discarding preview'),'')
  follow=false
  return box.querySelector('[role=status]')
 }
 box.reviewTags=async id=>{
  const p=await api('/collection/preview')
  if(current!==a||!box.isConnected)return
  const both=p.kind==='retag-both',flac=both||p.kind==='retag',opus=both||p.kind==='retag-opus'
  const format=targets.find(x=>x[0]===p.kind)?.[1]
  const files=a.files.filter(f=>flac&&f.root==='archive'&&f.codec==='FLAC'||opus&&f.root==='library'&&f.codec==='Opus')
  const remaining=new Set(files.map(f=>f.id))
  if(!id||p.id!==id||id!==state.preview||p.album!==a.id||!format||!p.release||
   expectedTags&&(expectedTags.kind!==p.kind||expectedTags.release!==p.release)||
   !p.items?.length||p.items.length!==files.length||p.items.some(row=>!remaining.delete(row.target?.id)))
   throw Error(t('La préparation a changé. Vérifie les fichiers en attente.','The preview changed. Check the staged files.'))
  expectedTags={kind:p.kind,release:p.release}
  const can=(!flac||state.writeFlac)&&(!opus||state.writeOpus)&&!p.batchPending
  const diff=tagDiff(p.items,r=>r.changes,(r,i,grid)=>'<details><summary>'+esc(r.rel)+'</summary>'+grid+'</details>')
  const changed=p.items.filter(r=>!r.unchanged).length
  const note=!changed?t('Tous les fichiers sont déjà à jour.','All files are already up to date.'):esc(format)+' · '+changed+' / '+p.items.length+t(' fichiers à modifier. Audio conservé. Sauvegarde avant application.',' files to update. Audio preserved. Backup before applying.')+
   (p.batchPending?t(' Un lot de maintenance bloque l’application.',' A maintenance batch blocks applying changes.'):
    !can?t(' Destination en lecture seule.',' Read-only destination.'):'')
  view(can?2:1,t('Vérifier les changements','Review changes'),note,
   editionTimings(state)+'<a target="_blank" rel="noopener noreferrer" href="https://musicbrainz.org/release/'+encodeURIComponent(p.release)+'">MusicBrainz ↗</a>'+fieldSummary(p.items)+diff,
   changed?action('dropTags',t('Écarter la simulation','Discard preview'))+(can?action('applyTags',t('Sauvegarder et appliquer','Back up and apply'),true):history):
    action('dropTags',t('Terminer','Done'),true))
  box.dataset.tagPlan=id
  updateWorkflow()
 }
 box.simulateEdition=kind=>{
  if(busy||workflowBusy||!active()||!['numbering','harmonize'].includes(kind))return
  op=kind
  jobId=null
  run('simulate')
 }
 function matches(j){
  return j?.id&&j.entries?.length===1&&j.entries[0].id===a.id&&j.options?.ops?.length===1&&
   ['harmonize','numbering'].includes(j.options.ops[0])&&!j.options.organize&&!j.options.singleOpus
 }
 function post(name,data){
  return api('/batch/'+name,{method:'POST',headers:{'Content-Type':'application/json','X-SupraBox':token},body:JSON.stringify(data)})
 }
 function fail(err){
  if(!active())return
  view(0,t('Vérification nécessaire','Check required'),esc(err.message),'',history+action('refresh',t('Actualiser','Refresh')))
 }
 function poll(){
  clearTimeout(timer)
  timer=setTimeout(()=>{if(active()&&visiblePage==='album')run('status')},1200)
 }
 async function status(initial=false){
  const data=await api('/batch'),j=data.job
  if(!active())return
  if(initial&&matches(j)&&['review','paused'].includes(j.status)&&op!=='retag')op=j.options.ops[0]
  if(!matches(j)||jobId&&j.id!==jobId||!jobId&&j.options.ops[0]!==op||j.status==='discarded'){
   if(initial&&(data.running||['review','paused'].includes(j?.status))&&box.querySelector('[data-plan-action=simulate]')){
    box.querySelector('[data-plan-action=simulate]').remove()
    box.querySelector('[role=status]').textContent=t('Termine ou écarte le lot en attente avant de simuler les changements.','Finish or discard the pending batch before previewing changes.')
    box.querySelector('.planActions').insertAdjacentHTML('beforeend',history+action('refresh',t('Actualiser','Refresh')))
   }
   if(initial)return
   throw Error(t('Ce lot n’est plus actif. Consulte son historique.','This batch is no longer active. Check its history.'))
  }
  const entry=j.entries[0]
  if(initial&&j.status==='done'){box.querySelector('.planActions').insertAdjacentHTML('afterbegin',history);return}
  jobId=j.id
  if(data.running){
   if(box.querySelector('progress'))follow=false
   view(j.phase==='simulate'?1:2,t('Traitement en cours','Processing'),translated(data.progress)||t('Préparation…','Preparing…'),'<progress></progress>',history)
   if(data.progress)box.querySelector('progress').replaceWith(workflowProgress(data.progress))
   poll()
   return
  }
  if(j.status==='done'){
   const applied=entry.status==='applied',restored=entry.status==='restored'
   view(3,restored?t('Sauvegarde restaurée','Backup restored'):applied&&j.phase!=='restore'?t('Modifications appliquées','Changes applied'):t('Opération à vérifier','Check the result'),
    translated(entry.note)||t('Fichiers concernés','Affected files')+' · '+esc(entry.changed),'',
    action('refresh',t('Actualiser la fiche','Refresh album'))+(applied&&!j.purgedAt?action('restore',t('Restaurer la sauvegarde','Restore backup')):'')+history)
   return
  }
  if(j.status!=='review'||j.phase!=='simulate'){
   view(1,t('Lot interrompu','Batch interrupted'),translated(j.note),'',history)
   return
  }
  const discard=action('discard',t('Écarter la simulation','Discard preview'))
  if(entry.status!=='ready'){
   view(1,entry.status==='unchanged'?t('Aucun changement','No changes'):t('Simulation bloquée','Preview blocked'),translated(entry.note),'',discard+history)
   return
  }
  const rows=await api('/batch/'+encodeURIComponent(j.id)+'/'+encodeURIComponent(a.id))
  if(!active())return
  const changed=rows.filter(r=>Object.keys(r.changes||{}).length)
  const safe=changed.length>0&&changed.length===entry.changed&&!rows.some(r=>r.encode)&&!entry.moves?.length&&!entry.blocked&&!data.libraryPreview
  renumber=entry.eligibility==='renumber'
  const diff=tagDiff(changed,r=>r.changes,(r,i,grid)=>'<article><b>'+esc(r.title)+'</b><p>'+(r.source?esc(r.source)+' → ':'')+esc(r.file)+'</p>'+grid+'</article>',{summary:true})
  const note=t('Référence FLAC → Opus · fichiers modifiés','FLAC reference → Opus · changed files')+' · '+changed.length+
   (safe?t('. Audio et chemins conservés. Sauvegarde avant application.','. Audio and paths preserved. Backup before applying.'):t('. Aperçu incomplet ou opération incompatible. Ouvre le suivi.','. Incomplete preview or incompatible operation. Open activity.'))
  view(safe&&data.writable?2:1,t('Vérifier les changements','Review changes'),note,fieldSummary(changed)+diff+(safe&&data.writable&&renumber?
   '<label><input type="checkbox" id="approveNumbers"> '+t('J’approuve la renumérotation des pistes et disques Opus.','I approve Opus track and disc renumbering.')+'</label>':''),
   discard+(safe&&data.writable?action('apply',t('Sauvegarder et appliquer','Back up and apply'),true):history))
  if(!data.writable)box.querySelector('[role=status]').append(t(' Écriture indisponible sur la bibliothèque.',' Library is read-only.'))
  if($('approveNumbers')){
   const apply=box.querySelector('[data-plan-action=apply]')
   apply.disabled=true
   $('approveNumbers').onchange=e=>apply.disabled=!e.target.checked
  }
 }
 async function run(cmd,release){
  if(busy||!active())return
  busy=true
  follow=cmd!=='initial'&&cmd!=='status'
  clearTimeout(timer)
  try{
   if(cmd==='refresh')return await openAlbum(a.id,false)
   if(cmd==='search')return search()
   if(cmd==='overview')return overview()
   if(cmd==='forward'){op='harmonize';cmd='simulate'}
   if(['referenceFlac','referenceOpus','chosen'].includes(cmd)){
    const kind=cmd==='chosen'?box.querySelector('.planQuery select').value:cmd==='referenceFlac'?'retag-opus':'retag'
    const ref=cmd==='chosen'?release:kind==='retag'?opusRef:flacRef
    if(!ref||!targets.some(x=>x[0]===kind))return
    const button=box.querySelector(cmd==='chosen'?'[data-use]':'[data-plan-action='+cmd+']')
    return await runWorkflow(button,kind,a.id,false,ref)
   }
   if(cmd==='initial'&&state.preview&&state.previewInfo?.album===a.id&&state.previewInfo.kind?.startsWith('retag')&&!state.busy){
    return await box.reviewTags(state.preview)
   }
   if(cmd==='applyTags'||cmd==='dropTags'){
    if(workflowBusy)return
    const id=box.dataset.tagPlan
    if(!id||state.preview!==id||state.busy)throw Error(t('La préparation a changé.','The preview changed.'))
    return await runWorkflow(box.querySelector('[data-plan-action='+cmd+']'),cmd==='applyTags'?'publish':'cancel',id)
   }
   if(cmd==='simulate'&&op==='retag'){
    return await runWorkflow(box.querySelector('[data-plan-action=simulate]'),'retag',a.id,true)
   }
   if(cmd==='restore'){
    view(3,t('Restaurer les fichiers d’origine ?','Restore original files?'),t('Les fichiers modifiés depuis la sauvegarde ne seront pas remplacés.','Files changed since the backup will not be overwritten.'),'',action('status',t('Annuler','Cancel'))+action('confirmRestore',t('Confirmer la restauration','Confirm restore')))
    return
   }
   if(cmd==='apply'&&renumber&&!$('approveNumbers')?.checked)return
   if(['simulate','apply','discard','confirmRestore'].includes(cmd)){
    const payload={id:jobId,ids:[a.id]}
    if(cmd==='apply')payload.confirmRenumber=renumber?[a.id]:[]
    view(cmd==='simulate'?1:2,t('Traitement en cours','Processing'),t('En attente du lot…','Waiting for batch…'),'<progress></progress>')
    if(cmd==='simulate')await post(cmd,{ids:[a.id],ops:[op],...(a.audioVersion?{audioVersion:a.audioVersion}:{})})
    else await post(cmd==='confirmRestore'?'restore':cmd,payload)
    if(cmd==='discard'){jobId=null;overview();return}
   }
   await status(cmd==='initial')
  }catch(err){if(cmd!=='initial'||state.previewInfo?.album===a.id)fail(err)}
  finally{
   busy=false
   if(cmd==='initial'){
    const button=box.querySelector('[data-plan-action=simulate]')
    if(button)button.disabled=false
   }
  }
 }
 box.resumePlan=()=>{if(!workflowBusy&&!box.querySelector('.planQuery')&&box.querySelector('progress'))run('status')}
 box.onclick=e=>{
  const cmd=e.target.closest('[data-plan-action]')?.dataset.planAction
  if(!cmd)return
  if(cmd==='repair')$('repairAlbum')?.click()
  else run(cmd)
 }
 overview()
 const button=box.querySelector('[data-plan-action=simulate]')
 if(button)button.disabled=true
 run('initial')
}
