import {icon} from './icons.js';
const $=id=>document.getElementById(id);
export function setupOffline() {
  const button=$('offline'), out=$('offlineStatus');
  if(!('serviceWorker' in navigator) || !window.isSecureContext){button.hidden=true;return}
  let saving=false;
  const script=new URL('./offline-worker.js',location.href).href;
  navigator.serviceWorker.addEventListener?.('message',event=>{
    const progress=event.data;
    if(saving&&event.source?.scriptURL===script&&progress?.type==='exhibition-cache-progress'){
      out.textContent='Сохраняются файлы · '+progress.done+' из '+progress.total;
    }
  });
  async function prepare() {
    if(saving)return;
    // Preserve keyboard focus so a failed save can be retried in place.
    saving=true;button.setAttribute('aria-disabled','true');out.textContent='Сохраняются обе модели, пульт, паспорта и фотоархив…';
    let previousWorker;
    try {
      previousWorker=(await navigator.serviceWorker.getRegistration('./').catch(()=>null))?.active;
      const registration=await navigator.serviceWorker.register('./offline-worker.js',{scope:'./',updateViaCache:'none'});
      // A failed install never becomes ready. Track the actual installing worker
      // so a visitor can retry after a dropped connection.
      previousWorker=registration.active || previousWorker;
      if(previousWorker && !registration.installing) await registration.update();
      const worker=registration.installing || registration.waiting || registration.active;
      if(!worker) throw Error('worker');
      if(worker.state!=='activated') await new Promise((resolve,reject)=>{
        function changed(){
          if(worker.state==='activated'){worker.removeEventListener('statechange',changed);resolve()}
          if(worker.state==='redundant'){worker.removeEventListener('statechange',changed);reject(Error('install'))}
        }
        worker.addEventListener('statechange',changed);changed();
      });
      // A newly activated worker has already downloaded the entire copy.
      // Only refresh files explicitly when continuing with the same worker.
      if(worker===previousWorker) await new Promise((resolve,reject)=>{
        const channel=new MessageChannel();
        const timeout=setTimeout(()=>finish(false),180000);
        function finish(ok){clearTimeout(timeout);channel.port1.close();if(ok)resolve();else reject(Error('refresh'))}
        channel.port1.onmessage=event=>finish(event.data?.saved===true);
        worker.postMessage('refresh-exhibition',[channel.port2]);
      });
      button.innerHTML=icon('download')+'Обновить копию';
      out.textContent='Обе модели, пульт с фарами, паспорта и материалы сравнения сохранены. Открывайте их без интернета в этом же браузере. Внешние ссылки и ZIP-исходники не входят в копию.';
    } catch {
      out.textContent=previousWorker?.scriptURL===new URL('./offline-worker.js',location.href).href && previousWorker.state==='activated'
        ? 'Обновление не завершено. Предыдущая автономная версия остаётся активной. Повторите попытку при устойчивом соединении.'
        : 'Сохранение не завершено. Проверьте соединение и повторите попытку.';
    } finally {saving=false;button.removeAttribute('aria-disabled')}
  }
  button.onclick=prepare;
  button.innerHTML=icon('download')+'Сохранить без сети';
  button.disabled=false;
  navigator.serviceWorker.getRegistration('./').then(reg=>{
    if(reg?.active?.scriptURL===new URL('./offline-worker.js',location.href).href) button.innerHTML=icon('download')+'Обновить копию';
  }).catch(()=>{});
}
