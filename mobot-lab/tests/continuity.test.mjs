import test from 'node:test';
import assert from 'node:assert/strict';
import {machines, demonstrations} from '../catalog.js';
import {evidence} from '../evidence.js';
import {inspections} from '../inspection.js';
import {readScene, sceneURL, normalizePhotoOverlay} from '../scene-link.js';

const base='https://example.test/mobot-lab/';
function read(url,year) {
  return readScene(new URL(url).searchParams,machines[year],evidence[year].photos,inspections[year]);
}
function scene(year,mode) {
  return {year,def:machines[year],mode,photo:evidence[year].photos[1],part:'track',
    pose:year===1987?{...demonstrations['breaker-arm'].start}:{...machines[year].demo},
    tool:year===1987?'breaker-arm':'gripper',marks:true,isolated:true,
    camera:{view:null,direction:[.6,0,.8],up:[-.8,0,.6],zoom:1.75,detail:mode==='parts'}};
}

test('A comparison link preserves the underlying drive, photo and isolated-part scenes',()=>{
  for(const [year,mode] of [[1986,'drive'],[1987,'photo'],[1987,'parts']]) {
    const state=scene(year,mode), ordinary=sceneURL(base,state);
    const direct=new URL(sceneURL(base,{...state,dual:true}));
    const restored=read(direct,year), underlying=read(ordinary,year);
    assert.equal(direct.searchParams.get('compare'),'1');
    assert.equal(direct.searchParams.has('dual'),false);
    assert.equal(restored.dual,true);
    assert.equal(restored.dualStudy,'v31-v44');
    assert.deepEqual({...restored,dual:false,dualStudy:false},underlying);
    assert.equal(restored.mode,mode);
    assert.deepEqual(restored.pose,state.pose);
    assert.equal(restored.tool,state.tool);
    assert.deepEqual(restored.camera,state.camera);
    if(mode==='photo') {assert.equal(restored.photo,1);assert.equal(restored.marks,true);}
    if(mode==='parts') {assert.equal(restored.part,'track');assert.equal(restored.isolated,true);}
    direct.searchParams.delete('compare');
    assert.equal(direct.href,ordinary,'Comparison entry must be the only change to the scene link');
  }
});

test('The dual alias retains scene context and rewrites to the canonical compare flag',()=>{
  for(const mode of ['photo','parts']) {
    const state=scene(1987,mode), canonical=sceneURL(base,{...state,dual:true});
    const alias=new URL(sceneURL(base,state));alias.searchParams.set('dual','1');
    const restored=read(alias,1987);
    assert.deepEqual(restored,read(canonical,1987));
    assert.equal(sceneURL(alias,{...state,dual:restored.dual}),canonical);
  }
});

test('Only an exact compare=1 or dual=1 parameter opens the two-model view',()=>{
  for(const key of ['compare','dual']) {
    for(const value of [null,'','0','false','true','2','01','-1']) {
      const url=new URL(base);
      if(value!==null)url.searchParams.set(key,value);
      assert.equal(read(url,1986).dual,false,key+'='+String(value));
    }
  }
  for(const query of ['compare=1','dual=1','compare=1&dual=0','compare=0&dual=1','compare=1&dual=1']) {
    assert.equal(read(base+'?'+query,1986).dual,true,query);
  }
});

test('Ordinary scene and VR links cannot inherit either comparison flag from their base address',()=>{
  const state=scene(1987,'parts'), previous=base+'?compare=1&dual=1&model=1986#archive';
  for(const dual of [undefined,false,'1',1]) {
    const url=new URL(sceneURL(previous,{...state,dual}));
    assert.equal(url.searchParams.has('compare'),false);
    assert.equal(url.searchParams.has('dual'),false);
    assert.equal(read(url,1987).dual,false);
    assert.equal(url.href,sceneURL(base,state));
  }
});

test('A moved mechanism keeps the actual camera centre and orthographic span in its scene link',()=>{
  const state=scene(1987,'drive');state.version='jaw';
  state.camera={...state.camera,center:[.326,-.115,1.235],span:2.75};
  const restored=read(sceneURL(base,state),1987);
  assert.equal(restored.version,'jaw');assert.deepEqual(restored.camera,state.camera);
  for(const query of ['center=1,,3&span=2','center=1,2,Infinity&span=2','center=100,0,0&span=2','center=0,0,0&span=0','center=0,0,0&span=100']) {
    const decoded=read(base+'?view=side&'+query,1987);
    assert.equal(decoded.camera.center,undefined);assert.equal(decoded.camera.span,undefined);
  }
});

test('A loader inspection link retains its underlying 1987 pose and camera, with a narrowly scoped entry flag',()=>{
  const state={...scene(1987,'drive'),version:'jaw',tool:'gripper',
    pose:{yaw:-90,arm:25,claw:24,wrist:115,bucket:36,tip:25,track:0}};
  state.camera={...state.camera,center:[.326,-.115,1.235],span:2.75};
  const ordinary=sceneURL(base,state),linked=new URL(sceneURL(base,{...state,contact:true}));
  assert.equal(linked.searchParams.get('contact'),'loader');
  assert.deepEqual(read(linked,1987),{...read(ordinary,1987),contact:true});
  linked.searchParams.delete('contact');assert.equal(linked.href,ordinary);

  for(const [year,mode,dual] of [[1986,'drive',false],[1987,'parts',false],[1987,'photo',false],[1987,'drive',true]]) {
    const url=sceneURL(base+'?contact=loader',{...scene(year,mode),contact:true,dual});
    assert.equal(new URL(url).searchParams.has('contact'),false,JSON.stringify({year,mode,dual}));
    assert.equal(read(url,year).contact,false);
  }
  for(const value of ['','1','true','Loader','unknown'])assert.equal(read(base+'?model=1987&contact='+value,1987).contact,false);
  for(const [year,mode] of [[1986,'drive'],[1987,'parts'],[1987,'photo']]) {
    assert.equal(read(base+'?model='+year+'&mode='+mode+'&contact=loader',year).contact,false);
  }
  assert.equal(sceneURL(base+'?contact=loader',state),ordinary,'An ordinary scene cannot inherit an inspection request');
});

test('Archival overlay controls normalize bounded opacity, a zero-based landmark and explicit layer choices',()=>{
  const defaults={opacity:55,point:null,layer:'blend',marks:false};
  for(const value of [undefined,null,{}, {opacity:NaN,point:'0',layer:'unknown',marks:'true'},
    {opacity:Infinity,point:4,layer:'MODEL',marks:1}, {opacity:'75',point:-1}]) {
    assert.deepEqual(normalizePhotoOverlay(value),defaults);
  }
  for(const [opacity,expected] of [[-20,0],[0,0],[23.6,24],[100,100],[150,100]]) {
    const input={opacity,point:0,layer:'photo',marks:true};
    assert.deepEqual(normalizePhotoOverlay(input),{opacity:expected,point:0,layer:'photo',marks:true});
    assert.equal(input.opacity,opacity,'Normalizing a link cannot mutate its caller state');
  }
  assert.deepEqual(normalizePhotoOverlay({opacity:42,point:3,layer:'model',marks:false}),
    {opacity:42,point:3,layer:'model',marks:false});
  assert.equal(normalizePhotoOverlay({point:1.5}).point,null);
});

test('An overlay share link preserves the underlying photo scene and cannot leak into another mode or comparison',()=>{
  const keys=['overlay','mix','point','layer','points'];
  const dirty=base+'?overlay=1&mix=87&point=2&layer=model&points=1#archive';
  for(const year of [1986,1987]) {
    const state={...scene(year,'photo'),photo:evidence[year].photos[year===1986?1:2]};
    state.camera={...state.camera,center:[.326,-.115,1.235],span:2.75};
    const ordinary=sceneURL(base,state);
    for(const layer of ['photo','blend','model']) {
      const photoOverlay={opacity:37,point:0,layer,marks:true};
      const shared=new URL(sceneURL(dirty,{...state,photoOverlay}));
      assert.equal(shared.searchParams.get('overlay'),'1');
      assert.equal(shared.searchParams.get('mix'),'37');
      assert.equal(shared.searchParams.get('point'),'0');
      assert.equal(shared.searchParams.get('layer'),layer==='blend'?null:layer);
      assert.equal(shared.searchParams.get('points'),'1');
      assert.deepEqual(read(shared,year),{...read(ordinary,year),photoOverlay});
      for(const key of keys)shared.searchParams.delete(key);
      assert.equal(shared.href,ordinary,'Overlay controls cannot change the main camera, pose, tool, photo or marks');
    }
    const minimal=new URL(sceneURL(dirty,{...state,photoOverlay:{}}));
    assert.equal(minimal.searchParams.get('overlay'),'1');
    for(const key of keys.slice(1))assert.equal(minimal.searchParams.has(key),false,key);
    assert.equal(sceneURL(dirty,state),ordinary,'Closing the overlay discards all previous overlay flags');
    for(const [mode,dual] of [['drive',false],['parts',false],['photo',true]]) {
      const linked=new URL(sceneURL(dirty,{...state,mode,dual,photoOverlay:{opacity:100,point:2,layer:'model',marks:true}}));
      for(const key of keys)assert.equal(linked.searchParams.has(key),false,mode+' '+key);
      assert.equal(read(linked,year).photoOverlay,null);
    }
    const clamped=read(sceneURL(base,{...state,photoOverlay:{opacity:150.5,point:4,layer:'unknown',marks:'1'}}),year);
    assert.deepEqual(clamped.photoOverlay,{opacity:100,point:null,layer:'blend',marks:false});
  }
});

test('Only an exact photo overlay entry flag activates safely parsed control parameters',()=>{
  const photo=base+'?model=1986&mode=photo&photo=1986-fig9';
  const defaults={opacity:55,point:null,layer:'blend',marks:false};
  for(const value of [null,'','0','false','true','2','01','-1']) {
    const url=new URL(photo);if(value!==null)url.searchParams.set('overlay',value);
    assert.equal(read(url,1986).photoOverlay,null,'overlay='+String(value));
  }
  for(const mode of ['drive','parts','unknown']) {
    assert.equal(read(base+'?mode='+mode+'&overlay=1&mix=75&point=0&points=1',1986).photoOverlay,null,mode);
  }
  assert.deepEqual(read(photo+'&overlay=1',1986).photoOverlay,defaults);
  for(const value of ['','NaN','Infinity','0x10','1e2','.5','75px']) {
    assert.equal(read(photo+'&overlay=1&mix='+value,1986).photoOverlay.opacity,55,'mix='+value);
  }
  for(const [value,expected] of [['-9',0],['0',0],['37.6',38],['100',100],['999',100]]) {
    assert.equal(read(photo+'&overlay=1&mix='+value,1986).photoOverlay.opacity,expected,'mix='+value);
  }
  for(const value of ['','-1','4','00','1.0','NaN']) {
    assert.equal(read(photo+'&overlay=1&point='+value,1986).photoOverlay.point,null,'point='+value);
  }
  const restored=read(photo+'&overlay=1&point=3&layer=model&points=1',1986);
  assert.deepEqual(restored.photoOverlay,{opacity:55,point:3,layer:'model',marks:true});
  assert.equal(restored.marks,false,'Overlay points are independent of the main archival marks');
  assert.deepEqual(read(photo+'&overlay=1&layer=unknown&points=true&marks=1',1986).photoOverlay,defaults);
});

test('Explicit 2026 pairs retain their identities when a shared scene is reopened',()=>{
  for (const [year,edition] of [[1986,'v30'],[1987,'v43']]) {
    const state=scene(year,'drive');
    for (const pair of ['v30-v43','v31-v44']) {
      const url=sceneURL(base,{...state,dual:true,dualStudy:pair,version:edition});
      const restored=read(url,year);
      assert.equal(restored.dualStudy,pair);
      assert.equal(restored.version,edition);
      assert.deepEqual(restored.pose,state.pose);
    }
  }
});
