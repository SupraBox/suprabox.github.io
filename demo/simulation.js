;(()=>{
 'use strict'
 const base='/demo/', here=new URL(location.href)
 if(window===parent&&here.pathname!==base){
  here.searchParams.set('_view',here.pathname.split('/')[2])
  here.pathname=base
  location.replace(here)
 }
 const key='supra.demo.v1:',routes=[],own=window===parent
 const root=own?null:parent.SBDemo
 const storage=window.sessionStorage
 const state=root?root.state:JSON.parse(storage.getItem(key+'session')||'{}')
 const active=()=>!(root||window.SBDemo)?.resetting
 const save=()=>active()&&storage.setItem(key+'session',JSON.stringify(state))
 const prefs={
  getItem:k=>storage.getItem(key+'ui:'+k),
  setItem:(k,v)=>active()&&storage.setItem(key+'ui:'+k,v),
  removeItem:k=>storage.removeItem(key+'ui:'+k)
 }
 const D=window.SBDemo={
  samples:[{"id": "cc000000000000000000000000000001", "title": "Still Pickin", "preset": "acoustic", "peaks": [66, 456, 385, 264, 249, 545, 275, 416, 320, 282, 204, 196, 239, 413, 376, 266, 250, 442, 211, 330, 293, 381, 290, 267, 584, 497, 276, 211, 574, 306, 344, 221, 402, 237, 199, 291, 533, 326, 273, 200, 610, 323, 281, 459, 480, 311, 258, 361, 409, 180, 243, 465, 436, 270, 276, 373, 324, 247, 168, 503, 308, 297, 313, 388, 189, 235, 492, 445, 275, 276, 445, 380, 308, 189, 520, 480, 254, 227, 399, 260, 196, 261, 473, 312, 251, 354, 375, 246, 229, 573, 493, 319, 269, 291, 314, 260, 297, 637, 289, 253, 315, 268, 289, 268, 212, 455, 347, 263, 318, 378, 249, 207, 343, 415, 224, 201, 238, 238, 219, 198, 409, 298, 270, 177, 406, 310, 231, 264, 428, 301, 312, 193, 278, 263, 176, 487, 606, 298, 178, 340, 506, 147, 256, 398, 279, 241, 171, 321, 160, 284, 160, 488, 333, 313, 188, 405, 200, 341, 545, 442, 268, 359, 508, 603, 369, 290, 530, 398, 235, 206, 363, 296, 332, 284, 522, 364, 274, 306, 483, 269, 210, 479, 541, 338, 253, 270, 314, 278, 265, 397, 376, 282, 352, 481, 412, 260, 289, 585, 493, 291, 225, 255, 212, 135, 208, 235, 143, 125, 133, 192, 73, 85, 188, 259, 126, 53, 168, 228, 111, 75, 233, 216, 80, 60, 283, 276, 215, 271, 495, 338, 303, 181, 416, 243, 312, 284, 383, 231, 284, 402, 285, 249, 144, 432, 365, 296, 224, 474, 307, 281, 377, 467, 272, 282, 259, 292, 186, 195, 317, 523, 354, 160, 232, 383, 185, 250, 406, 307, 195, 196, 432, 273, 145, 377, 447, 332, 150, 285, 481, 336, 376, 410, 390, 334, 335, 425, 383, 238, 326, 607, 438, 374, 389, 352, 311, 368, 315, 521, 340, 406, 324, 473, 320, 355, 520, 497, 378, 471, 311, 409, 253, 351, 433, 399, 349, 402, 494, 338, 181, 183, 632, 357, 264, 199, 289, 151, 473, 575, 627, 364, 272, 254, 487, 242, 217, 470, 473, 410, 338, 406, 274, 299, 350, 489, 354, 270, 306, 525, 240, 223, 226, 485, 269, 267, 259, 346, 224, 201, 444, 458, 272, 210, 277, 214, 237, 166, 463, 359, 332, 213, 296, 177, 216, 381, 385, 312, 281, 202, 304, 148, 113, 102, 118, 26]}, {"id": "cc000000000000000000000000000002", "title": "Arpent", "preset": "electro", "peaks": [105, 268, 250, 465, 288, 322, 607, 377, 420, 283, 262, 244, 544, 580, 211, 150, 491, 222, 177, 612, 261, 356, 300, 154, 232, 490, 271, 206, 179, 311, 307, 197, 536, 327, 230, 265, 240, 216, 410, 195, 161, 474, 263, 185, 488, 614, 251, 170, 259, 281, 176, 503, 220, 199, 242, 172, 356, 653, 373, 324, 173, 326, 149, 108, 549, 231, 212, 593, 265, 313, 525, 319, 334, 334, 246, 305, 354, 548, 206, 195, 405, 306, 235, 501, 318, 389, 416, 289, 200, 509, 328, 203, 433, 385, 298, 220, 619, 388, 292, 391, 230, 271, 547, 271, 253, 369, 299, 295, 532, 616, 292, 225, 411, 246, 199, 598, 191, 188, 456, 310, 196, 637, 367, 302, 204, 284, 195, 138, 350, 237, 216, 368, 248, 260, 606, 353, 311, 299, 341, 219, 591, 551, 265, 217, 632, 355, 186, 586, 354, 357, 647, 401, 259, 630, 488, 222, 590, 607, 449, 363, 575, 327, 494, 524, 336, 600, 455, 314, 184, 324, 303, 217, 540, 516, 336, 255, 331, 262, 188, 533, 285, 232, 368, 298, 319, 604, 501, 474, 289, 555, 247, 165, 493, 262, 215, 399, 372, 332, 527, 426, 456, 457, 352, 263, 463, 457, 314, 235, 539, 308, 245, 625, 430, 386, 542, 261, 310, 463, 335, 201, 257, 282, 242, 161, 549, 406, 240, 344, 236, 209, 502, 318, 208, 346, 314, 313, 573, 524, 376, 262, 565, 262, 207, 469, 332, 207, 430, 342, 216, 548, 392, 403, 249, 378, 273, 185, 500, 282, 184, 425, 267, 360, 568, 379, 318, 394, 371, 207, 566, 466, 248, 162, 410, 263, 193, 620, 354, 382, 446, 376, 247, 570, 435, 248, 182, 499, 324, 197, 604, 324, 335, 510, 287, 192, 481, 367, 219, 432, 352, 287, 531, 602, 365, 284, 424, 313, 232, 598, 301, 260, 509, 355, 328, 620, 441, 468, 373, 437, 302, 190, 493, 251, 197, 404, 262, 244, 524, 389, 381, 455, 360, 237, 412, 487, 244, 200, 505, 322, 227, 531, 376, 407, 442, 334, 277, 613, 396, 243, 631, 636, 261, 208, 501, 360, 282, 620, 423, 203, 644, 525, 218, 597, 307, 544, 480, 568, 508, 298, 562, 240, 530, 459, 227, 198, 587, 291, 209, 515, 347, 168, 70, 124, 42, 17]}, {"id": "cc000000000000000000000000000003", "title": "Grunge Meditations 1", "preset": "rock", "peaks": [124, 225, 220, 194, 308, 360, 242, 216, 200, 219, 305, 251, 208, 193, 164, 377, 353, 378, 400, 409, 427, 438, 291, 291, 295, 228, 205, 192, 190, 183, 143, 152, 165, 161, 147, 132, 128, 125, 118, 103, 89, 95, 373, 400, 306, 294, 298, 238, 205, 186, 203, 191, 156, 119, 114, 114, 106, 82, 90, 61, 66, 63, 60, 325, 265, 242, 227, 156, 161, 144, 154, 179, 179, 166, 170, 159, 148, 167, 280, 253, 258, 212, 213, 195, 168, 148, 136, 126, 299, 276, 261, 219, 209, 197, 301, 272, 300, 309, 229, 282, 247, 259, 242, 188, 287, 284, 298, 253, 203, 126, 124, 131, 133, 153, 155, 203, 191, 215, 197, 184, 186, 185, 130, 115, 121, 310, 301, 310, 298, 278, 234, 339, 366, 332, 278, 243, 225, 200, 211, 207, 211, 198, 212, 225, 210, 414, 481, 508, 548, 488, 472, 430, 418, 358, 328, 297, 291, 262, 273, 236, 351, 305, 327, 316, 275, 241, 281, 329, 327, 312, 286, 413, 320, 322, 325, 265, 314, 313, 262, 280, 251, 376, 246, 250, 242, 258, 275, 287, 345, 371, 248, 202, 219, 191, 215, 222, 222, 202, 196, 211, 215, 187, 178, 214, 150, 149, 150, 120, 148, 301, 302, 269, 251, 227, 497, 347, 355, 253, 211, 195, 195, 198, 197, 191, 214, 221, 200, 200, 160, 242, 236, 256, 231, 209, 191, 159, 174, 167, 162, 125, 125, 104, 125, 286, 300, 333, 228, 219, 216, 179, 191, 208, 192, 201, 181, 358, 298, 256, 263, 286, 499, 395, 386, 374, 373, 316, 344, 360, 345, 325, 397, 352, 378, 329, 299, 261, 255, 252, 261, 289, 294, 298, 294, 285, 279, 265, 220, 191, 196, 195, 190, 178, 178, 162, 157, 155, 192, 181, 144, 165, 177, 208, 235, 251, 234, 239, 256, 274, 280, 276, 350, 404, 308, 320, 259, 255, 202, 203, 216, 248, 247, 241, 229, 221, 221, 231, 218, 307, 267, 242, 221, 197, 178, 152, 122, 117, 116, 111, 301, 232, 206, 188, 151, 181, 226, 198, 204, 226, 185, 232, 224, 210, 225, 208, 408, 390, 365, 360, 364, 417, 389, 315, 302, 288, 265, 282, 297, 289, 305, 310, 288, 304, 276, 271, 297, 281, 285, 344, 283, 226, 171, 114, 69, 31]}],titles:[["Alba Sola", "Rivage"], ["Nør", "Phase"], ["Lila June", "Orbite"], ["Soline", "Sillage"], ["Lys Ardent", "Brume"], ["Ocre Club", "Transit"], ["Aube privée", "Cobalt"], ["Les Arches", "Oasis"], ["Ilia Vos", "Prisme"], ["Nuit polaire", "Échos"], ["Alba Sola", "Les Dunes"], ["Nør", "Signal"], ["Lila June", "Éclipse"], ["Soline", "Céleste"], ["Lys Ardent", "Ailleurs"], ["Ocre Club", "Cassis"], ["Aube privée", "Vertige"], ["Les Arches", "Horizon"], ["Ilia Vos", "Parallèle"], ["Nuit polaire", "Aurore"], ["Alba Sola", "Marées"], ["Nør", "Relief"], ["Lila June", "Satellite"], ["Soline", "Céramique"], ["Lys Ardent", "Miroirs"], ["Ocre Club", "Studio 06"], ["Aube privée", "Minuit"], ["Les Arches", "Estuaire"], ["Ilia Vos", "Lointain"], ["Nuit polaire", "Boréale"]],state,prefs,route:fn=>routes.push(fn),
  reset(){
   ;(root||D).resetting=true
   for(const k of Object.keys(storage))if(k.startsWith(key))storage.removeItem(k)
   parent.location.replace(base)
  },
  media(id){
   const sample=D.samples.find(s=>s.id===id)
   return sample?.localURL||base+'media/'+(sample?sample.preset+'.opus':'clock.wav')
  }
 }
 const unavailable=()=>{
  const doc=parent.document
  let note=doc.getElementById('demoNotice')
  if(!note){
   note=doc.createElement('div')
   note.id='demoNotice'
   note.setAttribute('role','status')
   note.style.cssText='position:fixed;top:15%;left:50%;transform:translateX(-50%);background:#173627;color:white;z-index:99999;padding:14px 18px;border-radius:12px;max-width:90vw'
   doc.body.append(note)
  }
  note.textContent='Cette action est indisponible dans la démo.'
  clearTimeout(note.timer)
  note.timer=setTimeout(()=>note.remove(),2600)
 }
 D.unavailable=unavailable
 const native=window.fetch.bind(window)
 window.fetch=async (input,opts={})=>{
  const u=new URL(input.url||input,location.href)
  if(u.origin!==location.origin)return new Response(null,{status:403})
  if(/^\/demo\/media\/(?:clock\.wav|(?:acoustic|electro|rock)\.opus)$/.test(u.pathname))return native(u.href,{credentials:'omit',redirect:'error'})
  let path=u.pathname
  if(path.startsWith(base))path=path.slice(base.length-1).replace(/\/$/,'')||'/'
  const method=(opts.method||input.method||'GET').toUpperCase()
  let body=opts.body||{}
  if(typeof body==='string')try{body=JSON.parse(body)}catch{body={}}
  if(opts.signal?.aborted)throw opts.signal.reason
  for(const handle of routes){
   const result=await handle(path,method,body,u)
   if(result===undefined)continue
   save()
   return result instanceof Response?result:Response.json(result??{})
  }
  console.debug('DEMO unmapped',method,path)
  if(method!=='GET')unavailable()
  return Response.json({error:'Indisponible dans la démo'},{status:404})
 }
 document.addEventListener('click',e=>{
  const a=e.target.closest('a[href]')
  if(a&&(a.origin!==location.origin||!a.pathname.startsWith(base)&&a.pathname!=='/')){
   e.preventDefault();e.stopImmediatePropagation();unavailable()
  }
 },true)
 const source=Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,'src')
 function audioUrl(src){
  const u=new URL(src,location.href)
  return u.pathname.startsWith('/listen/')?D.media(u.pathname.split('/').pop()):src
 }
 Object.defineProperty(HTMLMediaElement.prototype,'src',{...source,set(value){source.set.call(this,audioUrl(value))}})
 const NativeAudio=window.Audio
 window.Audio=new Proxy(NativeAudio,{construct(target,args){return new target(...args.map(audioUrl))}})
})()
;window.SBDemo.route(path=>path.startsWith('/collection/links/')?{order:[],services:[]}:undefined)

;((D)=>{
 'use strict'
 const genres=['Pop','Jazz','Électronique','Folk','Soul','Rock','Ambient','Funk','Indie','House']
 const openers=['Lumière de juin','Le dernier train','Prisme','Les matins clairs','Rue des lilas','Le grand large',
  'Dérive','Dans tes pas','Ligne de fuite','Rêve éveillé','Chambre bleue','Le goût du sel','Ici et ailleurs',
  'Un autre ciel','La passe','Marcher encore','Pluie fine','La nuit tombe','Après minuit','Reflets',
  'Dernière escale','Marée basse','Les étincelles','Clairière','La belle saison','Parallèles','Le retour',
  'Les jours roses','Vertige','À demain']
 const places=['la jetée','les toits','la ville','le port','les dunes','le lac','la place','le jardin','le pont','la baie']
 const moments=['Aube','Minuit','Soleil','Neige','Brume','Orage','Lune','Silence','Pluie','Ombres']
 const pad=n=>String(n).padStart(2,'0')
 const now=()=>Math.floor(Date.now()/1000)
 const store=()=>D.state.libraryDemo??={revision:1,changes:{},history:[],message:''}
 const referenceTitles=new Map()
 const byFile=new Map()
 const albums=D.albums=D.titles.map(([artist,album],i)=>{
  const id='a'+i,year=String(1984+(i*7+39)%42),genre=genres[i%genres.length]
  const layout=i===4||i===17?[5,4]:[5+i%4]
  const formats=['FLAC','Opus'],files=[],tracks={}
  const count=layout.reduce((sum,n)=>sum+n,0),bits=i%3?16:24,rate=bits===24?96000:44100
  const kbps=i%3?192:256,added=now()-i*86400*6
  let plays=0
  for(let j=0;j<count;j++){
   const disc=j>=layout[0]?2:1,n=disc===1?j+1:j-layout[0]+1
   const title=j===0?openers[i]:j===1?album:moments[(i+j*3)%10]+' sur '+places[(i*3+j)%10]
   const recording=id+'-r'+j,hits=850+(i*179+j*719)%8000
   tracks[recording]={lb:{plays:hits,listeners:Math.round(hits*.64)}}
   plays+=hits
   for(const codec of formats){
    const master=codec==='FLAC',root=master?'archive':'library'
    const fileId=(1+i*100+j*2+Number(!master)).toString(16).padStart(32,'0')
    const label=master&&!i&&!j?'Lumiere de juin':title
    const rel=artist+'/'+album+'/'+(layout.length>1?'CD '+disc+'/':'')+pad(n)+' - '+label+'.'+codec.toLowerCase()
    const bitrate=master?Math.round(rate*bits*2*.00061):kbps
    const file={id:fileId,root,artist,trackArtist:artist,album,genre,genres:[genre],year,originalYear:+year,
     seconds:24,disc,n,discs:layout.length,total:layout[disc-1],codec,recording,channels:2,
     gain:true,rate:master?rate:48000,bits:master?bits:0,kbps:bitrate,stamp:[bitrate*3000,added],flags:[],
     audio:{state:'ok',label:'Concordance audio',score:100},release:'',
     get title(){return D.state.libraryDemo?.changes[fileId]?.title??label},
     get rel(){return D.state.libraryDemo?.changes[fileId]?.rel??rel}}
    files.push(file)
    referenceTitles.set(fileId,title)
    byFile.set(fileId,file)
   }
  }
  for(let k=0;k<files.length;k+=2){
   const master=files[k],copy=files[k+1]
   Object.defineProperty(master,'titleMismatchWith',{enumerable:true,
    get:()=>master.title!==copy.title?copy.id:null})
  }
  const variants=formats.map(codec=>({codec,root:codec==='FLAC'?'archive':'library',count,layout,
   labels:[album],years:[year],issues:[],release:''}))
  return {id,cover:id,artist,album,year,genre,added,files,formats,flac:count,opus:count,mp3:0,
   tracks:count,flags:{},quality:[bits+' bits · '+rate/1000+' kHz'],bitrate:kbps,missingGain:0,genericTitles:0,
   opusBytes:kbps*3000*count,exact:true,audioConfirmed:true,issue:'',version:id,retag:true,retagOpus:true,
   editionInfo:{variants,conflicts:[],incomplete:false,distinctReleases:false},
   community:{rating:3.6+(i*7%14)/10,votes:32+i*7,lb:{plays,listeners:Math.round(plays*.24)},tracks},
   get evidence(){
    const different=files.filter((f,k)=>k%2===0&&f.title!==files[k+1].title).length
    return {state:'ok',ok:count,total:count,titles:count-different,titleMismatches:different,
     titleStyles:0,artist:true,album:true,durations:count,label:'Concordance audio'}
   }}
 })
 const byId=new Map(albums.map(a=>[a.id,a]))
 const tags=f=>({title:[f.title],artist:[f.artist],albumartist:[f.artist],album:[f.album],date:[f.year],
  genre:[f.genre],discnumber:[String(f.disc)],tracknumber:[String(f.n)]})
 const error=(message,status=409)=>new Response(JSON.stringify({error:message}),{
  status,headers:{'Content-Type':'application/json'}})
 function compare(a,online){
  const rows=[]
  for(let k=0;k<a.files.length;k+=2){
   const sources={}
   for(const f of a.files.slice(k,k+2)){
    sources[f.codec]={file:f,values:tags(f),mb:online?{title:[referenceTitles.get(f.id)]}:{}}
   }
   rows.push({pair:true,sources})
  }
  return {key:a.id+'-'+store().revision,name:a.artist+' · '+a.album,rows,
   notes:['Démo · Modifiez un titre à la main ou reprenez celui de l’autre copie. Seule cette session sera modifiée.']}
 }
 function simulate(s,selections){
  s.preview=null
  const items=[],seen=new Set()
  for(const selection of selections||[]){
   const {key,target,fields,skip,source,choices,titles,rename}=selection
   const a=byId.get(key.split('-')[0])
   if(!a||key!==a.id+'-'+s.revision||seen.has(a.id)||!a.formats.includes(target))
    return error('Relancez la comparaison.')
   seen.add(a.id)
   const {rows,name}=compare(a,true)
   for(const [j,{sources}] of rows.entries()){
    if(skip.includes(j))continue
    const f=sources[target].file
    const mode=fields.includes('title')?(choices[j+'/title']??source):'keep'
    let title=f.title
    if(mode==='manual')title=titles[j]?.trim()
    if(mode==='MusicBrainz')title=referenceTitles.get(f.id)
    if(mode==='FLAC'||mode==='Opus')title=sources[mode].file.title
    if(!title||title.length>500)return error('Saisissez un titre de 1 à 500 caractères.')
    const dest=rename?f.rel.slice(0,f.rel.lastIndexOf('/')+1)+pad(f.n)+' - '+
     title.replace(/[\\/]/g,'-')+'.'+f.codec.toLowerCase():f.rel
    if(title===f.title&&dest===f.rel)continue
    items.push({id:f.id,name,n:f.n,disc:f.disc,root:f.root,rel:f.rel,dest,
     before:{title:[f.title]},updates:{title:[title]},titleChange:title===f.title?'':'different'})
   }
  }
  if(!items.length)return error('Aucun changement. Choisissez un autre titre ou une autre source.')
  s.sequence=(s.sequence||0)+1
  const key='demo-'+s.sequence
  s.preview={key,items}
  return {key,items,bytes:items.reduce((sum,r)=>sum+byFile.get(r.id).stamp[0],0)}
 }
 function commit(s,body,restore){
  const record=restore?s.history.find(h=>h.id===body.key&&h.status==='applied'):s.preview
  if(!record||body.confirm!==true||(!restore&&record.key!==body.key))return error('Simulation ou sauvegarde indisponible.')
  const {items}=record
  for(const r of items){
   const f=byFile.get(r.id)
   if(!f||f.title!==(restore?r.updates:r.before).title[0]||f.rel!==(restore?r.dest:r.rel))
    return error('Cette piste a changé depuis la simulation.')
  }
  for(const r of items)s.changes[r.id]={title:(restore?r.before:r.updates).title[0],rel:restore?r.rel:r.dest}
  if(restore)record.status='restored'
  else{
   s.history.unshift({id:body.key,time:now(),status:'applied',items})
   s.history.length=Math.min(10,s.history.length)
  }
  s.message=restore?'Démo · Titres restaurés.':'Démo · Corrections appliquées.'
  s.preview=null
  s.revision++
  return {ok:true}
 }
 D.route((path,method,body,url)=>{
  if(!path.startsWith('/collection')&&!path.startsWith('/corrections/'))return
  const s=store(),id=path.split('/').pop()
  if(method==='GET'){
   if(path==='/collection/state')return {revision:s.revision,message:s.message,busy:false,error:'',
    kbps:192,writeFlac:true,writeOpus:true,community:{version:s.revision,busy:false},jelly:{}}
   if(path==='/collection'||path==='/collection/variants'){
    const locate=url.searchParams.get('locate')
    const tracks=albums.reduce((sum,a)=>sum+a.flac,0)
    return {albums,time:albums[0].added,partial:false,errors:[],count:0,files:2*tracks,
     sources:{archive:tracks,library:0},bitrateLimits:{Opus:128},
     located:locate?albums.find(a=>a.files.some(f=>f.id===locate))?.id:null}
   }
   if(path.startsWith('/collection/album/'))return byId.get(id)??error('Album introuvable.',404)
   if(path.startsWith('/collection/tags/'))return byFile.has(id)?tags(byFile.get(id)):error('Piste introuvable.',404)
   if(path==='/corrections/history')return s.history.map(({items,...job})=>({...job,count:items.length,
    albums:[...new Set(items.map(r=>r.name))]}))
   if(path.startsWith('/corrections/history/'))return s.history.find(h=>h.id===id)??error('Sauvegarde introuvable.',404)
  }
  if(method==='POST'){
   if(path==='/corrections/compare'){
    if(body.artists)return {artists:[]}
    return byId.has(body.id)?compare(byId.get(body.id),body.online):error('Album introuvable.',404)
   }
   if(path==='/corrections/simulate')return simulate(s,body.selections)
   if(path==='/corrections/apply'||path==='/corrections/restore')return commit(s,body,id==='restore')
  }
 })
})(window.SBDemo)

;((D)=>{
 'use strict'
 const featureKeys=['discovery','playlists','metadata','health','organize','imports','multiformat']
 const preset=n=>Object.fromEntries(featureKeys.map((key,i)=>[key,i<n]))
 const presets={listening:preset(2),management:preset(5),full:preset(7)}
 const providers=[
  ['jellyfin','Jellyfin','notifications','/settings?section=integrations#jellyPanel','Synchronisation des écoutes','Listening history sync'],
  ['musicbrainz','MusicBrainz','metadata','/settings?section=metadata','Identification des albums','Album identification'],
  ['acoustid','AcoustID','fingerprints','/settings#acoustid','Empreintes audio','Audio fingerprints'],
  ['listenbrainz','ListenBrainz','favorites','/discovery','Écoutes et recommandations','Listening and recommendations'],
  ['lidarr','Lidarr','import','/traitement','Import des albums','Album import'],
  ['dlna','DLNA','cast','/library','Diffusion locale','Local casting'],
  ['ollama','Ollama','analyze','/settings?section=intelligence','Intelligence musicale','Music intelligence'],
  ['oidc','Authelia','login','/users?section=oidc','Connexion unique','Single sign-on'],
  ['equalizer','Égaliseur','equalizer','/library','Réglages du lecteur','Player settings']
 ]
 const metadataRules={
  META_NAMES:['Artiste, album et titre',['reference','fallback','keep']],
  META_EDITION:['Dates, label et détails de parution',['reference','fallback','keep']],
  META_CREDITS:['Crédits et œuvres',['fallback','reference','keep']],
  META_GENRE:['Genre',['fallback','reference','keep']],
  META_LYRICS:['Paroles et paroles synchronisées',['keep','fallback']],
  META_COVER:['Pochette',['best','keep']],META_VENDOR:['Provenance et publicité',['remove','keep']]
 }
 const defaults={
  DELIVERY_FORMAT:'opus',MP3_KBPS:320,OPUS_KBPS:160,QUICK_CONNECT_LAN:false,FOLDER_LAYOUT:'album',
  STABILITY:180,ACOUSTID_MODE:'fallback',AUTO_PUBLISH:false,CLEAN_INPUT:false,DELETE_ZIP_AFTER_EXTRACT:false,
  MIN_OPUS_KBPS:128,MIN_MP3_KBPS:192,MIN_AAC_KBPS:128,MIN_VORBIS_KBPS:128,MIN_WMA_KBPS:128,
  COMMUNITY_CACHE_DAYS:30,COMMUNITY_AUTO:false,DISCOVERY_AUTO:false,JELLYFIN_MUSIC_PATH:'/data/music',
  DUPLICATES:'ask',TRASH_DAYS:30,JELLYFIN_ENABLED:false,CHARTS_ENABLED:true,THEME:'dark',ACCENT:'green',
  MAINTENANCE_WORKERS:3,MAINTENANCE_AUTO_RESUME:false,
  ...Object.fromEntries(Object.entries(metadataRules).map(([k,[,modes]])=>[k,modes[0]]))
 }
 const choices={
  THEME:['dark','light','auto'],ACCENT:['green','orange','red','blue','violet'],DELIVERY_FORMAT:['opus','mp3'],
  DUPLICATES:['ask','better','keep'],ACOUSTID_MODE:['always','fallback','off'],
  FOLDER_LAYOUT:['album','year','prefix','artist_year','artist_prefix'],
  ...Object.fromEntries(Object.entries(metadataRules).map(([k,[,modes]])=>[k,modes]))
 }
 const now=()=>Math.floor(Date.now()/1000)
 const state=()=>D.state.admin??={
  modules:{...presets.full},switches:Object.fromEntries(providers.map(([key])=>[key,key!=='oidc'])),
  language:{default:'auto',profile:'inherit'},fadeSeconds:0,changes:{},tasks:{},profiles:[],since:now()
 }
 function sync(){
  const s=state()
  Object.assign(window.supraModules??={},s.modules,s.switches)
  if(document.documentElement?.hasAttribute('data-modules-off'))
   document.documentElement.dataset.modulesOff=Object.keys(window.supraModules).filter(k=>!window.supraModules[k]).join(' ')
 }
 sync()
 function appearance(){
  const {THEME,ACCENT}={...defaults,...state().changes}
  if(!document.body)return
  document.body.dataset.defaultTheme=THEME
  document.body.dataset.defaultAccent=ACCENT
  if(typeof window.applyTheme==='function')window.applyTheme()
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',appearance,{once:true})
 else appearance()

 const denied=()=>Response.json({error:'Démo locale · Local demo'},{status:403})
 const bad=()=>Response.json({error:'Choix invalide · Invalid choice'},{status:400})
 const mount=(path,label)=>({path,label,access:'Lecture et écriture',
  permissions:{uid:1000,gid:1000,mode:'0750',readable:true,writable:true,readonly:false,acl:false}})
 function volume(gb,percent,mounts){
  const total=gb*1024**3,used=Math.round(total*percent/100)
  return {total,used,percent,reserved:0,available:total-used,mounts}
 }
 D.route((path,method,body,url)=>{
  const s=state(),post=method==='POST'
  const user={id:'demo-camille',username:'Camille',provider:'local',role:'admin',fadeSeconds:s.fadeSeconds}
  const values=()=>({...defaults,...s.changes})
  switch(path){
   case '/auth/session':return {user,csrf:'demo-local',localEnabled:true,oidcEnabled:false}
   case '/auth/logout':return denied()
   case '/api/activity':return {tasks:[],queued:0}
   case '/api/player/fade':
    if(post){
     if(!Number.isInteger(body.fadeSeconds)||body.fadeSeconds<0||body.fadeSeconds>12)return bad()
     s.fadeSeconds=body.fadeSeconds
    }
    return {fadeSeconds:s.fadeSeconds}
   case '/api/player/eq-profiles':
    if(post){
     const {name,bands,intensity,action}=body
     if(typeof name!=='string'||!name.trim()||name.length>64||!['save','remove'].includes(action))return bad()
     if(action==='save'&&(!Array.isArray(bands)||bands.length>32||!bands.every(Number.isFinite)||!Number.isFinite(intensity)))return bad()
     s.profiles=s.profiles.filter(p=>p.name!==name)
     if(action==='save')s.profiles.push({name,bands,intensity})
    }
    return {profiles:s.profiles}
   case '/api/language':
    if(post){
     const langs=['auto','fr','en']
     if(!Object.entries(body).every(([k,v])=>k==='default'?langs.includes(v):k==='profile'&&[...langs,'inherit'].includes(v)))return bad()
     Object.assign(s.language,body)
    }
    return {...s.language,admin:true}
   case '/preferences':
    if(post){
     const edits=Object.entries(body.changes||{})
     if(!edits.every(([k,v])=>Object.hasOwn(defaults,k)&&typeof v===typeof defaults[k]&&
      (typeof v==='string'?(choices[k]?.includes(v)??v===defaults[k]):typeof v==='boolean'||Number.isSafeInteger(v))))return bad()
     Object.assign(s.changes,body.changes)
     appearance()
    }
    return {values:values(),defaults,metadataRules,overrides:Object.keys(s.changes),target:'direct',inbox:true,
     archive:true,library:true,trash:[],jelly:false,localOrigin:null,transport:{https:url.protocol==='https:',proxy:'unset'}}
   case '/admin/operating-profile':{
    if(post){
     if(!featureKeys.every(k=>typeof body.modules?.[k]==='boolean'))return bad()
     s.modules=Object.fromEntries(featureKeys.map(k=>[k,body.modules[k]]))
     sync()
    }
    const profile=Object.keys(presets).find(p=>featureKeys.every(k=>presets[p][k]===s.modules[k]))||'custom'
    return {profile,modules:s.modules,presets}
   }
   case '/admin/integrations':
    return {switches:s.switches,modules:providers.map(([id,name,capability,href,fr,en])=>({
     id,name,href,origin:'builtin',capabilities:[capability],description:{fr,en},
     status:!s.switches[id]?'disabled':id==='equalizer'?'active':'available'
    }))}
   case '/admin/integrations/toggle':{
    const {id,enabled,confirmed}=body
    if(!post||!Object.hasOwn(s.switches,id)||typeof enabled!=='boolean'||confirmed!==true)return bad()
    if(id==='oidc')return denied()
    s.switches[id]=enabled
    sync()
    return {id,enabled}
   }
   case '/admin/users':return post?denied():{users:[{...user,enabled:true,linked:false,lastLogin:s.since}]}
   case '/admin/oidc':return post?denied():{enabled:false,secretConfigured:false}
   case '/admin/service-access':return post?denied():{secure:false,grants:[],pending:[]}
   case '/admin/jellyfin':return post?denied():{url:'',users:{},hasKey:false}
   case '/admin/extensions':return post?denied():{extensions:[],detected:[]}
   case '/admin/ollama':return post?denied():{enabled:false,url:'',model:''}
   case '/admin/ollama/compare':return post?denied():{active:null,history:[]}
   case '/admin/delivery':{
    const v=values(),format=v.DELIVERY_FORMAT
    return post?denied():{profile:{format,kbps:format==='mp3'?v.MP3_KBPS:v.OPUS_KBPS},running:false,history:[],message:'Démo'}
   }
   case '/api/storage':
    return {account:{uid:1000,gid:1000,groups:[]},measured:now(),indexedAt:s.since,unavailable:[],volumes:[
     volume(64,24,[mount('/state','SupraBox'),mount('/inbox','Import')]),
     volume(512,68,[mount('/archive','Archives FLAC'),mount('/library','Bibliothèque')])
    ]}
   case '/admin/recovery':return {tools:false,state:true,volumes:{state:true,inbox:true,archive:true,library:true}}
   case '/admin/schedule':
    if(post){
     const {name,enabled,interval,first}=body
     if(!['index','health','audio'].includes(name)||typeof enabled!=='boolean'||!Number.isInteger(interval)||!Number.isInteger(first))return bad()
     s.tasks[name]={enabled,interval,first,next:first,status:'waiting'}
    }
    return {tasks:s.tasks,indexed:true,running:false}
   case '/api/performance':
    return {version:'demo',uptime:now()-s.since,count:0,limit:1000,median:0,p95:0,p99:0,slow:0,errors:0,
     points:[],caches:[],routes:[],retags:[],background:{},threshold:500,window:900}
  }
 })
})(window.SBDemo)

;;((D)=>{
 'use strict'
 const day=86400, now=()=>Math.floor(Date.now()/1000)
 const date=days=>new Date((now()-days*day)*1000).toISOString()
 const genres=['Pop','Électro','Jazz','Indie rock','Soul','Folk','Hip-hop','Ambient']
 const unique=items=>[...new Set(items)]
 const rotate=(a,n)=>a.length?a.slice(n%a.length).concat(a.slice(0,n%a.length)):[]
 const moods=[
  ['Dans tes favoris','Tes coups de cœur et leurs voisins',t=>true],
  ['Réveil en douceur','Des textures légères pour commencer la journée',t=>t.energy<40],
  ['En mouvement','Un tempo soutenu pour garder le rythme',t=>t.bpm>=118&&t.energy>=50],
  ['Après minuit','Rythmes lents et basses profondes',t=>t.bpm<106],
  ['Fenêtre ouverte','Une traversée à mi-tempo',t=>t.bpm>=95&&t.bpm<125],
  ['Plein soleil','Des morceaux lumineux et énergiques',t=>t.energy>=65],
  ['Concentration','Une pulsation régulière et discrète',t=>t.energy<52&&t.bpm<120],
  ['Face B','Au-delà des premières pistes',t=>t.n>1]
 ]
 function catalog(){
  const tracks=[],byFile=new Map()
  D.albums.forEach((a,i)=>{
   const groups=new Map()
   for(const f of a.files){
    const key=[f.disc||1,f.n,f.title].join('/')
    if(!groups.has(key))groups.set(key,[])
    groups.get(key).push(f)
   }
   let j=0
   for(const variants of groups.values()){
    const files=variants.map(({id,codec,seconds,root,disc,n,title})=>({id,codec,seconds,root,disc,n,title}))
    const f=files.find(v=>v.codec==='FLAC')||files[0]
    const bpm=66+(37*i+17*j+3*i*j)%100,energy=9+(i*19+31*j+i*j)%88
    const t={fileId:f.id,files,codec:f.codec,cover:a.cover,albumId:a.id,album:a.album,
     artist:a.artist,title:f.title,durationMs:f.seconds*1000,n:f.n||j+1,genre:String(a.genre||genres[i%genres.length]),
     bpm,energy,x:(bpm-66)/99,y:(energy-9)/87}
    tracks.push(t)
    for(const v of files)byFile.set(v.id,t)
    j++
   }
  })
  tracks.sort((a,b)=>a.n-b.n)
  return {tracks,byFile}
 }
 function initial(tracks){
  const events=Array.from({length:64},(_,i)=>{
   const t=tracks[(i*7+Math.floor(i/5))%(i<8?tracks.length:Math.min(23,tracks.length))]
   const skip=i%9===8
   return {fileId:t.fileId,eventId:'demo'+i,startedAt:now()-600-i*8250,
    reason:skip?'skip':'ended',playedMs:skip?4000:t.durationMs,qualified:!skip}
  })
  const saved={drafts:{},dynamic:{},serial:0}
  for(const [index,count] of [[3,10],[2,15],[1,12]]){
   const [name,description,test]=moods[index]
   const ids=tracks.filter(test).slice(0,count).map(t=>t.fileId)
   if(!ids.length)continue
   const draftId=newId(saved)
   saved.drafts[draftId]={draftId,revision:1,name,title:name,description,profileIds:['local'],
    pinned:[],excluded:[],examples:[],count:ids.length,ids}
   if(index===2)saved.dynamic[draftId]={days:7,next:now()+7*day,rate:30,recent:0,count:ids.length,status:'Démo locale'}
  }
  return {events,history:true,likes:tracks.slice(0,24).filter((_,i)=>i%3===1).map(t=>t.fileId),
   pref:{},ignored:{},level:55,...saved,preview:null,weekly:{},auto:true}
 }
 const albumCover=a=>'/demo/art.svg#'+encodeURIComponent(a.cover)
 function insights(path,params,tracks){
  if(path.endsWith('/tempo'))return {total:tracks.length,points:tracks.map(t=>({
   album:t.albumId,artist:t.artist,title:t.title,bpm:t.bpm,energy:t.energy,x:t.x,y:t.y
  }))}
  const buckets={genres:new Map(),decades:new Map(),formats:new Map(),resolutions:new Map(),bitrates:new Map()}
  function add(key,label,id){
   const map=buckets[key]
   if(!map.has(label))map.set(label,[])
   map.get(label).push(id)
  }
  D.albums.forEach((a,i)=>add('decades',Math.floor((parseInt(a.year)||1990+i)/10)*10+'s',a.id))
  const c={time:now(),albums:D.albums.length,artists:unique(D.albums.map(a=>a.artist)).length,
   tracks:tracks.length,files:0,flacBytes:0,opusBytes:0,pairedFlacBytes:0,pairedOpusBytes:0,health:98}
  for(const t of tracks){
   add('genres',String(t.genre),t.albumId)
   const pair=['FLAC','Opus'].every(codec=>t.files.some(f=>f.codec===codec))
   for(const f of t.files){
    c.files++
    add('formats',f.codec,t.albumId)
    const flac=f.codec==='FLAC'
    if(!flac&&f.codec!=='Opus')continue
    const rate=t.bpm%4===0
    add(flac?'resolutions':'bitrates',flac?(rate?'24 bits · 96 kHz':'16 bits · 44,1 kHz'):(rate?'192 kb/s':'128 kb/s'),t.albumId)
    const bytes=f.seconds*(flac?(rate?242000:105000):(rate?24000:16000))
    c[flac?'flacBytes':'opusBytes']+=bytes
    if(pair)c[flac?'pairedFlacBytes':'pairedOpusBytes']+=bytes
   }
  }
  if(path.endsWith('/albums'))return unique(buckets[params.get('insight')]?.get?.(params.get('label'))||[])
  const breakdowns={}
  for(const [key,map] of Object.entries(buckets))breakdowns[key]=Array.from(map,([label,ids])=>({label,count:ids.length}))
  const series=[90,70,55,43,33,28,25,22,18,14,12,8,7,5,2].map((days,i)=>{
   const point={time:c.time-days*day,health:85+i%5+Math.floor(i/2)}
   for(const key of ['albums','artists','files','tracks','flacBytes','opusBytes'])point[key]=Math.round(c[key]*(.36+i*.043))
   return point
  })
  return {current:c,series,breakdowns,storage:[{root:'Musique',used:c.flacBytes+c.opusBytes,total:8*1024**3}]}
 }
 function history(s,byFile){
  return s.history?s.events.flatMap(e=>{
   const t=byFile.get(e.fileId)
   return t?[{...e,artist:t.artist,album:t.album,albumId:t.albumId,title:t.title,genre:t.genre,durationMs:t.durationMs}]:[]
  }):[]
 }
 function top(events,label){
  const counts=new Map()
  for(const e of events)counts.set(label(e),(counts.get(label(e))||0)+1)
  return [...counts].sort((a,b)=>b[1]-a[1]).slice(0,10)
 }
 function listens(path,method,b,s,byFile){
  if(path==='/favorites'){
   const favorites={}
   for(const id of b.ids||[]){
    const t=byFile.get(id)
    if(!t)continue
    if(typeof b.liked==='boolean'){
     s.likes=s.likes.filter(x=>x!==t.fileId)
     if(b.liked)s.likes.unshift(t.fileId)
    }
    const group=t.files.map(f=>f.id)
    for(const x of group)favorites[x]={group,liked:s.likes.includes(t.fileId),status:'local'}
   }
   return {favorites,tracks:method==='GET'?s.likes.map(id=>byFile.get(id)).filter(Boolean):[]}
  }
  if(path==='/consent'&&b.service==='history')s.history=!!b.enabled
  if(path==='/clear'&&b.confirm)s.events=[]
  if(path==='/flush')return {more:false,sent:0}
  if(!path&&method==='POST'){
   const t=byFile.get(b.id)
   if(s.history&&t&&b.eventId&&['ended','skip','stop'].includes(b.reason)&&!s.events.some(e=>e.eventId===b.eventId)){
    const playedMs=Math.min(t.durationMs,Math.max(0,Number(b.playedMs)||0))
    // Demo excerpts run for 24 seconds. Credit completed excerpts on the demo rail.
    s.events.unshift({fileId:t.fileId,eventId:b.eventId,reason:b.reason,startedAt:now()-Math.floor(playedMs/1000),
     playedMs,qualified:b.reason==='ended'&&playedMs>=t.durationMs/2})
    s.events.length=Math.min(250,s.events.length)
   }
   return {ok:true}
  }
  const events=history(s,byFile),plays=events.filter(e=>e.qualified)
  const rank=fn=>top(plays,fn).map(([name,plays])=>({name,plays}))
  return {enabled:{history:s.history},links:{jellyfin:{},lastfm:{}},live:false,outbox:{},events,
   stats:{plays:plays.length,playedMs:events.reduce((sum,e)=>sum+e.playedMs,0),
    artists:rank(e=>e.artist),albums:rank(e=>e.artist+' · '+e.album),genres:rank(e=>e.genre)}}
 }
 function discover(path,params,b,s,byFile){
  const artists=Object.fromEntries(D.albums.map(a=>[a.id,a.artist]))
  const friday=(new Date().getUTCDay()+2)%7
  // ISO week is determined by the Thursday of the chart week.
  const weeks=[0,7,14].map(offset=>{
   const d=new Date(date(friday+offset))
   d.setUTCDate(d.getUTCDate()-1)
   const year=d.getUTCFullYear()
   return year+'-W'+String(Math.ceil((d-Date.UTC(year,0,1))/86400000/7)).padStart(2,'0')
  })
  if(path==='/discover/state')return {artists,indexed:D.albums.length,auto:s.auto,busy:false,weeks,
   sources:[{id:'fr',name:'Scène française',country:'FR',weeks},{id:'world',name:'Panorama',country:'Monde',weeks}]}
  if(path==='/discover'){
   if(b.action==='level')s.level=b.value
   if(b.action==='auto')s.auto=b.enabled
   if(b.action==='ignore')s.ignored[b.key]=b.enabled
   if(b.action==='mark')s.pref[b.key]=b.value
   return {ok:true}
  }
  if(path==='/discover/sync')return {ok:true}
  const played=history(s,byFile).filter(e=>e.qualified)
  const favorites=s.likes.map(id=>byFile.get(id)).filter(Boolean)
  const familiar=new Set([...played,...favorites].map(t=>t.artist))
  const releases=D.albums.flatMap((a,i)=>[false,true].map(missing=>{
   const mark=a.id+(missing?'-extra':''),pref=s.pref[mark]
   const title=a.album+(missing?[' · Sessions',' · Nocturnes',' · Hors saison',' · En studio'][i%4]:'')
   const score=48+(i*11)%27+(familiar.has(a.artist)?13:0)+(pref==='favorite'?20:0)
   return {title,artist:a.artist,artistKey:a.id,mark,pref,ignore:s.ignored[a.id],known:1,kind:'Album',
    cover:albumCover(a),date:date(missing?(i%9===8?-i:i*2+1):300+i*45).slice(0,10),
    local:missing?[]:[{id:a.id,formats:unique(a.files.map(f=>f.codec))}],
    plays:missing?450+i*211:12400+i*1047,rating:3.7+(i%12)/10,votes:18+i*3,
    affinity:Math.min(99,score),why:pref==='favorite'?'Favori':familiar.has(a.artist)?'Artiste écouté ou favori':'Artiste familier',
    search:'https://music.amazon.fr/search/'+encodeURIComponent(a.artist+' '+title)}
  }))
  const source=params.get('source')
  if(path==='/discover/list'){
   if(!source)return releases.filter(r=>!params.get('artist')||params.get('artist')===r.artistKey)
   const pool=releases.filter((r,i)=>Math.floor(i/2)%2===(source==='fr'?0:1))
   return rotate(pool,Math.max(0,weeks.indexOf(params.get('week')))*5).map((r,i)=>{
    const rank=i+1,previous=i%6===0?null:i%2?Math.min(pool.length,rank+4):rank-1
    return {...r,rank,previous,new:!previous,best:Math.min(previous||rank,rank)}
   })
  }
  const visible=releases.filter(r=>!r.ignore&&r.pref!=='ignored')
  const fresh=visible.filter(r=>!r.local.length&&r.date<=date(0).slice(0,10)).sort((a,b)=>b.affinity-a.affinity)
  const recent=played.slice(0,6).map(t=>({...t,last:new Date(t.startedAt*1000).toISOString()}))
  const artistsTop=top(played,t=>t.artist)
  const stats={total:played.length,recent,artists:artistsTop,genres:top(played,t=>t.genre),favorites,
   listens:Object.fromEntries(artistsTop),updated:played.length?now():0}
  return {profiles:{local:'Bibliothèque locale'},...stats,updated:0,stats,level:s.level,similar:[],friday:date(friday).slice(0,10),
   releases:fresh.slice(0,6),shelves:{friday:rotate(visible.filter(r=>r.local.length),Math.floor(s.level/10)).slice(0,8),
    new:fresh.slice(0,7),gems:fresh.slice(7,14),saved:visible.filter(r=>['later','favorite'].includes(r.pref)),
    ignored:releases.filter(r=>r.ignore||r.pref==='ignored')}}
 }
 function inZone(t,z){
  return !z||t.x>=z.x0&&t.x<=z.x1&&t.y>=z.y0&&t.y<=z.y1
 }
 function ranked(tracks,s,byFile,b){
  const seed=byFile.get(b.fileId)||tracks.find(t=>t.artist===b.artist)
  const liked=new Set(s.likes)
  const recent=history(s,byFile).slice(0,15)
  const score=t=>seed?(t.genre===seed.genre?40:0)+(t.artist===seed.artist?16:0)-Math.abs(seed.bpm-t.bpm)-Math.abs(seed.energy-t.energy)/2:
   (liked.has(t.fileId)?25:0)+(recent.some(e=>e.genre===t.genre&&e.qualified)?10:0)-(recent.some(e=>e.fileId===t.fileId)?20:0)
  return tracks.filter(t=>inZone(t,b.zone)).map(t=>({t,score:score(t)})).sort((a,b)=>b.score-a.score).map(row=>row.t)
 }
 function explain(t,s){
  return {...t,reasons:[s.likes.includes(t.fileId)?'Favori':String(t.genre),t.bpm+' BPM · '+t.energy+'/100']}
 }
 function radio(b,s,tracks,byFile){
  const seen=new Set((b.seen||[]).map(id=>byFile.get(id)?.fileId||id))
  if(byFile.has(b.fileId))seen.add(byFile.get(b.fileId).fileId)
  const pool=ranked(tracks,s,byFile,b).filter(t=>!seen.has(t.fileId))
  const batch=pool.slice(0,Math.min(15,b.count||15))
  return {tracks:batch.map(t=>explain(t,s)),seen:[...seen,...batch.map(t=>t.fileId)].slice(-500),exhausted:pool.length===batch.length}
 }
 const newId=s=>(++s.serial).toString(16).padStart(32,'0')
 function playlists(path,b,s,tracks,byFile){
  const expand=d=>({...d,tracks:d.ids.map(id=>byFile.get(id)).filter(Boolean).map(t=>explain(t,s)),warnings:[]})
  const suggestions=moods.map(([name,description,test])=>({name,description,count:tracks.filter(test).length})).filter(m=>m.count)
  if(path==='/home'||path==='/suggestions')return {suggestions,profileId:'local',pending:false}
  if(path==='/session'||path==='/session/logout')return {connected:false,available:false}
  if(path==='/notes'){
   const q=String(b.query||'').trim().toLowerCase()
   const found=tracks.filter(t=>(t.title+' '+t.artist+' '+t.album).toLowerCase().includes(q))
   return {tracks:found.slice(0,20),total:found.length}
  }
  if(!path)return {profiles:[{id:'local',name:'Bibliothèque locale'}],singleProfile:true,adaptive:true,
   intentions:[],localOnly:true,aiEnabled:false,notesEnabled:false,weekly:s.weekly,dynamic:s.dynamic,
   drafts:Object.values(s.drafts).reverse().map(expand)}
  const saved=s.drafts[b.draftId]
  const prior=s.preview?.draftId===b.draftId&&s.preview?.revision===b.revision?s.preview:saved
  if(path==='/save'&&prior){
   s.drafts[b.draftId]=prior
   delete s.dynamic[b.draftId]
   return {ok:true}
  }
  if(path==='/label'&&prior){
   s.preview={...prior,title:b.title,description:b.description,revision:prior.revision+1}
   return expand(s.preview)
  }
  if(path==='/weekly'&&saved){
   if(b.check)return {}
   if(b.enabled)s.weekly[b.draftId]={discovery:b.discovery}
   else delete s.weekly[b.draftId]
   return {ok:true}
  }
  if(path==='/dynamic'&&saved){
   if(b.action==='disable')delete s.dynamic[b.draftId]
   if(b.action==='configure'){
    s.dynamic[b.draftId]={days:b.days,next:now()+day*b.days,rate:b.rate,recent:b.recent,count:b.count,status:'Démo locale'}
    delete s.weekly[b.draftId]
   }
   if(b.action!=='now')return {ok:true}
  }
  if(!['/zone','/preview','/renew','/dynamic'].includes(path))return
  const zone=b.zone||prior?.zone,name=b.name||prior?.name||'Zone musicale'
  const mood=moods.find(m=>m[0]===name)
  const count=b.count||prior?.count||100,pinned=b.pinned||prior?.pinned||[],excluded=b.excluded||prior?.excluded||[]
  const examples=b.examples||prior?.examples||[]
  let pool=ranked(tracks,s,byFile,{zone,fileId:examples[0]}).filter(t=>(!mood||mood[2](t))&&!excluded.includes(t.fileId))
  const renew=path==='/renew'||path==='/dynamic'
  if(renew)pool=rotate(pool,Math.round(count*(b.discovery??s.dynamic[b.draftId]?.rate??50)/100))
  const allowed=new Set(pool.map(t=>t.fileId))
  const ids=unique([...(b.order||[]),...pinned,...pool.map(t=>t.fileId)]).filter(id=>allowed.has(id)).slice(0,count)
  if(!ids.length&&path==='/zone')return Response.json({error:'Zone vide'},{status:422})
  const draftId=b.draftId||newId(s)
  const draft={draftId,revision:(prior?.revision||0)+1,name,title:b.title||prior?.title,
   description:b.description??prior?.description??mood?.[1],profileIds:['local'],zone,pinned,excluded,examples,count:zone?ids.length:count,ids}
  if(renew&&prior){
   const kept=ids.filter(id=>prior.ids.includes(id)).length
   draft.rotation={kept,added:ids.length-kept,removed:prior.ids.length-kept}
  }
  if(path==='/zone'||path==='/dynamic')s.drafts[draftId]=draft
  else s.preview=draft
  return expand(draft)
 }
 function shared(path,b,s,byFile){
  const memberId='d'.repeat(64)
  s.lists??=[{id:newId(s),revision:1,name:'Les favoris du salon',role:'owner',members:[],ids:s.likes.slice(),pendingIds:[]}]
  if(b.action==='create'){
   const list={id:newId(s),revision:1,name:b.name,role:'owner',family:b.family,members:[],ids:[],pendingIds:[]}
   s.lists.push(list)
   return {id:list.id}
  }
  if(path==='/shared'&&!b.action)return {memberId,lists:s.lists}
  const list=s.lists.find(l=>l.id===(b.id||path.split('/').pop()))
  if(!list)return Response.json({error:'Liste inconnue'},{status:404})
  const t=byFile.get(b.fileId)
  if(b.action==='delete')s.lists=s.lists.filter(l=>l!==list)
  if(b.action==='invite'||b.action==='revoke'){
   list.members=list.members.filter(m=>m.memberId!==b.memberId)
   if(b.action==='invite')list.members.push({memberId:b.memberId,role:b.role})
  }
  if(t){
   const id=t.fileId
   if(b.action==='add'&&!list.ids.includes(id)&&!list.pendingIds.includes(id)){
    if(list.family)list.pendingIds.push(id)
    else list.ids.push(id)
   }
   if(b.action==='approve'&&b.confirm&&list.pendingIds.includes(id)){
    if(t.energy>70)return Response.json({error:'Énergie trop élevée'},{status:409})
    list.ids.push(id)
    list.pendingIds=list.pendingIds.filter(x=>x!==id)
   }
   if(b.action==='remove'){
    list.ids=list.ids.filter(x=>x!==id)
    list.pendingIds=list.pendingIds.filter(x=>x!==id)
   }
  }
  if(b.action)list.revision++
  const expand=ids=>ids.map(id=>byFile.get(id)).filter(Boolean)
  return {...list,tracks:expand(list.ids),proposals:expand(list.pendingIds),unavailable:[]}
 }
 D.route((path,method,body,url)=>{
  if(!/^\/(collection\/insights|discover|api\/(listens|playlists|music))(\/|$)/.test(path))return
  if(path==='/api/playlists/resume')return
  const {tracks,byFile}=catalog()
  if(!tracks.length)return
  const s=(D.state.discovery??=initial(tracks))
  const b=body||{}
  if(path.startsWith('/collection/insights'))return insights(path,url.searchParams,tracks)
  if(path.startsWith('/api/listens'))return listens(path.slice('/api/listens'.length),method,b,s,byFile)
  if(path.startsWith('/discover'))return discover(path,url.searchParams,b,s,byFile)
  if(path==='/api/music/radio'||path==='/api/music/recommendations')return radio(b,s,tracks,byFile)
  if(path.startsWith('/api/playlists')){
   const sub=path.slice('/api/playlists'.length)
   if(sub.startsWith('/shared'))return shared(sub,b,s,byFile)
   return playlists(sub,b,s,tracks,byFile)
  }
 })
})(window.SBDemo)

;((D)=>{
 'use strict'
 const seconds=()=>Math.floor(Date.now()/1000)
 const conflict=()=>Response.json({error:'Simulation périmée. Actualise la page.'},{status:409})
 const album=id=>D.albums.find(a=>a.id===id)
 const tracks=a=>{
  const opus=a.files.filter(f=>f.codec==='Opus')
  return opus.length?opus:a.files.filter(f=>f.codec==='FLAC')
 }
 const release=a=>'00000000-0000-4000-8000-'+String(D.albums.indexOf(a)+1).padStart(12,'0')
 function update(j,status,phase,progress=100){
  Object.assign(j,{status,phase,progress,updated:seconds()})
 }
 function start(j,publish=false){
  update(j,'running',publish?'Publication simulée':'Vérification des pistes',5)
  j.started=Date.now()
  j.publishing=publish
 }
 function advance(j){
  if(j.status!=='running')return
  const p=Math.min(100,5+Math.floor((Date.now()-j.started)/(j.publishing?52:135)))
  if(p===100){
   if(j.publishing)update(j,'done','Publication simulée · source conservée')
   else update(j,'review','Édition à valider',95)
  }else if(p!==j.progress){
   update(j,'running',j.publishing?'Publication simulée':p<25?'Vérification des pistes':p<80?'Encodage Opus · '+p+' %':'Contrôle ReplayGain',p)
  }
 }
 function makeJob(s,status){
  const n=s.next++,a=D.albums[(n+3)%D.albums.length],files=tracks(a)
  const rows=files.map((f,i)=>{
   const output={title:f.title,artist:a.artist,album:a.album,tracknumber:String(f.n),discnumber:String(f.disc),disctotal:String(files.at(-1).disc)}
   return {file:f.title+'.flac',output,source:{...output,title:i?f.title:f.title.toUpperCase()},score:i?100:96,delta:0.2}
  })
  const j={id:(0x586dad+n*123457).toString(16).padEnd(32,'0'),albumId:a.id,album:a.album,artist:a.artist,
   name:a.artist+' - '+a.album+'.zip',count:files.length,titles:files.map(f=>f.title),delivery:'opus',kbps:256,
   plannedPath:a.artist+'/'+a.album,comparison:{score:98.7,criteria:{artist:100,album:100,title:96},rows},
   original:files.length*2580000,encoded:files.length*768000,progress:100,status,updated:seconds()-n*3600,
   phase:({review:'Édition à valider',done:'Publication simulée',ignored:'Source conservée',waiting:'Stabilisation des fichiers'})[status]}
  if(status==='running')start(j)
  if(status==='waiting'){
   j.name=j.name.slice(0,-4)
   j.updated=seconds()
  }
  return j
 }
 function state(){
  if(!D.state.importDemo){
   const s=D.state.importDemo={next:0,history:[],indexed:seconds(),jobs:[]}
   s.jobs=['running','waiting','review','done','done','ignored'].map(k=>makeJob(s,k))
  }
  return D.state.importDemo
 }
 function imports(s,path,method,body){
  if(path==='/api'&&method==='GET'){
   for(const j of s.jobs){
    if(j.status==='waiting'&&seconds()-j.updated>=180)start(j)
    advance(j)
   }
   return {jobs:s.jobs,token:'demo',target:'direct',importsEnabled:true,uploadable:false,zipDelete:false,
    user:{id:'demo',username:'demo',role:'admin'},writable:true,stability:180,now:seconds(),delivery:{format:'opus',kbps:256},
    kbps:256,acoustid:'fallback',auto:false,clean:false,jelly:{enabled:false,pending:0}}
  }
  if(path.startsWith('/import/zip'))return new Response('Dépôt désactivé dans la démo.',{status:403})
  if(path==='/action/scan/all'&&method==='POST'){
   if(s.jobs.length>=100)return new Response('Limite de démonstration atteinte.',{status:409})
   s.jobs.unshift(makeJob(s,'running'))
   return {}
  }
  const m=path.match(/^\/(?:action|import\/decision)\/(\w+)\/([^/]+)$|^\/(?:import\/(editions|mapping)|listen\/(preview))\/([^/]+)$/)
  if(!m)return
  const action=m[1]||m[3]||m[4],j=s.jobs.find(x=>x.id===(m[2]||m[5]))
  if(!j)return conflict()
  const a=album(j.albumId),files=tracks(a)
  if(action==='preview')return files
  if(method!=='POST')return conflict()
  if(action==='editions')return {artist:a.artist,album:a.album,count:j.count,date:'2025',existing:[],
   rows:[{id:release(a),tracks:j.count,date:'2025',format:'Digital Media',country:'FR'}]}
  if(action==='mapping'){
   const rows=files.map(f=>({title:f.title,artist:a.artist,d:f.disc,n:f.n,seconds:f.seconds,total:j.count}))
   if(!body.order)return {rows,sources:rows.map(r=>({...r,file:r.title+'.flac',raw:String(r.n)})),
    version:j.updated,artist:a.artist,album:a.album}
   if(body.version!==j.updated||body.order.length!==rows.length||new Set(body.order).size!==rows.length||
      !body.order.every(i=>Number.isInteger(i)&&rows[i]))return conflict()
   const original=j.comparison.rows.map(r=>r.source)
   body.order.forEach((v,i)=>{j.comparison.rows[i].source=original[v]})
   j.mapping=true
   start(j)
  }else if(action==='publish'&&j.status==='review')start(j,true)
  else if(['retry','compare','choose','start'].includes(action)&&!['done','running'].includes(j.status)){
   if(action==='choose')j.choice=true
   start(j)
  }else if(action==='ignore'&&['review','waiting','error'].includes(j.status))update(j,'ignored','Source conservée')
  else if(action==='removal'&&j.status==='ignored')return {version:j.id,name:j.name,files:1,size:j.original,days:30}
  else if(action==='remove'&&j.status==='ignored')s.jobs.splice(s.jobs.indexOf(j),1)
  else return conflict()
  return {}
 }

 function repair(s,path,body){
  const candidates=s.jobs.filter(j=>j.status==='review')
  if(path==='/repair/options')return {writable:true,jobs:candidates.map(j=>({id:j.id,label:j.name,suggested:j.albumId})),
   albums:D.albums.map(a=>({id:a.id,label:a.artist+' · '+a.album,flac:tracks(a).length,opus:tracks(a).length,editions:[release(a)]}))}
  if(path==='/repair/simulate'){
   const j=candidates.find(j=>j.id===body.job),a=album(body.album)
   if(!j||!a||a.id!==j.albumId)return Response.json({error:'Sélectionne la parution suggérée pour cette source de démonstration.'},{status:409})
   const complete=body.mode==='complete',token=String(++s.next)
   if(complete&&body.release!==release(a))return conflict()
   const rows=tracks(a).map((f,i)=>{
    const selected=body.mode==='replace'||i===0
    return {position:f.disc+'-'+String(f.n).padStart(2,'0'),selected,title:f.title,incoming:f.title,healthy:i!==0,
     reference:'Opus',match:true,seconds:f.seconds,oldSeconds:f.seconds,oldQuality:'16 bits',newQuality:'16 bits',delta:0,
     action:selected?'Ajouter FLAC et Opus':'Conserver'}
   })
   const required=complete?[rows[0].position]:[]
   s.repair={token,id:j.id,required,updated:j.updated}
   return {token,rows,required,canApply:true,release:complete?release(a):null,warnings:['Démo · les originaux resteront inchangés.']}
  }
  if(path==='/repair/apply'){
   const plan=s.repair,j=candidates.find(j=>j.id===plan?.id)
   if(!j||j.updated!==plan.updated||!body.confirm||body.token!==plan.token||JSON.stringify(body.approved)!==JSON.stringify(plan.required))return conflict()
   delete s.repair
   update(j,'done','Réparation simulée · source conservée')
   return {message:'Réparation simulée. Aucun fichier modifié.'}
  }
 }

 const busy=j=>['simulate','apply','restore'].includes(j?.status)
 const applied=j=>j.entries.filter(e=>e.status==='applied').map(e=>e.id)
 function progress(j){
  if(!busy(j))return
  const p=Math.min(1,(Date.now()-j.started)/4200)
  j.cursor=Math.floor(j.entries.length*p)
  for(const e of j.entries.slice(0,j.cursor)){
   if(j.phase==='simulate')e.status='ready'
   else if(j.selection.includes(e.id))e.status=j.phase==='apply'?'applied':'restored'
   else if(e.status==='ready')e.status='unchanged'
  }
  if(p===1)j.status=j.phase==='simulate'?'review':'done'
 }
 function begin(j,phase,selection=[]){
  Object.assign(j,{phase,status:phase,selection,cursor:0,started:Date.now()})
 }
 function batch(s,path,method,b){
  let j=s.batch
  progress(j)
  const history=()=>[j,...s.history].filter(Boolean)
  if(path==='/batch')return {job:j||null,writable:true,kbps:256,free:52e9,workers:2,running:busy(j),jelly:{enabled:false},
   restorableIds:j?.status==='done'?applied(j):[],progress:busy(j)?'Démonstration en cours':'',eta:busy(j)?Math.ceil((4200-Date.now()+j.started)/1000):0}
  if(path==='/batch/history')return history().map(x=>({id:x.id,status:x.status,created:x.created,
   ops:x.options.ops,organize:x.options.organize,applied:applied(x).length,restored:x.entries.filter(e=>e.status==='restored').length}))
  const [, ,action,id]=path.split('/')
  if(method==='GET'){
   const job=history().find(x=>x.id===action)
   if(!job?.entries.some(e=>e.id===id))return conflict()
   const ops=job.options.ops
   return tracks(album(id)).map((f,i)=>{
    const changes={}
    if(ops.includes('gain')||ops.includes('encode'))changes.replaygain_track_gain=['—',(-4.3-i/5).toFixed(2)+' dB']
    if(ops.includes('numbering'))changes.tracknumber=[String(i+1),String(f.n).padStart(2,'0')]
    if(ops.includes('cover'))changes.coverart=['—','Illustration intégrée']
    if(ops.some(k=>['clean','harmonize','musicbrainz'].includes(k)))changes.title=[f.title.toUpperCase(),f.title]
    return {title:f.title,file:f.title+'.opus',source:f.title+'.flac',reason:'Copie de démonstration',
     rate:128,encode:ops.includes('encode'),newrate:256,changes}
   })
  }
  if(action==='simulate'){
   if(j&&!['done','discarded'].includes(j.status)||!b.ids?.length||!b.ids.every(album))return conflict()
   if(j)s.history=[j,...s.history].slice(0,9)
   const entries=b.ids.map(id=>{
    const a=album(id),n=tracks(a).length,move=b.organize
    const moves=move?['archive','library'].filter(root=>[root,'both'].includes(move.scope)).map(root=>({
     root,kind:move.kinds[0],source:a.artist+'/'+a.album,dest:a.artist+'/'+a.album+' (2025)'})):[]
    return {id,artist:a.artist,album:a.album,status:'waiting',eligibility:'eligible',moves,
     changed:b.ops.length?n:moves.length,encoded:b.ops.includes('encode')?n:0,before:n*390000,after:n*768000}
   })
   j=s.batch={id:'lot'+(++s.next),created:seconds(),options:{...b,threshold:b.bitrateLimits?.Opus||160},entries,kbps:256}
   begin(j,'simulate')
   return {}
  }
  if(!j)return conflict()
  if(action==='restore'&&['done','discarded'].includes(j.status)){
   const old=history().find(x=>x.id===b.id)
   if(!old)return conflict()
   const ids=b.ids||applied(old)
   if(!ids.length||!ids.every(id=>applied(old).includes(id)))return conflict()
   s.history=history().filter(x=>x!==old)
   s.batch=old
   begin(old,'restore',ids)
   return {}
  }
  if(j.id!==b.id)return conflict()
  if(action==='pause'&&busy(j))j.status='paused'
  else if(action==='resume'&&j.status==='paused'){
   j.started=Date.now()-4200*j.cursor/j.entries.length
   j.status=j.phase
  }else if(action==='discard'&&j.phase==='simulate'&&!busy(j))j.status='discarded'
  else if(['apply','select'].includes(action)&&j.status==='review'&&Array.isArray(b.ids)&&
          b.ids.every(id=>j.entries.some(e=>e.id===id&&e.status==='ready'))){
   if(action==='apply'){
    if(!b.ids.length)return conflict()
    begin(j,'apply',b.ids)
   }else j.selectedIds=b.ids
  }else return conflict()
  return {}
 }

 function audit(s,key,method,b,url){
  const albums=D.albums
  const a=albums[0],total=albums.reduce((n,x)=>n+tracks(x).length,0)
  const run=s[key]??={time:s.indexed}
  if(method==='POST'){
   if(b.cancel)delete run.started
   else Object.assign(run,{started:Date.now(),next:!!b.deep})
   return {}
  }
  const elapsed=Date.now()-run.started
  if(elapsed>=2600){
   run.deep=run.next
   run.time=seconds()
   delete run.started
  }
  const running=!!run.started
  const base={indexed:s.indexed,running,total,done:running?Math.floor(total*elapsed/2600):total,
   message:running?'Analyse simulée en cours':'Analyse terminée',layout:'year',writable:true,trashDays:30}
  const report={indexed:s.indexed,deep:!!run.deep,time:run.time,albums:albums.length,flagged:1}
  if(key==='gain'){
   const list=url.searchParams.get('flag')==='1'?[a]:albums
   const offset=10*Number(url.searchParams.get('page')||0)
   report.items=list.slice(offset,offset+10).map(x=>({id:x.id,artist:x.artist,album:x.album,notes:x===a?['Gain absent']:[],
    rows:tracks(x).map(f=>({path:f.title+'.opus',invalid:[],header:0,track:{rg:x===a?null:-4.8},album:{rg:-5.2},
      ...(run.deep?{measured:{level:-13.2},proposed:{track:{rg:-4.8,peak:0.94},album:{rg:-5.2,peak:0.96}}}:{})}))}))
   Object.assign(report,{total,verified:run.deep?total:0})
  }else{
   Object.assign(report,{duplicates:0,files:total*2,pairs:[],savings:0,errors:[],
    findings:[{id:a.id,album:a.album,artist:a.artist,issues:['Pochette absente sur la copie Opus'],
     tracks:[{path:tracks(a)[0].title+'.opus',suspicion:null,cover:'Pochette absente',issues:['Gain de piste absent']}]}],
    folders:{layout:'year',blocked:[],names:[],trees:[],empty:[],orphan:[],errors:[],
     moves:[{id:a.id,name:a.album,root:'library',source:a.artist+'/'+a.album,dest:a.artist+'/'+a.album+' (2025)'}]}})
  }
  return {...base,report}
 }

 D.route((path,method,body,url)=>{
  if(!/^\/(?:api$|action\/|import\/|listen\/preview\/|repair\/|batch(?:\/|$)|maintenance\/(?:health|gain)|dependencies$)/.test(path))return
  const s=state()
  if(path==='/dependencies'){
   if(method==='POST')s.checked=seconds()
   return {time:s.checked||s.indexed,busy:false,rows:['FLAC','FFmpeg','Opus'].map(name=>({name,source:'Démo',current:'1.0',candidate:'1.0'}))}
  }
  if(path.startsWith('/batch'))return batch(s,path,method,body)
  if(path==='/maintenance/health/duplicate')return conflict()
  if(path.startsWith('/maintenance/'))return audit(s,path.split('/')[2],method,body,url)
  if(path.startsWith('/repair/'))return repair(s,path,body)
  return imports(s,path,method,body)
 })

 // The production upload hint would otherwise suggest changing container permissions.
 document.addEventListener('DOMContentLoaded',()=>{
  const help=document.getElementById('zipHelp')
  if(!help)return
  document.getElementById('zipInput').disabled=true
  const label=document.querySelector('#zipDrop strong')
  if(label)label.textContent='Exemples de fichiers sans perte'
  const explain=()=>{
   const text='Démo · dépôt désactivé. Actualise la liste pour simuler un nouvel import.'
   if(help.textContent!==text)help.textContent=text
  }
  new MutationObserver(explain).observe(help,{childList:true})
  explain()
 },{once:true})
})(window.SBDemo)

;// The production player owns transport and timing. All catalogue measurements
// here are illustrative, including the waveform. The demo supplies the WAV URL.
((D)=>{
 'use strict'
 const state=()=>D.state.audio??={revision:1,profiles:[],fadeSeconds:0}
 const error=status=>new Response(null,{status})
 const t=(fr,en)=>window.supraT?.(fr,en)??fr
 const variants=(album,file)=>album.files.filter(f=>f.n===file.n&&f.disc===file.disc)
 function find(id){
  for(const [index,album] of D.albums.entries()){
   const file=album.files.find(f=>f.id===id)
   if(file)return {album,index,file}
  }
 }
 function resume(method,body){
  const s=state()
  const action=method==='GET'?'read':body.action
  if(!['save','forget','read','reload'].includes(action))return error(400)
  const write=action==='save'||action==='forget'
  if(write&&body.revision!==s.revision)return error(409)
  const saved=action==='read'?s.checkpoint:action==='forget'?null:body
  if(!saved){
   if(write){delete s.checkpoint;s.revision++}
   return {revision:s.revision,queue:[],positionMs:0}
  }
  if(!Array.isArray(saved.queue)||saved.queue.length>500)return error(400)
  const queue=[],seen=new Set(),ids=[]
  for(const row of saved.queue){
   const {occurrenceId,fileId}=row||{}
   if(typeof occurrenceId!=='string'||!occurrenceId||occurrenceId.length>128||seen.has(occurrenceId))return error(400)
   seen.add(occurrenceId)
   const item=find(fileId)
   if(!item)continue
   ids.push({occurrenceId,fileId})
   const {file,album}=item
   const files=action==='reload'&&!saved.variants?.includes(occurrenceId)?[file]:variants(album,file)
   queue.push({occurrenceId,fileId,title:file.title,artist:album.artist,album:album.album,
    codec:file.codec,durationMs:file.seconds*1000,files})
  }
  const current=queue.find(r=>r.occurrenceId===saved.currentId)
  const positionMs=current&&Number.isSafeInteger(saved.positionMs)?
   Math.max(0,Math.min(current.durationMs-1,saved.positionMs)):0
  const currentId=current?.occurrenceId??null
  if(write){
   s.checkpoint={queue:ids,currentId,positionMs}
   s.revision++
  }
  return {queue,currentId,positionMs,suggestedId:queue[0]?.occurrenceId,
   unavailable:saved.queue.length-queue.length,revision:s.revision}
 }
 function profiles(method,body){
  const s=state()
  if(method==='POST'){
   const name=typeof body.name==='string'?body.name.trim():''
   if(!name||name.length>64||!['save','remove'].includes(body.action))return error(400)
   const next=s.profiles.filter(p=>p.name!==name)
   if(body.action==='save'){
    const {bands,intensity}=body
    if(next.length>=32||!Array.isArray(bands)||bands.length!==10||
       !bands.every(n=>Number.isFinite(n)&&Math.abs(n)<=6)||
       !Number.isInteger(intensity)||intensity<0||intensity>100)return error(400)
    next.push({name,bands:[...bands],intensity})
   }
   s.profiles=next
  }
  return {profiles:s.profiles}
 }
 async function stream(id){
  const url=new URL(await D.media(id),location.href)
  if(!['blob:','data:'].includes(url.protocol)&&url.origin!==location.origin)return error(403)
  const response=await fetch(url.href,{redirect:'error'})
  if(!response.ok)return error(404)
  const data=await response.blob()
  return new Response(data,{headers:{'Content-Type':data.type||'audio/wav','Content-Length':String(data.size)}})
 }
 function signal(file,index,mode){
  if(!['off','track','album'].includes(mode))return error(400)
  const db=mode==='off'?0:mode==='album'?-3-index%5:-2-((index+file.n)%7)
  return {codec:file.codec,rateHz:file.codec==='Opus'?48000:44100,bits:file.codec==='FLAC'?16:null,
   channels:2,requested:mode,effective:mode,requestedDb:db,db,peak:.89,headerDb:0,
   origin:'ReplayGain',reason:t('Simulation de démonstration','Demo simulation')}
 }
 function browsers(body){
  switch(body.action){
   case 'arrive':return {id:'demo',lease:'local'}
   case 'presence':return {peers:[],room:{local:true,active:!!body.version,commands:[]}}
   case 'list':return {outputs:[]}
   case 'leave':case 'close':return {}
   case 'events':return error(204)
   default:return error(403)
  }
 }
 // Restore the transition setting without touching the application account.
 window.addEventListener('supra-ready',()=>{
  if(D.state.audio&&typeof window.supraTransitionSettings==='function'){
   document.dispatchEvent(new CustomEvent('supra-transition-settings',
    {detail:{...window.supraTransitionSettings(),fadeSeconds:state().fadeSeconds}}))
  }
 },{once:true})
 D.route((path,method,body,url)=>{
  if(path==='/api/playlists/resume')return resume(method,body)
  if(path==='/api/player/eq-profiles')return profiles(method,body)
  if(path==='/api/player/fade'){
   if(method==='POST'){
    if(!Number.isInteger(body.fadeSeconds)||body.fadeSeconds<0||body.fadeSeconds>12)return error(400)
    state().fadeSeconds=body.fadeSeconds
   }
   return {fadeSeconds:state().fadeSeconds}
  }
  if(path==='/api/player/browsers')return browsers(body)
  if(path==='/listen/dlna/queue')return method==='GET'?{active:false}:error(403)
  if(path==='/listen/dlna')return body.action==='discover'?{devices:[],diagnostic:t(
   'La démo lit uniquement sur cet appareil.','The demo plays on this device only.')}:error(403)
  if(method!=='GET')return
  const match=path.match(/^\/(?:listen\/(gain|signal|waveform|lyrics|stream|preview)|api\/player\/(eq))\/([^/]+)$/)
  if(!match)return
  const op=match[1]||match[2],id=match[3]
  if(op==='preview')return D.albums[0].files.filter(f=>f.codec==='Opus').slice(0,3)
  const clip=D.samples?.find(s=>s.id===id)
  if(clip){
   if(op==='stream')return stream(id)
   if(op==='waveform')return {peaks:clip.peaks}
   if(op==='eq')return {preset:clip.preset,genre:clip.preset}
   if(op==='signal')return {codec:'Opus',rateHz:48000,channels:2,requested:url.searchParams.get('mode')||'off',effective:'off',db:0,requestedDb:0,headerDb:0,reason:t('Extrait déjà normalisé','Pre-normalized clip')}
   if(op==='gain')return {db:0}
   return error(204)
  }
  const item=find(id)
  if(!item)return error(404)
  const {file,index}=item
  const seed=index*19+file.n
  switch(op){
   case 'stream':return stream(id)
   case 'gain':return {db:signal(file,index,'track').db}
   case 'signal':return signal(file,index,url.searchParams.get('mode')||'off')
   case 'waveform':return {peaks:Array.from({length:384},(_,i)=>
    Math.round(100*(.32+.18*Math.sin(seed+i*.05)+.43*Math.abs(Math.sin(seed+i*.73)))))}
   case 'lyrics':return error(204)
   case 'eq':{
    const preset=['rock','electro','acoustic','pop','metal','rap'][index%6]
    return {preset,genre:preset[0].toUpperCase()+preset.slice(1),energy:55+seed%40,
     bpm:90+seed%65,bass:.38+(seed%24)/100,upper:.09}
   }
  }
 })
})(window.SBDemo)

;((D)=>{
 'use strict'
 if(window!==window.parent||!D)return
 function mount(){
  const screen=document.getElementById('screen')
  if(!screen||!document.getElementById('dock')||document.getElementById('sbDemoBar'))return
  const bar=document.createElement('aside')
  bar.id='sbDemoBar'
  const dialog=document.createElement('dialog')
  dialog.id='sbDemoGuide'
  dialog.setAttribute('aria-labelledby','sbDemoTitle')
  const icon=path=>'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>'
  bar.innerHTML='<a href="/">'+icon('M20 12H4m7-7-7 7 7 7')+'<span></span></a>'+
   '<strong></strong><div><span></span><span></span></div>'+
   '<button type="button" aria-haspopup="dialog">'+icon('M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2.2Q12 12 12 14m0 3h.01')+'<span></span></button>'+
   '<button type="button" aria-haspopup="dialog">'+icon('M3 4v6h6M3 10a9 9 0 1 1 2 8')+'<span></span></button>'
  const [back,help,reset]=bar.querySelectorAll('a,button')
  const [fiction,sound]=bar.querySelectorAll('div span')
  const t=(fr,en)=>document.documentElement.lang.startsWith('en')?en:fr
  function labels(){
   bar.setAttribute('aria-label',t('Mode démo','Demo mode'))
   bar.querySelector('strong').textContent=t('Démo','Demo')
   fiction.textContent=t('Données fictives','Sample data')
   sound.textContent=t('3 extraits audio','3 audio clips')
   for(const [button,label] of [[back,t('Retour au site','Back to site')],[help,t('Guide','Guide')],[reset,t('Réinitialiser','Reset')]]){
    button.querySelector('span').textContent=label
    button.title=label
    button.setAttribute('aria-label',label)
   }
  }
  labels()
  new MutationObserver(labels).observe(document.documentElement,{attributes:true,attributeFilter:['lang']})
  screen.before(bar)
  document.body.append(dialog)
  // Escape belongs to the modal while it is open, even over an expanded queue.
  dialog.addEventListener('keydown',event=>{if(event.key==='Escape')event.stopPropagation()})
  function open(confirm){
   dialog.innerHTML='<h2 id="sbDemoTitle"></h2><p></p><div></div><footer><button type="button" autofocus></button><button type="button"></button></footer>'
   dialog.querySelector('h2').textContent=confirm?t('Réinitialiser la démo ?','Reset the demo?'):t('Premiers pas','Getting started')
   dialog.querySelector('p').textContent=confirm?
    t('Tu retrouveras la collection de départ. Les modifications de cette démo seront perdues.','The original collection will return. Your demo changes will be lost.'):
    t('La bibliothèque fictive reste silencieuse. Utilise ♫ EQ pour écouter trois extraits de 30 secondes.','The sample library is silent. Select ♫ EQ to play three 30-second clips.')
   const [cancel,action]=dialog.querySelectorAll('button')
   cancel.textContent=t('Fermer','Close')
   cancel.onclick=()=>dialog.close()
   const content=dialog.querySelector('div')
   if(confirm){
    cancel.textContent=t('Annuler','Cancel')
    action.textContent=t('Réinitialiser','Reset')
    action.onclick=async()=>{
     action.disabled=true
     try{await D.reset();dialog.close()}
     catch{
      action.disabled=false
      content.setAttribute('role','alert')
      content.textContent=t('Réinitialisation impossible. Réessaie.','Could not reset the demo. Try again.')
     }
    }
   }else{
    const list=document.createElement('ol')
    for(const text of [
     t('Dans Bibliothèque, ouvre un album et lance une piste.','In Library, open an album and play a track.'),
     t('Ajoute un autre titre à la file. Le lecteur reste disponible pendant la navigation.','Add another track to the queue. The player stays available as you browse.'),
     t('Sur la fiche album, active Maintenance pour comparer les métadonnées avant de les modifier.','On the album page, enable Maintenance to compare metadata before editing it.')
    ]){
     const item=document.createElement('li')
     item.textContent=text
     list.append(item)
    }
    content.append(list)
    action.textContent=t('Ouvrir Rivage','Open Rivage')
    action.onclick=()=>{
     dialog.close()
     screen.src='/demo/library/?album=a0&embedded=1'
    }
   }
   dialog.showModal()
  }
  help.onclick=()=>open(false)
  reset.onclick=()=>open(true)
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true})
 else mount()
})(window.SBDemo)

;;((D)=>{
 if(window!==parent)return
 function mount(){
  const bar=document.getElementById('sbDemoBar')
  if(!bar)return
  const picker=document.createElement('dialog')
  picker.id='samplePicker'
  picker.setAttribute('aria-labelledby','sampleTitle')
  const trigger=document.createElement('button')
  trigger.id='sampleOpen'
  trigger.setAttribute('aria-haspopup','dialog')
  trigger.textContent='♫ EQ'
  bar.querySelector('button').before(trigger)
  document.body.append(picker)
  const t=(fr,en)=>document.documentElement.lang.startsWith('en')?en:fr
  const label=()=>trigger.title=t('Tester l’égaliseur avec trois extraits','Test the equalizer with three clips')
  label()
  picker.addEventListener('keydown',e=>e.stopPropagation())
  trigger.onclick=()=>{
   label()
   picker.innerHTML='<header><h2 id="sampleTitle"></h2><button autofocus>×</button></header><p></p><section></section><small></small>'
   picker.querySelector('h2').textContent=t('Tester l’égaliseur','Try the equalizer')
   const close=picker.querySelector('button')
   close.setAttribute('aria-label',t('Fermer','Close'))
   close.onclick=()=>picker.close()
   picker.querySelector('p').textContent=t('Choisis un extrait pour remplacer la file et ouvrir l’égaliseur. Active-le pour comparer le son.','Pick a clip to replace the queue and open the equalizer. Switch it on to compare the sound.')
   picker.querySelector('small').textContent='Kevin MacLeod · FreePD · CC0 1.0 · Opus 128 kb/s'
   const genres=[t('Acoustique','Acoustic'),t('Électro','Electronic'),'Rock']
   D.samples.forEach(({id,preset,title},i)=>{
    const b=document.createElement('button')
    b.dataset.clip=preset
    b.innerHTML='<i aria-hidden="true">▶</i><span><b></b><small></small></span>0:30'
    b.querySelector('b').textContent=genres[i]
    b.querySelector('small').textContent=title
    b.onclick=async()=>{
     if(!window.supraPlay||!window.supraEQ?.state().available){
      picker.querySelector('p').textContent=t('Active l’égaliseur dans les intégrations puis réessaie.','Enable the equalizer in Integrations and try again.')
      return
     }
     const sample=D.samples[i]
     const controls=picker.querySelectorAll('section button')
     controls.forEach(button=>button.disabled=true)
     try{
      if(!sample.localURL){
       const r=await fetch(D.media(id))
       if(!r.ok)throw Error()
       const data=await r.arrayBuffer()
       if(!b.isConnected||!picker.open)return
       sample.localURL=URL.createObjectURL(new Blob([data],{type:'audio/ogg; codecs=opus'}))
      }
     }catch{
      picker.querySelector('p').textContent=t('Extrait indisponible. Réessaie.','Clip unavailable. Try again.')
      return
     }finally{controls.forEach(button=>button.disabled=false)}
     picker.close()
     const file={id,codec:'Opus',seconds:30,rate:48000,channels:2,kbps:128,title,artist:'Kevin MacLeod',album:'FreePD'}
     window.supraPlay([{title,artist:file.artist,album:file.album,files:[file]}])
     const el=id=>document.getElementById(id)
     if(el('panel').hidden)el('expand').click()
     requestAnimationFrame(()=>el('eqOpen').click())
    }
    picker.querySelector('section').append(b)
   })
   picker.showModal()
  }
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true})
 else mount()
})(window.SBDemo)
