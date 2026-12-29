const playerText=window.supraT||(fr=>fr)
function readSetting(key){
 try{return window.SBDemo.prefs.getItem(key)}catch{return null}
}
function saveSetting(key,value){
 try{window.SBDemo.prefs.setItem(key,value)}catch{ /* Keep the current view in memory. */ }
}
const el=id=>document.getElementById(id)
const startupTheme=readSetting('supraTheme')||document.body.dataset.defaultTheme
document.body.dataset.theme=startupTheme==='light'||(startupTheme==='auto'&&matchMedia('(prefers-color-scheme: light)').matches)?'light':'dark'
document.body.dataset.accent=readSetting('supraAccent')||document.body.dataset.defaultAccent||'green'
const screenView=el('screen')
const url=new URL(location.href)
const chosenView=url.searchParams.get('_view')
url.pathname='/demo/'+(["dashboard", "library", "traitement", "account", "maintenance", "settings", "storage", "performance", "users", "discovery", "playlists", "schedule", "setup"].includes(chosenView)?chosenView:'dashboard')+'/'
url.searchParams.delete('_view')
if(url.pathname.startsWith('/demo/static/'))url.pathname='/demo/library/'
url.searchParams.set('embedded','1')
screenView.onload=()=>{
 const child=screenView.contentWindow
 if(child.location.pathname==='/login'){playerAccount.end();return}
 if(!child.location.pathname.startsWith('/'))return
 if(typeof child.supraModules?.dlna==='boolean'){
  window.supraModules={...window.supraModules,dlna:child.supraModules.dlna}
  cast.sync(child.supraModules.dlna)
 }
 if(!child.supraChecksSession)playerAccount.verify()
 const dest=new URL(child.location.href)
 dest.searchParams.delete('embedded')
 history.replaceState(child.history.state?.libraryView?{libraryView:child.history.state.libraryView}:null,'',dest)
 document.title=child.document.title
 syncHeaderPlayer()
}
if(window!==parent)location.replace(url)
let queue=[],at=0,channels=[],selected=0,secret=null,context,preferred='',localFormat='FLAC',generation=0
let playbackIntent=0,trialRequest=0
// Both the clock and the transport follow A during ABX, even when X is B.
function referenceAudio(){
 return channels[secret===null?selected:0]?.audio
}
function commonEnd(){
 return Math.min(channels[0].audio.duration,channels[1].audio.duration)
}
function endExcerpt(){
 pause()
 const end=commonEnd()
 for(const {audio} of channels.slice(0,2))if(audio.currentTime!==end)audio.currentTime=end
 renderTime(end,end)
}
function trialFailure(){
 pause()
 el('testError').textContent=playerText('Test interrompu. Quitte le test pour vérifier les deux sources.','Test interrupted. Leave the test to check both sources.')
 el('listenRow').hidden=el('guessRow').hidden=true
 el('leaveTest').focus()
}
const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
const engineModule=import('/demo/static/audio-engine.js').catch(()=>null)
let comparison=false,compareQueue=false,preload,transition={fadeSeconds:0,autoGain:false}
const libraryId=id=>/^[a-f0-9]{32}$/.test(id)
function correction(index){
 if(!transition.autoGain||compareQueue||!libraryId(queue[index]?.files[0]?.id))return gainMode.value
 const follows=(a,b)=>{
  if(!a||!b||!a.cover||a.cover!==b.cover||!a.album||a.album!==b.album)return false
  const x=a.files[bestSource(a.files)],y=b.files[bestSource(b.files)]
  return x.codec===y.codec&&x.root===y.root&&x.disc===y.disc&&x.n>0&&y.n===Number(x.n)+1
 }
 return follows(queue[index-1],queue[index])||follows(queue[index],queue[index+1])?'album':'track'
}
function configure(settings){
 transition={autoGain:settings?.autoGain===true,fadeSeconds:Math.max(0,Math.min(12,Number(settings?.fadeSeconds)||0))}
 const button=el('transitions'),seconds=transition.fadeSeconds
 button.classList.toggle('fadeOn',seconds>0)
 button.title=playerText('Format préféré · ','Preferred format · ')+localFormat+' · '+(seconds?playerText('Fondu de ','Fade of ')+seconds+' s':playerText('Fondu désactivé','Fade off'))+playerText(' · Gain automatique ',' · Automatic gain ')+(transition.autoGain?playerText('activé','on'):playerText('désactivé','off'))
 button.setAttribute('aria-label',playerText('Enchaînement des pistes · ','Track transitions · ')+button.title)
}
configure(typeof window.supraTransitionSettings==='function'?window.supraTransitionSettings():window.supraTransitionSettings)
// The integrated settings dialog reads back the live values when reopened.
window.supraTransitionSettings??=()=>({...transition})
document.addEventListener('supra-transition-settings',event=>{
 configure(event.detail)
 if(channels.length&&secret===null&&!cast.device)refreshCorrection()
})
function releaseAudio(audio){
 audio.onended=audio.onerror=null
 if(audio.dispose)return audio.dispose()
 audio.pause()
 audio.removeAttribute('src')
 audio.load()
}
function localOutput(){
 return window.supraEQAudio?.input?.(context)??context.destination
}
// The controller reads the updated player globals. Never put source IDs,
// blind choices or titles in the event.
let eqGeneration,eqSource,eqBlind,eqDevice
function eqTrackChanged(){
 const blind=secret!==null?'test':el('blind').hidden?'off':'result'
 if(eqGeneration===generation&&(blind==='test'||eqSource===selected)&&eqBlind===blind&&eqDevice===cast.device)return
 eqGeneration=generation
 eqSource=selected
 eqBlind=blind
 eqDevice=cast.device
 document.dispatchEvent(new Event('supra-eq-track'))
}
function cancelNext(){
 preload?.abort()
 preload=null
 channels.forEach(c=>c.audio.unlink?.())
}
// The initial decode is opportunistic. Waiting for decodeAudioData itself is
// unbounded (it does not support cancellation), so race the entire operation.
function prepareCurrent(c,file){
 const request=c.request=new AbortController()
 let timer
 const deadline=new Promise(resolve=>{
  timer=setTimeout(()=>{request.abort();resolve()},400)
 })
 async function decode(){
  const engine=await engineModule
  await c.ready
  if(!engine||request.signal.aborted||channels[selected]!==c||comparison||c.started)return
  const buffer=await engine.decode(context,file,c.info,request.signal)
  if(!buffer||request.signal.aborted||channels[selected]!==c||comparison||c.started)return
  const audio=engine.deck(context,buffer,c.node)
  audio.onended=c.audio.onended
  audio.currentTime=c.audio.currentTime
  releaseAudio(c.audio)
  c.audio=audio
 }
 return Promise.race([decode(),deadline])
  .catch(()=>{/* Fall back to the existing media element. */})
  .finally(()=>{clearTimeout(timer);c.preparing=false})
}
async function prepareNext(){
 cancelNext()
 const current=channels[selected]?.audio,track=queue[at+1]
 if(!track||!current?.link||current.paused||comparison||secret!==null)return
 const file=track.files[bestSource(track.files)]
 if(!libraryId(file.id))return
 const request=preload=new AbortController()
 const timer=setTimeout(()=>request.abort(),20000)
 try{
  const engine=await engineModule
  if(request.signal.aborted)return
  const mode=correction(at+1)
  const info=await signalPath.read(file.id,mode,request.signal)
  if(request.signal.aborted||info.failed)return
  const buffer=await engine.decode(context,file,info,request.signal)
  if(request.signal.aborted||!buffer||channels[selected]?.audio!==current)return
  const node=context.createGain()
  node.gain.value=10**(info.db/20)
  node.connect(localOutput())
  const audio=engine.deck(context,buffer,node)
  const incoming={audio,node,info,key:file.id,dispose(){audio.dispose();node.disconnect()}}
  if(!current.link(incoming,transition.fadeSeconds))incoming.dispose()
 }catch{/* The normal ended handler remains active. */}
 finally{clearTimeout(timer)}
}

// Integrate advancing media time, bounded by wall time. A seek resets the baseline.
const listening=(()=>{
 let sample,total=0,stream={},lastPulse=0
 function tick(id,time,duration,playing){
  if(comparison||secret!==null||!libraryId(id)||!Number.isFinite(time)||!(duration>0)||!Number.isFinite(duration))return
  const now=performance.now()
  if(sample?.playing){
   const delta=(time-sample.time)*1000,elapsed=now-sample.now
   if(delta>0&&delta<=elapsed+1000)total+=Math.min(delta,elapsed+30)
  }
  if(total>=1000&&playerAccount.active&&window.supraListenPulse&&
     ((!lastPulse&&playing)||(lastPulse&&(playing!==sample?.playing||playing&&now-lastPulse>=12000)))){
   lastPulse=now
   window.supraListenPulse({id,stream,playedMs:total,durationMs:duration*1000,positionMs:time*1000,paused:!playing,reason:'progress'})
  }
  sample={id,time,duration,playing,now}
 }
 function local(playing){
  const audio=referenceAudio()
  if(audio)tick(channels[selected].key,audio.currentTime,audio.duration,playing??!audio.paused)
 }
 function reset(){sample=null;total=0;stream={};lastPulse=0}
 function finish(reason){
  local(false)
  const last=sample,session=stream,playedMs=Math.round(total)
  reset()
  if(!last||!playedMs||!playerAccount.active||comparison||secret!==null)return
  document.dispatchEvent(new CustomEvent('supra-listen',{detail:{
   id:last.id,stream:session,positionMs:last.time*1000,playedMs,durationMs:Math.round(last.duration*1000),reason
  }}))
 }
 return {tick,local,finish,reset,stream:()=>stream,carry(time){total=time*1000},seek(){if(sample)sample.playing=false}}
})()
window.addEventListener('pagehide',()=>listening.finish('stop'))

function stop(){
 systemMedia.clear()
 cancelNext()
 trialRequest++
 secret=null
 generation++
 playbackIntent++
 signalPath.reset()
 waveform.reset()
 for(const c of channels){
  c.request?.abort()
  releaseAudio(c.audio)
  c.node.disconnect()
 }
 channels=[]
}
function volume(smooth=false){
 if(cast.device)return
 for(const [i,c] of channels.entries()){
  const value=i===selected?10**((c.db??0)/20):0
  const gain=c.node.gain
  if(smooth&&gain.setTargetAtTime&&c.started){
   gain.setTargetAtTime(value,context.currentTime,.008)
  }else{
   gain.cancelScheduledValues?.(context.currentTime)
   gain.value=value
  }
 }
 const c=channels[selected]
 if(!c)return
 el('source').textContent=secret!==null?playerText('Comparaison à l’aveugle','Blind test'):c.audio.error?playerText('Source indisponible','Source unavailable'):
  c.info?.rateHz?signalPath.source({...c.info,codec:c.codec,channels:null},c.codec):c.label
 signalPath.local(c)
}
function select(i){
 cancelNext()
 listening.local(false)
 const t=referenceAudio().currentTime
 selected=i
 eqTrackChanged()
 if(Math.abs(channels[i].audio.currentTime-t)>.04)channels[i].audio.currentTime=t
 volume()
}
// Keep the native slider for touch, keyboard and screen readers. The SVG is
// only a visual layer, shared by local playback and the remote timeline.
function createWaveform(seek,slider,wave,source){
 const played=wave.querySelector('rect'),peaks=wave.querySelector('path')
 let id,timer,request,values=[]
 function position(){
  const fraction=Number(slider.value)/Number(slider.max)||0
  played.setAttribute('width',fraction*1000)
  seek.style.setProperty('--played',fraction*100+'%')
 }
 function bars(){
  if(!values.length||!seek.clientWidth)return
  // About two pixels of ink and one of space, never upsample missing peaks.
  const n=Math.min(values.length,Math.max(1,Math.floor(seek.clientWidth/3)))
  const peak=Math.max(1,...values)
  const path=[]
  for(let i=0;i<n;i++){
   const chunk=values.slice(Math.floor(i*values.length/n),Math.floor((i+1)*values.length/n))
   const mean=chunk.reduce((a,b)=>a+b,0)/chunk.length
   const height=Math.max(4,Math.round(95*Math.pow(Math.max(0,mean)/peak,.8)))
   path.push('M'+(i+.5)*1000/n+' '+(100-height)/2+'v'+height)
  }
  peaks.setAttribute('d',path.join(''))
  peaks.setAttribute('stroke-width',620/n)
  position()
  wave.removeAttribute('hidden')
 }
 const observer=new ResizeObserver(bars)
 observer.observe(seek)
 function reset(){
  clearTimeout(timer)
  request?.abort()
  id=null
  values=[]
  wave.setAttribute('hidden','')
 }
 async function fetchPeaks(signal,retries){
  try{
   const response=await fetch('/listen/waveform/'+encodeURIComponent(id),{signal})
   if(signal.aborted)return
   if(response.status===503&&retries){
    timer=setTimeout(()=>fetchPeaks(signal,retries-1),2000)
    return
   }
   if(response.status!==200)return
   const {peaks}=await response.json()
   if(signal.aborted||!Array.isArray(peaks)||!peaks.length||peaks.length>512||!peaks.every(Number.isFinite))return
   values=peaks
   bars()
  }catch{ /* The standard progress bar remains available. */ }
 }
 function sync(){
  const file=source()
  if(file===id)return
  reset()
  if(file==null)return
  id=file
  request=new AbortController()
  timer=setTimeout(()=>fetchPeaks(request.signal,3),350)
 }
 return {sync,reset,position,destroy(){reset();observer.disconnect()}}
}
const waveform=createWaveform(el('seek'),el('time'),el('wave'),
 ()=>secret===null?queue[at]?.files[selected]?.id:null)
function updateProgress(){
 waveform.position()
 const [elapsed,duration]=el('clock').textContent.split(' / ')
 el('elapsed').textContent=elapsed||'0:00'
 el('duration').textContent=duration||'–:––'
 el('time').setAttribute('aria-valuetext',duration?elapsed+playerText(' sur ',' of ')+duration:elapsed||'0:00')
}
// The DLNA controller and local playback both update these text nodes.
function followLabel(id,update){
 const node=el(id)
 new MutationObserver(update).observe(node,{childList:true})
 update()
}
followLabel('clock',updateProgress)
function pauseHint(){
 return playerText('Pause · maintenir pour arrêter (Maj + Entrée)','Pause · hold to stop (Shift + Enter)')
}
// A short press stays a native click. Only swallow the click following a hold.
function bindStopHold(button,current,halt){
 let timer,origin,consumed=false
 function cancel(){
  clearTimeout(timer)
  origin=null
  button.classList.remove('holdingStop')
 }
 button.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0)return
  cancel()
  consumed=false
  const key=current()
  if(key==null)return
  origin=e
  button.setPointerCapture(e.pointerId)
  button.classList.add('holdingStop')
  timer=setTimeout(()=>{
   if(!origin||!button.isConnected||button.disabled||key!==current()){cancel();return}
   consumed=true
   cancel()
   halt()
  },700)
 })
 button.addEventListener('pointermove',e=>{
  if(origin&&Math.hypot(e.clientX-origin.clientX,e.clientY-origin.clientY)>14){consumed=true;cancel()}
 })
 for(const event of ['pointerup','pointercancel','lostpointercapture','blur'])button.addEventListener(event,cancel)
 button.addEventListener('contextmenu',e=>{if(origin||consumed)e.preventDefault()})
 button.addEventListener('click',e=>{
  if(consumed&&e.detail){consumed=false;e.preventDefault();e.stopImmediatePropagation()}
 },true)
 button.addEventListener('keydown',e=>{
  if(e.shiftKey&&e.key==='Enter'){
   e.preventDefault()
   if(!e.repeat&&current()!=null)halt()
  }
 })
 button.setAttribute('aria-keyshortcuts','Shift+Enter')
}
bindStopHold(el('play'),()=>el('play').textContent==='Pause'&&!window.sharedOutput?.remote?generation:null,()=>el('stopPlayback').click())
followLabel('play',()=>{
 const label=el('play').textContent
 el('play').dataset.icon=label==='Pause'?'pause':label===playerText('Réessayer','Retry')?'retry':'play'
 el('play').title=label==='Pause'?pauseHint():label
 el('playerState').textContent=label==='Pause'?playerText('Lecture en cours','Now playing'):label===playerText('Lecture','Play')?(+el('time').value?playerText('En pause','Paused'):playerText('Lecture arrêtée','Playback stopped')):playerText('Lecture interrompue','Playback interrupted')
})
followLabel('source',()=>{
 waveform.sync()
 const source=el('source')
 source.title=source.textContent
 el('shortSource').textContent=source.textContent
  .replace(/ · (Archives|Jellyfin)$/,'')
  .replace(/ · (FLAC|Opus|MP3) → /i,' · ')
})
function cover(img,id){
 img.hidden=true
 img.onload=()=>img.hidden=false
 img.onerror=()=>img.hidden=true
 if(id!=null)img.src='/demo/art.svg#'+encodeURIComponent(id)
 else img.removeAttribute('src')
}
function draw(){
 systemMedia.sync()
 if(window.supraRadio)queueMicrotask(window.supraRadio.advance)
 const focused=el('queue').contains(document.activeElement)
 el('prev').disabled=at===0
 el('next').disabled=at===queue.length-1
 el('random').disabled=queue.length-at<3
 setPanel(!el('panel').hidden)
 el('queue').replaceChildren(...queue.map((track,i)=>{
  const button=document.createElement('button')
  const number=document.createElement('span'),info=document.createElement('span')
  number.textContent=String(i+1).padStart(2,'0')
  const title=document.createElement('b'),artist=document.createElement('span')
  title.textContent=track.title
  artist.textContent=track.artist||''
  info.append(title,artist)
  const duration=document.createElement('span')
  const seconds=track.files[0]?.seconds
  duration.textContent=Number.isFinite(seconds)?clock(Math.round(seconds)):''
  button.append(number,info,duration)
  if(i===at)button.setAttribute('aria-current','true')
  button.onclick=()=>load(i)
  button.classList.toggle('active',i===at)
  return button
 }))
 const active=el('queue').children[at]
 if(focused)active.focus({preventScroll:true})
 if(!el('panel').hidden)revealTrack()
}
function revealTrack(){
 const list=el('queue'),active=list.children[at]
 if(!active)return
 const offset=active.getBoundingClientRect().top-list.getBoundingClientRect().top
 if(offset<0||offset+active.offsetHeight>list.clientHeight)list.scrollTop+=offset
}
function markSource(){
 const automatic=cast.device&&!preferred
 for(const button of el('format').children){
  button.setAttribute('aria-pressed',String(button.value===(automatic?'best':String(selected))))
 }
}
function sourceTags(files,remote=false){
 const group=el('format')
 const focused=group.contains(document.activeElement)
 group.replaceChildren()
 function tag(value,codec,label,detail=''){
  const button=document.createElement('button'),badge=document.createElement('span')
  button.type='button'
  button.value=value
  button.title=label
  button.setAttribute('aria-label',label)
  badge.className='codec'
  badge.dataset.codec=codec.toLowerCase()
  badge.textContent=codec
  button.append(badge)
  if(detail){
   const meta=document.createElement('span')
   meta.textContent=detail
   button.append(meta)
  }
  group.append(button)
 }
 if(remote)tag('best','Auto',playerText('Auto · Meilleure source automatique','Auto · Best available source'))
 files.forEach((file,index)=>{
  const root=({archive:playerText('Archives','Archive'),library:'Jellyfin'})[file.root]||file.root
  const info=[file.kbps&&file.kbps+' kb/s',root].filter(Boolean).join(' · ')
  const same=files.filter(other=>other.codec===file.codec)
  const number=same.filter(other=>other.kbps===file.kbps&&other.root===file.root).length>1?playerText('nº ','no. ')+(index+1):''
  const detail=same.length>1?[number,info].filter(Boolean).join(' · '):''
  tag(index,file.codec,[file.codec,number,info].filter(Boolean).join(' · '),detail)
 })
 markSource()
 if(focused)group.querySelector('[aria-pressed=true]')?.focus({preventScroll:true})
}
function choices(){
 el('trial').hidden=channels.length<2
 sourceTags(secret===null?queue[at].files:[])
 volume()
}
function pause(){
 listening.local(false)
 cancelNext()
 playbackIntent++
 channels.forEach(c=>c.audio.pause())
 el('play').textContent=playerText('Lecture','Play')
}
function play(){
 const run=generation
 const intent=++playbackIntent
 context.resume()
 const main=channels[selected]
 if(!main||secret!==null&&el('listenRow').hidden)return
 if(main.preparing||correction(at)!=='off'&&!main.info){
  el('play').textContent='Pause'
  // Gain is required before playback only when explicitly enabled.
  Promise.all([main.prepared,correction(at)==='off'?null:main.ready]).then(()=>{if(intent===playbackIntent&&run===generation)play()})
  return
 }
 const pos=secret!==null&&referenceAudio().currentTime>=commonEnd()?0:referenceAudio().currentTime
 channels.forEach((c,i)=>{
  if(Math.abs(c.audio.currentTime-pos)>.04)c.audio.currentTime=pos
  c.started=true
  c.playResult='pending'
  c.audio.play().then(()=>{
   if(run===generation&&intent===playbackIntent)c.playResult='ok'
  }).catch(error=>{
   if(run!==generation||intent!==playbackIntent)return
   c.playResult=error?.name==='NotAllowedError'?'gesture':'failed'
   if(secret!==null&&i<2)return trialFailure()
   if(i===selected&&c.audio.paused){
    pause()
    el('source').textContent=playerText('Lecture interrompue · relancer ou changer de source','Playback interrupted · retry or switch source')
   }
  })
 })
 listening.local(true)
 prepareNext()
 el('play').textContent='Pause'
}
function bestSource(files){
 const wanted=cast.device?preferred:compareQueue?'':localFormat
 const explicit=wanted?files.findIndex(f=>f.codec===wanted):-1
 if(explicit>=0)return explicit
 const automatic=files.findIndex(f=>f.automatic)
 if(automatic>=0)return automatic
 const priority={FLAC:4,Opus:3,MP3:2,WMA:1}
 const rank=f=>(priority[f.codec]||0)*100000+(f.kbps||0)
 return files.reduce((best,f,i)=>rank(f)>rank(files[best])?i:best,0)
}
function load(i,sourceIndex,pausedAt=null,incoming=null,resumeAt=0,transfer=false){
 if(!playerAccount.active||!queue[i]){incoming?.dispose();return}
 if(incoming&&incoming.key!==queue[i].files[bestSource(queue[i].files)].id){
  incoming.dispose()
  incoming=null
 }
 if(transfer){listening.local(false);listening.seek()}
 else{
  listening.finish('skip')
  comparison=compareQueue
 }
 stop()
 at=i
 const track=queue[i]
 secret=null
 testView(false)
 el('answer').textContent=''
 el('dock').classList.remove('emptyPlayer')
 el('play').disabled=false
 el('dock').hidden=false
 syncHeaderPlayer()
 el('track').textContent=track.title
 el('artist').textContent=track.artist||''
 el('recordName').textContent=track.album||''
 const anchor=track.album==='FreePD'?null:track.files.find(f=>libraryId(f.id))?.id
 const heart=el('nowHeart')
 heart.hidden=!anchor
 delete heart.dataset.heart
 if(anchor){
  heart.dataset.heart=anchor
  heart.dataset.song=track.title
  window.bindHearts?.(el('playing'))
 }
 for(const [id,view,label] of [['track','track',playerText('la piste','track')],['artist','artist',playerText('l’artiste','artist')],['recordName','album',playerText('l’album','album')]]){
  const link=el(id)
  link.removeAttribute('href')
  link.removeAttribute('title')
  if(anchor&&link.textContent){
   link.href='/demo/library/?'+new URLSearchParams({locate:anchor,view})
   link.title=playerText('Afficher ','Show ')+label+playerText(' dans la bibliothèque',' in the library')
  }
 }
 el('playing').title=[track.title,track.artist,track.album].filter(Boolean).join(' · ')
 cover(el('artwork'),track.cover)
 el('clock').textContent=''
 el('time').value=0
 if(cast.device){cast.load(track,sourceIndex,resumeAt);eqTrackChanged();draw();return}
 context??=new AudioContext()
 selected=sourceIndex??bestSource(track.files)
 const file=track.files[selected]
 const prepare=!incoming&&!comparison&&queue[at+1]&&libraryId(file.id)&&pausedAt===null&&
  file.seconds>0&&context.createBufferSource&&context.decodeAudioData
 channels=track.files.map((file,index)=>{
  const carried=index===selected&&incoming?.key===file.id?incoming:null
  const defer=prepare&&index===selected
  const audio=carried?.audio||(defer?new Audio():new Audio('/listen/stream/'+file.id))
  if(defer){
   audio.preload='none'
   audio.src='/listen/stream/'+file.id
  }
  const node=carried?.node||context.createGain()
  if(!carried){
   node.gain.value=0
   context.createMediaElementSource(audio).connect(node).connect(localOutput())
  }
  const c={audio,node,key:file.id,codec:file.codec,info:carried?.info,db:carried?.info.db,label:file.codec+(file.kbps?' · '+file.kbps+' kb/s':'')+(file.root?' · '+({archive:playerText('Archives','Archive'),library:'Jellyfin'}[file.root]||file.root):'')}

  audio.onended=next=>{
   if(!channels.includes(c))return
   if(secret!==null){if(index<2)endExcerpt();return}
   if(selected!==index)return
   listening.finish('ended')
   if(at+1<queue.length)load(at+1,undefined,null,next?.dispose?next:null)
   else {pause();playerResume.forget();window.supraRadio?.ended()}
  }
  audio.onerror=()=>{
   if(secret!==null&&index<2)return trialFailure()
   if(index===selected)el('source').textContent=playerText('Source indisponible','Source unavailable')
  }
  return c
 })
 eqTrackChanged()
 signalPath.refresh()
 const main=channels[selected]
 if(prepare){
  main.preparing=true
  main.prepared=prepareCurrent(main,track.files[selected])
 }
 if(incoming)listening.carry(main.audio.currentTime)
 if(resumeAt>0)for(const c of channels)c.audio.currentTime=resumeAt
 choices()
 draw()
 if(pausedAt===null)play()
 else{
  pause()
  for(const {audio} of channels)audio.currentTime=pausedAt
 }
}
// Only a user action sets a preference. A comparison can open the panel temporarily.
function choosePanel(open){
 playerAccount.save(playerAccount.view(),open?'1':'0')
 setPanel(open)
}
// The sound drawer borrows the queue area without changing the saved queue preference.
let returnToQueue=false
function soundDrawer(open,focus=true){
 const pane=el('soundPanel'),button=el('audioSummary')
 if(open===!pane.hidden)return
 if(open){
  returnToQueue=!el('panel').hidden
 }else if(!el('blind').hidden){
  el('leaveTest').click()
 }
 pane.hidden=!open
 button.setAttribute('aria-expanded',String(open))
 setPanel(open||returnToQueue)
 if(open){
  pane.scrollTop=0
  if(focus)el('signalClose').focus({preventScroll:true})
  pane.scrollIntoView({block:'nearest'})
 }else{
  trialRequest++
  el('testError').textContent=''
  if(focus)button.focus()
 }
}
el('audioSummary').onclick=()=>soundDrawer(el('soundPanel').hidden)
el('signalClose').onclick=()=>soundDrawer(false)
function setPanel(open){
 if(!open&&!el('soundPanel').hidden){
  returnToQueue=true
  soundDrawer(false,false)
 }
 if(!open){
  trialRequest++
  if(secret===null)el('testError').textContent=''
 }
 el('panel').hidden=!open
 el('headerShortcut').hidden=open||!!compareQueue
 const showingQueue=open&&el('soundPanel').hidden
 el('expand').setAttribute('aria-expanded',String(showingQueue))
 el('queueLabel').textContent=(queue.length?at+1:0)+'/'+queue.length
 const action=showingQueue?playerText('Replier la file','Collapse queue'):playerText('Afficher la file de lecture','Show queue')
 el('expand').setAttribute('aria-label',queue.length?action+playerText(' · piste ',' · track ')+(at+1)+playerText(' sur ',' of ')+queue.length:action)
 el('expand').dataset.total=queue.length>99?'99+':queue.length
 el('expand').title=action
 if(showingQueue)revealTrack()
}
let playOrigin
window.supraCasting=()=>!!cast.device
window.supraPlay=(items,append=false,compare=false)=>{
 // Validate the entire selection before taking over a device or replacing the live queue.
 if(!playerAccount.active||!Array.isArray(items)||!items.length)return
 for(const item of items){
  if(!Array.isArray(item?.files)||!item.files.length||item.files.some(f=>!f?.id))return
 }
 if(!compare&&cast.serverQueueActive?.()){
  const run=generation
  cast.stopServerQueue().then(ok=>{
   if(ok&&generation===run&&playerAccount.active)window.supraPlay(items,append,compare)
   else el('castStatus').textContent=playerText('Vérifie la file DLNA avant de continuer.','Check the DLNA queue before continuing.')
  }).catch(()=>{el('castStatus').textContent=playerText('Sortie DLNA indisponible.','DLNA output unavailable.')})
  return
 }
 if(append&&window.sharedOutput?.remote){sharedOutput.append(items);return}
 if(!compare&&items[0]?.files?.some(f=>libraryId(f.id)))window.sharedOutput?.claim()
 if(append&&queue.length){
  const before=correction(at),hadNext=!!queue[at+1]
  const replacedAuto=!items[0].autoRadio&&window.supraRadio?.manualAppend?.()
  queue.push(...items.map(track=>({...track})))
  draw()
  if(before!==correction(at)&&channels.length)refreshCorrection()
  else if(!hadNext||replacedAuto)prepareNext()
  return
 }
 playOrigin=screenView.contentDocument?.activeElement
 listening.finish('skip')
 compareQueue=comparison=compare
 playerResume.begin(compare)
 soundDrawer(false,false)
 queue=items.map(track=>({...track}))
 el('panel').hidden=!(compare||playerAccount.expanded())
 load(0)
 if(compare)soundDrawer(true)
}
el('format').onclick=e=>{
 const tag=e.target.closest('button')
 if(!tag||secret!==null||tag.getAttribute('aria-pressed')==='true')return
 if(cast.device){
  preferred=tag.value==='best'?'':queue[at].files[+tag.value].codec
  load(at,tag.value==='best'?undefined:+tag.value,null,null,cast.transferTime(),true)
  return
 }
 select(+tag.value)
 prepareNext()
 markSource()
}
const gainMode=el('rg').form.elements.namedItem('gainMode')
el('rg').onchange=()=>{
 if(cast.device||secret!==null){
  gainMode.value=el('rg').dataset.frozenMode||gainMode.value
  return
 }
 trialRequest++
 el('testError').textContent=''
 playerAccount.save('gain',gainMode.value)
 refreshCorrection()
}
function refreshCorrection(){
 cancelNext()
 const pending=channels.some(c=>!c.started)
 for(const c of channels){c.info=null;c.db=0}
 signalPath.refresh()
 volume(true)
 if(pending&&el('play').textContent==='Pause')play()
 else prepareNext()
}
el('time').oninput=e=>{
 if(cast.device)return
 listening.local(false)
 listening.seek()
 const time=+e.target.value
 channels.forEach(c=>c.audio.currentTime=time)
 listening.local()
 prepareNext()
 el('elapsed').textContent=clock(time)
 el('time').setAttribute('aria-valuetext',clock(time)+playerText(' sur ',' of ')+el('duration').textContent)
 waveform.position()
}
el('prev').onclick=()=>load(at-1)
el('next').onclick=()=>load(at+1)
el('play').onclick=()=>cast.device?cast.toggle():el('play').textContent==='Pause'?(pause(),playerResume.save()):play()
// Mask only the visual dock. Media Session, remote output and queue stay live.
function emptyPlayer(){
 const dock=el('dock')
 dock.classList.add('emptyPlayer')
 dock.hidden=false
 at=0
 compareQueue=comparison=false
 el('nowHeart').hidden=true
 el('play').disabled=true
 el('play').textContent=playerText('Lecture','Play')
 el('playing').title=''
 for(const id of ['track','artist','recordName']){
  el(id).removeAttribute('href')
  el(id).removeAttribute('title')
  el(id).textContent=''
 }
 el('track').textContent=playerText('File vide','Empty queue')
 el('artist').textContent=playerText('Choisis un titre dans la bibliothèque','Choose a track in the library')
 el('artwork').removeAttribute('src')
 el('queue').replaceChildren()
 el('queue').textContent=playerText('Ajoute un album ou une piste pour commencer.','Add an album or a track to get started.')
 setPanel(playerAccount.expanded())
 syncHeaderPlayer()
}
function restoreLayout(){
 emptyPlayer()
 if(playerAccount.read('layout')==='solo'&&!playerAccount.masked)playerOnly(true)
}
function syncHeaderPlayer(){
 const doc=screenView.contentDocument
 const header=doc?.querySelector('header .bar')
 let group=doc?.getElementById('headerPlayer')
 const mirror=window.sharedOutput?.remote
 const hidden=playerAccount.masked||(!mirror&&!queue.length&&!playerAccount.read('layout')&&playerAccount.read('masked')===null)
 const masked=!!header&&!el('dock').hidden&&hidden&&!compareQueue&&!previousView
 el('dock').classList.toggle('masked',masked)
 if(!masked){group?.dispose?.();group?.remove();return}
 if(!group){
  group=doc.createElement('div')
  group.id='headerPlayer'
  group.setAttribute('role','group')
  group.setAttribute('aria-label',playerText('Lecteur','Player'))
  group.innerHTML='<button type="button"></button><button type="button"><span class="headerTrack"><b dir="auto"></b></span><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m5 9 7 7 7-7"/></svg></button>'
  const viewport=group.querySelector('.headerTrack'),label=viewport.firstChild
  function measure(){
   const distance=viewport.clientWidth-label.offsetWidth
   label.style.setProperty('--shift',Math.min(0,distance)+'px')
   label.classList.toggle('marquee',distance<0)
  }
  const observer=new ResizeObserver(measure)
  observer.observe(viewport)
  observer.observe(label)
  group.dispose=()=>observer.disconnect()
  group.firstChild.onclick=()=>window.sharedOutput?.remote?sharedOutput.command('toggle'):el('play').click()
  group.lastChild.onclick=()=>{
   playerAccount.save('masked','0')
   playerAccount.save('layout','bar')
   syncHeaderPlayer()
   const target=window.sharedOutput?.remote?document.querySelector('#sessionView [data-act=expand]'):el('expand')
   target?.focus({preventScroll:true})
  }
  header.append(group)
 }
 const restore=group.lastChild
 const track=mirror?mirror.tracks[mirror.index]?.title:queue[at]?.title
 const name=group.querySelector('.headerTrack b')
 if(name.textContent!==(track||''))name.textContent=track||''
 name.parentElement.hidden=!track
 const action=playerText('Afficher le lecteur','Show player')
 restore.title=track?track+' · '+action:action
 restore.setAttribute('aria-label',action)
 name.id='headerTrackName'
 restore.setAttribute('aria-describedby',name.id)
 const toggle=group.firstChild
 toggle.hidden=!masked||(!mirror&&!queue.length)
 const label=mirror?(mirror.playing?'Pause':playerText('Lecture','Play')):el('play').textContent
 toggle.disabled=!mirror&&el('play').disabled
 toggle.title=label
 toggle.setAttribute('aria-label',label)
 toggle.textContent=label==='Pause'?'Ⅱ':'▶'
}
function maskPlayer(){
 if(!el('panel').hidden||previousView||compareQueue)return
 playerAccount.save('layout','bar')
 playerAccount.save('masked','1')
 syncHeaderPlayer()
 screenView.contentDocument?.querySelector('#headerPlayer button:not([hidden])')?.focus({preventScroll:true})
}
new MutationObserver(syncHeaderPlayer).observe(el('play'),{childList:true,attributes:true,attributeFilter:['disabled']})
new MutationObserver(syncHeaderPlayer).observe(el('dock'),{attributes:true,attributeFilter:['hidden']})
// Keep the iframe mounted at its current height. No playback event is needed
// to move between the persistent bar and the player-only layout.
let previousView=null
function playerOnly(open){
 if(open===!!previousView)return
 playerAccount.save('layout',open?'solo':'bar')
 const editing=!el('soundPanel').hidden
 const dock=el('dock')
 if(open){
  previousView={expanded:editing?returnToQueue:!el('panel').hidden,scroll:dock.scrollTop}
  screenView.style.flex='0 0 '+screenView.offsetHeight+'px'
  screenView.inert=true
 }
 document.body.classList.toggle('playerOnly',open)
 el('playerHeader').hidden=!open
 el(open?'detach':'detachBar').before(el('transitions'))
 el('compact').hidden=open
 if(open){
  dock.scrollTop=0
  el('returnPage').focus({preventScroll:true})
  const expanded=playerAccount.expanded(previousView.expanded)
  if(editing)returnToQueue=expanded
  setPanel(editing||expanded)
 }else{
  screenView.style.removeProperty('flex')
  screenView.inert=false
  if(editing)returnToQueue=previousView.expanded
  setPanel(editing||previousView.expanded)
  dock.scrollTop=previousView.scroll
  previousView=null
  el('compact').focus({preventScroll:true})
 }
 syncHeaderPlayer()
}
el('playing').addEventListener('click',event=>{
 const link=event.target.closest('.now a[href]')
 if(!link||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return
 event.preventDefault()
 playerOnly(false)
 setPanel(false)
 screenView.src=link.href+'&embedded=1'
})
el('compact').onclick=()=>playerOnly(true)
for(const [id,label,action] of [
 ['openSolo',playerText('Lecteur seul','Player only'),()=>playerOnly(true)],
 ['headerShortcut',playerText('Réduire dans l’en-tête sans arrêter la lecture','Move to header without stopping playback'),maskPlayer]
]){
 el(id).title=label
 el(id).setAttribute('aria-label',label)
 el(id).onclick=action
}
el('returnPage').onclick=()=>playerOnly(false)
el('stopPlayback').onclick=()=>{
 window.supraRadio?.cancel()
 listening.finish('stop')
 if(cast.device)return cast.halt()
 pause()
 for(const {audio} of channels)audio.currentTime=0
 el('time').value=0
 el('clock').textContent='0:00 / '+el('duration').textContent
}
el('clearQueue').onclick=()=>{
 el('clearInfo').textContent=(queue.length===1?playerText('Le titre sera retiré','The track will be removed'): playerText('Les ','All ')+queue.length+playerText(' titres seront retirés',' tracks will be removed'))+playerText(' du lecteur. Ta bibliothèque et tes playlists restent intactes.',' from the player. Your library and playlists will stay intact.')
 el('clearDialog').showModal()
}
el('keepQueue').onclick=()=>el('clearDialog').close()
el('close').onclick=()=>{
 window.supraRadio?.cancel()
 el('clearDialog').close()
 playerOnly(false)
 listening.finish('stop')
 cast.reset()
 stop()
 playerResume.forget()
 window.sharedOutput?.cleared()
 queue=[]
 eqTrackChanged()
 emptyPlayer()
 const doc=screenView.contentDocument
 const target=playOrigin?.isConnected&&playOrigin.ownerDocument===doc&&playOrigin.getClientRects().length&&playOrigin!==doc.body?playOrigin:doc.querySelector('header .brand')
 ;(target||screenView).focus()
 playOrigin=null
}
el('expand').onclick=()=>{
 if(!el('soundPanel').hidden){
  returnToQueue=true
  soundDrawer(false)
 }else choosePanel(el('panel').hidden)
}
document.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||e.defaultPrevented||el('transitionDialog').open||el('gainInfo').open||el('outputs').open||el('clearDialog').open||el('dock').hidden||el('dock').classList.contains('masked'))return
 if(!el('soundPanel').hidden){
  if(!el('blind').hidden)el('leaveTest').click()
  else soundDrawer(false)
 }else if(previousView){
  playerOnly(false)
 }else if(!el('panel').hidden){
  choosePanel(false)
  el('expand').focus()
 }
})
el('random').onclick=()=>{
 if(queue.length-at>2)for(const item of queue.slice(at+1)){
  delete item.eqAlbum
  delete item.eqAnchor
 }
 for(let i=queue.length-1;i>at+1;i--){
  const j=at+1+Math.floor(Math.random()*(i-at))
  ;[queue[i],queue[j]]=[queue[j],queue[i]]
 }
 draw()
 refreshCorrection()
}
el('gainHelp').onclick=()=>{
 const info=channels[selected]?.info
 const current=cast.device?playerText('DLNA · Aucune correction locale','DLNA · No local adjustment'):
  [transition.autoGain&&!comparison?playerText('Automatique','Automatic'):el('rg').querySelector(':checked').parentElement.textContent,correction(at)==='off'?'':el('gain').textContent,
   info?.effective==='track'&&gainMode.value==='album'?playerText('Correction par piste','Track gain'):null,info?.reason].filter(Boolean).join(' · ')
 const limited=info&&Number.isFinite(info.requestedDb)&&Math.abs(info.requestedDb-info.db)>.01
 el('gainCurrent').textContent=current+(limited?' · '+signalPath.db(info.requestedDb)+playerText(' demandés',' requested'):'')
 el('gainInfo').showModal()
}
function testView(active,result=false){
 el('testError').textContent=''
 if(active&&!result)el('rg').dataset.frozenMode=gainMode.value
 else delete el('rg').dataset.frozenMode
 el('audioSettings').hidden=active
 el('audioSummary').disabled=active
 el('blind').hidden=!active
 el('listenRow').hidden=el('guessRow').hidden=result
 el('retryTest').hidden=!result
}
function listenTo(id,index){
 select(index)
 for(const button of el('listenRow').querySelectorAll('button')){
  button.setAttribute('aria-pressed',String(button.id===id))
 }
}
el('trial').onclick=el('retryTest').onclick=async()=>{
 const request=++trialRequest,pair=channels.slice(0,2)
 el('testError').textContent=''
 const ready=()=>pair.length===2&&pair.every(c=>c.audio.readyState>=2&&Number.isFinite(c.audio.duration)&&c.audio.duration>0&&c.info)
 const deadline=performance.now()+2500
 while(!ready()&&!pair.some(c=>c.audio.error)&&performance.now()<deadline){
  if(!el('testError').textContent)el('testError').textContent=playerText('Préparation des deux sources…','Preparing both sources…')
  await new Promise(resolve=>setTimeout(resolve,50))
  if(request!==trialRequest)return
 }
 const gainMissing=correction(at)!=='off'&&pair.some(c=>!c.info||c.info.failed)
 if(!ready()||pair.some(c=>c.audio.error)||gainMissing){
  el('testError').textContent=gainMissing?playerText('ReplayGain indisponible. Réessaie ou désactive la correction pour comparer.','ReplayGain unavailable. Try again or turn off gain adjustment to compare.'):playerText('Deux sources chargées sont nécessaires.','Two loaded sources are required.')
  return
 }
 el('answer').textContent=''
 cancelNext()
 if(window.supraListenActive?.(listening.stream()))listening.finish('stop')
 comparison=true
 listening.reset()
 systemMedia.clear()
 secret=crypto.getRandomValues(new Uint8Array(1))[0]%2
 testView(true)
 if(referenceAudio().currentTime>=commonEnd())for(const c of pair)c.audio.currentTime=0
 updateTimeline()
 listenTo('listenA',0)
 choices()
 el('listenA').focus()
 el('blind').scrollIntoView({block:'nearest'})
}
el('leaveTest').onclick=()=>{
 trialRequest++
 secret=null
 el('answer').textContent=''
 testView(false)
 eqTrackChanged()
 choices()
 el('trial').focus()
}
el('x').onclick=()=>listenTo('x',secret)
for(const [i,label] of ['A','B'].entries()){
 el('listen'+label).onclick=()=>listenTo('listen'+label,i)
 el('guess'+label).onclick=()=>{
  el('answer').textContent=(i===secret?playerText('Bonne réponse','Correct answer'):playerText('Réponse incorrecte','Incorrect answer'))+' · X = '+(secret?'B':'A')+' · '+channels[secret].label
  secret=null
  testView(true,true)
  eqTrackChanged()
  choices()
  el('retryTest').focus()
 }
}
function renderTime(position,duration){
 el('time').max=duration
 el('time').value=position
 el('clock').textContent=clock(position)+' / '+clock(duration)
}
function updateTimeline(){
 systemMedia.sync()
 if(cast.device)return
 const main=referenceAudio()
 if(!main||!Number.isFinite(main.duration))return
 const duration=secret===null?main.duration:commonEnd()
 if(secret!==null&&!main.paused&&main.currentTime>=duration)return endExcerpt()
 listening.local()
 renderTime(Math.min(main.currentTime,duration),duration)
 if(!main.paused)for(const {audio} of channels){
  if(audio!==main&&audio.readyState>=2&&Math.abs(audio.currentTime-main.currentTime)>.08)audio.currentTime=main.currentTime
 }
}
setInterval(updateTimeline,250)

// The persistent player owns the OS controls, including when its iframe navigates.
const systemMedia=(()=>{
 const session=navigator.mediaSession
 if(!session||window!==parent)return {clear(){},sync(){}}
 let current=null,lastPosition=null
 const local=()=>playerAccount.active&&!cast.device&&secret===null&&channels.length&&queue[at]
 function seek(seconds){
  const duration=referenceAudio()?.duration
  if(!Number.isFinite(seconds)||!Number.isFinite(duration)||duration<=0)return
  renderTime(Math.max(0,Math.min(seconds,duration)),duration)
  el('time').dispatchEvent(new Event('input'))
 }
 const actions={
  play:()=>{if(referenceAudio().paused)play()},
  pause:()=>{pause();playerResume.save()},
  stop:()=>el('stopPlayback').click(),
  nexttrack:()=>el('next').click(),previoustrack:()=>el('prev').click(),
  seekto:e=>seek(e.seekTime),
  seekforward:e=>seek(referenceAudio().currentTime+(e.seekOffset??10)),
  seekbackward:e=>seek(referenceAudio().currentTime-(e.seekOffset??10))
 }
 function bind(enabled){
  for(const [key,fn] of Object.entries(actions)){
   try{session.setActionHandler(key,enabled?e=>{if(current&&local()===current)fn(e)}:null)}catch{}
  }
 }
 function clear(){
  if(!current)return
  current=lastPosition=null
  bind(false)
  try{session.metadata=null}catch{}
  try{session.playbackState='none'}catch{}
  try{session.setPositionState?.()}catch{}
 }
 function sync(){
  const track=local()
  if(!track)return clear()
  const audio=referenceAudio()
  if(current!==track){
   clear()
   current=track
   bind(true)
   const artwork=track.cover!=null?[{src:new URL('/demo/art.svg#'+encodeURIComponent(track.cover),location.href).href}]:[]
   try{session.metadata=new MediaMetadata({title:track.title||'SupraBox',artist:track.artist||'',album:track.album||'',artwork})}catch{}
  }
  const state=audio.paused?'paused':'playing'
  try{if(session.playbackState!==state)session.playbackState=state}catch{}
  const {duration,currentTime}=audio
  if(!Number.isFinite(duration)||duration<=0||!Number.isFinite(currentTime))return
  const key=[state,duration,Math.floor(currentTime)].join('/')
  if(lastPosition===key)return
  lastPosition=key
  try{session.setPositionState?.({duration,position:Math.max(0,Math.min(duration,currentTime)),playbackRate:audio.playbackRate||1})}catch{}
 }
 window.addEventListener('pagehide',clear)
 return {clear,sync}
})()
