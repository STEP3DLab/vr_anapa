import * as T from '../engine/three.module.min.js';
import {makeMobot1986V14Lab} from '../models/mobot-ch-hv-1986-v14-hood-silhouette-lab-model.js';
import {makeMobot1986V15Lab,jawMarkName} from '../models/mobot-ch-hv-1986-v15-jaw-marks-lab-model.js';
import assert from 'node:assert/strict';
import {test} from 'node:test';
test('1986 v15 marks stay on two observed faces and retain the v14 mesh and pose audit',()=>{
 const a=makeMobot1986V14Lab(T),b=makeMobot1986V15Lab(T);
let markers=[];b.root.traverse(o=>{if(o.name===jawMarkName)markers.push(o)});
assert.equal(markers.length,4);assert(markers.every(o=>o.userData.visualOnly&&o.parent.position.z>0));
for(const mark of markers){
 const {x,y}=mark.position;
 const curve=mark.parent.geometry.parameters.shapes.getPoints(8);
 function inside(px,py){let val=false;for(let i=0,j=curve.length-1;i<curve.length;j=i++){const a=curve[i],b=curve[j];if((a.y>py)!=(b.y>py)&&px<(b.x-a.x)*(py-a.y)/(b.y-a.y)+a.x)val=!val;}return val;}
 for(let k=0;k<24;k++){const a=k*Math.PI/12;assert(inside(x+.0105*Math.cos(a),y+.0105*Math.sin(a)));}
}
function ref(m){const ms=[];m.root.traverse(o=>{if(o.isMesh&&o.name!==jawMarkName)ms.push([o.name,[...o.matrixWorld.elements],[...o.geometry.attributes.position.array]])});return ms;}
let n=0;
for(const yaw of [-180,-90,0,90,180])for(const boom of [0,8,16,24,32])for(const grab of [0,8,16,24,32]){
 const state={yaw,boom,grab};a.setPose(state);b.setPose(state);
 a.root.updateMatrixWorld(true);b.root.updateMatrixWorld(true);
 assert.deepEqual(ref(a),ref(b));
 assert.deepEqual(b.auditPose(),a.auditPose());
 n++;
}
 assert.equal(n,125);
});
