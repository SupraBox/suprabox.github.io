;(()=>{
 const el=id=>document.getElementById(id)
 const dialog=el('userDialog'),form=el('userForm'),fields=form.elements
 const config=el('oidcForm'),oidc=config.elements
 const roles={admin:window.supraT('Administrateur','Administrator'),user:window.supraT('Utilisateur','User')}
 const actions={
  delete:window.supraT('Supprimer le compte local','Delete local account'),
  unlinkJellyfin:window.supraT('Dissocier Jellyfin','Unlink Jellyfin'),
  create:window.supraT('Créer un compte local','Create local account'),link:window.supraT('Associer une identité Authelia','Link an Authelia identity'),unlink:window.supraT('Dissocier Authelia','Unlink Authelia'),
  role:window.supraT('Modifier le rôle','Change role'),password:window.supraT('Réinitialiser le mot de passe','Reset password'),enable:window.supraT('Réactiver le compte','Reactivate account'),
  disable:window.supraT('Désactiver le compte','Disable account'),revoke:window.supraT('Fermer toutes les sessions','End all sessions')
 }
 const hints={
  delete:window.supraT('Suppression définitive du compte et de ses accès SupraBox. Les sessions seront fermées et la liaison Jellyfin retirée. Les données privées resteront isolées, sans transfert à un nouveau compte. La musique et le compte Jellyfin seront conservés.','Permanently delete this account and its SupraBox access. All sessions will end and Jellyfin will be unlinked. Private data will remain isolated and will not transfer to another account. Music and the Jellyfin account will be kept.'),
  unlinkJellyfin:window.supraT('Supprime la liaison enregistrée dans SupraBox et bloque ses mises à jour en arrière-plan. Pour révoquer aussi le jeton distant, retire l’appareil dans Jellyfin.','Remove the link saved in SupraBox and stop background updates. To revoke the remote token as well, remove this device in Jellyfin.'),
  create:window.supraT('Un administrateur peut gérer les comptes et modifier les fichiers de la bibliothèque.','Administrators can manage accounts and modify library files.'),
  role:window.supraT('Le changement de droits ferme les sessions du compte.','Changing permissions ends the account’s sessions.'),
  link:window.supraT('Vérifie le sujet auprès de l’émetteur. Le nom et l’adresse e-mail ne suffisent pas à identifier le compte.','Verify the subject with the issuer. A name and email address are not enough to identify an account.'),
  unlink:window.supraT('Après dissociation, ce compte dépendra de la connexion locale.','Once unlinked, this account will rely on local sign-in.'),
  password:window.supraT('Le nouveau mot de passe remplace immédiatement le précédent.','The new password immediately replaces the old one.'),
  disable:window.supraT('L’accès sera bloqué, y compris via Authelia. Les données seront conservées.','Access will be blocked, including via Authelia. Data will be kept.'),
  revoke:window.supraT('La liaison Jellyfin enregistrée sera supprimée. Sur chaque appareil, une nouvelle connexion sera nécessaire.','The saved Jellyfin link will be removed. Sign in again on each device.')
 }
 let session,users=[],target,settings,tested=false,loading=false
 function deny(message){
  delete document.body.dataset.role
  if(dialog.open)dialog.close()
  el('accessMain').hidden=true
  el('accessNotice').hidden=false
  el('accessNotice').querySelector('p').textContent=message
  el('accessNotice').querySelector('a').hidden=false
 }
 async function request(path,body){
  const r=await fetch('/admin/'+path,{cache:'no-store',signal:AbortSignal.timeout(20000),
   ...(body?{method:'POST',headers:{'X-SupraBox':session.csrf,'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
  })
  if(r.status===401)top.location.replace('/login?expired=1')
  const data=await r.json().catch(()=>null)
  if(r.status===403)deny(data?.error||window.supraT('Accès refusé. Cette page est réservée aux administrateurs.','Access denied. This page is for administrators only.'))
  if(!r.ok||!data)throw Error(data?.error||window.supraT('Opération impossible. Réessaie.','Operation failed. Try again.'))
  return data
 }
 function message(error){
  return error.name==='TimeoutError'?window.supraT('Le serveur ne répond pas. Vérifie l’état avant de réessayer.','Server not responding. Check status before trying again.'):
   error instanceof TypeError?window.supraT('Connexion interrompue. Réessaie.','Connection lost. Try again.'):error.message
 }
 function lastAdmin(user){
  return user.role==='admin'&&user.enabled&&user.provider==='local'&&
   users.filter(u=>u.enabled&&u.provider==='local'&&u.role==='admin').length===1
 }
 function render(data){
  users=data.users
  el('userList').replaceChildren(...users.map(user=>{
   const row=document.createElement('article')
   row.innerHTML=window.supraT('<div><strong></strong><p></p></div><div><b></b><p></p></div><button>Gérer</button>','<div><strong></strong><p></p></div><div><b></b><p></p></div><button>Manage</button>')
   row.querySelector('strong').textContent=user.username+(session.user.id===user.id?window.supraT(' · Moi',' · Me'):'')
   row.querySelector('p').textContent=(user.provider==='oidc'?'Authelia':user.linked?'Local + Authelia':'Local')+' · '+roles[user.role]
   row.querySelector('b').textContent=user.enabled?window.supraT('Actif','Active'):window.supraT('Désactivé','Disabled')
   row.dataset.enabled=String(user.enabled)
   row.querySelectorAll('p')[1].textContent=user.lastLogin?window.supraT('Dernier accès le ','Last access on ')+new Date(user.lastLogin*1000).toLocaleString(window.supraT('fr-FR','en-US'),{dateStyle:'short',timeStyle:'short'}):window.supraT('Aucune connexion','No sign-ins')
   const button=row.querySelector('button')
   button.setAttribute('aria-label',window.supraT('Gérer ','Manage ')+user.username)
   button.onclick=()=>openUser(user)
   return row
  }))
 }
 async function list(){
  el('retryUsers').hidden=true
  el('createUser').disabled=true
  el('accountStatus').textContent=window.supraT('Chargement des comptes…','Loading accounts…')
  try{
   render(await request('users'))
   el('accountStatus').textContent=users.length?'':window.supraT('Aucun compte disponible.','No accounts available.')
   el('createUser').disabled=false
  }catch(e){el('accountStatus').textContent=message(e);el('retryUsers').hidden=false}
 }
 function openUser(user){
  target=user
  const local=user?.provider==='local'
  const choices=user?[
   ...(local?['password']:[]),...(!lastAdmin(user)&&!(local&&user.linked)?['role']:[]),
   ...(local&&user.role==='user'?[user.linked?'unlink':'link']:[]),
   ...(user.jellyLinked?['unlinkJellyfin']:[]),'revoke',...(!lastAdmin(user)?[user.enabled?'disable':'enable']:[]),
   ...(local&&!user.linked&&!lastAdmin(user)&&user.id!==session.user.id?['delete']:[])
  ]:['create','link']
  fields.action.replaceChildren(...choices.map(k=>new Option(actions[k],k)))
  el('userHeading').textContent=user?user.username:window.supraT('Ajouter un compte','Add account')
  el('userInfo').textContent=user?(lastAdmin(user)?window.supraT('Dernier administrateur local. Le rôle et l’accès sont protégés.','Last local administrator. Role and access are protected.'):
   user.linked&&local?window.supraT('Dissocie Authelia avant de promouvoir ou supprimer ce compte.','Unlink Authelia before promoting or deleting this account.'):user.provider==='oidc'&&settings?.syncRoles?window.supraT('Le rôle sera synchronisé à la prochaine connexion.','Role will sync at next sign-in.'):roles[user.role]):''
  fields.issuer.value=settings?.issuer||''
  fields.role.value=user?.role==='user'?'admin':'user'
  changeAction()
  dialog.showModal()
 }
 function changeAction(){
  const action=fields.action.value
  fields.password.value=''
  fields.confirmName.value=''
  for(const [name,show] of Object.entries({
   confirmName:action==='delete',username:!target,role:action==='create'||action==='role',password:['password','create'].includes(action),
   issuer:action==='link',subject:action==='link'
  })){
   fields[name].disabled=!show
   fields[name].parentElement.hidden=!show
  }
  el('userError').textContent=''
  el('actionHint').textContent=hints[action]||''
  el('saveUser').classList.toggle('primary',action!=='delete')
  el('saveUser').textContent=action==='delete'?window.supraT('Supprimer définitivement','Delete permanently'):target?window.supraT('Confirmer','Confirm'):window.supraT('Créer','Create')
 }
 fields.action.onchange=changeAction
 el('createUser').onclick=()=>openUser(null)
 el('cancelUser').onclick=el('closeUser').onclick=()=>dialog.close()
 dialog.onclose=()=>form.reset()
 form.onsubmit=async e=>{
  e.preventDefault()
  const save=el('saveUser')
  if(save.disabled)return
  const body=Object.fromEntries(new FormData(form))
  if(target)body.id=target.id
  if(body.action==='delete'&&body.confirmName!==target.username){
   el('userError').textContent=window.supraT('Recopie exactement le nom du compte à supprimer.','Type the exact account name to delete it.')
   fields.confirmName.focus()
   return
  }
  save.disabled=true
  fields.password.value=''
  const close=event=>event.preventDefault()
  dialog.addEventListener('cancel',close)
  el('cancelUser').disabled=el('closeUser').disabled=fields.action.disabled=true
  try{
   const data=await request('users',body)
   dialog.close()
   if(body.id===session.user.id){
    top.location.replace('/login')
    return
   }
   render(data)
   el('accountStatus').textContent=body.action==='delete'?window.supraT('Compte local supprimé.','Local account deleted.'):window.supraT('Modification enregistrée.','Change saved.')
   el('createUser').focus({preventScroll:true})
  }catch(err){el('userError').textContent=message(err)}
  finally{
   dialog.removeEventListener('cancel',close)
   save.disabled=el('cancelUser').disabled=el('closeUser').disabled=fields.action.disabled=false
  }
 }
 const oidcKeys=['issuer','clientId','redirectUri','allowedGroup','adminGroup','autoCreate','syncRoles','enabled']
 const status=el('oidcStatus'),group=config.querySelector('fieldset')
 function invalidate(){
  tested=false
  el('saveOidc').disabled=true
  status.textContent=''
  oidc.clientSecret.required=!settings?.secretConfigured||oidc.issuer.value.trim()!==settings.issuer||oidc.clientId.value.trim()!==settings.clientId
  el('secretTip').textContent=oidc.clientSecret.required?window.supraT('Secret requis pour ce client.','Secret required for this client.'):window.supraT('Secret enregistré. Laisse vide pour le conserver.','Secret saved. Leave blank to keep it.')
 }
 config.oninput=invalidate
 function populate(data){
  settings=data
  const attempt=data.lastAttempt
  el('oidcAttempt').hidden=!attempt
  el('oidcAttempt').textContent=attempt?
   window.supraT('Dernière tentative sur ce serveur · ','Last attempt on this server · ')+new Date(attempt.at*1000).toLocaleString()+' · '+attempt.message:''
  for(const key of oidcKeys){
   const f=oidc[key]
   if(f.type==='checkbox')f.checked=!!data[key]
   else f.value=data[key]||''
  }
  oidc.clientSecret.value=''
  const insecure=location.protocol!=='https:'
  oidc.clientSecret.disabled=el('testOidc').disabled=insecure
  el('httpsTip').hidden=!insecure
  if(!oidc.redirectUri.value)oidc.redirectUri.value='https://'+location.host+'/auth/oidc/callback'
  el('oidcState').textContent=data.enabled?window.supraT('Activée','Enabled'):window.supraT('Désactivée','Disabled')
  el('disableOidc').hidden=!data.enabled
  el('disableOidc').disabled=oidc.enabled.disabled=data.enabled&&!session.localEnabled
  invalidate()
 }
 async function configure(action){
  if(loading||action==='save'&&!tested)return
  if(['test','save'].includes(action)&&(location.protocol!=='https:'||!config.reportValidity()))return
  const body={action}
  if(action==='test'||action==='save'){
   for(const key of oidcKeys){
    const f=oidc[key]
    body[key]=f.type==='checkbox'?f.checked:f.value.trim()
   }
   if(oidc.clientSecret.value)body.clientSecret=oidc.clientSecret.value
  }
  if(action==='disable'||(action==='save'&&!body.enabled&&settings.enabled)){
   if(!session.localEnabled){
    status.textContent=window.supraT('Active d’abord la connexion locale et connecte un administrateur local.','Enable local sign-in and sign in as a local administrator first.')
    return
   }
   if(!confirm(window.supraT('Désactiver Authelia et fermer les sessions SSO ? Une session administrateur locale active est nécessaire. Les réglages enregistrés seront conservés et les modifications en cours abandonnées.','Disable Authelia and close SSO sessions? An active local administrator session is required. Saved settings will be kept and unsaved changes discarded.')))return
   action='disable'
  }
  loading=group.disabled=el('retryOidc').hidden=true
  status.textContent=action==='test'?window.supraT('Vérification auprès de l’émetteur…','Checking with issuer…'):window.supraT('Chargement…','Loading…')
  try{
   const data=await request('oidc',action==='disable'?{action}:action?body:null)
   if(action==='disable'&&session.user.provider==='oidc'){
    top.location.replace('/login?local=1')
    return
   }
   if(action==='test'){
    if(data.ok!==true)throw Error(window.supraT('Échec du test.','Test failed.'))
    tested=true
    el('saveOidc').disabled=false
    status.textContent=data.message||window.supraT('Test réussi. Tu peux enregistrer la configuration.','Test passed. You can save the configuration.')
   }else{
    populate(data)
    status.textContent=action==='disable'?window.supraT('Connexion unique désactivée.','Single sign-on disabled.'):action?window.supraT('Configuration enregistrée.','Configuration saved.'):''
   }
  }catch(e){
   invalidate()
   status.textContent=message(e)
   el('retryOidc').hidden=!!settings
  }finally{loading=false;group.disabled=!settings}
 }
 el('testOidc').onclick=()=>configure('test')
 config.onsubmit=e=>{e.preventDefault();configure('save')}
 el('disableOidc').onclick=()=>configure('disable')
 el('copyUri').onclick=async()=>{
  try{await navigator.clipboard.writeText(oidc.redirectUri.value);status.textContent=window.supraT('Adresse copiée.','Address copied.')}
  catch{oidc.redirectUri.select();status.textContent=window.supraT('Adresse sélectionnée. Copie-la avec le clavier.','Address selected. Copy it using your keyboard.')}
 }
 el('retryUsers').onclick=list
 el('retryOidc').onclick=()=>configure()
 for(const tab of document.querySelectorAll('#accessTabs button'))tab.onclick=()=>{
  for(const other of tab.parentElement.children){
   other.setAttribute('aria-pressed',String(other===tab))
   el(other.getAttribute('aria-controls')).hidden=other!==tab
  }
  const panel=el(tab.getAttribute('aria-controls'))
  const overlap=tab.parentElement.getBoundingClientRect().bottom-panel.getBoundingClientRect().top
  if(overlap>0)window.scrollBy(0,-overlap-12)
  if(!el('oidc').hidden&&!settings&&group.disabled&&el('retryOidc').hidden)configure()
 }
 supraSession.then(data=>{
  if(data?.user.role!=='admin')return deny(data?window.supraT('Accès réservé aux administrateurs.','Administrators only.'):window.supraT('Session indisponible. Vérifie ta connexion.','Session unavailable. Check your connection.'))
  session=data
  el('localAccess').textContent=data.localEnabled
   ?window.supraT('Connexion locale autorisée via /login?local=1. Pour imposer Authelia, retire SUPRABOX_PASSWORD puis redéploie le conteneur.','Local sign-in allowed via /login?local=1. To require Authelia, remove SUPRABOX_PASSWORD and redeploy the container.')
   :window.supraT('Connexion locale désactivée. Pour la rétablir, renseigne SUPRABOX_PASSWORD puis redéploie le conteneur.','Local sign-in disabled. To restore it, set SUPRABOX_PASSWORD and redeploy the container.')
  el('accessNotice').hidden=true
  el('accessMain').hidden=false
  if(new URLSearchParams(location.search).get("section")==="oidc")document.querySelector("#accessTabs [aria-controls=oidc]").click()
  list()
 })
})()
