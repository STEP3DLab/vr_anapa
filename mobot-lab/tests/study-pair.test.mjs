import assert from 'node:assert/strict';
import {test} from 'node:test';
import {comparisonURL,readScene,sceneURL} from '../scene-link.js';
import {machines} from '../catalog.js';
const url='https://example.org/lab/?model=1987#lab';
const initial=p=>readScene(new URLSearchParams(p),machines[1987],[],[]);
test('Unqualified comparisons show the current pair; historical pairs remain explicit',()=>{
 assert.equal(comparisonURL(url),'https://example.org/lab/?compare=1');
 assert.equal(comparisonURL(url,true),'https://example.org/lab/?compare=1&pair=study');
 for(const [query,d,s] of [['pair=study',false,false],['dual=1',true,'v31-v44'],['compare=1',true,'v31-v44'],['compare=1&pair=v30-v43',true,'v30-v43'],['compare=1&pair=archive-audit',true,'archive-audit'],['compare=1&pair=baseline',true,'baseline'],['compare=1&pair=study',true,true],['compare=1&pair=random',true,'v31-v44']]){
  assert.deepEqual([initial(query).dual,initial(query).dualStudy],[d,s]);
 }
 assert.equal(new URL(comparisonURL(url,'baseline')).searchParams.get('pair'),'baseline');
 const opts={year:1987,def:machines[1987],pose:machines[1987].initial,mode:'drive',version:'jaw-only',dualStudy:true};
 assert.equal(new URL(sceneURL(url,{...opts,dual:true})).searchParams.get('pair'),'study');
 assert.equal(new URL(sceneURL(url,{...opts,dual:false})).searchParams.has('pair'),false);
});

test('Comparison snapshots keep two independent views, their zoom and the pair',()=>{
 const one={direction:[0,1,.000001],up:[0,1,0],zoom:1.5};
 const two={direction:[0,0,-1],up:[0,1,0],zoom:.6};
 const cameras={1986:one,1987:two,sync:false};
 const shared=new URL(comparisonURL(url,'archive-audit',cameras));
 const state=initial(shared.search);
 assert.equal(state.dualStudy,'archive-audit');
 assert.equal(state.dualCameras.sync,false);
 assert.deepEqual(state.dualCameras[1987],two);
 assert.equal(state.dualCameras[1986].zoom,1.5);
 assert(Math.abs(state.dualCameras[1986].direction[1]-1)<1e-7);
 const restored=new URL(sceneURL(url,{year:1987,def:machines[1987],pose:machines[1987].initial,mode:'drive',dual:true,dualCameras:state.dualCameras}));
 assert.deepEqual(initial(restored.search).dualCameras,state.dualCameras);
 for(const [key,value] of [['d1986','0,1,0'],['d1987','0,0,999'],['z1986','5.1'],['u1987','bad']]){
  const bad=new URL(shared);bad.searchParams.set(key,value);
  assert.equal(initial(bad.search).dualCameras,null);
 }
 for(const preset of ['iso','side','opposite','front','top']){
  const named=new URL(comparisonURL(url,'archive-audit',{...cameras,preset}));
  assert.equal(named.searchParams.get('preset'),preset);
  assert.equal(initial(named.search).dualCameras.preset,preset);
  assert.deepEqual(initial(named.search).dualCameras[1987],two);
 }
 assert.equal(initial(shared.search).dualCameras.preset,undefined);
 const invalid=new URL(shared);invalid.searchParams.set('preset','constructor');
 assert.equal(initial(invalid.search).dualCameras.preset,undefined);
 assert.equal(initial('compare=1&preset=front').dualCameras,null);
 shared.searchParams.delete('compare');
 assert.equal(initial(shared.search).dualCameras,null);
});


test('A fixed exhibit link opens the same named view with or without 3D',()=>{
 const fixed={preset:'opposite',fixedView:true,sync:true};
 const pair='archive-audit';
 for(const preset of ['iso','side','opposite','front','top']){
  const views={...fixed,preset};
  const link=new URL(comparisonURL(url,pair,views));
  assert.equal(link.search,'?compare=1&pair=archive-audit&view='+preset);
  assert.deepEqual(initial(link.search).dualCameras,views);
  const scene=sceneURL(url,{year:1987,def:machines[1987],pose:machines[1987].initial,mode:'drive',dual:true,dualStudy:pair,dualCameras:views});
  assert.deepEqual(initial(new URL(scene).search).dualCameras,views);
 }
 assert.equal(new URL(comparisonURL(url,'baseline',fixed)).searchParams.has('view'),false);
 for(const invalid of ['compare=1&pair=baseline&view=front','compare=1&view=constructor','compare=1&view=front&d1986=invalid','compare=1&view=front&scale=shared','view=top']){
  assert.equal(initial(invalid).dualCameras,null);
 }
});

test('Default and explicit editions stay distinct for both machines',()=>{
 for(const y of [1986,1987]){
  const read=params=>readScene(new URLSearchParams('model='+y+'&'+params),machines[y],[],[]);
  const current=y===1986?'v31':'v44', previous=y===1986?'v30':'v43';
  assert.equal(read('version='+previous).version,previous);
  const oldLink=sceneURL(url,{year:y,def:machines[y],pose:machines[y].initial,version:previous,mode:'drive'});
  assert.equal(new URL(oldLink).searchParams.get('version'),previous);
  assert.equal(read(new URL(oldLink).searchParams.toString()).version,previous);
  assert.equal(read('').version,current);
  assert.equal(read('version=latest').version,current);
  assert.equal(read('version=archive-audit').version,'archive-audit');
  assert.equal(read('mode=parts').version,'archive-audit');
  const currentLink=sceneURL(url,{year:y,def:machines[y],pose:machines[y].initial,version:current,mode:'drive'});
  assert.equal(read(new URL(currentLink).searchParams.toString()).version,current);
  assert.equal(read('version=baseline').version,'baseline');
  assert.equal(read('version=joint-marks').version,'joint-marks');
  assert.equal(read('mode=photo').version,'baseline');
  const old=sceneURL(url,{year:y,def:machines[y],pose:machines[y].initial,version:'baseline',mode:'drive'});
  assert.equal(new URL(old).searchParams.get('version'),'baseline');
 }
});

test('A baseline comparison keeps the original loader travel on entry',()=>{
 const query='model=1987&pair=baseline&tool=breaker-loader&pose=12,0,4,90,36,0,0';
 for(const flag of ['compare=1','dual=1']){
  const state=initial(query+'&'+flag);
  assert.equal(state.version,'baseline');
  assert.equal(state.pose.bucket,36);
  assert.equal(initial(query+'&'+flag+'&version=v43').version,'v43');
 }
 assert.equal(initial(query).version,'v44');
});
