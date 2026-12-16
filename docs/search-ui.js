// Icons are decorative. The button's accessible name includes the result type.
function transitIcon(kind) {
  const paths = {
    City:'M3 21V9h7v12m0-17h10v17M1 21h22M6 12v2m8-7v2m3-2v2m-3 3v2m3-2v2',
    Stop:'M8 21h8m-4 0V10M6 3h12v7H6z',
    Bus:'M5 17V6q0-3 3-3h8q3 0 3 3v11zM5 11h14M8 17v3m8-3v3M8 14h1m6 0h1',
    Train:'M6 16V6q0-3 4-3h4q4 0 4 3v10zM6 10h12M7 21l3-5m7 5-3-5M8 19h8',
    Place:'M12 22s8-9 8-14a8 8 0 0 0-16 0c0 5 8 14 8 14z M15 8a3 3 0 1 1-6 0 3 3 0 1 1 6 0'
  };
  const key=paths[kind]?kind:(kind==='Neighborhood'||kind==='Locality'?'Place':kind==='Light rail'||kind==='Metro'?'Train':'Place');
  return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[key]+'"/></svg>';
}

function searchResult(kind, label, action) {
  const button=makeButton('',action,'list-item search-result');
  button.setAttribute('aria-label',kind+' · '+label);
  button.innerHTML=transitIcon(kind);
  const text=document.createElement('span');text.dir='auto';text.textContent=label;
  button.append(text);return button;
}

async function addressLookup(query, signal) {
  const params=new URLSearchParams({q:query,'accept-language':uiLanguage,format:'jsonv2',countrycodes:'il',limit:'5'});
  const response=await fetch('https://nominatim.openstreetmap.org/search?'+params,{signal});
  if(!response.ok)throw Error();
  return response.json();
}
