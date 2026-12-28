import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../engine/three.module.min.js';
import {createDust} from '../mission-dust.js';
import {Cleanup} from '../cleanup.js';
import {Survey} from '../survey.js';

for(const first of [true,false]){
  test('Particle events follow contacts and resets, '+(first?1986:1987),()=>{
    const yard=new T.Group(),dust=createDust(T,yard,first),work=new Cleanup(first);
    const points=yard.children[0],events=points.geometry.attributes.eventData;
    assert.equal(dust.step(.01,work),false);
    assert.equal(points.visible,false);
    work.rocks[1].x+=.15;
    assert.equal(dust.step(.05,work),true);
    assert.equal(events.getW(0)>0,true);
    assert.ok(Math.abs((first?1:-1)*work.rocks[1].x-points.geometry.attributes.position.getX(0))<.00001);
    dust.step(2,work);
    assert.equal(points.visible,false);
    work.falling=true;dust.step(.05,work);
    work.falling=false;dust.step(.05,work);
    assert.equal(points.visible,true);
    work.reset();dust.step(.05,work);
    assert.equal(points.visible,false);
    assert.equal(events.array.some(Boolean),false);
    const survey=new Survey();
    dust.step(.01,null,survey);
    for(let i=0;i<200;i++){
      survey.forward+=.045;dust.step(.04,null,survey);
    }
    assert.equal(points.visible,true);
    assert.equal(events.count,480);
    assert.equal(yard.children.length,1);
    survey.reset();dust.step(.1,null,survey);
    assert.equal(points.visible,false);
  });
}
test('Offline manifest includes the complete effects chain',()=>{
  const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
  const worker=read('offline-worker.js');
  const release=worker.match(/const release=(\d+)/)[1];
  for(const name of ['mission-graphics.js','mission-surface.js','mission-dust.js','mission-optics.js']){
    assert.ok(worker.includes("'"+name+"'")&&read(name).length>0,name);
  }
  for(const page of ['1987.html','index.html'])
    assert.ok(read(page).includes('name="mobot-release" content="'+release+'"'));
});
