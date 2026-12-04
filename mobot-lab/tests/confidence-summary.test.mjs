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
 assert.equal(summary.length,14);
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
