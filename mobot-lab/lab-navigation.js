// Page navigation only: never change the selected reconstruction or its scene.
export function setupLabNavigation({reconcileSceneAddress=()=>{}}={}) {
  const bench=document.getElementById('workbench');
  const view=document.getElementById('modelView');
  const controls=document.getElementById('labControls');
  const stickyView=view.querySelector('.viewblock');
  const targets=new Map([['#modelView',view],['#labControls',controls]]);
  let lastHeight=0;

  function measureViewer() {
    const height=Math.ceil(stickyView.getBoundingClientRect().height);
    if(height===lastHeight)return;
    lastHeight=height;
    bench.style.setProperty('--viewer-height',height+'px');
  }
  function reveal(hash,{behavior='auto'}={}) {
    const target=targets.get(hash);
    if(!target)return;
    measureViewer();
    target.scrollIntoView({block:'start',behavior});
    const focus=target===view
      ? view.querySelector('#surface canvas')||view
      : controls.querySelector('[role="tab"][aria-selected="true"]')||controls;
    focus.focus({preventScroll:true});
  }

  // Without JavaScript, these links continue to reach the static exhibit.
  for(const link of document.querySelectorAll('[data-model-entry]')) {
    link.href='#modelView';
    link.dataset.labJump='';
    link.hidden=false;
  }
  view.querySelector('.viewer-navigation').hidden=false;
  if('ResizeObserver' in window)new ResizeObserver(measureViewer).observe(stickyView);
  window.addEventListener('resize',measureViewer);
  measureViewer();

  document.addEventListener('click',event=>{
    const link=event.target.closest?.('a[data-lab-jump]');
    if(!link||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.altKey||event.shiftKey)return;
    const hash=link.hash;
    if(!targets.has(hash))return;
    event.preventDefault();
    if(location.hash!==hash) {
      const url=new URL(location.href);url.hash=hash;
      history.pushState(null,'',url);
    }
    reveal(hash);
  });
  // Back/forward and pasted fragment links also arrive at the visible target.
  let historyFrame=0;
  function restoreDestination() {
    reconcileSceneAddress();
    cancelAnimationFrame(historyFrame);
    // Let the browser finish restoring scroll/focus before exposing our target.
    historyFrame=requestAnimationFrame(()=>reveal(location.hash));
  }
  window.addEventListener('popstate',restoreDestination);
  window.addEventListener('hashchange',restoreDestination);
  const initialHash=location.hash;
  if(targets.has(initialHash)) {
    let interacted=false;
    const input=new AbortController();
    for(const type of ['pointerdown','keydown','wheel'])window.addEventListener(type,()=>{interacted=true},{passive:true,signal:input.signal});
    const shown=document.readyState==='complete'?Promise.resolve():new Promise(resolve=>window.addEventListener('pageshow',resolve,{once:true}));
    // Reload may restore a previously scrolled position after fonts are ready.
    // An explicit fragment wins once the page is shown, unless the user moved.
    Promise.all([document.fonts.ready,shown]).then(()=>requestAnimationFrame(()=>{
      input.abort();
      measureViewer();
      if(!interacted&&location.hash===initialHash&&!document.querySelector('dialog[open]')) {
        reveal(initialHash,{behavior:'instant'});
      }
    }));
  }
}
