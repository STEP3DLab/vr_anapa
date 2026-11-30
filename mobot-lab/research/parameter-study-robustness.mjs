import {input,bucketPoint} from './parameter-study.mjs';
function span(lo,hi,step){return Array.from({length:Math.round((hi-lo)/step)+1},(_,i)=>+(lo+i*step).toFixed(8))}

function distance(a,b){return Math.hypot(a[0]-b[0],a[1]-b[1])}

function segmentDistance(p,a,b){const x=b[0]-a[0],y=b[1]-a[1],s=Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*y)/(x*x+y*y||1)));return Math.hypot(p[0]-a[0]-s*x,p[1]-a[1]-s*y)}

function robustTrial(v,b,t,dx=0,dy=0){const profile=[[.075,.23],[.025,.225],[-.352,.123],[-.590,-.143],[-.602,-.182],[-.6,-.21]],poly=profile.map(q=>bucketPoint(v.view,q,b,t,dx,dy)),root=distance(poly[0],v.root),edge=Math.sqrt(v.upper.reduce((s,p)=>s+Math.min(...poly.slice(1).map((z,i)=>segmentDistance(p,poly[i],z)))**2,0)/v.upper.length),tip=distance(poly.at(-1),v.tip),includeTip=v.id==="SKTB2";return {id:v.id,b,t,dx,dy,root,edge,tip,score:Math.sqrt((root**2+edge**2+(includeTip?tip**2:0))/(includeTip?3:2)),includeTip,poly}}

function robustBestPose(v,dx,dy,step){let best=null;for(const b of span(-8,36,step))for(const t of span(-25,25,step)){const row=robustTrial(v,b,t,dx,dy);if(!best||row.score<best.score)best=row}return best}

function robustJoint(views,dx,dy,step){const frames=views.map(v=>robustBestPose(v,dx,dy,step));return {dx,dy,frames,score:Math.sqrt(frames.reduce((s,f)=>s+f.score**2,0)/frames.length)}}

export function runRobustness(views){const base=views.map(v=>robustTrial(v,...v.basePose)),prior=views.map((v,i)=>robustTrial(v,...(i?[-4.75,23]:[10,-6.75]),-.175,0));let coarse=robustJoint(views,0,0,2);for(const dx of span(-.25,.25,.05))for(const dy of span(-.25,.25,.05)){const q=robustJoint(views,dx,dy,2);if(q.score<coarse.score)coarse=q}let refined=robustJoint(views,coarse.dx,coarse.dy,1);for(const dx of span(Math.max(-.25,coarse.dx-.05),Math.min(.25,coarse.dx+.05),.025))for(const dy of span(Math.max(-.25,coarse.dy-.05),Math.min(.25,coarse.dy+.05),.025)){const q=robustJoint(views,dx,dy,1);if(q.score<refined.score)refined=q}return {baseline:base,prior,poseOnly:robustJoint(views,0,0,.25),sharedShift:robustJoint(views,refined.dx,refined.dy,.25),coarse:{dx:coarse.dx,dy:coarse.dy},scope:"SKTB2 visible tip included as one additional equal-weight error term; SKTB4 tip excluded due to snow. No physical calibration; same approximate cameras and profile."}}
export const robustness=()=>runRobustness(input.bucket);
