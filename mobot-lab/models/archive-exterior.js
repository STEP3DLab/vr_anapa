// Geometry used on both dated variants. Dimensions are local scene coordinates.
export function exterior(T, register, part) {
  function mesh(parent, geometry, material, name) {
    const o = new T.Mesh(geometry, material);
    o.name = name;
    if (part) o.userData.part = part;
    o.receiveShadow = true;
    parent.add(o);
    register.push(o);
    return o;
  }
  function plate(parent, outline, depth, z, material, name) {
    const shape = new T.Shape(outline.map(([x, y]) => new T.Vector2(x, y)));
    shape.closePath();
    const o = mesh(parent, new T.ExtrudeGeometry(shape, {depth, bevelEnabled:false}), material, name);
    o.position.z = z - depth / 2;
    return o;
  }
  function tube(parent, xyz, radius, material, name, segments = 28) {
    const points = xyz.map(p => new T.Vector3(...p));
    const curve = new T.CatmullRomCurve3(points);
    return mesh(parent, new T.TubeGeometry(curve, segments, radius, 8, false), material, name);
  }
  function turned(parent, profile, material, name) {
    const ordered = profile[0][0] > profile.at(-1)[0] ? [...profile].reverse() : profile;
    const section = ordered.map(([x, r]) => new T.Vector2(r, x));
    const o = mesh(parent, new T.LatheGeometry(section, 40), material, name);
    o.rotation.z = -Math.PI / 2;
    return o;
  }
  function remove(o) {
    o.removeFromParent();
    o.traverse(child => {
      if (!child.isMesh) return;
      const i = register.indexOf(child);
      if (i >= 0) register.splice(i, 1);
    });
  }
  return {mesh, plate, tube, turned, remove};
}

// Silhouette of the pale workshop marking. The lettering is illegible. Two
// separate surfaces retain the dark gap between the base and upper emblem.
export function hoodMark(tools, body, at, width, material, side) {
  const traces = [
    [[-.50,.00],[-.47,.10],[-.16,.13],[-.08,.22],[.13,.73],[.065,.19],[.12,.10],[.46,-.03],[.50,-.13],[.16,-.075],[-.07,.009],[-.23,-.025]],
    [[-.50,-.07],[-.32,-.13],[-.09,-.16],[.09,-.22],[.28,-.20],[.47,-.15],[.40,-.24],[.14,-.28],[-.08,-.24],[-.37,-.18]]
  ];
  for (const trace of traces) {
    const pts = trace.map(([x,y]) => [at[0] + side * x * width, at[1] + y * width]);
    tools.plate(body, pts, .0008, at[2], material, 'Светлый знак на торце кожуха');
  }
}
