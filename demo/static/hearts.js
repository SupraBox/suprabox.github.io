;(()=>{
 const t=window.supraT||(fr=>fr)
 const versions=new Map()
 let sequence=0,noticeTimer
 function note(message){
  let box=document.getElementById('heartNotice')
  if(!box){
   box=document.createElement('div')
   box.id='heartNotice'
   box.setAttribute('role','status')
   document.body.append(box)
  }
  box.textContent=message
  box.hidden=false
  clearTimeout(noticeTimer)
  noticeTimer=setTimeout(()=>box.hidden=true,3800)
 }
 function display(button,item){
  button.dataset.pending=String(item.status==='pending')
  button.setAttribute('aria-pressed',String(item.liked))
  const action=item.liked?t('Retirer des favoris','Remove from favorites'):t('Ajouter aux favoris','Add to favorites')
  const sync={synced:'Jellyfin',pending:t('Local uniquement · synchronisation impossible','Local only · sync failed'),local:'SupraBox',unavailable:t('Jellyfin non vérifié','Jellyfin not verified')}
  button.title=action+' · '+sync[item.status]
  button.setAttribute('aria-label',action+' · '+button.dataset.song)
  button.innerHTML='<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="'+(item.liked?'currentColor':'none')+'"><path d="M12 21C9 18 2 14 2 8a5.5 5.5 0 0 1 10-3 5.5 5.5 0 0 1 10 3c0 6-7 10-10 13Z"/></svg>'
 }
 function update(ids,item){
  for(const id of ids){
   versions.set(id,++sequence)
   for(const button of document.querySelectorAll('button[data-heart="'+id+'"]'))display(button,item)
  }
 }
 window.addEventListener('supra-heart',e=>update(e.detail.group,e.detail))
 async function send(ids,liked){
  if(window.playerAccount&&!window.playerAccount.csrf)await window.playerAccount.verify()
  const token=window.playerAccount?.csrf||(typeof supraSession!=='undefined'&&(await supraSession)?.csrf)
  if(!token)throw Error()
  const response=await fetch('/api/listens/favorites',{method:'POST',headers:{'Content-Type':'application/json','X-SupraBox':token},body:JSON.stringify({ids,liked})})
  if(!response.ok)throw Error()
  return (await response.json()).favorites
 }
 async function toggle(button){
  const id=button.dataset.heart,liked=button.getAttribute('aria-pressed')!=='true'
  button.disabled=true
  versions.set(id,++sequence)
  try{
   const item=(await send([id],liked))[id]
   window.dispatchEvent(new CustomEvent("supra-heart",{detail:item}))
   const peer=window===parent?document.getElementById('screen')?.contentWindow:parent
   if(peer&&peer!==window)peer.dispatchEvent(new peer.CustomEvent('supra-heart',{detail:item}))
   note((liked?t('Ajouté aux favoris','Added to favorites'):t('Retiré des favoris','Removed from favorites'))+
    (item.status==='synced'?' · Jellyfin':item.status==='pending'?t(' · Local uniquement, Jellyfin non synchronisé',' · Local only, Jellyfin not synced'):' · SupraBox'))
  }catch{note(t('Favori non enregistré. Réessaie.','Favorite not saved. Try again.'))}
  finally{if(button.dataset.heart===id)button.disabled=false}
 }
 window.bindHearts=async root=>{
  const buttons=[...root.querySelectorAll('button[data-heart]')]
  for(const b of buttons){
   b.disabled=false
   display(b,{liked:false,status:'local'})
   b.onclick=e=>{e.stopPropagation();toggle(b)}
  }
  const cursor=sequence
  for(let offset=0;offset<buttons.length;offset+=100){
   const group=buttons.slice(offset,offset+100)
   const ids=group.map(b=>b.dataset.heart)
   try{
    const values=await send(ids)
    group.forEach((b,i)=>{
     if(b.isConnected&&b.dataset.heart===ids[i]&&values?.[ids[i]]&&(versions.get(ids[i])||0)<=cursor&&!b.disabled)display(b,values[ids[i]])
    })
   }catch{}
  }
 }
})()
