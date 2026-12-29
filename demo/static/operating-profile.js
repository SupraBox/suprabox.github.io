;(()=>{
 const root=document.getElementById('operatingProfile'),setup=!!document.getElementById('guide')
 if(!root||(!setup&&new URLSearchParams(location.search).get('section')!=='integrations'))return
 const t=window.supraT,url='/admin/operating-profile'
 const features={
  discovery:[t('Découverte','Discovery'),t('Explorer les sorties et les artistes.','Explore releases and artists.')],
  playlists:['Playlists',t('Créer des sélections et des radios.','Build playlists and radio stations.')],
  metadata:[t('Métadonnées','Metadata'),t('Comparer et corriger les tags.','Compare and edit tags.')],
  health:[t('Santé','Health'),t('Repérer les anomalies de la bibliothèque.','Find library issues.')],
  organize:[t('Rangement','Organization'),t('Organiser les dossiers et les fichiers.','Organize folders and files.')],
  imports:[t('Imports','Imports'),t('Traiter les nouveaux albums.','Process incoming albums.')],
  multiformat:[t('Multiformat','Multiple formats'),t('Préparer des copies dans un autre format.','Prepare copies in another format.')]
 }
 // Original artwork. The central motif also fits the narrow card crop.
 const grooves=Array.from({length:7},(_,i)=>'<circle r="'+(21+i*3)+'"/>').join('')
 const keysArt=Array.from({length:12},(_,i)=>'<rect x="'+(64+i*9.5)+'" y="58" width="8" height="27" rx="1"/>'+(i%7===2||i%7===6?'':'<rect x="'+(70+i*9.5)+'" y="58" width="5" height="16" rx="1" fill="#222137"/>')).join('')
 const presets={
  listening:[t('Écoute','Listening'),t('Découverte et playlists','Discovery and playlists'),'#152f37',
   `<path fill="#206566" d="M0 65Q61 2 120 62T240 47V104H0Z"/>
    <g transform="translate(135 52)"><circle r="46" fill="#0c1a28"/>
    <g fill="none" stroke="#394857">${grooves}</g>
    <circle r="16" fill="#ffb693"/><circle r="4" fill="#182739"/>
    <path d="M-39-21A44 44 0 0 1-15-41M39 21A44 44 0 0 1 15 41" fill="none" stroke="#bcebdd" stroke-width="2"/></g>
    <g transform="rotate(-10 89 53)"><rect x="53" y="17" width="72" height="72" rx="4" fill="#b3f3cb"/>
    <circle cx="89" cy="50" r="23" fill="#ff8758"/><path fill="#1e9087" d="M53 54Q76 40 95 59T125 51V85Q125 89 121 89H57Q53 89 53 85Z"/>
    <path fill="#164752" d="M53 76Q80 82 96 69T125 66V85Q125 89 121 89H57Q53 89 53 85Z"/></g>
    <path stroke="#b3f3cb" stroke-width="3" stroke-linecap="round" d="M195 41v16m8-25v34m8-19v5M30 50v8m8-18v27"/>`],
  management:[t('Organisation','Management'),t('Écoute, tags, santé et rangement','Listening, tags, health and organization'),'#302355',
   `<circle cx="120" cy="74" r="72" fill="#584491"/><path d="M0 85H240" stroke="#917bb9" stroke-width="2"/>
    <g transform="rotate(-12 105 55)"><rect x="62" y="11" width="71" height="73" rx="4" fill="#f3b1a6"/><path d="M68 20h40m-40 7h30" stroke="#7e3f67" stroke-width="3"/></g>
    <g transform="rotate(10 131 55)"><rect x="101" y="13" width="71" height="71" rx="4" fill="#9ad7ff"/><circle cx="137" cy="48" r="30" fill="#21244a"/><circle cx="137" cy="48" r="11" fill="#e1baff"/></g>
    <path fill="#c6a9ff" d="M54 43q0-5 5-5h42l9 9h70q6 0 5 6l-6 34q-1 5-6 5H65q-5 0-6-5Z"/>
    <rect x="94" y="59" width="50" height="20" rx="5" fill="#382a5b"/><path d="M103 66h31m-31 6h19" stroke="#eadfff" stroke-width="3"/>
    <circle cx="168" cy="73" r="17" fill="#a2f5ce"/><path d="M168 78V64l8 3" stroke="#21344c" stroke-width="3.5" fill="none" stroke-linejoin="round"/><ellipse cx="164.5" cy="78" rx="5.2" ry="4" fill="#21344c"/>`],
  full:[t('Complet','Full'),t('Organisation, imports et multiformat','Management, imports and multiple formats'),'#432533',
   `<circle cx="122" cy="63" r="73" fill="#a6493c"/>
    <g transform="rotate(-6 120 52)"><rect x="53" y="15" width="135" height="80" rx="9" fill="#311f30"/><rect x="53" y="10" width="135" height="80" rx="9" fill="#ffac61"/>
    <rect x="63" y="18" width="60" height="33" rx="4" fill="#27273a"/>
    <path d="M68 35h5l4-7 6 14 6-21 7 26 6-21 5 13 4-4h7" fill="none" stroke="#a1fad9" stroke-width="2"/>
    <g fill="#302239"><circle cx="140" cy="34" r="10"/><circle cx="166" cy="34" r="10"/></g>
    <path stroke="#ffdf90" stroke-width="3" d="M140 34l-4-7m30 7 5-6"/>
    <g fill="#fff1d2">${keysArt}</g></g><path fill="#ffde90" d="m201 14 3 10 10 3-10 3-3 10-3-10-10-3 10-3Z"/>`]
 }
 const keys=Object.keys(features),ids=Object.keys(presets)
 const fail=t('Profil indisponible. Réessaie ou conserve les réglages actuels.','Profile unavailable. Retry or keep the current settings.')
 const valid=modules=>keys.every(k=>typeof modules?.[k]==='boolean')
 let saved,draft,choices,session,busy=false
 const changed=()=>saved&&keys.some(k=>draft[k]!==saved[k])
 const label=()=>presets[ids.find(id=>keys.every(k=>draft[k]===choices[id][k]))]?.[0]||t('Personnalisé','Custom')
 const node=(parent,tag,text='',cls='')=>{
  const el=document.createElement(tag)
  el.textContent=text
  if(cls)el.className=cls
  parent.append(el)
  return el
 }
 const button=(parent,text,fn)=>{
  const el=node(parent,'button',text)
  el.type='button'
  el.onclick=fn
  return el
 }
 const heading=node(root,'div','','opHeading')
 const title=node(heading,'h2',t('Profil de fonctionnement','Operating profile'))
 title.tabIndex=-1
 const badge=node(heading,'strong')
 badge.setAttribute('aria-live','polite')
 node(root,'p',t('Ce choix concerne tous les comptes. La bibliothèque et le lecteur restent disponibles.','This choice applies to all accounts. The library and player stay available.'))
 const area=node(root,'div')
 const message=node(root,'p','','opMessage')
 message.setAttribute('role','status')
 const retry=button(root,t('Réessayer','Retry'),load)
 const list=node(area,'div','','opPresets')
 list.setAttribute('role','group')
 list.setAttribute('aria-label',t('Préréglages','Presets'))
 const cards=ids.map(id=>{
  const [name,note,background,art]=presets[id]
  const el=button(list,'',()=>{draft={...choices[id]};update()})
  el.dataset.preset=id
  el.innerHTML='<svg viewBox="0 0 240 104" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false" style="background:'+background+'">'+art+'</svg>'
  node(el,'strong',name)
  node(el,'span',note)
  return el
 })
 const preview=node(area,'div','','opPreview')
 preview.setAttribute('role','group')
 preview.setAttribute('aria-label',t('Aperçu de l’interface','Interface preview'))
 const caption=node(preview,'div','','opCaption')
 node(caption,'strong',t('Aperçu','Preview'))
 node(caption,'span',t('Vue administrateur','Administrator view'))
 const shell=node(preview,'div','','opShell')
 const menu=node(shell,'div','','opMenu')
 const library=node(shell,'div','','opLibrary')
 node(library,'div','','opSleeve').setAttribute('aria-hidden','true')
 const album=node(library,'div','','opAlbum')
 node(album,'strong','Marée haute')
 node(album,'span','Alba Sola · 2025')
 const tools=node(library,'div','','opTools')
 const player=node(shell,'div','','opPlayer')
 node(player,'b','▶').setAttribute('aria-hidden','true')
 node(player,'span','Horizon')
 node(player,'i').setAttribute('aria-hidden','true')
 node(player,'span','1:12 / 3:48')
 function paintPreview(){
  menu.replaceChildren()
  node(menu,'b',t('Bibliothèque','Library'))
  for(const key of ['playlists','discovery'])if(draft[key])node(menu,'span',features[key][0])
  if(draft.imports)node(menu,'span',t('Traitement','Processing'))
  else if(['metadata','health','organize','multiformat'].some(k=>draft[k]))node(menu,'span','Maintenance')
  node(menu,'span',t('Paramètres','Settings'))
  tools.replaceChildren()
  for(const key of ['metadata','health','organize','imports','multiformat']){
   if(draft[key])node(tools,'span',features[key][0]).dataset.tool=key
  }
  tools.hidden=!tools.childElementCount
 }
 const details=node(area,'details'),summary=node(details,'summary')
 const grid=node(details,'div','','opGrid')
 const switches=keys.map(key=>{
  const row=button(grid,'',()=>{draft[key]=!draft[key];update()})
  row.dataset.feature=key
  row.setAttribute('role','switch')
  const text=node(row,'span')
  node(text,'strong',features[key][0])
  node(text,'span',features[key][1])
  node(row,'i').setAttribute('aria-hidden','true')
  return row
 })
 node(area,'p',t('Le mode maintenance personnel, les intégrations externes et l’égaliseur gardent leurs propres réglages.','Personal maintenance mode, external integrations and the equalizer keep their own settings.'))
 const impact=node(area,'div','','opImpact')
 impact.setAttribute('aria-live','polite')
 const actions=node(area,'div','','opActions')
 actions.hidden=setup
 const cancel=button(actions,t('Annuler','Cancel'),()=>{draft={...saved};update()})
 const submit=button(actions,t('Enregistrer le profil','Save profile'),()=>save().catch(error=>{message.textContent=error.message}))
 submit.className='primary'
 function update(){
  if(setup)document.dispatchEvent(new CustomEvent('supra-setup-modules',{detail:{...draft}}))
  paintPreview()
  badge.textContent=label()
  message.textContent=''
  cards.forEach((card,i)=>card.setAttribute('aria-pressed',String(keys.every(k=>draft[k]===choices[ids[i]][k]))))
  switches.forEach((row,i)=>row.setAttribute('aria-checked',String(draft[keys[i]])))
  summary.textContent=t('À la carte','Customize')+' · '+keys.filter(k=>draft[k]).length+' / '+keys.length
  impact.replaceChildren()
  if(setup&&!draft.multiformat)node(impact,'p',t('Le format et le débit seront conservés pour une future activation du multiformat.','Format and bitrate settings will be kept for when multiple formats are enabled.'))
  for(const on of [true,false]){
   const names=keys.filter(k=>draft[k]===on&&saved[k]!==on).map(k=>features[k][0])
   if(names.length)node(impact,'p',(on?t('Activation','Enable'):t('Désactivation','Disable'))+' · '+names.join(', '))
  }
  submit.disabled=cancel.disabled=!changed()
 }
 function accept(data){
  if(!valid(data.modules)||!ids.every(id=>valid(data.presets?.[id])))throw Error(fail)
  choices=data.presets
  saved=data.modules
  draft={...saved}
  update()
  area.hidden=false
 }
 async function load(){
  retry.hidden=area.hidden=true
  message.textContent=t('Chargement du profil…','Loading profile…')
  try{
   const response=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(10000)})
   if(!response.ok)throw Error()
   accept(await response.json())
  }catch{message.textContent=fail;retry.hidden=false}
 }
 async function save(){
  if(!changed())return false
  if(busy)throw Error(t('Enregistrement en cours…','Saving…'))
  busy=true
  area.inert=true
  message.textContent=t('Enregistrement…','Saving…')
  try{
   const modules=Object.fromEntries(keys.map(k=>[k,draft[k]]))
   const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json','X-SupraBox':session.csrf},body:JSON.stringify({modules})})
   const data=await response.json().catch(()=>({error:fail}))
   if(!response.ok||data.error)throw Error(data.error||fail)
   accept(data)
   const updated=Object.fromEntries(keys.map(k=>[k,saved[k]]))
   Object.assign(window.supraModules??={},updated)
   document.documentElement.dataset.modulesOff=Object.keys(window.supraModules).filter(k=>!window.supraModules[k]).join(' ')
   if(parent!==window&&parent.supraModules)Object.assign(parent.supraModules,updated)
   window.dispatchEvent(new Event('supra-features'))
   message.textContent=t('Profil enregistré.','Profile saved.')
   return true
  }catch(error){
   if(error instanceof TypeError)throw Error(fail)
   throw error
  }finally{busy=false;area.inert=false}
 }
 supraSession.then(current=>{
  if(current?.user?.role!=='admin')return
  session=current
  root.hidden=false
  window.operatingProfile={save,summary:()=>saved?label()+' · '+(keys.filter(k=>draft[k]).map(k=>features[k][0]).join(', ')||t('Bibliothèque et lecteur','Library and player')):''}
  load()
 })
})()
