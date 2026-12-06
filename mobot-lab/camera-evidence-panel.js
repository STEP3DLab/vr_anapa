const svgNS='http://www.w3.org/2000/svg';
export const cameraEvidence=Object.freeze({
  dispatch:{name:'СКТБ № 2 · перед отправкой',size:[2786,2106],close:[1035,615,700,560],
    file:'./media/observations/1987-before-dispatch.jpg',points:[[1190,901,1512,731],[1245,1068,1610,865]]},
  snow:{name:'СКТБ № 4 · снежный кадр',size:[2782,1993],close:[890,565,640,540],
    file:'./media/observations/1987-snow-side.jpg',points:[[940,750,1280,907]]}
});
export function projectedAngle([x1,y1,x2,y2]){
  return Math.atan2(Math.abs(y2-y1),Math.abs(x2-x1))*180/Math.PI;
}

export function setupCameraEvidence(params) {
  if(params.get('model')!=='1987')return;
  const get=id=>document.getElementById(id);
  const archive=get('cameraArchive'),pair=get('cameraCompare'),toggle=get('archiveToggle');
  const picture=get('archivePicture'),marks=get('archiveMarks'),photo=get('archiveImage');
  const crop=get('archiveCrop'),lines=get('archiveLines');
  const tabs=[...archive.querySelectorAll('[data-photo]')];
  let key=params.get('evidence')==='snow'?'snow':'dispatch',close=true,marked=true;
  function draw(){
    const frame=cameraEvidence[key], [w,h]=frame.size;
    photo.setAttribute('width',w);photo.setAttribute('height',h);
    photo.setAttribute('href',frame.file);
    picture.setAttribute('viewBox',(close?frame.close:[0,0,w,h]).join(' '));
    get('archiveTitle').textContent=frame.name;
    get('archiveCaption').textContent=frame.name+' · '+frame.points.map(line=>projectedAngle(line).toFixed(1).replace('.',',')+'°').join(' и ')+' в плоскости кадра';
    get('archiveFull').href=frame.file;
    const layer=[];
    for(const [x1,y1,x2,y2] of frame.points){
      for(const klass of ['trace-outline','trace-line']){
        const l=document.createElementNS(svgNS,'line');
        for(const [key,num] of Object.entries({x1,y1,x2,y2}))l.setAttribute(key,num);
        l.setAttribute('class',klass);layer.push(l);
      }
      for(const [x,y] of [[x1,y1],[x2,y2]]){
        const c=document.createElementNS(svgNS,'circle');
        c.setAttribute('cx',x);c.setAttribute('cy',y);c.setAttribute('r',7);layer.push(c);
      }
    }
    marks.replaceChildren(...layer);
    marks.toggleAttribute('data-off',!marked);
    for(const t of tabs)t.setAttribute('aria-pressed',String(t.dataset.photo===key));
    crop.setAttribute('aria-pressed',String(close));
    lines.setAttribute('aria-pressed',String(marked));
  }
  function show(open) {
    archive.hidden=!open;
    pair.classList.toggle('with-archive',open);
    toggle.setAttribute('aria-expanded',String(open));
    toggle.textContent=open?'Скрыть архивный кадр':'Сравнить с архивным кадром';
    if(open)draw();
  }
  toggle.hidden=false;
  toggle.onclick=()=>show(archive.hidden);
  for(const t of tabs)t.onclick=()=>{key=t.dataset.photo;draw();};
  crop.onclick=()=>{close=!close;draw();};
  lines.onclick=()=>{marked=!marked;draw();};
  photo.addEventListener('error',()=>{get('archiveNote').textContent='Кадр не загрузился. Открой полный снимок по ссылке под кадром.';});
  show(['dispatch','snow'].includes(params.get('evidence')));
}
