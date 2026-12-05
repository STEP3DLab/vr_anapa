import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import * as T from '../engine/three.module.min.js';
import {modelDefinition} from '../variants.js';
import {createPhotoCamera, photoProjections} from '../photo-projection.js';

// The Node measurement needs geometry only, so the optional painted canvas has no context.
globalThis.document ??= {createElement: () => ({getContext: () => null})};
const marks = JSON.parse(readFileSync(new URL('./archive-equipment-marks.json', import.meta.url)));
const subtract = (a, b) => [a[0] - b[0], a[1] - b[1]];
const midpoint = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const distance = (a, b) => Math.hypot(...subtract(a, b));
const round = (x, places = 2) => +x.toFixed(places);
function normalDistance(a, b, point) {
  const [dx, dy] = subtract(b, a), [px, py] = subtract(point, a);
  return (dx * py - dy * px) / Math.hypot(dx, dy);
}

function checkFront(view, source, model) {
  const camera = createPhotoCamera(view);
  const [width, height] = photoProjections[view].sourceSize;
  const project = p => {
    p.project(camera);
    return [(1 + p.x) * width / 2, (1 - p.y) * height / 2];
  };
  const group = model.sections['Оборудование на конце у ковша'];
  const faces = group.children.filter(n => n.name === 'Светлый круглый диск, назначение C');
  const centre = n => project(n.getWorldPosition(new T.Vector3()));
  faces.sort((a, b) => centre(a)[0] - centre(b)[0]);
  const dark = centre(group.getObjectByName('Торцевая вставка'));
  const modelOffset = subtract(dark, midpoint(...faces.map(centre)));
  const archiveOffset = subtract(source.dark, midpoint(...source.bright));
  const discHeights = source.faces.map(mark => {
    const mesh = faces[mark.face === 'screenLeft' ? 0 : 1];
    // The light end cap faces +X on the chassis. Select the outer axial layer
    // of the cylinder, so its thickness and the dark bezel cannot add height.
    const positions = mesh.geometry.getAttribute('position');
    const points = Array.from({length: positions.count}, (_, i) =>
      mesh.localToWorld(new T.Vector3().fromBufferAttribute(positions, i)));
    const outerX = Math.max(...points.map(p => p.x));
    const ys = points.filter(p => p.x > outerX - 1e-6).map(p => project(p)[1]);
    return round(Math.max(...ys) - Math.min(...ys));
  });
  const errors = discHeights.map((height, i) => Math.abs(height - source.faces[i].median_height_px));
  return {discHeights, meanHeightErrorPx: round(errors.reduce((a, b) => a + b) / errors.length),
    darkOffsetPx: modelOffset.map(x => round(x)), darkOffsetErrorPx: round(distance(modelOffset, archiveOffset)),
    darkBeyondBoth: dark[0] > centre(faces[1])[0]};
}
function dockingRatios(s) {
  const diameter = distance(s.rimLeft, s.rimRight);
  const depth = point => normalDistance(s.rimLeft, s.rimRight, point);
  const result = {depthOverDiameter: round(depth(s.throat) / diameter, 4)};
  if (s.braceScans) result.braceWidthsOverDiameter = s.braceScans.map(scan => {
    const medianWidth = [...scan.widthsPx].sort((a, b) => a - b)[1];
    return round(medianWidth / diameter, 4);
  });
  if (s.footLeft) result.supportOverDiameter = round((depth(midpoint(s.footLeft, s.footRight)) - depth(s.throat)) / diameter, 4);
  if (s.bladeLeft) result.diameterOverBlade = round(diameter / distance(s.bladeLeft, s.bladeRight), 4);
  return result;
}
function hoodRatios(s) {
  const span = distance(s.arcLeft, s.arcRight);
  return {spanOverShelf: round(span / distance(s.panelLeft, s.panelRight), 4),
    clearRiseOverSpan: round(Math.abs(normalDistance(s.arcLeft, s.arcRight, s.innerCrown)) / span, 4)};
}
function spatialRatios(model) {
  const shell = model.root.getObjectByName('Открытый раструб');
  if (!shell) return null;
  shell.geometry.computeBoundingBox();
  const box = shell.geometry.boundingBox;
  const diameter = box.max.x - box.min.x;
  const brace = model.root.getObjectByName('Наклонная стойка раструба');
  const {width: braceWidth, depth: braceDepth} = brace.geometry.parameters;
  const blade = model.mechanisms.blade;
  // The straight cutting edge runs along Z in the lowered, assembled model.
  const edge = new T.Box3().setFromObject(blade, true);
  const rail = model.root.getObjectByName('Поперечная дуга кормового кожуха');
  const path = rail.geometry.parameters.path, start = path.getPoint(0), end = path.getPoint(1);
  const span = Math.abs(end.z - start.z);
  const hood = model.parts.body.getObjectByName('Кожух с плоской вершиной и скруглёнными плечами');
  // The screen direction normal to a projected straight brace is in its
  // cross-sectional plane. Its projected width lies between the shorter
  // rectangle edge and the diagonal, regardless of azimuth.
  return {braceWidthRatioRange: [Math.min(braceWidth, braceDepth), Math.hypot(braceWidth, braceDepth)]
      .map(value => round(value / diameter, 4)),
    depthOverDiameter: round((box.max.y - box.min.y) / diameter, 4),
    diameterOverBlade: round(diameter / (edge.max.z - edge.min.z), 4),
    spanOverShelf: round(span / hood.geometry.parameters.options.depth, 4),
    clearRiseOverSpan: round((path.getPoint(.5).y - start.y - rail.geometry.parameters.radius) / span, 4)};
}
export function archiveEquipmentFit() {
  const result = {front:{}, docking:{}, hoodArc:{}, geometry:{}};
  for (const [view, source] of Object.entries(marks.front)) {
    const row = {radiusRole:source.role, positionRole:source.positionRole, observedHeights:source.faces.map(m => m.median_height_px)};
    for (const id of ['jaw-marks', 'front-equipment']) {
      const def = modelDefinition(1986, id), model = def.create(T);
      model.root.updateMatrixWorld(true);
      row[def.code] = checkFront(view, source, model);
    }
    result.front[view] = row;
  }
  for (const [id, source] of Object.entries(marks.docking)) result.docking[id] = dockingRatios(source);
  for (const [id, source] of Object.entries(marks.hoodArc)) result.hoodArc[id] = hoodRatios(source);
  for (const id of ['jaw-only', 'docking']) {
    const def = modelDefinition(1987, id), model = def.create(T);
    model.root.updateMatrixWorld(true);
    result.geometry[def.code] = spatialRatios(model);
  }
  return result;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  process.stdout.write(JSON.stringify(archiveEquipmentFit(), null, 2) + '\n');
