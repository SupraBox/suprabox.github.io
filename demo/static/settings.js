const $=id=>document.getElementById(id)
const form=$('preferences'),field=k=>form.elements.namedItem(k)
let data,token,saving=false,themeEdited=false
function message(text,error=false){
 $('result').textContent=text
 $('result').className=error?'error':'green'
}
function purgeInfo(){
 const days=field('TRASH_DAYS').valueAsNumber
 const expired=data.trash.filter(t=>days>0&&Date.now()/1000>=t+days*86400).length
 $('expiry').textContent=data.trash.length+window.supraT(' lot(s) en corbeille · ',' batch(es) in trash · ')+(days>0?expired+window.supraT(' déjà arrivé(s) à échéance',' already expired'):window.supraT('Purge désactivée','Automatic removal disabled'))
 return expired
}
const settingsEnabled=key=>window.supraModules?.[key]!==false
const hasMaintenance=['metadata','health','organize','multiformat'].some(settingsEnabled)
function settingsVisibility(){
 const hide=node=>{
  node.hidden=true
  for(const input of node.querySelectorAll('input,select,button'))input.disabled=true
 }
 const box=name=>field(name).closest('section')
 if(!settingsEnabled('imports')){
  for(const name of ['STABILITY','DUPLICATES'])hide(field(name).closest('label'))
  hide(box('STABILITY').querySelector('.options'))
  hide(box('STABILITY').querySelector('p'))
  hide($('mounts').closest('section'))
 }
 if(!settingsEnabled('multiformat')){
  hide(field('DELIVERY_FORMAT').closest('label'))
  hide($('deliveryPanel').closest('section'))
 }
 if((!settingsEnabled('metadata')&&!settingsEnabled('imports'))||!settingsEnabled('acoustid'))hide(field('ACOUSTID_MODE').closest('label'))
 if(!['imports','multiformat'].some(settingsEnabled)&&field('ACOUSTID_MODE').closest('label').hidden)hide(box('STABILITY'))
 if(!settingsEnabled('health')&&!settingsEnabled('multiformat'))hide($('bitrateLimits'))
 if(!settingsEnabled('discovery'))hide(box('COMMUNITY_AUTO'))
 if(!settingsEnabled('organize'))hide(field('FOLDER_LAYOUT').closest('label'))
 if(!hasMaintenance)hide(box('MAINTENANCE_WORKERS'))
}
function bitrate(){
 for(const codec of ['opus','mp3']){
  const input=field(codec.toUpperCase()+'_KBPS')
  input.closest('label').hidden=input.disabled=!!input.closest('section[hidden]')||
   (settingsEnabled('multiformat')?field('DELIVERY_FORMAT').value!==codec:
    codec==='mp3'||!settingsEnabled('imports'))
 }
}
field('DELIVERY_FORMAT').onchange=bitrate
function populate(values){
 for(const [key,value] of Object.entries(values)){
  const el=field(key)
  if(!el)continue
  if(el.type==='checkbox')el.checked=value
  else el.value=value
 }
 bitrate()
 purgeInfo()
}
if($('metadataLink'))$('metadataLink').hidden=!settingsEnabled('metadata')
const requestedSection=new URLSearchParams(location.search).get('section')
const section=requestedSection==='metadata'&&!settingsEnabled('metadata')?null:requestedSection
$('openSetup').hidden=!!section
const metadataPage=section==='metadata'
const intelligencePage=section==='intelligence'
const integrationsPage=section==='integrations'
const extensionsPage=section==='extensions'
if(extensionsPage){
 $('extensionsLink').setAttribute('aria-current','page')
 document.title='SupraBox · Extensions'
 document.querySelector('.hero h1').textContent='Extensions'
 document.querySelector('.hero p').textContent=window.supraT('Installe des classements pour Découverte ou des liens pour la Bibliothèque.','Install charts for Discover or links for the Library.')
}else if(integrationsPage){
 document.querySelector('.hero h1').id='hubTitle'
 $('integrationsLink').setAttribute('aria-current','page')
 document.title=window.supraT('SupraBox · Intégrations','SupraBox · Integrations')
 document.querySelector('.hero h1').textContent=window.supraT('Intégrations','Integrations')
 document.querySelector('.hero p').textContent=window.supraT('L’interrupteur autorise le service. Un module disponible peut encore nécessiter une configuration.','The switch allows a service to run. Available modules may still need configuration.')
 document.body.classList.add('moduleSettings')
 $('save').textContent=window.supraT('Enregistrer les options Jellyfin','Save Jellyfin options')
 $('reset').hidden=true
}else if(intelligencePage){
 $('intelligenceLink').setAttribute('aria-current','page')
 document.title=window.supraT('SupraBox · Intelligence musicale','SupraBox · Music intelligence')
 document.querySelector('.hero h1').textContent=window.supraT('Intelligence musicale','Music intelligence')
 document.querySelector('.hero p').textContent=window.supraT('Configure Ollama et compare les performances des modèles installés sur ton réseau privé.','Configure Ollama and compare models installed on your private network.')
}else if(metadataPage){
 $('metadataLink').setAttribute('aria-current','page')
 document.title=window.supraT('SupraBox · Métadonnées','SupraBox · Metadata')
 document.querySelector('.hero h1').textContent=window.supraT('Métadonnées','Metadata')
 document.querySelector('.hero p').textContent=window.supraT('Choisis les informations à conserver lors des imports et des corrections de tags.','Choose which information to keep when importing music or correcting tags.')
 $('metadata').querySelector('h2').textContent=window.supraT('Règles de conservation','Retention rules')
 $('save').textContent=window.supraT('Enregistrer les métadonnées','Save metadata')
 $('reset').hidden=true
}else{
 $('configLink').setAttribute('aria-current','page')
}
function metadataControls(rules){
 const labels={reference:window.supraT('Priorité MusicBrainz','Prefer MusicBrainz'),fallback:window.supraT('Conserver si absent','Keep if missing'),keep:window.supraT('Toujours conserver','Always keep'),
  best:window.supraT('Meilleure pochette disponible','Best available cover'),remove:window.supraT('Supprimer','Delete')}
 const controls=Object.entries(rules).map(([name,[title,modes]])=>{
  const label=document.createElement('label'),select=document.createElement('select')
  select.name=name
  for(const mode of modes)select.add(new Option(labels[mode],mode))
  const info=document.createElement('small')
  info.textContent=({
   META_NAMES:window.supraT('Détermine les noms affichés dans les lecteurs et la bibliothèque.','Controls names displayed in players and the library.'),
   META_EDITION:window.supraT('Gère les dates de sortie et les informations qui distinguent les éditions.','Manages release dates and information that distinguishes editions.'),
   META_CREDITS:window.supraT('Protège notamment les compositeurs et paroliers absents de MusicBrainz.','Protects credits such as composers and lyricists missing from MusicBrainz.'),
   META_GENRE:window.supraT('Les genres alimentent le profil musical et les recommandations.','Genres inform the music profile and recommendations.'),
   META_LYRICS:window.supraT('Concerne les paroles intégrées aux tags. Le lecteur privilégie le fichier .lrc associé, puis les paroles synchronisées intégrées.','Applies to lyrics embedded in tags. The player prefers the associated .lrc file, then embedded synchronized lyrics.'),
   META_COVER:window.supraT('Choisit l’image à intégrer lors de la conversion ou de la normalisation.','Selects the image to embed during conversion or normalization.'),
   META_VENDOR:window.supraT('Permet de retirer les mentions de provenance et les commentaires promotionnels.','Removes source attribution and promotional comments.')
  })[name]||''
  label.append(title,select,info)
  return label
 })
 $('metadataRules').replaceChildren(...controls)
}
function showTransport(info){
 const panel=$('transportPanel')
 panel.hidden=!integrationsPage
 if(panel.hidden)return
 const browser=location.protocol==='https:'
 const names={matched:window.supraT('adresse reconnue','matching address'),different:window.supraT('adresse différente','different address'),unset:window.supraT('non configuré','not configured'),invalid:window.supraT('adresse invalide','invalid address')}
 const known=typeof info?.https==='boolean'&&Object.hasOwn(names,info.proxy)
 const mismatch=known&&browser!==info.https
 const warning=!known||mismatch||!browser||['different','invalid'].includes(info.proxy)
 panel.classList.toggle('transportWarning',warning)
 $('transportStatus').textContent=known?
  window.supraT('Navigateur · ','Browser · ')+(browser?'HTTPS':'HTTP')+'　 SupraBox · '+(info.https?'HTTPS':'HTTP')+'　 Proxy · '+names[info.proxy]:
  window.supraT('Diagnostic indisponible','Diagnostics unavailable')
 let advice
 if(!known)advice=window.supraT('Recharge cette page pour vérifier la connexion.','Reload this page to check the connection.')
 else if(info.proxy==='invalid')advice=window.supraT('Corrige TRUSTED_PROXY avec une seule adresse IP valide.','Set TRUSTED_PROXY to a single valid IP address.')
 else if(!browser&&info.https)advice=window.supraT('Le navigateur utilise HTTP alors que SupraBox reçoit HTTPS. Vérifie le protocole transmis avant de saisir des secrets.','Your browser uses HTTP while SupraBox receives HTTPS. Check the forwarded protocol before entering secrets.')
 else if(browser&&!info.https){
  advice=window.supraT('SupraBox ne reconnaît pas HTTPS. ','SupraBox does not recognize HTTPS. ')
  if(info.proxy==='matched')advice+=window.supraT('Vérifie que le proxy remplace X-Forwarded-Proto par https pour cette connexion.','Check that the proxy sets X-Forwarded-Proto to https for this connection.')
  else if(info.proxy==='different')advice+=window.supraT('Vérifie que TRUSTED_PROXY correspond au dernier proxy devant SupraBox.','Check that TRUSTED_PROXY matches the last proxy before SupraBox.')
  else advice+=window.supraT('Si tu passes par un proxy, configure TRUSTED_PROXY.','If you use a proxy, configure TRUSTED_PROXY.')
 }else if(!browser)advice=window.supraT('Cette page utilise HTTP. Passe par une adresse HTTPS avant de saisir des clés ou de configurer la connexion unique.','This page uses HTTP. Switch to HTTPS before entering keys or setting up single sign-on.')
 else if(info.proxy==='different')advice=window.supraT('HTTPS est reconnu, mais cette requête ne provient pas du proxy configuré. Vérifie le chemin réseau utilisé.','HTTPS detected, but this request did not come from the configured proxy. Check the network route.')
 else advice=window.supraT('Le navigateur et SupraBox reconnaissent tous les deux HTTPS.','Both your browser and SupraBox recognize HTTPS.')
 $('transportAdvice').textContent=advice
}
function draw(){
 showTransport(data.transport)
 metadataControls(data.metadataRules||{})
 populate(data.values)
 $('localOrigin').textContent=data.localOrigin?window.supraT('Adresse locale de SupraBox · ','Local SupraBox address · ')+data.localOrigin:window.supraT('Adresse locale indisponible. Vérifie la configuration DLNA.','Local address unavailable. Check your DLNA configuration.')
 field('QUICK_CONNECT_LAN').disabled=!data.localOrigin&&!data.values.QUICK_CONNECT_LAN
 parent.document.body.dataset.defaultTheme=data.values.THEME
 parent.document.body.dataset.defaultAccent=data.values.ACCENT||'green'
 applyTheme()
 $('zipSetting').textContent=' · '+(data.overrides.includes('DELETE_ZIP_AFTER_EXTRACT')?window.supraT('Choix enregistré dans /state','Setting saved in /state'):window.supraT('Valeur du conteneur','Container value'))+
  (data.values.DELETE_ZIP_AFTER_EXTRACT&&!data.inbox?window.supraT(' · En attente du droit d’écriture',' · Waiting for write access'):'')
 $('mounts').textContent=(data.target==='direct'?window.supraT('Publication directe','Direct publishing'):window.supraT('Import Lidarr','Lidarr import'))+' · '+[['inbox',window.supraT('Entrée','Inbox')],['archive',window.supraT('Archives','Archive')],['library',window.supraT('Bibliothèque','Library')]].map(([key,title])=>title+(data[key]?window.supraT(' en écriture',' writable'):window.supraT(' en lecture seule',' read-only'))).join(' · ')
 for(const panel of form.querySelectorAll(':scope > section')){
  const group=panel.id==='metadata'?'metadata':panel.hasAttribute('data-integration')?'integrations':'config'
  panel.hidden=group!==(metadataPage||integrationsPage?section:'config')
  if(panel.hidden)for(const input of panel.querySelectorAll('input,select,button'))input.disabled=true
 }
 settingsVisibility()
 $('jellyPanel').hidden=!integrationsPage
 for(const input of $('jellyPanel').querySelectorAll('[form="preferences"]')){
  input.disabled=!integrationsPage
  input.oninput=()=>message(window.supraT('Options Jellyfin non enregistrées','Unsaved Jellyfin options'))
 }
 form.hidden=extensionsPage
}
function changes(){
 const result={}
 for(const [k,v] of Object.entries(data.values)){
  const input=field(k)
  if(!input||input.disabled)continue
  const value=input.type==='checkbox'?input.checked:input.type==='number'?input.valueAsNumber:k==='MP3_KBPS'?Number(input.value):input.value
  if(v!==value)result[k]=value
 }
 return result
}
async function submit(confirmed){
 if(saving)return
 const submitted=changes()
 const controls=[...form.elements].filter(el=>!el.disabled)
 saving=true
 controls.forEach(el=>el.disabled=true)
 message(window.supraT('Enregistrement en cours…','Saving…'))
 try{
  const post=()=>fetch('/preferences',{method:'POST',headers:{'X-SupraBox':token,'Content-Type':'application/json'},
   body:JSON.stringify({changes:submitted,confirm:confirmed})})
  let r=await post()
  if(r.status===403){
   // A container replacement invalidates the token in an already open tab.
   const api=await fetch('/api')
   if(!api.ok)throw Error(window.supraT('Session expirée. Tes changements restent dans le formulaire.','Session expired. Your changes are still in the form.'))
   token=(await api.json()).token
   r=await post()
  }
  if(!r.ok)throw Error([400,409].includes(r.status)?await r.text():window.supraT('Échec de l’enregistrement. Réessaie.','Could not save. Try again.'))
  const saved=await r.json()
  if(Object.entries(submitted).some(([k,v])=>saved.values[k]!==v))
   throw Error(window.supraT('Enregistrement incomplet. Vérifie les réglages et réessaie.','Some settings were not saved. Check them and try again.'))
  data=saved
  if('ACCENT' in submitted)window.SBDemo.prefs.removeItem('supraAccent')
  if(themeEdited||'THEME' in submitted)window.SBDemo.prefs.removeItem('supraTheme')
  themeEdited=false
  draw()
  message(window.supraT('Réglages enregistrés dans /state','Settings saved in /state'))
 }catch(e){message(e.message,true)}
 finally{saving=false;controls.forEach(el=>el.disabled=false)}
}
$('followTheme').onclick=followTheme
form.oninput=e=>{
 if(e.target.id==='language-default')return
 if(e.target===field('THEME'))themeEdited=true
 purgeInfo()
 message(window.supraT('Modifications non enregistrées','Unsaved changes'))
}
$('reset').onclick=()=>{themeEdited=true;populate(data.defaults);message(window.supraT('Valeurs initiales chargées · en attente d’enregistrement','Initial values loaded · not yet saved'))}
window.addEventListener('beforeunload',event=>{
 if(saving||(data&&Object.keys(changes()).length)){
  event.preventDefault()
  event.returnValue=true
 }
})
form.onsubmit=e=>{
 e.preventDefault()
 const c=changes(),warnings=[]
 if(!Object.keys(c).length){
  if(!metadataPage&&!integrationsPage&&(themeEdited||window.SBDemo.prefs.getItem('supraTheme'))){
   followTheme()
   themeEdited=false
   return message(window.supraT('Thème de l’administration rétabli','Admin theme restored'))
  }
  return message(window.supraT('Aucun changement','No changes'))
 }
 if(c.TRASH_DAYS>0)warnings.push(window.supraT('Les fichiers de plus de ','Files older than ')+c.TRASH_DAYS+window.supraT(' jour(s) en corbeille seront supprimés définitivement. ',' day(s) in trash will be permanently deleted. ')+purgeInfo()+window.supraT(' lot(s) déjà concernés.',' batch(es) affected now.'))
 if(c.DUPLICATES==='better')warnings.push(window.supraT('En publication automatique, si toutes les pistes concordent pour une seule édition du même groupe MusicBrainz et que chaque débit Opus augmente, envoyer les anciens Opus à la corbeille après vérification. Les FLAC sont conservés.','During automatic publishing, if all tracks match a single edition in the same MusicBrainz group and all Opus bitrates increase, move the old Opus files to the trash after verification. FLAC files are kept.'))
 if(c.QUICK_CONNECT_LAN)warnings.push(window.supraT('Autoriser Quick Connect sans chiffrement uniquement sur ','Allow unencrypted Quick Connect only on ')+data.localOrigin+window.supraT(' ? Le cookie de session peut être intercepté sur le réseau local.',' ? The session cookie could be intercepted on your local network.'))
 if(c.AUTO_PUBLISH)warnings.push(window.supraT('Autoriser la publication automatique des prochains imports éligibles.','Allow automatic publishing of future eligible imports.'))
 if(c.CLEAN_INPUT)warnings.push(window.supraT('Après publication vérifiée, retirer les FLAC de travail et les annexes des dossiers extraits de ZIP restés intacts.','After verifying publication, remove working FLAC files and extras from folders extracted from intact ZIP files.'))
 if(c.DELETE_ZIP_AFTER_EXTRACT)warnings.push(window.supraT('Supprimer les ZIP après extraction vérifiée.','Delete ZIP archives after verified extraction.'))
 if(!warnings.length)return submit(false)
 $('warnings').replaceChildren(...warnings.map(text=>{const p=document.createElement('p');p.textContent=text;return p}))
 $('confirmSettings').showModal()
}
$('cancel').onclick=()=>$('confirmSettings').close()
$('accept').onclick=()=>{$('confirmSettings').close();submit(true)}
const settingsRequests=intelligencePage&&window!==parent?['/api']:['/api','/preferences']
Promise.all(settingsRequests.map(async url=>{
 const r=await fetch(url)
 if(!r.ok)throw Error(window.supraT('Chargement impossible','Could not load'))
 return r.json()
})).then(([api,settings])=>{
 token=api.token
 $('live').textContent='SupraBox 1.3.3'
 if(intelligencePage){
  if(settings)document.body.dataset.defaultTheme=settings.values.THEME
  applyTheme()
  if(window.supraModules?.ollama===false){
   document.querySelector('.hero p').textContent=window.supraT('Ollama est désactivé. Réactive-le dans Intégrations pour configurer un modèle.','Ollama is disabled. Enable it in Integrations to configure a model.')
   return
  }
  compareRuns.refresh()
  return ollamaRequest()
 }
 data=settings
 draw()
 // Only the initial load should move focus, never a later save.
 if(!section){
  const focusSetting=hash=>{
   if(!['#acoustid','#charts','#mounts','#bitrateLimits'].includes(hash))return
   const target=$(hash.slice(1))
   if(target.closest('[hidden]'))return
   if(target.id==='mounts'||target.id==='bitrateLimits')target.tabIndex=-1
   target.focus({preventScroll:true})
   const row=target.closest('label')||target
   row.scrollIntoView({block:'center'})
  }
  focusSetting(window.location.hash||window.supraSettingsAnchor)
  window.addEventListener('hashchange',()=>focusSetting(location.hash))
 }
 if(integrationsPage){
  fetch(endpoint).then(r=>{if(!r.ok)throw Error();return r.json()}).then(showConnection)
   .catch(()=>{$('feedback').textContent+=window.supraT(' Connexion Jellyfin indisponible.',' Jellyfin connection unavailable.')})
 }
}).catch(e=>{$('feedback').textContent=e.message})

const connection=$('jellyConfig'), users=$('jellyUsers'), endpoint='/admin/jellyfin'

function jellyMessage(text,error=false){
 $('jellyStatus').textContent=text
 $('jellyStatus').classList.toggle('error',error)
}
function selectUsers(list,selected){
 const choices=Object.entries(list).map(([id,name])=>{
  const label=document.createElement('label'), box=document.createElement('input')
  box.type='checkbox'
  box.value=id
  box.checked=selected.includes(id)
  label.append(box,' '+name)
  return label
 })
 users.querySelector('div').replaceChildren(...choices)
 users.hidden=!choices.length
}
let savedServer=''
function showConnection(cfg){
 savedServer=cfg.url

 $('jellyUrl').value=cfg.url
 $('jellyKey').value=''
 $('jellyKey').placeholder=cfg.hasKey?window.supraT('Clé enregistrée · laisser vide pour la conserver','Key saved · leave blank to keep it'):window.supraT('Clé Jellyfin','Jellyfin key')
 $('jellyClear').hidden=!cfg.hasKey&&!cfg.url
 $('jellySave').disabled=true
 selectUsers(cfg.users,Object.keys(cfg.users))
 connection.hidden=false
}
async function configure(action){
 const url=$('jellyUrl').value.trim(),key=$('jellyKey').value
 const selected=[...users.querySelectorAll('input:checked')].map(i=>i.value)
 let valid=!$('jellySave').disabled
 const controls=[...connection.querySelectorAll('input,button')].filter(e=>!e.disabled)
 controls.forEach(e=>e.disabled=true)
 jellyMessage(window.supraT('Connexion en cours…','Connecting…'))
 try{
  const response=await fetch(endpoint,{method:'POST',headers:{'X-SupraBox':token,'Content-Type':'application/json'},
   body:JSON.stringify({action,url,key,users:selected})})
  if(!response.ok)throw Error(response.status===500?window.supraT('Erreur d’enregistrement','Could not save'):(await response.text()).slice(0,200))
  const result=await response.json()
  if(action==='test'){
   valid=true
   selectUsers(result.users,selected)
   jellyMessage(window.supraT('Connexion réussie · ','Connected · ')+Object.keys(result.users).length+window.supraT(' utilisateur(s). Coche les profils et enregistre.',' user(s). Select profiles and save.'))
  }else{
   valid=false
   showConnection(result)
   window.dispatchEvent(new Event("supra-integrations-changed"))
   jellyMessage(result.hasKey?window.supraT('Connexion enregistrée.','Connection saved.'):window.supraT('Connexion désactivée. Les statistiques locales sont conservées.','Connection disabled. Local statistics kept.'))
  }
 }catch(e){jellyMessage(e.message,true)}
 finally{
  controls.forEach(e=>e.disabled=false)
  $('jellySave').disabled=!valid
 }
}
function changedServer(){
 $('jellySave').disabled=true
 users.hidden=true
 jellyMessage(window.supraT('Teste la connexion avant d’enregistrer.','Test the connection before saving.'))
}
$('jellyUrl').oninput=()=>{changedServer();users.querySelector('div').replaceChildren();$('jellyKey').value='';$('jellyKey').placeholder=window.supraT('Clé du serveur','Server key')}
$('jellyKey').oninput=changedServer
users.onchange=()=>$('jellySave').disabled=false
connection.onsubmit=e=>{e.preventDefault();configure('test')}
$('jellySave').onclick=()=>configure('save')
$('jellyClear').onclick=()=>{
 if(confirm(window.supraT('Déconnecter ','Disconnect ')+(savedServer||'Jellyfin')+window.supraT(' pour tous les profils de SupraBox ? La clé enregistrée sera retirée. Les statistiques locales et les écoutes sur Jellyfin seront conservées.',' for all SupraBox profiles? The saved key will be removed. Local statistics and Jellyfin listening history will be kept.')))configure('disconnect')
}


const ollamaForm=$('intelligence'), ollamaModel=$('ollamaModel'), ollamaStatus=$('ollamaStatus')
let ollamaBusy=false, ollamaDirty=false
function modelChoices(names,selected){
 ollamaModel.replaceChildren(new Option(window.supraT('Choisir un modèle','Choose a model'),''),...names.map(name=>new Option(name,name)))
 ollamaModel.value=names.includes(selected)?selected:''
 compareRuns.models(names,selected)
}
function ollamaControls(){
 compareRuns.controls()
 for(const control of ollamaForm.elements)control.disabled=ollamaBusy
 $('ollamaTest').disabled=ollamaBusy||!ollamaModel.value
 $('ollamaSave').disabled=ollamaBusy||($('ollamaEnabled').checked&&!ollamaModel.value)
}
async function ollamaRequest(action){
 if(ollamaBusy||(action&&!ollamaForm.reportValidity()))return
 const body={action,url:$('ollamaUrl').value.trim(),model:ollamaModel.value,enabled:$('ollamaEnabled').checked}
 ollamaBusy=true
 ollamaControls()
 ollamaStatus.classList.remove('error')
 ollamaStatus.textContent=action==='test'?window.supraT('Test en cours…','Testing…'):window.supraT('Chargement…','Loading…')
 try{
  const response=await fetch('/admin/ollama',action?{method:'POST',
   headers:{'X-SupraBox':token,'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
  if(response.status===403)throw Error(window.supraT('Session expirée. Actualise les paramètres.','Session expired. Refresh settings.'))
  const result=await response.json()
  if(!response.ok)throw Error(result.error||window.supraT('Opération impossible.','Operation failed.'))
  if(action==='discover'){
   modelChoices(result.models,body.model)
   ollamaStatus.textContent=result.models.length?result.models.length+window.supraT(' modèle(s) disponible(s).',' model(s) available.'):window.supraT('Aucun modèle local installé.','No local models installed.')
  }else if(action==='test'){
   const speed=result.tokensPerSecond
   ollamaStatus.textContent=result.model+window.supraT(' · Réponse valide en ',' · Valid response in ')+(result.elapsedMs/1000).toLocaleString(window.supraT('fr-FR','en-US'))+' s'+
    (speed==null?'':' · '+speed.toLocaleString(window.supraT('fr-FR','en-US'))+window.supraT(' jetons/s',' tokens/s'))
  }else{
   if(typeof result.enabled!=='boolean')throw Error(window.supraT('Configuration indisponible.','Configuration unavailable.'))
   $('ollamaUrl').value=result.url
   compareRuns.savedUrl=result.url
   $('ollamaEnabled').checked=result.enabled
   if(!action)modelChoices(result.model?[result.model]:[],result.model)
   ollamaDirty=false
   ollamaStatus.textContent=(action?window.supraT('Réglages enregistrés. ','Settings saved. '):'')+(result.enabled?window.supraT('Ollama activé.','Ollama enabled.'):window.supraT('Ollama désactivé.','Ollama disabled.'))
  }
 }catch(e){
  ollamaStatus.classList.add('error')
  ollamaStatus.textContent=e.message
 }finally{
  ollamaForm.hidden=false
  ollamaBusy=false
  ollamaControls()
 }
}
ollamaForm.oninput=e=>{
 if(e.target===$('ollamaUrl'))modelChoices([],'')
 ollamaDirty=true
 ollamaStatus.textContent=window.supraT('Modifications non enregistrées','Unsaved changes')
 ollamaStatus.classList.remove('error')
 ollamaControls()
}
$('ollamaDiscover').onclick=()=>ollamaRequest('discover')
$('ollamaTest').onclick=()=>ollamaRequest('test')
ollamaForm.onsubmit=e=>{e.preventDefault();ollamaRequest('save')}
window.addEventListener('beforeunload',event=>{
 if(ollamaDirty){event.preventDefault();event.returnValue=true}
})

const compareRuns=(()=>{
 const form=$('compareForm'),modelsBox=$('compareModels')
 const before=$('compareBefore'),after=$('compareAfter')
 const states={running:window.supraT('En cours','Running'),stopping:window.supraT('Arrêt demandé','Stop requested'),stopped:window.supraT('Interrompue','Interrupted'),done:window.supraT('Terminée','Completed'),error:window.supraT('Erreur','Error')}
 let reference=null
 let active=null,history=[],timer,sequence=0,posting=false,ready=false,savedUrl=''
 const selected=()=>Array.from(modelsBox.querySelectorAll('input:checked'),box=>box.value)
 const number=n=>n.toLocaleString(window.supraT('fr-FR','en-US'),{maximumFractionDigits:2})
 const measure=(n,unit)=>Number.isFinite(n)?number(n)+' '+unit:'—'
 const ms=n=>measure(n,'ms')
 function bytes(n){
  if(!Number.isFinite(n))return '—'
  if(!n)return window.supraT('0 octet','0 bytes')
  const unit=Math.min(4,Math.max(0,Math.floor(Math.log(n)/Math.log(1024))))
  return measure(n/1024**unit,[window.supraT('octets','bytes'),window.supraT('Kio','KiB'),window.supraT('Mio','MiB'),window.supraT('Gio','GiB'),window.supraT('Tio','TiB')][unit])
 }
 function add(parent,tag,text='',cls=''){
  const node=document.createElement(tag)
  node.textContent=text
  node.className=cls
  parent.append(node)
  return node
 }
 function metric(list,title,value){
  const pair=add(list,'div')
  add(pair,'dt',title)
  add(pair,'dd',value)
 }
 function models(names,preferred){
  const keep=selected()
  modelsBox.replaceChildren()
  for(const name of new Set(names)){
   const label=add(modelsBox,'label'),box=add(label,'input')
   box.type='checkbox'
   box.value=name
   box.checked=keep.length?keep.includes(name):name===preferred
   label.append(name)
  }
 }
 function controls(){
  const count=selected().length
  const sameUrl=savedUrl&&savedUrl===$('ollamaUrl').value.trim()
  const locked=!!active||posting
  $('compareChoices').disabled=locked||ollamaBusy
  for(const input of modelsBox.querySelectorAll('input'))input.disabled=!input.checked&&count>=3
  $('compareLabel').disabled=locked
  $('compareDiscover').disabled=locked||ollamaBusy||!sameUrl
  $('compareStart').disabled=locked||ollamaBusy||!sameUrl||!ready||!count||count>3||!$('compareLabel').value.trim()
  $('compareStop').disabled=posting||active?.status!=='running'
  $('compareHint').textContent=!sameUrl?window.supraT('Enregistre d’abord l’adresse du serveur Ollama.','Save the Ollama server address first.'):
   !modelsBox.childElementCount?window.supraT('Charge les modèles installés sur le serveur enregistré.','Load models installed on the saved server.'):
   count+window.supraT(' / 3 modèles sélectionnés',' / 3 models selected')
 }
 function stats(rows){
  const timed=rows.filter(r=>Number.isFinite(r.elapsedMs))
  const exact=rows.filter(r=>r.success).length
  return {total:rows.length,exact,valid:rows.filter(r=>r.valid).length,
   rate:rows.length?100*exact/rows.length:null,
   mean:timed.length?timed.reduce((n,r)=>n+r.elapsedMs,0)/timed.length:null}
 }
 function cards(target,run,prior){
  target.replaceChildren()
  for(const model of new Set([...run.models,...(prior?.models||[])])){
   const article=add(target,'article')
   add(article,'h4',model)
   const list=add(article,'dl')
   const rows=r=>r.results.filter(x=>x.model===model)
   const tests=rows(run),old=prior?rows(prior):[]
   const a=stats(old),b=stats(tests)
   const pair=fmt=>(prior?fmt(a)+' → ':'')+fmt(b)
   metric(list,window.supraT('Temps moyen','Average time'),pair(s=>ms(s.mean)))
   metric(list,window.supraT('Réussite','Success'),pair(s=>measure(s.rate,'%')))
   metric(list,window.supraT('Critères exacts','Exact criteria'),pair(s=>s.total?s.exact+' / '+s.total:'—'))
   metric(list,window.supraT('Réponses structurées','Structured responses'),pair(s=>s.total?s.valid+' / '+s.total:'—'))
   if(!prior)continue
   const signature=items=>JSON.stringify(items.map(r=>[r.case,r.digest,r.loadedBefore]))
   if(run.protocol!==prior.protocol||signature(tests)!==signature(old)){
    add(article,'p',window.supraT('Protocole, modèle ou chargement différent. Écart non calculé.','Different protocol, model or load state. No difference calculated.'))
    continue
   }
   if(run.status!=='done'||prior.status!=='done'||!old.length||!tests.length){
    add(article,'p',window.supraT('Essais différents ou incomplets. Écart non calculé.','Different or incomplete trials. No difference calculated.'))
   }else if(a.mean>0&&b.mean!=null&&[...old,...tests].every(r=>Number.isFinite(r.elapsedMs))){
    const change=100*(b.mean-a.mean)/a.mean
    add(article,'p',window.supraT('Durée moyenne · ','Average duration · ')+(change>0?'+':'')+measure(change,'%'),'compareDelta')
   }
  }
 }
 function details(run,side){
  const box=add($('compareDetails'),'details')
  add(box,'summary',side+' · '+run.label+' · '+run.results.length+window.supraT(' mesures',' measurements'))
  if(!run.results.length)add(box,'p',window.supraT('Aucune mesure enregistrée.','No measurements saved.'))
  for(const r of run.results){
   const item=add(box,'article')
   add(item,'h4',r.model+' · '+(r.label||r.case))
   add(item,'p',r.success?window.supraT('Critères exacts','Exact criteria'):r.valid?window.supraT('Réponse structurée · critères non respectés','Structured response · criteria not met'):window.supraT('Aucune réponse structurée','No structured response'))
   if(r.error)add(item,'p',r.error,'error')
   const list=add(item,'dl')
   metric(list,window.supraT('Déjà en mémoire','Already in memory'),r.loadedBefore==null?'—':r.loadedBefore?window.supraT('Oui','Yes'):window.supraT('Non','No'))
   metric(list,window.supraT('Durée totale','Total time'),ms(r.elapsedMs))
   metric(list,window.supraT('Chargement','Loading'),ms(r.loadMs))
   metric(list,window.supraT('Traitement de la demande','Prompt processing'),ms(r.promptMs))
   metric(list,window.supraT('Génération','Generation'),ms(r.evalMs))
   metric(list,window.supraT('Débit','Throughput'),measure(r.tokensPerSecond,window.supraT('jetons/s','tokens/s')))
   metric(list,window.supraT('Mémoire vidéo','Video memory'),bytes(r.vramBytes))
   metric(list,window.supraT('Taille du modèle','Model size'),bytes(r.sizeBytes))
  }
 }
 function compare(){
  if(!history.length)return
  const find=select=>history.find(r=>String(r.id)===select.value)
  if(before.value===after.value)before.value=''
  for(const option of before.options)option.disabled=option.value===after.value
  const prior=find(before),run=find(after)
  const summary=r=>states[r.status]+' · '+r.results.length+' / '+r.total+window.supraT(' essais',' attempts')
  $('compareSummary').textContent=prior?window.supraT('Avant · ','Before · ')+summary(prior)+window.supraT(' → Après · ',' → After · ')+summary(run):summary(run)
  cards($('compareStats'),run,prior)
  $('compareDetails').replaceChildren()
  if(prior)details(prior,window.supraT('Avant','Before'))
  details(run,prior?window.supraT('Après','After'):window.supraT('Mesures','Measurements'))
 }
 function render(data){
  active=data.active
  $('compareLive').hidden=!active
  if(active){
   $('compareProgress').textContent=active.label+' · '+states[active.status]+' · '+active.results.length+' / '+active.total+window.supraT(' essais',' attempts')
   $('compareBar').max=active.total||1
   $('compareBar').value=active.results.length
   cards($('compareCurrent'),active)
  }
  const runs=data.history.filter(r=>r.id!==active?.id && r.id!=='local')
  if(reference)runs.push(reference)
  if(history.length&&JSON.stringify(runs)===JSON.stringify(history))return
  const changed=runs[0]?.id!==history[0]?.id
  const old=before.value,recent=after.value
  history=runs
  $('compareEmpty').hidden=!!runs.length
  $('compareEmpty').textContent=window.supraT('Aucune comparaison enregistrée.','No saved comparisons.')
  $('compareHistory').hidden=!runs.length
  const date=new Intl.DateTimeFormat(window.supraT('fr-FR','en-US'),{dateStyle:'short',timeStyle:'short'})
  const options=()=>runs.map(r=>new Option(r.label+' · '+date.format(r.startedAt*1000),r.id))
  before.replaceChildren(new Option(window.supraT('Aucune référence','No reference'),''),...options())
  after.replaceChildren(...options())
  if(!runs.length)return
  if(!changed&&runs.some(r=>String(r.id)===recent))after.value=recent
  before.value=changed?String(reference?.id??runs[1]?.id??''):old
  if(before.selectedIndex<0)before.value=''
  compare()
 }
 async function refresh(body){
  clearTimeout(timer)
  const id=++sequence
  posting=!!body
  controls()
  $('compareError').textContent=''
  $('compareRetry').hidden=true
  try{
   const response=await fetch('/admin/ollama/compare',{cache:'no-store',signal:AbortSignal.timeout(15000),
    ...(body?{method:'POST',headers:{'X-SupraBox':token,'Content-Type':'application/json'},body:JSON.stringify(body)}:{})})
   const data=await response.json()
   if(id!==sequence)return
   if(!response.ok||!Array.isArray(data.history))throw Error(data.error||window.supraT('Historique indisponible.','History unavailable.'))
   render(data)
   ready=true
   if(active)timer=setTimeout(()=>refresh(),2000)
  }catch(e){
   if(id!==sequence)return
   ready=false
   $('compareError').textContent=e.message
   $('compareRetry').hidden=false
  }finally{
   if(id===sequence){
    posting=false
    $('compare').hidden=false
    controls()
   }
  }
 }
 form.oninput=controls
 form.onsubmit=e=>{
  e.preventDefault()
  if(!$('compareStart').disabled)refresh({action:'start',models:selected(),label:$('compareLabel').value.trim()})
 }
 $('compareDiscover').onclick=()=>ollamaRequest('discover')
 $('compareStop').onclick=()=>refresh({action:'stop'})
 $('compareRetry').onclick=()=>refresh()
 $('compareDownload').onclick=()=>{
  const run=history.find(r=>String(r.id)===after.value)
  if(!run)return
  const link=document.createElement('a')
  link.download='suprabox-ollama-'+run.startedAt+'.json'
  link.href=URL.createObjectURL(new Blob([JSON.stringify(run,null,2)],{type:'application/json'}))
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
 }
 $('compareFile').onchange=async e=>{
  const file=e.target.files[0]
  if(!file)return
  try{
   if(file.size>65536)throw Error()
   const r=JSON.parse(await file.text())
   if(r.protocol!==1||!Object.hasOwn(states,r.status)||typeof r.label!=='string'||r.label.length>80||
      !Number.isSafeInteger(r.startedAt)||r.startedAt<0||r.startedAt>1e11||
      !Array.isArray(r.models)||!r.models.length||r.models.length>3||!r.models.every(m=>typeof m==='string')||
      !Array.isArray(r.results)||r.total!==4*r.models.length||r.results.length>r.total||
      (r.status==='done'&&r.results.length!==r.total)||!r.results.every(x=>r.models.includes(x.model)&&
        typeof x.case==='string'&&typeof x.label==='string'&&typeof x.valid==='boolean'&&typeof x.success==='boolean'&&
        (!x.error||typeof x.error==='string')&&(!x.digest||typeof x.digest==='string')))throw Error()
   reference={...r,id:'local',label:window.supraT('Fichier · ','File · ')+r.label.slice(0,68)}
   render({active,history})
   if(after.value!=='local'){before.value='local';compare()}
   $('compareFileNote').textContent=window.supraT('Référence ouverte dans cet onglet uniquement.','Reference opened in this tab only.')
  }catch{$('compareFileNote').textContent=window.supraT('Fichier de comparaison invalide.','Invalid comparison file.')}
  e.target.value=''
 }
 before.onchange=after.onchange=compare
 return {refresh,models,controls,set savedUrl(url){savedUrl=url}}
})()

;(() => {
 if(!settingsEnabled('multiformat'))return
 const panel=$('deliveryPanel'),select=$('deliveryAlbum'),preview=$('deliveryPreview')
 const status=$('deliveryStatus'),plan=$('deliveryPlan'),history=$('deliveryHistory')
 const size=n=>(n/1048576).toFixed(1)+window.supraT(' Mio',' MiB')
 const line=(parent,text)=>{
  const p=document.createElement('p')
  p.textContent=text
  parent.append(p)
 }
 function action(parent,label,method,key){
  const button=document.createElement('button')
  button.type='button'
  button.textContent=label
  button.onclick=()=>{
   if(!window.confirm(method==='apply'?window.supraT('Remplacer les copies de cet album après sauvegarde ?','Replace this album’s copies after backup?'):window.supraT('Remettre les copies sauvegardées à la place des fichiers issus de la migration ?','Replace migrated files with the backed-up copies?')))return
   update({action:method,key,confirm:true})
  }
  parent.append(button)
 }
 let timer
 async function update(body){
  clearTimeout(timer);timer=null
  preview.disabled=true
  plan.replaceChildren()
  history.replaceChildren()
  try{
   if(body){
    if(body.action!=='restore'&&Object.keys(changes()).some(k=>['MP3_KBPS','DELIVERY_FORMAT','OPUS_KBPS'].includes(k)))
     throw Error(window.supraT('Enregistre le profil avant de continuer.','Save the profile before continuing.'))
    const result=await fetch('/admin/delivery',{method:'POST',headers:{'X-SupraBox':token,'Content-Type':'application/json'},body:JSON.stringify(body)})
    if(!result.ok)throw Error(window.supraT('Demande refusée ou opération en cours. Rouvre la section pour actualiser.','Request denied or operation in progress. Reopen this section to refresh.'))
   }
   const response=await fetch('/admin/delivery')
   if(!response.ok)throw Error(window.supraT('État des migrations indisponible.','Migration status unavailable.'))
   const s=await response.json()
   status.textContent=s.profile.format.toUpperCase()+' · '+s.profile.kbps+' kbit/s · '+s.message
   if(s.running){
    timer=setTimeout(()=>update(),1800)
    return
   }
   const collection=await (await fetch('/collection')).json()
   const current=select.value
   select.replaceChildren()
   const codec=s.profile.format==='mp3'?'Opus':'MP3'
   for(const a of collection.albums.filter(a=>a.flac&&a.formats.includes(codec)).sort((a,b)=>a.artist.localeCompare(b.artist,'fr')))
    select.add(new Option(a.artist+' · '+a.album+' · '+a.year+' · '+a.formats.join(' / '),a.id))
   if([...select.options].some(o=>o.value===current))select.value=current
   if(!select.options.length)select.add(new Option(window.supraT('Aucun album à convertir','No albums to convert'),''))
   if(s.plan){
    const p=s.plan
    line(plan,p.label+' · '+p.rows.length+window.supraT(' piste(s) vers ',' track(s) to ')+p.profile.format.toUpperCase()+' · '+p.profile.kbps+' kbit/s')
    line(plan,window.supraT('Sauvegarde ','Backup ')+size(p.backupBytes)+window.supraT(' · Sortie estimée ',' · Estimated output ')+size(p.estimatedBytes)+window.supraT(' · Variation bibliothèque ',' · Library size change ')+size(p.libraryDeltaBytes))
    for(const v of p.volumes)line(plan,v.mounts.join(' + ')+window.supraT(' · Espace requis ',' · Space required ')+size(v.requiredBytes)+window.supraT(' · Libre ',' · Free ')+size(v.available)+(v.alert?window.supraT(' · Seuil ',' · Threshold ')+v.alert+window.supraT(' % atteint',' % reached'):''))
    const details=document.createElement('details'),summary=document.createElement('summary')
    summary.textContent=window.supraT('Vérifier les chemins et les sources','Check paths and sources')
    details.append(summary)
    for(const r of p.rows)line(details,r.old+' → '+r.new+' · FLAC '+r.source)
    plan.append(details)
    action(plan,window.supraT('Appliquer cette migration','Apply migration'),'apply',p.token)
   }
   if(!s.history.length)line(history,window.supraT('Aucune migration à restaurer.','No migrations to restore.'))
   for(const h of s.history){
    line(history,h.label+' · '+new Date(h.time*1000).toLocaleString(window.supraT('fr-FR','en-US')))
    action(history,window.supraT('Restaurer cet album','Restore this album'),'restore',h.id)
   }
  }catch(e){status.textContent=e.message}
  finally{preview.disabled=!select.value||!data||data.target!=='direct'||!!timer}
 }
 panel.ontoggle=()=>{if(panel.open)update()}
 preview.onclick=()=>update({action:'preview',key:select.value})
})()
