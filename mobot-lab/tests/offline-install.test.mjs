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
  assert.equal(activated,0);assert(names.has(old));assert.equal(saved.size,24);
  assert.deepEqual(batches[1],batches[2],'failed batch retried');
  const first=[...saved];offline=false;await dispatch('install');
  assert.equal(activated,1);assert(saved.size>300);
  assert(!batches.slice(3).flat().some(url=>first.includes(url)),'saved batches were not fetched again');
  assert.equal(progress.at(-1),saved.size);
  await dispatch('activate');assert(!names.has(old)&&names.has(unrelated));assert.equal(claimed,1);
  const complete=[...saved];offline=true;const replies=[];
  await dispatch('message',{data:'refresh-exhibition',ports:[{postMessage:r=>replies.push(r.saved)}]});
  assert.deepEqual(replies,[false]);assert.deepEqual([...saved],complete);assert.equal(batches.at(-1).length,complete.length);
});
