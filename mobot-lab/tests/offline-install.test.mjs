import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

test('Interrupted offline install resumes saved batches and an unsuccessful refresh preserves the active copy',async()=>{
  const scope='https://example.test/mobot-lab/',events={},progress=[],batches=[];
  const saved=new Set(),old='mobot-lab:'+scope+':older',unrelated='other-project';
  const names=new Set([old,unrelated]);
  let offline=true,activated=0,claimed=0,problem;
  const cache={
    keys:async()=>[...saved].map(url=>({url})),
    async addAll(requests){
      const urls=Array.from(requests,request=>request.url);batches.push(urls);
      if(!problem&&batches.length===2)problem=urls[1];
      if(offline&&urls.includes(problem))throw Error('Interrupted');
      for(const url of urls)saved.add(url);
    }
  };
  const self={registration:{scope},addEventListener:(name,handler)=>{events[name]=handler},
    skipWaiting:async()=>{activated++},clients:{claim:async()=>{claimed++},
      matchAll:async()=>[{postMessage:data=>progress.push(data.done)}]}};
  const caches={open:async name=>{names.add(name);return cache},keys:async()=>[...names],delete:async name=>names.delete(name)};
  runInNewContext(readFileSync(new URL('../offline-worker.js',import.meta.url),'utf8'),{self,caches,Request,URL,setTimeout:queueMicrotask});
  const dispatch=(name,data={})=>new Promise((resolve,reject)=>events[name]({...data,waitUntil:p=>p.then(resolve,reject)}));
  await assert.rejects(dispatch('install'));
  assert.equal(activated,0);assert(names.has(old));assert.equal(saved.size,16);
  assert.deepEqual(batches[1],batches[2],'failed batch retried');
  const first=[...saved];offline=false;await dispatch('install');
  assert.equal(activated,1);assert(saved.size>300);
  assert(![...saved].some(url=>url.endsWith('.glb')),'the initial copy excludes optional GLBs');
  assert(!batches.slice(3).flat().some(url=>first.includes(url)),'saved batches were not fetched again');
  assert.equal(progress.at(-1),saved.size);
  await dispatch('activate');assert(!names.has(old)&&names.has(unrelated));assert.equal(claimed,1);
  const complete=[...saved],replies=[];
  const command=async data=>{await dispatch('message',{data,ports:[{postMessage:r=>replies.push({...r})}]});return replies.at(-1)};
  // A complete versioned core is verified without re-downloading its contents.
  offline=true;const before=batches.length;
  assert.deepEqual(await command('refresh-exhibition'),{saved:true,profile:'exhibition'});
  assert.equal(batches.length,before);
  // If an individual core asset was evicted, an unsuccessful repair keeps all
  // other cached assets and the active worker intact.
  problem=complete[0];saved.delete(problem);const remaining=[...saved];
  assert.deepEqual(await command('refresh-exhibition'),{saved:false});
  assert.deepEqual([...saved],remaining);
  assert.deepEqual(batches.at(-1),[problem]);assert.equal(claimed,1);
  offline=false;
  assert.deepEqual(await command('refresh-exhibition'),{saved:true,profile:'exhibition'});
  assert.deepEqual(new Set(saved),new Set(complete));
  // The optional archive is genuinely separate and resumable. A failed archive
  // must not clear the core or earlier successfully fetched archive batches.
  const raw=readFileSync(new URL('../offline-worker.js',import.meta.url),'utf8');
  const archive=[...new Set([...raw.matchAll(/'([^']+\.glb)'/g)].map(m=>new URL(m[1],scope).href))];
  assert(archive.length>0);
  problem=archive[2];offline=true;
  assert.deepEqual(await command('cache-archive-glb'),{saved:false});
  assert(complete.every(url=>saved.has(url)),'core is preserved on archive failure');
  const partial=archive.filter(url=>saved.has(url));
  assert(partial.length>0&&partial.length<archive.length);
  const checkpoint=batches.length;offline=false;
  assert.deepEqual(await command('cache-archive-glb'),{saved:true,profile:'archive-glb'});
  assert(archive.every(url=>saved.has(url)));
  assert(!batches.slice(checkpoint).flat().some(url=>partial.includes(url)),'saved archive assets were not fetched again');
  assert.equal(progress.at(-1),archive.length);
  assert.equal(claimed,1);
});
