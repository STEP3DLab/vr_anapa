// Run from the repository root with Node 22+: node mobot-lab/research/raised-sequence.mjs
// Uses the mesh collection and contact checks from the 4 December comparative audit.
import {pathToFileURL} from 'node:url';
import * as T from '../../mobot-assets/three.core.min.js';
import {makeMobot} from '../../mobot-engineering-v23-model.js';
import {makeMobot as makeTrial} from '../models/mobot-engineering-v25-jaw-edge-lab-model.js';
import {makeMobotV26Lab} from '../models/mobot-engineering-v26-bucket-lab-model.js';
import {contact} from '../engine/contact.js';
import {initial} from '../../research/mobot/1987/night-20261118/poses.js';
globalThis.document={createElement:()=>({getContext:()=>null})};
// C-class research only. Selected pairs on one linearly sampled path, no physical calibration.
const EPS=1e-9;
function collect(T,root){
  if(!root)throw Error('missing group');
  const out=[];
  root.traverseVisible(o=>{
    if(!o.isMesh)return;
    const attr=o.geometry?.attributes?.position;
    if(!attr?.count||o.isSkinnedMesh)throw Error('unsupported mesh');
    const path=[];let q=o;
    while(q!==root){path.unshift(q.parent.children.indexOf(q));q=q.parent}
    function add(matrix,suffix=''){
      const points=Array.from({length:attr.count},(_,i)=>new T.Vector3().fromBufferAttribute(attr,i).applyMatrix4(matrix));
      if(points.some(p=>!p.toArray().every(Number.isFinite)))throw Error('invalid point');
      out.push({object:o,name:[root.name,...path,o.name||o.geometry.type].join('/')+suffix,points,box:new T.Box3().setFromPoints(points)});
    }
    if(o.isInstancedMesh){
      const local=new T.Matrix4();
      for(let i=0;i<o.count;i++){o.getMatrixAt(i,local);add(new T.Matrix4().multiplyMatrices(o.matrixWorld,local),'#'+i)}
    }else add(o.matrixWorld);
  });
  if(!out.length)throw Error('empty group');return out;
}
function triangle(T,m,face){
  const ix=m.object.geometry.index?.array;
  return new T.Triangle(...[0,1,2].map(j=>m.points[ix?ix[3*face+j]:3*face+j]));
}
function axisGap(a,b){
  return Math.max(...['x','y','z'].map(k=>Math.max(a.min[k]-b.max[k],b.min[k]-a.max[k])));
}
// A positive gap on any unit normal separates every vertex and its convex hull.
function certificate(T,a,b){
  for(const m of [a,b]){
    const n=(m.object.geometry.index?.count??m.points.length)/3;
    for(let i=0;i<n;i++){
      const tr=triangle(T,m,i);if(tr.getArea()<1e-14)continue;
      const normal=tr.getNormal(new T.Vector3());
      const span=q=>q.points.reduce(([lo,hi],p)=>{const d=p.dot(normal);return [Math.min(lo,d),Math.max(hi,d)]},[Infinity,-Infinity]);
      const u=span(a),v=span(b),gap=Math.max(v[0]-u[1],u[0]-v[1]);
      if(gap>EPS)return {axis:normal.toArray(),gap,intervals:[u,v]};
    }
  }
  return null;
}
function narrow(T,contact,a,b){
  if(axisGap(a.box,b.box)>EPS)return {state:'box-clear'};
  // Exact triangle intersection only: near touch within EPS remains unresolved unless witnessed.
  const hit=contact(a,b);
  if(hit){
    const point=new T.Vector3(...hit.point);
    const errors=[a,b].map((m,i)=>triangle(T,m,hit.faces[i]).closestPointToPoint(point,new T.Vector3()).distanceTo(point));
    if(errors.every(e=>e<=EPS))return {state:'surface-witness',hit,errors};
  }
  const proof=certificate(T,a,b);
  return proof?{state:'axis-clear',proof}:{state:'unresolved'};
}
function run(T,make,contact,initial,{steps=20,start={},end={},tools=['gripper','breaker-arm','breaker-loader']}={}){
  const cases=[];
  const origin={...initial,...start};
  const target={arm:25,wrist:115,claw:0,bucket:36,tip:25,...end};
  for(const tool of tools)
    for(let step=0;step<=steps;step++){
      const values=Object.fromEntries(Object.entries(target).map(([k,v])=>[k,origin[k]+(v-origin[k])*step/steps]));
      cases.push({name:String(step),tool,values:{...origin,...values},kind:'linear-sample'});
    }
  const rows=[],details=[],totals={};
  for(const quality of ['desktop','mobile']){
    const r=make(T,quality),m=r.mechanisms;
    for(const c of cases){
      m.setWorkTool(c.tool);m.setPose({...initial,...c.values});r.root.updateMatrixWorld(true);
      const groups={head:collect(T,m.gripper),working:collect(T,c.tool==='breaker-loader'?m.breakerLoader:m.scoopShell),hood:collect(T,r.meshes.find(o=>o.name.startsWith('Кожух с плоской')))};
      for(const [a,b] of [['head','working'],['head','hood'],['working','hood']]){
        const counts={};const row={quality,name:c.name,kind:c.kind,tool:c.tool,pose:{...initial,...c.values},pair:a+'/'+b,counts};
        for(const x of groups[a])for(const y of groups[b]){
          const result=narrow(T,contact,x,y);const s=result.state;
          counts[s]=(counts[s]??0)+1;totals[s]=(totals[s]??0)+1;
          if(s!=='box-clear')details.push({quality,name:c.name,tool:c.tool,pair:row.pair,a:x.name,b:y.name,...result});
        }
        row.state=counts['surface-witness']?'surface-witness':counts.unresolved?'unresolved':'clear-in-checked-scope';rows.push(row);
      }
    }
  }
  return {rows,details,totals,groupTotals:rows.reduce((a,r)=>(a[r.state]=(a[r.state]??0)+1,a),{})};
}
function selfTest(T,contact){
  const geom=new T.BoxGeometry(1,1,1);
  const mesh=(name,x,y,z,scale=1)=>{const o=new T.Mesh(geom);o.name=name;o.position.set(x,y,z);o.scale.setScalar(scale);o.updateMatrixWorld(true);return collect(T,o)[0]};
  const a=mesh('a',0,0,0);
  const tests=[
    ['disjoint',narrow(T,contact,a,mesh('b',2,0,0)).state==='box-clear'],
    ['intersect',narrow(T,contact,a,mesh('b',.5,.25,0)).state==='surface-witness'],
    ['touch',narrow(T,contact,a,mesh('b',1,0,0)).state==='surface-witness'],
    ['contained remains unresolved',narrow(T,contact,a,mesh('b',0,0,0,.2)).state==='unresolved']
  ];
  if(tests.some(t=>!t[1]))throw Error(JSON.stringify(tests));return tests;
}
export const referenceVariants=[['v23',makeMobot],['v24b',(t,q)=>makeTrial(t,q)],['v25',(t,q)=>makeTrial(t,q,{jawEdgeTrial:true})],['v26',makeMobotV26Lab]];
export function measureVariant(make,options={}){
  return run(T,make,contact,initial,options);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const tests=selfTest(T,contact);
  const results=Object.fromEntries(referenceVariants.map(([id,make])=>[id,measureVariant(make)]));
  console.log(JSON.stringify({tests,results},null,2));
}
