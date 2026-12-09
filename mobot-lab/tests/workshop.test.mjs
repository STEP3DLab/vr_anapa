import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../engine/three.module.min.js';
import {workshopFit} from '../research/workshop-fit.mjs';
import {modelDefinition} from '../variants.js';
import {assessPose} from '../pose-check.js';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
test('Workshop measurements reproduce in the historical cameras, including residual errors', () => {
  const result = workshopFit();
  assert.deepEqual(result, JSON.parse(read('research/workshop-results.json')));
  const control = '1986-fig9';
  assert(result.mast['v17-lab'][control].absoluteWidthError < 10);
  assert(result.mast['v16-lab'][control].absoluteWidthError > 50);
  assert(Math.abs(result.mast['v17-lab'][control].centreError) > 70);
  assert(result.aperture['v17-lab'][control].error < 2);
  assert(result.aperture['v16-lab'][control].error > 17);
  const snow = '1987-snow-side';
  assert(result.loader['v29-lab'][snow].meanError < 18);
  assert(result.loader['v28-lab'][snow].meanError > 94);
  assert(result.distalTube[snow].endpointErrors.every(e => e > 17 && e < 25));
});

test('Workshop scores retain the same assessed positions for both robots', () => {
  const page = read('variants-audit.html');
  function scores(version) {
    return [...page.matchAll(new RegExp('data-version="'+version+'" data-score="([^"]+)"','g'))].map(m=>m[1]);
  }
  for(const [prior,current,count,total] of [['v16','v17',57,3996],['v28','v29',63,4419]]){
    const old=scores(prior),values=scores(current);
    assert.deepEqual(values.map(x=>x==='н/о'),old.map(x=>x==='н/о'));
    const graded=values.filter(x=>x!=='н/о').map(Number);
    assert.equal(graded.length,count);
    assert.equal(graded.reduce((a,b)=>a+b),total);
  }
});

test('Every registered workshop mesh is attached and has finite geometry', () => {
  for(const year of [1986,1987]){
    const model=modelDefinition(year,'workshop').create(T);
    const all=new Set();
    model.root.traverse(o=>{
      if(!o.isMesh)return;
      all.add(o);
      const positions=o.geometry.attributes.position;
      o.geometry.computeBoundingBox();
      assert(positions.count>0 && o.geometry.boundingBox.min.toArray().every(Number.isFinite) &&
        o.geometry.boundingBox.max.toArray().every(Number.isFinite),o.name);
    });
    const registered=model.objects??model.meshes;
    assert.equal(registered.length,all.size);
    for(const mesh of registered)assert(all.delete(mesh),mesh.name);
  }
});

test('The 1986 two lifting rods finish at their moving eyes throughout loader travel', () => {
  const def=modelDefinition(1986,'workshop'),model=def.create(T);
  const axes=model.sections['Рама и округлый кожух'].children.filter(o=>o.name==='Подъёмный привод на раме');
  const eyes=model.mechanisms.loader.children.filter(o=>o.name==='Проушина привода на рычаге');
  assert.equal(axes.length,2);assert.equal(eyes.length,2);
  for(const loader of [0,4,8,12,16]){
    def.pose(model,{...def.initial,loader,tip:15});
    for(const [i,axis] of axes.entries()){
      const rod=axis.getObjectByName('Выступающая часть штока подъёма');
      const end=rod.localToWorld(new T.Vector3(0,.5,0));
      assert(end.distanceTo(eyes[i].getWorldPosition(new T.Vector3()))<1e-6);
    }
  }
});

test('The side-mounted breaker keeps the bucket, working jaws and both spring ends connected', () => {
  const def=modelDefinition(1987,'workshop'),model=def.create(T),k=model.mechanisms;
  const receiver=model.root.getObjectByName('Стыковочная воронка с опорами');
  const spring=model.root.getObjectByName('Наклонная разгрузочная пружина');
  for(const [tool,jaw,channel,arm] of [['breaker-loader',true,false,false],['breaker-arm',false,false,true],
    ['gripper',true,true,false],['breaker-loader',true,false,false]]){
    k.setWorkTool(tool);
    assert.equal(k.scoopShell.visible,true);assert.equal(k.fingerHead.visible,jaw);
    assert.equal(receiver.visible,channel);assert.equal(k.breakerArm.visible,arm);
    assert.equal(k.breakerLoader.visible,tool==='breaker-loader');
  }
  for(const bucket of [-8,0,16,36]){
    def.pose(model,{...def.initial,bucket,claw:16});
    const end=spring.localToWorld(new T.Vector3(.28,0,0));
    const near=k.bucketLift.children.find(o=>o.name==='Наружный палец крепления пружины' && o.position.z<0);
    const eye=near.getWorldPosition(new T.Vector3());
    assert(Math.hypot(end.x-eye.x,end.y-eye.y)<1e-6);
    assert(Math.abs(Math.abs(end.z-eye.z)-.017)<1e-6);
  }
  const {report}=assessPose(model,'breaker-loader');
  assert(report.scope.contactPairs.includes('active-tool/loader-cylinders'));
  assert.equal(report.loaderContacts.cylinders,4);
  const old=modelDefinition(1987,'docking').create(T);
  old.mechanisms.setWorkTool('breaker-loader');
  assert.equal(old.mechanisms.scoopShell.visible,false);
  assert.equal(old.mechanisms.fingerHead.visible,false);
});

test('Workshop release preserves both study and reference models and links archive originals without copying new crops', () => {
  const release=read('release.html'),audit=read('variants-audit.html'),worker=read('offline-worker.js');
  assert.match(release,/href="\.\/\?compare=1&amp;pair=study">Открыть v17 и v29 рядом/);
  assert.match(release,/href="\.\/\?compare=1&amp;pair=baseline">Открыть базовые v7 и v23/);
  assert.match(release,/class="release-primary" href="\.\/\?compare=1">Сравнить машины в 3D/);
  assert.match(audit,/не к точности размеров/);
  assert.match(audit,/href="https:\/\/tass\.ru\/interviews\/27220349"/);
  for(const stem of ['mast-fig6','loader-t01','front-fig9','docking-s12','hood-s08']){
    assert(!audit.includes('media/compare/'+stem+'.webp'));
    assert(!worker.includes('media/compare/'+stem+'.webp'));
  }
});
