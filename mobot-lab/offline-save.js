import {icon} from './icons.js';
const $=id=>document.getElementById(id);
export function setupOffline() {
  const button=$('offline'), out=$('offlineStatus');
  if(!('serviceWorker' in navigator) || !window.isSecureContext){button.hidden=true;return}
  const archiveButton=document.createElement('button');
  archiveButton.type='button';archiveButton.className=button.className;
  archiveButton.innerHTML=icon('download')+'Сохранить архив GLB (~82 МБ)';
  button.after(archiveButton);
  const checkButton=document.createElement('button');
  checkButton.type='button';checkButton.className=button.className;checkButton.id='offlineCheck';
  checkButton.textContent='Проверить копию';
  checkButton.setAttribute('aria-describedby','offlineStatus');
  checkButton.style.minHeight='44px';
  archiveButton.after(checkButton);
  let saving=false,checking=false,renewDeadline=null;
  const busy=value=>{
    for(const control of [button,archiveButton,checkButton]){
      if(value)control.setAttribute('aria-disabled','true');
      else control.removeAttribute('aria-disabled');
    }
  };
  const script=new URL('./offline-worker.js',location.href).href;
  navigator.serviceWorker.addEventListener?.('message',event=>{
    const progress=event.data;
    if(saving&&event.source?.scriptURL===script&&progress?.type==='exhibition-cache-progress'){
      out.textContent='Сохраняются файлы · '+progress.done+' из '+progress.total;
      renewDeadline?.();
    }
  });
  async function inspectCopy() {
    if(saving||checking)return;
    checking=true;busy(true);out.textContent='Проверяем файлы в хранилище этого браузера…';
    try {
      const registration=await navigator.serviceWorker.getRegistration('./');
      const worker=registration?.active;
      if(worker?.scriptURL!==script||worker.state!=='activated'){
        out.textContent='Активная копия не найдена. Для автономного показа сначала нажмите «Сохранить без сети» при подключении к интернету.';
        return;
      }
      const report=await new Promise((resolve,reject)=>{
        const channel=new MessageChannel();
        let timer;
        const finish=(error,value)=>{
          clearTimeout(timer);channel.port1.close();
          if(error)reject(error);else resolve(value);
        };
        timer=setTimeout(()=>finish(Error('status timeout')),5000);
        channel.port1.onmessage=event=>finish(null,event.data);
        try {worker.postMessage('exhibition-cache-status-v1',[channel.port2]);}
        catch(error){channel.port2.close();finish(error);}
      });
      const valid=part=>Number.isSafeInteger(part?.present)&&Number.isSafeInteger(part?.total)&&part.total>0&&part.present>=0&&part.present<=part.total;
      if(report?.type!=='exhibition-cache-status-v1'||typeof report.exists!=='boolean'||!Number.isSafeInteger(report.release)||!valid(report.core)||!valid(report.archive))throw Error('status');
      const {core,archive}=report;
      const counts='Основной показ: '+core.present+' из '+core.total+' файлов. Архив GLB: '+archive.present+' из '+archive.total+' (необязательный).';
      const hint=core.present===core.total
        ? 'Все файлы основного показа на месте. Проверено наличие, не запуск 3D.'
        : 'Основная копия неполная. При подключении к интернету нажмите «Обновить копию».';
      const pageRelease=Number(document.querySelector('meta[name="mobot-release"]')?.content);
      const edition='Выпуск '+report.release+'. ';
      const mismatch=Number.isSafeInteger(pageRelease)&&pageRelease>0&&pageRelease!==report.release;
      out.textContent=report.exists
        ? edition+counts+' '+(mismatch?'Версия открытой страницы отличается. Обновите копию или страницу перед показом.':hint)
        : 'Хранилище активной копии не найдено. '+counts+' Обновите копию при подключении к интернету.';
    } catch {
      out.textContent='Не удалось проверить копию. Возможно, сохранена предыдущая версия. При подключении к интернету обновите её и повторите проверку.';
    } finally {checking=false;busy(false)}
  }
  async function prepare(archive=false) {
    if(saving||checking)return;
    // Preserve keyboard focus so a failed save can be retried in place.
    saving=true;busy(true);out.textContent='Сохраняются обе модели, пульт, паспорта и фотоархив…';
    let previousWorker,coreReady=false,archiveReport=null;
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
      // Verify the active worker supports the new split package. Already-cached
      // assets are not downloaded again.
      function requestCache(command,profile) {
        return new Promise((resolve,reject)=>{
          const channel=new MessageChannel();
          let timeout;
          function arm(){clearTimeout(timeout);timeout=setTimeout(()=>finish(false),180000)}
          function finish(ok){clearTimeout(timeout);renewDeadline=null;channel.port1.close();if(ok)resolve();else reject(Error('refresh'))}
          renewDeadline=arm;arm();
          channel.port1.onmessage=event=>{
            const result=event.data;
            if(profile==='archive-glb'&&result?.profile===profile)archiveReport=result;
            finish(result?.saved===true&&result?.profile===profile);
          };
          worker.postMessage(command,[channel.port2]);
        });
      }
      await requestCache('refresh-exhibition','exhibition');
      coreReady=true;
      if(archive){out.textContent='Дополнительно сохраняются архивные GLB…';await requestCache('cache-archive-glb','archive-glb')}
      button.innerHTML=icon('download')+'Обновить копию';
      out.textContent='Обе модели, пульт с фарами, паспорта и материалы сравнения сохранены. Открывайте их без интернета в этом же браузере. '+(archive?'Архивные GLB также сохранены. ':'Архивные GLB можно сохранить отдельно. ')+'Внешние ссылки и ZIP-исходники не входят в копию.';
    } catch {
      const partial=archiveReport && Number.isSafeInteger(archiveReport.done) && Number.isSafeInteger(archiveReport.total) && archiveReport.total>0 && archiveReport.done>=0 && archiveReport.done<archiveReport.total;
      const archiveDetail=partial?' Сохранено '+archiveReport.done+' из '+archiveReport.total+' файлов.'+(archiveReport.failed?.some(item=>item.reason==='quota')?' Недостаточно места в хранилище браузера.':archiveReport.failed?.[0]?.file?' Не удалось сохранить '+archiveReport.failed[0].file+'.':''):'';
      out.textContent=coreReady&&archive?'Основной показ сохранён. Архив GLB сохранился не полностью.'+archiveDetail+' Повторите попытку.':previousWorker?.scriptURL===new URL('./offline-worker.js',location.href).href && previousWorker.state==='activated'
        ? 'Обновление не завершено. Предыдущая автономная версия остаётся активной. Повторите попытку при устойчивом соединении.'
        : 'Сохранение не завершено. Проверьте соединение и повторите попытку.';
    } finally {saving=false;busy(false)}
  }
  button.onclick=()=>prepare(false);
  archiveButton.onclick=()=>prepare(true);
  checkButton.onclick=inspectCopy;
  button.innerHTML=icon('download')+'Сохранить без сети';
  button.disabled=false;
  navigator.serviceWorker.getRegistration('./').then(reg=>{
    if(reg?.active?.scriptURL===new URL('./offline-worker.js',location.href).href) button.innerHTML=icon('download')+'Обновить копию';
  }).catch(()=>{});
}

