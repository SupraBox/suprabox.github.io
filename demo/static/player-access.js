// Only UI preferences live in browser storage. Resume checkpoints are private.
window.playerAccount=(()=>{
 const uiText=window.supraT||(fr=>fr)
 let owner=null,role=null,csrf=null,ended=false,checking=null
 const key=field=>'supra.player.'+encodeURIComponent(owner)+'.'+field
 const view=()=>previousView?'solo':'bar'
 const memory=new Map()
 function save(field,value){
  if(owner){
   memory.set(key(field),value)
   saveSetting(key(field),value)
  }
 }
 function expanded(fallback=false){
  const value=memory.get(key(view()))??readSetting(key(view()))
  return value===null?fallback:value==='1'
 }
 let retryTimer,blocked=false
 const notice=document.createElement('dialog')
 notice.id='sessionRetry'
 notice.textContent=uiText('Connexion interrompue. Nouvelle vérification de la session en cours…','Connection interrupted. Checking your session again…')
 notice.oncancel=e=>e.preventDefault()
 document.body.append(notice)
 function suspend(){
  if(ended)return false
  if(!blocked){
   blocked=true
   if(channels.length)pause()
   notice.showModal()
  }
  clearTimeout(retryTimer)
  retryTimer=setTimeout(verify,3000)
  return false
 }
 function end(destination='/login?next='+encodeURIComponent(location.pathname)){
  if(ended)return
  ended=true
  clearTimeout(retryTimer)
  owner=role=csrf=null
  window.sharedOutput?.reset()
  stop()
  queue=[]
  secret=playOrigin=previousView=null
  preferred=''
  localFormat='FLAC'
  el('dock').hidden=true
  el('output').hidden=true
  if(el('clearDialog').open)el('clearDialog').close()
  cast.reset()
  el('artwork').removeAttribute('src')
  for(const id of ['queue','track','artist','source','recordName','gain','format','answer','clock','shortSource']){
   el(id).replaceChildren()
  }
  el('playing').title=''
  document.title='SupraBox'
  screenView.onload=null
  screenView.remove()
  location.replace(destination)
 }
 async function check(){
  try{
   const response=await fetch('/auth/session',{cache:'no-store',signal:AbortSignal.timeout(6000)})
   if(response.status===401||response.status===403){end();return false}
   if(!response.ok)return suspend()
   const data=await response.json()
   if(ended)return false
   const user=data?.user
   if(!user||typeof user.id!=='string'||!user.id||!['admin','user'].includes(user.role)||
      typeof data.csrf!=='string'||!data.csrf){
    end()
    return false
   }
   if(owner&&(owner!==user.id||role!==user.role)){
    end('/demo/library/')
    return false
   }
   // The server confirmed the same account and role. Refresh the embedded
   // page's form tokens without destroying playback or a pending discovery.
   const renewed=csrf&&csrf!==data.csrf
   clearTimeout(retryTimer)
   if(blocked){blocked=false;notice.close()}
   csrf=data.csrf
   if(renewed)screenView.contentWindow.location.reload()
   if(!owner){
    owner=user.id
    role=user.role
    const choice=readSetting(key('format'))
    localFormat=['Opus','MP3'].includes(choice)?choice:'FLAC'
    configure({...transition,fadeSeconds:user.fadeSeconds??transition.fadeSeconds})
    window.supraEQ?.init()
    window.supraRadio?.syncContinuous?.()
    const stored=readSetting(key('gain'))??(owner==='local-admin'?readSetting('gain'):null)
    gainMode.value=stored==='album'?'album':stored==='track'||stored==='on'?'track':'off'
    cast.sync(window.supraModules?.dlna)
    screenView.src=url
    restoreLayout()
    playerResume.start(readSetting(key('resume'))==='1',owner,role)
   }
   return true
  }catch{
   return suspend()
  }
 }
 function verify(){
  if(ended)return Promise.resolve(false)
  checking??=check().finally(()=>{checking=null})
  return checking
 }
 if(window===parent){
  window.addEventListener('focus',verify)
  window.addEventListener('storage',e=>{if(!e.key?.startsWith('supra.player.'))verify()})
  // Keep the previous account's page out of view during a back/forward restore.
  window.addEventListener('pagehide',e=>{
   if(e.persisted){
    document.body.hidden=true
    window.sharedOutput?.reset()
    stop()
    queue=[]
    cast.reset()
   }
  })
  window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)verify()})
  window.addEventListener('message',event=>{
   if(event.origin!==location.origin||event.source!==screenView.contentWindow)return
   if(event.data?.type==='supra:logout')end()
   if(event.data?.type==='supra:session')verify()
  })
  setInterval(verify,10000)
  verify()
 }
 return {read:field=>owner?(memory.get(key(field))??readSetting(key(field))):null,get active(){return !!owner&&!blocked},get admin(){return !blocked&&role==='admin'},get csrf(){return blocked?null:csrf},
         get masked(){return (memory.get(key("masked"))??readSetting(key("masked")))==="1"},
         verify,end:reason=>end(reason==='logout'?'/login?logout=1':undefined),save,view,expanded}
})()
