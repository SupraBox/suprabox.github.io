;(()=>{
 if(!extensionsPage&&!integrationsPage)return
 const t=window.supraT||((fr)=>fr)
 const panel=$('chartExtensions'),list=$('extensionList'),form=$('extensionForm')
 const install=$('installExtension'),url=$('extensionUrl'),key=$('extensionToken')
 const labels={migrated:t('Format migré','Format migrated'),updated:t("Mise à jour","Updated"),rollback:t("Version restaurée","Version restored"),installed:t('Ajoutée','Installed'),ok:t('Classement vérifié','Chart verified'),enabled:t('Activée','Enabled'),disabled:t('Désactivée','Disabled'),error:t('Échec du test','Test failed'),update:t('Changement de version','Version changed')}
 const date=stamp=>new Date(stamp*1000).toLocaleString(t('fr-FR','en-US'))
 let scanned=false,manifest=null,working=false,detected=[],installed=[]
 function element(tag,text){
  const node=document.createElement(tag)
  node.textContent=text
  return node
 }
 function button(label,fn){
  const b=element('button',label)
  b.type='button'
  b.onclick=fn
  return b
 }
 function status(text,error=false){
  $('extensionStatus').textContent=text
  $('extensionStatus').classList.toggle('error',error)
 }
 const repo=$('packageRepo'),pat=$('packageKey'),zip=$('packageZip'),preview=$('packagePreview')
 let candidate=null,expected=null
 const types={'html-chart':t('Classement HTML','HTML chart'),'json-chart':t('Classement JSON','JSON chart'),'wasm-chart':t('Classement WebAssembly isolé','Isolated WebAssembly chart'),'search-link':t('Lien de recherche','Search link')}
 function badge(){
  const node=element('span',t('Extension tierce · non vérifiée','Third-party extension · unverified'))
  node.className='externalBadge'
  return node
 }
 const notice=element('aside','')
 notice.className='externalNotice'
 notice.append(badge(),element('p',t('GitHub, ZIP, services HTTP et Docker sont des sources externes. SupraBox ne garantit ni leur identité ni leur contenu. Vérifie la destination avant tout échange. Utilise une clé dédiée et limite ses droits.','GitHub, ZIP, HTTP and Docker services are external sources. SupraBox cannot verify their identity or content. Check the destination before connecting. Use a dedicated key with minimal permissions.')))
 if(extensionsPage){$('extensionsTitle').after(notice);form.before(badge())}
 const prompts={
  github:t('Lire le dépôt GitHub','Read GitHub repository'),
  checkGithub:t('Vérifier le dépôt avec le jeton enregistré','Check repository with saved token'),
  saveGithub:t('Vérifier et conserver le jeton chiffré','Verify and store encrypted token'),
  detect:t('Rechercher les services Docker','Discover Docker services'),
  add:t('Ajouter le service détecté','Add discovered service'),
  test:t('Tester le service','Test service'),
  install:t('Installer le service','Install service'),
  package:t('Installer cette version','Install this version'),
  configure:t('Activer avec ces réglages','Enable with these settings'),
  rotate:t('Tester et remplacer la clé','Test and replace key'),
  accept:t('Accepter la nouvelle version','Accept new version'),
  rollback:t('Restaurer cette version','Restore this version'),
  refresh:t('Contacter le fournisseur','Contact provider')
 }
 let review=null
 function approve(body,info={}){
  const action=body.action
  const dialog=element('dialog','')
  review=dialog
  dialog.className='externalReview'
  dialog.setAttribute('aria-labelledby','reviewHeading')
  const replacing=action==='package'&&body.before
  const heading=element('h2',replacing?t('Remplacer la version installée','Replace installed version'):prompts[action])
  heading.id='reviewHeading'
  dialog.append(badge(),heading)
  function field(label,value){
   if(!value)return
   const line=element('p',label)
   line.append(element('bdi',String(value).replace(/[\u202a-\u202e\u2066-\u2069]/g,'')))
   dialog.append(line)
  }
  const github=['github','checkGithub','saveGithub'].includes(action)
  const docker=action==='detect'||action==='add'
  const previous=action==='rollback'?info.history[0]:null
  const transition=body.action==='rollback'&&previous?.kind&&previous.kind!==info.kind?
   {from:info.kind,to:previous.kind}:info.transition
  field(t('Provenance','Source'),info.repo?'GitHub · '+info.repo:info.kind?'ZIP · '+(info.file||info.id):docker?'Docker':'HTTP(S)')
  field(t('Identifiant','ID'),info.id)
  const version=previous?.version||body.version||info.version
  const current=replacing?info.current:previous||action==='accept'?info.version:null
  field('Version',current?current+' → '+version:version)
  if(body.hours&&info.kind!=='search-link')field(t('Fréquence','Frequency'),body.hours+' h')
  field(t('Empreinte','Digest'),body.digest)
  field(t('Destination','Destination'),github?'https://api.github.com/repos/'+info.repo:
   previous?previous.url||t('Adresse de la version archivée inconnue. Annule en cas de doute.','Archived destination unknown. Cancel if unsure.'):
   action==='detect'?t('Services configurés dans SUPRABOX_PLUGIN_ORIGINS','Services configured in SUPRABOX_PLUGIN_ORIGINS'):body.url||info.url)
  field(t('Accès et capacités','Access and capabilities'),github?t('Lecture de suprabox.json. GitHub reçoit le jeton utilisé, le cas échéant.','Read suprabox.json. GitHub receives the token if used.'):
   types[previous?.kind||info.kind]||info.capabilities?.join(', ')||t('Manifeste et classement','Manifest and chart'))
  if(action==='saveGithub')dialog.append(element('p',t('Les autres administrateurs pourront réutiliser ce jeton pour ce dépôt.','Other administrators can reuse this token for this repository.')))
  dialog.append(element('p',github?t('Limite le jeton à la lecture de ce dépôt.','Restrict the token to reading this repository.'):
   info.kind==='search-link'?t('Chaque recherche communique le titre et l’artiste au site.','Each search shares the title and artist with the site.'):
   info.kind?t('Le site verra l’adresse IP du serveur à l’installation et lors des mises à jour. Son classement peut être trompeur.','The site sees the server IP on installation and refresh. Its chart may be misleading.'):
   t('Les services contactés peuvent recevoir leur clé dédiée et enregistrer les requêtes. En HTTP, les échanges sont en clair. Une fois activé, le service est interrogé périodiquement.','Contacted services may receive their dedicated key and log requests. HTTP traffic is unencrypted. Once enabled, the service is queried periodically.')))
  const migration=element('input','')
  migration.type='checkbox'
  if(transition){
   field(t('Empreinte installée','Installed digest'),body.before)
   field(t('Changement de format','Format change'),types[transition.from]+' → '+types[transition.to])
   dialog.append(element('p',t('Le classement sera testé avant remplacement. Les réglages, le jeton et la version précédente seront conservés.','The chart will be tested before replacement. Settings, token and previous version will be kept.')))
   const permission=element('label','')
   permission.append(migration,transition.to==='wasm-chart'?
    t('J’autorise ce convertisseur WebAssembly isolé, sans accès direct au réseau ni aux fichiers.','I authorize this isolated WebAssembly converter without direct network or file access.'):
    t('Je confirme le retour au format précédent.','I confirm restoring the previous format.'))
   dialog.append(permission)
  }
  const label=element('label',''),check=element('input','')
  check.type='checkbox'
  label.append(check,t('J’accepte les risques de cette extension tierce pour cette opération.','I accept the risks of this third party for this operation.'))
  const buttons=element('footer','')
  const cancel=button(t('Annuler','Cancel'),()=>dialog.close())
  cancel.autofocus=true
  const agreed=()=>check.checked&&(!transition||migration.checked)
  const confirm=button(t('Confirmer','Confirm'),()=>{if(agreed())dialog.close('yes')})
  confirm.className='primary'
  confirm.disabled=true
  migration.onchange=check.onchange=()=>{confirm.disabled=!agreed()}
  buttons.append(cancel,confirm)
  dialog.append(label,buttons)
  document.body.append(dialog)
  return new Promise(resolve=>{
   dialog.onclose=()=>{
    const accepted=dialog.returnValue==='yes'&&agreed()
    if(accepted&&transition)body.formatChange=transition
    dialog.remove()
    review=null
    resolve(accepted)
   }
   dialog.showModal()
  })
 }
 if(integrationsPage){
  window.reviewExternalModule=approve
  return
 }
 function invalidateReview(){
  if(!review)return
  review.querySelector('input').checked=false
  review.close()
 }
 panel.addEventListener('input',invalidateReview)
 panel.addEventListener('change',invalidateReview,true)
 function resetPreview(){
  candidate=null
  preview.replaceChildren()
  preview.hidden=true
 }
 function showPreview(result,input){
  const info=result.package
  if(expected && (info.id!==expected.id||info.repo!==expected.repo))throw Error(t('Dépôt ou identifiant différent.','Different repository or ID.'))
  resetPreview()
  preview.hidden=false
  const heading=info.name+' · '+(result.current&&!result.same?result.current+' → ':'')+info.version
  preview.append(badge(),element('h3',heading),element('p',types[info.kind]),element('p',info.url))
  if(result.transition)preview.append(element('p',types[result.transition.from]+' → '+types[result.transition.to]))
  if(result.same){
   preview.append(element('p',t('Version déjà installée.','Already installed.')))
  }else if(result.current===info.version){
   preview.append(element('p',t('Contenu modifié sans nouvelle version. Installation bloquée.','Content changed without a new version. Installation blocked.')))
  }else{
   candidate={...input,action:'package',before:result.before,digest:info.digest}
   preview.append(element('p',info.kind==='search-link'?t('Une recherche enverra le titre et l’artiste à ce site.','Searches send the title and artist to this site.'):t('SupraBox consultera cette adresse à l’installation et à chaque actualisation. Vérifie tes droits sur cette source.','SupraBox will fetch this URL on installation and refresh. Check your rights to this source.')))
   const b=button(result.current?t('Mettre à jour','Update'):t('Installer','Install'),()=>candidate&&run(candidate,{...info,transition:result.transition,current:result.current,file:zip.files[0]?.name}))
   b.className='primary'
   preview.append(b)
  }
  status('')
 }
 function source(mode){
  invalidateReview()
  resetPreview()
  expected=null
  pat.value=''
  $('githubFields').hidden=mode!=='github'
  $('zipFields').hidden=mode!=='zip'
  for(const name of ['github','zip'])$(name+'Mode').setAttribute('aria-pressed',String(name===mode))
 }
 $('githubMode').onclick=()=>source('github')
 $('zipMode').onclick=()=>source('zip')
 repo.oninput=()=>{expected=null;resetPreview()}
 zip.onchange=resetPreview
 $('readPackage').onclick=async()=>{
  if(working)return
  resetPreview()
  status(t('Lecture du manifeste…','Reading manifest…'))
  let payload
  panel.inert=working=true
  try{
   if(!$('zipFields').hidden){
    const file=zip.files[0]
    if(!file||file.size>320*1024)throw Error(t('Choisis un ZIP de 320 Kio maximum.','Choose a ZIP up to 320 KiB.'))
    let bytes=''
    for(const n of new Uint8Array(await file.arrayBuffer()))bytes+=String.fromCharCode(n)
    payload={zip:btoa(bytes)}
   }else{
    const id=repo.value.trim().replace(/^https:\/\/github\.com\//i,'').replace(/\/$/,'').replace(/\.git$/,'')
    if(!/^[a-zA-Z0-9_-]+\/[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(id))throw Error(t('Indique le dépôt GitHub au format propriétaire/dépôt.','Enter the repository as owner/repository.'))
    if(!await approve({action:'github'},{repo:id})){status('');return}
    const headers={Accept:'application/vnd.github.raw+json'}
    if(pat.value.trim())headers.Authorization='Bearer '+pat.value.trim()
    pat.value=''
    const response=await fetch('https://api.github.com/repos/'+id+'/contents/suprabox.json',{headers,redirect:'error',referrerPolicy:'no-referrer',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(15000)})
    if(!response.ok)throw Error(t('Vérifie le dépôt, le fichier suprabox.json et le droit de lecture du jeton.','Check the repository, suprabox.json and token read access.')+' (GitHub '+response.status+')')
    const reader=response.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true})
    let doc='',size=0
    for(;;){
     const {value,done}=await reader.read()
     if(done)break
     if((size+=value.length)>192*1024){await reader.cancel();throw Error(t('Manifeste trop volumineux.','Manifest too large.'))}
     doc+=decoder.decode(value,{stream:true})
    }
    payload={repo:id,document:doc+decoder.decode()}
   }
  }catch(error){status(error.message,true);return}
  finally{panel.inert=working=false}
  await run({...payload,action:'preview'})
 }
 source('github')
 $('packageHttp').hidden=location.protocol==='https:'
 function render(){
  const cards=[]
  for(const entry of detected){
   if(installed.some(i=>i.url===entry.url))continue
   const info=entry.manifest
   const card=element('article',''),desc=element('div','')
   card.className='extensionCard'
   desc.append(badge(),element('h3',info?info.name+' · '+info.version:entry.url))
   card.append(desc)
   if(!info)desc.append(element('p',t('Indisponible · Vérifie le service et sa clé.','Unavailable · Check the service and its key.')))
   else if(installed.some(i=>i.id===info.id))desc.append(element('p',t('Identifiant déjà utilisé','ID already in use')))
   else{
    desc.append(element('p',t('Disponible · ','Available · ')+entry.url))
    const add=button(t('Ajouter','Add'),()=>run({action:'add',url:entry.url,manifest:info}))
    add.className='primary'
    card.append(add)
   }
   cards.push(card)
  }
  $('extensionCatalog').replaceChildren(...(cards.length?cards:[element('p',!scanned?t('Détection manuelle uniquement.','Manual discovery only.'):t('Aucun autre service détecté.','No other services detected.'))]))
  list.replaceChildren(...(installed.length?installed.map(row):[element('p',t('Aucune extension installée.','No extensions installed.'))]))
 }
 function row(item){
  const card=element('article','')
  const send=(action,extra={})=>{resetPreview();return run({id:item.id,action,...extra},item)}
  card.append(badge(),element('h3',item.name+' · '+item.version),element('p',item.url),
   element('p',(item.busy?t('Vérification en cours','Checking'):labels[item.status])+t(' · Dernière vérification le ',' · Last checked on ')+date(item.updated)))
  const service=detected.find(i=>i.url===item.url)
  if(service)card.append(element('p',service.manifest?.id===item.id?t('Service disponible','Service available'):t('Service indisponible ou identité modifiée','Service unavailable or identity changed')))
  if(item.enabled&&item.kind!=='search-link')card.append(element('p',t('Prochain contrôle prévu le ','Next check on ')+date(item.next)))
  if(item.pending){
   card.append(element('p',t('Nouvelle version détectée · ','New version detected · ')+item.pending+t(' · Le classement précédent reste en cache.',' · The previous chart stays in the cache.')),
    button(t('Accepter la version ','Accept version ')+item.pending,()=>send('accept',{version:item.pending})))
  }
  const actions=element('div','')
  actions.className='actions'
  const active=element('input','')
  active.type='checkbox'
  active.checked=item.enabled
  active.setAttribute('role','switch')
  active.setAttribute('aria-label',t('Activer ','Enable ')+item.name)
  const label=element('label','')
  label.append(active,item.enabled?t('Activée','Enabled'):t('Désactivée','Disabled'))
  const interval=element('select','')
  interval.setAttribute('aria-label',t('Fréquence pour ','Frequency for ')+item.name)
  for(const [hours,text] of [[1,t('Chaque heure','Hourly')],[6,t('Toutes les 6 heures','Every 6 hours')],[12,t('Toutes les 12 heures','Every 12 hours')],[24,t('Toutes les 24 heures','Daily')],[168,t('Chaque semaine','Weekly')]]){
   interval.add(new Option(text,hours))
  }
  interval.value=item.hours
  active.onchange=interval.onchange=()=>{
   const enabled=active.checked,hours=Number(interval.value)
   active.checked=item.enabled
   interval.value=item.hours
   send('configure',{enabled,hours})
  }
  actions.append(label,interval,
   button(t('Tester maintenant','Test now'),()=>send('refresh')))
  const history=element('details','')
  history.append(element('summary',t('Journal des contrôles','Check history')))
  for(const event of item.log)history.append(element('p',date(event.time)+' · '+labels[event.status]))
  const manage=element('details','')
  const replacement=element('input','')
  replacement.type='password'
  replacement.autocomplete='new-password'
  replacement.placeholder=t('Nouvelle clé','New key')
  replacement.setAttribute('aria-label',t('Nouvelle clé pour ','New key for ')+item.name)
  replacement.maxLength=2048
  manage.append(element('summary',t('Modifier la clé','Change key')),replacement,
   button(t('Tester et remplacer la clé','Test and replace key'),()=>send('rotate',{token:replacement.value})))
  actions.append(
   button(t('Supprimer','Remove'),()=>{if(confirm(t('Supprimer ','Remove ')+item.name+t(' de SupraBox avec ses réglages et ses versions ?',' from SupraBox including settings and versions?')))send('remove')}))
  if(item.kind){
   if(item.kind==='search-link'){interval.hidden=true;actions.children[2].hidden=true}
   card.append(element('p',types[item.kind]+(item.repo?' · '+item.repo:'')))
   actions.append(button(t('Vérifier les mises à jour','Check for updates'),()=>{
    source(item.repo?'github':'zip')
    expected=item
    repo.value=item.repo||''
    zip.value=''
    panel.scrollIntoView({block:'center'})
    if(item.hasGithubToken&&location.protocol==='https:'){
     run({action:'checkGithub',id:item.id},item)
     return
    }
    if(item.repo)pat.focus()
    else zip.focus()
    status(item.repo?t('Renseigne ton jeton si le dépôt est privé, puis vérifie l’extension.','Enter your token for a private repository, then check the extension.'):t('Choisis le nouveau ZIP.','Choose the new ZIP.'))
   }))
   if(item.repo){
    const vault=element('details','')
    vault.append(element('summary',t('Jeton GitHub','GitHub token')+' · '+(item.hasGithubToken?t('Enregistré','Saved'):t('Non enregistré','Not saved'))))
    if(location.protocol!=='https:')vault.append(element('p',t('Ouvre SupraBox en HTTPS pour mémoriser ou utiliser un jeton chiffré.','Open SupraBox over HTTPS to save or use an encrypted token.')))
    else{
     const input=element('input','')
     input.type='password'
     input.autocomplete='new-password'
     input.placeholder=t('Jeton de lecture pour ','Read token for ')+item.repo
     input.setAttribute('aria-label',input.placeholder)
     vault.append(element('p',t('Les administrateurs pourront vérifier ce dépôt sans ressaisir le jeton. Accorde uniquement la lecture du contenu de ce dépôt.','Administrators can check this repository without re-entering the token. Grant read-only contents access for this repository only.')),input,
      button(t('Vérifier et conserver chiffré','Verify and store encrypted'),()=>{
       const credential=input.value.trim()
       input.value=''
       send('saveGithub',{credential})
      }))
     if(item.hasGithubToken)vault.append(button(t('Oublier le jeton','Forget token'),()=>send('forgetGithub')))
    }
    card.append(vault)
   }
   for(const v of item.history||[])history.append(element('p',t('Version précédente · ','Previous version · ')+v.version))
   const old=item.history?.[0]
   if(old)actions.append(button(t('Revenir à la version ','Roll back to ')+old.version,()=>{
    send('rollback',{digest:old.digest,before:item.digest})
   }))
  }
  card.append(actions,history)
  if(!item.kind)card.append(manage)
  return card
 }
 async function run(body,info=body?.manifest){
  if(working||review)return
  if(body&&Object.hasOwn(prompts,body.action)&&(body.action!=='configure'||body.enabled)){
   if(!await approve(body,info))return
   if(['install','add','package','rollback','accept','configure','rotate','saveGithub'].includes(body.action)){
    body={...body,thirdPartyAcknowledged:true}
   }
  }
  working=true
  panel.inert=true
  status(t('Vérification…','Checking…'))
  try{
   let options={}
   if(body){
    const session=await (await fetch('/auth/session')).json()
    if(session.user?.role!=='admin')throw Error(t('Connexion administrateur requise.','Administrator sign-in required.'))
    options={method:'POST',headers:{'Content-Type':'application/json','X-SupraBox':session.csrf},body:JSON.stringify(body)}
   }
   const response=await fetch('/admin/extensions',options)
   const result=await response.json()
   if(!response.ok){
    if(body?.action==='preview')throw Error(t('Manifeste invalide ou incompatible. Vérifie le format et l’origine.','Invalid or incompatible manifest. Check format and origin.'))
    throw Error(result.error||t('Demande refusée.','Request denied.'))
   }
   if(body?.action==='checkGithub'){
    panel.inert=working=false
    return await run({action:'preview',document:result.document,repo:result.repo})
   }
   if(body?.action==='preview')return showPreview(result,body)
   if(body?.action==='package'){
    resetPreview()
    expected=null
    zip.value=repo.value=''
   }
   if(body?.action==='test'){
    manifest=result.manifest
    status(manifest.name+' · '+manifest.version+' · '+result.count+t(' albums vérifiés',' albums verified'))
   }else{
    if(body?.action==='install'){form.reset();manifest=null}
    if(result.detected){scanned=true;detected=result.detected}
    installed=result.extensions
    render()
    if(!body)return status('')
    status((['install','add'].includes(body.action)||(body.action==='package'&&!body.before))?t('Extension ajoutée. Active-la pour afficher le classement.','Extension added. Enable it to show the chart.'):body.action==='detect'?'':t('État actualisé.','Status updated.'))
   }
  }catch(e){
   if(body?.action==='configure')render()
   manifest=null
   status(e instanceof SyntaxError?t('Service indisponible.','Service unavailable.'):e.message,true)
  }finally{panel.inert=false;working=false;install.disabled=!manifest}
 }
 form.oninput=()=>{manifest=null;install.disabled=true;status('')}
 form.onsubmit=e=>{
  e.preventDefault()
  const target=new URL(url.value)
  if(!['http:','https:'].includes(target.protocol)||target.pathname!=='/'||target.username||target.password||target.search||target.hash){
   status(t('Utilise une adresse HTTP ou HTTPS sans chemin, identifiants ni paramètres.','Use an HTTP or HTTPS address without a path, credentials or parameters.'),true)
   return
  }
  run({action:'test',url:url.value,token:key.value})
 }
 install.onclick=()=>run({action:'install',url:url.value,token:key.value,manifest})
 panel.hidden=false
 $('detectExtensions').textContent=t('Détecter les services Docker','Discover Docker services')
 $('detectExtensions').onclick=()=>run({action:'detect'})
 run()
})()
