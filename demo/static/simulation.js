// The POST owns the result. Losing a progress update must never repeat the operation.
window.withSimulation=async function(status,submit,count=0){
 const translate=window.supraT||(fr=>fr)
 const headers={'X-Simulation':Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')}
 const bar=document.createElement('progress'),label=document.createElement('span')
 const controller=new AbortController()
 let timer
 function show({label:text,done,total}){
  if(!text)return
  let summary=text
  if(total){
   bar.max=total
   bar.value=done
   summary=Math.floor(100*done/total)+' % · '+done+'/'+total+' '+(count?translate('albums vérifiés',"albums checked"):translate('terminés',"completed"))+' · '+text
  }else bar.removeAttribute('value')
  if(label.textContent!==summary)label.textContent=summary
 }
 async function poll(){
  try{
   const res=await fetch('/simulation/progress',{headers,cache:'no-store',signal:controller.signal})
   if(res.ok)show(await res.json())
  }catch{/* The simulation can continue even if its status is unavailable. */}
  if(!controller.signal.aborted)timer=setTimeout(poll,900)
 }
 bar.setAttribute('aria-label',translate('Progression de la simulation',"Preview progress"))
 bar.style.width='100%'
 status.style.overflowWrap='anywhere'
 status.replaceChildren(label,bar)
 show({label:count?translate('Vérification des dossiers',"Checking folders"):translate('Analyse des pistes',"Analyzing tracks"),done:0,total:count})
 status.scrollIntoView({block:'nearest'})
 timer=setTimeout(poll,350)
 try{return await submit(headers)}
 finally{
  clearTimeout(timer)
  controller.abort()
  label.remove()
  bar.remove()
 }
}
