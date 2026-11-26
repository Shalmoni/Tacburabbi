if (matchMedia('(max-width:730px)').matches) {
const sheet=document.querySelector('aside');
document.addEventListener('focusin',event=>{
  document.body.classList.toggle('searching',event.target.matches('#from,#to'));
});
document.addEventListener('focusout',()=>setTimeout(()=>{
  if(!document.activeElement.matches('#from,#to'))document.body.classList.remove('searching');
},30));
new ResizeObserver(()=>map.invalidateSize({pan:false})).observe(document.querySelector('.map-pane'));
new MutationObserver(()=>{
  if(document.querySelector('#results .journey, #results .departure, #results .error')){
    document.activeElement.blur();
    document.querySelector('#results').scrollIntoView({block:'start'});
  }
}).observe(document.querySelector('#results'),{childList:true});

}
