import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../engine/three.module.min.js';
import {modelDefinition} from '../variants.js';
import {assessPose} from '../pose-check.js';
import {resolveLoaderWitness} from '../loader-contact.js';

globalThis.document={createElement:()=>({getContext:()=>null})};
// Independent archived fixture from the 30.11.2026 audit, previously silent
// in the main console because the loader cylinders were outside its scope.
const critical={yaw:-90,arm:25,bucket:36,wrist:115,tip:25,claw:24,track:0};

function vertex(mesh,index,world=false) {
  const point=new T.Vector3().fromBufferAttribute(mesh.geometry.attributes.position,index);
  return world?point.applyMatrix4(mesh.matrixWorld):point;
}
function nearVector(actual,expected) {
  assert.equal(actual.length,3);
  actual.forEach((value,i)=>assert(Math.abs(value-expected[i])<1e-12,`${actual} != ${expected}`));
}
function sourceState(model) {
  const nodes=[],geometries=new Map(),materials=new Map();
  model.root.traverse(node=>{
    nodes.push({node,parent:node.parent,children:[...node.children],geometry:node.geometry,material:node.material,
      state:[node.name,node.visible,...node.position.toArray(),...node.quaternion.toArray(),...node.scale.toArray(),
        ...node.matrix.elements,...node.matrixWorld.elements]});
    if(node.geometry&&!geometries.has(node.geometry))geometries.set(node.geometry,{
      position:Array.from(node.geometry.attributes.position.array),index:node.geometry.index?Array.from(node.geometry.index.array):null
    });
    for(const material of node.material?(Array.isArray(node.material)?node.material:[node.material]):[])if(!materials.has(material))materials.set(material,
      [material.version,material.color?.getHex(),material.emissive?.getHex(),material.opacity,material.transparent,material.visible,material.side,material.wireframe]);
  });
  return {nodes,geometries,materials};
}
function unchanged(model,before) {
  const after=sourceState(model);
  assert.equal(after.nodes.length,before.nodes.length);
  before.nodes.forEach((expected,i)=>{
    const actual=after.nodes[i];
    for(const key of ['node','parent','geometry','material'])assert.equal(actual[key],expected[key]);
    assert.deepEqual(actual.children,expected.children);
    assert.deepEqual(actual.state,expected.state);
  });
  assert.deepEqual(after.geometries,before.geometries);
  assert.deepEqual(after.materials,before.materials);
}

test('The known loader contact reaches the console in all three 1987 revisions; the initial pose stays clear',()=>{
  for(const version of ['baseline','trial','jaw']) {
    const def=modelDefinition(1987,version),model=def.create(T);
    model.mechanisms.setWorkTool('gripper');
    def.pose(model,def.initial);
    const initial=assessPose(model,'gripper');
    assert.equal(initial.report.status,'clear-in-checked-scope',version);
    assert.equal(initial.report.loaderContacts.status,'clear-in-checked-scope');
    assert.equal(initial.report.loaderContacts.broadPairs,0);
    assert.equal(resolveLoaderWitness(model.mechanisms,'gripper',initial.report.loaderContacts.witness),null);
    assert.deepEqual(initial.messages,[]);

    def.pose(model,critical);
    const {messages,report}=assessPose(model,'gripper');
    assert.equal(report.status,'confirmed',version);
    assert(report.scope.contactPairs.includes('active-tool/loader-cylinders'));
    assert.equal(report.loaderContacts.cylinders,4);
    assert.equal(report.loaderContacts.status,'confirmed');
    assert.equal(report.loaderContacts.witness.cylinder,'left-housing');
    assert(report.loaderContacts.witness.normalizedMargin>1e-6);
    assert(report.loaderContacts.witness.point.every(Number.isFinite));
    assert.equal(report.loaderContacts.completeVolumeTest,false);
    assert.equal(report.allPairsChecked,false);
    assert.match(messages.join(' '),/Подтверждено пересечение рабочего органа с приводом погрузчика/);

    def.pose(model,def.initial);
    assert.deepEqual(assessPose(model,'gripper').messages,[],'A previous collision must not leak into the restored pose');
  }
});

test('An overlapping cylinder bound without a strict witness remains unresolved',()=>{
  const def=modelDefinition(1987,'baseline'),model=def.create(T);
  def.pose(model,{...critical,bucket:-8,claw:0,tip:0});
  const {messages,report}=assessPose(model,'gripper');
  assert(report.loaderContacts.broadPairs>0);
  assert.equal(report.loaderContacts.witness,null);
  assert.equal(report.loaderContacts.status,'unresolved');
  assert.equal(resolveLoaderWitness(model.mechanisms,'gripper',report.loaderContacts.witness),null);
  assert.match(messages.join(' '),/Возможен контакт рабочего органа и приводов погрузчика; зазор не установлен/);
});

test('The loader-mounted breaker does not test the hidden carried tool as an independent collision',()=>{
  const def=modelDefinition(1987,'baseline'),model=def.create(T);
  model.mechanisms.setWorkTool('breaker-loader');def.pose(model,critical);
  const {messages,report}=assessPose(model,'breaker-loader');
  assert.equal(model.mechanisms.fingerHead.visible,false);
  assert.equal(report.loaderContacts.status,'not-applicable');
  assert.deepEqual(report.scope.contactPairs,[]);
  assert(!messages.some(message=>/с приводом погрузчика|и приводов погрузчика/.test(message)));
});

test('Unsupported cylinder geometry is reported as unavailable rather than clear',()=>{
  const def=modelDefinition(1987,'baseline'),model=def.create(T);
  def.pose(model,def.initial);
  model.mechanisms.loaderHousings[0].o.geometry.parameters.radialSegments=8;
  const {messages,report}=assessPose(model,'gripper');
  assert.equal(report.loaderContacts.status,'unavailable');
  assert.equal(report.status,'unresolved');
  assert.match(messages.join(' '),/Проверка рабочего органа и приводов погрузчика недоступна/);
});

test('The serialized witness identifies the actual jaw pin and its world triangle without changing the source model',()=>{
  const expectedPoint=[.09797593439786623,.8486354159551374,-.8387464221778679];
  const expectedTriangle=[
    [.010151982034326323,.9062265668673464,-.7125336241197782],
    [.18697483140370366,.7884731901173663,-.9650565554734799],
    [.009408143716193723,.9110682293282708,-.7153121825302102]
  ];
  for(const version of ['baseline','trial','jaw']) {
    const def=modelDefinition(1987,version),model=def.create(T),m=model.mechanisms;
    m.setWorkTool('gripper');def.pose(model,critical);
    const before=sourceState(model);
    const witness=JSON.parse(JSON.stringify(assessPose(model,'gripper').report.loaderContacts.witness));
    const pair=resolveLoaderWitness(m,'gripper',witness);
    assert(pair,version);
    assert.equal(pair.target,m.fingers[0].jawPins[1]);
    assert.equal(pair.cylinder,m.loaderHousings[0].o);
    assert.equal(witness.targetLabel,'Ось широкой губки схвата');
    assert.equal(witness.targetPath.reduce((node,index)=>node.children[index],m.fingerHead),pair.target);
    assert.equal(witness.triangle,0);
    // Independent archived fixture: the pin's first triangle uses these three
    // source vertices, not the clipped polygon returned by the contact solver.
    const indices=[0,1,2].map(i=>pair.target.geometry.index.getX(i));
    assert.deepEqual(indices,[0,21,1]);
    const vertices=indices.map(index=>vertex(pair.target,index,true));
    vertices.forEach((point,i)=>{
      nearVector(point.toArray(),expectedTriangle[i]);
      nearVector(witness.triangleWorld[i],point.toArray());
    });
    nearVector(witness.point,expectedPoint);
    const point=new T.Vector3(...witness.point),triangle=new T.Triangle(...vertices);
    const barycentric=triangle.getBarycoord(point,new T.Vector3());
    assert(barycentric.toArray().every(value=>value>0&&value<1));
    assert(Math.abs(new T.Plane().setFromCoplanarPoints(...vertices).distanceToPoint(point))<1e-12);
    // Validate strict interior against the cylinder's actual triangulated
    // faces, independently of the solver's hard-coded 16 side-plane formula.
    const local=point.clone().applyMatrix4(pair.cylinder.matrixWorld.clone().invert()),geometry=pair.cylinder.geometry;
    for(let i=0;i<geometry.index.count;i+=3) {
      const face=[0,1,2].map(j=>vertex(pair.cylinder,geometry.index.getX(i+j)));
      assert(new T.Plane().setFromCoplanarPoints(...face).distanceToPoint(local)<-1e-6);
    }
    unchanged(model,before);
  }
});

test('Witness resolution rejects malformed, mismatched, or stale identities and geometry',()=>{
  const def=modelDefinition(1987,'baseline'),model=def.create(T),m=model.mechanisms;
  def.pose(model,critical);
  const witness=assessPose(model,'gripper').report.loaderContacts.witness;
  assert(resolveLoaderWitness(m,'gripper',witness));
  const invalid=[
    null,{},
    {...witness,targetPath:[]},{...witness,targetPath:[-1]},{...witness,targetPath:[1.5]},
    {...witness,targetPath:[1000000]},{...witness,targetPath:['17',1]},
    {...witness,targetPath:[17,0]}, // A real, similar pin is still the wrong object.
    {...witness,targetUuid:'another mesh'},{...witness,cylinderUuid:'another cylinder'},
    {...witness,cylinder:'left-rod'},{...witness,cylinder:'unknown-housing'},
    {...witness,tool:'breaker-arm'},{...witness,target:'ExtrudeGeometry'},
    {...witness,targetLabel:'Другая деталь'},
    {...witness,triangle:-1},{...witness,triangle:1},
    {...witness,triangleWorld:[[0,0,0],...witness.triangleWorld.slice(1)]},
    {...witness,triangleWorld:[[0,0],...witness.triangleWorld.slice(1)]},
    {...witness,point:[NaN,0,0]},{...witness,point:[1,2,3]},
    {...witness,normalizedMargin:witness.normalizedMargin/2}
  ];
  for(const candidate of invalid)assert.equal(resolveLoaderWitness(m,'gripper',candidate),null);
  assert.equal(resolveLoaderWitness(m,'breaker-arm',witness),null);
  assert.equal(resolveLoaderWitness(m,'breaker-loader',witness),null);
  const rebuilt=def.create(T);def.pose(rebuilt,critical);
  assert.equal(resolveLoaderWitness(rebuilt.mechanisms,'gripper',witness),null,'A report belongs to its original model instance');
  def.pose(model,{...critical,bucket:-8});
  assert.equal(resolveLoaderWitness(m,'gripper',witness),null,'Moving only the loader invalidates its old witness');
  def.pose(model,def.initial);
  assert.equal(resolveLoaderWitness(m,'gripper',witness),null,'Moving the tool invalidates its old triangle');
});

test('An arm-mounted breaker witness resolves within that tool and stops resolving when it is hidden',()=>{
  const def=modelDefinition(1987,'baseline'),model=def.create(T),m=model.mechanisms;
  m.setWorkTool('breaker-arm');
  def.pose(model,{yaw:-90,arm:25,bucket:-8,wrist:115,claw:0,tip:0,track:0});
  const witness=assessPose(model,'breaker-arm').report.loaderContacts.witness;
  const pair=resolveLoaderWitness(m,'breaker-arm',witness);
  assert(pair);
  assert.equal(pair.target,m.breakerArm.children[2]);
  assert.equal(pair.cylinder,m.loaderScrews[0].o);
  assert.equal(witness.targetLabel,'Деталь отбойного молотка на стреле');
  nearVector(witness.point,[-.1460836078499305,.5057549577956731,-.847403836851528]);
  m.setWorkTool('gripper');
  assert.equal(resolveLoaderWitness(m,'breaker-arm',witness),null);
});
