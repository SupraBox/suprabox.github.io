;(()=>{
 'use strict'
 function tracks(items,limit){
  if(!Array.isArray(items)||!items.length||items.length>limit)throw new RangeError('Invalid queue size')
  for(let i=0;i<items.length;i++){
   if(!Object.hasOwn(items,i)||items[i]==null)throw new TypeError('Missing track')
  }
 }
 function edit(items,index,verb,arg){
  tracks(items,500)
  function position(n){
   if(!Number.isInteger(n)||n<0||n>=items.length)throw new RangeError('Invalid queue position')
   return n
  }
  position(index)
  const result=items.slice()
  switch(verb){
   case 'shuffle':
    for(let i=result.length-1;i>index+1;i--){
     const j=index+1+Math.floor(Math.random()*(i-index))
     ;[result[i],result[j]]=[result[j],result[i]]
    }
    break
   case 'append':
    tracks(arg,500-items.length)
    result.push(...arg)
    break
   case 'jump':
    index=position(arg)
    break
   case 'previous':
    index=position(index-1)
    break
   case 'next':
    index=position(index+1)
    break
   case 'remove':
    if(position(arg)===index)throw new RangeError('Cannot remove current track')
    result.splice(arg,1)
    if(arg<index)index--
    break
   case 'move': {
    if(!Array.isArray(arg)||arg.length!==2)throw new TypeError('Expected two positions')
    const from=position(arg[0]),to=position(arg[1])
    const [track]=result.splice(from,1)
    result.splice(to,0,track)
    // Track the occurrence, even when several slots reference the same object.
    if(index===from)index=to
    else if(from<index&&index<=to)index--
    else if(to<=index&&index<from)index++
    break
   }
   default: throw new TypeError('Unknown queue operation')
  }
  return {items:result,index}
 }
 window.sessionQueue=Object.freeze({edit})
})()
