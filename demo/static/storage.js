const $=id=>document.getElementById(id)
const number=n=>n.toLocaleString(window.supraT('fr-FR','en-US'),{maximumFractionDigits:1})
function bytes(n){
 let i=0
 while(n>=1024&&i<5){i++;n/=1024}
 return number(n)+' '+[window.supraT('o','B'),window.supraT('Kio','KiB'),window.supraT('Mio','MiB'),window.supraT('Gio','GiB'),window.supraT('Tio','TiB'),window.supraT('Pio','PiB')][i]
}
function folder(m){
 const p=m.permissions
 const ok=p.writable&&p.readable
 const status=p.readonly?window.supraT('Montage en lecture seule','Read-only mount'):ok?window.supraT('Lecture et écriture','Read and write'):window.supraT('Permissions Linux insuffisantes','Insufficient Linux permissions')
 const hint=p.readonly?window.supraT('Vérifie le mode du montage dans Docker.','Check the Docker mount mode.'):
  !p.readable?window.supraT('Accès en lecture ou traversée refusé.','Read or traversal access denied.'):
  !p.writable?window.supraT('Vérifie les groupes et les ACL du dossier.','Check folder groups and ACLs.'):''
 const acl=p.acl===null?window.supraT('ACL non vérifiables','Cannot verify ACLs'):p.acl?window.supraT('ACL active','Active ACL'):window.supraT('Sans ACL d’accès','No access ACL')
 return '<div class="mount"><div><code>'+m.path+'</code><p>'+m.label+
  (m.indexed!=null?' · '+bytes(m.indexed)+window.supraT(' indexés',' indexed'):'')+'</p></div>'+
  '<small class="'+(p.readonly?'ro':ok?'rw':'denied')+'">'+status+'</small>'+
  window.supraT('<div class="rights">Propriétaire UID ','<div class="rights">Owner UID ')+p.uid+' · GID '+p.gid+' · Mode '+p.mode+
  ' · '+acl+(p.inherit?window.supraT(' · ACL par défaut',' · Default ACL'):'')+(hint?'<p>'+hint+'</p>':'')+'</div></div>'
}
function volumeCard(v){
 const percent=number(v.percent)+' %'
 const level=v.percent>=95?'critical':v.percent>=85?'warning':''
 const title=v.mounts.length===1?v.mounts[0].label:window.supraT('Volume partagé · ','Shared volume · ')+v.mounts.length+window.supraT(' dossiers',' folders')
 const folders=v.mounts.map(folder).join('')
 return '<section class="box '+level+'"><div class="between"><h2>'+title+'</h2><strong>'+percent+'</strong></div>'+
  window.supraT('<div class="usage" role="meter" aria-label="Espace utilisé" aria-valuemin="0" aria-valuemax="100" aria-valuenow="','<div class="usage" role="meter" aria-label="Space used" aria-valuemin="0" aria-valuemax="100" aria-valuenow="')+v.percent+'">'+
  '<span style="width:'+100*v.used/v.total+'%"></span><i style="width:'+100*v.reserved/v.total+'%"></i></div>'+
  '<div class="capacity"><span><b>'+bytes(v.used)+window.supraT('</b> utilisés sur ','</b> used of ')+bytes(v.total)+'</span>'+
  (v.reserved?'<span>'+bytes(v.reserved)+window.supraT(' réservés</span>',' reserved</span>'):'')+'<span><b>'+bytes(v.available)+window.supraT('</b> disponibles</span></div>','</b> available</span></div>')+folders+'</section>'
}
async function measureStorage(){
 const button=$('refreshStorage')
 if(button.disabled)return
 button.disabled=true
 try{
  const response=await fetch('/api/storage',{signal:AbortSignal.timeout(10000)})
  if(!response.ok)throw Error()
  const data=await response.json()
  const account=data.account
  $('account').textContent=window.supraT('Compte SupraBox · UID ','SupraBox account · UID ')+account.uid+' · GID '+account.gid+
   (account.groups.length?window.supraT(' · Groupes supplémentaires ',' · Additional groups ')+account.groups.join(', '):'')
  $('volumes').innerHTML=data.volumes.map(volumeCard).join('')
  $('unavailable').hidden=!data.unavailable.length
  $('unavailable').querySelector('p').textContent=data.unavailable.map(m=>m.label+' ('+m.path+')'+(m.reason?' — '+m.reason:'')).join(' · ')
  $('indexNote').textContent=data.indexedAt?window.supraT('Les tailles audio indexées proviennent du dernier inventaire du ','Indexed audio sizes come from the last inventory on ')+new Date(data.indexedAt*1000).toLocaleString(window.supraT('fr-FR','en-US'))+window.supraT('. Les fichiers annexes sont exclus.','. Extra files are excluded.'):window.supraT('Actualise la bibliothèque pour afficher les tailles des fichiers audio indexés.','Refresh the library to see indexed audio file sizes.')
  const hot=data.volumes.filter(v=>v.percent>=85).length
  $('summary').textContent=window.supraT('Mesure à ','Measured at ')+new Date(data.measured*1000).toLocaleTimeString(window.supraT('fr-FR','en-US'))+window.supraT(' · Actualisation chaque minute',' · Refreshed every minute')+(hot?' · '+hot+window.supraT(' volume(s) à 85 % ou plus',' volume(s) at 85% or more'):'')
  $('live').textContent='SupraBox 1.3.3'
  $('feedback').textContent=''
 }catch{
  $('feedback').textContent=window.supraT('Mesure impossible. Les valeurs précédentes peuvent être obsolètes.','Measurement failed. Previous values may be outdated.')
  $('live').textContent=window.supraT('Indisponible','Unavailable')
  if(!$('volumes').children.length)$('summary').textContent=window.supraT('Aucune mesure disponible.','No measurements available.')
 }finally{button.disabled=false}
}
$('refreshStorage').onclick=measureStorage
measureStorage()
setInterval(()=>{if(!document.hidden)measureStorage()},60000)
