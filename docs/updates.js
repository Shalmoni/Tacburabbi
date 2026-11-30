// Reopening an idle map picks up a deployment even in a persistent home-screen tab.
let checkingBuild=false;
async function checkDeployment(){
  if(checkingBuild || document.hidden || currentTab!=='map' || mapStop || mapQuery.value || document.querySelector('dialog[open]'))return;
  checkingBuild=true;
  try{
    const response=await fetch('build.json',{cache:'no-store'});
    if(!response.ok)return;
    const {build}=await response.json();
    const url=new URL(location.href);
    if(build && build!==document.documentElement.dataset.build && url.searchParams.get('v')!==build && !document.hidden && currentTab==='map' && !mapStop && !mapQuery.value && !document.querySelector('dialog[open]')){
      url.searchParams.set('v',build);
      location.replace(url);
    }
  }catch{/* The current map remains usable offline. */}
  finally{checkingBuild=false}
}
window.addEventListener('pageshow',checkDeployment);
document.addEventListener('visibilitychange',checkDeployment);
