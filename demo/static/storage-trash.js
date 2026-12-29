const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const mb=n=>(n/1e6).toFixed(1)+window.supraT(' Mo',' MB')
let token,state={},lastBin='',checking=false,restoring=false
async function api(url,options){
 const r=await fetch(url,options)
 if(!r.ok)throw Error(r.status===400?await r.text():r.status===409?window.supraT('Opération en cours ou contenu modifié. Réessaie après actualisation.','Operation in progress or content changed. Refresh and retry.'):window.supraT('Corbeille inaccessible.','Cannot access trash.'))
 return options?null:r.json()
}
async function refresh(force=false){
 if(checking||emptying||!$('trashBox').open)return
 checking=true
 try{
  if(!token)token=(await api('/api')).token
  state=await api('/collection/state')
  const key=[state.trashDays,state.trashRevision,state.busy,state.revision].join('/')
  if(force||lastBin!==key){
   $('retention').textContent=state.trashDays?window.supraT('Conservation · ','Retention · ')+state.trashDays+window.supraT(' jours',' days'):window.supraT('Conservation illimitée','Unlimited retention')
   await trashList()
   lastBin=key
   if(restoring&&!state.busy){
    $('trashResult').textContent=state.error||state.message||window.supraT('Restauration terminée.','Restore complete.')
    restoring=false
    measureStorage()
   }
  }
 }catch(e){$('trashResult').textContent=e.message;$('emptyTrash').disabled=true;lastBin=''}
 finally{checking=false}
}
setInterval(()=>{if(!document.hidden)refresh()},3000)
const trashPost=(action,id,body={})=>api('/collection/'+action+'/'+id,{method:'POST',headers:{'X-SupraBox':token,'Content-Type':'application/json'},body:JSON.stringify({confirm:true,...body})})
let trashJobs=[],confirmedEntries,emptying=false
const emptyDialog=$('emptyDialog')
$('emptyTrash').onclick=()=>{
 if(!trashJobs.length||emptying)return
 confirmedEntries=Object.fromEntries(trashJobs.map(j=>[j.id,j.version]))
 const count=trashJobs.length,sources=trashJobs.filter(j=>j.source).length
 const bytes=trashJobs.reduce((n,j)=>n+j.size,0)
 const files=trashJobs.reduce((n,j)=>n+j.files.length,0)
 $('emptyCount').textContent=count+window.supraT(' lot(s) · ',' batch(es) · ')+files+window.supraT(' fichier(s) · ',' file(s) · ')+mb(bytes)+
  (sources?window.supraT(' · dont ',' · including ')+sources+window.supraT(' source(s) écartée(s)',' discarded source(s)'):'')
 emptyDialog.showModal()
}
$('emptyCancel').onclick=()=>emptyDialog.close()
$('emptyConfirm').onclick=async()=>{
 if(emptying||!confirmedEntries)return
 emptying=true
 $('emptyTrash').disabled=true
 emptyDialog.close()
 $('trashResult').textContent=window.supraT('Vidage en cours…','Emptying…')
 try{
  await trashPost('trash','empty',{entries:confirmedEntries})
  $('trashResult').textContent=window.supraT('Corbeille vidée.','Trash emptied.')
 }catch(e){$('trashResult').textContent=e.message}
 finally{
  confirmedEntries=null
  emptying=false
  await refresh(true);measureStorage()
 }
}
async function trashList(){
 const jobs=await api('/collection/trash')
 trashJobs=jobs
 $('emptyTrash').disabled=state.busy||emptying||!jobs.length||!token
 const expiry=j=>state.trashDays?window.supraT(' · Purge à partir du ',' · Purge from ')+new Date((j.time+state.trashDays*86400)*1000).toLocaleString(window.supraT('fr-FR','en-US')):window.supraT(' · Conservation illimitée',' · Unlimited retention')
 $('bin').innerHTML=jobs.map(j=>'<details><summary>'+esc(j.artist+' · '+j.album)+' · '+mb(j.size)+' · '+new Date(j.time*1000).toLocaleString(window.supraT('fr-FR','en-US'))+expiry(j)+'</summary>'+j.files.map(f=>'<p>'+esc(f)+'</p>').join('')+'<button data-recover="'+j.id+'" data-source="'+!!j.source+'">'+(j.source?window.supraT('Restaurer dans Écartés','Restore to Discarded'):window.supraT('Restaurer les fichiers','Restore files'))+'</button></details>').join('')||window.supraT('<p>Corbeille vide.</p>','<p>Trash is empty.</p>')
}
$('trashBox').ontoggle=()=>{refresh(true)}
document.addEventListener('click',e=>{
 const b=e.target.closest('button')
 if(!b)return

 if(b.dataset.recover)confirmInline(b,b.dataset.source==='true'?window.supraT('Restaurer dans /inbox et conserver la source dans Écartés sans lancer de traitement ?','Restore to /inbox and keep the source in Discarded without starting processing?'):window.supraT('Restaurer les fichiers à leur emplacement d’origine ?','Restore files to their original location?'),async()=>{
  try{await trashPost('recover',b.dataset.recover);restoring=true;$('trashResult').textContent=window.supraT('Restauration demandée…','Restore requested…');await refresh(true)}catch(e){feedback(e.message)}
 })
})
