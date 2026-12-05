import assert from 'node:assert/strict';
import {test} from 'node:test';
import {comparisonURL,readScene,sceneURL} from '../scene-link.js';
import {machines} from '../catalog.js';
const url='https://example.org/lab/?model=1987#lab';
const initial=p=>readScene(new URLSearchParams(p),machines[1987],[],[]);
test('Study and baseline comparison URLs cannot silently replace each other',()=>{
 assert.equal(comparisonURL(url),'https://example.org/lab/?compare=1');
 assert.equal(comparisonURL(url,true),'https://example.org/lab/?compare=1&pair=study');
 for(const [query,d,s] of [['pair=study',false,false],['dual=1&pair=study',true,false],['compare=1&pair=study',true,true],['compare=1&pair=random',true,false]]){
  assert.deepEqual([initial(query).dual,initial(query).dualStudy],[d,s]);
 }
 const opts={year:1987,def:machines[1987],pose:machines[1987].initial,mode:'drive',version:'jaw-only',dualStudy:true};
 assert.equal(new URL(sceneURL(url,{...opts,dual:true})).searchParams.get('pair'),'study');
 assert.equal(new URL(sceneURL(url,{...opts,dual:false})).searchParams.has('pair'),false);
});
