const dialog=$('removeDialog')
let removalAlbum
function openRemoval(){
 removalAlbum=current
 const {files,artist,album}=removalAlbum,t=window.supraT
 $('removeTitle').textContent=artist+' · '+album
 const groups=[]
 for(const root of ['library','archive']){
  const rows=files.filter(f=>f.root===root)
  for(const codec of new Set(rows.map(f=>f.codec))){
   groups.push({root,codec,tracks:rows.filter(f=>f.codec===codec)})
  }
 }
 const delivery=groups.filter(g=>g.root==='library')
 $('removeList').innerHTML=groups.map(({root,codec,tracks},i)=>{
  const writable=root==='library'?state.writeOpus:state.writeFlac
  const label=root==='library'?t('Bibliothèque','Library'):t('Archives','Archive')
  const selected=root==='library'&&(codec==='Opus'||delivery.length===1&&codec!=='FLAC')
  const attr=!writable?' disabled':selected?' checked':''
  const title=esc(codec||t('Autre','Other'))+' · '+label
  return '<section><label class="removeFormat"><input type="checkbox" data-all="'+i+'"'+attr+'><b>'+title+'</b>'+
   (writable?'':' · '+t('Lecture seule','Read-only'))+'</label>'+
   '<details><summary>'+tracks.length+t(' fichier(s)',' file(s)')+' · '+mb(tracks.reduce((n,f)=>n+f.stamp[0],0))+'</summary>'+
   tracks.map(f=>'<label><input type="checkbox" data-group="'+i+'" data-root="'+root+'" value="'+esc(f.id)+'"'+attr+'> '+esc(f.rel)+' · '+mb(f.stamp[0])+'</label>').join('')+'</details></section>'
 }).join('')
 $('removeError').textContent=''
 removalTotal()
 dialog.showModal()
}
function removalTotal(){
 const ids=[...dialog.querySelectorAll('[data-root]:checked:not(:disabled)')].map(b=>b.value)
 const selected=removalAlbum.files.filter(f=>ids.includes(f.id))
 const size=selected.reduce((acc,f)=>acc+f.stamp[0],0)
 const formats=[...new Set(selected.map(f=>f.codec))].join(' + ')
 const kept=ids.length&&removalAlbum.files.some(f=>f.codec==='FLAC')&&!selected.some(f=>f.codec==='FLAC')
 $('removeCount').textContent=[formats,ids.length+window.supraT(' fichier(s)',' file(s)'),mb(size),
  selected.some(f=>f.root==='archive')&&window.supraT('Archives incluses','Including archives'),
  kept&&window.supraT('FLAC conservés','FLAC kept')].filter(Boolean).join(' · ')
 $('removeConfirm').disabled=!ids.length
 return ids
}
dialog.onchange=e=>{
 for(const box of dialog.querySelectorAll('[data-all]')){
  const items=[...dialog.querySelectorAll('[data-group="'+box.dataset.all+'"]')]
  if(box===e.target&&!box.disabled)items.forEach(b=>b.checked=box.checked)
  box.checked=items.every(b=>b.checked)
  box.indeterminate=!box.checked&&items.some(b=>b.checked)
 }
 removalTotal()
}
const trashPost=(action,id,body={})=>api('/collection/'+action+'/'+id,{method:'POST',headers:{'X-SupraBox':token,'Content-Type':'application/json'},body:JSON.stringify({confirm:true,...body})})
$('removeConfirm').onclick=async()=>{
 const files=removalTotal()
 if(!files.length)return
 $('removeConfirm').disabled=true
 try{
  await trashPost('remove',removalAlbum.id,{files,version:removalAlbum.version})
  dialog.close()
  offsets.overview=0
  history.back()
  await refresh()
 }catch(e){$('removeError').textContent=e.message+window.supraT(' Termine toute simulation ou préparation en attente.'," Finish any pending preview or staging.");removalTotal()}
}
$('removeCancel').onclick=()=>dialog.close()
document.addEventListener('click',e=>{
 if(e.target.closest('#removeAlbum'))openRemoval()
})
