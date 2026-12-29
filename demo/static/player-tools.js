// The opener owns playback. Both surfaces use its controls and the same lyric timestamps.
;(()=>{
 const uiText=window.supraT||(fr=>fr)
 const slider=el('time'),dock=el('dock'),dialog=el('transitionDialog')
 const fade=el('fadeSeconds'),auto=el('autoGain')
 function fadeLabel(){
  const text=+fade.value?fade.value+' s':uiText('Désactivé','Off')
  el('fadeLabel').textContent=text
  fade.setAttribute('aria-valuetext',text)
 }
 fade.oninput=fadeLabel
 el('transitions').onclick=()=>{
  const settings=window.supraTransitionSettings
  const values=typeof settings==='function'?settings():settings
  el('localFormat').value=localFormat
  fade.value=values?.fadeSeconds??0
  auto.checked=!!values?.autoGain
  fadeLabel()
  el('fadeError').hidden=true
  dialog.returnValue=''
  dialog.showModal()
 }
 let saving=false
 dialog.oncancel=event=>{if(saving)event.preventDefault()}
 dialog.querySelector('form').onsubmit=async event=>{
  if(saving){event.preventDefault();return}
  if(event.submitter?.value!=='save'||+fade.value===transition.fadeSeconds)return
  event.preventDefault()
  if(!playerAccount.active||secret!==null||cast.device)return
  saving=true
  el('fadeError').hidden=true
  const controls=Array.from(event.target.elements).filter(node=>node.matches('input,button,select')&&!node.disabled)
  controls.forEach(node=>node.disabled=true)
  try{
   const response=await fetch('/api/player/fade',{method:'POST',headers:{'Content-Type':'application/json','X-SupraBox':playerAccount.csrf},
    body:JSON.stringify({fadeSeconds:+fade.value}),signal:AbortSignal.timeout(6000)})
   if(!response.ok||response.redirected)throw Error()
   if(dialog.open)dialog.close('save')
  }catch{
   el('fadeError').textContent=uiText('Fondu non enregistré. Réessaie.','Crossfade could not be saved. Try again.')
   el('fadeError').hidden=false
  }finally{
   controls.forEach(node=>node.disabled=false)
   saving=false
  }
 }
 dialog.onclose=()=>{
  if(dialog.returnValue!=='save'||!playerAccount.active||secret!==null||cast.device)return
  const choice=el('localFormat').value
  if(choice!==localFormat&&['FLAC','Opus','MP3'].includes(choice)){
   localFormat=choice
   playerAccount.save('format',choice)
  }
  document.dispatchEvent(new CustomEvent('supra-transition-settings',{detail:{fadeSeconds:+fade.value,autoGain:auto.checked}}))
 }

 let popup=null,mini=null,dragging=false,openLyrics=false
 let request=null,key=null,lines=[],delay=0,notice='',retry=false,active=-1
 const small=id=>mini?.getElementById('mini'+id)
 const available=()=>playerAccount.active&&!dock.hidden&&queue.length>0
 const lyricLists=()=>[el('verseLines'),small('Lines')].filter(Boolean)
 function seek(seconds,commit=true){
  if(slider.disabled||!available())return
  slider.value=Math.max(0,Math.min(+slider.max,seconds))
  slider.dispatchEvent(new Event('input',{bubbles:true}))
  if(commit)slider.dispatchEvent(new Event('change',{bubbles:true}))
  if(!cast.device)updateTimeline()
  highlight()
 }
 function highlight(force=false){
  const time=+slider.value*1000-delay
  let lo=0,hi=lines.length
  while(lo<hi){
   const mid=(lo+hi)>>1
   if(lines[mid].ms<=time)lo=mid+1
   else hi=mid
  }
  if(!force&&active===lo-1)return
  active=lo-1
  el('versePeek').textContent=lines[active]?.text||notice||uiText('Paroles','Lyrics')
  for(const list of lyricLists()){
   list.querySelector('[aria-current]')?.removeAttribute('aria-current')
   const current=list.children[active]
   if(!current||!lines.length)continue
   current.setAttribute('aria-current','true')
   if(list.offsetHeight&&!list.querySelector(':focus-visible')){
    list.scrollTop+=current.getBoundingClientRect().top-list.getBoundingClientRect().top-(list.clientHeight-current.offsetHeight)/2
   }
  }
 }
 function paint(){
  for(const list of lyricLists()){
   const doc=list.ownerDocument
   list.replaceChildren()
   if(notice){
    const status=doc.createElement('span')
    status.setAttribute('role','status')
    status.textContent=notice
    list.append(status)
    if(retry){
     const button=doc.createElement('button')
     button.textContent=uiText('Réessayer','Retry')
     button.onclick=()=>loadLyrics(key)
     list.append(button)
    }
   }else{
    const frag=doc.createDocumentFragment()
    for(const line of lines){
     const button=doc.createElement('button')
     button.textContent=line.text
     button.disabled=slider.disabled
     button.onclick=()=>seek((line.ms+delay)/1000)
     frag.append(button)
    }
    list.append(frag)
   }
  }
  el('lyricsTiming').hidden=!openLyrics||!lines.length
  if(mini)small('Offset').parentElement.hidden=!lines.length
  offset(0)
 }
 function offset(by){
  delay=Math.max(-10000,Math.min(10000,delay+by))
  for(const label of [el('offset'),small('Offset')].filter(Boolean)){
   label.textContent=(delay>0?'+':'')+(delay/1000).toLocaleString(uiText('fr-FR','en-US'))+' s'
   label.setAttribute('aria-label',uiText('Décalage ','Offset ')+label.textContent+uiText(' · Remettre à zéro',' · Reset'))
   label.previousElementSibling.disabled=delay<=-10000
   label.nextElementSibling.disabled=delay>=10000
  }
  highlight(true)
 }
 function bindOffset(earlier,reset,later){
  earlier.onclick=()=>offset(-200)
  later.onclick=()=>offset(200)
  reset.onclick=()=>offset(-delay)
 }
 bindOffset(el('earlier'),el('offset'),el('later'))
 async function loadLyrics(id){
  request?.abort()
  request=null
  if(key!==id)delay=0
  key=id
  lines=[]
  retry=false
  notice=id?uiText('Chargement des paroles…','Loading lyrics…'):''
  paint()
  if(!id)return
  const controller=request=new AbortController()
  const timer=setTimeout(()=>controller.abort(),10000)
  try{
   const r=await fetch('/listen/lyrics/'+encodeURIComponent(id),{cache:'no-store',signal:controller.signal})
   if(!r.ok)throw Error()
   const data=r.status===204?{lines:[]}:await r.json()
   if(request!==controller)return
   if(!Array.isArray(data.lines))throw Error()
   lines=data.lines.filter(l=>Number.isFinite(l?.ms)&&l.ms>=0&&typeof l.text==='string'&&l.text.trim()).sort((a,b)=>a.ms-b.ms)
   notice=lines.length?'':uiText('Aucune parole synchronisée trouvée dans les tags ou dans un fichier .lrc du même nom.','No synced lyrics in the tags or in a matching .lrc file.')
  }catch{
   if(request!==controller)return
   notice=uiText('Paroles indisponibles.','Lyrics unavailable.')
   retry=true
  }finally{clearTimeout(timer)}
  if(request===controller)paint()
 }
 function switchLyrics(show){
  openLyrics=show
  el('showQueue').setAttribute('aria-pressed',String(!show))
  el('showLyrics').setAttribute('aria-pressed',String(show))
  el('queue').hidden=el('random').hidden=el('clearQueue').hidden=show
  el('verseLines').hidden=!show
  el('lyricsTiming').hidden=!show||!lines.length
  if(!show)revealTrack()
  highlight(true)
 }
 el('versePeek').onclick=()=>{choosePanel(true);el('showLyrics').focus()}
 el('showLyrics').onclick=()=>{switchLyrics(true);sync()}
 el('showQueue').onclick=()=>{switchLyrics(false);sync()}
 slider.addEventListener('input',()=>highlight())
 function forgetWindow(){
  mini=popup=null
  dragging=false
  for(const button of [el('detach'),el('detachBar')]){
   button.title=uiText('Détacher le lecteur','Detach player')
   button.setAttribute('aria-label',button.title)
  }
 }
 function closeWindow(){
  if(popup&&!popup.closed)popup.close()
  forgetWindow()
 }
 function sync(){
  if(popup?.closed)forgetWindow()
  if(!available()){
   el('versePeek').hidden=true
   if(key)loadLyrics(null)
   if(popup)closeWindow()
   if(dialog.open)dialog.close('cancel')
   if(openLyrics)switchLyrics(false)
   return
  }
  const blind=secret!==null
  el('transitions').hidden=blind||!!cast.device
  if(el('transitions').hidden&&dialog.open)dialog.close('cancel')
  el('showLyrics').hidden=blind
  if(blind&&openLyrics)switchLyrics(false)
  el('versePeek').hidden=!openLyrics||!el('panel').hidden
  const id=blind?null:queue[at]?.files[selected]?.id
  if(key&&id!==key)loadLyrics(null)
  if(id&&key!==id&&(openLyrics||(mini&&!small('Verse').hidden)))loadLyrics(id)
  if(lines.length)highlight()
  if(!mini)return
  const copy=(target,text)=>{if(target.textContent!==text)target.textContent=text}
  mini.body.dataset.theme=document.body.dataset.theme
  mini.body.dataset.accent=document.body.dataset.accent
  for(const [name,from] of [['Track','track'],['Artist','artist'],['Elapsed','elapsed'],['Duration','duration']])copy(small(name),el(from).textContent)
  copy(small('Album'),el('recordName').textContent)
  for(const [name,id] of [['Track','track'],['Artist','artist'],['Album','recordName']]){
   const link=small(name),original=el(id)
   if(original.hasAttribute('href')){
    if(link.href!==original.href)link.href=original.href
    link.title=original.title
   }else{
    link.removeAttribute('href')
    link.removeAttribute('title')
   }
  }
  const art=el('artwork'),cover=small('Cover')
  cover.hidden=art.hidden
  if(!art.hidden&&art.naturalWidth&&cover.dataset.art!==art.src){
   const ctx=cover.getContext('2d')
   ctx.clearRect(0,0,cover.width,cover.height)
   ctx.drawImage(art,0,0,cover.width,cover.height)
   cover.dataset.art=art.src
  }
  for(const [name,from] of [['Prev','prev'],['Next','next'],['Stop','stopPlayback']])small(name).disabled=el(from).disabled
  const play=small('Play'),label=el('play').textContent
  play.setAttribute('aria-label',label)
  play.title=label
  play.dataset.icon=el('play').dataset.icon
  const range=small('Time')
  range.disabled=slider.disabled
  if(!dragging){
   range.max=slider.max
   range.value=slider.value
   range.setAttribute('aria-valuetext',slider.getAttribute('aria-valuetext')||'')
  }
  small('Lyrics').hidden=blind
  if(blind){small('Verse').hidden=true;small('Lyrics').setAttribute('aria-expanded','false')}
 }
 function detach(){
  el('windowNotice').textContent=''
  if(popup&&!popup.closed){popup.focus();return}
  try{
   popup=window.open('','_blank','popup,width=430,height=390,resizable=yes')
   if(!popup||popup.closed)throw Error()
   popup.opener=null
   mini=popup.document
   mini.title=uiText('SupraBox · Lecteur','SupraBox · Player')
   mini.documentElement.lang=document.documentElement.lang
   // An initial about:blank window may not load linked stylesheets. Reuse
   // the opener's loaded same-origin rules without another network request.
   for(const sheet of document.styleSheets){
    if(sheet.href&&new URL(sheet.href).origin!==location.origin)continue
    const style=mini.createElement('style')
    style.textContent=Array.from(sheet.cssRules,rule=>rule.cssText).join('\n')
    mini.head.append(style)
   }
   mini.body.className='remotePlayer'
   mini.body.append(mini.importNode(el('remoteTemplate').content,true))
   window.supraLanguage?.translate(mini.body)
   for(const [name,from] of [['Prev','prev'],['Play','play'],['Next','next'],['Stop','stopPlayback']]){
    const target=small(name)
    target.append(mini.importNode(from==='play'?el(from).nextElementSibling:el(from).querySelector('svg'),true))
    target.onclick=()=>{if(available())el(from).click();sync()}
   }
   for(const [name,id] of [['Track','track'],['Artist','artist'],['Album','recordName']]){
    small(name).onclick=event=>{
     event.preventDefault()
     if(available()&&el(id).hasAttribute('href')){
      el(id).click()
      window.focus()
     }
    }
   }
   small('Close').onclick=closeWindow
   mini.onkeydown=e=>{if(e.key==='Escape')closeWindow()}
   const range=small('Time')
   range.onpointerdown=()=>dragging=true
   range.oninput=()=>seek(+range.value,false)
   range.onchange=()=>{dragging=false;seek(+range.value)}
   range.onblur=range.onpointercancel=range.onpointerup=()=>dragging=false
   bindOffset(small('Earlier'),small('Offset'),small('Later'))
   small('Lyrics').onclick=()=>{
    const verse=small('Verse')
    verse.hidden=!verse.hidden
    small('Lyrics').setAttribute('aria-expanded',String(!verse.hidden))
    sync()
    highlight(true)
   }
   const child=popup
   child.addEventListener('pagehide',()=>{if(child===popup)forgetWindow()},{once:true})
   for(const button of [el('detach'),el('detachBar')]){
    button.title=uiText('Afficher la fenêtre du lecteur','Show player window')
    button.setAttribute('aria-label',button.title)
   }
   paint()
   sync()
  }catch{
   closeWindow()
   playerOnly(true)
   el('windowNotice').textContent=uiText('Fenêtre bloquée. Le lecteur reste disponible ici.','Pop-up blocked. The player is still available here.')
  }
 }
 el('detach').onclick=el('detachBar').onclick=detach
 window.addEventListener('pagehide',closeWindow)
 el('artwork').addEventListener('load',sync)
 new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['data-theme','data-accent']})
 const changes=new MutationObserver(sync)
 for(const node of [dock,slider,el('panel')])changes.observe(node,{attributes:true,attributeFilter:['hidden','disabled']})
 for(const node of [el('clock'),el('source'),el('track'),el('play')])changes.observe(node,{childList:true})
 new MutationObserver(()=>{
  for(const list of lyricLists())for(const button of list.querySelectorAll('button'))button.disabled=slider.disabled&&!retry
 }).observe(slider,{attributes:true,attributeFilter:['disabled']})
})()
