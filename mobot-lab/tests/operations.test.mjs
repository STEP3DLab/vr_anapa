import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../engine/three.module.min.js';
import {createOperationScene} from '../operations-scene.js';

globalThis.document = {createElement: () => ({getContext: () => null})};

function snapshot(scene) {
  scene.root.updateWorldMatrix(true, true);
  const rows = [];
  scene.root.traverse(node => rows.push({
    node,
    parent: node.parent,
    visible: node.visible,
    position: node.position.toArray(),
    rotation: node.quaternion.toArray(),
    scale: node.scale.toArray(),
    world: node.matrixWorld.toArray(),
    vertices: node.geometry?.getAttribute('position')?.array.slice(),
    instances: node.isInstancedMesh ? node.instanceMatrix.array.slice() : undefined
  }));
  return rows;
}

function assertRestored(scene, rows, message) {
  scene.root.updateWorldMatrix(true, true);
  const currentNodes = [];
  scene.root.traverse(node => currentNodes.push(node));
  assert.equal(currentNodes.length, rows.length, `${message}: не добавлены лишние узлы`);
  for (const row of rows) {
    const node = row.node;
    assert.equal(node.parent, row.parent, `${message}: parent ${node.name}`);
    assert.equal(node.visible, row.visible, `${message}: visibility ${node.name}`);
    assert.deepEqual(node.position.toArray(), row.position, `${message}: position ${node.name}`);
    assert.deepEqual(node.quaternion.toArray(), row.rotation, `${message}: rotation ${node.name}`);
    assert.deepEqual(node.scale.toArray(), row.scale, `${message}: scale ${node.name}`);
    assert.deepEqual(node.matrixWorld.toArray(), row.world, `${message}: world ${node.name}`);
    if (row.vertices) assert.deepEqual(node.geometry.getAttribute('position').array, row.vertices, `${message}: принятая геометрия ${node.name}`);
    if (row.instances) assert.deepEqual(node.instanceMatrix.array, row.instances, `${message}: instance ${node.name}`);
  }
}

function visibleThroughParents(node) {
  for (let parent = node; parent; parent = parent.parent) if (!parent.visible) return false;
  return true;
}

test('Возврат к этапу и его прогрессу восстанавливает сцену после всех остальных операций', () => {
  for (const year of [1986, 1987]) {
    const scene = createOperationScene(year);
    for (const [targetStage, targetProgress] of [[0, .37], [2, .61], [3, 1], [4, .42], [5, .73]]) {
      scene.setStage(targetStage, targetProgress);
      const before = snapshot(scene);
      for (const stage of [5, 0, 3, 1, 4, 2]) {
        scene.setStage(stage, 0);
        scene.setStage(stage, .5);
        scene.setStage(stage, 1);
      }
      const state = scene.setStage(targetStage, targetProgress);
      assert.equal(state.stage, targetStage);
      assert.equal(state.progress, targetProgress);
      assertRestored(scene, before, `${year}/${targetStage}/${targetProgress}`);
    }
  }
});

test('Опоры первой машины поднимаются вместе с модулем и остаются на нём после съезда робота', () => {
  const scene = createOperationScene(1986);
  const robotNodes = new Set();
  scene.robot.root.traverse(node => robotNodes.add(node));
  const supportMeshes = [];
  scene.supports.traverse(node => { if (node.isMesh) supportMeshes.push(node); });
  assert.ok(supportMeshes.length >= 2);
  assert.equal(scene.supports.parent, scene.frame);
  assert.ok(!robotNodes.has(scene.supports));
  for (const node of supportMeshes) assert.ok(!robotNodes.has(node));

  scene.setStage(1, 1);
  const local = supportMeshes.map(node => node.matrix.toArray());
  const groundPositions = supportMeshes.map(node => node.getWorldPosition(new T.Vector3()));
  scene.setStage(3, 1);
  supportMeshes.forEach((node, index) => {
    assert.ok(node.getWorldPosition(new T.Vector3()).y > groundPositions[index].y + .5, 'Подвес поднимает опоры вместе с рамой');
    assert.deepEqual(node.matrix.toArray(), local[index]);
  });

  for (const stage of [4, 5]) {
    scene.setStage(stage, .65);
    assert.ok(visibleThroughParents(scene.supports), 'Опоры не исчезают после съезда');
    assert.ok(scene.chassis.getWorldPosition(new T.Vector3()).distanceTo(scene.frame.getWorldPosition(new T.Vector3())) > 3, 'Машина показана отдельно от модуля');
    supportMeshes.forEach((node, index) => assert.deepEqual(node.matrix.toArray(), local[index], 'Опоры не переносятся с машиной'));
  }
});

test('Сценарий 1987 года не заимствует раму, крюк, опоры и вертолётный подвес Ч-ХВ', () => {
  const scene = createOperationScene(1987);
  for (const stage of [0, 1, 2, 3, 4, 5]) for (const progress of [0, .5, 1]) {
    scene.setStage(stage, progress);
    for (const group of [scene.frame, scene.supports, scene.hook, scene.suspension]) {
      let meshes = 0;
      group.traverse(node => { if (node.isMesh) meshes++; });
      assert.equal(meshes, 0, `На этапе ${stage} отсутствует заимствованная конструкция: ${group.name}`);
    }
    assert.equal(visibleThroughParents(scene.crane), stage === 1);
    assert.equal(scene.robot.root.userData.activeWorkTool, 'gripper');
  }
});

test('Две сохранённые сцены независимы: переключение второй машины не меняет первую', () => {
  const first = createOperationScene(1986);
  first.setStage(3, .58);
  const saved = snapshot(first);
  const second = createOperationScene(1987);
  for (const stage of [0, 1, 2, 3, 4, 5]) second.setStage(stage, .81);
  assertRestored(first, saved, '1986 после работы со сценой 1987');
  first.setStage(0, 0);
  const secondSaved = snapshot(second);
  for (const stage of [5, 3, 1]) first.setStage(stage, .27);
  assertRestored(second, secondSaved, '1987 после работы со сценой 1986');
});
