if (matchMedia('(max-width:730px)').matches) {
new ResizeObserver(()=>map.invalidateSize({pan:false})).observe(document.querySelector('.map-pane'));
new MutationObserver(()=>{
  if(document.querySelector('#results .journey, #results .departure, #results .error')){
    document.activeElement.blur();
    document.querySelector('#results').scrollIntoView({block:'start'});
  }
}).observe(document.querySelector('#results'),{childList:true});

}
