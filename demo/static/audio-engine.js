// Two decoded tracks at most. Reject unknown sizes before requesting the body.
const limit=(navigator.deviceMemory>=8?128:64)*1024*1024
let decoding=false
export async function decode(ctx,file,info,signal){
 if(signal.aborted||!ctx.createBufferSource||!ctx.decodeAudioData||!(file.seconds>0)||
    ![1,2].includes(info?.channels)||file.seconds*ctx.sampleRate*info.channels*4>limit)return
 const response=await fetch('/listen/stream/'+encodeURIComponent(file.id),{signal,cache:'no-store'})
 const length=Number(response.headers.get('Content-Length'))
 if(response.status!==200||!(length>0&&length<=limit)||response.headers.has('Content-Encoding')){
  await response.body?.cancel()
  return
 }
 const bytes=await response.arrayBuffer()
 if(bytes.byteLength!==length||signal.aborted||decoding)return
 // decodeAudioData cannot be aborted. Never queue stale work on rapid skips.
 decoding=true
 try{
  const buffer=await ctx.decodeAudioData(bytes)
  if(!signal.aborted&&buffer.length*buffer.numberOfChannels*4<=limit)return buffer
 }finally{decoding=false}
}

// The level node belongs to ReplayGain. Only the envelope handles transitions.
export function deck(ctx,buffer,node){
 const duration=buffer.duration
 let offset=0,start=0,source,next
 const envelope=ctx.createGain()
 envelope.connect(node)
 function unlink(){
  next?.dispose()
  next=null
  envelope.gain.cancelScheduledValues(0)
  envelope.gain.value=1
 }
 function pause(){
  offset=audio.currentTime
  unlink()
  if(source){
   source.onended=null
   source.stop()
   source.disconnect()
   source=null
  }
 }
 function schedule(when,fade){
  start=when
  source=ctx.createBufferSource()
  source.buffer=buffer
  source.connect(envelope)
  if(fade){
   envelope.gain.setValueAtTime(0,when)
   envelope.gain.linearRampToValueAtTime(1,when+fade)
  }
  const scheduled=source
  source.onended=()=>{
   if(source!==scheduled)return
   source.disconnect()
   source=null
   offset=duration
   const incoming=next
   next=null
   if(audio.onended)audio.onended(incoming)
   else incoming?.dispose()
  }
  source.start(when,offset)
 }
 const audio={
  duration,readyState:4,pause,schedule,unlink,
  get paused(){return !source},
  get currentTime(){return source?Math.min(duration,offset+Math.max(0,ctx.currentTime-start)):offset},
  set currentTime(t){
   const restart=!!source
   pause()
   offset=Math.min(duration,Math.max(0,t))
   if(restart)schedule(ctx.currentTime,0)
  },
  async play(){
   if(source)return
   if(offset>=duration)offset=0
   schedule(ctx.currentTime,0)
  },
  link(incoming,seconds){
   const end=start+duration-offset
   const room=end-ctx.currentTime-.05
   if(!source||room<0)return false
   const fade=Math.min(room,seconds,duration/2,incoming.audio.duration/2)
   next=incoming
   incoming.audio.schedule(end-fade,fade)
   if(fade){
    envelope.gain.setValueAtTime(1,end-fade)
    envelope.gain.linearRampToValueAtTime(0,end)
   }
   return true
  },
  dispose(){pause();envelope.disconnect()}
 }
 return audio
}
