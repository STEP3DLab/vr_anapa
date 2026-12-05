import {makeMobotV27Lab} from './mobot-engineering-v27-jaw-only-lab-model.js';

// The lifting receiver is present in some photographs of the 1987 machine.
// The open mouth and braces are visible. The coupling inside is unresolved.
function makeReceiver(T, model, add) {
  const mount = new T.Group();
  mount.name = 'Стыковочная воронка с опорами';
  mount.position.set(.055, 1.55, 0);
  model.parts.turret.add(mount);
  const diameter = 1.20;
  const radius = diameter / 2;
  const throat = .065;
  const bottom = diameter * .23;
  const top = bottom + diameter * .40;
  const gauge = .007;
  const shellProfile = [
    [throat, bottom], [radius, top], [radius - gauge, top],
    [throat - gauge, bottom], [throat, bottom]
  ];
  const shell = new T.LatheGeometry(shellProfile.map(([r, y]) => new T.Vector2(r, y)), 64);
  add(mount, shell, 'Светлый алюминий', 'Открытый раструб', 'turret');

  // A square brace projects between one and sqrt(2) section widths. The
  // photographed widths on S12 and S26 span .035–.042 of the rim diameter.
  const section = .032 * diameter;
  const up = new T.Vector3(0, 1, 0);
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      const foot = new T.Vector3(x * .185, -.022, z * .235);
      const neck = new T.Vector3(x * throat * .68, bottom + .004, z * throat * .68);
      const axis = neck.clone().sub(foot);
      const strut = add(mount, new T.BoxGeometry(section, axis.length(), section),
        'Тёмная конструкционная сталь', 'Наклонная стойка раструба', 'turret');
      strut.position.copy(foot).lerp(neck, .5);
      strut.quaternion.setFromUnitVectors(up, axis.normalize());
    }
  }
}

function addHoodDetails(T, model, add) {
  const body = model.parts.body;
  const hood = body.getObjectByName('Кожух с плоской вершиной и скруглёнными плечами');
  const width = hood.geometry.parameters.options.depth;
  const centreZ = hood.position.z + width / 2;
  const span = .755 * width;
  const tubeRadius = .030 * span;
  const rise = .195 * span + tubeRadius;
  const bend = .13 * span;
  const x = .838, deckTop = .663 + .047 / 2;
  const point = (z, y) => new T.Vector3(x, deckTop + y, centreZ + z);
  const a = -span / 2, b = span / 2;
  const path = new T.CurvePath();
  path.add(new T.LineCurve3(point(a, 0), point(a, rise - bend)));
  path.add(new T.QuadraticBezierCurve3(point(a, rise - bend), point(a, rise), point(a + bend, rise)));
  path.add(new T.LineCurve3(point(a + bend, rise), point(b - bend, rise)));
  path.add(new T.QuadraticBezierCurve3(point(b - bend, rise), point(b, rise), point(b, rise - bend)));
  path.add(new T.LineCurve3(point(b, rise - bend), point(b, 0)));
  add(body, new T.TubeGeometry(path, 64, tubeRadius, 12, false),
    'Светлый алюминий', 'Поперечная дуга кормового кожуха', 'body');

  // Place tonal marks on the actual curved roof. The pictures resolve two banks,
  // but do not distinguish perforations, recessed slots or the equipment beneath.
  body.updateWorldMatrix(true, true);
  const ray = new T.Raycaster();
  const down = new T.Vector3(0, -1, 0);
  const heights = new Map();
  const roofY = x => {
    if (heights.has(x)) return heights.get(x);
    ray.set(new T.Vector3(x, 2, centreZ), down);
    const height = ray.intersectObject(hood, false)[0].point.y;
    heights.set(x, height);
    return height;
  };
  const zAt = fraction => hood.position.z + width * (1 - fraction);
  function surfacePatches(rects, lift) {
    const positions = [], indices = [];
    for (const [x0, x1, z0, z1] of rects) {
      // Subdivide only along the curved shoulder, roughly every .01 scene unit.
      const steps = Math.ceil((x1 - x0) / .01);
      for (let i = 0; i <= steps; i++) {
        const xx = x0 + (x1 - x0) * i / steps, y = roofY(xx) + lift;
        const n = positions.length / 3;
        positions.push(xx, y, z0, xx, y, z1);
        if (i < steps) indices.push(n, n + 2, n + 1, n + 1, n + 2, n + 3);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }
  for (const [left, right, columns] of [[.09, .44, 5], [.56, .86, 4]]) {
    const x0 = .681, x1 = .767;
    const group = new T.Group();
    group.name = 'Зона поперечных штрихов на кожухе';
    body.add(group);
    const backing = surfacePatches([[x0, x1, zAt(left), zAt(right)]], .0015);
    add(group, backing, 'Светлый алюминий', 'Поверхность полосы', 'body');
    const pitch = (right - left) / columns;
    const marks = [];
    for (let column = 0; column < columns; column++) {
      const start = left + column * pitch;
      for (let row = 0; row < 5; row++) {
        const xx = x0 + .008 + row * .015;
        marks.push([xx, xx + .007, zAt(start + .14 * pitch), zAt(start + .86 * pitch)]);
      }
    }
    add(group, surfacePatches(marks, .0026), 'Внутренние поверхности', 'Тёмные поверхностные штрихи', 'body');
  }
}

export function makeMobotV28Lab(T, quality = 'mobile', targetTrackPitch = 0, jawEdgeDepth = .010) {
  const model = makeMobotV27Lab(T, quality, targetTrackPitch, jawEdgeDepth);
  function add(parent, geometry, material, name, owner) {
    const mesh = new T.Mesh(geometry, model.materials[material]);
    mesh.name = name;
    mesh.userData.part = owner;
    mesh.castShadow = quality !== 'mobile';
    mesh.receiveShadow = true;
    parent.add(mesh);
    model.meshes.push(mesh);
    return mesh;
  }
  makeReceiver(T, model, add);
  addHoodDetails(T, model, add);
  model.meshCount = model.meshes.length;
  model.root.name = 'Мобот-Ч-ХВ-2 / v28-lab · исполнение с воронкой';
  Object.assign(model.root.userData, {
    version: '1987-v28-docking-lab', experimental: true, baseline: 'v23',
    geometryFrom: 'v27-lab; exterior lifting receiver and rear hood details',
    evidence: 'SKTB S12, S26, S27 and S28: receiver; S08 and Itog2 sheets 36 and 41: rear cover. Mounts and structural dimensions are approximate.',
    physicalScaleKnown: false
  });
  model.info.dock = {...model.info.dock, status:
    'На архивной машине видны раскрытый вверх раструб и наклонные опоры. Посадка на стойке условна. Замок, точка зацепления и буксирное кольцо по этим кадрам не определяются.'};
  model.root.updateMatrixWorld(true);
  return model;
}
