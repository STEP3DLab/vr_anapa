import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const root='https://example.test/mobot-lab/';
const path='downloads/mobot-exhibit-v31-v44-12s.mp4';
const showcase=readFileSync(new URL('../showcase.html',import.meta.url),'utf8');
const index=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const source=readFileSync(new URL('../offline-worker.js',import.meta.url),'utf8');
test('The silent clip is an optional, accessible exhibit player with download',()=>{
  const video=showcase.match(/<video[^>]*>[\s\S]*?<\/video>/)[0];
  assert.match(video,/controls playsinline preload="none"/);
  assert.doesNotMatch(video,/autoplay/);
  assert.ok(video.includes('src="./'+path+'" type="video/mp4"'));
  assert.ok(video.includes('href="./'+path+'" download'));
  assert.match(showcase,/12 секунд, Full HD, без звука/);
  assert.match(index,/href="\.\/showcase\.html#exhibit-video"/);
  assert.match(showcase,/@media print\{\.exhibit-video\{display:none\}\}/);
  assert.ok(source.includes("'"+path+"'"));
  const bytes=readFileSync(new URL('../'+path,import.meta.url));
  assert.equal(bytes.toString('ascii',4,8),'ftyp');
  assert.ok(bytes.length<1000000);
});
function fixture(file=path){
  const events=new Map();
  const data=Uint8Array.from([0,1,2,3,4,5,6,7,8,9]);
  const cached=()=>new Response(data,{headers:{'Content-Type':'video/mp4'}});
  const self={registration:{scope:root},addEventListener:(name,fn)=>events.set(name,fn)};
  const caches={open:async()=>({match:async key=>key===root+file?cached():null})};
  vm.runInNewContext(source,{self,caches,URL,Request,Response,fetch:async()=>new Response('network')});
  async function get(range){
    let promise;
    const headers=range===undefined?{}:{Range:range};
    events.get('fetch')({request:new Request(root+file,{headers}),respondWith:value=>promise=value});
    return promise;
  }
  return {get,data};
}
test('Cached video supports explicit, open-ended and suffix byte ranges',async()=>{
  const {get,data}=fixture();
  for(const [range,start,end] of [['bytes=2-4',2,4],['bytes=7-',7,9],['bytes=-3',7,9],['bytes=8-99',8,9],['bytes=-99',0,9]]){
    const r=await get(range);
    assert.equal(r.status,206);
    assert.equal(r.headers.get('Content-Range'),`bytes ${start}-${end}/10`);
    assert.equal(r.headers.get('Content-Length'),String(end-start+1));
    assert.equal(r.headers.get('Content-Type'),'video/mp4');
    assert.deepEqual(new Uint8Array(await r.arrayBuffer()),data.slice(start,end+1));
  }
});
test('Invalid range is 416 and a normal cached download returns all bytes',async()=>{
  const {get,data}=fixture();
  for(const range of ['bytes=20-','bytes=-0','bytes=6-2','bytes=0-1,4-5','bytes=-','bytes=9007199254740999-']){
    const r=await get(range); assert.equal(r.status,416);assert.equal(r.headers.get('Content-Range'),'bytes */10');
  }
  const r=await get();assert.equal(r.status,200);assert.deepEqual(new Uint8Array(await r.arrayBuffer()),data);
});

test('Localized English clip is independently cached and supports byte-range seeking',async()=>{
  const english='downloads/mobot-exhibit-v31-v44-en-12s.mp4';
  assert.ok(source.includes("'"+english+"'"));
  const bytes=readFileSync(new URL('../'+english,import.meta.url));
  assert.equal(bytes.toString('ascii',4,8),'ftyp');
  assert.equal(bytes.length,861145);
  const {get,data}=fixture(english);
  for(const [range,start,end] of [['bytes=0-2',0,2],['bytes=7-',7,9],['bytes=-3',7,9]]){
    const r=await get(range);
    assert.equal(r.status,206);
    assert.equal(r.headers.get('Content-Range'),`bytes ${start}-${end}/10`);
    assert.deepEqual(new Uint8Array(await r.arrayBuffer()),data.slice(start,end+1));
  }
  assert.equal((await get('bytes=20-')).status,416);
  assert.deepEqual(new Uint8Array(await (await get()).arrayBuffer()),data);
});
