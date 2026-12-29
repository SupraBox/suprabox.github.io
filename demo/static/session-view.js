;(()=>{
 const dock=document.getElementById('dock'),panel=document.getElementById('panel')
 const t=(fr,en)=>window.supraT?.(fr,en)??(document.documentElement.lang==='en'?en:fr)
 const paths={
  devices:'M3 9V4h18v16h-5M3 13a7 7 0 0 1 7 7M3 17a3 3 0 0 1 3 3M3 20h.1M3 10a10 10 0 0 1 10 10',
  previous:'M5 5v14M19 5 8 12l11 7Z',next:'M19 5v14M5 5l11 7-11 7Z',
  play:'M6 4v16l13-8Z',pause:'M8 5v14M16 5v14',
  expand:'M3 5h18M3 12h10M3 19h8M17 11v9l5-4Z',
  solo:'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6',
  down:'m5 9 7 7 7-7',up:'m5 15 7-7 7 7',mask:'M6 6l12 12M6 18 18 6',shuffle:'M3 6h3c6 0 6 12 12 12h3m-3-3 3 3-3 3M3 18h3q2 0 4-3m4-6q2-3 4-3h3m-3-3 3 3-3 3',
  take:'M2 5h20v12H2ZM8 21h8M12 17v4',clear:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7'
 }
 const icon=id=>'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(id==='pause'?4:1.9)+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[id]+'"/></svg>'
 const clock=ms=>Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')
 let sourceRequest,remoteWave,root,send,state,start,timer,drag,lastKey,coverId,language
 const find=s=>root.querySelector(s),button=id=>find('[data-act="'+id+'"]')
 const layouts=new MutationObserver(layout)
 function layout(){
  if(!root)return
  find('.svList').hidden=panel.hidden
  button('expand').setAttribute('aria-expanded',String(!panel.hidden))
  const solo=document.body.classList.contains('playerOnly')
  button('solo').hidden=solo
  button('mask').hidden=solo||!panel.hidden
  const label=panel.hidden?t('Afficher la file de lecture','Show queue'):t('Replier la file','Collapse queue')
  button('expand').title=label
  button('expand').setAttribute('aria-label',label)
 }
 function mount(){
  language=document.documentElement.lang
  const control=(id,label,text=false)=>'<button type="button" data-act="'+id+'" title="'+label+'" aria-label="'+label+'">'+icon(id==='toggle'?'play':id)+(text?'<span>'+label+'</span>':'')+'</button>'
  root=document.createElement('div')
  root.id='sessionView'
  root.translate=false
  root.innerHTML=`
   <div class="svMain">
    <div class="svArt"><span aria-hidden="true">♫</span><img alt="" hidden></div>
    <div class="svMeta" aria-live="polite"><div class="heartLine"><strong></strong><button hidden class="svHeart"></button></div><span></span><small class="svSource"></small></div>
    <div class="svTransport">${control('previous',t('Précédent','Previous'))}${control('toggle',t('Lire','Play'))}${control('next',t('Suivant','Next'))}</div>
    <div class="svTime"><span></span><input type="range" min="0" step="1000" aria-label="${t('Position de lecture','Playback position')}"><span></span></div>
    <div class="svActions">
     ${control('devices',t('Mes appareils','My devices'),true)}
     ${control('solo',t('Lecteur seul','Player only'))}
     ${control('expand',t('File de lecture','Playback queue'),true)}
     ${control('mask',t('Réduire dans l’en-tête','Move to header'))}
    </div>
    <div class="svOffline" hidden><span role="status">${t('Sortie hors ligne','Output offline')}</span>${control('take',t('Reprendre ici','Resume here'),true)}</div>
   </div>
   <section class="svList" id="sessionTracks">
    <div class="svHeading"><h2></h2>${control('shuffle',t('Mélanger la suite','Shuffle upcoming tracks'))}${control('clear',t('Vider la file','Clear queue'))}</div>
    <div class="svRows"></div>
   </section>`
  button('expand').setAttribute('aria-controls','sessionTracks')
  button('expand').insertAdjacentHTML('beforeend',icon('up')+icon('down'))
  if(typeof bindStopHold==='function')bindStopHold(button('toggle'),
   ()=>state?.playing&&!state.offline?JSON.stringify([state.revision,state.index,state.owner,coverId]):null,()=>send('stop'))
  const range=find('input')
  if(typeof createWaveform==='function'){
   const seek=document.createElement('div')
   seek.className='svSeek'
   const wave=document.getElementById('wave').cloneNode(true)
   wave.removeAttribute('id')
   wave.setAttribute('hidden','')
   wave.querySelector('rect').removeAttribute('id')
   wave.querySelector('clipPath').id='svHeard'
   const peaks=wave.querySelector('path')
   peaks.id='svPeaks'
   peaks.removeAttribute('d')
   wave.querySelector('use').setAttribute('href','#svPeaks')
   wave.querySelector('use').setAttribute('clip-path','url(#svHeard)')
   range.before(seek)
   seek.append(wave,range)
   remoteWave=createWaveform(seek,range,wave,()=>coverId)
  }
  range.oninput=()=>{drag=true;paint()}
  range.onchange=()=>{
   drag=false
   if(state.offline)return
   const ms=Number(range.value)
   state.position=ms
   start=performance.now()
   send('seek',ms)
  }
  range.onpointercancel=range.onblur=()=>{drag=false}
  root.onclick=e=>{
   const b=e.target.closest('button')
   if(!b||b.disabled||!b.dataset.act)return
   const verb=b.dataset.act
   if(verb==='clear'&&!confirm(t('Vider la file sur tous les appareils de ce compte ?','Clear the queue on all devices for this account?')))return
   if(verb==='jump')send(verb,Number(b.dataset.index))
   else send(verb)
  }
  const img=find('img')
  img.onload=()=>{img.hidden=false}
  img.onerror=()=>{img.hidden=true}
  dock.append(root)
  layouts.observe(panel,{attributes:true,attributeFilter:['hidden']})
  layouts.observe(document.body,{attributes:true,attributeFilter:['class']})
  layout()
  timer=setInterval(paint,250)
 }
 function paint(){
  const range=find('input'),max=Number(range.max)
  const elapsed=state.playing&&!state.offline?performance.now()-start:0
  const ms=drag?Number(range.value):Math.min(max,Math.max(0,state.position+elapsed))
  if(!drag)range.value=ms
  const time=clock(ms)
  const elapsedLabel=find('.svTime>span')
  if(elapsedLabel.textContent!==time)elapsedLabel.textContent=time
  remoteWave?.position()
  range.setAttribute('aria-valuetext',time+' / '+clock(max))
  range.style.setProperty('--played',(max?100*ms/max:0)+'%')
 }
 function renderRows(tracks,index,offline){
  const rows=find('.svRows')
  // Reuse buttons so heartbeat updates keep keyboard focus and the user's scroll position.
  tracks.forEach((track,i)=>{
   let b=rows.children[i]
   if(!b){
    b=document.createElement('button')
    b.type='button'
    b.dataset.act='jump'
    b.dataset.index=i
    b.innerHTML='<span></span><span><b></b><small></small></span><span></span>'
    rows.append(b)
   }
   b.disabled=!!offline
   b.setAttribute('aria-current',String(i===index))
   b.firstElementChild.textContent=i+1
   b.querySelector('b').textContent=track.title||t('Sans titre','Untitled')
   b.querySelector('small').textContent=track.artist||''
   b.lastElementChild.textContent=clock(track.durationMs||0)
  })
  while(rows.children.length>tracks.length)rows.lastChild.remove()
  find('h2').textContent=t('File','Queue')+' · '+(tracks.length?index+1:0)+' / '+tracks.length
 }
 function show(data,command){
  if(root&&language!==document.documentElement.lang)hide()
  send=command
  const {tracks,index,offline,playing,name}=data,track=tracks[index]
  if(!root)mount()
  if(coverId!==track?.fileId||state?.index!==index||offline)drag=false
  state={...data,position:Number(data.position)||0}
  start=performance.now()
  if(coverId!==track?.fileId){
   coverId=track?.fileId
   const source=find('.svSource'),heart=find('.svHeart')
   sourceRequest?.abort()
   source.textContent=track?.codec||''
   heart.hidden=!coverId||!window.bindHearts
   if(coverId){
    if(!heart.hidden){
     heart.dataset.heart=coverId
     heart.dataset.song=track.title
     window.bindHearts(find('.svMeta'))
    }
    const {signal}=sourceRequest=new AbortController()
    if(typeof signalPath!=='undefined')fetch('/listen/signal/'+encodeURIComponent(coverId)+'?mode=off',{signal})
     .then(r=>r.ok?r.json():null).then(info=>{
      if(!signal.aborted&&info?.rateHz)source.textContent=signalPath.source({...info,codec:track.codec,channels:null},track.codec)
     }).catch(()=>{})
   }
   const img=find('img')
   img.hidden=true
   if(coverId)img.src='/demo/art.svg#'+encodeURIComponent(coverId)
   else img.removeAttribute('src')
  }
  const text=(node,value)=>{if(node.textContent!==value)node.textContent=value}
  text(find('.svMeta strong'),track?.title||t('Aucune piste','No track'))
  text(find('.svMeta>span'),track?.artist||'')
  const destination=name||t('Appareil distant','Remote device')
  text(find('[data-act=devices] span'),destination)
  const devices=button('devices')
  devices.title=t('Mes appareils','My devices')+' · '+destination
  devices.setAttribute('aria-label',devices.title)
  const toggle=button('toggle'),label=playing?t('Pause','Pause'):t('Lire','Play')
  text(find('[data-act=expand] span'),(index+1)+'/'+tracks.length)
  const hint=playing&&typeof pauseHint==='function'?pauseHint():label
  if(toggle.title!==hint){
   toggle.title=hint
   toggle.setAttribute('aria-label',label)
   toggle.innerHTML=icon(playing?'pause':'play')
  }
  find('.svOffline').hidden=!offline
  for(const id of ['previous','toggle','next','shuffle','clear'])button(id).disabled=!!offline||!track
  button('shuffle').disabled||=tracks.length-index<3
  button('next').disabled||=index>=tracks.length-1
  const range=find('input'),duration=Math.max(0,track?.durationMs||0)
  range.max=duration
  range.disabled=!!offline||!duration
  text(find('.svTime>span:last-child'),clock(duration))
  remoteWave?.sync()
  const key=JSON.stringify([tracks,index,offline])
  if(key!==lastKey){renderRows(tracks,index,offline);lastKey=key}
  paint()
 }
 function hide(){
  sourceRequest?.abort()
  remoteWave?.destroy()
  remoteWave=undefined
  clearInterval(timer)
  layouts.disconnect()
  root?.remove()
  root=state=send=lastKey=coverId=undefined
  drag=false
 }
 window.sessionView={show,hide}
})()
