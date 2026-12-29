// One local output bus per player. ReplayGain and the two deck envelopes
// stay upstream. Neither the media element nor the decoded deck is recreated.
window.supraEQAudio=(()=>{
 const frequencies=[31,62,125,250,500,1000,2000,4000,8000,16000]
 const flat=frequencies.map(()=>0)
 const q=Math.SQRT2
 let graph,curve=flat,trim=0

 // Upper bound on steady-state boost. Each positive peaking filter rises
 // to its centre then falls. Include every centre in the grid and add the
 // larger endpoint per filter per interval. Never rely on cuts for safety.
 function headroom(values,rate){
  const nyquist=rate/2
  const grid=[0,...frequencies.filter(f=>f<nyquist),nyquist]
  for(let f=16;f<nyquist;f*=2**(1/24))grid.push(f)
  grid.sort((a,b)=>a-b)
  const sums=new Float64Array(grid.length)
  for(const [i,gain] of values.entries()){
   if(gain<=0||frequencies[i]>=nyquist)continue
   const center=Math.PI*frequencies[i]/nyquist
   const c=Math.cos(center),alpha=Math.sin(center)/(2*q),a2=10**(gain/20)
   let previous=0
   for(let j=1;j<grid.length;j++){
    // Magnitude squared of the Web Audio peaking biquad.
    const w=Math.PI*grid[j]/nyquist
    const x=(Math.cos(w)-c)**2,y=(alpha*Math.sin(w))**2
    const db=10*Math.log10((x+y*a2)/(x+y/a2))
    sums[j]+=Math.max(previous,db)
    previous=db
   }
  }
  return -Math.ceil(10*(Math.max(...sums)+1))/10
 }

 function input(ctx){
  if(graph?.ctx===ctx)return graph.bus
  if(!ctx.createBiquadFilter)return ctx.destination
  const bus=ctx.createGain(),dry=ctx.createGain(),wet=ctx.createGain()
  bus.connect(dry).connect(ctx.destination)
  let tail=bus
  const filters=frequencies.map(hz=>{
   if(hz>=ctx.sampleRate/2)return null
   const filter=ctx.createBiquadFilter()
   filter.type='peaking'
   filter.frequency.value=hz
   filter.Q.value=q
   tail=tail.connect(filter)
   return filter
  })
  wet.gain.value=0
  tail.connect(wet).connect(ctx.destination)
  graph={ctx,bus,dry,wet,filters}
  update(true)
  return bus
 }

 function hold(param,now){
  const value=param.value
  if(param.cancelAndHoldAtTime)param.cancelAndHoldAtTime(now)
  else param.cancelScheduledValues(now)
  param.setValueAtTime(value,now)
 }

 function update(initial){
  const rate=graph?.ctx.sampleRate||48000
  const active=curve.some((v,i)=>v!==0&&frequencies[i]<rate/2)
  trim=active?headroom(curve,rate):0
  if(!graph)return
  const {ctx,dry,wet,filters}=graph
  const now=ctx.currentTime,level=active?10**(trim/20):0
  if(initial){
   dry.gain.value=active?0:1
   wet.gain.value=level
   filters.forEach((f,i)=>{if(f)f.gain.value=curve[i]})
   return
  }
  hold(dry.gain,now)
  hold(wet.gain,now)
  if(!active){
   // Fade back to the unfiltered branch, including after a blind-test switch.
   dry.gain.linearRampToValueAtTime(1,now+.03)
   wet.gain.linearRampToValueAtTime(0,now+.03)
   return
  }
  // Attenuate before boosting. Release only once the new curve has settled.
  const safe=Math.min(wet.gain.value,level)
  wet.gain.linearRampToValueAtTime(safe,now+.01)
  wet.gain.setValueAtTime(safe,now+.04)
  filters.forEach((f,i)=>{
   if(!f)return
   hold(f.gain,now)
   f.gain.linearRampToValueAtTime(f.gain.value,now+.01)
   f.gain.linearRampToValueAtTime(curve[i],now+.04)
  })
  dry.gain.linearRampToValueAtTime(dry.gain.value,now+.04)
  dry.gain.linearRampToValueAtTime(0,now+.07)
  wet.gain.linearRampToValueAtTime(level,now+.07)
 }

 function apply(effective){
  const next=Array.isArray(effective)&&effective.length===10&&
   flat.every((_,i)=>Number.isFinite(effective[i]))?
   effective.map(value=>Math.max(-6,Math.min(6,value))):flat
  if(next.every((v,i)=>v===curve[i]))return
  curve=next
  update(false)
 }
 return {input,apply,preamp:()=>trim}
})()
