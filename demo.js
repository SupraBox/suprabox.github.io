const albums=[
 {title:'Rivage',artist:'Alba Sola',track:'À marée haute',before:'A maree haute',length:228,art:'rivage'},
 {title:'Phase',artist:'Nør',track:'Fréquence',before:'Frequence',length:264,art:'phase'},
 {title:'Orbite',artist:'Lila June',track:'Clair de lune',before:'clair De Lune',length:197,art:'orbite'}
]
const $=s=>document.querySelector(s)
const svg=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>'
const cover=a=>'<img alt="" src="assets/'+a.art+'.svg">'
const views=['#catalog','#tags','#listen']
let current=0,position=84,playing=false,timer
const format=n=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0')
const slider=$('.timeline input')
$('#ribbon').innerHTML=Array.from({length:48},(_,i)=>
 '<path d="M0 '+(520+i*4)+' C440 '+(360+i*6)+' 390 '+(780-i*7)+' 732 '+(393+i*4)+' S1180 '+(650-i*16)+' 1470 '+(135+i*7)+'"/>').join('')
$('.albums').innerHTML=albums.map(a=>'<button>'+cover(a)+'<b>'+a.title+'</b><span>'+a.artist+'</span></button>').join('')
$('#queue').innerHTML=albums.map(a=>'<button class="entry">'+cover(a)+'<b>'+a.track+'</b><span>'+format(a.length)+'</span>'+svg('play')+'</button>').join('')
function view(n,focus=false){
 views.forEach((s,i)=>$(s).hidden=n!==i)
 document.querySelectorAll('[data-view]').forEach((el,i)=>{
  el.setAttribute('aria-pressed',String(i===n))
  if(focus&&i===n)el.focus({preventScroll:true})
 })
}
document.querySelectorAll('[data-view]').forEach((el,i)=>el.onclick=()=>view(i))
document.querySelectorAll('[data-start]').forEach(el=>el.onclick=()=>view(Number(el.dataset.start),true))
function tags(){
 const a=albums[current]
 $('#context').textContent=a.artist+' · '+a.title+' / MusicBrainz'
 const diff=(text,other,mark)=>[...text].map((c,i)=>c===other[i]?c:'<'+mark+'>'+c+'</'+mark+'>').join('')
 $('#diff').innerHTML='<span>'+ (a.fixed?'Avant':'Fichier')+'</span><span>'+(a.fixed?'Après':'Proposition')+'</span><b>'+diff(a.before,a.track,'del')+'</b><b>'+diff(a.track,a.before,'ins')+'</b>'
 $('#apply').textContent=a.fixed?'Annuler':'Simuler la correction'
 $('#result').textContent=a.fixed?'Correction simulée':''
}
$('#apply').onclick=()=>{albums[current].fixed=!albums[current].fixed;tags()}
function progress(){
 $('#time').textContent=format(position)
 slider.value=position
 slider.setAttribute('aria-valuetext',format(position)+' sur '+format(albums[current].length))
 $('#elapsed').setAttribute('width',300*position/albums[current].length)
}
function select(i){
 current=(i+albums.length)%albums.length
 const a=albums[current]
 $('#track').textContent=a.track
 $('#artist').textContent=a.artist
 $('#art').src='assets/'+a.art+'.svg'
 $('#duration').textContent=format(a.length)
 slider.max=a.length
 position=0
 const bars=Array.from({length:75},(_,n)=>{
  const h=3+32*Math.abs(Math.sin(n*12.7+current)*Math.cos(n*.22))
  return '<rect x="'+n*4+'" y="'+(20-h/2)+'" width="2.6" height="'+h+'" rx="1.3"/>'
 }).join('')
 $('#signal').innerHTML='<defs><clipPath id="played"><rect id="elapsed" height="40"/></clipPath></defs><g fill="#64746d">'+bars+'</g><g fill="#c6f885" clip-path="url(#played)">'+bars+'</g>'
 for(const list of ['.albums','#queue'])document.querySelectorAll(list+' button').forEach((b,j)=>b.setAttribute('aria-pressed',String(current===j)))
 tags()
 progress()
}
function play(on){
 clearInterval(timer)
 playing=on
 if(on){
  if(position===albums[current].length)position=0
  progress()
  timer=setInterval(()=>{if(++position>=albums[current].length)select(current+1);else progress()},1000)
 }
 $('#toggle').innerHTML=svg(on?'pause':'play')
 $('#toggle').setAttribute('aria-label',on?'Suspendre la simulation':'Lancer la simulation')
}
document.querySelectorAll('.albums button').forEach((b,i)=>b.onclick=()=>select(i))
document.querySelectorAll('.entry').forEach((b,i)=>b.onclick=()=>{select(i);play(true)})
$('#toggle').onclick=()=>play(!playing)
$('#prev').onclick=()=>select(current-1)
$('#forward').onclick=()=>select(current+1)
slider.oninput=()=>{position=Number(slider.value);progress()}
select(0)
position=84
progress()

const profiles=[...document.querySelectorAll('.profiles button')]
const options=[...document.querySelectorAll('.choices input')]
function previewProfile(){
 const match=profiles.find(b=>options.every((o,i)=>o.checked===(i<Number(b.dataset.count))))
 profiles.forEach(b=>b.setAttribute('aria-pressed',String(b===match)))
 document.querySelector('.choices strong').textContent=(match?.querySelector('b').textContent||'Personnalisé')+' · '+options.filter(o=>o.checked).length+'/7'
}
profiles.forEach(b=>b.onclick=()=>{
 options.forEach((o,i)=>o.checked=i<Number(b.dataset.count))
 previewProfile()
})
options.forEach(o=>o.onchange=previewProfile)
previewProfile()
