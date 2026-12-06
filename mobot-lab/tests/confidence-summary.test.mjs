import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
const show=n=>n.toFixed(2).replace('.',',');
test('Published averages reconcile with each scored matrix row, excluding ungraded rows',()=>{
 const page=read('variants-audit.html');
 const scores=new Map();
 for(const [,version,score] of page.matchAll(/data-version="([^"]+)" data-score="([^"]+)"/g)){
  const all=scores.get(version)||[];
  all.push(score==='н/о'?null:+score);
  scores.set(version,all);
 }
 const summary=[...page.matchAll(/data-summary-version="([^"]+)">.*?<\/th><td>([^<]+)<\/td><td>([^<]+)<\/td><td>(\d+) из (\d+)<\/td>/g)];
 assert.deepEqual(summary.map(row=>row[1]),['v7','v8','v9','v10','v11','v12','v13','v14','v15','v16','v17','v18','v19','v20','v22','v23a','v24','v25a','v26a','v27a','v28a','v29a','v23','v24b','v25','v27','v28','v29','v30','v31','v32','v33','v34','v35','v36','v37','v38','v39','v40','v41','v26','floor']);
 assert.equal(summary.length,scores.size);
 let base;
 for(const [,version,avg,diff,available,total] of summary){
  const a=scores.get(version), numeric=a.filter(x=>x!==null);
  const mean=numeric.reduce((sum,v)=>sum+v,0)/numeric.length;
  if(['v7','v23'].includes(version))base=mean;
  assert.equal(+available,numeric.length,version);
  assert.equal(+total,a.length,version);
  assert.equal(avg,show(mean),version);
  assert.equal(diff,(mean>base?'+':'')+show(mean-base),version);
 }
});
