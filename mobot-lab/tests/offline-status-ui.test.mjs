import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MessageChannel} from 'node:worker_threads';
import vm from 'node:vm';

const source=readFileSync(new URL('../offline-save.js',import.meta.url),'utf8')
  .replace(/^import[^\n]*\n/,'').replace('export function setupOffline','function setupOffline');
function fixture(report,{active=true,pageRelease=215,secure=true}={}){
  const controls=[],requests=[];
  function el(){
    const attrs=new Map();
    return {style:{},textContent:'',disabled:false,hidden:false,attrs,
      after(child){controls.push(child)},setAttribute(k,v){attrs.set(k,v)},removeAttribute(k){attrs.delete(k)}};
  }
  const save=el(),out=el();save.disabled=true;save.className='text-btn';
  const worker={scriptURL:'https://example.test/mobot-lab/offline-worker.js',state:'activated',postMessage(command,[port]){
    requests.push(command);port.postMessage(report);port.close();
  }};
  const registration=active?{active:worker}:undefined;
  const serviceWorker={
    getRegistration:async()=>registration,
    register:async()=>{throw Error('Readiness check must not install or refresh')},
    addEventListener(){}
  };
  const document={getElementById:id=>id==='offline'?save:out,createElement:()=>el(),querySelector:()=>({content:String(pageRelease)})};
  const context={document,navigator:{serviceWorker},location:{href:'https://example.test/mobot-lab/'},
    window:{isSecureContext:secure},icon:()=>'',URL,MessageChannel,setTimeout,clearTimeout};
  vm.runInNewContext(source+'\nsetupOffline();',context);
  return {check:controls.find(e=>e.id==='offlineCheck'),out,save,requests};
}
const makeReport=(core=215,archive=0,other={})=>({type:'exhibition-cache-status-v1',release:215,exists:true,
  core:{present:core,total:215},archive:{present:archive,total:27},...other});

test('Readiness action on a fresh browser never installs a copy',async()=>{
  const f=fixture(null,{active:false});
  assert.equal(f.check.textContent,'Проверить копию');
  await f.check.onclick();assert.match(f.out.textContent,/Активная копия не найдена/);
  assert.deepEqual(f.requests,[]);assert(!f.check.attrs.has('aria-disabled'));
});
test('Readiness distinguishes complete core from separately cached optional GLB and only checks presence',async()=>{
  const f=fixture(makeReport());
  await f.check.onclick();assert.deepEqual(f.requests,['exhibition-cache-status-v1']);
  assert.match(f.out.textContent,/Основной показ: 215 из 215 файлов/);
  assert.match(f.out.textContent,/Архив GLB: 0 из 27 \(необязательный\)/);
  assert.match(f.out.textContent,/Проверено наличие, не запуск 3D/);
  assert(!f.save.attrs.has('aria-disabled'));
});
test('Missing core assets, missing cache and incompatible reply cannot appear complete',async()=>{
  for(const [report,pattern] of [
    [makeReport(214,27),/Основная копия неполная/],
    [makeReport(0,0,{exists:false}),/Хранилище активной копии не найдено/],
    [makeReport(216,0),/Не удалось проверить копию/],
    [{type:'exhibition-cache-status-v1',error:true},/Не удалось проверить копию/]
  ]){
    const f=fixture(report);await f.check.onclick();assert.match(f.out.textContent,pattern);
    assert.doesNotMatch(f.out.textContent,/Все файлы основного показа на месте/);
    assert(!f.check.attrs.has('aria-disabled'));
  }
});
test('An active cache from a different release is reported as different, not current',async()=>{
  const f=fixture(makeReport(215,27),{pageRelease:216});
  await f.check.onclick();assert.match(f.out.textContent,/Выпуск 215/);
  assert.match(f.out.textContent,/Версия открытой страницы отличается/);
  assert.doesNotMatch(f.out.textContent,/Все файлы основного показа на месте/);
});
test('Unsupported insecure contexts do not offer the inventory action',()=>{
  const f=fixture(null,{secure:false});
  assert(f.save.hidden);assert(!f.check);
});

test('The presenter card links to the existing offline controls on the home page',()=>{
  const exhibit=readFileSync(new URL('../showcase.html',import.meta.url),'utf8');
  const home=readFileSync(new URL('../index.html',import.meta.url),'utf8');
  assert.match(exhibit,/<a href="\.\/#offline">Проверить автономную копию<\/a>/);
  assert.match(home,/<button id="offline"/);
});
