import test from 'node:test';
import assert from 'node:assert/strict';
import {stopDrill} from '../precision.js';
import {results,recordPass,clearPasses} from '../training-log.js';
test('Two braked stops are required, with yaw and cross-track tolerances',()=>{
 const d=stopDrill();d.start();
 for(const a of [[0,.35,0,false],[.029,.37,0,true],[0,.35,.1,true],[0,0,0,true]]){
   d.check(...a);assert.equal(d.phase,1)
 }
 d.check(.0,.32,0,true);assert.equal(d.phase,2);
 d.check(0,.35,0,true);assert.equal(d.phase,2);
 d.check(.01,.02,Math.PI*2,true);assert.equal(d.phase,3);
 assert.match(d.message(),/30 и 22 мм/);d.reset();assert.equal(d.phase,0)
});
test('Autoplay and mixed drives never overwrite independent passes or another vehicle',()=>{
 const cache=new Map();
 globalThis.localStorage={getItem:k=>cache.get(k),setItem:(k,v)=>cache.set(k,v),removeItem:k=>cache.delete(k)};
 recordPass(1986,'clear','manual','A');recordPass(1986,'clear','auto','B');recordPass(1986,'clear','mixed','C');
 recordPass(1987,'clear','auto','D');recordPass(1986,'clear','auto','E');
 assert.deepEqual(results(1986,'clear').map(r=>r.summary).sort(),['A','C','E']);
 clearPasses(1986);assert.deepEqual(results(1986,'clear'),[]);assert.equal(results(1987,'clear')[0].summary,'D');
 delete globalThis.localStorage;assert.deepEqual(results(1986,'clear'),[]);
});
