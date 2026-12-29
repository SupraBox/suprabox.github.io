// No persistent grant. Each shared tab keeps its lease in memory only.
;(()=>{
 const t=playerText
 const labels={
  empty:t('File vide','Empty queue'),playing:t('En lecture','Playing'),paused:t('En pause','Paused'),
  ok:t('Commande exécutée.','Command completed.'),
  unavailable:t('Commande indisponible sur ce lecteur.','Command unavailable on this player.'),
  gesture:t('Appuie sur Lecture dans le navigateur partagé.','Press Play in the shared browser.'),
  failed:t('Échec de la commande.','Command failed.'),
  expired:t('Commande expirée, résultat inconnu.','Command timed out, outcome unknown.')
 }
 const lost=t('Navigateur indisponible. Actualise la liste.','Browser unavailable. Refresh the list.')
 const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))
 let local=null,refreshId=0
 function node(parent,tag,text=''){
  const item=document.createElement(tag)
  item.textContent=text
  parent.append(item)
  return item
 }
 const box=el('outputs'),web=el('browserRemote')
 el('outputTitle').textContent=t('Mes appareils','My devices')
 const destinations=node(web,'section')
 const message=node(web,'p')
 message.setAttribute('role','status')
 const controlsBox=node(web,'details')
 node(controlsBox,'summary',t('Télécommande et nom de cet appareil','Remote controls and device name'))
 const form=node(controlsBox,'form')
 const name=node(form,'input')
 name.placeholder=t('Nom du navigateur','Browser name')
 name.setAttribute('aria-label',name.placeholder)
 name.maxLength=48
 name.required=true
 const share=node(form,'button')
 const info=node(controlsBox,'p')
 info.setAttribute('role','status')
 const bar=node(controlsBox,'div')
 node(bar,'h3',t('Télécommandes disponibles','Remote controls available'))
 const refresh=node(bar,'button',t('Actualiser','Refresh'))
 const list=node(controlsBox,'section')
 function state(){
  if(!playerAccount.active||cast.device||comparison||secret!==null)return 'unavailable'
  const main=channels[selected]
  if(!main||!queue[at])return 'empty'
  return main.audio.paused?'paused':'playing'
 }
 async function api(data,keepalive=false){
  if(!playerAccount.active)throw Error()
  const response=await fetch('/api/player/browsers',{method:'POST',keepalive,cache:'no-store',
   signal:AbortSignal.timeout(4500),headers:{'Content-Type':'application/json','X-SupraBox':playerAccount.csrf},
   body:JSON.stringify(data)})
  if(!response.ok)throw Error()
  return response.json()
 }
 function paint(){
  name.disabled=!!local
  share.textContent=local?t('Arrêter le partage','Stop sharing'):t('Partager cet onglet','Share this tab')
  info.textContent=local?t('Partage actif pour cette session.','Sharing active for this session.'):t('Partage désactivé.','Sharing off.')
 }
 function stopSharing(){
  const old=local
  local=null
  paint()
  if(old)api({...old,action:'close'},true).catch(()=>{})
 }
 const reloadKey='supra.reload.remote'
 function suggestedName(){
  const ua=navigator.userAgent
  const device=/iPad/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1)?'iPad':
   /iPhone/.test(ua)?'iPhone':/Android/.test(ua)?'Android':/Macintosh/.test(ua)?'Mac':
   /Windows/.test(ua)?'PC':/CrOS/.test(ua)?'Chromebook':/Linux/.test(ua)?'Linux':''
  const browser=/Edg/.test(ua)?'Edge':/Firefox|FxiOS/.test(ua)?'Firefox':
   /Chrome|CriOS/.test(ua)?'Chrome':/Safari/.test(ua)?'Safari':t('Navigateur','Browser')
  return [device,browser].filter(Boolean).join(' · ')
 }
 window.addEventListener('pagehide',()=>{
  try{
   sessionStorage.removeItem(reloadKey)
   if(local?.ticket&&playerAccount.active){
    sessionStorage.setItem(reloadKey,JSON.stringify({id:local.id,ticket:local.ticket}))
    local=null
    return
   }
  }catch{}
  stopSharing()
 })
 function activate(result){
  local={id:result.id,lease:result.lease,ticket:result.ticket}
  name.value=result.name||name.value.trim()
  playerAccount.save('remoteName',name.value)
  paint()
  poll(local)
 }
 async function restore(){
  let saved
  try{
   saved=sessionStorage.getItem(reloadKey)
   sessionStorage.removeItem(reloadKey)
  }catch{}
  if(!saved||performance.getEntriesByType('navigation')[0]?.type!=='reload')return
  share.disabled=true
  try{
   const {id,ticket}=JSON.parse(saved)
   if(!await playerAccount.verify())return
   activate(await api({action:'resume',id,ticket,state:state()}))
   if(box.open)update()
  }catch{paint()}
  finally{share.disabled=false}
 }
 restore()
 async function execute(verb,lease,deadline){
  const before=state()
  if(!['paused','playing'].includes(before)||performance.now()>=deadline)return 'unavailable'
  if(verb==='pause'){pause();playerResume.save();return 'ok'}
  if(verb==='next'||verb==='previous'){
   const index=at+(verb==='next'?1:-1)
   if(!queue[index])return 'unavailable'
   load(index,undefined,0)
   if(before==='paused')return 'ok'
  }else if(verb!=='play')return 'unavailable'
  else if(before==='playing')return 'ok'
  const main=channels[selected]
  main.playResult='pending'
  play()
  const run=generation
  while(main===channels[selected]&&local===lease&&playerAccount.active&&!cast.device&&!comparison&&secret===null){
   if(['gesture','failed'].includes(main.playResult))return main.playResult
   if(main.playResult==='ok'&&!main.audio.paused&&context.state!=='suspended')return 'ok'
   if(performance.now()>=deadline){
    pause()
    return context.state==='suspended'?'gesture':'failed'
   }
   await sleep(60)
  }
  if(run===generation&&!cast.device&&main===channels[selected]&&main.playResult==='pending')pause()
  return 'unavailable'
 }
 async function poll(lease){
  if(local!==lease)return
  try{
   const sent=performance.now()
   const cmd=await api({...lease,action:'poll',state:state()})
   if(local!==lease)return
   if(cmd.verb){
    let result='failed'
    try{result=await execute(cmd.verb,lease,sent+Math.min(4500,cmd.remainingMs-350))}catch{}
    if(local!==lease)return
    if(result==='gesture'){
     info.textContent=labels.gesture
     el('source').textContent=labels.gesture
    }
    await api({...lease,action:'ack',receipt:cmd.receipt,state:state(),result})
   }
   setTimeout(()=>poll(lease),1500)
  }catch{
   if(local===lease){
    stopSharing()
    info.textContent=t('Partage interrompu. Relance-le ici.','Sharing interrupted. Start it again here.')
   }
  }
 }
 form.onsubmit=async e=>{
  e.preventDefault()
  if(local){stopSharing();return}
  if(!name.value.trim())return name.focus()
  share.disabled=true
  try{
   activate(await api({action:'share',name:name.value.trim(),state:state()}))
  }catch{info.textContent=lost}
  finally{share.disabled=false}
 }
 async function send(id,verb){
  list.inert=refresh.disabled=true
  message.textContent=t('En attente du lecteur…','Waiting for player…')
  try{
   const {receipt}=await api({action:'command',id,verb})
   for(let n=0;n<18;n++){
    await sleep(500)
    const {result}=await api({action:'result',id,receipt})
    if(result!=='pending'){
     message.textContent=labels[result]||labels.failed
     return
    }
   }
   message.textContent=labels.expired
  }catch{message.textContent=lost}
  finally{
   list.inert=refresh.disabled=false
   if(box.open)update()
  }
 }
 async function update(){
  const seq=++refreshId
  try{
   const {outputs}=await api({action:'list'})
   if(seq!==refreshId)return
   list.replaceChildren()
   for(const output of outputs){
    if(output.id===local?.id)continue
    const row=node(list,'article')
    node(row,'strong',output.name+' · '+labels[output.state])
    const controls=node(row,'div')
    for(const [verb,label] of [['previous',t('Précédente','Previous')],['play',t('Lecture','Play')],['pause','Pause'],['next',t('Suivante','Next')]]){
     const b=node(controls,'button',label)
     b.disabled=!['playing','paused'].includes(output.state)
     b.onclick=()=>send(output.id,verb)
    }
   }
   if(!list.children.length)node(list,'p',t('Sur un autre appareil, ouvre Mon compte → Télécommande et partage cet onglet.','On another device, open My account → Remote control and share that tab.'))
  }catch{if(seq===refreshId)message.textContent=lost}
 }
 refresh.onclick=()=>{message.textContent='';update();wake()}
 // Same-account presence never grants transport controls.
 const strip=document.createElement('aside')
 strip.id='handoff'
 strip.hidden=true
 el('dock').before(strip)
 const description=node(strip,'span')
 description.setAttribute('role','status')
 const take=node(strip,'button',t('Reprendre ici','Continue here'))
 let attempted=null
 let device=null,last='',version=null,peers=[],transferring=false,notice='',timer,closed=false
 const label=()=>playerAccount.read('remoteName')||suggestedName()
 function snapshot(){
  if(!queue[at]||(!channels.length&&!cast.device)||compareQueue||secret!==null||queue.length>500)return null
  const files=queue.map((track,i)=>track.files[i===at?selected:bestSource(track.files)]?.id)
  const position=Math.floor(cast.device?cast.transferTime()*1000:referenceAudio().currentTime*1000)
  if(!files.every(f=>libraryId(f))||!Number.isSafeInteger(position)||position<0||position>=86400000)return null
  return {files,index:at,position,signature:[generation,playbackIntent,at,...files].join('/')}
 }
 function renderPeers(){
  const target=peers.find(p=>p.invited)||peers.find(p=>p.version)
  const ready=!!version&&!!snapshot()
  strip.hidden=!notice&&(!target||!!window.sharedOutput?.remote)
  description.textContent=notice||(target?(target.invited?t('Invitation de ','Invitation from '):t('En lecture sur ','Playing on '))+target.name:label())
  take.hidden=!target||state()==='unavailable'
  take.disabled=transferring
  take.onclick=()=>receive(target)
  if(!box.open)return
  const focus=document.activeElement?.dataset.peer
  destinations.replaceChildren()
  function row(title,track){
   const item=node(destinations,'article')
   const text=node(item,'section')
   node(text,'strong',title)
   if(track){
    node(text,'small',[track.artist,track.title].filter(Boolean).join(' · '))
    const progress=node(text,'progress')
    progress.max=track.duration||1
    progress.value=track.position
    progress.setAttribute('aria-label',track.title)
    node(text,'small',(track.playing?'▶ ':'Ⅱ ')+clock(track.position/1000)+' / '+clock(track.duration/1000))
   }else node(text,'small',t('En ligne','Online'))
   return item
  }
  row(label()+' · '+t('Ici','Here'),trackInfo())
  for(const p of peers){
   const item=row(p.name,p.track)
   if(!ready&&(!p.version||state()==='unavailable'))continue
   const b=node(item,'button',ready?t('Transférer','Transfer'):t('Reprendre ici','Continue here'))
   b.dataset.peer=p.id
   if(focus===p.id)b.focus({preventScroll:true})
   b.onclick=async()=>{
    if(!ready){el('dismiss').click();receive(p);return}
    b.disabled=true
    try{
     if(!version||snapshot()?.signature!==last)throw Error()
     await api({...device,action:'offer',peer:p.id,version})
     message.textContent=t('Transfert demandé. Si nécessaire, clique sur « Reprendre ici » sur la destination.','Transfer requested. If needed, click “Continue here” on the destination.')
    }catch{message.textContent=lost}
    finally{b.disabled=false}
   }
  }
  if(!peers.length)node(destinations,'small',t('Ouvre SupraBox sur un autre appareil du même compte.','Open SupraBox on another device with the same account.'))
 }
 function trackInfo(){
  const item=queue[at]
  if(!item||comparison||compareQueue||secret!==null||!libraryId(item.files[selected]?.id))return null
  const ms=v=>Math.max(0,Math.min(86400000,Math.floor((Number(v)||0)*1000)))
  return {title:String(item.title||'').slice(0,100),artist:String(item.artist||'').slice(0,100),
   duration:ms(item.files[selected].seconds||referenceAudio()?.duration),
   position:ms(cast.device?cast.transferTime():referenceAudio()?.currentTime),
   playing:cast.sessionInfo?.()?.playing??(el('play').textContent==='Pause')}
 }
 let checking=false
 function wake(){
  if(!checking&&!closed){clearTimeout(timer);beat()}
 }
 window.addEventListener('focus',()=>{
  if(box.open)update()
  wake()
 })
 document.addEventListener('visibilitychange',()=>{
  if(!document.hidden){if(box.open)update();wake()}
 })
 async function beat(){
  if(checking)return
  checking=true
  try{
   if(!playerAccount.active||closed)return
   if(!device){
    const joined=await api({action:'arrive'})
    if(!joined.id||!joined.lease)return
    device=joined
    last=''
   }
   const snap=snapshot(),changed=last!==(snap?.signature||'')
   if(changed)version=snap?Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join(''):null
   const shared=window.sharedOutput,stamp=shared?.stamp
   const result=await api({...device,shared:!!shared,claim:!!stamp,clear:shared?.clear,receiving:transferring,output:cast.sessionInfo?.()?.name,action:'presence',name:label(),track:trackInfo(),version,position:snap?.position,
    ...(changed&&snap?{files:snap.files,index:snap.index}:{})})
   if(closed||!playerAccount.active)return
   last=snap?.signature||''
   peers=result.peers
   if(result.stop&&snap&&snapshot()?.signature===last){
    if(cast.device)cast.sessionControl?.('stop');else pause()
    playerResume.save();version=null
    message.textContent=t('Lecture transférée.','Playback transferred.')
   }
   if(!transferring)await shared?.sync(result,device,api,wake,stamp).catch(()=>{notice=t('Session indisponible','Session unavailable')})
   const offer=peers.find(p=>p.invited&&p.offerId&&p.offerId!==attempted)
   if(offer&&!transferring&&!queue.length&&state()==='empty'){
    attempted=offer.offerId
    receive(offer,true)
   }
   renderPeers()
  }catch{
   device=null;version=null;peers=[]
   renderPeers()
  }finally{
   checking=false
   if(!closed)timer=setTimeout(beat,window.sharedOutput?.active&&peers.length?1300:version?2300:4200)
  }
 }
 window.supraTakePeer=id=>receive(peers.find(p=>p.id===id))
 async function receive(peer,automatic=false){
  if(transferring||!peer||!device||state()==='unavailable')return
  const origin=generation,bind=device
  transferring=true
  notice=t('Connexion au lecteur…','Connecting to player…')
  renderPeers()
  let started,claim,committed=false
  try{
   context??=new AudioContext()
   await Promise.race([Promise.resolve(context.resume()),sleep(1000)])
   if(context.state==='suspended')throw Error()
   const request={...bind,peer:peer.id,version:peer.version}
   const from=performance.now()
   const session=await api({...request,action:'take'})
   claim={...request,token:session.token}
   const items=session.files.map((fileId,i)=>({fileId,occurrenceId:peer.version+'-'+i}))
   const currentId=items[session.index].occurrenceId
   const response=await fetch('/api/playlists/resume',{method:'POST',signal:AbortSignal.timeout(4500),
    headers:{'Content-Type':'application/json','X-SupraBox':playerAccount.csrf},
    body:JSON.stringify({action:'reload',revision:null,queue:items,currentId,positionMs:session.position,variants:items.map(x=>x.occurrenceId)})})
   if(!response.ok)throw Error()
   const saved=await response.json()
   const pos=(session.position+performance.now()-from)/1000
   if(saved.currentId!==currentId||saved.queue.length!==items.length||pos>=saved.queue[session.index].durationMs/1000||
      !await playerAccount.verify()||generation!==origin||automatic&&queue.length||device!==bind||state()==='unavailable')throw Error()
   const tracks=saved.queue.map(item=>({title:item.title,artist:item.artist,cover:item.fileId,
    files:item.files?.length?item.files:[{id:item.fileId,codec:item.codec,seconds:item.durationMs/1000}]}))
   window.supraRadio?.cancel()
   playerResume.begin(false)
   compareQueue=comparison=false
   queue=tracks
   load(session.index,undefined,null,null,pos)
   started=generation
   const main=channels[selected]
   while(generation===started&&performance.now()-from<9500){
    if(main.playResult==='ok'&&!main.audio.paused&&context.state!=='suspended'){
     const ack=()=>api({...request,action:'started',token:session.token})
     await ack().catch(ack)
     window.sharedOutput?.transferred()
     committed=true
     notice=''
     return
    }
    if(['gesture','failed'].includes(main.playResult))break
    await sleep(80)
   }
   throw Error()
  }catch{
   if(started===generation)pause()
   if(claim&&!committed)await api({...claim,action:'release'}).catch(()=>{})
   notice=automatic?t('Clique sur « Reprendre ici » pour lancer la lecture.','Click “Continue here” to start playback.'):t('Reprise impossible. La source reste active.','Could not continue. The source remains active.')
   setTimeout(()=>{if(!transferring){notice='';renderPeers()}},5000)
  }finally{transferring=false;renderPeers();setTimeout(wake,60)}
 }
 window.addEventListener('pagehide',()=>{
  closed=true
  clearTimeout(timer)
  if(device)api({...device,action:'leave'},true).catch(()=>{})
 })
 timer=setTimeout(beat,800)
 let presenceTimer
 box.addEventListener('close',()=>{
  clearInterval(presenceTimer)
  refreshId++
  list.replaceChildren()
 })
 window.openBrowserRemote=()=>el('output').click()
 window.addEventListener('supra-devices',()=>{
  if(!playerAccount.active)return
  if(!local&&!name.value.trim())name.value=playerAccount.read('remoteName')||suggestedName()
  paint()
  message.textContent=''
  renderPeers()
  wake()
  presenceTimer=setInterval(()=>{
   if(!refresh.disabled&&!list.contains(document.activeElement)&&!document.hidden)update()
  },10000)
  update()
 })
})()
