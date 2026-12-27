// Painted МВТУ badge. Profile traced in normalized coordinates from 1987-front
// and 1987-snow-side. Stroke widths and the tiny gear teeth are estimates.
function artwork(T) {
  const star=[],base=[];
  function polygon(group,points){
    group.push(new T.Shape(points.map(([x,y])=>new T.Vector2(x,y))));
  }
  polygon(star,[[0,.665],[.018,.315],[.043,.164],[.08,.087],[.135,.045],[.235,.024],
    [.5,.013],[.5,-.012],[.173,-.027],[.104,-.041],[.059,-.075],[0,-.183],
    [-.059,-.075],[-.104,-.041],[-.173,-.027],[-.5,-.012],[-.5,.013],
    [-.235,.024],[-.135,.045],[-.08,.087],[-.043,.164],[-.018,.315]]);
  // The letters rise towards the centre and face outwards on both cheeks.
  function letter(cx,paths){
    for(const path of paths){

      const pts=path.map(([x,y])=>{
        const u=cx+x*.112;
        return new T.Vector2(u,.202-.63*u*u+y*.097);
      });
      for(let i=1;i<pts.length;i++){
        const a=pts[i-1],b=pts[i];
        const d=b.clone().sub(a).normalize().multiplyScalar(.013);
        const n=new T.Vector2(-d.y,d.x);
        const u=a.clone().addScaledVector(d,-.7),v=b.clone().addScaledVector(d,.7);
        polygon(star,[u.clone().add(n),v.clone().add(n),v.sub(n),u.sub(n)].map(q=>q.toArray()));
      }
    }
  }
  letter(-.42,[[[-.5,0],[-.5,1],[0,.43],[.5,1],[.5,0]]]);
  letter(-.218,[[[-.43,0],[-.43,1],[.16,1],[.4,.85],[.4,.67],[.17,.5],[-.43,.5]],
    [[.17,.5],[.47,.36],[.47,.15],[.21,0],[-.43,0]]]);
  letter(.218,[[[-.48,1],[.48,1]],[[0,1],[0,0]]]);
  letter(.42,[[[-.48,1],[-.08,.38],[.14,.38]],[[.48,1],[0,.1],[-.19,0],[-.41,0]]]);
  const arc=(x,h)=>[x,1.05-Math.sqrt(1.25**2-x*x)-h];
  function stripe(x0,x1,h0,h1,n){
    const row=h=>Array.from({length:n+1},(_,i)=>arc(x0+(x1-x0)*i/n,h));
    polygon(base,[...row(h0),...row(h1).reverse()]);
  }
  stripe(-.49,.49,0,.018,28);
  stripe(-.49,.49,.032,.068,28);
  for(let i=-3;i<=3;i++)stripe(i*.142-.043,i*.142+.043,.067,.09,3);
  return [star,base];
}

export function paintMvtu(T,body){
  const [star,base]=artwork(T);
  const paint=new T.MeshStandardMaterial({color:0xf1eddb,side:T.DoubleSide,roughness:.88});
  paint.name='МВТУ им. Н. Э. Баумана · светлая эмаль';
  function replace(mesh,shapes,point){
    const g=new T.ShapeGeometry(shapes);
    const pos=g.attributes.position;
    mesh.updateMatrix();
    const inverse=mesh.matrix.clone().invert();
    for(let i=0;i<pos.count;i++){
      const v=point(pos.getX(i),pos.getY(i)).applyMatrix4(inverse);
      pos.setXYZ(i,v.x,v.y,v.z);
    }
    g.computeVertexNormals();
    mesh.geometry=g;
    mesh.material=paint;
    mesh.userData.visualOnly=true;
    mesh.userData.badge='МВТУ';
  }
  for(const o of body.children){
    if(o.name==='Верхняя дуга знака')o.visible=false;
    if(o.name==='Светлый знак с лучом на верхней крышке'){
      // Long ray towards the front of the chassis. The tip follows the shoulder.
      replace(o,[...star,...base],(x,y)=>{
        const u=.436-y*.274;
        return new T.Vector3(u,.86865-1.6*Math.max(0,.275-u)**2,-.261-x*.351);
      });
    }
  }
  const ends=body.children.filter(o=>o.name==='Светлый знак на торце кожуха');
  for(const side of [-1,1]){
    const pair=ends.filter(o=>Math.sign(o.position.z)===side);
    if(pair.length!==2)continue;
    const bounds=new T.Box3();
    for(const o of pair){
      o.updateMatrix();o.geometry.computeBoundingBox();
      bounds.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrix));
    }
    const center=bounds.getCenter(new T.Vector3()),width=bounds.max.x-bounds.min.x;
    const point=(x,y)=>new T.Vector3(center.x+side*x*width,center.y+(y-.1875)*width,center.z+side*.0006);
    replace(pair[0],star,point);replace(pair[1],base,point);
  }
}
