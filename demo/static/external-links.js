;(()=>{
 const dialog=document.querySelector('#externalLinks')
 const details=dialog.querySelector('details'),status=$('externalStatus')
 const list=$('externalList'),options=$('externalOptions'),save=$('externalSave')
 const error=details.querySelector('[role=alert]')
 let revision=0,url
 const node=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text})
 const t=linkT
 const initials={musicbrainz:'MB',spotify:'Sp',apple:'AM',deezer:'Dz',discogs:'Di',qobuz:'Q',amazon:'Az',youtube:'YT',wikipedia:'W'}
 const label=s=>s.id==='wikipedia'?t('Wikipédia','Wikipedia'):s.label
 const action=s=>s.direct?t('Lien direct','Direct link'):t('Rechercher','Search')
 function visible(data){
  return data.order.map(id=>data.services.find(s=>s.id===id)).filter(s=>s?.url)
 }
 function anchor(s,compact){
  const link=node('a',compact?initials[s.id]:label(s))
  link.href=s.url
  link.target='_blank'
  link.rel='noopener noreferrer'
  link.title=label(s)+' · '+action(s)+' ↗'
  link.setAttribute('aria-label',link.title)
  link.dataset.service=s.id
  link.dataset.direct=String(s.direct)
  if(!compact)link.append(node('small',action(s)+' ↗'))
  return link
 }
 let stripRevision=0
 function strip(data){
  const bar=$('serviceStrip')
  if(!bar)return
  stripRevision++
  const services=visible(data)
  bar.setAttribute('role','group')
  bar.setAttribute('aria-label',t('Liens album','Album links'))
  bar.replaceChildren(...services.map(s=>anchor(s,true)))
  if(services.some(s=>!s.direct))bar.append(node('small',t('⌕ Recherche','⌕ Search')))
  bar.hidden=!services.length
 }
 window.albumLinks=async id=>{
  const stamp=++stripRevision
  try{
   const data=await api('/collection/links/'+encodeURIComponent(id)+'?kind=album')
   if(stamp===stripRevision)strip(data)
  }catch{ /* The dialog remains available for retry. */ }
 }
 function render(data){
  const messages={
   pending:t('Vérification sur MusicBrainz…','Checking MusicBrainz…'),
   offline:t('MusicBrainz indisponible. Liens en cache ou recherches proposés.','MusicBrainz unavailable. Showing cached links or searches.'),
   conflict:t('Groupe de parutions différent des tags. Seule la fiche de l’édition est proposée en lien direct.','Release group differs from tags. Only the edition has a direct link.'),
   unknown:t('Identifiant absent ou ambigu. Recherche par nom uniquement.','Missing or ambiguous ID. Search by name only.'),
   ready:t('Les liens directs proviennent de MusicBrainz.','Direct links come from MusicBrainz.')}
  const services=visible(data)
  status.textContent=services.length?messages[data.state]:t('Aucun service sélectionné pour cette fiche.','No services selected for this page.')
  list.replaceChildren(...services.map(s=>anchor(s,false)))
  if(url==='/collection/links/'+encodeURIComponent(current?.id)+'?kind=album')strip(data)
 }
 function edit(data){
  options.replaceChildren()
  const ids=new Set([...data.order,...data.services.map(s=>s.id)])
  for(const id of ids){
   const service=data.services.find(s=>s.id===id)
   const name=label(service)+(id==='wikipedia'?t(' (artistes)',' (artists)'):'')
   const row=document.createElement('div'),caption=node('label',name)
   caption.prepend(Object.assign(document.createElement('input'),{type:'checkbox',value:id,checked:data.order.includes(id)}))
   row.append(caption)
   for(const up of [true,false]){
    const button=node('button',up?'↑':'↓')
    button.setAttribute('aria-label',(up?t('Monter ','Move up '):t('Descendre ','Move down '))+name)
    button.onclick=()=>{
     const sibling=up?row.previousElementSibling:row.nextElementSibling
     if(sibling)up?sibling.before(row):sibling.after(row)
     button.focus()
    }
    row.append(button)
   }
   options.append(row)
  }
  details.hidden=false
 }
 async function load(){
  const stamp=++revision
  try{
   const data=await api(url)
   if(stamp!==revision)return
   $('externalTitle').textContent=data.title
   edit(data)
   render(data)
   if(data.state==='pending'){
    const resolved=await api(url+'&resolve=1')
    if(stamp===revision)render(resolved)
   }
  }catch{
   if(stamp===revision)status.textContent=t('Impossible de charger les liens. Réessaie plus tard.','Unable to load links. Try again later.')
  }
 }
 dialog.onclose=()=>{revision++}
 document.addEventListener('click',e=>{
  const button=e.target.closest('button[data-links]')
  if(!button)return
  url='/collection/links/'+encodeURIComponent(button.dataset.aid)+'?kind='+button.dataset.links
  $('externalKind').textContent=button.dataset.links==='artist'?t('ARTISTE','ARTIST'):'ALBUM'
  $('externalTitle').textContent=t('Liens externes','External links')
  status.textContent=t('Chargement…','Loading…')
  list.replaceChildren()
  details.hidden=true
  details.open=false
  error.textContent=''
  save.disabled=false
  dialog.querySelector('form button').textContent=t('Fermer','Close')
  details.querySelector('summary').textContent=t('Choisir et ordonner mes services','Choose and reorder my services')
  details.querySelector('p').textContent=t('Ce choix s’applique aux albums et aux artistes de ton profil.','These settings apply to albums and artists in your profile.')
  save.textContent=t('Enregistrer','Save')
  dialog.showModal()
  load()
 })
 save.onclick=async()=>{
  const stamp=++revision
  save.disabled=true
  error.textContent=''
  const order=Array.from(options.querySelectorAll('input:checked'),i=>i.value)
  try{
   await api('/collection/links',{method:'POST',headers:{'X-SupraBox':token,'Content-Type':'application/json'},body:JSON.stringify(order)})
   if(stamp!==revision)return
   details.open=false
   if(current && url.endsWith('kind=artist'))window.albumLinks(current.id)
   save.disabled=false
   load()
  }catch{
   if(stamp===revision){
    save.disabled=false
    error.textContent=t('Enregistrement impossible. Réessaie.','Could not save. Try again.')
   }
  }
 }
})()

// A sibling of the album tile, never a button inside a button.
function artistLink(album){
 const name=album.displayArtist||album.artist||linkT('Artiste','Artist')
 const label=linkT('Liens artiste · ','Artist links · ')+name
 return '<button type="button" class="artistLinks" data-links="artist" data-aid="'+esc(album.id)+
  '" aria-haspopup="dialog" aria-controls="externalLinks" aria-label="'+esc(label)+'" title="'+esc(label)+'">'+
  '<span>'+esc(name)+'</span><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">'+
  '<path d="M10 6l2-2a5.66 5.66 0 0 1 8 8l-3 3m-3 3-2 2a5.66 5.66 0 0 1-8-8l3-3m1 7 8-8"/></svg></button>'
}
