// Research-only, C-class computational broad phase; not a historical collision model.
// v23 remains unchanged. Every mesh pair in the three named groups is examined.
// A positive axis gap is sufficient for disjoint AABBs; overlap is NOT a surface hit.
// This module does not certify omitted frame/arm/actuator/track pairs or physical safety.
export function classifyPair(a,b,eps=1e-9){
  if(!Number.isFinite(eps)||eps<0)throw new RangeError('eps');
  const valid=g=>g && Array.isArray(g.boxes) && g.boxes.length>0 && !g.incomplete && g.boxes.every(q=>q.min.length===3&&q.max.length===3&&q.min.every((x,i)=>Number.isFinite(x)&&Number.isFinite(q.max[i])&&x<=q.max[i]));
  if(!valid(a)||!valid(b))return {state:'unknown',pairs:0,candidates:[]};
  const candidates=[];let pairs=0,minGap=Infinity;
  for(const x of a.boxes)for(const y of b.boxes){
    pairs++;
    const gap=Math.max(...x.min.map((v,i)=>Math.max(y.min[i]-x.max[i],v-y.max[i])));
    if(gap<=eps)candidates.push({a:x.name,b:y.name,axisGap:gap});
    else minGap=Math.min(minGap,gap);
  }
  return {state:candidates.length?'candidate':'clear',pairs,candidates,minAxisGap:candidates.length?null:minGap};
}
export function checkCoverage(groups,eps){
  return [['head','working'],['head','hood'],['working','hood']].map(([a,b])=>({a,b,...classifyPair(groups[a],groups[b],eps)}));
}
export function selfTest(){
  const q=(name,min,max)=>({name,min,max});
  const g=(...boxes)=>({boxes,incomplete:false});
  const a=g(q('a',[0,0,0],[1,1,1]));
  const b=g(q('b',[2,0,0],[3,1,1]));
  const touch=g(q('touch',[1,0,0],[2,1,1]));
  const inside=g(q('inside',[.1,.1,.1],[.2,.2,.2]));
  const near=g(q('near',[1+1e-10,0,0],[2,1,1]));
  const diagonal=g(q('diag',[.9,2,.9],[1.5,3,1.5]));
  const tests=[
    ['gap',classifyPair(a,b).state==='clear'],
    ['touch not clear',classifyPair(a,touch).state==='candidate'],
    ['containment not clear',classifyPair(a,inside).state==='candidate'],
    ['epsilon',classifyPair(a,near).state==='candidate'],
    ['separated in one axis',classifyPair(a,diagonal).state==='clear'],
    ['empty unknown',classifyPair(a,g()).state==='unknown'],
    ['incomplete unknown',classifyPair(a,{...b,incomplete:true}).state==='unknown'],
    ['invalid vertex unknown',classifyPair(a,g(q('invalid',[NaN,0,0],[1,1,1]))).state==='unknown'],
    ['all pairs',checkCoverage({head:a,working:b,hood:touch}).map(x=>x.state).join(',')==='clear,candidate,candidate'],
    ['all mesh pairs',classifyPair(g(...a.boxes,...b.boxes),touch).pairs===2],
    ['empty head does not skip loader-hood',checkCoverage({head:g(),working:b,hood:touch}).map(x=>x.state).join(',')==='unknown,unknown,candidate']
  ];
  if(tests.some(x=>!x[1]))throw new Error(JSON.stringify(tests));
  return tests;
}

export function collectWorldBoxes(T,group){
  const boxes=[];let incomplete=!group;
  if(!group)return {boxes,incomplete};
  group.traverseVisible(o=>{
    if(!o.isMesh)return;
    const attr=o.geometry?.attributes?.position;
    if(o.isSkinnedMesh||!attr||!attr.count){incomplete=true;return;}
    const path=[];let p=o;
    while(p!==group&&p.parent){path.unshift(p.parent.children.indexOf(p));p=p.parent;}
    const name=[group.name,...path,o.name||o.geometry.type].join('/');
    const addBox=(matrix,suffix='')=>{
      const box=new T.Box3(),v=new T.Vector3();
      for(let i=0;i<attr.count;i++)box.expandByPoint(v.fromBufferAttribute(attr,i).applyMatrix4(matrix));
      boxes.push({name:name+suffix,min:box.min.toArray(),max:box.max.toArray()});
    };
    if(o.isInstancedMesh){
      const local=new T.Matrix4(),world=new T.Matrix4();
      for(let j=0;j<o.count;j++){o.getMatrixAt(j,local);world.multiplyMatrices(o.matrixWorld,local);addBox(world,'#'+j);}
    }else addBox(o.matrixWorld);
  });
  return {boxes,incomplete};
}

export function inspectThreeGroups(T,robot){
  const m=robot.mechanisms;
  const tool=robot.root.userData.activeWorkTool;
  if(!['gripper','breaker-arm','breaker-loader'].includes(tool))throw new Error('unknown tool '+tool);
  robot.root.updateMatrixWorld(true);
  const hood=robot.meshes.find(o=>o.name.startsWith('Кожух с плоской'));
  const groups={
    head:collectWorldBoxes(T,m.gripper),
    working:collectWorldBoxes(T,tool==='breaker-loader'?m.breakerLoader:m.scoopShell),
    hood:collectWorldBoxes(T,hood)
  };
  return {tool,meshCounts:Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,v.boxes.length])),coverage:checkCoverage(groups)};
}

// Run only on assembled, unhidden, non-exploded model. No rendering side effects.
// Even in breaker-loader mode m.gripper retains the fixed head;
// traverseVisible excludes the inactive tool subgroups.
