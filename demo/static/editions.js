// The release reference and the files being modified are independent choices.
function retagScope(a,kind){
 const formats=kind==='retag-both'?['FLAC','Opus']:kind==='retag'?['FLAC']:kind==='retag-opus'?['Opus']:[]
 const paths=new Set()
 for(const f of a.files){
  if(formats.length&&!formats.includes(f.codec))continue
  if(!(f.codec==='FLAC'&&f.root==='archive'||f.codec==='Opus'&&f.root==='library'))continue
  const path='/'+f.root+'/'+(f.rel||'')
  paths.add(path.slice(0,path.lastIndexOf('/')+1))
 }
 return '<strong>'+(formats.length?window.supraT('Cible · ',"Target · ")+formats.join(' + '):window.supraT('Dossiers à vérifier',"Folders to check"))+'</strong>'+
  formats.map(fmt=>'<div class="scopeFormat">'+badge(fmt)+' '+window.supraT('Pistes par disque','Tracks per disc')+' · '+esc(discLayout(a,fmt))+'</div>').join('')+
  [...paths].map(path=>'<code>'+esc(path)+'</code>').join('')
}
function retagForm(a,copy=''){
 const choices=[['FLAC','retag',a.retag],['Opus','retag-opus',a.retagOpus],
  [window.supraT('FLAC et Opus',"FLAC and Opus"),'retag-both',a.retag&&a.retagOpus&&!a.positionIssue&&a.flac===a.opus]].filter(c=>c[2])
 if(!a.flac&&!a.opus)return ''
 const refs=['FLAC','Opus'].map(codec=>a.files.find(f=>f.codec===codec&&f.root===(codec==='FLAC'?'archive':'library'))).filter(f=>f?.release)
 const split=a.match&&a.positionIssue&&a.audioVersion&&!a.audioConfirmed
 const [side,codec]=copy.split('-')
 if(codec){
  const pos=choices.findIndex(c=>c[0]===codec)
  if(pos<0)choices.length=0
  else choices.unshift(...choices.splice(pos,1))
 }
 const references=[...new Set(refs.map(f=>f.release))].map(id=>{
  const sources=refs.filter(f=>f.release===id)
  const formats=sources.map(f=>f.codec).join(' / ')
  const year=[...new Set(sources.map(f=>f.year).filter(Boolean))].join(' · ')
  return '<button data-edition="'+esc(id)+'" data-formats="'+formats+'">'+window.supraT('Édition ','Release ')+formats+(year?' · '+esc(year):'')+'</button>'
 }).join('')
 const first=refs.find(f=>f.codec===choices[0]?.[0])||refs[0]
 return '<section hidden class="retag" id="reconcile" aria-labelledby="metaEdition">'+
 (copy?window.supraT('<p><b>Copie ',"<p><b>Copy ")+esc(side)+' · '+esc(codec)+window.supraT('</b> · L’autre copie reste en place. Vérifie le dossier ciblé avant de continuer.</p>',"</b> · The other copy stays in place. Check the target folder before continuing.</p>"):'')+
 (split?'<div class="tagSplit"><b>'+a.opus+' Opus · '+discLayout(a,'Opus')+' → '+discLayout(a,'FLAC')+window.supraT(' pistes comme les FLAC</b><p>Seuls les numéros et les totaux changent. Les autres tags Opus restent intacts.</p><a href="/demo/maintenance/?harmonize=numbering&amp;albums='," tracks as on the FLAC release</b><p>Only numbering and totals change. Other Opus tags stay intact.</p><a href=\"/demo/maintenance/?harmonize=numbering&amp;albums=")+encodeURIComponent(a.id)+window.supraT('">Simuler la renumérotation des Opus</a></div><h3>Ou modifier les tags sans renuméroter</h3>',"\">Preview Opus renumbering</a></div><h3>Or edit tags without renumbering</h3>"):'')+
 '<div class="metaSetup"><div class="metaTarget">'+
 (choices.length?window.supraT('<fieldset><legend>1 · Formats à modifier</legend>',"<fieldset><legend>1 · Formats to edit</legend>")+choices.map(([codec,kind],i)=>
  '<label><input type="radio" name="retag-format" value="'+kind+'" '+(i?'':'checked')+'> '+esc(codec)+'</label>').join('')+'</fieldset>':window.supraT('<p class="mid"><b>Modification indisponible.</b> ',"<p class=\"mid\"><b>Editing unavailable.</b> ")+esc(a.evidence?.coverage?copyNote(a.evidence.coverage):a.positionIssue||a.issue||window.supraT('Aucune cible compatible.',"No compatible target."))+window.supraT(' Reviens à la fiche et vérifie les numéros et les chemins dans les détails de chaque piste.</p>'," Return to the album and check numbers and paths in each track’s details.</p>"))+
 '<div class="tagScope" id="tagScope">'+retagScope(a,choices[0]?.[1])+'</div>'+
 (choices.length&&a.flac&&a.opus&&!choices.some(c=>c[1]==='retag-both')&&!split?window.supraT('<p>Modification commune indisponible. ',"<p>Joint editing unavailable. ")+esc(a.evidence?.coverage?copyNote(a.evidence.coverage):a.positionIssue||window.supraT('Vérifie le nombre de pistes et la numérotation des deux formats.',"Check track counts and numbering for both formats."))+'</p>':'')+
 '</div><div class="metaReference"><h3>'+(choices.length?'2 · ':'')+window.supraT('Édition de référence</h3><p>La parution MusicBrainz fournit les tags, y compris les titres. Elle ne modifie ni l’audio ni le rapprochement des copies.</p><div class="actions">',"Reference release</h3><p>The MusicBrainz release supplies tags, including titles. It does not change the audio or how copies are matched.</p><div class=\"actions\">")+references+
 window.supraT('<button data-edition="">Recherche automatique</button></div>',"<button data-edition=\"\">Automatic search</button></div>")+
 window.supraT('<label>Parution MusicBrainz<input id="release" placeholder="URL ou identifiant de parution" value="',"<label>MusicBrainz release<input id=\"release\" placeholder=\"Release URL or ID\" value=\"")+esc(first?.release)+'"></label>'+
 window.supraT('<div class="actions"><button id="inspectEdition">Comparer cette édition</button><button id="findEdition">Autres éditions</button></div>',"<div class=\"actions\"><button id=\"inspectEdition\">Compare this release</button><button id=\"findEdition\">Other releases</button></div>")+
 '</div></div>'+
 window.supraT('<section id="editionSearch" hidden><label>Titre à rechercher pour ',"<section id=\"editionSearch\" hidden><label>Title to search for ")+esc(a.artist)+'<input id="editionTerm" maxlength="180" placeholder="'+esc(a.album)+window.supraT('"></label> <button id="editionGo">Rechercher</button>',"\"></label> <button id=\"editionGo\">Search</button>")+
 territoryControl()+'<div id="editionList"></div></section><p role="status" id="editionStatus"></p><div id="editionCompare"></div>'+
 (choices.length?window.supraT('<p class="metaPrivacy">Recherche sur MusicBrainz avec les métadonnées et, selon le mode, sur AcoustID avec l’empreinte et la durée. Vérifie les copies avant l’écriture.</p>','<p class="metaPrivacy">Searches send metadata to MusicBrainz and, depending on the mode, a fingerprint and duration to AcoustID. Review copies before writing.</p>')+
 '<button class="primary" id="prepare-tags" data-run="'+choices[0][1]+window.supraT('">Prévisualiser les tags ',"\">Preview tags for ")+choices[0][0]+'</button>':'')+'</section>'
}
function discLayout(a,codec){
 const discs=new Map()
 for(const f of a.files.filter(f=>f.codec===codec))discs.set(f.disc,(discs.get(f.disc)||0)+1)
 return [...discs].sort(([x],[y])=>x-y).map(([,count])=>count).join(' + ')
}
function audioChoice(a){
 if(!a.match||!a.audioVersion||(a.opusReference&&!a.audioConfirmed))return ''
 const t=window.supraT
 const link=(mode,label)=>'<a href="/demo/maintenance/?harmonize='+mode+'&amp;albums='+encodeURIComponent(a.id)+'">'+label+' →</a>'
 const card=(title,note,cta)=>'<div><b>'+title+'</b><p>'+note+'</p>'+cta+'</div>'
 if(!libraryModules.multiformat&&a.audioConfirmed)return ''
 const keep=!libraryModules.multiformat?'':card(a.audioConfirmed?t('Correspondance confirmée','Match confirmed'):t('Conserver les deux éditions','Keep both releases'),
  t('Aucun fichier modifié. Autorise un réencodage ultérieur depuis les FLAC avec les tags Opus.','No files changed. Allow later encoding from FLAC while keeping Opus tags.'),
  '<button id="approveAudio">'+(a.audioConfirmed?t('Retirer la confirmation','Withdraw confirmation'):t('Confirmer la correspondance','Confirm match'))+'</button>')
 const numbers=card(t('Numérotation seule','Numbering only'),
  t('Aligner les numéros et les totaux des pistes et disques. Les identifiants Opus restent liés à l’édition initiale. Les numéros peuvent différer de MusicBrainz.','Align track and disc numbers and totals. Keep the original Opus IDs. Numbers may differ from MusicBrainz.'),
  link('numbering',t('Simuler la numérotation','Preview numbering')))
 const unidentified=a.files.some(f=>f.codec==='Opus'&&f.release)&&!a.files.some(f=>f.codec==='FLAC'&&f.release)
 const full=unidentified?'':card(t('Appliquer l’édition FLAC','Use the FLAC release'),
  t('Reprendre les titres, dates, identifiants MusicBrainz et autres tags FLAC selon tes réglages.','Use FLAC titles, dates, MusicBrainz IDs and other tags according to your settings.'),
  link('1',t('Simuler les tags','Preview tags')))
 if(!keep&&!a.positionIssue&&!full)return ''
 return '<section class="audioChoice"><h3>'+t('Que faire des deux éditions ?','How should these releases be handled?')+'</h3>'+
 '<p>'+a.match.count+'/'+a.match.total+t(' pistes concordantes',' tracks matched')+' · Opus '+discLayout(a,'Opus')+' / FLAC '+discLayout(a,'FLAC')+'</p>'+
 '<div class="editionActions">'+keep+(a.audioConfirmed?'':(a.positionIssue?numbers:'')+full)+'</div><p>'+
 (a.audioConfirmed?t('Retire la confirmation pour comparer à nouveau les options.','Withdraw confirmation to compare options again.'):t('Les simulations conservent le son, les pochettes, le gain et les chemins. Aucune écriture avant validation.','Previews preserve audio, covers, gain and paths. Nothing is written before approval.'))+'</p></section>'
}
// Use explicit browser territory only. UI language and physical location are independent.
function releaseTerritory(){
 for(const locale of navigator.languages?.length?navigator.languages:[navigator.language]){
  try{
   const code=new Intl.Locale(locale).region
   if(/^[A-Z]{2}$/.test(code||''))return code
  }catch{}
 }
 return ''
}
function territoryName(code){
 if(code==='XE')return window.supraT('Europe','Europe')
 if(code==='XW')return window.supraT('Monde','Worldwide')
 if(!code)return ''
 try{return new Intl.DisplayNames(document.documentElement.lang||'en',{type:'region'}).of(code)||code}
 catch{return code}
}
function territoryControl(){
 const local=releaseTerritory(),t=window.supraT
 const europe='AD AL AT AX BA BE BG BY CH CY CZ DE DK EE ES FI FO FR GB GG GI GR HR HU IE IM IS IT JE LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS SE SI SJ SK SM UA VA XK'.split(' ')
 const options=[]
 if(local){
  const codes=europe.includes(local)?[local,'XE','XW']:[local,'XW']
  options.push([codes.join(','),codes.map(territoryName).join(' + ')])
 }
 options.push(['',t('Toutes les régions','All regions')])
 if(local)options.push([local,territoryName(local)])
 options.push(['XE',t('Europe (XE)','Europe (XE)')],['XW',t('Monde (XW)','Worldwide (XW)')])
 const other='AT AU BE BR CA CH CN DE ES FR GB IE IT JP KR MX NL NZ PL PT RU SE US'.split(' ')
  .filter(code=>code!==local).map(code=>[code,territoryName(code)]).sort((a,b)=>a[1].localeCompare(b[1]))
 return '<label class="releaseRegion">'+t('Région de sortie','Release region')+
  '<select>'+options.concat(other).map(([code,text])=>'<option value="'+esc(code)+'">'+esc(text)+'</option>').join('')+'</select></label>'
}
function releaseParams(id,term,offset,region){
 if(id)return new URLSearchParams({release:id})
 const params=new URLSearchParams({q:term,offset})
 if(region.value)params.set('regions',region.value)
 return params
}
function noReleases(region){
 return region.value?window.supraT('Aucune édition dans cette région. Essaie « Toutes les régions ».','No releases in this region. Try “All regions”.'):
  window.supraT('Aucune édition. Essaie un autre titre.','No releases. Try a different title.')
}
function describeEdition(r){
 return '<b>'+esc([r.artist,r.title,r.comment].filter(Boolean).join(' · '))+'</b><p>'+esc([r.date,territoryName(r.country),r.format,r.tracks+(r.tracks===1?window.supraT(' piste',' track'):window.supraT(' pistes',' tracks')),r.label,r.catalog,r.barcode].filter(Boolean).join(' · '))+'</p>'+
 '<a target="_blank" rel="noopener noreferrer" href="https://musicbrainz.org/release/'+encodeURIComponent(r.id)+'">MusicBrainz ↗</a>'
}
function comparisonTable(r,target=document.querySelector('#reconcile [name=retag-format]:checked')?.value){
 const duration=s=>s==null?'—':Math.floor(Math.round(s)/60)+':'+String(Math.round(s)%60).padStart(2,'0')
 const multi=r.rows.some(x=>x.disc>1)
 const cell=(s,html)=>s?'<div class="'+(!s.sameTitle||s.delta==null||Math.abs(s.delta)>2?'mid':'')+'">'+html+'<small>'+duration(s.seconds)+(s.ambiguous?window.supraT(' · doublon'," · duplicate"):s.delta==null?window.supraT(' · écart inconnu'," · unknown difference"):' · '+(s.delta>0?'+':'')+s.delta+' s')+(s.titleStyle?window.supraT(' · casse ou ponctuation'," · case or punctuation"):'')+(s.sameRecording?window.supraT(' · même enregistrement'," · same recording"):'')+'</small></div>':'<div>—</div>'
 return describeEdition(r)+'<h3>'+Object.entries(r.scores).map(([k,v])=>esc(k)+' '+v+'/100').join(' · ')+'</h3>'+
 Object.entries(r.scores).map(([fmt])=>{
  const cells=r.rows.map(row=>row.track?row.sources[fmt]:null)
  return '<p>'+esc(fmt)+' · '+cells.filter(s=>s?.sameTitle).length+' / '+cells.length+window.supraT(' titres concordants, dont '," matching titles, including ")+cells.filter(s=>s?.titleStyle).length+window.supraT(' avec variation de casse ou ponctuation · '," with case or punctuation differences · ")+cells.filter(s=>s?.sameTitle===false).length+window.supraT(' écart(s) significatif(s)</p>'," significant difference(s)</p>")
 }).join('')+
 window.supraT('<details><summary>Calcul du score</summary><p>Indice indicatif par position. Titre concordant 40 points, durée à ±2 s 40 points, même identifiant d’enregistrement 20 points. Les pistes absentes valent zéro.</p></details>',"<details><summary>How scoring works</summary><p>Score by position. Matching title 40 points, duration within 2 seconds 40 points, matching recording ID 20 points. Missing tracks score zero.</p></details>")+
 '<div class="editionGrid"><b>№</b><b>FLAC</b><b>Opus</b><b>MusicBrainz</b>'+r.rows.map(x=>{
  const pairs=['FLAC','Opus'].map(fmt=>metadataPair(x.sources[fmt]?.title,x.track?.title))
  const index=(target==='retag-opus'&&x.sources.Opus)||!x.sources.FLAC?1:0
  const both=target==='retag-both'&&x.sources.FLAC&&x.sources.Opus&&pairs[0].proposal!==pairs[1].proposal
  const proposed=both?pairs.map((p,i)=>'<small>'+['FLAC','Opus'][i]+'</small>'+p.proposal).join(''):pairs[index].proposal
  return '<b>'+trackLabel(x,multi)+'</b>'+cell(x.sources.FLAC,pairs[0].source)+cell(x.sources.Opus,pairs[1].source)+
   '<div>'+ (x.track?proposed:'—')+'<small>'+duration(x.track?.seconds)+'</small></div>'
 }).join('')+'</div>'+
 '<button data-use="'+esc(r.id)+window.supraT('">Choisir cette édition</button>',"\">Choose this release</button>")
}
function bindAudioApproval(a){
 const actions=document.querySelector('.editionActions')
 if(actions)actions.onclick=async event=>{
  const link=event.target.closest('a')
  if(!link||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return
  event.preventDefault()
  if(actions.ariaBusy==='true')return
  const op=new URL(link.href).searchParams.get('harmonize')==='numbering'?'numbering':'harmonize'
  const flow=$('planFlow')
  if(flow?.simulateEdition)flow.simulateEdition(op)
  else feedback(window.supraT('Rouvre la fiche en mode maintenance.','Reopen the album in maintenance mode.'))
 }
 const approve=$('approveAudio')
 if(approve)approve.onclick=()=>confirmInline(approve,a.audioConfirmed?window.supraT('Bloquer de nouveau le réencodage entre ces éditions ?',"Block re-encoding between these releases again?"):window.supraT('Les empreintes ne distinguent pas toujours les remasters. Autoriser un futur réencodage sans modifier les fichiers maintenant ?',"I confirm each track matches. No files will be changed now."),async()=>{
  try{
   await api('/collection/confirm-audio/'+a.id,{method:'POST',headers:{'X-SupraBox':token,'Content-Type':'application/json'},body:JSON.stringify({confirm:true,enable:!a.audioConfirmed,version:a.audioVersion})})
   await refresh()
   if(current===a)await openAlbum(a.id,false)
  }catch(e){feedback(e.message)}
 })
}
function resetEdition(a){
 const old=$('reconcile')
 if(!old)return
 const hidden=old.hidden
 old.outerHTML=retagForm(a)
 if($('reconcile')){
  $('reconcile').hidden=hidden
  bindEditions(a)
 }
}
function bindEditions(a){
 const form=$('reconcile')
 if(!form)return
 const ref=$('release'),list=$('editionList'),compare=$('editionCompare'),message=$('editionStatus'),prepare=$('prepare-tags')
 const region=form.querySelector('.releaseRegion select')
 region.onchange=()=>{query=$('editionTerm').value.trim();lookup('')}
 let seq=0,query='',inspected
 function describeReference(){
  const release=ref.value.trim().split('?')[0].replace(/\/$/,'').split('/').pop()
  const labels=[]
  for(const button of form.querySelectorAll('[data-edition]')){
   const active=button.dataset.edition===release
   button.setAttribute('aria-pressed',String(active))
   if(active&&release)labels.push(button.dataset.formats)
  }
  if(!prepare)return
  const label=release?'MusicBrainz · '+(labels.length?labels.join(' / ')+' · ':'')+release.slice(0,8):window.supraT('Recherche automatique','Automatic search')
  $('editionScope').textContent=label+' → '+form.querySelector('[name=retag-format]:checked').parentElement.textContent.trim()
 }
 if(prepare){
  const actions=document.createElement('div')
  actions.className='actions'
  prepare.before(actions)
  actions.append(prepare)
  const output=document.createElement('strong')
  output.id='editionScope'
  decisionBar(actions,output)
 }
 describeReference()
 function choose(id){
  seq++
  ref.value=id
  describeReference()
  compare.replaceChildren()
  message.textContent=id?window.supraT('Référence sélectionnée · ',"Selected reference · ")+id:window.supraT('Recherche automatique sur les métadonnées du format choisi.',"Automatic search using the selected format’s metadata.")
 }
 async function lookup(id,offset=0){
  const n=++seq
  message.textContent=window.supraT('Consultation de MusicBrainz…',"Checking MusicBrainz…")
  compare.replaceChildren()
  if(!id)list.replaceChildren()
  try{
   const params=releaseParams(id,query,offset,region)
   const response=await fetch('/collection/editions/album/'+a.id+'?'+params)
   const r=await response.json()
   if(n!==seq||!form.isConnected)return
   if(!response.ok)throw Error(r.error||window.supraT('Édition indisponible.',"Release unavailable."))
   if(id){
    message.textContent=window.supraT('Comparaison uniquement. Utilise « Choisir cette édition » pour modifier la référence.',"Comparison only. Use “Choose this release” to change the reference.")
    inspected=r
    compare.innerHTML=comparisonTable(r)
    if(!form.hidden&&visiblePage==='correct')message.scrollIntoView({block:'start'})
   }else{
    list.innerHTML=r.rows.map(x=>'<article>'+describeEdition(x)+' <button data-inspect="'+esc(x.id)+window.supraT('">Comparer les pistes</button></article>',"\">Compare tracks</button></article>")).join('')+
     (offset?'<button data-offset="'+Math.max(0,offset-50)+window.supraT('">Précédentes</button>',"\">Previous</button>"):'')+
     (r.rows.length&&offset+r.rows.length<r.total?'<button data-offset="'+(offset+r.rows.length)+window.supraT('">Suivantes</button>',"\">Next</button>"):'')
    message.textContent=r.rows.length?r.total+window.supraT(' édition(s) · résultats '," release(s) · results ")+(offset+1)+window.supraT(' à '," to ")+(offset+r.rows.length):noReleases(region)
    list.scrollTop=0
   }
  }catch(e){if(n===seq)message.textContent=window.supraT('MusicBrainz indisponible. Vérifie la référence ou réessaie avec « Comparer cette édition ». ',"MusicBrainz unavailable. Check the reference or try “Compare this release” again. ")+e.message}
 }
 ref.oninput=()=>{describeReference();ref.dataset.custom='1';seq++;compare.replaceChildren();message.textContent=''}
 form.onchange=e=>{
  if(e.target.name!=='retag-format')return
  $('tagScope').innerHTML=retagScope(a,e.target.value)
  if(inspected&&compare.childElementCount)compare.innerHTML=comparisonTable(inspected)
  prepare.dataset.run=e.target.value
  describeReference()
  prepare.textContent=window.supraT('Prévisualiser les tags ',"Preview tags for ")+e.target.parentElement.textContent.trim()
  if(!ref.dataset.custom){
   const fmt={retag:'FLAC','retag-opus':'Opus'}[e.target.value]
   const file=a.files.find(f=>f.codec===fmt&&f.release)
   if(fmt)choose(file?.release||'')
  }
 }
 form.onclick=e=>{
  const b=e.target.closest('button')
  if(!b)return
  const d=b.dataset
  if(d.edition!==undefined){ref.dataset.custom='1';choose(d.edition);$('editionSearch').hidden=true}
  if(b.id==='inspectEdition'){
   const id=ref.value.trim().split('?')[0].replace(/\/$/,'').split('/').pop()
   if(id)lookup(id)
   else message.textContent=window.supraT('Choisis une référence ou ouvre les autres éditions.',"Choose a reference or open other releases.")
  }
  if(['findEdition','editionGo'].includes(b.id)){
   $('editionSearch').hidden=false
   query=b.id==='findEdition'?'':$('editionTerm').value.trim()
   lookup('')
  }
  if(d.offset)lookup('',Number(d.offset))
  if(d.inspect)lookup(d.inspect)
  if(d.use){
   ref.dataset.custom='1'
   choose(d.use)
   $('editionSearch').hidden=true
   message.scrollIntoView({block:'center'})
  }
 }
}

let workflowBusy=false
function pendingTitle(){
 const p=state.previewInfo
 if(!p||state.busy)return window.supraLanguage.message(state.message)||window.supraT('Préparation en attente',"Staged files pending")
 const kind={'retag':window.supraT('Tags FLAC',"FLAC tags"),'retag-opus':window.supraT('Tags Opus',"Opus tags"),'retag-both':window.supraT('Tags FLAC et Opus',"FLAC and Opus tags"),'opus':window.supraT('Encodage Opus',"Opus encoding")}[p.kind]
 return [kind,p.artist,p.name,p.count+window.supraT(' fichiers'," files"),mb(p.size)].filter(Boolean).join(' · ')
}
function updateWorkflow(){
 const allowed=state.preview?libraryPreviewAllowed(state.previewInfo?.kind):libraryModules.metadata||libraryModules.multiformat
 const waiting=allowed&&state.preview&&!state.busy
 const editor=$('correctBody')
 if(editor?.dataset.album&&current?.id===editor.dataset.album&&!workflowBusy){
  if($('prepare-tags'))$('prepare-tags').disabled=!!(state.busy||state.preview)
 }
 const message=waiting?pendingTitle():window.supraLanguage.message(state.error||state.message)||''
 for(const id of ['albumProgress','corrPending']){
  const node=$(id)
  if(!node||workflowBusy)continue
  const inline=id==='albumProgress'&&waiting&&(
   $('separateOpus')?.dataset.planId===state.preview||$('replaceOpus')?.dataset.planId===state.preview||
   $('planFlow')?.dataset.tagPlan===state.preview&&$('planFlow').querySelector('[data-plan-action=dropTags]'))
  const html=allowed&&!inline&&(waiting||state.busy||id==='albumProgress'&&state.error)?
   '<div class="notice"><span>'+esc(message)+'</span>'+(waiting?window.supraT('<button data-preview>Examiner les fichiers</button><button data-discard="',"<button data-preview>Review files</button><button data-discard=\"")+esc(state.preview)+window.supraT('">Écarter la préparation</button>',"\">Discard staged files</button>"):'')+'</div>':''
  const key=[state.preview,state.busy,message,!!inline].join('/')
  if(node.dataset.key!==key){node.dataset.key=key;node.innerHTML=html}
 }
}
document.addEventListener('click',e=>{
 const button=e.target.closest('[data-discard]')
 if(!button)return
 const id=button.dataset.discard
 if(state.preview!==id)return feedback(window.supraT('La préparation a changé.',"The staged files have changed."))
 runWorkflow(button,'cancel',id).catch(libraryError)
})
function editionTimings(result){
 const steps=result.steps||[]
 if(!steps.length)return ''
 const seconds=n=>Number(n).toLocaleString(window.supraT('fr-FR','en-GB'),{maximumFractionDigits:2})+' s'
 return '<details class="editionTimes"><summary>'+window.supraT('Durée','Duration')+' · '+seconds(steps.reduce((n,x)=>n+x[1],0))+'</summary>'+
  steps.map(([name,time])=>'<div>'+esc(window.supraLanguage.message(name))+' · '+seconds(time)+'</div>').join('')+'</details>'
}
function workflowProgress(text){
 const bar=document.createElement('progress')
 bar.setAttribute('aria-label',window.supraLanguage.message(text))
 const count=text.match(/(?:^| )(\d+)\s*\/\s*(\d+)(?:$| )/)
 if(count&&+count[2]>0&&+count[1]<=+count[2]){
  bar.max=Number(count[2])
  bar.value=Number(count[1])
 }
 return bar
}
function replacementSummary(spec){
 return '<p>'+spec.folders.map(f=>esc('/library/'+f)).join('<br>')+' · '+spec.kbps+' kb/s</p>'+
  (spec.excluded.length?'<p>'+linkT('FLAC hors édition, laissés intacts · ','Excluded FLAC files, left untouched · ')+spec.excluded.map(esc).join(', ')+'</p>':'')
}
function replacementControls(a){
 const spec=a.replaceOpus
 if(!libraryModules.multiformat||!spec||state.preview||state.busy||document.body.dataset.role!=='admin')return ''
 const repairs=a.files.filter(f=>truncatedOpus(a,f))
 return '<section id="replaceOpus" hidden data-release="'+esc(spec.release)+'">'+
  repairs.map(f=>'<h3>'+linkT('Opus plus court que le FLAC','Opus shorter than FLAC')+' · '+esc(trackLabel(f,true)+' '+f.title)+'</h3>'+recodeButton(a,f)).join('')+
  '<h3>'+linkT('Réencoder les ','Re-encode ')+spec.count+linkT(' Opus depuis les FLAC',' Opus files from FLAC')+'</h3>'+
  '<p>'+linkT('Même édition MusicBrainz. Le son des FLAC remplacera celui des Opus, même si les durées ou les empreintes divergent. Sauvegarde avant remplacement.','Same MusicBrainz release. FLAC audio will replace Opus audio even if durations or fingerprints differ. Existing files are backed up first.')+'</p>'+
  replacementSummary(spec)+'<div class="actions"><button data-run="opus">'+linkT('Simuler le réencodage forcé','Preview forced re-encoding')+'</button></div><div role="status"></div></section>'
}

function separateControls(a){
 if(!libraryModules.multiformat||!a.separateOpus?.length||state.preview||state.busy)return ''
 return '<section id="separateOpus"><h4>'+linkT('Créer une édition Opus distincte','Create a separate Opus release')+'</h4>'+
  '<p>'+a.opus+linkT(' Opus existants conservés. Les nouveaux fichiers auront leur propre dossier.',' existing Opus files kept. New files will have their own folder.')+'</p>'+
  '<div class="actions"><label>'+linkT('Édition FLAC','FLAC release')+' <select required>'+
  a.separateOpus.map(o=>'<option value="'+esc(o.release)+'">'+esc(o.source)+' · '+o.count+linkT(' pistes',' tracks')+' · '+esc(o.release.slice(0,8))+'</option>').join('')+
  '</select></label><button data-run="opus">'+linkT('Simuler la création','Preview creation')+'</button></div><div role="status"></div></section>'
}

function separateSummary(p){
 return '<p>/library/'+esc(p.separate.folder)+' · '+p.separate.kbps+' kb/s · '+p.separate.preserved+
  linkT(' Opus existants conservés',' existing Opus files kept')+'</p>'
}

async function separateReview(box,id,plan){
 const p=await api('/collection/preview')
 if(!box.isConnected||current?.id!==id||p.id!==plan||p.album!==id||!(box.id==='replaceOpus'?p.replacement:p.separate)||p.kind!=='opus')return
 box.dataset.planId=plan
 box.innerHTML='<h4>'+(p.replacement?linkT('Réencodage · sauvegarde avant remplacement','Re-encoding · backup before replacement'):linkT('Nouvelle édition Opus','New Opus release'))+' · '+mb(p.items.reduce((s,x)=>s+x.size,0))+'</h4>'+(p.replacement?replacementSummary(p.replacement):separateSummary(p))+
  '<details><summary>'+p.items.length+linkT(' pistes · ReplayGain recalculé',' tracks · ReplayGain recalculated')+'</summary>'+
  p.items.map(x=>'<div>'+esc(x.rel.split('/').pop())+(x.target&&Math.abs(x.source.seconds-x.target.seconds)>2?' · '+Math.round(x.target.seconds)+' s → '+Math.round(x.source.seconds)+' s':'')+'</div>').join('')+'</details><div class="actions">'+
  (p.batchPending?linkT('Maintenance en attente','Maintenance pending'):state.writeOpus?
   '<button class="primary" data-run="publish" data-plan="'+esc(plan)+'">'+(p.replacement?linkT('Remplacer les ','Replace '):linkT('Publier les ','Publish '))+p.items.length+' Opus</button>':linkT('Destination en lecture seule','Read-only destination'))+
  '<button data-run="cancel" data-plan="'+esc(plan)+'">'+linkT('Écarter la préparation','Discard staged files')+'</button></div><div role="status"></div>'
 box.scrollIntoView({block:'nearest'})
}

async function runWorkflow(button,action,id,fromOpus=false,reference=null){
 if(workflowBusy)return
 if(!libraryPreviewAllowed(['publish','cancel'].includes(action)?state.previewInfo?.kind:action))return
 if(fromOpus&&(action!=='retag'||current?.id!==id||!current.opusReference||!current.version))return
 const separate=button.closest('#separateOpus,#replaceOpus')
 const sourceSelect=separate?.querySelector('select')
 const inline=button.closest('#planFlow')
 if(reference&&(!inline||current?.id!==id||visiblePage!=='album'))return
 if(action.startsWith('retag')&&(state.preview||state.busy||(!fromOpus&&!reference&&$('correctBody').dataset.album!==id)))return feedback(window.supraT('Vérifie la préparation en cours ou rouvre les métadonnées de cet album.',"Check the staged files or reopen this album’s metadata."))
 const release=fromOpus?current.opusReference:reference|| (action.startsWith('retag')?$('release').value.trim():'')
 if(action==='retag-both'&&!release)return feedback(window.supraT('Choisis une édition commune avant de préparer les deux formats.',"Choose a shared release before preparing both formats."))
 const initial=visiblePage,album=current,previous=state.previewInfo
 const node=separate?separate.querySelector('[role=status]'):inline?inline.startTags(action,release):$(initial==='review'?'reviewStatus':initial==='correct'?'corrPending':'albumProgress')
 const form=initial==='correct'&&action.startsWith('retag')?$('reconcile'):null
 const modes=form&&$('correctBody').querySelector('.metaModes')
 const steps=history.state?.albumSteps
 const report=(text,timing)=>{
  if(!node)return
  node.textContent=window.supraLanguage.message(text)
  if(timing?.busy&&timing.phaseStart)node.append(' · '+timing.phaseSeconds+' s')
  delete node.dataset.key
  if(!form&&!inline&&!separate)return
  node.append(workflowProgress(text))
 }
 if(form){
  form.hidden=true
  if(modes)modes.hidden=true
  node.setAttribute('role','status')
  node.scrollIntoView({block:'center'})
 }
 workflowBusy=true
 if(sourceSelect)sourceSelect.disabled=true
 button.disabled=true
 report(action==='publish'?window.supraT('Application en cours…','Applying…'):action==='cancel'?window.supraT('Annulation…','Discarding…'):window.supraT('Préparation en cours…','Preparing…'))
 node?.scrollIntoView({block:'center'})
 try{
  await api('/collection/'+action+'/'+id,{method:'POST',headers:{'X-SupraBox':token},body:new URLSearchParams(separate&&action==='opus'?{release:sourceSelect?.value||separate.dataset.release,editionVersion:album.version,...(separate.id==='replaceOpus'?{replace:'1'}:{})}:fromOpus?{release,opusVersion:album.version}:{release})})
  let result
  do{
   result=await api('/collection/state')
   report(result.message||window.supraT('Traitement en cours…',"Processing…"),result)
   if(result.busy)await new Promise(resolve=>setTimeout(resolve,750))
  }while(result.busy)
  state=result
  await refresh()
  if(result.error)throw Error(window.supraLanguage.message(result.error))
  if(initial!==visiblePage||current!==album)return
  if(result.preview){
   if(separate&&action==="opus")return await separateReview(separate,id,result.preview)
   if(inline)return await inline.reviewTags(result.preview)
   await preview()
  }else if(['cancel','publish'].includes(action)){
   if(album){
    let id=album.id
    if(action==='publish'&&previous?.album===album.id){
     const result=await api('/collection')
     const anchor=album.files.find(f=>f.root==='archive'&&f.codec==='FLAC')||album.files[0]
     const successor=result.albums.find(a=>a.cover===anchor.id)
     if(successor)id=successor.id
    }
    if(index.albums.some(a=>a.id===id)||id!==album.id){
     await openAlbum(id,false)
     if(action==='publish'&&result.steps?.length&&current?.id===id){
      const recap=document.createElement('div')
      recap.innerHTML='<small>'+esc(window.supraLanguage.message(result.message))+'</small>'+editionTimings(result)
      $('info').querySelector('.albumtop')?.after(recap)
     }
    }
    else $('info').innerHTML=window.supraT('<p>Album mis à jour. Retrouve la nouvelle édition dans la bibliothèque.</p>',"<p>Album updated. Find the new release in the library.</p>")
   }
   if(initial==='review'){
    $('reviewBody').innerHTML='<p>'+esc(window.supraLanguage.message(result.message))+'</p>'
    if(action==='publish'&&steps&&current&&index.albums.some(a=>a.id===current.id))history.go(-steps)
    else history.back()
   }
   if(action==='publish'&&$('corrEdit')&&(!previous?.album||Array.from(document.querySelectorAll('.corrAlbum:checked')).some(x=>x.value===previous.album))){
    $('correctBody').dispatchEvent(new Event('metadata-published'))
   }
  }
 }finally{
  if(form){
   form.hidden=false
   if(modes)modes.hidden=false
   node.replaceChildren()
  }
  workflowBusy=false
  if(sourceSelect)sourceSelect.disabled=false
  button.disabled=false
  updateWorkflow()
 }
}
