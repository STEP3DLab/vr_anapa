import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import * as T from '../engine/three.module.min.js';
import {modelDefinition} from '../variants.js';
import {profileFit} from '../research/profile-fit.mjs';
import {comparisonURL,readScene} from '../scene-link.js';

const read=file=>readFileSync(new URL('../'+file,import.meta.url));
const json=file=>JSON.parse(read(file));
function csv(file){
  const [header,...rows]=read(file).toString().trim().split(/\r?\n/);
  const fields=line=>Array.from(line.matchAll(/(?:^|;)("(?:[^"]|"")*"|[^;]*)/g),
    ([,v])=>v.startsWith('"')?v.slice(1,-1).replaceAll('""','"'):v);
  const names=fields(header);
  return rows.map(line=>Object.fromEntries(fields(line).map((v,i)=>[names[i],v])));
}
test('Fixed cohorts and all three score components reconcile with the public ledger',()=>{
  const master=csv('data/variant-rating.csv'),audit=csv('data/profile-audit.csv'),cheek=csv('data/cheek-revision.csv'),exterior=csv('data/exterior-revision.csv'),edges=csv('data/plate-edges-revision.csv');
  assert.equal(master.length,127);assert.equal(audit.length,127);
  for(const [year,old,now,n,base,sum] of [[1986,'v17','v18',57,3996,4002],[1987,'v29','v30',63,4419,4422],[1987,'v30','v31',63,4422,4425],[1986,'v18','v19',57,4002,4005],[1987,'v31','v32',63,4425,4425],[1986,'v19','v20',57,4005,4005],[1987,'v32','v33',63,4425,4426]]){
    const rows=master.filter(r=>+r['Год']===year),checks=(['v20','v33'].includes(now)?edges:['v19','v32'].includes(now)?exterior:now==='v31'?cheek:audit).filter(r=>+r['Год']===year);
    assert.equal(rows.length,year===1986?61:66);
    assert.equal(checks.length,rows.length);
    const original=rows.map(r=>r[old+' балл /100']),current=rows.map(r=>r[now+' балл /100']);
    assert.deepEqual(current.map(x=>x==='н/о'),original.map(x=>x==='н/о'));
    assert.equal(current.filter(x=>x!=='н/о').length,n);
    const total=list=>list.reduce((acc,x)=>acc+(x==='н/о'?0:Number(x)),0);
    assert.equal(total(original),base);assert.equal(total(current),sum);
    for(const [i,r] of rows.entries()){
      const a=checks[i];assert.equal(a['Деталь'],r['Деталь']);
      for(const [version,label] of [[old,'До'],[now,'После']]){
        const components=['контур /40','пропорции /30','детали /30'].map(k=>{
          assert.equal(a[label+' '+k],r[version+' '+k]);return Number(a[label+' '+k]);
        });
        assert.equal(a[label+' /100'],r[version+' балл /100']);
        if(current[i]!=='н/о'){
          assert(components.every((x,j)=>Number.isInteger(x)&&x>=0&&x<=[40,30,30][j]));
          assert.equal(components.reduce((x,y)=>x+y),Number(a[label+' /100']));
        }
      }
      assert(a['Погрешность и единицы']&&a['Прямые источники']&&a['Что остаётся допущением или какой кадр нужен']);
    }
  }
});
test('Registered controls reproduce both accepted components and the rejected whole cheek',()=>{
  const observed=profileFit(),report=json('research/profile-results.json');
  assert.deepEqual(observed,report);
  const old=observed['v29-lab'].S06,accepted=observed['v30-lab'].S06,trial=observed['whole-cheek-trial'].S06;
  assert.equal(accepted.knee.errorPx,old.knee.errorPx);
  assert(accepted.root.errorPx<old.root.errorPx && accepted.externalBearing.errorPx<old.externalBearing.errorPx);
  assert(trial.knee.errorPx>old.knee.errorPx && trial.heel.errorPx>old.heel.errorPx);
  assert.equal(accepted.liftAxis.observed,null);
  for(const f of ['S05','S08']){
    const oldShape=observed['v29-lab'][f],partial=observed['v30-lab'][f],complete=observed['v31-lab'][f];
    assert.deepEqual(complete,oldShape);
    assert(complete.shapeResidualPx<complete.readBoundPx && partial.shapeResidualPx>partial.readBoundPx);
  }
  assert(observed['v31-lab'].S06.heel.errorPx<accepted.heel.errorPx);
  assert.equal(observed['v31-lab'].S06.knee.errorPx,accepted.knee.errorPx);
  assert.equal(observed['v18-lab'].F9.mast.workshopCamera.centreError,-71.67);
  assert.equal(observed['v18-lab'].F9.mast.workshopCamera.absoluteWidthError,9.12);
  assert(observed['v18-lab'].F9.traverse.errorPx<observed['v17-lab'].F9.traverse.errorPx);
});
test('Both rotating bucket cheeks and the visible stubs stay seated on the carrier through inclination and tool switches',()=>{
  const def=modelDefinition(1987,'profile');
  for(const id of ['profile','profile-docking','cheek-profile']){
    const model=modelDefinition(1987,id).create(T),k=model.mechanisms;
    const receiver=model.root.getObjectByName('Стыковочная воронка с опорами');
    const stubs=k.scoopShell.children.filter(o=>o.name==='Наружный конец оси ковша');
    const cheeks=k.scoopShell.children.filter(o=>o.geometry?.type==='ExtrudeGeometry'&&!o.name&&Math.abs(o.position.z)>.72);
    assert.equal(stubs.length,2);assert.equal(cheeks.length,2);
    const prior=modelDefinition(1987,'workshop').create(T).mechanisms.bucketTilt.position;
    for(const mode of ['gripper','breaker-arm','breaker-loader','gripper']){
      k.setWorkTool(mode);assert.equal(receiver.visible,id==='profile-docking'&&mode==='gripper');
      assert.equal(k.breakerArm.visible,mode==='breaker-arm');assert.equal(k.breakerLoader.visible,mode==='breaker-loader');
      assert.equal(k.fingerHead.visible,mode!=='breaker-arm');
      assert.equal(k.scoopShell.visible,true);
      const field=id!=='profile-docking'&&mode==='gripper';
      assert.equal(k.bucketTilt.position.x,field?-1.395:prior.x);
      for(const [bucket,tip] of [[-8,-25],[12,3],[22,0],[36,25]]){
        def.pose(model,{...def.initial,bucket,tip});
        const p=k.sourceProfile().bucketProbes;
        const worldHeight=Math.min(...p.map(({x,y,z})=>k.scoopShell.localToWorld(new T.Vector3(x,y,z)).y));
        assert(Math.abs(worldHeight-k.auditBucketPose().lowestPoint.y)<1e-6);
        for(const stub of stubs){
          const side=Math.sign(stub.position.z);
          const origin=k.scoopShell.localToWorld(new T.Vector3(0,0,side*1.2));
          const axis=k.scoopShell.localToWorld(new T.Vector3()).sub(origin).normalize();
          const ray=new T.Raycaster(origin,axis);
          assert(ray.intersectObject(cheeks.find(o=>Math.sign(o.position.z)===side)).length,'shaft misses sheet');
          const carrier=k.bucketLift.children.find(o=>o.geometry?.type==='CylinderGeometry'&&
            Math.abs(o.position.x-k.bucketTilt.position.x)<1e-6&&Math.sign(o.position.z)===side);
          assert(carrier);
          const centre=carrier.getWorldPosition(new T.Vector3()), stubCentre=stub.getWorldPosition(new T.Vector3());
          assert(ray.ray.distanceToPoint(centre)<1e-6 && ray.ray.distanceToPoint(stubCentre)<1e-6,JSON.stringify({id,mode,bucket,tip,side,centre:centre.toArray(),stub:stubCentre.toArray(),off:ray.ray.distanceToPoint(centre)}));
        }
      }
    }
  }
});
test('Release GLBs contain static, versioned, nonmetric exhibits and the new pair has a stable deep link',()=>{
  for(const [year,v] of [[1986,'v18'],[1987,'v30'],[1987,'v31']]){
    const bytes=read('downloads/mobot-'+year+'-'+v+'.glb');assert.equal(bytes.toString('ascii',0,4),'glTF');
    assert.equal(bytes.readUInt32LE(8),bytes.length);
    const verified=json(v==='v31'?'research/cheek-release.json':'research/profile-release.json').models[year].glb;
    assert.equal(createHash('sha256').update(bytes).digest('hex'),verified.sha256);
    assert.equal(verified.errors+verified.warnings,0);
    const asset=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
    const metadata=asset.scenes[0].extras.reconstruction;
    assert.equal(metadata.code,v+'-lab');assert.equal(metadata.physicalScaleKnown,false);
    assert.equal(new URL(metadata.sceneURL).searchParams.get('version'),v==='v31'?'cheek-profile':'profile');
    assert(!asset.animations?.length && asset.meshes.length>400);
    if(year===1987)assert(!asset.nodes.some(n=>n.name?.includes('Стыковочная воронка')));
    const pair=v==='v31'?'contour':'profile',def=modelDefinition(year,v==='v31'?'cheek-profile':'profile');
    const u=new URL(comparisonURL('https://example.test/',pair));
    assert.equal(readScene(u.searchParams,def,[],[]).dualStudy,pair);
  }
});
