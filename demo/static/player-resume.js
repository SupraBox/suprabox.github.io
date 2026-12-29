// The listener opts in per browser. The server binds each checkpoint to the
// authenticated account and an HttpOnly cookie. Never persist URLs or titles here.
const playerResume=(()=>{
 const uiText=window.supraT||(fr=>fr)
 const box=el('resumeQueue'),status=el('resumeStatus'),url='/api/playlists/resume'
 const ids=new WeakMap()
 let revision=null,eligible=true,pending=Promise.resolve(),previous='',blocked=false
 function occurrence(track,fileId){
  if(ids.get(track)?.fileId!==fileId){
   const occurrenceId=Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')
   ids.set(track,{fileId,occurrenceId})
  }
  return ids.get(track)
 }
 async function request(body){
  const res=await fetch(url,body?{
   method:'POST',keepalive:body.action!=='reload',headers:{'Content-Type':'application/json','X-SupraBox':playerAccount.csrf},
   body:JSON.stringify({...body,revision})
  }:{cache:'no-store'})
  if(!res.ok)throw Error(res.status===409?uiText('File modifiée ailleurs. Recharge la page.','The queue changed elsewhere. Reload the page.'):uiText('Reprise indisponible. Recharge la page.','Resume unavailable. Reload the page.'))
  const result=await res.json()
  if(body?.action!=='reload')revision=result.revision
  return result
 }
 function run(task){
  pending=pending.then(async()=>{
   if(!blocked&&playerAccount.active)await task()
  }).catch(error=>{
   blocked=true
   status.textContent=error.message
  })
 }
 // One-shot state for this tab only. Never put titles, URLs or credentials in storage.
 const tabKey='supra.reload.queue'
 let account
 function capture(){
  try{
   sessionStorage.removeItem(tabKey)
   if(!account||!eligible||!playerAccount.active||cast.device||comparison||secret!==null||
      !queue.length||queue.length>500||!channels.length)return
   const items=queue.map((track,i)=>occurrence(track,track.files[i===at?selected:bestSource(track.files)].id))
   if(!items.every(t=>libraryId(t.fileId)))return
   const audio=referenceAudio(),positionMs=Math.floor(audio.currentTime*1000)
   if(!Number.isSafeInteger(positionMs)||positionMs<0||audio.ended)return
   const variants=items.filter((_,i)=>queue[i].files.length>1).map(t=>t.occurrenceId)
   const albums=Object.fromEntries(items.flatMap((t,i)=>queue[i].eqAlbum?[[t.occurrenceId,[queue[i].eqAlbum,queue[i].eqAnchor]]]:[]))
   const body={action:'reload',variants,queue:items,currentId:items[at].occurrenceId,positionMs}
   sessionStorage.setItem(tabKey,JSON.stringify({account,albums,time:Date.now(),playing:!audio.paused,radio:window.supraRadio?.snapshot(),body}))
  }catch{ /* Private browsing may disable storage. */ }
 }
 window.addEventListener('pagehide',capture)
 function take(){
  try{
   const value=sessionStorage.getItem(tabKey)
   sessionStorage.removeItem(tabKey)
   if(!value||performance.getEntriesByType('navigation')[0]?.type!=='reload')return
   const tab=JSON.parse(value)
   if(tab.account===account&&tab.body?.action==='reload'&&Date.now()-tab.time<60000)return tab
  }catch{}
 }
 function start(enabled,owner,role){
  account=JSON.stringify([owner,role])
  box.checked=enabled
  const tab=take()
  if(!enabled&&!tab)return
  const initial=generation
  run(async()=>{
   let saved,fromTab=false
   if(tab){
    try{saved=await request(tab.body);fromTab=true}
    catch(error){status.textContent=error.message}
   }
   if(enabled){
    try{const persistent=await request();if(!saved)saved=persistent}
    catch(error){if(!saved)throw error;status.textContent=error.message}
   }
   if(!saved?.queue?.length||(!tab&&!box.checked)||queue.length||!await playerAccount.verify()||
      queue.length||generation!==initial||(!tab&&!box.checked))return
   queue=saved.queue.map(item=>{
    const track={title:item.title,artist:item.artist,cover:item.fileId,
     files:item.files?.length?item.files:[{id:item.fileId,codec:item.codec,seconds:item.durationMs/1000}]}
    const run=fromTab&&tab.albums?.[item.occurrenceId]
    if(Array.isArray(run)&&run.every(x=>typeof x==='string'&&libraryId(x))&&run.length===2){
     ;[track.eqAlbum,track.eqAnchor]=run
    }
    ids.set(track,{fileId:item.fileId,occurrenceId:item.occurrenceId})
    return track
   })
   const index=saved.queue.findIndex(t=>t.occurrenceId===(saved.currentId||saved.suggestedId))
   el('panel').hidden=!playerAccount.expanded()
   const resume=fromTab&&tab.playing&&saved.currentId===tab.body.currentId&&saved.currentId
   const pos=Math.max(index,0)
   const source=queue[pos].files.findIndex(f=>f.id===saved.queue[pos].fileId)
   load(pos,source<0?undefined:source,resume?null:saved.positionMs/1000,null,saved.positionMs/1000)
   if(fromTab&&tab.radio)window.supraRadio?.restore(tab.radio)
   if(resume&&context?.state==='suspended'){
    const run=generation
    setTimeout(()=>{
     if(run!==generation||context?.state!=='suspended'||cast.device)return
     pause()
     el('source').textContent=uiText('File restaurée · appuie sur Lecture','Queue restored · press Play')
    },600)
   }
   if(saved.unavailable)status.textContent=saved.unavailable+uiText(' piste(s) indisponible(s)',' unavailable track(s)')
  })
 }
 function write(body){
  const value=JSON.stringify(body)
  if(previous===value)return
  previous=value
  run(async()=>{
   if(revision)await request(body)
  })
 }
 function save(){
  if(!box.checked||!eligible||!playerAccount.active||cast.device||secret!==null||!queue.length||!channels.length)return
  if(queue.length>500){status.textContent=uiText('Reprise limitée à 500 pistes.','Resume is limited to 500 tracks.');return}
  const items=queue.map((track,i)=>occurrence(track,track.files[i===at?selected:bestSource(track.files)].id))
  if(items.some(t=>!/^[a-f0-9]{32}$/.test(t.fileId)))return
  const audio=referenceAudio(),positionMs=Math.floor(audio.currentTime*1000)
  if(!Number.isSafeInteger(positionMs)||positionMs<0||positionMs>=audio.duration*1000)return
  write({action:'save',queue:items,currentId:items[at].occurrenceId,positionMs})
 }
 function forget(){
  if(box.checked&&eligible)write({action:'forget'})
  eligible=false
 }
 box.onchange=()=>{
  playerAccount.save('resume',box.checked?'1':'0')
  status.textContent=''
  if(box.checked){
   run(async()=>{if(!revision)await request()})
   save()
  }else{
   write({action:'forget'})
  }
 }
 setInterval(save,10000)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)save()})
 window.addEventListener('pagehide',save)
 return {start,forget,save,begin(compare){eligible=!compare}}
})()
