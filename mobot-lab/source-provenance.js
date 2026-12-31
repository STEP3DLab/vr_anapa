// A local-only search over the already published source register.
// A family is a category of evidence, not a quality score or count of images.
(()=>{
  const get=id=>document.getElementById(id);
  const root=get('source-provenance-register');
  const form=get('sp-filters');
  if(!root||!form)return;
  const type=get('sp-family'),query=get('sp-query'),clear=get('sp-clear'),count=get('sp-count'),share=get('sp-share');
  const normalize=s=>String(s).toLowerCase().replace(/ё/g,'е').replace(/[‐‑‒–—−]/g,'-').trim();
  const entries=Array.from(root.querySelectorAll('[data-source-group]')).map(card=>({
    card,family:card.dataset.sourceGroup.charAt(0),text:normalize(card.textContent)
  }));
  const options=Array.from(type.options);
  const allowed=options.map(o=>o.value);
  for(const o of options){
    const n=o.value==='all'?entries.length:entries.filter(e=>e.family===o.value).length;
    o.textContent+=' ('+n+')';
  }
  function restore(){
    const url=new URL(location.href);
    const family=url.searchParams.get('sourceFamily');
    type.value=allowed.includes(family)?family:'all';
    query.value=(url.searchParams.get('sourceQ')||'').slice(0,120);
  }
  function selectionURL(){
    const url=new URL(location.href);
    if(type.value==='all')url.searchParams.delete('sourceFamily');
    else url.searchParams.set('sourceFamily',type.value);
    if(query.value.trim())url.searchParams.set('sourceQ',query.value.trim().slice(0,120));
    else url.searchParams.delete('sourceQ');
    url.hash='source-provenance-register';
    return url.href;
  }
  function render(){
    const terms=normalize(query.value).split(/\s+/).filter(Boolean);
    let shown=0;
    for(const e of entries){
      const match=(type.value==='all'||type.value===e.family)&&terms.every(term=>e.text.includes(term));
      e.card.hidden=!match;
      if(match)shown++;
    }
    count.textContent=shown?'Показано '+shown+' из '+entries.length+' записей.':'Нет совпадений. Измените поиск или сбросьте фильтр.';
    share.href=selectionURL();
  }
  // Preserve old links to highlighted sources even if a prior selection is active.
  function revealTarget(){
    const id=location.hash.slice(1);
    const entry=entries.find(e=>e.card.id===id);
    if(!entry)return;
    root.open=true;
    if(entry.card.hidden){
      type.value='all';query.value='';render();
      requestAnimationFrame(()=>entry.card.scrollIntoView({block:'nearest'}));
    }
  }
  restore();form.hidden=false;render();revealTarget();
  type.addEventListener('change',render);
  query.addEventListener('input',render);
  clear.addEventListener('click',()=>{type.value='all';query.value='';render();query.focus();});
  window.addEventListener('hashchange',revealTarget);
  window.addEventListener('popstate',()=>{restore();render();revealTarget();});
})();
