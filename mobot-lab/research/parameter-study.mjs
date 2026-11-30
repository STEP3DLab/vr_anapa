// Reproducible analytical sensitivity experiment. No model files modified.
// Source: 1986 v7 registration/registration.json, landmarks.json, final-hanger.mjs;
// 1987 night-20261118 hood-views.json, bucket-cheek.json; current v23 factory and photo-projection.test.mjs.
export const input={
  "hanger": [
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
      "yaw": 33.882,
      "boom": 0,
      "grab": 4,
      "width": 1456,
      "photo": [
        293,
        467
      ],
      "base": [
        259.07,
        398.55
      ]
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
      "yaw": 110.863,
      "boom": 32,
      "grab": 28,
      "width": 864,
      "photo": [
        243,
        345
      ],
      "base": [
        226.17,
        200.63
      ]
    }
  ],
  "bucket": [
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
      "basePose": [
        12,
        3
      ],
      "baseRoot": [
        700.45,
        459.54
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
      "basePose": [
        0,
        0
      ],
      "baseRoot": [
        638.03,
        440.26
      ]
    }
  ]
};
function rad(x){return x*Math.PI/180}

function span(lo,hi,step){return Array.from({length:Math.round((hi-lo)/step)+1},(_,i)=>+(lo+i*step).toFixed(8))}

export function hangerPoint(v,extension,dx=0){const p=v.camera,a=rad(p.azimuth),e=rad(p.elevation),r=rad(p.roll),yaw=rad(v.yaw);
 const h=[Math.cos(a),0,-Math.sin(a)],u=[-Math.sin(a)*Math.sin(e),Math.cos(e),-Math.cos(a)*Math.sin(e)];
 const right=h.map((x,i)=>x*Math.cos(r)-u[i]*Math.sin(r)),up=u.map((x,i)=>x*Math.cos(r)+h[i]*Math.sin(r));
 const d=[dx*Math.cos(yaw),-(extension-.105),-dx*Math.sin(yaw)];
 const dot=(x,y)=>x.reduce((s,n,i)=>s+n*y[i],0);
 return [v.base[0]+p.pxPerSceneUnit*dot(right,d),v.base[1]-p.pxPerSceneUnit*dot(up,d)]}

function hangerTrial(views,extension,dx){const frames=views.map(v=>{const point=hangerPoint(v,extension,dx),px=Math.hypot(point[0]-v.photo[0],point[1]-v.photo[1]);return {id:v.id,point,px,percentWidth:100*px/v.width}});return {extension,dx,frames,score:Math.sqrt(frames.reduce((s,f)=>s+f.percentWidth**2,0)/frames.length)}}

function camera1987(v){const [xx,xy]=v.longitudinal,[zx,zy]=v.transverse,A=xx*xx+zx*zx,B=xy*xy+zy*zy,C=xx*xy+zx*zy,scale2=(A+B+Math.hypot(A-B,2*C))/2,yy=-Math.sqrt(scale2-B),yx=-C/yy;return {xx,xy,zx,zy,yy,yx,origin:v.deckOrigin}}

export function bucketPoint(view,q,b,t,dx=0,dy=0){const c=camera1987(view),a=rad(-b),k=rad(t),x=-1.29+dx+q[0]*Math.cos(k)-q[1]*Math.sin(k),y=-.155+dy+q[0]*Math.sin(k)+q[1]*Math.cos(k),X=.28+x*Math.cos(a)-y*Math.sin(a),Y=.65+x*Math.sin(a)+y*Math.cos(a),Z=-.776;return [c.origin[0]+c.xx*(X-.855)+c.yx*(Y-.6865)+c.zx*(Z+.675),c.origin[1]+c.xy*(X-.855)+c.yy*(Y-.6865)+c.zy*(Z+.675)]}

function distance(a,b){return Math.hypot(a[0]-b[0],a[1]-b[1])}

function segmentDistance(p,a,b){const x=b[0]-a[0],y=b[1]-a[1],s=Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*y)/(x*x+y*y||1)));return Math.hypot(p[0]-a[0]-s*x,p[1]-a[1]-s*y)}

function bucketTrial(v,b,t,dx=0,dy=0){const profile=[[.075,.23],[.025,.225],[-.352,.123],[-.590,-.143],[-.602,-.182],[-.6,-.21]],poly=profile.map(q=>bucketPoint(v.view,q,b,t,dx,dy)),root=distance(poly[0],v.root),edge=Math.sqrt(v.upper.reduce((s,p)=>s+Math.min(...poly.slice(1).map((z,i)=>segmentDistance(p,poly[i],z)))**2,0)/v.upper.length);return {id:v.id,b,t,dx,dy,root,edge,tip:distance(poly.at(-1),v.tip),score:Math.hypot(root,edge)/Math.SQRT2,point:poly[0],poly}}

function bestPose(v,dx,dy,step){let best=null;for(const b of span(-8,36,step))for(const t of span(-25,25,step)){const row=bucketTrial(v,b,t,dx,dy);if(!best||row.score<best.score)best=row}return best}

function jointTrial(views,dx,dy,step){const frames=views.map(v=>bestPose(v,dx,dy,step));return {dx,dy,frames,score:Math.sqrt(frames.reduce((s,f)=>s+f.score**2,0)/frames.length)}}

export function runStudy(input){const extensions=span(.06,.18,.015),hangerBase=hangerTrial(input.hanger,.105,0),hangerLengths=extensions.map(x=>hangerTrial(input.hanger,x,0));let hangerBest=hangerBase;for(const e of extensions)for(const dx of span(-.15,.15,.005)){const row=hangerTrial(input.hanger,e,dx);if(row.score<hangerBest.score)hangerBest=row}
 const bucketBase=input.bucket.map(v=>bucketTrial(v,...v.basePose)),poseOnly=jointTrial(input.bucket,0,0,.25);
 let coarse=jointTrial(input.bucket,0,0,2);for(const dx of span(-.25,.25,.05))for(const dy of span(-.25,.25,.05)){const q=jointTrial(input.bucket,dx,dy,2);if(q.score<coarse.score)coarse=q}
 let refined=jointTrial(input.bucket,coarse.dx,coarse.dy,1);for(const dx of span(Math.max(-.25,coarse.dx-.05),Math.min(.25,coarse.dx+.05),.025))for(const dy of span(Math.max(-.25,coarse.dy-.05),Math.min(.25,coarse.dy+.05),.025)){const q=jointTrial(input.bucket,dx,dy,1);if(q.score<refined.score)refined=q}
 const shifted=jointTrial(input.bucket,refined.dx,refined.dy,.25);
 return {hanger:{baseline:hangerBase,lengthOnly:hangerLengths,sharedShift:hangerBest},bucket:{baseline:bucketBase,poseOnly,sharedShift:shifted,coarse:{dx:coarse.dx,dy:coarse.dy}},limits:"All lengths are scene units; fixed approximate cameras; offsets are diagnostic translations, not rebuilt mechanisms. Tip excluded from score because snow obscures it in SKTB4. No full collision or linkage validation."}}
