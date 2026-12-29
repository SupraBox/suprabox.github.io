// One shared curve for both editors. Only explicit named snapshots leave this browser.
window.supraEQ=(()=>{
 const t=window.supraT||(fr=>fr)
 const presets={
  neutral:Array(10).fill(0),
  pop:[.8,1.3,1,.1,-.4,.4,1.3,1.1,.7,.3],
  rock:[1.5,2.4,1.8,.4,-.7,-.3,1.2,2,1.3,.5],
  metal:[.6,1.6,1.1,-.8,-1,.3,1.4,.8,-.4,.2],
  rap:[3,2.6,.8,-.4,-.6,.5,1.6,1.1,.4,.2],
  electro:[2.7,2.4,1,-.4,-1,-.7,0,1.1,2.2,1.9],
  voice:[-1.8,-1.3,-.6,0,.4,1.6,2.3,1.6,.3,-.2],
  acoustic:[-.6,0,.5,.8,.3,0,.2,.7,1,.7],
  night:[-3,-2,-1,0,.4,.8,1,.2,-1,-1.7],
  bass:[3.8,3.2,2,.8,.2,0,0,0,0,0]
 }
 const devices=['default','headphones','speakers']
 const valid=a=>Array.isArray(a)&&a.length===10&&a.every(n=>Number.isFinite(n)&&Math.abs(n)<=6)
 const recognized=k=>Object.hasOwn(presets,k)
 const defaults=()=>({enabled:false,auto:true,intensity:25,preset:'neutral',bands:[...presets.neutral]})
 let pref=defaults(),device='default',ready=false,available=false,scope=null,scopeKey,request=null,hint=null,trackId='',profiles=[],revision=0
 function hydrate(p){
  const level=p?.intensity
  return {enabled:p?.enabled===true,auto:p?.auto!==false,
   intensity:Number.isInteger(level)&&level>=0&&level<=100?level:25,
   preset:recognized(p?.preset)||p?.preset==='custom'?p.preset:'neutral',
   bands:valid(p?.bands)?[...p.bands]:[...presets.neutral]}
 }
 function restore(){
  try{pref=hydrate(JSON.parse(playerAccount.read('eq.'+device)||'null'))}
  catch{pref=defaults()}
  scope=null
 }
 function suggest(){
  const k=hint?.preset
  if(!recognized(k)||k==='neutral')return {preset:'neutral',bands:presets.neutral,reason:request?
   t('Lecture des indices locaux…','Reading local hints…'):
   t('Indices insuffisants ou contradictoires. Son neutre.','Insufficient or conflicting information. Flat response.')}
  const notes=[t('Genre','Genre')+' · '+hint.genre]
  const bands=[...presets[k]]
  // Never boost an already prominent region just because the genre suggests it.
  function tame(indices,scale){for(const i of indices)if(bands[i]>0)bands[i]*=scale}
  if(hint.energy!=null&&hint.energy>=75){
   tame([0,1,7,8,9],.8)
   notes.push(t('énergie élevée, correction adoucie','high energy, gentler boost'))
  }
  if(hint.bpm>=140&&['electro','rock','metal','rap'].includes(k)){
   tame([1,2],.85)
   notes.push(hint.bpm+' BPM')
  }
  if(hint.bass>.55){
   tame([0,1,2],0)
   notes.push(t('grave déjà marqué','strong bass'))
  }
  if(hint.upper>.12){
   tame([6,7],.4)
   notes.push(t('haut médium déjà marqué','prominent upper mids'))
  }
  return {preset:k,bands:bands.map(x=>Math.round(x*100)/100),reason:notes.join(' · ')}
 }
 // The first selected source provides a stable reference across discs and format switches.
 function albumContext(){
  const item=queue[at]
  return item?.eqAlbum&&libraryId(item.eqAnchor)?item:null
 }
 const byAlbum=()=>!!albumContext()&&scope!=='track'
 // The listening counter remains excluded until the next track, but EQ resumes on leaving ABX.
 const comparing=()=>compareQueue||secret!==null||!el('blind').hidden
 function state(){
  const bypass=comparing()?t('Comparaison sans égalisation','Comparison without EQ'):
   cast.device?t('Égalisation locale suspendue en DLNA','Local EQ suspended during DLNA playback'):''
  const choice=(pref.auto?suggest():{preset:pref.preset,bands:pref.bands,reason:t('Réglage manuel pour cet appareil.','Manual settings for this device.')})
  return {...pref,...choice,available,device,albumAvailable:!!albumContext(),byAlbum:byAlbum(),bypass,
   profiles:profiles.map(p=>p.name),bands:[...choice.bands],
   effective:choice.bands.map(n=>available&&pref.enabled&&!bypass?n*pref.intensity/100:0)}
 }
 function publish(){
  window.supraEQAudio?.apply(state().effective)
  document.dispatchEvent(new Event('supra-eq-change'))
 }
 async function refresh(){
  if(!ready)return
  const album=albumContext()
  if(scopeKey!==album?.eqAlbum){scope=null;scopeKey=album?.eqAlbum}
  const id=byAlbum()?album.eqAnchor:channels[selected]?.key
  const next=available&&pref.enabled&&pref.auto&&!comparing()&&!cast.device&&libraryId(id)?id:''
  if(next===trackId){publish();return}
  request?.abort()
  trackId=next
  hint=request=null
  if(!next){publish();return}
  const job=request=new AbortController()
  const timer=setTimeout(()=>job.abort(),4000)
  publish()
  try{
   const r=await fetch('/api/player/eq/'+next,{signal:job.signal,cache:'no-store'})
   const result=r.ok?await r.json():null
   if(request===job)hint=result
  }catch{ /* Remain flat when the server is unavailable. */ }
  finally{
   clearTimeout(timer)
   if(request===job){request=null;publish()}
  }
 }
 function set(p){
  if(!available||!playerAccount.active||secret!==null)return
  if(devices.includes(p.device)&&p.device!==device){
   device=p.device
   playerAccount.save('eq.device',device)
   restore()
  }
  if(p.preset||p.bands||p.auto!=null)scope=null
  if(albumContext()&&typeof p.byAlbum==='boolean')scope=p.byAlbum?null:'track'
  pref=hydrate({...pref,...p})
  if(recognized(p.preset))pref.bands=[...presets[p.preset]]
  playerAccount.save('eq.'+device,JSON.stringify(pref))
  refresh()
 }
 async function sync(body){
  if(!available||!playerAccount.active)return false
  const seq=++revision
  try{
   const r=await fetch('/api/player/eq-profiles',body?{method:'POST',headers:{'Content-Type':'application/json','X-SupraBox':playerAccount.csrf},body:JSON.stringify(body)}:{cache:'no-store'})
   if(!r.ok)return false
   const data=await r.json()
   if(seq!==revision||!available||!playerAccount.active||!Array.isArray(data.profiles))return false
   profiles=data.profiles.filter(p=>valid(p.bands)&&typeof p.name==='string')
   publish()
   return true
  }catch{return false}
 }
 function init(){
  if(!playerAccount.active)return
  ready=true
  available=window.supraModules?.equalizer===true
  const saved=playerAccount.read('eq.device')
  device=devices.includes(saved)?saved:'default'
  restore()
  if(available)sync()
  refresh()
 }
 document.addEventListener('supra-eq-track',refresh)
 document.addEventListener('supra-eq-module',init)
 if(window.playerAccount?.active)init()
 return {init,state,set,reset:()=>set({...defaults(),enabled:pref.enabled,byAlbum:true}),
  save(name){const {bands,intensity}=state();return sync({action:'save',name,bands,intensity})},
  remove:name=>sync({action:'remove',name}),
  load(name){const p=profiles.find(x=>x.name===name);if(p)set({auto:false,preset:'custom',bands:p.bands,intensity:p.intensity})}}
})()
