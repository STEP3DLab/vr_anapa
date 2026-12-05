import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../engine/three.module.min.js';
import {archiveEquipmentFit} from '../research/archive-equipment-fit.mjs';
import {modelDefinition} from '../variants.js';
import {inspectGroupPairs} from '../engine/contact.js';

test('Fixed archive cameras reproduce the local changes and the independent views', () => {
  const expected = JSON.parse(readFileSync(new URL('../research/archive-equipment-results.json', import.meta.url)));
  const result = archiveEquipmentFit();
  assert.deepEqual(result, expected);
  for (const v of Object.values(result.front)) {
    const before = v['v15-lab'], after = v['v16-lab'];
    assert.equal(before.darkBeyondBoth, false);
    assert.equal(after.darkBeyondBoth, true);
    assert(after.darkOffsetErrorPx < before.darkOffsetErrorPx);
    assert(after.meanHeightErrorPx < before.meanHeightErrorPx);
  }
  assert.equal(result.front['1986-fig9'].radiusRole, 'held out');
  assert(result.front['1986-fig9']['v16-lab'].meanHeightErrorPx < 4);
  assert.equal(result.geometry['v27-lab'], null);
  const funnel = result.geometry['v28-lab'];
  for (const id of ['S12','S26']) assert(Math.abs(funnel.diameterOverBlade - result.docking[id].diameterOverBlade) < .025);
  for (const id of ['S12','S26']) {
    for (const width of result.docking[id].braceWidthsOverDiameter)
      assert(width >= funnel.braceWidthRatioRange[0] && width <= funnel.braceWidthRatioRange[1]);
  }
  for (const id of ['S27','S28']) assert(Math.abs(funnel.depthOverDiameter - result.docking[id].depthOverDiameter) < .03);
  for (const view of Object.values(result.hoodArc)) assert(Math.abs(funnel.clearRiseOverSpan - view.clearRiseOverSpan) < .02);
});

test('The shifted 1986 saddles are fully supported and the light faces rest on their rims', () => {
  const model = modelDefinition(1986, 'front-equipment').create(T);
  const group = model.sections['Оборудование на конце у ковша'];
  const shelf = new T.Box3().setFromObject(group.getObjectByName('Площадка переднего оборудования'), true);
  assert(shelf.min.z >= -.505 && shelf.max.z <= .505);
  const saddles = group.children.filter(n => n.name === 'Седло цилиндрического корпуса');
  const rims = group.children.filter(n => n.name === 'Обод переднего элемента');
  assert.equal(saddles.length, 2);
  assert.equal(rims.length, 2);
  for (const n of saddles) {
    const bounds = new T.Box3().setFromObject(n, true);
    assert(bounds.min.z >= shelf.min.z && bounds.max.z <= shelf.max.z);
    assert(bounds.min.y <= shelf.max.y && bounds.max.y >= shelf.max.y);
  }
  for (const n of rims) assert(Math.abs(new T.Box3().setFromObject(n, true).min.y - shelf.max.y) < 1e-6);
});

// Contact testing reads individual, assembled triangle meshes. Give each
// repeated fastener its actual instance transform on this disposable fixture.
function expandFasteners(root) {
  const batches = [];
  root.traverse(n => { if (n.isInstancedMesh) batches.push(n); });
  for (const batch of batches) {
    const group = new T.Group();
    group.matrix.copy(batch.matrix);
    group.matrixAutoUpdate = false;
    group.visible = batch.visible;
    batch.parent.add(group);
    for (let i = 0; i < batch.count; i++) {
      const mesh = new T.Mesh(batch.geometry, batch.material);
      mesh.name = batch.name;
      batch.getMatrixAt(i, mesh.matrix);
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
    }
    batch.removeFromParent();
  }
}

test('The receiver clears the moving boom, its actuator, loader and body in 360 sampled poses', () => {
  const def = modelDefinition(1987, 'docking'), model = def.create(T), m = model.mechanisms;
  const receiver = model.parts.turret.getObjectByName('Стыковочная воронка с опорами');
  const pairs = [m.arm, m.actuatorArmHousing, m.actuatorArmScrew, m.bucketLift, model.parts.body]
    .map((b, id) => ({id, a:receiver, b}));
  expandFasteners(model.root);
  for (const tool of ['gripper', 'breaker-arm', 'breaker-loader']) {
    m.setWorkTool(tool);
    for (const arm of [-18,-14,-10,-6,0,6,12,18,22,25]) {
      for (const bucket of [-8,18,36]) {
        for (const yaw of [-90,0,90,180]) {
          def.pose(model, {...def.initial, arm, bucket, yaw});
          model.root.updateMatrixWorld(true);
          for (const row of inspectGroupPairs(pairs))
            assert.equal(row.status, 'clear-in-checked-scope', JSON.stringify({tool, arm, bucket, yaw, row}));
        }
      }
    }
  }
});
