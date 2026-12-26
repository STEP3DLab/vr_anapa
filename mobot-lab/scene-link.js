export const CURRENT_EDITION='v31-v44';
export const currentVersion=year=>year===1986?'v31':'v44';
const isExhibit=pair=>pair===CURRENT_EDITION||pair==='v30-v43'||pair==='archive-audit';
const validVersion=(year,id)=>id===currentVersion(year)||id===(year===1986?'v30':'v43')||id==='baseline'||id==='trial'||(year===1986&&['cover','cover-only','rim-tone','cover-ring','camera-cheek','hood-silhouette','jaw-marks','front-equipment','heel-trial','workshop','profile','exterior','plate-edges','photo-details','folds-frame','outer-faces','support-frames','lift-surfaces','outer-hardware','joint-marks','archive-audit','boom-demo','yoke-trial'].includes(id))||(year===1987&&['jaw','bucket','jaw-only','docking','workshop','profile','profile-docking','cheek-profile','exterior','plate-edges','photo-details','snow-details','folds-frame','frame-snow','outer-faces','faces-snow','support-frames','supports-snow','lift-surfaces','outer-hardware','joint-marks','archive-audit','lift-surfaces-snow'].includes(id));
export function resolveSceneVersion(params, year) {
  if(params.get('mode')==='photo')return 'baseline';
  const requested=params.get('version');
  // Select the historical travel limits before reading poses in old comparison URLs.
  if(!requested && (params.get('compare')==='1'||params.get('dual')==='1') && params.get('pair')==='baseline')return 'baseline';
  if(!requested&&(params.get('mode')==='parts'||params.get('contact')==='loader'))return 'archive-audit';
  if(!requested || requested==='latest')return currentVersion(year);
  return validVersion(year,requested)?requested:'baseline';
}
const comparisonPresets=['iso','side','opposite','front','top'];
const comparisonPairs=['baseline','profile','contour','exterior','plate-edges','photo-details','folds-frame','boom-lift','outer-faces','support-frames','lift-surfaces','outer-hardware','joint-marks','archive-audit','v30-v43',CURRENT_EDITION];
function resolveComparisonPair(params, dual) {
  if(!dual)return false;
  const pair=params.get('pair');
  if(pair==='study')return true;
  return comparisonPairs.includes(pair)?pair:CURRENT_EDITION;
}
function writeComparisonPair(params,pair) {
  if(pair===true||comparisonPairs.includes(pair))params.set('pair',pair===true?'study':pair);
}
// A shared scene can carry a pose from a legacy build with a freely moving boom.
export function photographedBoomPose(year, version, pose) {
  if (year !== 1986 || !['support-frames','lift-surfaces','outer-hardware','joint-marks','archive-audit','yoke-trial'].includes(version) ||
      !pose || pose.boom === 0 || pose.boom === 32) return pose;
  return {...pose, boom:pose.boom >= 16 ? 32 : 0};
}
const views = ['iso','side','front','top'];
export const tools = ['gripper','breaker-arm','breaker-loader'];
const cycleIds = ['grapple','gripper','loader','breaker-arm','breaker-loader','raised-route'];

export function normalizePhotoOverlay(value={}) {
  return {opacity:Number.isFinite(value?.opacity)?Math.max(0,Math.min(100,Math.round(value.opacity))):55,
    point:Number.isInteger(value?.point)&&value.point>=0&&value.point<=3?value.point:null,
    layer:['photo','blend','model'].includes(value?.layer)?value.layer:'blend',marks:value?.marks===true};
}

export function photoKey(photo) {
  return photo.file.split('/').at(-1).replace(/\.webp$/, '');
}
function vector(text) {
  if (!text || !/^-?[\d.]+,-?[\d.]+,-?[\d.]+$/.test(text)) return null;
  const v = text.split(',').map(Number), length = Math.hypot(...v);
  return length > .98 && length < 1.02 ? v.map(n => n/length) : null;
}
function centre(text) {
  if(!text||!text.split(',').every(n=>/^-?\d+(\.\d+)?$/.test(n)))return null;
  const values=text?.split(',').map(Number);
  return values?.length===3&&values.every(n=>Number.isFinite(n)&&Math.abs(n)<=50)?values:null;
}
export function readScene(params, def, photos, parts) {
  const mode = ['drive','parts','photo'].includes(params.get('mode')) ? params.get('mode') : 'drive';
  const photo = Math.max(0,photos.findIndex(p => photoKey(p) === params.get('photo')));
  const part = parts.find(p => p.id === params.get('part'))?.id || parts[0]?.id;
  const raw = params.get('pose')?.split(',');
  let pose = null;
  if (raw?.length === def.joints.length && raw.every(n => /^-?\d+(\.\d+)?$/.test(n) && Number.isFinite(Number(n)))) {
    pose = Object.fromEntries(def.joints.map(([key,,min,max],i) => [key, Math.max(min, Math.min(max, Number(raw[i])))]));
  }
  const direction = vector(params.get('dir')), up = vector(params.get('up'));
  const safeUp = up && direction && Math.abs(up.reduce((v,n,i)=>v+n*direction[i],0)) < .998 ? up : undefined;
  const zoom = Number(params.get('z'));
  const center=centre(params.get('center')),span=Number(params.get('span'));
  const camera = direction || views.includes(params.get('view')) ? {
    direction, up:safeUp, view:views.includes(params.get('view')) ? params.get('view') : null,
    zoom:zoom >= .4 && zoom <= 5 ? zoom : 1, detail:mode==='parts' && params.get('detail')==='1'
  } : null;
  if(camera&&center&&span>=.03&&span<=50){camera.center=center;camera.span=span;}
  const year=Number(params.get('model'))||(def.joints.some(([key])=>key==='grab')?1986:1987);
  const version=resolveSceneVersion(params,year);
  pose=photographedBoomPose(year,version,pose);
  const rawExplosion=params.get('explode');
  const explosion=mode==='parts'&&rawExplosion&&/^-?\d+(\.\d+)?$/.test(rawExplosion)?Math.max(0,Math.min(100,Math.round(Number(rawExplosion)))):0;
  const photoOverlay=mode==='photo'&&params.get('overlay')==='1'?normalizePhotoOverlay({
    opacity:/^-?\d+(\.\d+)?$/.test(params.get('mix')||'')?Number(params.get('mix')):undefined,
    point:/^[0-3]$/.test(params.get('point')||'')?Number(params.get('point')):null,
    layer:params.get('layer'),marks:params.get('points')==='1'
  }):null;
  const cycle = mode==='drive' && cycleIds.includes(params.get('cycle')) ? params.get('cycle') : null;
  const dual=params.get('compare')==='1'||params.get('dual')==='1';
  const dualStudy=resolveComparisonPair(params,dual);
  return {cycle,explosion,version,photoOverlay,dual,dualStudy,dualCameras:dual?readComparisonCameras(params,isExhibit(dualStudy)):null,contact:year===1987&&mode==='drive'&&params.get('contact')==='loader',mode,photo,part,pose,tool:tools.includes(params.get('tool')) ? params.get('tool') : 'gripper',camera,marks:params.get('marks')==='1',isolated:mode==='parts'&&params.get('isolate')==='1'};
}

// Keep two independent, bounded camera views without locking the fit to a
// particular screen size. A snapshot deliberately does not store animation.
function comparisonView(p, year) {
  const direction=vector(p.get('d'+year)), up=vector(p.get('u'+year));
  const zoom=Number(p.get('z'+year));
  if(!direction||!up||!(zoom>=.4&&zoom<=5))return null;
  const cross=direction.map((_,i)=>direction[(i+1)%3]*up[(i+2)%3]-direction[(i+2)%3]*up[(i+1)%3]);
  if(Math.hypot(...cross)<5e-7)return null;
  return {direction,up,zoom};
}
export function readComparisonCameras(p,allowFixedView=false) {
  const a=comparisonView(p,1986), b=comparisonView(p,1987);
  const preset=p.get('preset'), fixed=p.get('view');
  // Short exhibit links describe only a fixed viewpoint, with no claim
  // about zoom or matching scale. A broken full snapshot remains invalid.
  if(allowFixedView&&comparisonPresets.includes(fixed)&&
    !['d1986','u1986','z1986','d1987','u1987','z1987','sync','scale','preset'].some(key=>p.has(key)))
    return {preset:fixed,fixedView:true,sync:true};
  return a&&b?{1986:a,1987:b,sync:p.get('sync')!=='0',...(p.get('scale')==='shared'?{sharedScale:true}:{}),...(comparisonPresets.includes(preset)?{preset}:{})}:null;
}
function writeComparisonCameras(p,cameras,allowFixedView=false) {
  if(!cameras?.[1986]||!cameras?.[1987]){
    if(allowFixedView&&cameras?.fixedView===true&&comparisonPresets.includes(cameras.preset))p.set('view',cameras.preset);
    return;
  }
  for(const year of [1986,1987]){
    const {direction,up,zoom}=cameras[year];
    p.set('d'+year,direction.map(n=>Number(n.toFixed(6))).join(','));
    p.set('u'+year,up.map(n=>Number(n.toFixed(6))).join(','));
    p.set('z'+year,zoom.toFixed(4));
  }
  if(cameras.sync===false)p.set('sync','0');
  if(cameras.sharedScale===true)p.set('scale','shared');
  if(comparisonPresets.includes(cameras.preset))p.set('preset',cameras.preset);
}

// The normal and experimental pairs use distinct, shareable addresses.
export function comparisonURL(base, study=false,cameras=null) {
  const url=new URL(base);url.search='';url.hash='';url.searchParams.set('compare','1');
  writeComparisonPair(url.searchParams,study);
  writeComparisonCameras(url.searchParams,cameras,!study||isExhibit(study));
  return url.href;
}

// The accepted longitudinal axes differ by a half-turn around Y. Rotate
// the up vector too, preserving the camera basis at oblique/top views.
export function orientComparisonCamera(state, fromSide, toSide) {
  const sign=toSide/fromSide;
  const rotate=v=>v.map((n,i)=>i===1?n:n*sign);
  return {direction:rotate(state.direction),up:rotate(state.up),zoom:state.zoom};
}

export function sceneURL(base, {year,def,version='baseline',mode,photo,part,pose,tool,camera,marks,isolated,explosion=0,dual,dualStudy=false,dualCameras=null,contact=false,photoOverlay=null,cycle=null}) {
  const url = new URL(base); url.search = ''; url.hash = '';
  const p = url.searchParams; p.set('model',year);
  if(validVersion(year,version))p.set('version',version);
  if (dual === true) {p.set('compare','1');writeComparisonPair(p,dualStudy);}
  if(dual===true)writeComparisonCameras(p,dualCameras,!dualStudy||isExhibit(dualStudy));
  if (contact===true&&year===1987&&mode==='drive'&&!dual) p.set('contact','loader');
  if (mode !== 'drive') p.set('mode',mode);
  if (mode==='drive'&&!dual&&!contact&&cycleIds.includes(cycle)) p.set('cycle',cycle);
  if (mode === 'photo') { p.set('photo',photoKey(photo)); if (marks) p.set('marks','1'); }
  if (mode==='photo'&&photoOverlay&&!dual) {
    const state=normalizePhotoOverlay(photoOverlay);p.set('overlay','1');
    if(state.opacity!==55)p.set('mix',String(state.opacity));
    if(state.point!==null)p.set('point',String(state.point));
    if(state.layer!=='blend')p.set('layer',state.layer);
    if(state.marks)p.set('points','1');
  }
  if (mode === 'parts') p.set('part',part);
  if (mode === 'parts' && isolated) p.set('isolate','1');
  if(mode==='parts'&&Number.isFinite(explosion)&&explosion>0)p.set('explode',String(Math.min(100,Math.round(explosion))));
  if (year===1987 && tool!=='gripper') p.set('tool',tool);
  p.set('pose',def.joints.map(([key])=>+pose[key].toFixed(3)).join(','));
  if (camera) {
    if (camera.view) p.set('view',camera.view);
    else p.set('dir',camera.direction.map(n=>+n.toFixed(4)).join(','));
    if (camera.up.some((n,i)=>Math.abs(n-[0,1,0][i])>.001)) p.set('up',camera.up.map(n=>+n.toFixed(4)).join(','));
    if (Math.abs(camera.zoom-1)>.001) p.set('z',camera.zoom.toFixed(3));
    if (camera.detail && mode==='parts') p.set('detail','1');
    if(camera.center?.length===3&&camera.center.every(Number.isFinite)&&Number.isFinite(camera.span)){
      p.set('center',camera.center.map(n=>+n.toFixed(5)).join(','));p.set('span',camera.span.toFixed(5));
    }
  }
  return url.href;
}
