import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('../offline-worker.js',import.meta.url),'utf8');
function fixture() {
  const handlers=new Map(),cached=new Set(),attempts=[],failures=new Map(),progress=[];
  let cacheExists=true,opens=0,currentCache;
  const cache={
    keys:async()=>[...cached].map(url=>({url})),
    async addAll(requests){
      for(const request of requests){
        attempts.push(request.url);
        const failure=failures.get(request.url);
        if(failure)throw new DOMException('Test failure',failure);
      }
      for(const request of requests)cached.add(request.url);
    }
  };
  const self={
    skipWaiting:async()=>{},
    registration:{scope:'https://example.test/mobot-lab/'},
    addEventListener:(event,handler)=>handlers.set(event,handler),
    clients:{matchAll:async()=>[{postMessage:message=>progress.push(message)}]}
  };
  const {archiveAssets,coreAssets,cacheName,release}=vm.runInNewContext(source+'\n;({archiveAssets,coreAssets,cacheName,release})',{
    self,URL,Request,caches:{keys:async()=>cacheExists?[currentCache]:['other'],open:async()=>{opens++;return cache}},setTimeout:fn=>fn()
  });
  currentCache=cacheName;
  for(const url of coreAssets)cached.add(url);
  async function send(data){
    let task,reply;
    handlers.get('message')({data,ports:[{postMessage:value=>reply=value}],waitUntil:value=>task=value});
    await task;return reply;
  }
  async function install(){
    let task;handlers.get('install')({waitUntil:value=>task=value});await task;
  }
  return {release,archive:[...archiveAssets],core:[...coreAssets],cached,attempts,failures,progress,send,install,noCache:()=>{cacheExists=false},get opens(){return opens}};
}

test('A single broken optional GLB does not interrupt the rest, and retries only the missing member',async()=>{
  const {archive,core,cached,attempts,failures,send,progress}=fixture();
  const broken=archive[3];
  failures.set(broken,'NetworkError');
  const first=await send('cache-archive-glb');
  assert.equal(first.saved,false);
  assert.equal(first.done,archive.length-1);
  assert.equal(first.total,archive.length);
  assert.equal(first.failed.length,1);
  assert.equal(first.failed[0].file,new URL(broken).pathname.split('/').pop());
  assert.equal(first.failed[0].reason,'unavailable');
  assert.equal(attempts.filter(url=>url===broken).length,2);
  assert(core.every(url=>cached.has(url)));
  assert(archive.filter(url=>url!==broken).every(url=>cached.has(url)));
  assert.equal(progress.at(-1).done,archive.length-1);
  failures.clear();attempts.length=0;
  const second=await send('cache-archive-glb');
  assert.equal(second.saved,true);
  assert.equal(second.done,archive.length);
  assert.deepEqual(attempts,[broken]);
  assert(archive.every(url=>cached.has(url)));
});

test('Optional archive quota failure reports the cause and preserves the complete core',async()=>{
  const {archive,core,cached,attempts,failures,send}=fixture();
  failures.set(archive[2],'QuotaExceededError');
  const result=await send('cache-archive-glb');
  assert.equal(result.saved,false);
  assert.equal(result.done,2);
  assert.equal(result.failed[0].reason,'quota');
  assert.equal(attempts.length,4);
  assert(core.every(url=>cached.has(url)));
  assert(cached.has(archive[0])&&cached.has(archive[1]));
  assert(!cached.has(archive[2]));
  const refreshed=await send('refresh-exhibition');
  assert.equal(refreshed.saved,true);
  assert.equal(refreshed.profile,'exhibition');
});

test('Existing release refreshes changed exhibit pages without discarding cached archive files',async()=>{
  const {archive,core,cached,attempts,install}=fixture();
  cached.add(archive[0]);
  await install();
  assert.deepEqual(attempts.map(url=>new URL(url).pathname.slice('/mobot-lab/'.length)),['offline-save.js','index.html','showcase.html','variants-audit.html','en.html','likeness.html','downloads/mobot-visual-comparison-a4.pdf','downloads/mobot-compare-offline.html','downloads/mobot-compare-offline-en.html','history.html','history-en.html','evidence-gaps.html','kuzin-review.html','archive-search.html','archive-search-en.html','archive-duplicates.html','source-provenance.js']);
  assert(core.some(url=>url.endsWith('/downloads/mobot-visual-comparison-a4.pdf')));
  assert(core.some(url=>url.endsWith('/en.html')));
  assert(core.some(url=>url.endsWith('/downloads/mobot-showcase-en-a4.pdf')));
  assert(core.some(url=>url.endsWith('/media/share/mobot-1986-1987-v31-v44.jpg')));
  assert(cached.has(archive[0]));
});

test('Existing saved exhibition adds the English archive roadmap before refreshing both navigation entries',async()=>{
  const {archive,core,cached,attempts,install}=fixture();
  const english=core.find(url=>url.endsWith('/archive-search-en.html'));
  const russian=core.find(url=>url.endsWith('/archive-search.html'));
  const museum=core.find(url=>url.endsWith('/en.html'));
  const timeline=core.find(url=>url.endsWith('/history-en.html'));
  assert(english&&russian&&museum&&timeline);
  cached.add(archive[0]);
  cached.delete(english);
  await install();
  assert(cached.has(english)&&cached.has(russian)&&cached.has(archive[0]));
  assert(attempts.indexOf(english)>=0&&attempts.indexOf(english)<attempts.indexOf(museum));
  assert(attempts.indexOf(english)<attempts.indexOf(timeline)&&attempts.indexOf(english)<attempts.indexOf(russian));
  assert(!attempts.includes(archive[0]));
});

test('An existing offline copy adds the localized film, poster, comparison and printable views before refreshing the English page',async()=>{
  const {archive,core,cached,attempts,install}=fixture();
  const newFiles=['/downloads/mobot-exhibit-v31-v44-en-12s.mp4','/media/share/mobot-exhibit-v31-v44-en-poster.jpg','/downloads/mobot-compare-offline-en.html','/downloads/mobot-five-views-a4.pdf'].map(suffix=>core.find(url=>url.endsWith(suffix)));
  assert(newFiles.every(Boolean));
  const russian=core.find(url=>url.endsWith('/downloads/mobot-exhibit-v31-v44-12s.mp4'));
  assert(russian);cached.add(archive[0]);
  newFiles.forEach(url=>cached.delete(url));
  await install();
  const english=attempts.findIndex(url=>url.endsWith('/en.html'));
  assert(english>=0);
  assert(newFiles.every(url=>cached.has(url)&&attempts.indexOf(url)>=0&&attempts.indexOf(url)<english));
  assert(cached.has(russian)&&cached.has(archive[0]));
  assert(!attempts.includes(russian));
});

test('An existing exhibition saves new observation data before refreshing its comparison page',async()=>{
  const {archive,core,cached,attempts,install}=fixture();
  const csv=core.find(url=>url.endsWith('/data/visual-points-199-200.csv'));
  const comparison=core.find(url=>url.endsWith('/likeness.html'));
  assert(csv&&comparison,'both the data and comparison page belong to the exhibition core');
  cached.add(archive[0]);
  cached.delete(csv);
  await install();
  assert(cached.has(csv)&&cached.has(comparison));
  assert(attempts.indexOf(csv)>=0);
  assert(attempts.indexOf(comparison)>attempts.indexOf(csv));
  assert(cached.has(archive[0]));
  assert(!attempts.includes(archive[0]));
});

function navigationFixture({network,cachedHTML='old archive',quota=false,cachedEntry='coherent index',archivePath='variants-audit.html'}={}){
  const handlers=new Map(),scope='https://example.test/mobot-lab/';
  const archiveURL=new URL(archivePath,scope).href;
  const indexURL=new URL('index.html',scope).href;
  const stored=new Map(),requests=[];
  const html=(s,status=200)=>new Response(s,{status,headers:{'content-type':'text/html; charset=utf-8'}});
  if(cachedHTML!==null)stored.set(archiveURL,html(cachedHTML));
  if(cachedEntry!==null)stored.set(indexURL,html(cachedEntry));
  const cache={
    match:async key=>stored.get(key)?.clone(),
    put:async(key,response)=>{if(quota)throw new DOMException('Full','QuotaExceededError');stored.set(key,response.clone());}
  };
  const self={registration:{scope},addEventListener:(event,handler)=>handlers.set(event,handler)};
  vm.runInNewContext(source,{self,URL,Request,Response,AbortController,setTimeout,clearTimeout,caches:{open:async()=>cache},fetch:async(url,options)=>{
    requests.push({url,options});
    if(typeof network==='function')return network(url,options);
    if(network instanceof Error)throw network;
    return network?.clone()||html('current archive');
  }});
  async function navigate(path,mode='navigate') {
    let result;
    const request={url:new URL(path,scope).href,method:'GET',mode,headers:new Headers()};
    handlers.get('fetch')({request,respondWith:promise=>result=promise});
    return result;
  }
  return {archiveURL,indexURL,stored,requests,navigate,html};
}

test('Online archive navigation replaces an existing stale cached HTML without a worker version change',async()=>{
  const f=navigationFixture(), response=await f.navigate('variants-audit.html?v=new#museum-chornobyl');
  assert.equal(await response.text(),'current archive');
  assert.equal(await f.stored.get(f.archiveURL).clone().text(),'current archive');
  assert.equal(f.requests.length,1);
  assert.equal(new URL(f.requests[0].url).search,'?v=new');
  assert.equal(f.requests[0].options.cache,'no-cache');
  assert.equal(await (await f.navigate('index.html')).text(),'coherent index');
  assert.equal(f.requests.length,1,'other cached entry remains cache-first');
});

test('Offline and unavailable server preserve the last successful archive',async()=>{
  for(const network of [new TypeError('offline'),new Response('unavailable',{status:503,headers:{'content-type':'text/html'}}),new Response('not HTML',{headers:{'content-type':'text/plain'}})]){
    const f=navigationFixture({network});
    assert.equal(await (await f.navigate('variants-audit.html')).text(),'old archive');
    assert.equal(await f.stored.get(f.archiveURL).clone().text(),'old archive');
  }
});

test('A full cache still displays fresh archive; later offline fallback retains previously saved copy',async()=>{
  const f=navigationFixture({quota:true});
  assert.equal(await (await f.navigate('variants-audit.html')).text(),'current archive');
  assert.equal(await f.stored.get(f.archiveURL).clone().text(),'old archive');
});

test('An uncached archive loads online and does not replace a missing page with fake content offline',async()=>{
  const online=navigationFixture({cachedHTML:null});
  assert.equal(await (await online.navigate('variants-audit.html')).text(),'current archive');
  assert(online.stored.has(online.archiveURL));
  const offline=navigationFixture({cachedHTML:null,network:new TypeError('offline')});
  await assert.rejects(offline.navigate('variants-audit.html'),/offline/);
});

test('An unresponsive archive server falls back to a cached copy after bounded wait',async()=>{
  const f=navigationFixture({network:(_url,{signal})=>new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(new Error('aborted')),{once:true}))});
  const started=Date.now();
  assert.equal(await (await f.navigate('variants-audit.html')).text(),'old archive');
  assert(Date.now()-started<4000);
});

test('Only archive navigations revalidate; other requests and external pages remain isolated',async()=>{
  const f=navigationFixture();
  assert.equal(await (await f.navigate('variants-audit.html','cors')).text(),'old archive');
  assert.equal(await f.navigate('https://elsewhere.example/mobot-lab/variants-audit.html'),undefined);
  assert.equal(f.requests.length,0);
});

test('Each bilingual roadmap and history navigation revalidates only its own cached document',async()=>{
  for(const archivePath of ['archive-search.html','archive-search-en.html','history.html','history-en.html']){
    const f=navigationFixture({archivePath});
    const url=archivePath+'?v=latest#historical-anchor';
    assert.equal(await (await f.navigate(url)).text(),'current archive',archivePath);
    assert.equal(await f.stored.get(f.archiveURL).clone().text(),'current archive');
    assert.equal(f.requests.length,1);
    assert.equal(new URL(f.requests[0].url).search,'?v=latest');
    assert.equal(f.requests[0].options.cache,'no-cache');
    assert.equal(await (await f.navigate('index.html')).text(),'coherent index');
    assert.equal(await (await f.navigate(archivePath,'cors')).text(),'current archive');
    assert.equal(await f.navigate('https://elsewhere.example/mobot-lab/'+archivePath),undefined);
    assert.equal(f.requests.length,1,'Never revalidate other or cross-origin resources');
  }
});

test('Bilingual history and roadmap pages preserve the last valid copy after network, server and content errors',async()=>{
  for(const archivePath of ['archive-search.html','archive-search-en.html','history.html','history-en.html']){
    for(const network of [new TypeError('offline'),new Response('unavailable',{status:503,headers:{'content-type':'text/html'}}),new Response('not HTML',{headers:{'content-type':'text/plain'}})]){
      const f=navigationFixture({archivePath,network});
      assert.equal(await (await f.navigate(archivePath+'?v=latest')).text(),'old archive');
      assert.equal(await f.stored.get(f.archiveURL).clone().text(),'old archive');
    }
    const full=navigationFixture({archivePath,quota:true});
    assert.equal(await (await full.navigate(archivePath)).text(),'current archive');
    assert.equal(await full.stored.get(full.archiveURL).clone().text(),'old archive');
  }
});

test('Portable provenance register is added to existing cache before the revised archive page',async()=>{
 const {archive,core,cached,attempts,install}=fixture();
 const exports=['data/source-provenance-20261231.csv','data/source-provenance-20261231-r2.csv','data/source-provenance-20261231-r3.csv','data/source-provenance-20261231-r4.csv','data/source-provenance-20261231-r5.csv','data/source-provenance-20261231-r6.csv','data/source-provenance-20270101-r7.csv','data/source-provenance-20270101-r8.csv','data/source-provenance-20270101-r9.csv','data/source-provenance-20270101-r10.csv','history.html','history-en.html','source-provenance.js','evidence-gaps.html','archive-search.html','archive-duplicates.html','data/archive-frame-groups-20270101.csv','data/archive-duplicate-review-20270101.csv','kuzin-review.html','media/compare/h05-v44-workshop.webp'].map(file=>core.find(url=>url.endsWith('/'+file)));
 assert.ok(exports.every(Boolean));
 for(const csv of exports)cached.delete(csv);
 cached.add(archive[0]);
 await install();
 for(const csv of exports){
   assert.ok(cached.has(csv));
   assert.ok(attempts.indexOf(csv)<attempts.findIndex(url=>url.endsWith('/variants-audit.html')));
 }
 assert.ok(cached.has(archive[0]));
});

test('Offline readiness inventories core and optional archive without downloads or mutation',async()=>{
  const f=fixture();f.cached.add(f.archive[0]);f.cached.delete(f.core[0]);
  // Unrelated cache entries must not count towards either expected profile.
  f.cached.add('https://example.test/unrelated');
  const before=[...f.cached].sort();
  const result=await f.send('exhibition-cache-status-v1');
  assert.equal(result.type,'exhibition-cache-status-v1');assert.equal(result.release,f.release);
  assert.equal(result.exists,true);
  assert.equal(result.core.present,f.core.length-1);assert.equal(result.core.total,f.core.length);
  assert.equal(result.archive.present,1);assert.equal(result.archive.total,f.archive.length);
  assert.deepEqual([...f.cached].sort(),before);assert.deepEqual(f.attempts,[]);
  f.cached.add(f.core[0]);
  const repaired=await f.send('exhibition-cache-status-v1');
  assert.equal(repaired.core.present,repaired.core.total);
});
test('Offline readiness reports a missing cache without recreating it',async()=>{
  const f=fixture();f.noCache();
  const result=await f.send('exhibition-cache-status-v1');
  assert.equal(result.exists,false);assert.equal(result.core.present,0);assert.equal(result.archive.present,0);
  assert.equal(f.opens,0);assert.deepEqual(f.attempts,[]);
});
