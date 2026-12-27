import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const src=fs.readFileSync(new URL('../showroom.js',import.meta.url),'utf8');
const start=src.indexOf('function nextDeskPaintAt'),end=src.indexOf('let nextCanvasPaint=',start);
const fn=new Function('mode','autoplay','active','exercise','roof',src.slice(start,end)+'return {nextDeskPaintAt,deskMotion}') 
const motion=(mode,autoplay={on:false,paused:false},active=null,exercise={turning:false},roof={active:false})=>fn(mode,autoplay,active,exercise,roof).deskMotion();
test('moving desk max ~11 FPS before cost, long frame yields',()=>{let n=fn().nextDeskPaintAt;assert.equal(n(0,4),94);assert.equal(n(0,600),1350);assert.equal(n(0,10000),11800)});
test('model and compare unaffected',()=>{assert.equal(motion('model',{on:true,paused:false}),false);assert.equal(motion('compare',{on:true,paused:false}),false)});
test('autoplay/paused/manual states',()=>{assert.equal(motion('desk',{on:true,paused:false}),true);assert.equal(motion('desk',{on:true,paused:true}),false);assert.equal(motion('desk',{on:false,paused:false},{id:'track'}),true)});
test('roof can continue independent of active manual command',()=>{assert.equal(motion('desk',undefined,null,undefined,{active:true,busy:false,work:{falling:false,motor:{left:1,right:0}}}),true)});
test('full refresh after motion stops, explicit pause and export',()=>{assert.match(src,/if\(wasDeskMoving&&!moving\)\{needsFeeds=true;dirty\(\);updateRoof\(\);drawCourse\(\)\}/);assert.match(src,/autoplay\.paused=!autoplay\.paused;release\(\);needsFeeds=true;dirty\(\)/);assert.match(src,/if\(isDesk\)\{\s*feeds\(\);\s*copy\.traverse/)});
test('first feed refresh all and only moving full view staggers',()=>{assert.match(src,/stagger&&feedsInitialized\?\[feedCursor\+\+%3\]:\[0,1,2\]/);assert.match(src,/feeds\(false,0,0,mode==='desk'&&deskMotion\(\)\)/)});

