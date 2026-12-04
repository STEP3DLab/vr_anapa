// Diagnostic profile sensitivity; no historical scale or manufacturing dimensions established.
export const input=[
  {
    "id": "SKTB2",
    "view": {
      "source": "before-dispatch",
      "imageHeight": 756,
      "deckOrigin": [
        88,
        544
      ],
      "longitudinal": [
        -350.8,
        -5.6
      ],
      "transverse": [
        38,
        -75
      ],
      "registration": "Raised wheel centres x=140,667 over 1.50 scene units; deck near edge y=544..552 over ~500 px; upper tread apparent depth vector about (11,-22) over 0.298 scene units, class C.",
      "part": "near",
      "span": 625,
      "tolerance": 5,
      "samples": [
        [
          148,
          495
        ],
        [
          180,
          483
        ],
        [
          213,
          482
        ],
        [
          260,
          484
        ],
        [
          306,
          486
        ],
        [
          331,
          493
        ],
        [
          351,
          505
        ],
        [
          371,
          526
        ]
      ]
    },
    "root": [
      747,
      470
    ],
    "tip": [
      927,
      505
    ],
    "upper": [
      [
        776,
        464
      ],
      [
        813,
        460
      ],
      [
        846,
        457
      ],
      [
        867,
        467
      ],
      [
        894,
        480
      ],
      [
        919,
        492
      ]
    ],
    "pin": [
      795,
      531
    ],
    "basePose": [
      12,
      3
    ]
  },
  {
    "id": "SKTB4",
    "view": {
      "source": "snow-side",
      "imageHeight": 716,
      "deckOrigin": [
        120,
        444
      ],
      "longitudinal": [
        -290.4,
        -2.5
      ],
      "transverse": [
        18,
        -29
      ],
      "registration": "Lower wheel centres 1 and 7 x=187..502; near deck upper edge approximately (120,444) to (630,448); apparent right edge of deck (630,448) to (654,409) over 1.35 scene units. Partial occlusion at corners; class C.",
      "part": "silhouette",
      "span": 507,
      "tolerance": 6,
      "samples": [
        [
          142,
          406
        ],
        [
          185,
          391
        ],
        [
          225,
          378
        ],
        [
          254,
          368
        ],
        [
          289,
          367
        ],
        [
          330,
          367
        ],
        [
          360,
          369
        ]
      ]
    },
    "root": [
      719,
      477
    ],
    "tip": [
      822,
      596
    ],
    "upper": [
      [
        738,
        489
      ],
      [
        757,
        502
      ],
      [
        777,
        516
      ],
      [
        798,
        531
      ],
      [
        805,
        549
      ],
      [
        814,
        572
      ]
    ],
    "pin": null,
    "basePose": [
      0,
      0
    ]
  }
];
function span(lo,hi,step){return Array.from({length:Math.floor((hi-lo)/step+1e-6)+1},(_,i)=>+(lo+i*step).toFixed(6))}

function camera(v){const [xx,xy]=v.longitudinal,[zx,zy]=v.transverse,A=xx*xx+zx*zx,B=xy*xy+zy*zy,C=xx*xy+zx*zy,scale2=(A+B+Math.hypot(A-B,2*C))/2,yy=-Math.sqrt(scale2-B),yx=-C/yy;return {xx,xy,zx,zy,yy,yx,origin:v.deckOrigin}}

function dist(a,b){return Math.hypot(a[0]-b[0],a[1]-b[1])}

function seg(p,a,b){const x=b[0]-a[0],y=b[1]-a[1],s=Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*y)/(x*x+y*y||1)));return Math.hypot(p[0]-a[0]-s*x,p[1]-a[1]-s*y)}

function evalPose(v,c,b,t,dx,dy,k){
 const a=-b*Math.PI/180,z=t*Math.PI/180,ca=Math.cos(a),sa=Math.sin(a),ct=Math.cos(z),st=Math.sin(z);
 const project=q=>{const x=-1.29+dx+k*(q[0]*ct-q[1]*st),y=-.155+dy+k*(q[0]*st+q[1]*ct),X=.28+x*ca-y*sa,Y=.65+x*sa+y*ca,Z=-.776;return [c.origin[0]+c.xx*(X-.855)+c.yx*(Y-.6865)+c.zx*(Z+.675),c.origin[1]+c.xy*(X-.855)+c.yy*(Y-.6865)+c.zy*(Z+.675)]};
 const poly=[[.075,.23],[.025,.225],[-.352,.123],[-.590,-.143],[-.602,-.182],[-.6,-.21]].map(project);
 const root=dist(poly[0],v.root),edge=Math.sqrt(v.upper.reduce((sum,p)=>sum+Math.min(...poly.slice(1).map((z,i)=>seg(p,poly[i],z)))**2,0)/v.upper.length),tip=dist(poly.at(-1),v.tip),includeTip=v.id==="SKTB2",pin=v.pin?dist(project([0,0]),v.pin):null;
 return {id:v.id,b,t,k,dx,dy,root,edge,tip,pin,score:Math.sqrt((root**2+edge**2+(includeTip?tip**2:0))/(includeTip?3:2)),poly};
}

export function bound(v){const c=camera(v.view),aa=c.xx**2+c.xy**2,bb=c.yx**2+c.yy**2,ab=c.xx*c.yx+c.xy*c.yy,sigmas=[Math.sqrt((aa+bb-Math.hypot(aa-bb,2*ab))/2),Math.sqrt((aa+bb+Math.hypot(aa-bb,2*ab))/2)],length=Math.hypot(.675,.44),observed=dist(v.root,v.tip),interval=sigmas.map(s=>s*length);return {id:v.id,sigmas,length,observed,interval,ratio:[observed/interval[1],observed/interval[0]],lowConfidence:v.id==="SKTB4"}}

export function fitProfile(k,dx,dy,step=1) {
 const frames=input.map(v=>{const c=camera(v.view); let best;
 for(const b of span(-8,36,step))for(const t of span(-25,25,step)){
  const x=evalPose(v,c,b,t,dx,dy,k);if(!best||x.score<best.score)best=x;
 }
 return {id:best.id,b:best.b,t:best.t,score:best.score};
 });
 return {k,dx,dy,frames,score:Math.hypot(...frames.map(x=>x.score))/Math.SQRT2};
}
export function run(input){const cams=input.map(v=>camera(v.view));let evaluations=0;
const evalJoint=(k,dx,dy,step)=>{let frames=input.map((v,i)=>{let best;for(const b of span(-8,36,step))for(const t of span(-25,25,step)){const row=evalPose(v,cams[i],b,t,dx,dy,k);evaluations++;if(!best||row.score<best.score)best=row}return best});return {k,dx,dy,frames,score:Math.hypot(...frames.map(f=>f.score))/Math.SQRT2}};
let best=evalJoint(1,0,0,2);for(const k of span(.55,1,.075))for(const dx of span(-.25,.25,.1))for(const dy of span(-.25,.25,.1)){const r=evalJoint(k,dx,dy,2);if(r.score<best.score)best=r}
const coarse=best;
let refined=evalJoint(coarse.k,coarse.dx,coarse.dy,1);
for(const k of span(Math.max(.55,coarse.k-.075),Math.min(1,coarse.k+.075),.025))for(const dx of span(Math.max(-.25,coarse.dx-.05),Math.min(.25,coarse.dx+.05),.025))for(const dy of span(Math.max(-.25,coarse.dy-.05),Math.min(.25,coarse.dy+.05),.025)){const r=evalJoint(k,dx,dy,1);if(r.score<refined.score)refined=r}
const final=evalJoint(refined.k,refined.dx,refined.dy,.25);
const baseline=input.map((v,i)=>evalPose(v,cams[i],...v.basePose,0,0,1));
const previous=evalJoint(1,-.1,.125,.25);
return {evaluations,bounds:input.map(bound),baseline,previous,coarse,final,scope:"Scale multiplies XY profile about tilt pivot only; not width or actual fabricated scoop. Tip excluded from SKTB4 criterion. Pin shown as unoptimized comparison only; identity not established. Fixed approximate cameras; fit to both images, no independent validation."}}
