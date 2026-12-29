// The server resolves playable tracks from current measurements, never from supplied IDs.
window.supraZone=async(action,zone,title)=>{
 if(window.supraModules?.playlists===false)throw Error()
 const t=window.supraT
 if(action==='radio'){
  const count=await window.parent.supraRadio?.startZone(zone)
  if(!count)throw Error(t('Radio indisponible. Essaie une zone plus large ou vérifie le lecteur.','Radio unavailable. Try a wider area or check the player.'))
  return {count}
 }
 if(action!=='playlist')throw Error()
 const session=await supraSession
 if(!session?.csrf)throw Error(t('Reconnecte-toi pour créer une playlist.','Sign in again to create a playlist.'))
 const response=await fetch('/api/playlists/zone',{method:'POST',
  headers:{'Content-Type':'application/json','X-SupraBox':session.csrf},
  body:JSON.stringify({zone,title})})
 if(response.status===422)throw Error(t('Aucun titre compatible. Élargis la zone.','No playable tracks. Expand the area.'))
 if(!response.ok)throw Error(t('Création impossible. Vérifie le nom et actualise la page.','Could not save. Check the name and refresh the page.'))
 const result=await response.json()
 return {count:result.count,url:'/demo/playlists/?draft='+encodeURIComponent(result.draftId)}
}
