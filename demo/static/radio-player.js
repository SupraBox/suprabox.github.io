// Loaded after player-access.js in the persistent, authenticated player only.
;(()=>{
 const uiText=window.supraT||(fr=>fr)
 if(window!==parent||window.supraRadio)return
 let station=null
 const allowed=()=>window.supraModules?.playlists!==false
 // A new embedded page may carry updated switches while the player stays alive.
 document.getElementById('screen')?.addEventListener('load',event=>{
  const enabled=event.target.contentWindow?.supraModules?.playlists
  if(typeof enabled==='boolean'){
   window.supraModules={...window.supraModules,playlists:enabled}
   if(!enabled)manualAppend()
   if(!enabled)cancel()
   syncContinuous()
  }
 })

 function cancel(){
  station?.request?.abort()
  station=null
 }
 function valid(s){
  if(station!==s)return false
  if(!allowed()||!playerAccount.active||queue!==s.queue){
   cancel()
   return false
  }
  return true
 }
 function notify(text){
  const child=screenView.contentDocument?.getElementById('feedback')
  if(child)child.textContent=text
  if(!el('dock').hidden){
   const notice=el('windowNotice')
   notice.textContent=text
   setTimeout(()=>{if(notice.textContent===text)notice.textContent=''},6000)
  }
 }
 const toggle=el('continuous')
 const continuous=()=>allowed()&&playerAccount.active&&playerAccount.read('continuous')!=='0'
 function syncContinuous(){
  if(!toggle)return
  toggle.hidden=!allowed()||!playerAccount.active
  toggle.setAttribute('aria-pressed',String(continuous()))
  toggle.title=continuous()?uiText('Lecture continue · Titres similaires après l’album','Continuous play · Similar tracks after the album'):
   uiText('Lecture continue désactivée · Arrêt après l’album','Continuous play off · Stop after the album')
  toggle.setAttribute('aria-label',toggle.title)
 }
 function manualAppend(){
  if(station?.auto)cancel()
  if(queue[at+1]?.autoRadio&&at+2===queue.length){
   cancelNext()
   queue.pop()
   return true
  }
  return false
 }
 if(toggle)toggle.onclick=()=>{
  playerAccount.save('continuous',continuous()?'0':'1')
  syncContinuous()
  if(!continuous()&&manualAppend())draw()
  if(continuous())advance()
 }
 syncContinuous()
 function advance(){
  if(station&&!valid(station))return advance()
  if(!station&&continuous()&&at===queue.length-1&&queue[at]?.eqAlbum&&
     !comparison&&!cast.device&&!window.sharedOutput?.remote){
   const fileId=queue[at].files[bestSource(queue[at].files)]?.id
   if(!libraryId(fileId))return
   const seen=queue.flatMap(t=>[...(t.skippedAlbumIds||[]),...t.files.map(f=>f.id)]).filter(libraryId)
   station={auto:true,seed:{fileId},queue,started:true,seen:[...new Set(seen)].slice(-500)}
  }
  const s=station
  if(s?.auto&&(at!==queue.length-1||!continuous()||comparison||cast.device||window.sharedOutput?.remote))return
  if(!s||!valid(s)||s.request||queue.length-at-1>3)return
  more(s)
 }
 // A slow page can arrive after the last title has finished. Resume only
 // if the listener has not since restarted, changed output or moved on.
 function ended(){
  const s=station
  if(s?.started&&valid(s)&&s.request)s.waiting={generation,playbackIntent,at}
 }
 async function more(s){
  if(!valid(s))return
  const request=s.request=new AbortController()
  const timer=setTimeout(()=>request.abort(),15000)
  try{
   const response=await fetch(s.seed?'/api/music/radio':'/api/music/recommendations',{
    method:'POST',cache:'no-store',signal:request.signal,
    headers:{'Content-Type':'application/json','X-SupraBox':playerAccount.csrf},
    body:JSON.stringify({...s.seed,count:s.auto?1:15,seen:s.seen})
   })
   if(!valid(s))return
   if(!response.ok){
    if(response.status===401||response.status===403)await playerAccount.verify()
    throw Error()
   }
   const {tracks,seen,exhausted}=await response.json()
   if(!valid(s)||!await playerAccount.verify()||!valid(s))return
   if(!Array.isArray(tracks)||tracks.length>15||!Array.isArray(seen)||seen.length>500||
      !seen.every(id=>typeof id==='string'&&id.length<=128)||typeof exhausted!=='boolean')throw Error()
   const used=new Set([...s.seen,s.seed?.fileId])
   const items=[]
   for(const t of tracks){
    if(typeof t?.fileId!=='string'||!libraryId(t.fileId)||used.has(t.fileId))continue
    used.add(t.fileId)
    const files=Array.isArray(t.files)?t.files.filter(f=>libraryId(f?.id)&&['FLAC','Opus','MP3'].includes(f.codec)):
     [{id:t.fileId,codec:'Audio',seconds:t.durationMs>0?t.durationMs/1000:undefined}]
    if(!files.length)continue
    items.push({...(s.auto?{autoRadio:true}:{}),title:t.title||uiText('Titre inconnu','Unknown track'),artist:t.artist||'',cover:t.fileId,files})
   }
   if(s.auto&&(items.length>1||cast.device||window.sharedOutput?.remote||comparison)){cancel();return}
   if(!items.length){
    if(!s.started)notify(uiText('Aucun titre disponible pour cette radio.','No tracks available for this station.'))
    cancel()
    return
   }
   s.seen=seen
   const waiting=s.waiting
   s.waiting=null
   if(s.started){
    // Retain the current occurrence and the upcoming titles. Keep resume
    // checkpoints within the player's 500-track limit on long sessions.
    const trim=Math.max(0,Math.min(at,queue.length+items.length-500))
    if(trim){queue.splice(0,trim);at-=trim}
    window.supraPlay(items,true)
    if(waiting&&waiting.generation===generation&&waiting.playbackIntent===playbackIntent&&
       waiting.at===at+trim&&at+1<queue.length){
     playerResume.begin(false)
     load(at+1)
    }
   }else{
    window.supraPlay(items)
    s.queue=queue
    s.started=true
   }
   if(exhausted)cancel()
   return items.length
  }catch{
   if(valid(s)){
    notify(s.started?uiText('Suite de la radio indisponible. La file reste lisible.','More radio tracks unavailable. You can still play the queue.'):uiText('Impossible de démarrer la radio.','Could not start radio.'))
    cancel()
   }
  }finally{
   clearTimeout(timer)
   s.request=null
  }
 }

 function continueSelection(seen){
  if(!allowed()||!playerAccount.active||!queue.length||!Array.isArray(seen)||!seen.length||
     seen.length>500||!seen.every(libraryId)||!queue.at(-1).files.some(f=>f.id===seen.at(-1)))return
  cancel()
  station={seed:null,seen:[...seen],queue,started:true}
  advance()
 }
 function snapshot(){
  if(station?.started&&valid(station))return {seed:station.seed,seen:station.seen,auto:!!station.auto,pending:!!station.auto&&!!queue.at(-1)?.autoRadio&&at<queue.length-1}
 }
 function restore({seed,seen,auto=false,pending=false}){
  if(!allowed()||!playerAccount.active||!queue.length||!Array.isArray(seen)||seen.length>500||!seen.every(libraryId))return
  if(seed!==null){
   if(libraryId(seed?.fileId))seed={fileId:seed.fileId}
   else if(typeof seed?.artist==='string'&&seed.artist.trim())seed={artist:seed.artist}
   else if(seed?.zone)seed={zone:seed.zone}
   else return
  }
  cancel()
  if(auto&&(!continuous()||!seed?.fileId))return
  if(auto&&pending&&at<queue.length-1)queue.at(-1).autoRadio=true
  station={seed,seen,queue,started:true,auto}
  advance()
 }
 async function startZone(zone){
  if(!allowed()||!playerAccount.active)return
  cancel()
  const s=station={seed:{zone},seen:[],queue,started:false}
  return more(s)
 }
 window.supraRadio={manualAppend,syncContinuous,startZone,advance,ended,cancel,continueSelection,snapshot,restore}
 window.addEventListener('pagehide',cancel)
 window.addEventListener('message',event=>{
  if(event.origin!==location.origin||!screenView.contentWindow||event.source!==screenView.contentWindow||
     !allowed()||!playerAccount.active||event.data?.type!=='supra-radio')return
  const data=event.data
  if(('fileId' in data)===('artist' in data))return
  let seed
  if(typeof data.fileId==='string'&&libraryId(data.fileId))seed={fileId:data.fileId}
  else if(typeof data.artist==='string'&&data.artist.trim())seed={artist:data.artist.trim()}
  else return
  cancel()
  station={seed,seen:[],queue,started:false}
  more(station)
 })
})()
