// Community statistics stay separate from the local audio quality indicators.
const fmt=n=>Number.isFinite(n)?n.toLocaleString(window.supraT('fr-FR',"en-GB")):'—'
const minVotes=10
const rated=c=>Number.isFinite(c?.rating)&&c.rating>=0&&c.rating<=5&&c.votes>0
const featured=c=>rated(c)&&c.votes>=minVotes
function stars(c){
 if(!rated(c))return ''
 return window.supraT('<span class="rating" title="Note de l’album sur MusicBrainz · toutes éditions confondues"><span aria-hidden="true" class="stars" style="--pct:',"<span class=\"rating\" title=\"MusicBrainz album rating · all releases combined\"><span aria-hidden=\"true\" class=\"stars\" style=\"--pct:")+Math.max(0,Math.min(100,c.rating*20))+'%">★★★★★</span> '+fmt(c.rating)+'/5 · '+fmt(c.votes)+' vote'+(c.votes===1?'':'s')+'</span>'
}
function cardStats(a){
 const c=a.community,d=c?.lb
 let metric=''
 if($('sort').value==='added')metric=a.added?window.supraT('Indexé le ',"Indexed on ")+new Date(a.added*1000).toLocaleDateString(window.supraT('fr-FR',"en-GB")):window.supraT('Ajout inconnu',"Unknown date added")
 else if(d?.plays!=null||d?.listeners!=null)metric=$('sort').value==='listeners'?fmt(d.listeners)+window.supraT(' auditeurs'," listeners"):fmt(d.plays)+window.supraT(' écoutes'," plays")
 return (featured(c)?stars(c):'')+(metric?'<span class="metric">'+metric+'</span>':'')
}
function rankAlbums(list,mode){
 const val=a=>({rating:featured(a.community)?a.community.rating:null,year:parseInt(a.year),added:a.added||null,
   plays:a.community?.lb?.plays,listeners:a.community?.lb?.listeners})[mode]
 const score=a=>Number.isFinite(val(a))?val(a):-1
 return list.sort((a,b)=>score(b)-score(a)||(mode==='rating'?(b.community?.votes||0)-(a.community?.votes||0):0))
}
function counters(d){
 return fmt(d?.plays)+window.supraT(' écoutes · '," plays · ")+fmt(d?.listeners)+window.supraT(' auditeurs'," listeners")
}
function communityPanel(a){
 const c=a.community
 if(!c)return ''
 return '<section class="social" id="social"><div>'+window.supraT('<small>DONNÉES COMMUNAUTAIRES</small>',"<small>COMMUNITY DATA</small>")+
  (c.updated?window.supraT('<p>Cache du ',"<p>Cached on ")+new Date(c.updated*1000).toLocaleDateString(window.supraT('fr-FR',"en-GB"))+'</p>':'')+
  '</div><div><button id="oneSync" '+(state.community?.busy?'disabled':'')+window.supraT('>Actualiser cet album</button>',">Refresh this album</button>")+
  '<p id="oneStatus" role="status"></p></div></section>'
}
function meters(a){
 const tracks=a.community?.tracks||{},t=window.supraT
 const publicEnabled=window.supraModules?.listenbrainz!==false
 const personal=a.personalPlays
 const rows=[...document.querySelectorAll('#info .meter')]
 const values=rows.map(node=>{
  const lb=publicEnabled?tracks[node.dataset.recording]?.lb:null
  // Count each variant once, never the Jellyfin profile or its delivery status.
  const ids=new Set(node.dataset.files.split(' '))
  let mine=0
  for(const id of ids)mine+=personal?.[id]||0
  const plays=lb?.plays
  return {lb,plays,mine,total:(plays??0)+mine}
 })
 const max=Math.max(0,...values.map(v=>v.total))
 const note=document.querySelector('#info .meterNote')
 const hasLB=values.some(v=>v.plays!=null)
 note.textContent=!hasLB&&!max?'':personal&&hasLB
  ?t('Chaque barre additionne les écoutes ListenBrainz et tes écoutes qualifiées sur SupraBox. Les deux sources sont indépendantes.',
     'Each bar adds ListenBrainz plays and your qualifying SupraBox plays. The two sources are independent.')
  :hasLB?t('Écoutes ListenBrainz par piste.','ListenBrainz plays by track.'):t('Tes écoutes qualifiées sur SupraBox.','Your qualifying SupraBox plays.')
 if(max)note.append(' '+t('La piste la plus écoutée fixe l’échelle.','The most played track sets the scale.'))
 rows.forEach((node,i)=>{
  const {lb,plays,mine}=values[i]
  node.replaceChildren()
  if(plays==null&&!mine){
   const empty=document.createElement('em')
   empty.textContent=node.dataset.recording||!publicEnabled?t('Écoutes indisponibles','Plays unavailable'):t('Enregistrement à identifier','Recording not yet identified')
   node.append(empty)
   return
  }
  const level=document.createElement('div'),bar=document.createElement('span')
  level.className='level lb'
  bar.setAttribute('aria-hidden','true')
  level.append(bar)
  function segment(key,count,label){
   const part=document.createElement('i'),text=document.createElement('em')
   part.className=text.className=key
   part.style.width=(max?100*count/max:0)+'%'
   text.textContent=label+' · '+fmt(count)
   bar.append(part)
   level.append(text)
  }
  if(plays!=null)segment('publicPlays',plays,'ListenBrainz')
  if(personal)segment('myPlays',mine,t('Moi sur SupraBox','Me on SupraBox'))
  if(Number.isFinite(lb?.listeners)){
   const audience=document.createElement('em')
   audience.textContent='ListenBrainz · '+fmt(lb.listeners)+t(' auditeurs',' listeners')
   level.append(audience)
  }
  node.append(level)
 })
}
function drawSync(c){
 if(!c)return
 const text=c.busy?c.done+' / '+c.total+' · '+c.message:c.message||window.supraT('Pas de synchronisation en cours',"No sync in progress")
 if($('oneSync')){
  $('oneSync').disabled=c.busy
  $('oneStatus').textContent=c.busy||c.errors?text:''
 }
}
async function requestSync(action,params={}){
 try{
  await api('/collection/community',{method:'POST',headers:{'X-SupraBox':token,'Content-Type':'application/json'},body:JSON.stringify({action,...params})})
  await refresh()
 }catch(e){feedback(e.message)}
}
document.addEventListener('click',e=>{
 if(e.target.closest('#oneSync'))requestSync('refresh',{id:current.id})
})
$('sort').onchange=restart

// Keep native select semantics, mobile pickers and keyboard type-ahead.
// The short visible value can differ from the full, accessible option label.
;(()=>{
 const t=window.supraT
 const sort=$('sort')
 const sources={plays:'ListenBrainz',listeners:'ListenBrainz',rating:'MusicBrainz'}
 const compact={
  artist:t('Artiste et album','Artist and album'),rating:t('Mieux notés','Top rated'),
  year:t('Année ↓','Year ↓'),added:t('Ajouts récents','Recently added'),
  plays:t('Plus écoutés','Most played'),listeners:t('Auditeurs','Listeners')
 }
 for(const option of sort.options){
  const source=sources[option.value]
  if(source)option.textContent+=' · '+source
 }
 const refresh=[]
 function control(select,caption,icon){
  const box=select.closest('label')||document.createElement('span')
  if(box===select.parentElement){
   select.setAttribute('aria-label',caption)
   for(const node of [...box.childNodes])if(node.nodeType===Node.TEXT_NODE)node.remove()
  }else{
   select.before(box)
   box.append(select)
  }
  box.classList.add('libraryChoice')
  const face=document.createElement('span')
  face.className='choiceFace'
  face.setAttribute('aria-hidden','true')
  face.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+icon+'"/></svg><span><small></small><b></b></span>'
  box.prepend(face)
  function sync(){
   const value=select.value,option=select.selectedOptions[0]
   const source=select===sort?sources[value]:''
   face.querySelector('small').textContent=source||caption
   face.querySelector('b').textContent=(select===sort&&compact[value])||option?.textContent||'—'
   box.classList.toggle('filtered',!!value&&value!=='all'&&value!=='artist')
   select.title=caption+' · '+(option?.textContent||'')
  }
  select.addEventListener('change',sync)
  new MutationObserver(sync).observe(select,{childList:true,subtree:true})
  refresh.push(sync)
  sync()
 }
 control(sort,t('Tri','Sort'),'M4 5h11M4 11h7M4 17h3M18 5v15m-4-4 4 4 4-4')
 control($('quality'),t('Qualité audio','Audio quality'),'M3 10v4m4-8v12m5-15v18m5-14v10m4-7v4')
 control($('variantFilter'),t('Éditions','Editions'),'M3 7l9-4 9 4-9 4zM3 12l9 4 9-4M3 17l9 4 9-4')
 for(const event of ['supra-maintenance','pageshow','supra-ready']){
  window.addEventListener(event,()=>queueMicrotask(()=>refresh.forEach(sync=>sync())))
 }
})()
