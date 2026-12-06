// The wear strip has eight individually displaced corners. In the shell frame
// the two most forward corners at each end form the real leading metal edge.
export function wearEdgeMidpoint(T, blade, shell, side = -1) {
  const positions = blade.geometry.getAttribute('position');
  const corners = new Map();
  for (let index = 0; index < positions.count; index++) {
    const local = new T.Vector3().fromBufferAttribute(positions, index);
    const key = local.toArray().join('/');
    if (corners.has(key)) continue;
    const onShell = shell.worldToLocal(blade.localToWorld(local.clone()));
    if (side * onShell.z > 0) corners.set(key, {local, onShell});
  }
  if (corners.size !== 4) throw Error('Expected four end-face corners on the wear strip');
  const [top, bottom] = [...corners.values()].sort((a,b) => a.onShell.x - b.onShell.x);
  return top.local.clone().lerp(bottom.local, .5);
}
