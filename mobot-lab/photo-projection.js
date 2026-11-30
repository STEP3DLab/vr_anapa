import {MathUtils, Matrix4, OrthographicCamera, Vector3} from './engine/three.module.min.js';

// These are the existing research registrations, copied without fitting the
// current model. Source dimensions describe the full measured frame. The WebP
// copies have slightly rounded dimensions: display every layer in the same
// source-aspect rectangle, including the image, before applying any UI crop.
export const photoProjections = {
  '1986-fig6': {
    year: 1986, sourceSize: [1456, 1140], webpSize: [1277, 1000],
    method: 'archive-chassis-weak-perspective',
    source: [
      'research/mobot/1986/v7/registration/registration.json',
      'research/mobot/1986/v7/landmarks.json',
      'research/mobot/1986/v7/archive-camera.mjs'
    ],
    cameraParams: {azimuth: 12.446, elevation: 6.3285, roll: -4.942,
      pxPerSceneUnit: 358.2804, cx: 647.0176, cy: 1013.3862}
  },
  '1986-fig9': {
    year: 1986, sourceSize: [864, 1170], webpSize: [738, 1000],
    method: 'archive-chassis-weak-perspective',
    source: [
      'research/mobot/1986/v7/registration/registration.json',
      'research/mobot/1986/v7/landmarks.json',
      'research/mobot/1986/v7/archive-camera.mjs'
    ],
    cameraParams: {azimuth: 142.169, elevation: 5.0511, roll: -9.1701,
      pxPerSceneUnit: 284.2629, cx: 474.8576, cy: 953.2623}
  },
  '1987-before-dispatch': {
    year: 1987, sourceSize: [1000, 756], webpSize: [1280, 968],
    method: 'deck-axes-weak-perspective',
    source: [
      'research/mobot/1987/night-20261118/hood-views.json',
      'research/mobot/1987/night-20261118/deck-camera.js'
    ],
    cameraParams: {deckOrigin: [88, 544], longitudinal: [-350.8, -5.6],
      transverse: [38, -75], deckCorner: [.855, .663 + .047 / 2, -.675]}
  },
  '1987-snow-side': {
    year: 1987, sourceSize: [1000, 716], webpSize: [1280, 917],
    method: 'deck-axes-weak-perspective',
    source: [
      'research/mobot/1987/night-20261118/hood-views.json',
      'research/mobot/1987/night-20261118/deck-camera.js'
    ],
    cameraParams: {deckOrigin: [120, 444], longitudinal: [-290.4, -2.5],
      transverse: [18, -29], deckCorner: [.855, .663 + .047 / 2, -.675]}
  }
};

function freeze(value) {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}
freeze(photoProjections);

// Return a fresh fixed camera for the complete source frame. The front-view
// jaws and breaker photo use local tool registrations, so they have no camera
// here. The caller supplies the registered model pose separately.
export function createPhotoCamera(photoKey) {
  if (!Object.hasOwn(photoProjections, photoKey)) return null;
  const {year, sourceSize: [width, height], cameraParams: p} = photoProjections[photoKey];
  let camera;
  if (year === 1986) {
    const a = MathUtils.degToRad(p.azimuth), e = MathUtils.degToRad(p.elevation);
    const roll = MathUtils.degToRad(p.roll);
    const horizontal = new Vector3(Math.cos(a), 0, -Math.sin(a));
    const vertical = new Vector3(-Math.sin(a) * Math.sin(e), Math.cos(e), -Math.cos(a) * Math.sin(e));
    const backward = new Vector3().crossVectors(horizontal, vertical);
    const right = horizontal.clone().multiplyScalar(Math.cos(roll)).addScaledVector(vertical, -Math.sin(roll));
    const up = vertical.multiplyScalar(Math.cos(roll)).addScaledVector(horizontal, Math.sin(roll));
    const target = right.clone().multiplyScalar((width / 2 - p.cx) / p.pxPerSceneUnit)
      .addScaledVector(up, (p.cy - height / 2) / p.pxPerSceneUnit);
    const halfWidth = width / (2 * p.pxPerSceneUnit), halfHeight = height / (2 * p.pxPerSceneUnit);
    camera = new OrthographicCamera(-halfWidth, halfWidth, halfHeight, -halfHeight, .01, 80);
    camera.position.copy(target).addScaledVector(backward, 9);
    camera.up.copy(up);
    camera.lookAt(target);
  } else {
    const [xx, xy] = p.longitudinal, [zx, zy] = p.transverse;
    const A = xx ** 2 + zx ** 2, B = xy ** 2 + zy ** 2, C = xx * xy + zx * zy;
    const scale2 = (A + B + Math.hypot(A - B, 2 * C)) / 2;
    const yy = -Math.sqrt(scale2 - B), yx = -C / yy, scale = Math.sqrt(scale2);
    const right = new Vector3(xx, yx, zx).divideScalar(scale);
    const up = new Vector3(-xy, -yy, -zy).divideScalar(scale);
    const backward = right.clone().cross(up);
    camera = new OrthographicCamera(-width / 2, width / 2, height / 2, -height / 2, .01, 50);
    camera.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(right, up, backward));
    camera.zoom = scale;
    camera.position.fromArray(p.deckCorner).addScaledVector(backward, 10)
      .addScaledVector(right, (width / 2 - p.deckOrigin[0]) / scale)
      .addScaledVector(up, (p.deckOrigin[1] - height / 2) / scale);
  }
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  return camera;
}
