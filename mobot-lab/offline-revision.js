// Notify an open page of a coherent offline snapshot, without interrupting a demonstration.
export const releaseAction=(page,active,installing)=>{
  if(Number.isSafeInteger(active)&&active>page)return 'reload';
  if(installing)return 'installing';
  return 'none';
};
export async function watchOfflineRevision({
  service=navigator.serviceWorker,doc=document,online=()=>navigator.onLine!==false,
  reload=()=>location.reload(),timeout=1500
}={}) {
  const page=Number(doc.querySelector('meta[name="mobot-release"]')?.content);
  if(!service||!Number.isSafeInteger(page)||page<1)return;
  const reg=await service.getRegistration('./').catch(()=>null);
  if(!reg?.active)return; // No unsolicited initial download.
  let panel, status, button, checking=0;
  function show(message,canReload=false){
    if(!panel){
      panel=doc.createElement('aside');panel.id='offlineRevision';panel.setAttribute('aria-label','Обновление автономной копии');
      Object.assign(panel.style,{position:'fixed',bottom:'12px',left:'12px',zIndex:'10000',maxWidth:'min(360px, calc(100vw - 24px))',boxSizing:'border-box',background:'#fff',color:'#173957',border:'1px solid #b6cadd',borderRadius:'12px',padding:'10px 12px',boxShadow:'0 4px 16px #17395728',display:'flex',gap:'8px',alignItems:'center',flexWrap:'wrap',font:'600 13px/1.35 system-ui,sans-serif'});
      status=doc.createElement('span');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
      button=doc.createElement('button');button.type='button';button.textContent='Обновить страницу';
      Object.assign(button.style,{background:'#173957',color:'#fff',border:'0',padding:'8px 10px',borderRadius:'7px',minHeight:'36px',cursor:'pointer'});
      button.addEventListener('click',reload);
      panel.append(status,button);doc.body.append(panel);
    }
    status.textContent=message;button.hidden=!canReload;panel.style.display='flex';
  }
  function hide(){if(panel)panel.style.display='none'}
  function getRelease(worker){
    return new Promise(resolve=>{
      if(!worker){resolve(null);return}
      const ch=new MessageChannel();
      const timer=setTimeout(()=>{ch.port1.close();resolve(null)},timeout);
      ch.port1.onmessage=e=>{clearTimeout(timer);ch.port1.close();const n=e.data?.release;resolve(Number.isSafeInteger(n)?n:null)};
      try{worker.postMessage('exhibition-release',[ch.port2])}catch{clearTimeout(timer);ch.port1.close();resolve(null)}
    });
  }
  async function check(){
    const token=++checking;
    const active=await getRelease(service.controller||reg.active);
    if(token!==checking)return;
    const action=releaseAction(page,active,Boolean(reg.installing||reg.waiting));
    if(action==='reload')show('Новая версия готова. Обновите страницу, когда завершите текущий показ.',true);
    else if(action==='installing')show('Загружается новая автономная копия. Текущая версия остаётся доступной.');
    else hide();
  }
  function observe(worker){worker?.addEventListener('statechange',check)}
  observe(reg.installing);observe(reg.waiting);
  reg.addEventListener('updatefound',()=>{observe(reg.installing);void check()});
  service.addEventListener('controllerchange',()=>void check());
  service.addEventListener('message',e=>{
    if(e.data?.type==='exhibition-cache-progress'&&(reg.installing||reg.waiting)){
      const {done,total}=e.data;
      if(Number.isSafeInteger(done)&&Number.isSafeInteger(total)&&done>=0&&done<=total&&total>0)show('Обновляется автономная копия · '+done+' из '+total+'.');
    }
  });
  await check();
  // Check only on devices that already opted in; a failed check leaves the previous copy intact.
  if(online())reg.update().catch(()=>{});
}
if(typeof document!=='undefined'&&typeof navigator!=='undefined'&&'serviceWorker' in navigator)
  watchOfflineRevision().catch(()=>{});
