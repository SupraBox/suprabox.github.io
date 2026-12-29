// Shared replay control. Resolve the current album before giving a track to the player.
;(()=>{
 const t=window.supraT
 const make=(tag,cls,label)=>{
  const el=document.createElement(tag)
  el.className=cls
  if(label!=null)el.textContent=label
  return el
 }
 const playButton=event=>{
  const button=make('button','replayCover')
  button.disabled=!event.title||!event.albumId
  button.setAttribute('aria-label',t('Lire ','Play ')+(event.title||t('Piste indisponible','Unavailable track')))
  if(event.title&&event.fileId){
   const image=make('img','')
   image.alt=''
   image.loading='lazy'
   image.onerror=()=>image.remove()
   image.src='/demo/art.svg#'+encodeURIComponent(event.fileId)
   button.append(image)
  }
  const glyph=make('span','playDisc')
  glyph.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">'+supraPlayPath+'</svg>'
  button.append(glyph)
  button.onclick=async()=>{
   button.disabled=true
   try{
    const response=await fetch('/collection/album/'+encodeURIComponent(event.albumId),{cache:'no-store'})
    if(!response.ok)throw Error()
    const album=await response.json()
    const row=albumRows(album).find(r=>r.files.some(f=>f.id===event.fileId))
    if(!row?.item||!button.isConnected)throw Error()
    playSelection([{...row.item,artist:event.artist||row.item.artist}])
   }catch{feedback(t('Piste indisponible. Actualise ton historique.','Track unavailable. Refresh your history.'))}
   finally{button.disabled=false}
  }
  return button
 }
 function track(event){
  const el=make('div','playIdentity')
  el.append(playButton(event))
  const copy=make(event.albumId?'a':'div','playName')
  if(event.albumId)copy.href='/demo/library/?album='+encodeURIComponent(event.albumId)
  copy.append(make('strong','',event.title||t('Titre indisponible','Track unavailable')),make('span','',event.artist))
  el.append(copy)
  return el
 }
 window.listenTrack=track
 const rail=document.getElementById('playedRail')
 if(!rail)return
 async function recent(){
  try{
   const res=await fetch('/api/listens',{cache:'no-store'})
   if(!res.ok)return
   const data=await res.json(),seen=new Set(),items=[]
   if(!data.enabled?.history)return
   for(const event of data.events){
    if(!event.qualified||!event.albumId||!event.title||seen.has(event.fileId))continue
    seen.add(event.fileId)
    items.push(track(event))
    if(items.length===6)break
   }
   document.getElementById('playedItems').replaceChildren(...items)
   rail.hidden=!items.length
  }catch{rail.hidden=true}
 }
 recent()
})()
