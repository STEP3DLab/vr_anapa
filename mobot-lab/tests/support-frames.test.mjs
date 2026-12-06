import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../engine/three.module.min.js';
import {modelDefinition} from '../variants.js';
import {photographedBoomPose} from '../scene-link.js';
import {supportFramesFit} from '../research/support-frames-fit.mjs';

const make=(year,version)=>modelDefinition(year,version).create(T);
const rows=file=>JSON.parse(readFileSync(new URL('../research/'+file,import.meta.url)));

test('Frozen chassis cameras reproduce both the gains and the rejected positions',()=>{
  const results=supportFramesFit();
  assert.deepEqual(results,rows('support-frames-results.json'));
  const current=results['v25a-lab'],prior=results['v24-lab'],trial=results['v25a-exp'];
  for(const frame of ['M02','F6','F9']){
    assert.deepEqual(current[frame].cradle,prior[frame].cradle);
    assert.equal(current[frame].cable.widthPx,trial[frame].cable.widthPx);
    assert(current[frame].cable.widthErrorPx<prior[frame].cable.widthErrorPx);
    for(const [i,disc] of current[frame].roadFaces.entries()){
      assert(disc.heightErrorPx<prior[frame].roadFaces[i].heightErrorPx);
      assert.deepEqual(disc.centrePx,prior[frame].roadFaces[i].centrePx);
    }
  }
  assert(current.F9.cable.crownErrorPx>prior.F9.cable.crownErrorPx);
  assert(trial.F6.cradle.capCentreErrorPx<prior.F6.cradle.capCentreErrorPx);
  assert(trial.F9.cradle.mouthErrorPx>prior.F9.cradle.mouthErrorPx);
  for(const [oldId,newId,frame] of [['v36-lab','v37-lab','S04'],['v36-snow','v37-snow','S06']]){
    const a=results[oldId][frame],b=results[newId][frame];
    assert(b.carrier.rmsEdgePx<a.carrier.rmsEdgePx);
    assert.equal(b.carrier.tiltCentreErrorPx,a.carrier.tiltCentreErrorPx);
    assert(b.foot.widthErrorPx<a.foot.widthErrorPx);
  }
});

function sheetDistance(plate,world){
  const local=plate.worldToLocal(world.clone()), vertices=plate.geometry.attributes.position;
  const face=new T.Triangle(),nearest=new T.Vector3();
  let distance=Infinity;
  for(let i=0;i<vertices.count;i+=3){
    face.a.fromBufferAttribute(vertices,i);
    face.b.fromBufferAttribute(vertices,i+1);
    face.c.fromBufferAttribute(vertices,i+2);
    distance=Math.min(distance,face.closestPointToPoint(local,nearest).distanceTo(local));
  }
  return distance;
}

test('The cable reaches both nose sheets and only the photographed wheel faces grow',()=>{
  const m=make(1986,'support-frames'),old=make(1986,'outer-faces');
  const loop=m.root.getObjectByName('Петля кабеля у оголовка стрелы');
  for(const pose of [{boom:0,yaw:0},{boom:16,yaw:90},{boom:32,yaw:-135}]){
    m.setPose(pose);
    m.root.updateMatrixWorld(true);
    for(const t of [0,1]){
      const point=loop.geometry.parameters.path.getPoint(t);
      const sheet=m.mechanisms.boom.children.find(o=>o.name==='Наружная щека концевой панели стрелы'&&Math.sign(o.position.z)===Math.sign(point.z));
      assert(sheetDistance(sheet,loop.localToWorld(point))<loop.geometry.parameters.radius);
    }
  }
  const wheels=(model,side)=>model.sections['Борт '+side].children.filter(o=>o.getObjectByName('Нижний круговой элемент'));
  for(const side of [-1,1]){
    const before=wheels(old,side),after=wheels(m,side);
    assert.equal(after.length,7);
    for(const [i,wheel] of after.entries()){
      const face=wheel.getObjectByName('Лицевой диск'),rubber=wheel.getObjectByName('Нижний круговой элемент');
      const radius=face.scale.x*face.geometry.parameters.radiusTop;
      assert(radius<rubber.geometry.parameters.radiusTop);
      assert.equal(face.scale.x>before[i].getObjectByName('Лицевой диск').scale.x,side===1);
      assert.deepEqual(wheel.position.toArray(),before[i].position.toArray());
    }
  }
  assert.equal(photographedBoomPose(1986,'support-frames',{boom:17,loader:9}).boom,32);
  assert.equal(photographedBoomPose(1986,'yoke-trial',{boom:8}).boom,0);
  assert.equal(photographedBoomPose(1986,'outer-faces',{boom:17}).boom,17);
});

test('The field carrier spans its pins, clears the tracks and restores each stand assembly',()=>{
  for(const version of ['support-frames','supports-snow']){
    const def=modelDefinition(1987,version),m=def.create(T),k=m.mechanisms;
    const prior=make(1987,version==='supports-snow'?'faces-snow':'outer-faces');
    const carrier=(model,side)=>model.mechanisms.bucketLift.children.find(o=>o.geometry?.type==='ExtrudeGeometry'&&!o.name&&Math.sign(o.position.z)===side);
    const near=carrier(m,-1),far=carrier(m,1);
    const outline=mesh=>mesh.geometry.parameters.shapes.getPoints(16).map(p=>p.toArray());
    const foot=model=>model.parts.turret.getObjectByName('Отбортованная пята открытой стойки');
    for(const tool of ['gripper','breaker-arm','breaker-loader','gripper']){
      k.setWorkTool(tool);
      prior.mechanisms.setWorkTool(tool);
      assert.deepEqual(outline(far),outline(carrier(prior,1)));
      if(tool!=='gripper'){
        assert.deepEqual(outline(near),outline(carrier(prior,-1)));
        assert.deepEqual(foot(m).position.toArray(),foot(prior).position.toArray());
        assert.equal(foot(m).scale.x,foot(prior).scale.x);
        continue;
      }
      const profile=new T.Mesh(near.geometry,new T.MeshBasicMaterial({side:T.DoubleSide}));
      const cap=k.bucketLift.getObjectByName('Круглая накладка бокового рычага');
      for(const {x,y} of [k.bucketTilt.position,cap.position,new T.Vector3(0,0,0)]){
        const ray=new T.Raycaster(new T.Vector3(x,y,1),new T.Vector3(0,0,-1));
        assert(ray.intersectObject(profile).length>=2,'Both faces of the plate must cover the pin');
      }
      for(const bucket of [-8,0,6,12,18,24,30,36]){
        def.pose(m,{...def.initial,bucket});
        m.root.updateMatrixWorld(true);
        const carrierBounds=new T.Box3().setFromObject(near);
        assert(carrierBounds.max.z<new T.Box3().setFromObject(m.parts.tracks).min.z);
        const spring=m.parts.body.getObjectsByProperty('name','Витая часть пружины')
          .find(part=>part.getWorldPosition(new T.Vector3()).z<0);
        assert(new T.Box3().setFromObject(spring).max.z<carrierBounds.min.z);
      }
      assert(foot(m).scale.x<foot(prior).scale.x);
      const bolts=m.parts.turret.children.filter(o=>o.name==='Видимая головка на полке открытой стойки');
      assert.equal(bolts.length,8);
      for(const bolt of bolts){
        const shelf=m.parts.turret.children.find(o=>o.name===foot(m).name&&Math.sign(o.position.z)===Math.sign(bolt.position.z));
        assert(Math.abs(bolt.position.x-shelf.position.x)+.009<shelf.geometry.parameters.width*shelf.scale.x/2);
        assert(bolt.visible);
      }
    }
  }
});

test('Both score deltas belong to the original cohort and each GLB has the reported digest',async()=>{
  const {createHash}=await import('node:crypto');
  const report=rows('support-frames-release.json').models;
  for(const [year,before,after,n,criteria] of [[1986,4008,4009,57,[0,1,0]],[1987,4429,4431,63,[1,1,0]]]){
    const r=report[year];
    assert.deepEqual([r.sumBefore,r.sumAfter,r.scored,r.newlyScored],[before,after,n,0]);
    assert.deepEqual(r.criteriaAfter.map((v,i)=>v-r.criteriaBefore[i]),criteria);
    const bytes=readFileSync(new URL('../'+r.glb.file,import.meta.url));
    assert.equal(bytes.readUInt32LE(8),bytes.length);
    assert.equal(createHash('sha256').update(bytes).digest('hex'),r.glb.sha256);
  }
});
