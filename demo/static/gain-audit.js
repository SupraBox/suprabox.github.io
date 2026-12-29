;(()=>{
 const el=name=>$('gain'+name)
 const panel=el('Panel'), filter=el('Filter')
 let page=0,timer,busy=false
 const fmt=(n,unit=' dB')=>n==null?'—':n.toLocaleString(window.supraT('fr-FR','en-US'),{maximumFractionDigits:4})+unit
 function scope(row,key){
  const tags=row[key], proposal=row.proposed?.[key]
  const line=(field,label)=>label+' '+fmt(tags[field])+
   (tags[field]==null?'':window.supraT(' · crête estimée ',' · estimated peak ')+fmt(tags[field+'Peak'],' dBFS')+
     (row.measured?window.supraT(' · écart cible ',' · target difference ')+fmt(tags[field+'Offset'],' LU'):''))
  return '<p><b>'+(key==='track'?window.supraT('Piste','Track'):'Album')+window.supraT('</b> · crête du tag ','</b> · tag peak ')+fmt(tags.peak,'')+
   '<br>'+line('rg','ReplayGain')+'<br>'+line('r128','R128')+
   (tags.delta==null?'':window.supraT(' · écart de convention ',' · convention difference ')+fmt(tags.delta))+
   (proposal?'<br>Simulation · '+fmt(proposal.rg)+window.supraT(' · crête brute ',' · raw peak ')+fmt(proposal.peak,''):'')+'</p>'
 }
 const measured=m=>m?window.supraT(' · mesure brute ',' · raw measurement ')+fmt(m.level,' LUFS')+(m.limited?window.supraT(' · gain proposé limité',' · proposed gain limited'):''):''
 function track(row){
  const title='<b>'+esc(row.path)+'</b>'
  if(row.error)return '<article>'+title+' · '+esc(row.error)+'</article>'
  return '<article>'+title+window.supraT('<p>En-tête ','<p>Header ')+fmt(row.header)+measured(row.measured)+'</p>'+
   (row.invalid.length?window.supraT('<p>Tags invalides ou multiples · ','<p>Invalid or duplicate tags · ')+esc(row.invalid.join(', '))+'</p>':'')+
   scope(row,'track')+scope(row,'album')+
   (row.sha256?window.supraT('<p>Flux identique avant et après · SHA-256 <code>','<p>Identical stream before and after · SHA-256 <code>')+esc(row.sha256)+'</code></p>':'')+'</article>'
 }
 function render(r,stale){
  const pages=Math.max(1,Math.ceil((filter.checked?r.flagged:r.albums)/10))
  el('Summary').textContent=(stale?window.supraT('Index modifié depuis ce contrôle. ','Index changed since this check. '):'')+
   (r.partial?window.supraT('Index partiel. ','Partial index. '):'')+(r.errors?r.errors+window.supraT(' erreurs d’indexation hors audit. ',' indexing errors outside audit. '):'')+new Date(r.time*1000).toLocaleString(window.supraT('fr-FR','en-US'))+' · '+r.total+' Opus · '+r.flagged+' / '+r.albums+window.supraT(' albums avec observations. ',' albums with findings. ')+
   (r.deep?r.verified+window.supraT(' flux vérifiés sur copies. ',' streams verified on copies. ')+(r.low==null?window.supraT('Écarts indéterminés.','Unknown differences.'):
    window.supraT('Écarts à −18 LUFS en mode piste avec ReplayGain existant, de ','Differences from −18 LUFS in track mode with existing ReplayGain, from ')+fmt(r.low,' LU')+window.supraT(' à ',' to ')+fmt(r.high,' LU')+'. ')+
    (r.albumLow==null?window.supraT('Écarts album indéterminés.','Unknown album differences.'):window.supraT('Mode album, de ','Album mode, from ')+fmt(r.albumLow,' LU')+window.supraT(' à ',' to ')+fmt(r.albumHigh,' LU')+'.'):
    window.supraT('Lecture des tags uniquement. Niveau réel et écarts à la cible inconnus.','Reading tags only. Actual level and differences from target unknown.'))
  el('Rows').innerHTML=r.items.map(a=>'<details><summary>'+esc(a.artist+' · '+a.album)+measured(a.measured)+
   (a.notes.length?' · '+esc(a.notes.join(' · ')):'')+'</summary>'+a.rows.map(track).join('')+'</details>').join('')||window.supraT('<p>Aucun album.</p>','<p>No albums.</p>')
  const ids=r.items.filter(a=>a.id&&a.notes.length).map(a=>a.id)
  el('Batch').hidden=stale||!ids.length
  el('Batch').textContent=window.supraT('Préparer un lot ReplayGain · ','Prepare ReplayGain batch · ')+count(ids.length,'album')+window.supraT(' avec observations sur cette page',' with findings on this page')
  el('Batch').onclick=()=>prepareFromAudit({ids,gain:true})
  el('Prev').disabled=!page
  el('Next').disabled=page+1>=pages
  el('Page').textContent=(page+1)+' / '+pages
 }
 async function refresh(body){
  if(busy)return
  busy=true
  el('Batch').disabled=true
  clearTimeout(timer)
  el('Read').disabled=el('Measure').disabled=filter.disabled=true
  el('Next').disabled=el('Prev').disabled=true
  try{
   if(body){page=0;await api('/maintenance/gain',body)}
   const s=await api('/maintenance/gain?page='+page+'&flag='+Number(filter.checked))
   el('Status').textContent=!s.indexed?window.supraT('Actualise d’abord l’index dans Bibliothèque.','Refresh the index in Library first.'):
    (s.running?s.done+' / '+s.total+window.supraT(' pistes lues · ',' tracks read · '):'')+window.supraLanguage.message(s.message)
   el('Read').disabled=el('Measure').disabled=s.running||!s.indexed||!token
   el('Progress').hidden=el('Cancel').hidden=!s.running
   el('Results').hidden=!s.report
   el('Progress').max=s.total||1
   el('Progress').value=s.done
   if(s.report)render(s.report,s.report.indexed!==s.indexed)
   el('Batch').disabled=!!s.running
   if(panel.open&&(s.running||!token))timer=setTimeout(()=>refresh(),1500)
  }catch(e){
   el('Status').textContent=e.message
   if(panel.open)timer=setTimeout(()=>refresh(),3500)
  }finally{busy=false;filter.disabled=false}
 }
 el('Read').onclick=()=>refresh({deep:false})
 el('Measure').onclick=()=>refresh({deep:true})
 el('Cancel').onclick=()=>refresh({cancel:true})
 filter.onchange=()=>{page=0;refresh()}
 el('Next').onclick=()=>{page++;refresh()}
 el('Prev').onclick=()=>{page--;refresh()}
 panel.ontoggle=()=>{if(panel.open)refresh();else clearTimeout(timer)}
})()
