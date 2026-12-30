(() => {
  const section = document.querySelector('#bridge')
  const scenes = section.querySelectorAll('.bridge-scene')
  const steps = section.querySelectorAll('.bridge-steps button')
  const caption = section.querySelector('.bridge-caption')
  const toggle = section.querySelector('.bridge-toggle')
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  const labels = [
    'Sur le web, lance « À marée haute » d’Alba Sola.',
    'Sur ton téléphone, reprends la lecture à 1:28.',
    'Choisis le Bridge du salon pour transférer la lecture.',
    'Le son passe sur l’ampli, la pochette s’affiche sur la TV.',
    'Commande vocale envisagée avec Home Assistant · « Pause dans le salon »'
  ]
  const wave = Array.from({length:100}, (_,i) => {
    const height = 3 + Math.abs(7*Math.sin(i/9) + 3*Math.cos(i*1.7))
    return 'M'+(1+i*3)+' '+(14-height)+'v'+(height*2)
  }).join('')
  for(const node of section.querySelectorAll('.br-wave')){
    node.innerHTML = '<span></span><svg viewBox="0 0 300 28" preserveAspectRatio="none"><path d="'+wave+'"/><path d="'+wave+'"/></svg>3:48'
  }
  for(const node of section.querySelectorAll('.br-controls')){
    node.innerHTML = ['next','pause','next'].map(id=>'<svg><use href="#'+id+'"/></svg>').join('')
  }
  let elapsed=0, frame, last, visible=false, playing=!reduce.matches
  const duration=4000
  function render(){
    const index=Math.min(scenes.length-1,Math.floor(elapsed/duration))
    const paused=elapsed>=duration*4+1800
    const room=section.querySelector('.br-room')
    const home=section.querySelector('.br-home')
    if(home.classList.contains('paused')!==paused){
      home.classList.toggle('paused',paused)
      room.textContent=paused?'SALON · EN PAUSE':'SALON'
    }
    const seconds=Math.floor(Math.min(elapsed,duration*4+1800)/1000)+84
    const clock='1:'+String(seconds-60).padStart(2,'0')
    if(caption.textContent!==labels[index]){
      scenes.forEach((s,i)=>s.classList.toggle('active',i===index))
      steps.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)))
      caption.textContent=labels[index]
    }
    const bar=scenes[index].querySelector('.br-wave')
    if(bar&&bar.firstChild.textContent!==clock){
      bar.firstChild.textContent=clock
      bar.querySelector('path+path').style.clipPath='inset(0 '+(100-100*seconds/228)+'% 0 0)'
    }
  }
  function tick(now){
    if(last!=null)elapsed+=now-last
    last=now
    render()
    if(elapsed>=duration*scenes.length){playing=false;update()}
    else frame=requestAnimationFrame(tick)
  }
  function update(){
    cancelAnimationFrame(frame)
    last=null
    const active=playing&&visible&&!document.hidden
    section.classList.toggle('playing',active)
    caption.setAttribute('aria-live',playing?'off':'polite')
    toggle.setAttribute('aria-label',playing?'Suspendre l’animation':'Lire l’animation')
    toggle.querySelector('use').setAttribute('href',playing?'#pause':'#play')
    render()
    if(active)frame=requestAnimationFrame(tick)
  }
  steps.forEach((b,i)=>b.onclick=()=>{
    playing=false
    elapsed=i*duration+(i===4?1800:0)
    update()
  })
  toggle.onclick=()=>{
    if(elapsed>=duration*scenes.length)elapsed=0
    playing=!playing
    update()
  }
  reduce.addEventListener('change',()=>{if(reduce.matches){playing=false;update()}})
  document.addEventListener('visibilitychange',update)
  section.querySelector('.bridge-toolbar').hidden=false
  update()
  new IntersectionObserver(([entry])=>{
    visible=entry.intersectionRatio>=.45
    update()
  },{threshold:.45}).observe(section.querySelector('.bridge-stage'))
})()
