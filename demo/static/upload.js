const drop=el('zipDrop'), picker=el('zipInput'), choose=el('zipChoose'), meter=el('zipProgress')
let transfer=null
const retryUpload=el('zipRetry')
let failedFiles=[],deposited=[]
function updateUpload(){
 retryUpload.hidden=!failedFiles.length||!!transfer
 retryUpload.disabled=!data?.uploadable
 retryUpload.textContent=window.supraT('Réessayer les fichiers en échec (',"Retry failed files (")+failedFiles.length+')'
 choose.disabled=!data?.uploadable||!!transfer
 el('zipHelp').textContent=data?.uploadable?window.supraT('Un album par ZIP ou une piste par fichier (FLAC, ALAC .m4a, WAV, AIFF) · 12 Gio maximum par fichier.',"One album per ZIP or one track per file (FLAC, ALAC .m4a, WAV, AIFF) · 12 GiB per file maximum."):window.supraT('Entrée en lecture seule. Définis INPUT_ACCESS=rw dans Portainer et vérifie les droits de /inbox.',"Read-only input. Set INPUT_ACCESS=rw in Portainer and check /inbox permissions.")
}
async function sendZip(path,body,signal){
 const response=await fetch('/import/zip'+path,{method:'POST',signal,body,headers:{
  'X-SupraBox':data.token,'Content-Type':path?'application/octet-stream':'application/json'}})
 if(!response.ok){
  const message=await response.text()
  throw Error(response.status===413?window.supraT('Bloc refusé. Vérifie la limite du proxy.',"Chunk rejected. Check the proxy limit."):message.startsWith('<')?window.supraT('Erreur HTTP ',"HTTP error ")+response.status:message)
 }
 return response
}
async function receive(files,retry=false){
 if(!data?.uploadable||transfer||!files.length)return
 transfer=new AbortController()
 if(!retry)deposited=[]
 failedFiles=[]
 const signal=transfer.signal,report=[...deposited],status=el('zipStatus')
 meter.hidden=el('zipCancel').hidden=false
 updateUpload()
 try{
  for(const file of files){
   if(signal.aborted){
    failedFiles.push(file)
    report.push(file.name+window.supraT(' · non envoyé'," · not sent"))
    continue
   }
   let id
   meter.value=0
   try{
    if(!/\.(zip|flac|m4a|wav|aiff?)$/i.test(file.name))throw Error(window.supraT('Choisis un ZIP, un FLAC, un ALAC (.m4a), un WAV ou un AIFF.',"Choose a ZIP, FLAC, ALAC (.m4a), WAV or AIFF file."))
    const res=await sendZip('',JSON.stringify({name:file.name,size:file.size}),signal)
    const info=await res.json()
    id=info.id
    for(let offset=0;offset<file.size;offset+=info.chunk){
     status.textContent=[...report,file.name+' · '+Math.floor(meter.value*100)+' %'].join('\n')
     const part=file.slice(offset,offset+info.chunk)
     await sendZip('/'+id+'?offset='+offset,part,signal)
     meter.value=(offset+part.size)/file.size
    }
    id=null
    const success='✓ '+file.name+(/\.zip$/i.test(file.name)?window.supraT(' · ZIP reçu, mise en file sans délai'," · ZIP received and queued immediately"):' · '+(/\.flac$/i.test(file.name)?'FLAC':window.supraT('Fichier',"File"))+window.supraT(' reçu, analyse après stabilisation'," received, analysis after stabilization"))
    deposited.push(success)
    report.push(success)
    await refresh().catch(()=>report.push(window.supraT('Actualisation indisponible.',"Unable to refresh.")))
   }catch(e){
    failedFiles.push(file)
    if(id)await sendZip('/'+id+'?cancel=1','').catch(()=>{})
    report.push(file.name+' · '+(signal.aborted?window.supraT('Transfert interrompu',"Transfer interrupted"):e.message))
   }
   status.textContent=report.join('\n')
  }
 }finally{
  status.textContent=report.join('\n')
  transfer=null
  meter.hidden=el('zipCancel').hidden=true
  updateUpload()
 }
}
retryUpload.onclick=()=>receive(failedFiles,true)
choose.onclick=()=>picker.click()
picker.onchange=()=>{receive([...picker.files]);picker.value=''}
el('zipCancel').onclick=()=>transfer?.abort()
for(const event of ['dragover','drop'])window.addEventListener(event,e=>e.preventDefault())
drop.ondragover=e=>{if(!choose.disabled)drop.classList.add('drag')}
drop.ondragleave=()=>drop.classList.remove('drag')
drop.ondrop=e=>{drop.classList.remove('drag');receive([...e.dataTransfer.files])}
