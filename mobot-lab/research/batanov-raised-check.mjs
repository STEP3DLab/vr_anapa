import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import * as T from '../engine/three.module.min.js';
import {registrations} from '../registrations.js';
import {modelDefinition} from '../variants.js';
import {cameraFor, render} from './profile-fit.mjs';
import {measureTiltHousing} from './lift-surfaces-fit.mjs';

const marks = JSON.parse(readFileSync(new URL('batanov-raised-marks.json', import.meta.url)));
const round = x => Number(x.toFixed(2));
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// Each pair of terminal wheel centres fixes scale, rotation and translation.
// The remaining seven wheels and all parts above the track stay out of this fit.
function wheelRegistration(from, to) {
  const [a, b] = from, [c, d] = to;
  const u = new T.Vector2(b[0] - a[0], b[1] - a[1]);
  const v = new T.Vector2(d[0] - c[0], d[1] - c[1]);
  const cos = u.dot(v) / u.lengthSq(), sin = u.cross(v) / u.lengthSq();
  return ([x,y]) => [
    c[0] + cos * (x-a[0]) - sin * (y-a[1]),
    c[1] + sin * (x-a[0]) + cos * (y-a[1])
  ];
}

export function raisedBucketCheck(renderDirectory) {
  const {S04, P014} = marks.chassis;
  const toRaised = wheelRegistration(S04, P014);
  const roadErrors = S04.slice(2).map((p, i) => distance(toRaised(p), P014[i+2]));
  const result = {wheelErrorsPx: roadErrors.map(round),
    wheelRmsPx: round(Math.hypot(...roadErrors) / Math.sqrt(roadErrors.length)), models: {}};
  const camera = cameraFor('S04');
  const at = (node, point = new T.Vector3()) => {
    const q = node.localToWorld(point).project(camera);
    return toRaised([(1+q.x)*500, (1-q.y)*378]);
  };
  const bolts = marks.flange.boltCentres;
  const centre = [0,1].map(i => bolts.reduce((s,b) => s+b[i], 0) / bolts.length);
  const measured = (xy, observed) => ({projectedPx: xy.map(round),
    errorPx: round(distance(xy, observed))});
  for (const id of ['support-frames', 'lift-surfaces']) {
    const edition = modelDefinition(1987, id), model = edition.create(T);
    edition.pose(model, {...registrations['1987-before-dispatch'].pose, yaw: 180, ...marks.pose});
    model.root.updateMatrixWorld(true);
    const k = model.mechanisms;
    const flange = k.bucketLift.children.find(o => o.geometry?.type === 'CylinderGeometry' &&
      Math.abs(o.position.x) < 1e-6 && Math.abs(o.position.y) < 1e-6 && o.position.z < 0);
    const axle = k.scoopShell.children.find(o => o.name === 'Наружный конец оси ковша' &&
      o.position.z < 0);
    const nearFace = node => at(node, new T.Vector3(0, -node.geometry.parameters.height/2, 0));
    k.blade.geometry.computeBoundingBox();
    const edge = k.blade.geometry.boundingBox.min;
    result.models[edition.code] = {housing: measureTiltHousing(model, marks.housing, at),
      flange: measured(nearFace(flange), centre), cheekWitness: measured(nearFace(axle), marks.cheekWitness.xy),
      lip: measured(at(k.blade, new T.Vector3(edge.x, 0, edge.z)), marks.lip.xy)};
    if (renderDirectory) render(model.root, camera, 2000, 1512, `${renderDirectory}/${edition.code}-P014.ppm`);
  }
  return result;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  console.log(JSON.stringify(raisedBucketCheck(process.argv[2]), null, 2));
