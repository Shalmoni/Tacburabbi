const launcher = $('#launcher');
const menu = $('#app-menu');
const reducedMotion = $('#reduce-motion');
reducedMotion.checked = localStorage.getItem('tachbu-reduce-motion') === 'true';
function setMotion() {
  document.documentElement.classList.toggle('still', reducedMotion.checked);
}
setMotion();
reducedMotion.onchange = () => {
  localStorage.setItem('tachbu-reduce-motion', String(reducedMotion.checked));
  setMotion();
};

function openMenu() {
  if (menu.open) return;
  document.activeElement?.blur();
  menu.showModal();
  launcher.setAttribute('aria-expanded','true');
  (menu.querySelector('.active') || menu.querySelector('.tab')).focus({preventScroll:true});
}
launcher.onclick = openMenu;
$('#dismiss-menu').onclick = () => menu.close();
menu.onclose = () => launcher.setAttribute('aria-expanded','false');
menu.addEventListener('click', event => {
  if (event.target === menu) {
    const box = menu.getBoundingClientRect();
    if (event.clientY < box.top || event.clientX < box.left || event.clientX > box.right) menu.close();
    return;
  }
  const button = event.target.closest('[data-tab]');
  if (!button) return;
  menu.close();
  if (currentTab !== button.dataset.tab) tab(button.dataset.tab);
  if (currentTab === 'lines') $('#lookup')?.focus({preventScroll:true});
});

// Keep vertical gestures inside the launcher and sheet handle. Lists keep native scrolling.
function onSwipe(element, direction, action) {
  let start;
  element.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || event.target.closest('#dismiss-menu')) return;
    start = {x:event.clientX, y:event.clientY, id:event.pointerId};
    element.setPointerCapture(event.pointerId);
  });
  element.addEventListener('pointerup', event => {
    if (start?.id !== event.pointerId) return;
    const dy = direction * (event.clientY-start.y);
    if (dy > 28 && dy > Math.abs(event.clientX-start.x)) action();
    start = null;
  });
  element.addEventListener('pointercancel', () => { start=null; });
}
onSwipe(launcher,-1,openMenu);
onSwipe(menu.querySelector('.menu-head'),1,()=>menu.close());

// iOS may defer :active until scrolling is ruled out. Give feedback on first contact.
let heldButton;
function releaseButton() {
  heldButton?.classList.remove('pressed');
  heldButton = null;
}
document.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0) return;
  releaseButton();
  heldButton = event.target.closest('button:enabled');
  heldButton?.classList.add('pressed');
}, {passive:true});
for (const type of ['pointerup','pointercancel','dragstart']) {
  document.addEventListener(type,releaseButton,true);
}
window.addEventListener('blur',releaseButton);
