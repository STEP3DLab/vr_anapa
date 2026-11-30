// Diagnostic translation only, not a model or physical dimension.
export const input=[
  {
    "id": "fig6",
    "camera": {
      "azimuth": 12.446,
      "elevation": 6.3285,
      "roll": -4.942,
      "pxPerSceneUnit": 358.2804,
      "cx": 647.0176,
      "cy": 1013.3862
    },
    "width": 1456,
    "photo": [
      293,
      467
    ],
    "readingUncertainty": 7,
    "original": {
      "yaw": 33.882,
      "boom": 0,
      "top": [
        259.07,
        398.55
      ],
      "pinFitPx": 0.18
    },
    "patch": {
      "yaw": 42.86,
      "boom": 0,
      "top": [
        297.92,
        410.96
      ],
      "pinFitPx": 44.38
    }
  },
  {
    "id": "fig9",
    "camera": {
      "azimuth": 142.169,
      "elevation": 5.0511,
      "roll": -9.1701,
      "pxPerSceneUnit": 284.2629,
      "cx": 474.8576,
      "cy": 953.2623
    },
    "width": 864,
    "photo": [
      243,
      345
    ],
    "readingUncertainty": 8,
    "original": {
      "yaw": 110.863,
      "boom": 32,
      "top": [
        226.17,
        200.63
      ],
      "pinFitPx": 11.33
    },
    "patch": {
      "yaw": -178.99,
      "boom": 31.72,
      "top": [
        245.36,
        241.3
      ],
      "pinFitPx": 0
    }
  }
];
export function matrix(v,reading){const rad=x=>x*Math.PI/180;const p=v.camera,a=rad(p.azimuth),e=rad(p.elevation),r=rad(p.roll),yaw=rad(v[reading].yaw);const h=[Math.cos(a),0,-Math.sin(a)],u=[-Math.sin(a)*Math.sin(e),Math.cos(e),-Math.cos(a)*Math.sin(e)];const right=h.map((x,i)=>x*Math.cos(r)-u[i]*Math.sin(r)),up=u.map((x,i)=>x*Math.cos(r)+h[i]*Math.sin(r));const dot=(x,y)=>x.reduce((s,n,i)=>s+n*y[i],0);const axes=[[Math.cos(yaw),0,-Math.sin(yaw)],[0,-1,0],[Math.sin(yaw),0,Math.cos(yaw)]];return [axes.map(d=>p.pxPerSceneUnit*dot(right,d)),axes.map(d=>-p.pxPerSceneUnit*dot(up,d))]}

export function report(views,reading,delta){const frames=views.map(v=>{const M=matrix(v,reading),point=v[reading].top.map((x,i)=>x+M[i].reduce((s,n,j)=>s+n*delta[j],0));const e=Math.hypot(point[0]-v.photo[0],point[1]-v.photo[1]);return {id:v.id,point,error:e,percentWidth:e/v.width*100}});return {delta,extension:delta[1]+.105,frames,score:Math.hypot(...frames.map(f=>f.percentWidth))/Math.sqrt(frames.length)}}

function solve(A,b){const n=A[0].length,m=Array.from({length:n},(_,i)=>[...Array.from({length:n},(_,j)=>A.reduce((s,r)=>s+r[i]*r[j],0)),A.reduce((s,r,j)=>s+r[i]*b[j],0)]);for(let i=0;i<n;i++){let k=i;for(let j=i+1;j<n;j++)if(Math.abs(m[j][i])>Math.abs(m[k][i]))k=j;[m[k],m[i]]=[m[i],m[k]];const p=m[i][i];if(Math.abs(p)<1e-12)throw Error('rank deficient');for(let j=i;j<=n;j++)m[i][j]/=p;for(let k=0;k<n;k++)if(k!==i){const d=m[k][i];for(let j=i;j<=n;j++)m[k][j]-=d*m[i][j]}}return m.map(r=>r[n])}

export function run(views){return ["original","patch"].map(reading=>{const A=[],b=[];for(const v of views){const M=matrix(v,reading);for(let i=0;i<2;i++){A.push(M[i].map(x=>x/v.width));b.push((v.photo[i]-v[reading].top[i])/v.width)}}const vertical=solve(A.map(r=>[r[1]]),b)[0],planar=solve(A.map(r=>r.slice(0,2)),b),full=solve(A,b),single=views.map(v=>{const M=matrix(v,reading),d=v.photo.map((x,i)=>x-v[reading].top[i]);const x=solve(M.map(r=>[r[1]]),d)[0];return {id:v.id,extension:x+.105,error:report([v],reading,[0,x,0]).frames[0].error}});let best=report(views,reading,[0,0,0]),count=0;for(let e=0;e<9;e++)for(let i=-30;i<=30;i++)for(let j=-30;j<=30;j++){const r=report(views,reading,[i*.005,.06+e*.015-.105,j*.005]);count++;if(r.score<best.score)best=r}return {reading,baseline:report(views,reading,[0,0,0]),vertical:report(views,reading,[0,vertical,0]),planar:report(views,reading,[...planar,0]),full:report(views,reading,full),bounded:best,single,count}})}
