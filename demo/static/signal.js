// The local signal path and the renderer path have different observable facts.
const signalPath=(()=>{
 const uiText=window.supraT||(fr=>fr)
 // Translate only known API messages, never device names or music metadata.
 const messages={
  'En-tête Opus illisible.':'Unreadable Opus header.',
  'Fichier modifié pendant la lecture.':'File changed during playback.',
  'Valeurs de gain multiples ou invalides.':'Multiple or invalid gain values.',
  'Gain demandé absent.':'Requested gain missing.',
  'Gain ReplayGain invalide.':'Invalid ReplayGain value.',
  'Gain R128 invalide.':'Invalid R128 gain.',
  'ReplayGain et R128 discordants.':'ReplayGain and R128 disagree.',
  'Gain hors limites.':'Gain out of range.',
  'Crête invalide.':'Invalid peak.',
  'Préécoute disponible en mode piste uniquement.':'Previews are only available in track mode.',
  'Édition non identifiée ou index incomplet.':'Unidentified release or incomplete index.',
  'Source différente de l’index.':'Source differs from the index.',
  'Édition incomplète ou numérotation ambiguë.':'Incomplete release or ambiguous numbering.',
  'Formats incohérents dans l’édition.':'Inconsistent formats in this release.',
  'Index modifié pendant la lecture.':'Index changed during playback.',
  'Gains album discordants.':'Album gains disagree.',
  'Gains d’en-tête différents dans l’album.':'Different header gains on this album.',
  'Crêtes album discordantes.':'Album peaks disagree.',
  'Crête inconnue ou en-tête actif, aucune amplification positive.':'Unknown peak or active header gain. Positive amplification disabled.',
  'Gain limité pour une marge estimée de 1 dB.':'Gain limited for an estimated 1 dB headroom.',
  'Gain album commun.':'Shared album gain.',
  'Gain piste.':'Track gain.',
  'Correction désactivée.':'Gain adjustment off.',
  'Source indisponible.':'Source unavailable.',
  'Source illisible ou index à actualiser.':'Unreadable source or outdated index.'
 }
 const messageFor=text=>Object.hasOwn(messages,text)?uiText(text,messages[text]):text
 const db=n=>(n>0?'+':'')+n.toLocaleString(uiText('fr-FR','en-US'),{minimumFractionDigits:1,maximumFractionDigits:1})+' dB'
 const rate=hz=>(hz/1000).toLocaleString(uiText('fr-FR','en-US'))+' kHz'
 const modes={track:uiText('Piste','Track'),album:'Album'}
 const trigger=el('signalPath'),stepsList=el('signalSteps')
 let revision=0,controller
 function reset(){
  revision++
  controller?.abort()
  controller=null
  trigger.hidden=true
  el('sourceRoot').textContent=''
  stepsList.replaceChildren()
 }
 function paint(steps){
  if(secret!==null){
   trigger.hidden=true
   el('sourceRoot').textContent=''
   stepsList.replaceChildren()
   return
  }
  const root=queue[at]?.files[selected]?.root
  el('sourceRoot').textContent=root==='archive'?uiText('Archives','Archive'):root==='library'?'Jellyfin':root||''
  trigger.hidden=false
  stepsList.replaceChildren()
  for(const [name,text] of steps){
   const item=document.createElement('li'),title=document.createElement('b')
   title.textContent=name
   const value=document.createElement('span')
   value.textContent=text
   item.append(title,value)
   stepsList.append(item)
  }
 }
 async function read(key,choice,signal){
  try{
   const r=await fetch('/listen/signal/'+encodeURIComponent(key)+'?mode='+choice,{signal,cache:'no-store'})
   if(!r.ok)throw Error()
   const data=await r.json()
   if(data.requested!==choice||!Number.isFinite(data.db)||data.db>30||data.db< -60)throw Error()
   if(choice==='off'||data.effective==='off')data.db=0
   if(choice!=='off'&&data.effective!=='off'&&transition.autoGain&&!comparison&&libraryId(key)){
    const ceiling=Number.isFinite(data.peak)&&data.peak>0&&!data.headerDb?-1-20*Math.log10(data.peak):0
    data.db=Math.min(data.db,ceiling)
   }
   if(data.reason)data.reason=messageFor(data.reason)
   return data
  }catch{
   return {failed:true,db:0,effective:'off',reason:uiText('Données indisponibles. Lecture sans correction.','Data unavailable. Playing without gain adjustment.')}
  }
 }
 function source(info,label){
  return [info.codec||label,info.rateHz&&rate(info.rateHz),info.bits&&info.bits+' bits',
   info.channels&&(info.channels===1?'Mono':info.channels===2?uiText('Stéréo','Stereo'):info.channels+uiText(' canaux',' channels'))].filter(Boolean).join(' · ')
 }
 function local(c){
  if(secret!==null){el('gain').textContent='';paint([]);return}
  const info=c.info
  const summary=correction(at)==='off'?'':!info?uiText('Vérification…','Checking…'):info.effective==='off'?uiText('Indisponible','Unavailable'):db(info.db)
  el('gain').textContent=summary
  let details=summary
  if(correction(at)==='off'){
   details=uiText('Sans correction','No adjustment')
  }else if(info){
   const automatic=transition.autoGain&&!comparison&&libraryId(c.key)
   const limited=Number.isFinite(info.requestedDb)&&Math.abs(info.requestedDb-info.db)>.01
   const level=limited?db(info.requestedDb)+uiText(' demandés → ',' requested → ')+db(info.db):summary
   details=[automatic&&uiText('Automatique','Automatic'),modes[info.effective],
    info.origin!=='ReplayGain'&&info.origin,level,info.reason].filter(Boolean).join(' · ')
  }
  const hz=context.sampleRate
  const processing=hz?'Web Audio · '+rate(hz)+(info?.rateHz&&info.rateHz!==hz?uiText(' · rééchantillonnage',' · resampling'):''):uiText('Web Audio · fréquence inconnue','Web Audio · unknown sample rate')
  const kbps=queue[at]?.files[selected]?.kbps
  const file=source(info||{},c.codec)+(kbps?' · '+kbps+' kb/s':'')
  const steps=[[uiText('Fichier','File'),file],[uiText('Décodage','Decoding'),uiText('Fichier original · navigateur','Original file · browser')],
         ['ReplayGain',details],[uiText('Mixage','Mixing'),processing]]
  const eq=el('blind').hidden&&window.supraEQ?.state()
  if(eq?.available&&window.supraEQAudio){
   const trim=window.supraEQAudio.preamp()
   const profile=eq.auto?uiText('Auto · ','Auto · '):''
   const detail=trim<0?profile+eq.intensity+' % · '+uiText('Préampli automatique · ','Automatic preamp · ')+db(trim):
    uiText('Neutre · signal direct','Flat · direct signal')
   steps.push([uiText('Égaliseur','Equalizer'),eq.bypass||(!eq.enabled?uiText('Aucun filtre','No filters'):detail)])
  }
  steps.push([uiText('Sortie','Output'),uiText('Locale · matériel non mesuré','Local · hardware rate unknown')])
  paint(steps)
 }
 document.addEventListener('supra-eq-change',()=>{
  if(secret===null&&!cast.device&&channels[selected])local(channels[selected])
 })
 function begin(){
  controller?.abort()
  controller=new AbortController()
  const id=++revision
  const timer=setTimeout(()=>{if(revision===id)controller.abort()},2500)
  return {signal:controller.signal,current:()=>id===revision,finish:()=>clearTimeout(timer)}
 }
 function refresh(){
  const req=begin(),choice=correction(at)
  const tasks=channels.map(async c=>{
   if(c.info?.requested===choice&&!c.info.failed)return
   const info=await read(c.key,choice,req.signal)
   if(!req.current())return
   c.info=info
   c.db=choice==='off'?0:info.db
   if(c===channels[selected])volume(true)
  })
  channels.forEach((c,i)=>c.ready=tasks[i])
  Promise.all(tasks).finally(req.finish)
  return tasks[selected]
 }
 async function remote(data,file,target){
  // The receiver may have selected a fallback after the initial load.
  eqTrackChanged()
  const req=begin()
  const steps=[[uiText('Fichier','File'),data.source],['Transmission',data.output+(data.reason?' · '+data.reason:'')],
    ['ReplayGain',uiText('Aucune correction locale · gain du récepteur inconnu','No local adjustment · receiver gain unknown')],[uiText('Sortie','Output'),target+uiText(' · DLNA · restitution matérielle inconnue',' · DLNA · unknown hardware playback')]]
  steps.push(['Transitions',uiText('Sans fondu local · enchaînement sans blanc non garanti · déplacement selon la sortie. En cas de relais, format final et délai après le pont inconnus.','No local fade · gapless playback not guaranteed · seeking depends on the output. When relayed, the final format and delay beyond the bridge are unknown.')])
  paint(steps)
  const key=data.sourceKey||file?.id
  if(key){
   const info=await read(key,'off',req.signal)
   if(req.current()){steps[0][1]=source(info,data.source);paint(steps)}
  }
  req.finish()
 }
 return {read,reset,local,refresh,remote,db,source}
})()
