// Both editors work on the same unscaled bands. The controller owns playback and persistence.
;(()=>{
 const eq=window.supraEQ
 if(!eq)return
 const $=id=>document.getElementById(id),t=window.supraT||(fr=>fr)
 const name=t('Égaliseur','Equalizer'),close=t('Fermer','Close')
 const bands=['31','62','125','250','500','1k','2k','4k','8k','16k']
 const names={auto:'Auto',neutral:t('Neutre','Neutral'),rock:'Rock',metal:t('Métal','Metal'),rap:'Rap',electro:t('Électro','Electronic'),voice:t('Voix','Voice'),acoustic:t('Acoustique','Acoustic'),night:t('Nuit','Night'),bass:t('Basses','Bass'),pop:'Pop'}
 const icons=['M12 2Q12 11 3 12Q12 13 12 22Q13 13 22 12Q13 11 12 2ZM24 1v6m-3-3h6','M2 12H28','M2 9Q6 3 11 12T21 11T28 9','M2 6Q10 10 14 16T28 5','M2 4Q6 4 10 12T22 12L28 10','M2 6Q7 5 11 13T20 12T28 6','M2 17Q10 16 15 9T28 13','M2 14Q9 4 14 11T24 9L28 10','M2 18Q15 1 28 18','M2 4Q7 4 10 9T28 12','M2 9Q7 6 13 13T28 10']
 const open=document.createElement('button'),dialog=document.createElement('dialog')
 open.id='eqOpen'
 open.textContent='EQ'
 open.setAttribute('aria-haspopup','dialog')
 open.setAttribute('aria-controls','eqDialog')
 dialog.id='eqDialog'
 dialog.setAttribute('aria-labelledby','eqTitle')
 dialog.innerHTML=`
 <div class="eqHead"><h2 id="eqTitle">${name}</h2>
 <button id="eqEnable" role="switch" aria-label="${name}"><span></span><i></i></button>
 <button id="eqClose" aria-label="${close}">×</button></div>
 <div class="eqSong"><img id="eqArt" alt="" hidden><div><b id="eqTrack"></b><span id="eqArtist"></span></div>
 <button id="eqScope"></button></div>
 <div class="eqLayout">
 <div id="eqPresets" role="group" aria-label="${t('Préréglages','Presets')}"></div>
 <div class="eqPane">
 <div class="eqRow"><div><small id="eqBadge"></small><h3 id="eqName"></h3></div>
 <div class="eqViews"><button id="eqCurve">${t('Courbe','Curve')}</button><button id="eqSpace">${t('Espace','Space')}</button></div></div>
 <div id="eqChart" role="group" aria-label="${t('Réglage avant intensité','Before intensity scaling')}"><div id="eqPlot" aria-hidden="true"></div></div>
 <label class="eqRow" for="eqIntensity">${t('Intensité','Intensity')} <input type="range" min="0" max="100" id="eqIntensity"><b id="eqPercent"></b></label>
 <div id="eqWhy" role="status"></div>
 </div></div>
 <details id="eqAdvanced"><summary>••• &nbsp; ${t('Options','Options')}</summary>
 <div class="eqFoot"><label>${t('Équipement','Equipment')} <select id="eqDevice">
 <option value="default">${t('Par défaut','Default')}</option><option value="headphones">${t('Casque','Headphones')}</option><option value="speakers">${t('Enceintes','Speakers')}</option></select></label>
 <button id="eqSave">${t('Enregistrer un préréglage','Save preset')}</button>
 <button id="eqRemove">${t('Supprimer','Delete')}</button>
 <button id="eqReset">↺ ${t('Réinitialiser','Reset')}</button></div>
 <form id="eqForm" hidden><input id="eqInput" required maxlength="64" placeholder="${t('Nom du réglage','Preset name')}" aria-label="${t('Nom du réglage','Preset name')}">
 <button id="eqCancel" type="button">${t('Annuler','Cancel')}</button><button id="eqConfirm"></button></form>
 <div id="eqMessage" role="status"></div></details>`
 document.body.append(dialog)
 const chart=$('eqChart'),profiles=document.createElement('select'),form=$('eqForm'),input=$('eqInput')
 const pressed=(el,on)=>el.setAttribute('aria-pressed',String(on))
 const clamp=(n,min,max)=>Math.min(max,Math.max(min,n))
 const db=n=>(n>0?'+':'')+n.toLocaleString(document.documentElement.lang,{maximumFractionDigits:2})+' dB'
 let alt=false,sel=6,drag=null,v,xy,previousProfiles,device,effective
 const presets=Object.keys(names).map((id,i)=>{
  const button=document.createElement('button')
  button.innerHTML='<svg aria-hidden="true" viewBox="0 0 30 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="'+icons[i]+'"/></svg>'+names[id]
  button.onclick=()=>set(id==='auto'?{auto:true}:{auto:false,preset:id})
  $('eqPresets').append(button)
  return button
 })
 profiles.id='eqProfiles'
 profiles.setAttribute('aria-label',t('Mes réglages','My presets'))
 $('eqPresets').append(profiles)
 function set(patch){
  profiles.value=''
  form.hidden=true
  $('eqMessage').textContent=''
  eq.set(patch)
 }
 // Two independent axes. A drag changes the tilt and vocal presence relative
 // to the current curve, preserving its other details and avoiding rounding drift.
 function point(values){
  const avg=(i,j)=>values.slice(i,j).reduce((a,b)=>a+b,0)/(j-i)
  const low=avg(0,3),high=avg(8,10)
  return [clamp(.5+(low-high)/16,0,1),clamp(.5+(avg(5,8)-(low+high)/2)/12,0,1)]
 }
 function edit(values){
  set({auto:false,preset:'custom',bands:values.map(n=>clamp(Math.round(n*100)/100,-6,6))})
 }
 function space(x,y,base){
  const dx=(x-base.xy[0])*8,dy=(y-base.xy[1])*12
  edit(base.v.map((n,i)=>n+dx*[1,1,1,.65,.3,0,0,0,-1,-1][i]+dy*[0,0,0,.2,.6,1,1,1,0,0][i]))
 }
 function band(i,n){const values=v.slice();values[i]=n;edit(values)}
 const sliders=[...bands.map(b=>b.replace('k',' k')+(b.endsWith('k')?'Hz':' Hz')),t('Clair à chaud','Bright to warm'),t('Doux à présent','Soft to present')].map((label,i)=>{
  const slider=document.createElement('input')
  slider.type='range'
  slider.min=i<10?-6:0
  slider.max=i<10?6:100
  slider.step='any'
  slider.setAttribute('aria-label',label)
  slider.onfocus=()=>{if(i<10)sel=i;draw()}
  slider.onblur=()=>draw()
  slider.oninput=()=>{
   const n=+slider.value
   if(i<10)band(i,n)
   else space(i===10?n/100:xy[0],i===11?n/100:xy[1],{v,xy})
  }
  slider.onkeydown=e=>{
   const step={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1}[e.key]
   if(!step)return
   e.preventDefault()
   slider.value=+slider.value+step*(i<10 ? .5 : 5)
   slider.oninput()
  }
  chart.append(slider)
  return slider
 })
 function draw(){
  if(!dialog.open||!v)return
  const w=chart.clientWidth,h=chart.clientHeight,m=w<460?22:38,mid=h/2,x=i=>m+i*(w-2*m)/9,y=d=>mid-d*(h-62)/12
  let g='<defs><linearGradient id="eqWash" x1="0" y1="0" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".42"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient><radialGradient id="eqHalo"><stop stop-color="currentColor" stop-opacity=".36"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></radialGradient></defs>'
  const line=(a,b,c,d,o=.09)=>'<path d="M'+a+' '+b+'L'+c+' '+d+'" stroke="var(--eqInk)" opacity="'+o+'"/>'
  const label=(a,b,s,c='var(--eqDim)')=>'<text x="'+a+'" y="'+b+'" text-anchor="middle" fill="'+c+'" font-size="11">'+s+'</text>'
  if(!alt){
  for(let i=0;i<10;i++)g+=line(x(i),28,x(i),h-30)+label(x(i),h-10,bands[i])
  for(let i=-6;i<=6;i+=3)g+=line(m,y(i),w-m,y(i),i===0?.24:.08)
  const value=db(v[sel])+(effective?' → '+db(effective[sel]):'')
  g+=label(m+13,17,'+6 dB')+label(w-m-88,17,sliders[sel].getAttribute('aria-label')+' · '+value,'currentColor')
  let d='M'+x(0)+' '+y(v[0]);for(let i=1;i<10;i++)d+=' C'+x(i-.5)+' '+y(v[i-1])+' '+x(i-.5)+' '+y(v[i])+' '+x(i)+' '+y(v[i])
  g+='<path d="'+d+' L'+x(9)+' '+(h-22)+' H'+m+'Z" fill="url(#eqWash)"/><path d="'+d+'" stroke="currentColor" stroke-width="3" fill="none"/>'
  v.forEach((a,i)=>g+='<circle cx="'+x(i)+'" cy="'+y(a)+'" r="'+(i===sel?7:4.7)+'" fill="'+(i===sel?'currentColor':'var(--eqPad)')+'" stroke="currentColor" stroke-width="2"/>')
  }else{
  const a=m+xy[0]*(w-2*m),b=h-34-xy[1]*(h-68)
  g+='<ellipse cx="'+a+'" cy="'+b+'" rx="'+w*.52+'" ry="'+h*.83+'" fill="url(#eqHalo)"/>'
  for(let i=0;i<13;i++)g+='<path d="M0 '+(h*.25+i*9)+' Q'+a+' '+(b*1.7-h*.57+i*9)+' '+w+' '+(h*.25+i*9)+'" stroke="currentColor" opacity=".14" fill="none"/>'
  g+=line(w/2,30,w/2,h-30,.19)+line(m,mid,w-m,mid,.19)+label(w/2,19,t('Plus de présence','More presence'))+label(w/2,h-12,t('Plus doux','Softer'))+label(37,mid-10,t('Clair','Bright'))+label(w-38,mid-10,t('Chaud','Warm'))
  const axis=sliders.indexOf(document.activeElement)
  if(axis===10)g+=line(m,b,w-m,b,.65)
  if(axis===11)g+=line(a,30,a,h-30,.65)
  g+='<g transform="translate('+a+' '+b+')"><circle r="28" fill="currentColor" opacity=".12"/><circle r="18" fill="none" stroke="currentColor"/><circle r="11" fill="currentColor"/></g>'
  }
  $('eqPlot').innerHTML='<svg style="color:var(--eqAccent)" viewBox="0 0 '+w+' '+h+'">'+g+'</svg>'
 }

 function move(e){
  if(e.pointerId!==drag?.id)return
  const r=chart.getBoundingClientRect(),m=r.width<460?22:38
  const x=clamp((e.clientX-r.left-m)/(r.width-2*m),0,1),y=e.clientY-r.top
  if(alt)space(x,clamp((r.height-34-y)/(r.height-68),0,1),drag)
  else{
   sel=drag.band??=Math.round(x*9)
   band(sel,Math.round((r.height/2-y)*24/(r.height-62))/2)
  }
 }
 chart.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return
  drag={id:e.pointerId,v,xy}
  chart.setPointerCapture(e.pointerId)
  move(e)
 }
 chart.onpointermove=move
 chart.onlostpointercapture=()=>drag=null
 function view(spaceMode){
  alt=spaceMode
  dialog.classList.toggle('eqSpatial',alt)
  pressed($('eqSpace'),alt)
  pressed($('eqCurve'),!alt)
  sliders.forEach((s,i)=>s.hidden=alt!==(i>=10))
  draw()
 }
 $('eqSpace').onclick=()=>view(true)
 $('eqCurve').onclick=()=>view(false)
 $('eqIntensity').oninput=e=>set({intensity:+e.target.value})
 $('eqDevice').onchange=e=>set({device:e.target.value})
 $('eqEnable').onclick=()=>eq.set({enabled:!eq.state().enabled})
 $('eqScope').onclick=()=>eq.set({byAlbum:!eq.state().byAlbum})
 $('eqReset').onclick=()=>{
  form.hidden=true
  profiles.value=''
  eq.reset()
 }
 function message(text){$('eqMessage').textContent=text}
 function cancel(){form.hidden=true;input.value='';message('')}
 profiles.onchange=()=>{
  cancel()
  if(profiles.value)eq.load(profiles.value)
  $('eqRemove').hidden=!profiles.value
 }
 function promptProfile(remove){
  cancel()
  form.hidden=false
  input.hidden=input.disabled=remove
  $('eqConfirm').textContent=remove?t('Confirmer la suppression','Confirm deletion'):t('Enregistrer','Save')
  ;(remove?$('eqConfirm'):input).focus()
 }
 $('eqRemove').onclick=()=>promptProfile(true)
 $('eqSave').onclick=()=>promptProfile(false)
 $('eqCancel').onclick=()=>{cancel();$('eqSave').focus()}
 form.onsubmit=async e=>{
  e.preventDefault()
  if($('eqConfirm').disabled)return
  const remove=input.disabled,key=remove?profiles.value:input.value.trim()
  if(!key)return input.focus()
  if(!remove&&eq.state().profiles.includes(key))return message(t('Ce nom existe déjà.','This name already exists.'))
  try{
   $('eqConfirm').disabled=true
   const ok=await (remove?eq.remove(key):eq.save(key))
   if(!dialog.open||form.hidden)return
   if(ok===false)throw Error()
   cancel()
   profiles.value=remove?'':key
   render()
   message(remove?t('Réglage supprimé.','Preset deleted.'):t('Réglage enregistré.','Preset saved.'))
   $('eqSave').focus()
  }catch{message(t('Opération impossible. Vérifie le nom et le stockage.','Unable to complete. Check the name and storage.'))}
  finally{$('eqConfirm').disabled=false}
 }
 function song(){
  if(!dialog.open)return
  $('eqTrack').textContent=$('track').textContent
  $('eqArtist').textContent=$('artist').textContent
  const art=$('artwork'),copy=$('eqArt')
  copy.hidden=art.hidden||!art.hasAttribute('src')
  if(!copy.hidden&&copy.src!==art.src)copy.src=art.src
 }
 function place(){
  const fade=$('transitions')
  if(fade.previousElementSibling!==open)fade.before(open)
 }
 function render(){
  const s=eq.state()
  open.hidden=($('playerHeader').hidden&&$('panel').hidden)||!s.available||!$('blind').hidden||$('dock').hidden||$('dock').classList.contains('masked')
  if(open.hidden){
   if(dialog.open)dialog.close()
   open.removeAttribute('title')
   open.removeAttribute('aria-label')
   open.classList.remove('eqOn')
   return
  }
  const enabled=s.enabled&&!s.bypass
  open.classList.toggle('eqOn',enabled)
  open.title=name+' · '+(s.bypass||(enabled?t('Activé','On'):t('Désactivé','Off')))
  open.setAttribute('aria-label',open.title)
  if(!dialog.open)return
  if(device!==s.device){cancel();profiles.value='';device=s.device}
  $('eqDevice').value=s.device
  const toggle=$('eqEnable'),scope=$('eqScope')
  toggle.setAttribute('aria-checked',String(s.enabled))
  toggle.firstChild.textContent=s.enabled?t('Activé','On'):t('Désactivé','Off')
  dialog.classList.toggle('eqOff',!enabled)
  scope.hidden=!s.auto
  scope.disabled=!s.albumAvailable
  scope.textContent=s.byAlbum?t('Par album','By album'):t('Par piste','By track')
  scope.title=!s.albumAvailable?t('Adaptation par piste','Track adaptation'):s.byAlbum?t('Adapter chaque piste','Adapt each track'):t('Utiliser la première piste comme référence','Use the first track as reference')
  scope.setAttribute('aria-label',scope.textContent+' · '+scope.title)
  presets.forEach((button,i)=>pressed(button,Object.keys(names)[i]===(s.auto?'auto':s.preset)))
  $('eqBadge').textContent=s.auto?t('Auto','Auto'):s.preset==='custom'?t('Personnalisé','Custom'):t('Préréglage','Preset')
  $('eqName').textContent=names[s.preset]||t('Sur mesure','Custom')
  $('eqIntensity').value=s.intensity
  $('eqPercent').textContent=s.intensity+' %'
  $('eqIntensity').setAttribute('aria-valuetext',$('eqPercent').textContent)
  $('eqWhy').textContent=s.bypass||(!s.enabled?t('Égaliseur désactivé. Tes réglages sont conservés.','Equalizer off. Your settings are preserved.'):(s.auto&&s.byAlbum?t('Première piste · ','First track · '):'')+s.reason)
  const list=JSON.stringify(s.profiles)
  if(list!==previousProfiles){
   previousProfiles=list
   const selected=profiles.value
   profiles.replaceChildren(new Option(t('Mes réglages','My presets'),''),
    ...s.profiles.map(key=>new Option(key,key)))
   profiles.value=s.profiles.includes(selected)?selected:''
   profiles.hidden=!s.profiles.length
  }
  $('eqRemove').hidden=!profiles.value
  effective=enabled?s.effective:null
  v=s.bands.slice()
  xy=point(v)
  sliders.forEach((slider,i)=>{
   slider.value=i<10?v[i]:xy[i-10]*100
   slider.setAttribute('aria-valuetext',i<10?db(v[i])+(effective?t(', appliqué ', ', applied ')+db(effective[i]):''):Math.round(+slider.value)+' %')
  })
  draw()
 }
 open.onclick=()=>{
  if(open.hidden)return
  dialog.showModal()
  render()
  song()
  dialog.scrollTop=0
  const chosen=$('eqPresets').querySelector('[aria-pressed=true]')
  if(chosen)$('eqPresets').scrollLeft=chosen.offsetLeft-$('eqPresets').offsetLeft
 }
 $('eqClose').onclick=()=>dialog.close()
 dialog.onclose=()=>{cancel();drag=null}
 // Keep the player's Escape handler from collapsing the queue behind the modal.
 dialog.addEventListener('keydown',e=>e.stopPropagation())
 const layout=new MutationObserver(()=>{place();render()})
 for(const id of ['panel','playerHeader','blind'])layout.observe($(id),{attributes:true,attributeFilter:['hidden']})
 layout.observe($('dock'),{attributes:true,attributeFilter:['hidden','class']})
 const metadata=new MutationObserver(song)
 for(const id of ['track','artist','recordName','artwork'])metadata.observe($(id),{attributes:true,childList:true,subtree:true,characterData:true})
 new ResizeObserver(draw).observe(chart)
 document.addEventListener('supra-eq-change',render)
 place()
 view(false)
 render()
})()
