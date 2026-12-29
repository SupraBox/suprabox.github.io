// Keep control in the persistent shell, including when its iframe navigates.
const cast=(()=>{
 const uiText=window.supraT||(fr=>fr)
 // Translate only known API messages, never device names or music metadata.
 const messages={
  'Adresse HTTP IPv4 privée requise sur le même appareil.':'A private HTTP IPv4 address on the same device is required.',
  'Réponse UPnP refusée.':'UPnP response rejected.',
  'Aucun service AVTransport sur ce récepteur.':'No AVTransport service on this receiver.',
  'Aucune réponse DLNA. Vérifie que le récepteur est allumé et que le réseau de SupraBox laisse passer la découverte SSDP (UDP 1900).':'No DLNA response. Check that the receiver is on and the SupraBox network allows SSDP discovery (UDP 1900).',
  'Réponse DLNA reçue sans adresse HTTP locale valide. Vérifie l’adresse annoncée par le pont.':'The DLNA response did not contain a valid local HTTP address. Check the address advertised by the bridge.',
  'Des appareils répondent, mais aucune sortie audio compatible n’est accessible. Vérifie le service AVTransport et l’accès à la description UPnP.':'Devices responded but no compatible audio output is accessible. Check AVTransport and access to the UPnP description.',
  'Déplacement refusé.':'Seek refused.',
  'Format refusé par le récepteur.':'Receiver rejected the format.',
  'Format ou URL refusé. Essaie une autre source et vérifie l’accès LAN.':'Format or URL rejected. Try another source and check LAN access.',
  'Trop de lectures simultanées.':'Too many simultaneous streams.',
  'Deux conversions sont déjà en cours de lecture.':'Two transcoded streams are already playing.',
  'La source du récepteur a changé.':'Receiver source changed.',
  'Déplacement refusé par la sortie. Essaie le mode MP3.':'Output refused seek. Try MP3 mode.',
  'Relance la lecture pour te déplacer sur cette sortie.':'Restart playback to seek on this output.',
  'Session expirée.':'Session expired.',
  'Relance la recherche du récepteur.':'Search for the receiver again.',
  'Cette sortie ne déclare pas le WMA. Choisis Automatique ou MP3.':'This output does not advertise WMA. Choose Auto or MP3.',
  'Format original non annoncé par la sortie.':'The output does not advertise the original format.',
  'WMA annoncé par la sortie.':'WMA advertised by the output.',
  'Format original refusé.':'Original format refused.',
  'Session expirée. Sélectionne à nouveau la sortie.':'Session expired. Select an output again.',
  'Original reçu sans démarrage.':'Original received but playback did not start.',
  'Lecture impossible. Vérifie le format et l’accès LAN du récepteur.':'Cannot play. Check format and receiver LAN access.',
  'Recherche déjà en cours.':'Search already in progress.',
  'Recherche SSDP impossible. Vérifie le réseau du conteneur SupraBox.':'SSDP discovery failed. Check the SupraBox container network.',
  'Limite de récepteurs atteinte.':'Receiver limit reached.'
 }
 const messageFor=text=>Object.hasOwn(messages,text)?uiText(text,messages[text]):text
 const dialog=el('outputs'), status=el('castStatus'), playButton=el('play')
 let resumeTarget=0,position=null,seekRevision=0,awaitingPosition=false
 function transferTime(){
  const time=device?position:referenceAudio()?.currentTime
  return Number.isFinite(time)&&time>=1?Math.floor(time):0
 }
 let disabled=false
 function available(){
  return !disabled&&window.supraModules?.dlna!==false
 }
 function sync(enabled){
  disabled=enabled===false
  el('output').hidden=false
  if(available()){standalone.request();return}
  standalone.clear()
  const remote=!!device,time=transferTime()
  session=null
  reset()
  for(const id of receivers.keys())if(id)receivers.delete(id)
  if(remote&&playerAccount.active&&queue[at])load(at,undefined,time,null,0,true)
 }
 let session,device='',pending=Promise.resolve(),timer,seenPlaying,started,paused
 async function send(action,params={},retry=true){
  if(!available()){
   sync(false)
   throw Error(uiText('DLNA désactivé.','DLNA disabled.'))
  }
  const signal=action==='discover'?AbortSignal.timeout(30000):undefined
  if(!playerAccount.admin)throw Error(uiText('Sortie réservée aux administrateurs.','Audio output is restricted to administrators.'))
  const token=playerAccount.csrf
  const response=await fetch('/listen/dlna',{method:'POST',signal,
   headers:{'Content-Type':'application/json','X-SupraBox':token},
   body:JSON.stringify({action,...params})})
  const data=await response.json().catch(()=>({}))
  if(!playerAccount.active)throw Error(uiText('Session terminée.','Session ended.'))
  if(!available()||data.disabled===true){
   sync(false)
   throw Error(uiText('DLNA désactivé.','DLNA disabled.'))
  }
  if(response.status===401||response.status===403){
   if(await playerAccount.verify()&&action==='discover'&&retry)return send(action,params,false)
   throw Error(uiText('Session expirée. Rouvre la sortie audio et relance la recherche.','Session expired. Reopen audio output and search again.'))
  }
  for(const field of ['reason','diagnostic','error'])if(data[field])data[field]=messageFor(data[field])
  if(!response.ok)throw Error(data.error||({415:uiText('Format non pris en charge.','Unsupported format.'),409:uiText('Fichier modifié. Actualise la bibliothèque.','File changed. Refresh the library.')})[response.status]||uiText('Commande DLNA impossible.','DLNA command failed.'))
  return data
 }
 function serial(fn){
  const run=generation
  pending=pending.then(()=>fn(run)).catch(error=>{
   if(run===generation){
    status.textContent=error.message
    playButton.textContent=session?uiText('Réessayer','Retry'):uiText('Lecture','Play')
   }
  })
 }
 const receivers=new Map([['',{name:uiText('Cet appareil','This device')}]])
 let choice='',profileMode='auto',searching=false
 const name=id=>receivers.get(id).name
 function target(){
  el('targetName').textContent=name(device)
  el('output').setAttribute('aria-label',uiText('Mes appareils · ','My devices · ')+name(device))
  el('output').title=uiText('Mes appareils · ','My devices · ')+name(device)
  el('output').classList.toggle('casting',!!device)
 }
 const wma=el('profile').querySelector('[value=wma]')
 async function checkWma(){
  const id=choice
  wma.disabled=true
  wma.textContent=uiText('WMA · vérification…','WMA · checking…')
  if(!id){wma.textContent=uiText('WMA · choisis une sortie','WMA · choose an output');return}
  let supported=false
  try{supported=(await send('formats',{device:id})).wma===true}catch{}
  if(choice!==id)return
  wma.disabled=!supported
  wma.textContent=supported?'WMA · 192 kb/s':uiText('WMA · non annoncé','WMA · not advertised')
  preview()
 }
 const mirror=()=>window.sharedOutput?.remote===true
 let transferring=false
 function preview(){
  const changed=choice!==device||(choice&&profileMode!==el('profile').value)
  el('applyOutput').hidden=!changed
  el('applyOutput').disabled=transferring||!(mirror()?choice:queue[at])||!!choice&&el('profile').value==='wma'&&wma.disabled
  el('applyOutput').textContent=uiText('Lire sur ','Play on ')+(choice?name(choice):uiText('cet appareil','this device'))
  standalone.render()
  el('switchHint').textContent=changed?(mirror()||transferTime()?uiText('Reprise si la sortie accepte le déplacement, sinon depuis le début.','Resume if the output supports seeking, otherwise start from the beginning.'):uiText('Le morceau repartira du début.','The track will start from the beginning.'))+(choice?uiText(' La lecture sur cette cible sera remplacée.',' Playback on this device will be replaced.'):''):''
 }
 // The server owns this queue. Closing the dialog or this page must not stop it.
 const standalone=(()=>{
  const box=document.createElement('details'),label=document.createElement('summary')
  const note=document.createElement('p'),controls=document.createElement('div')
  const shortcut=document.createElement('button')
  box.id='serverQueue'
  label.textContent=shortcut.textContent=uiText('Télécommande DLNA','DLNA remote')
  shortcut.hidden=true
  shortcut.type='button'
  shortcut.onclick=()=>{box.open=true;el('output').click()}
  document.body.append(shortcut)
  controls.className='line'
  note.style.overflowWrap='anywhere'
  box.append(label,note,controls)
  el('advanced').before(box)
  let current=null,busy=false,pollTimer,revision=0
  function button(action,fr,en){
   const b=document.createElement('button')
   b.type='button'
   b.textContent=uiText(fr,en)
   b.onclick=()=>request(action)
   controls.append(b)
   return b
  }
  const start=button('start','Envoyer la file au serveur','Send queue to server')
  const prev=button('previous','Précédent','Previous')
  const pauseButton=button('pause','Pause','Pause')
  const resume=button('play','Reprendre','Resume')
  const next=button('next','Suivant','Next')
  const stop=button('stop','Arrêter','Stop')
  function render(){
   const active=!!current
   shortcut.hidden=!active||!playerAccount.admin||!available()
   box.hidden=!!device
   start.hidden=active
   for(const b of [prev,next,stop])b.hidden=!active
   pauseButton.hidden=!active||current.state==='paused'
   resume.hidden=!active||current.state!=='paused'
   for(const b of controls.children)b.disabled=busy
   prev.disabled=busy||!current?.index
   next.disabled=busy||!active||current.index+1>=current.count
   start.disabled=busy||mirror()||transferring||!choice||!queue[at]||comparison||secret!==null||!!device
   if(active){
    note.textContent=[current.name,(current.index+1)+' / '+current.count,current.title,
     clock(current.time)+' / '+clock(current.duration),current.output].filter(Boolean).join(' · ')
    el('applyOutput').disabled=true
   }else note.textContent=uiText(
    'Choisis une sortie. Le serveur lit depuis le début du titre actuel, puis la suite de la file, même onglet fermé. Format automatique. La déconnexion arrête la session.',
    'Select an output. The server plays from the start of this track through the queue, even with this tab closed. Automatic format. Signing out ends the session.')
  }
  function clear(){
   revision++
   busy=false
   clearTimeout(pollTimer)
   current=null
   shortcut.hidden=true
   note.textContent=''
   box.open=false
  }
  let inFlight
  function request(action){
   if(busy)return inFlight
   return inFlight=perform(action)
  }
  async function perform(action){
   if(busy||!available()||!playerAccount.admin)return
   const age=revision,run=generation
   let body
   if(action==='start'){
    if(mirror()||transferring||device||!choice||comparison||secret!==null||!queue[at])return
    const keys=queue.slice(at).map((t,i)=>t.files[i?bestSource(t.files):selected]?.id)
    if(keys.length>500||!keys.every(libraryId)){
     note.textContent=uiText('Sélectionne 1 à 500 pistes de la bibliothèque.','Select 1 to 500 library tracks.')
     return
    }
    body={action,device:choice,keys}
   }else if(action&&current)body={action,id:current.id,revision:current.revision}
   else if(action)return
   clearTimeout(pollTimer)
   busy=true
   render()
   let message=''
   try{
    const response=await fetch('/listen/dlna/queue',body?{method:'POST',
     headers:{'Content-Type':'application/json','X-SupraBox':playerAccount.csrf},
     body:JSON.stringify(body)}:{cache:'no-store'})
    if(!response.ok){
     message=response.status===409?uiText('Session occupée ou modifiée. Actualise la télécommande.','Busy or changed session. Refresh the remote.'):
      uiText('Commande indisponible. Vérifie la sortie et tes droits.','Command unavailable. Check output and permissions.')
     return
    }
    const data=await response.json()
    if(age!==revision||!playerAccount.admin||!available())return
    current=data.active===true?data:null
    if(current&&action==='start'&&generation===run&&!device)pause()
    return true
   }catch{
    message=uiText('Télécommande indisponible.','Remote unavailable.')
   }finally{
    if(age===revision){
     busy=false
     preview()
     if(message)note.textContent=message
     if(current&&dialog.open&&box.open)pollTimer=setTimeout(()=>request(),2000)
    }
   }
  }
  box.ontoggle=()=>{if(box.open)request()}
  dialog.addEventListener('close',()=>clearTimeout(pollTimer))
  // Snapshot only. This independent server queue is neither mirrored nor editable here.
  // Stop the observed revision only, never retry a conflict against a different queue.
  async function stopServerQueue(){
   if(busy)await inFlight
   if(!current)return true
   return !!(await request('stop'))&&!current
  }
  return {render,clear,request,active:()=>!!current,stopServerQueue}
 })()

 function list(){
  const focused=dialog.querySelector('input[name=receiver]:focus')
  const rows=[]
  for(const [id,d] of receivers){
   const row=document.createElement('label'),radio=document.createElement('input')
   radio.type='radio'
   radio.name='receiver'
   radio.value=id
   radio.checked=id===choice
   radio.onchange=()=>{choice=id;if(el('profile').value==='wma'&&id!==device)el('profile').value='auto';if(el('advanced').open)checkWma();preview()}
   const info=document.createElement('span'),title=document.createElement('b'),detail=document.createElement('span')
   title.textContent=d.name
   detail.textContent=id?'DLNA · '+d.ip:uiText('Navigateur','Browser')
   info.append(title,detail)
   row.append(radio,info)
   if(id===device){
    const badge=document.createElement('strong')
    badge.textContent=uiText('Sortie actuelle','Current output')
    row.append(badge)
   }
   rows.push(row)
  }
  el('devices').replaceChildren(el('devices').querySelector('legend'),...rows)
  if(focused)el('devices').querySelector(':checked').focus({preventScroll:true})
  preview()
 }
 async function discover(url=''){
  if(searching)return
  searching=true
  el('manual').disabled=el('find').disabled=true
  el('searchProgress').hidden=false
  const message=el('discovery')
  message.textContent=url?uiText('Vérification de l’appareil…','Checking device…'):uiText('Recherche DLNA en cours…','Searching for DLNA devices…')
  try{
   const {devices,diagnostic}=await send('discover',{url})
   if(!Array.isArray(devices))throw Error(uiText('Réponse DLNA incomplète.','Incomplete DLNA response.'))
   if(!url){
    for(const [id,d] of receivers)if(id&&id!==device&&!d.manual)receivers.delete(id)
   }
   for(const d of devices)receivers.set(d.id,{...d,manual:!!url||receivers.get(d.id)?.manual})
   if(!receivers.has(choice)){
    choice=device
    el('profile').value=profileMode
   }
   target()
   list()
   message.textContent=devices.length?(url?uiText('Appareil ajouté.','Device added.'):devices.length+uiText(' récepteur',' DLNA receiver')+(devices.length>1?'s':'')+uiText(devices.length>1?' DLNA détectés':' DLNA détecté',' detected')+'.'):
    (diagnostic||uiText('Aucun récepteur détecté. Vérifie le réseau local ou ajoute une URL dans les options avancées.','No receivers found. Check the local network or add a URL under advanced options.'))
   if(dialog.open&&url&&devices.length){
    el('description').value=''
    el('advanced').open=false
    el('devices').querySelector(':checked').focus()
   }
  }catch(e){
   const reason=e.name==='TimeoutError'?uiText('Le délai de recherche est dépassé.','Search timed out.'):e instanceof TypeError?uiText('Serveur inaccessible.','Server unreachable.'):e.message
   message.textContent=reason+(url?uiText(' Vérifie l’URL puis réessaie.',' Check the URL and try again.'):uiText(' Vérifie la connexion puis relance la recherche.',' Check the connection and search again.'))
  }
  finally{
   searching=false
   el('searchProgress').hidden=true
   el('manual').disabled=el('find').disabled=false
  }
 }
 function close(){
  if(dialog.open)dialog.close()
  el('output').setAttribute('aria-expanded','false')
 }
 dialog.oncancel=e=>{e.preventDefault();close()}
 el('dismiss').onclick=close
 el('output').onclick=()=>{
  if(!playerAccount.active||dialog.open)return
  const allowed=playerAccount.admin&&available()
  el('dlnaDevices').hidden=dialog.querySelector('.castFoot').hidden=!allowed
  dialog.showModal()
  dialog.querySelector('.castBody').scrollTop=0
  el('output').setAttribute('aria-expanded','true')
  window.dispatchEvent(new Event('supra-devices'))
  if(!allowed)return
  choice=device
  el('profile').value=profileMode
  el('advanced').open=false
  list()
  standalone.request()
  discover()
 }
 el('find').onclick=()=>discover()
 el('manualForm').onsubmit=e=>{
  e.preventDefault()
  discover(el('description').value.trim())
 }
 el('advanced').ontoggle=()=>{if(el('advanced').open)checkWma()}
 el('profile').onchange=preview
 el('applyOutput').onclick=async()=>{
  if(transferring||!playerAccount.admin||!available()||!dialog.open||el('applyOutput').hidden||el('applyOutput').disabled)return
  let time=transferTime()
  if(mirror()){
   if(!choice||standalone.active())return
   const destination=choice
   transferring=true
   preview()
   try{
    const seconds=await window.sharedOutput.takeForDLNA()
    if(!queue[at]||!Number.isFinite(seconds)||seconds<0)throw Error()
    time=Math.floor(seconds)
   }catch(error){
    el('discovery').textContent=error?.message||uiText('Transfert impossible.','Transfer failed.')
    return
   }finally{
    transferring=false
    preview()
   }
   if(!dialog.open||choice!==destination||!playerAccount.admin||!available()||standalone.active())return
  }
  if(!queue[at])return
  close()
  if(!choice)reset()
  else{
   device=choice
   profileMode=el('profile').value
   target()
  }
  load(at,undefined,null,null,time,true)
 }
 target()
 async function release(){
  const old=session
  session=null
  if(old)await send('stop',{session:old})
 }
 function reset(){
  clearTimeout(timer)
  if(!playerAccount.active)standalone.clear()
  device=choice=''
  profileMode='auto'
  el('rg').disabled=el('time').disabled=false
  el('halt').hidden=true
  target()
  status.textContent=''
  close()
  pending=pending.then(release).catch(()=>{status.textContent=uiText('Arrêt distant non confirmé. Vérifie le récepteur.','Remote stop not confirmed. Check the receiver.')})
 }
 let dragging=false,knownDuration=0
 const slider=el('time')
 slider.addEventListener('pointerdown',()=>dragging=true)
 for(const event of ['pointerup','pointercancel','blur'])window.addEventListener(event,()=>dragging=false)
 function timeline(value,duration){
  knownDuration=duration||knownDuration
  if(!knownDuration||dragging)return
  slider.disabled=false
  slider.max=knownDuration
  if(value!=null)slider.value=value
  el('clock').textContent=clock(+slider.value)+' / '+clock(knownDuration)
 }
 function poll(run){
  clearTimeout(timer)
  timer=setTimeout(()=>serial(async()=>{
   if(run!==generation||!session)return
   let info=await send('status',{session})
   if(run!==generation)return
   if(info.starting){poll(run);return}
   if(info.fallback){
    status.textContent=uiText('L’original ne démarre pas. Préparation du MP3…','The original file won’t play. Preparing MP3…')
    info=await send('fallback',{session})
    if(info.session){connected(info,run);return}
    status.textContent=''
   }
   if(run!==generation)return
   if(info.state==='PLAYING'&&resumeTarget){
    const time=resumeTarget
    resumeTarget=0
    if(time<(info.duration||knownDuration)){
     seenPlaying=true
     command('seek',{time})
     return
    }
   }
   if(Number.isFinite(info.time)){
    if(awaitingPosition){
     status.textContent=uiText('Position signalée par la sortie · ','Position reported by output · ')+clock(info.time)
     awaitingPosition=false
    }
    position=info.time
    listening.tick(queue[at].files[selected].id,position,info.duration||knownDuration,info.state==='PLAYING')
   }else listening.seek()
   timeline(info.time,info.duration)
   if(info.state==='PLAYING')seenPlaying=true
   if(['STOPPED','NO_MEDIA_PRESENT'].includes(info.state)){
    if(seenPlaying){
     listening.finish('ended')
     if(at+1<queue.length)load(at+1)
     else {halt();window.supraRadio?.ended()}
     return
    }
    if(Date.now()-started>6000)throw Error(uiText('Lecture refusée. Vérifie le format et l’adresse LAN.','Playback refused. Check the format and LAN address.'))
   }
   paused=info.state==='PAUSED_PLAYBACK'
   playButton.textContent=paused?uiText('Lecture','Play'):'Pause'
   poll(run)
  }),1500)
 }
 function remote(track,sourceIndex,resumeAt=0){
  position=null
  awaitingPosition=false
  resumeTarget=resumeAt
  seekRevision++
  clearTimeout(timer)
  const files=track.files
  const profile=profileMode
  selected=sourceIndex??bestSource(files)
  dragging=false
  knownDuration=files[selected].seconds||0
  const file=files[selected]
  sourceTags(files,true)
  el('trial').hidden=el('blind').hidden=true
  el('gain').textContent=uiText('Gain du récepteur inconnu','Receiver gain unknown')
  el('rg').disabled=el('time').disabled=true
  el('time').value=0
  el('clock').textContent=''
  el('source').textContent=file.codec+' → '+name(device)
  el('halt').hidden=false
  status.textContent=uiText('Envoi du morceau…','Sending track…')
  serial(async run=>{
   if(run!==generation)return
   await release()
   if(run!==generation)return
   const manual=preferred&&file.codec===preferred
   const data=await send('load',{device,key:file.id,profile,selection:manual?'manual':'best',
    opusKey:files.find(f=>f.codec==='Opus')?.id,mp3Key:files.find(f=>f.codec==='MP3')?.id})
   connected(data,run)
  })
 }
 function connected(data,run){
   session=data.session
   if(run!==generation)return
   timeline(0,data.duration)
   const sourceIndex=queue[at].files.findIndex(f=>data.sourceKey?f.id===data.sourceKey:f.codec.toUpperCase()===data.source)
   if(sourceIndex>=0){selected=sourceIndex;markSource()}
   signalPath.remote(data,queue[at].files[sourceIndex],name(device))
   const format=data.output.replace(/ CBR$/,'')
   el('source').textContent=name(device)+' · '+(format===data.source+' direct'?format:data.source+' → '+format)
   started=Date.now()
   seenPlaying=paused=false
   playButton.textContent='Pause'
   status.textContent=data.reason||''
   poll(run)
 }
 function halt(){
  listening.finish('stop')
  resumeTarget=0
  position=null
  el('halt').hidden=true
  generation++
  clearTimeout(timer)
  el('time').disabled=true
  el('time').value=0
  el('clock').textContent='0:00 / '+el('duration').textContent
  playButton.textContent=uiText('Lecture','Play')
  status.textContent=uiText('Lecture arrêtée','Playback stopped')
  serial(release)
 }
 function command(action,params){
  const revision=action==='seek'?++seekRevision:null
  if(revision){
   resumeTarget=0
   listening.seek()
  }
  clearTimeout(timer)
  serial(async run=>{
   if(run!==generation||!session)return
   if(revision&&revision!==seekRevision)return
   awaitingPosition=false
   try{
    const result=await send(action,{session,...params})
    if(run!==generation)return
    if(action!=='seek')paused=action==='pause'
    playButton.textContent=paused?uiText('Lecture','Play'):'Pause'
    status.textContent=result.mode==='segment'?uiText('Reprise sans réencodage.','Resuming without re-encoding.'):''
    if(action==='seek'){
     position=result.time??params.time
     timeline(position)
     listening.seek()
     awaitingPosition=result.mode!=='segment'
     if(awaitingPosition)status.textContent=uiText('Déplacement demandé · position à confirmer par la sortie.','Seek requested · waiting for the output to confirm position.')
    }else if(paused)listening.seek()
   }catch(error){
    if(action!=='seek')throw error
    if(run===generation)status.textContent=uiText('Position non confirmée. ','Position not confirmed. ')+error.message
   }finally{if(run===generation)poll(run)}
  })
 }
 el('time').onchange=e=>{if(device&&session)command('seek',{time:Math.min(Math.floor(+e.target.value),Math.max(0,Math.ceil(+e.target.max)-1))})}
 el('halt').onclick=()=>{window.supraRadio?.cancel();close();halt()}
 function sessionInfo(){
  if(!playerAccount.admin||!available()||!device||!session)return null
  return {name:name(device),position:Math.round((position??resumeTarget)*1000),playing:!paused}
 }
 function sessionControl(verb,arg){
  if(!sessionInfo())return false
  if(verb==='stop'){
   window.supraRadio?.cancel()
   halt()
   reset()
  }else if(verb==='toggle')command(paused?'play':'pause')
  else if(verb==='seek'&&Number.isFinite(arg)&&arg>=0&&arg<360000000){
   const time=Math.floor(arg/1000)
   command('seek',{time:knownDuration?Math.min(time,Math.ceil(knownDuration)-1):time})
  }else return false
  return true
 }
 return {sync,sessionInfo,sessionControl,serverQueueActive:standalone.active,stopServerQueue:standalone.stopServerQueue,get device(){return device},transferTime,load:remote,reset,halt,toggle(){
  if(!session||playButton.textContent===uiText('Réessayer','Retry'))load(at,undefined,null,null,transferTime(),true)
  else command(paused?'play':'pause')
 }}
})()
