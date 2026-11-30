import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../engine/three.module.min.js';
import {makeMobotV26Lab,BUCKET_TRIAL} from '../models/mobot-engineering-v26-bucket-lab-model.js';
import {makeMobot} from '../models/mobot-engineering-v23-model.js';
import {createPhotoCamera,photoProjections} from '../photo-projection.js';
import {registrations} from '../registrations.js';
import {readFileSync} from 'node:fs';
import {cyclesFor,sampleCycle} from '../cycles.js';
import {assessPose} from '../pose-check.js';
globalThis.document={createElement:()=>({getContext:()=>null})};
const data=JSON.parse(readFileSync(new URL('../research/bucket-profile-study-results.json',import.meta.url),'utf8'));
const close=(x,y,t=1e-7)=>assert(Math.abs(x-y)<t,JSON.stringify({x,y,t}));
const project=(p,key)=>{const q=p.clone().project(createPhotoCamera(key)),[w,h]=photoProjections[key].sourceSize;return [(q.x+1)*w/2,(1-q.y)*h/2]};
test('v26 is a separate uncalibrated candidate; shaft, carrier and bearing axes coincide across tested motion',()=>{
  const base=makeMobot(T,'mobile'),trial=makeMobotV26Lab(T),m=trial.mechanisms,b=m.bucketTrial;
  assert.equal(base.root.userData.version,'v23-research');assert.equal(trial.root.userData.version,'v26-lab');assert.equal(trial.root.userData.bucketTrial.accepted,false);
  assert.equal(trial.root.userData.bucketTrial.tiltDriveReconstructed,false);
  close(m.bucketTilt.position.x,-1.44);close(m.bucketTilt.position.y,-.28);
  assert.equal(b.tiltBearings.length,2);assert.equal(b.tiltBosses.length,2);assert.equal(b.carriers.length,2);
  assert.equal(b.bucketSheets.length,4);assert.equal(b.cheeks.length,2);
  for(let i=0;i<b.sectionXY.length;i++)for(const value of b.sectionXY[i])assert(Number.isFinite(value));
  for(const [lift,tip] of [[-8,-25],[12,0],[36,25],[18.5,-5],[3.75,22.25]]){
    m.setPose({bucket:lift,tip});
    const shaft=b.tiltShaft.getWorldPosition(new T.Vector3()),axis=new T.Vector3(0,0,1);
    for(const [i,bearing] of b.tiltBearings.entries()){
      const p=bearing.getWorldPosition(new T.Vector3()),boss=b.tiltBosses[i].getWorldPosition(new T.Vector3());
      assert(p.distanceTo(boss)<1e-7);
      assert(p.clone().sub(shaft).cross(axis).length()<1e-7);
      assert(Math.abs(p.z-shaft.z)<b.tiltShaft.geometry.parameters.height/2);
      const box=new T.Box3().setFromObject(b.carriers[i],true);
      assert(box.containsPoint(p),'bearing must remain within carrier envelope (not a solid contact proof)');
    }
    assert.equal(m.scoopShell.visible,true);
    const profile=m.sourceProfile();
    close(profile.bucketTiltPivotRelative[0],-1.44);close(profile.bucketTiltPivotRelative[1],-.28);
    assert(Number.isFinite(m.auditBucketPose().minClearanceScene));
  }
});
test('actual v26 cheek corner and end project to the analytical profile trial in both fitted views',()=>{
  const m=makeMobotV26Lab(T).mechanisms,cheek=m.bucketTrial.cheeks.find(o=>o.position.z<0);
  const pos=cheek.geometry.getAttribute('position'),verts=Array.from({length:pos.count},(_,i)=>new T.Vector3().fromBufferAttribute(pos,i)),z=Math.min(...verts.map(v=>v.z));
  for(const [i,fit] of data.final.frames.entries()){
    const key=i?'1987-snow-side':'1987-before-dispatch';m.setPose({...registrations[key].pose,bucket:fit.b,tip:fit.t});
    for(const [xy,expected] of [[[.075,.23],fit.poly[0]],[[-.60,-.21],fit.poly.at(-1)]]){
      const p=verts.find(v=>Math.hypot(v.x-xy[0]*BUCKET_TRIAL.profileScale,v.y-xy[1]*BUCKET_TRIAL.profileScale,v.z-z)<1e-6);
      assert(p,'candidate corner is part of actual mesh');const actual=project(cheek.localToWorld(p.clone()),key);
      assert(Math.hypot(actual[0]-expected[0],actual[1]-expected[1])<.03,JSON.stringify({key,actual,expected}));
    }
  }
});
test('record candidate contact/ground diagnostics on the same teaching poses as v23, without certifying the candidate',()=>{
  const base=makeMobot(T,'mobile'),trial=makeMobotV26Lab(T),summary={samples:0,baseline:{},candidate:{},changed:[],minClearance:{baseline:Infinity,candidate:Infinity}};
  for(const tool of ['gripper','breaker-arm','breaker-loader']){
    base.mechanisms.setWorkTool(tool);trial.mechanisms.setWorkTool(tool);
    for(const cycle of cyclesFor(1987,tool))for(let i=0;i<=120;i++){
      const {pose}=sampleCycle(cycle,i/120);const statuses=[];
      for(const [label,model] of [['baseline',base],['candidate',trial]]){
        model.mechanisms.setPose(pose);const {report,messages}=assessPose(model,tool);
        assert.notEqual(report.status,'unavailable');assert.notEqual(report.status,'broad-only');
        assert.equal(report.allPairsChecked,false);assert(Number.isFinite(report.broad.clearance));
        summary[label][report.status]=(summary[label][report.status]||0)+1;
        summary.minClearance[label]=Math.min(summary.minClearance[label],report.broad.clearance);
        statuses.push({status:report.status,messages});
      }
      summary.samples++;
      if(statuses[0].status!==statuses[1].status)summary.changed.push({tool,cycle:cycle.id,t:i/120,pose,baseline:statuses[0].status,candidate:statuses[1].status,messages:statuses[1].messages});
    }
  }
  console.log('V26_CANDIDATE_DIAGNOSTICS '+JSON.stringify(summary));
  assert.equal(summary.samples,484);
  assert.equal(summary.candidate['clear-in-checked-scope'],484,JSON.stringify(summary));
  assert.deepEqual(summary.changed,[]);
  assert(summary.minClearance.candidate>0);
});

test('full slider grid exposes the new nominal-ground tradeoff of the actual blade probes',()=>{
  const models=[makeMobot(T,'mobile'),makeMobotV26Lab(T)];
  const summary=models.map(model=>{
    const m=model.mechanisms,rows=[],info={below:0,belowTolerance:0,min:Infinity,at:null};
    for(let lift=-8;lift<=36;lift++)for(let tip=-25;tip<=25;tip++){
      const result=m.auditBucketPose(-lift*Math.PI/180,tip*Math.PI/180),c=result.minClearanceScene;
      rows.push(c);
      if(c<0)info.below++;
      if(c<-.005)info.belowTolerance++;
      if(c<info.min){info.min=c;info.at=[lift,tip]}
    }
    return {...info,rows};
  });
  const [a,b]=summary;
  assert.equal(a.rows.length,2295);assert.equal(b.rows.length,2295);
  assert.equal(a.below,253);assert.equal(b.below,293);
  assert.equal(a.belowTolerance,244);assert.equal(b.belowTolerance,284);
  close(a.min,-.3615303093417399,1e-6);close(b.min,-.3075440986712601,1e-6);
  assert.deepEqual(a.at,[-8,25]);assert.deepEqual(b.at,[-8,25]);
  const changes=a.rows.reduce((o,v,i)=>{if(v>=0&&b.rows[i]<0)o.newBelow++;if(v<0&&b.rows[i]>=0)o.recovered++;return o},{newBelow:0,recovered:0});
  assert.deepEqual(changes,{newBelow:50,recovered:10});
  const stats=summary.map(({rows,...s})=>s);
  console.log('V26_BLADE_GRID '+JSON.stringify({samplesPerVersion:2295,baseline:stats[0],candidate:stats[1],changes}));
});
