import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {releaseAction,watchOfflineRevision} from '../offline-revision.js';
const source=fs.readFileSync(new URL('../offline-worker.js',import.meta.url),'utf8');
test('offline release number matches both public entry pages and cache version',()=>{
 const release=Number(source.match(/const release=(\d+);/)[1]);
 assert.equal(Number(source.match(/const cacheName=prefix\+'\d{4}-\d{2}-\d{2}\.(\d+)-/)[1]),release);
 for(const file of ['index.html','1987.html'])assert.match(fs.readFileSync(new URL('../'+file,import.meta.url),'utf8'),new RegExp('name="mobot-release" content="'+release+'"'));
 assert.match(source,/'offline-revision.js'/);
});
test('only a newer active snapshot requests reload; installation alone never does',()=>{
 assert.equal(releaseAction(186,187,false),'reload');
 assert.equal(releaseAction(186,186,true),'installing');
 assert.equal(releaseAction(186,null,true),'installing');
 for(const active of [null,185,186,NaN])assert.equal(releaseAction(186,active,false),'none');
});
class Element extends EventTarget{constructor(){super();this.style={};this.children=[]}setAttribute(){}append(...els){this.children.push(...els)}}
function fixture({exists=true,active=186,installing=false}={}){
 const service=new EventTarget(),reg=new EventTarget(),body=new Element();let updates=0,reloads=0;
 const doc={querySelector:()=>({content:'186'}),createElement:()=>new Element(),body};
 const worker=n=>({postMessage:(command,[port])=>{if(command==='exhibition-release')port.postMessage({release:n})}});
 reg.active=exists?worker(active):null;reg.installing=installing?new EventTarget():null;reg.waiting=null;
 reg.update=async()=>{updates++}; service.controller=reg.active;service.getRegistration=async()=>exists?reg:null;
 return {service,reg,doc,body,worker,watch:()=>watchOfflineRevision({service,doc,online:()=>true,reload:()=>{reloads++},timeout:30}),updates:()=>updates,reloads:()=>reloads};
}
test('first visitor is not registered, updated or prompted',async()=>{const f=fixture({exists:false});await f.watch();assert.equal(f.updates(),0);assert.equal(f.body.children.length,0)});
test('existing visitor sees new revision and explicitly reloads, no automatic interruption',async()=>{
 const f=fixture({active:187});await f.watch();assert.equal(f.updates(),1);
 const panel=f.body.children[0];assert.match(panel.children[0].textContent,/Новая версия готова/);
 assert.equal(panel.children[1].hidden,false);assert.equal(f.reloads(),0);
 panel.children[1].dispatchEvent(new Event('click'));assert.equal(f.reloads(),1);
});
test('installation failure keeps current page; activation makes reload available',async()=>{
 const f=fixture({installing:true});await f.watch();
 const panel=f.body.children[0];assert.match(panel.children[0].textContent,/Загружается/);assert.equal(panel.children[1].hidden,true);
 const previous=f.reg.installing;f.reg.installing=null;previous.dispatchEvent(new Event('statechange'));
 await new Promise(r=>setTimeout(r,40));assert.equal(panel.style.display,'none');assert.equal(f.reloads(),0);
 f.service.controller=f.worker(187);f.reg.active=f.service.controller;f.service.dispatchEvent(new Event('controllerchange'));
 await new Promise(r=>setTimeout(r,40));assert.match(panel.children[0].textContent,/Новая версия готова/);assert.equal(panel.children[1].hidden,false);
});
