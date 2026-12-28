import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const src=fs.readFileSync(new URL('../showroom.js',import.meta.url),'utf8');
const body=src.slice(src.indexOf('const panelMapNext'),src.indexOf('let pendingMeasure;'));
const run=()=>new Function(body+'return allowPanelMap')();
test('60 Hz simulated updates paint maps at most eight times per second; separate map clocks',()=>{
 const allow=run();let roof=0,survey=0;
 for(let i=0;i<60;i++){const t=i*1000/60;if(allow('roof',false,t))roof++;if(allow('survey',false,t))survey++}
 assert.equal(roof,8);assert.equal(survey,8);
});
test('explicit final refresh is never throttled',()=>{
 const allow=run();assert.equal(allow('roof',false,0),true);assert.equal(allow('roof',false,1),false);assert.equal(allow('roof',true,1),true);assert.equal(allow('roof',false,125),false);assert.equal(allow('roof',false,126),true);
});
test('actual roof updater retains current labels and throttles only map draw',()=>{
 let now=0,count=0;const nodes=new Map(),$=id=>{if(!nodes.has(id))nodes.set(id,{textContent:'',disabled:false});return nodes.get(id)};
 const roof={active:true,busy:false,state:()=> 'carry',work:{falling:false,held:false,holding:true,count:1,hits:0,motor:{speed:.01,force:0},loadKg:88,pushed:0,distance:0,collectedKg:0,peakTension:0,gap:0,metres:1}};
 const fn=new Function('$','roof','pose','roofTexts','autoplay','performance','paintPlan',body+src.slice(src.indexOf('function updateRoof('),src.indexOf('function roofAction('))+'return updateRoof')($,roof,{}, {carry:['Move','Hint']},{on:false,paused:false},{now:()=>now},()=>{count++});
 fn(false);assert.equal(count,1);assert.match($('navData').textContent,/Путь 0,00 м/);roof.work.hits=2;roof.work.distance=1.25;roof.busy=true;now=5;fn(false);
 assert.equal(count,1);assert.match($('navData').textContent,/Путь 1,25 м/);assert.equal($('hitCount').textContent,'Столкновения  2');assert.equal($('roofAction').disabled,true);
 fn();assert.equal(count,2);
});
test('dose observation and geometry sync remain per mechanical step, stop and release force maps',()=>{
 assert.match(src,/reading=n;exercise\.observe\(n\);drawCourse\(force\)/);
 assert.match(src,/roof\.sync\(pose\);updateRoof\(false\)\}readMeter\(false\)/);
 assert.match(src,/if\(wasActive\)\{updateRoof\(\);drawCourse\(\)\}/);
 assert.match(src,/autoplay\.paused=!autoplay\.paused;release\(\);needsFeeds=true;dirty\(\);playerUI\(\);updateRoof\(\);drawCourse\(\)/);
});
