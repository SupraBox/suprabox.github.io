// Compare only displayed text. Never send the annotated HTML to the server.
function metadataPair(current,proposed){
 const diff=titleDiff(current,proposed)
 if(!diff.level)return diff
 const label=titleLevels[diff.level][1]
 for(const key of ['source','proposal']){
  diff[key]='<span class="metaDelta" data-level="'+diff.level+'" title="'+esc(label)+'">'+diff[key]+'</span>'
 }
 return diff
}
// One filter per preview. Filtering never changes the submitted selection.
function tagDiff(items,changes,wrap,{summary=false,history=false}={}){
 const labels={change:window.supraT('Modification',"Change"),remove:window.supraT('Suppression',"Removal"),add:window.supraT('Ajout',"Addition"),keep:window.supraT('Conservé',"Kept")}
 const fields={title:window.supraT('Titre',"Title"),artist:window.supraT('Artiste',"Artist"),album:'Album',albumartist:window.supraT('Artiste de l’album',"Album artist"),date:'Date',originalyear:window.supraT('Année originale',"Original year"),genre:'Genre',composer:window.supraT('Compositeur',"Composer"),tracknumber:window.supraT('Piste',"Track"),discnumber:window.supraT('Disque',"Disc"),lyrics:window.supraT('Paroles',"Lyrics"),lyricist:window.supraT('Parolier',"Lyricist"),credits:window.supraT('Crédits',"Credits"),performer:window.supraT('Interprète',"Performer")}
 const counts={change:0,remove:0,add:0,keep:0}
 const risks=new Set()
 const list=v=>Array.isArray(v)?v:v==null||v===''||(summary&&v==='—')?[]:[v]
 const cell=(label,values,markup)=>'<div data-label="'+label+'">'+(values.length?values.map((v,i)=>'<div>'+(markup?.[i]??esc(v))+'</div>').join(''):'—')+'</div>'
 const before=history?window.supraT('Avant',"Before"):window.supraT('Actuel',"Current"),after=history?window.supraT('Après',"After"):window.supraT('Proposé',"Proposed")
 const files=items.map((item,i)=>{
  const kinds=new Set()
  const rows=Object.entries(changes(item)||{}).map(([key,[a,b]])=>{
   const old=list(a),next=list(b),name=fields[key.toLowerCase()]||key
   const kind=!summary&&Array.isArray(a)&&Array.isArray(b)&&JSON.stringify(a)===JSON.stringify(b)?'keep':
    !old.length&&next.length?'add':old.length&&!next.length?'remove':'change'
   counts[kind]++
   kinds.add(kind)
   const useful=/credit|artist|composer|performer|conductor|producer|arranger|writer|author|lyric|genre|vocal|engineer|musician|remix|paroles|crédit/i.test(key)
   const loss=useful&&old.length&&(kind==='remove'||(kind==='change'&&old.some(v=>!next.includes(v))))
   if(loss)risks.add(name)
   const pairs=!summary&&kind==='change'&&document.getElementById('correctBody')?
    Array.from({length:Math.max(old.length,next.length)},(_,i)=>metadataPair(old[i],next[i])):null
   return '<div class="diffRow" data-kind="'+kind+'"><div><b>'+esc(name)+'</b><div class="diffState">'+labels[kind]+(loss?window.supraT(' · À vérifier'," · Needs review"):'')+'</div></div>'+cell(before,old,pairs?.map(d=>d.source))+cell(after,next,pairs?.map(d=>d.proposal))+'</div>'
  }).join('')
  const grid=rows?window.supraT('<div class="diffRow diffHead"><div>Champ</div><div>',"<div class=\"diffRow diffHead\"><div>Field</div><div>")+before+'</div><div>'+after+'</div></div>'+rows:''
  return '<div data-kinds="'+[...kinds].join(' ')+'">'+wrap(item,i,grid)+'</div>'
 }).join('')
 const total=Object.values(counts).reduce((a,b)=>a+b,0)
 if(!total)return files
 const buttons=Object.entries({all:window.supraT('Tout',"All"),change:window.supraT('Modifications',"Changes"),remove:window.supraT('Suppressions',"Removals"),add:window.supraT('Ajouts',"Additions")}).map(([key,label])=>
  '<button type="button" data-diff="'+key+'" aria-pressed="'+(key==='all')+'" '+(counts[key]===0?'disabled':'')+'>'+label+' ('+(key==='all'?total:counts[key])+')</button>').join('')
 return '<div class="tagDiff">'+(risks.size?window.supraT('<p class="diffWarning">Perte possible de métadonnées · ',"<p class=\"diffWarning\">Possible metadata loss · ")+[...risks].map(k=>esc(k)).join(', ')+'</p>':'')+
  window.supraT('<div class="diffFilters" role="group" aria-label="Filtrer les champs">',"<div class=\"diffFilters\" role=\"group\" aria-label=\"Filter fields\">")+buttons+'</div>'+
  (summary?window.supraT('<p>Les valeurs peuvent être abrégées à 320 caractères.</p>',"<p>Values may be shortened to 320 characters.</p>"):'')+
  window.supraT('<p class="diffHint" hidden>Ce filtre ne change pas la sélection.</p>',"<p class=\"diffHint\" hidden>This filter does not change your selection.</p>")+files+'</div>'
}
document.addEventListener('click',event=>{
 const button=event.target.closest('button[data-diff]')
 if(!button)return
 const root=button.closest('.tagDiff'),kind=button.dataset.diff
 for(const b of root.querySelectorAll('[data-diff]'))b.setAttribute('aria-pressed',String(b===button))
 root.querySelector('.diffHint').hidden=kind==='all'
 for(const file of root.querySelectorAll('[data-kinds]'))file.hidden=kind!=='all'&&!file.dataset.kinds.split(' ').includes(kind)
 for(const row of root.querySelectorAll('[data-kind]'))row.hidden=kind!=='all'&&row.dataset.kind!==kind
})
