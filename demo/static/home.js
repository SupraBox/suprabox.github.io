let profile='local'
function scoped(path){
 return path+(path.includes('?')?'&':'?')+'profile='+encodeURIComponent(profile)
}
// Localize scorer labels without rewriting artist or genre names.
const affinityLabels=new Map([
 ['Artiste écouté ou favori','Played or favorite artist'],['Artiste familier','Familiar artist'],
 ['Nouvel artiste','New artist'],['Favori','Favorite'],['Dans ta liste','On your list'],['Ignoré','Ignored']
])
function explain(r){
 const reasons=String(r.why||'')
 const similar=r.similar?'Proche de '+r.similar:''
 const english=reasons.split(similar||undefined).map(part=>part.split(' · ').map(reason=>{
  if(reason.startsWith('Proche de '))return 'Similar to '+reason.slice('Proche de '.length)
  if(reason.endsWith(' dans ton top genres'))return reason.slice(0,-' dans ton top genres'.length)+' is among your top genres'
  return affinityLabels.get(reason)||reason
 }).join(' · ')).join('Similar to '+r.similar)
 return '<p class="affinity"><b>'+r.affinity+'/100</b> '+esc(window.supraT(reasons,english))+'</p>'
}
function picks(r){
 return [['favorite',window.supraT('♡ Favori','♡ Favorite'),window.supraT('♥ Favori','♥ Favorite')],['later',window.supraT('+ À importer','+ To import'),window.supraT('✓ À importer','✓ To import')],['ignored',window.supraT('Ignorer','Ignore'),window.supraT('Réafficher','Unhide')]].map(([key,add,remove])=>
 '<button data-act="'+key+'" aria-pressed="'+(r.pref===key)+'">'+(r.pref===key?remove:add)+'</button>').join('')+
 (r.ignore?window.supraT('<button data-act="artist">Réafficher l’artiste</button>','<button data-act="artist">Unhide artist</button>'):'')
}
function miniature(r){
 const id=rows.push(r)-1
 const extra=r.previous>r.rank?'▲ '+(r.previous-r.rank)+' places':r.last?window.supraT('Écouté le ','Last played on ')+r.last.slice(0,10):r.date||''
 const local=r.local[0]
 return '<div class="mini" data-i="'+id+'"><div class="sleeve">'+discoverySleeve(r.cover,r.fallbackCover)+'</div>'+
 '<small>'+esc(r.artist)+'</small><strong>'+esc(r.title)+'</strong><span>'+esc(extra)+'</span>'+explain(r)+
 '<div>'+(local?'<a href="/demo/library/?album='+encodeURIComponent(local.id)+window.supraT('">Bibliothèque →</a> · ','">Library →</a> · '):'')+link(r.amazon||r.search,'Amazon Music')+'</div><div class="choices">'+picks(r)+'</div></div>'
}
function musicHome(h){
 rows=[]
 options('profile',Object.entries(h.profiles))
 $('profile').value=profile
 $('level').value=h.level??50
 $('intensity').textContent=$('level').value+' %'
 $('fetchStats').hidden=$('clearStats').hidden=profile==='local'
 const s=h.stats
 const guidance=!discoveryJF?'':Object.keys(h.profiles).some(id=>id!=='local')
  ? window.supraT('Sélectionne ton profil Jellyfin pour intégrer tes écoutes.','Select your Jellyfin profile to include your listening history.')
  : '<a href="/demo/account/?tab=sync">'+window.supraT('Gérer la synchronisation Jellyfin →','Manage Jellyfin sync →')+'</a>'
 const chips=(values,counts)=>(values||[]).slice(0,10).map(([k,w])=>'<span>'+esc(k)+' · '+(counts?fmt(counts[k]||0)+window.supraT(' écoutes',' plays'):fmt(w)+' pts')+'</span>').join('')
 const history=list=>(list||[]).map(t=>'<li>'+esc([t.artist,t.title===t.artist?'':t.title,t.last?.slice(0,10),t.plays?t.plays+window.supraT(' écoutes',' plays'):''].filter(Boolean).join(' · '))+'</li>').join('')
 $('profileStats').innerHTML=s.updated?'<p>'+fmt(s.total)+window.supraT(' lectures · Synchronisé le ',' plays · Synced on ')+new Date(s.updated*1000).toLocaleString(window.supraT('fr-FR','en-US'))+'</p>'+
 window.supraT('<h3>Artistes</h3><div class="chips">','<h3>Artists</h3><div class="chips">')+chips(s.artists,s.listens)+'</div><h3>Genres</h3><div class="chips">'+chips(s.genres)+'</div>'+
 window.supraT('<details><summary>Dernière écoute par piste (','<details><summary>Last play by track (')+s.recent.length+')</summary><ol>'+history(s.recent)+'</ol></details>'+
 window.supraT('<details><summary>Favoris Jellyfin (','<details><summary>Jellyfin favorites (')+s.favorites.length+')</summary><ol>'+history(s.favorites)+'</ol></details>':
 '<p>'+(profile==='local'?window.supraT('Suggestions basées sur la collection. ','Suggestions based on your collection. ')+guidance:window.supraT('Synchronise ce profil pour intégrer ses écoutes.','Sync this profile to include listening history.'))+'</p>'
 const labels={french:window.supraT('Artistes de France · albums à découvrir','Artists from France · albums to explore'),friday:window.supraT('La sélection du vendredi · ','Friday picks · ')+h.friday,new:window.supraT('Nouveautés de tes artistes','New releases by your artists'),because:window.supraT('Parce que tu écoutes…','Because you listen to…'),rise:window.supraT('En forte progression','Climbing fast'),gems:window.supraT('Pépites méconnues','Hidden gems'),classics:window.supraT('Incontournables absents','Essentials you’re missing'),forgotten:window.supraT('À réécouter après six mois','Revisit after six months'),saved:window.supraT('À importer et favoris','To import and favorites'),ignored:window.supraT('Albums ignorés','Ignored albums')}
 let html=window.supraT('<p>« À importer » garde un album de côté jusqu’à son import. « Favori » reste après ajout à la bibliothèque et renforce davantage les recommandations. Un choix remplace l’autre.</p>','<p>“To import” saves an album until you import it. “Favorite” stays after you add it to your library and has a stronger influence on recommendations. Selecting one replaces the other.</p>')
 for(const [key,label] of Object.entries(labels)){
  const list=h.shelves[key]||[]
  const strip='<h2>'+esc(label)+'</h2><div class="rail">'+list.map(miniature).join('')+'</div>'
  if(key==='ignored'&&list.length)html+=window.supraT('<details><summary>Gérer les albums ignorés</summary>','<details><summary>Manage ignored albums</summary>')+strip+'</details>'
  else if(list.length)html+=strip
  else if(key==='saved')html+='<h2>'+label+window.supraT('</h2><p>Ajoute des albums avec « + À importer » ou « ♡ Favori ».</p>','</h2><p>Add albums with “+ To import” or “♡ Favorite”.</p>')
 }
 if(discoveryLB&&h.similar.length)html+=window.supraT('<h2>Artistes à découvrir</h2><div class="rail">','<h2>Artists to discover</h2><div class="rail">')+h.similar.map(x=>'<div class="suggest">'+link('https://music.amazon.fr/search/'+encodeURIComponent(x.name),esc(x.name))+window.supraT('<p>Proche de ','<p>Similar to ')+esc(x.via)+'</p></div>').join('')+'</div>'
 if(!h.shelves.friday.length)html='<p class="empty">'+window.supraT('Actualise les classements pour alimenter ta sélection.','Refresh charts to populate your picks.')+'</p>'+html
 $('results').innerHTML=html
 loadArt()
}
document.getElementById('profile').onchange=e=>{
 profile=e.target.value
 $('profileStats').replaceChildren()
 setup('home')
}
document.getElementById('level').oninput=e=>$('intensity').textContent=e.target.value+' %'
document.getElementById('level').onchange=e=>act({action:'level',value:+e.target.value})
async function syncProfile(clear){
 if(!discoveryJF)return
 if(clear){
  const name=$('profile').selectedOptions[0]?.textContent
  if(!name||$('profile').value!==profile||profile==='local')return
  if(!confirm(window.supraT('Effacer les statistiques de « ','Clear statistics for “')+name+window.supraT(' » dans SupraBox ? Les écoutes sur le serveur Jellyfin restent intactes.','” in SupraBox? Your Jellyfin listening history will stay intact.')))return
 }
 $('fetchStats').disabled=$('profile').disabled=$('clearStats').disabled=true
 const previous=$('fetchStats').textContent
 $('fetchStats').textContent=window.supraT('Synchronisation…','Syncing…')
 try{
  await api(scoped('/discover/sync'),{clear})
  feedback('')
  await load()
 }catch(e){feedback(window.supraT('Synchronisation impossible. Vérifie ta connexion Jellyfin.','Cannot sync. Check your Jellyfin connection.'))}
 finally{
  $('fetchStats').disabled=$('profile').disabled=$('clearStats').disabled=false
  $('fetchStats').textContent=previous
 }
}
document.getElementById('fetchStats').onclick=()=>syncProfile(false)
document.getElementById('clearStats').onclick=()=>syncProfile(true)
