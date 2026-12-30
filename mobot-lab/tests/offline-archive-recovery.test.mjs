import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('../offline-worker.js',import.meta.url),'utf8');
function fixture() {
  const handlers=new Map(),cached=new Set(),attempts=[],failures=new Map(),progress=[];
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
  const {archiveAssets,coreAssets}=vm.runInNewContext(source+'\n;({archiveAssets,coreAssets})',{
    self,URL,Request,caches:{open:async()=>cache},setTimeout:fn=>fn()
  });
  for(const url of coreAssets)cached.add(url);
  async function send(data){
    let task,reply;
    handlers.get('message')({data,ports:[{postMessage:value=>reply=value}],waitUntil:value=>task=value});
    await task;return reply;
  }
  async function install(){
    let task;handlers.get('install')({waitUntil:value=>task=value});await task;
  }
  return {archive:[...archiveAssets],core:[...coreAssets],cached,attempts,failures,progress,send,install};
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
  assert.deepEqual(attempts.map(url=>new URL(url).pathname.slice('/mobot-lab/'.length)),['offline-save.js','index.html','showcase.html','variants-audit.html','en.html','downloads/mobot-visual-comparison-a4.pdf','downloads/mobot-compare-offline.html','downloads/mobot-compare-offline-en.html']);
  assert(core.some(url=>url.endsWith('/downloads/mobot-visual-comparison-a4.pdf')));
  assert(core.some(url=>url.endsWith('/en.html')));
  assert(core.some(url=>url.endsWith('/downloads/mobot-showcase-en-a4.pdf')));
  assert(core.some(url=>url.endsWith('/media/share/mobot-1986-1987-v31-v44.jpg')));
  assert(cached.has(archive[0]));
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
