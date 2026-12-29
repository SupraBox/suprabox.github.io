// Load once after player-access.js in the top-level player document.
;(()=>{
 if(window!==parent || window.supraListenInstalled)return
 window.supraListenInstalled=true
 const states=new WeakMap()
 let chain=Promise.resolve()
 function enqueue(d){
  const account=window.playerAccount,csrf=account?.csrf
  if(!account?.active||!csrf||!d||! /^[a-f0-9]{32}$/.test(d.id)||
     !['ended','skip','stop','progress'].includes(d.reason)||!Number.isFinite(d.playedMs)||!Number.isFinite(d.durationMs))return
  const key=d.stream||d,pulse=d.reason==='progress'
  if(!states.has(key))states.set(key,{eventId:Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join(''),csrf})
  const state=states.get(key)
  if(state.csrf!==csrf||pulse&&state.off)return
  const headers={'Content-Type':'application/json','X-SupraBox':csrf}
  const body=JSON.stringify({id:d.id,eventId:state.eventId,reason:d.reason,paused:d.paused,
    positionMs:Number.isFinite(d.positionMs)?Math.round(Math.max(0,Math.min(d.positionMs,d.durationMs))):undefined,
    playedMs:Math.round(Math.min(d.playedMs,d.durationMs)),durationMs:Math.round(d.durationMs)})
  const active=()=>account.active&&account.csrf===csrf&&window.playerAccount===account
  const post=(path,payload)=>fetch('/api/listens'+path,{method:'POST',headers,body:payload,keepalive:true})
  chain=chain.then(async()=>{
   if(!active()||pulse&&state.off)return
   const response=await post('',body).catch(error=>{
    if(pulse||!active())throw error
    return post('',body)
   })
   if(pulse){state.off=response.status!==200;return}
   async function flush(){
    for(let i=0;i<3&&active();i++){
     const reply=await post('/flush','{}')
     if(!reply.ok||!(await reply.json()).more)break
    }
   }
   if(response.status===200&&active())flush().catch(()=>{})
  }).catch(()=>{}) // A transient delivery failure must never block the next play.
  return chain
 }
 window.supraListenPulse=enqueue
 window.supraListenActive=key=>states.has(key)&&!states.get(key).off
 document.addEventListener('supra-listen',({detail})=>enqueue(detail))
})()
