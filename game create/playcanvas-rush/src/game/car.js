import * as pc from 'playcanvas';

function makeColorMat(r, g, b, extra = {}) {
  const mat = new pc.StandardMaterial();
  mat.diffuse = new pc.Color(r, g, b);
  if (extra.emissive) mat.emissive = extra.emissive;
  if (extra.metalness !== undefined) mat.metalness = extra.metalness;
  if (extra.shininess !== undefined) mat.shininess = extra.shininess;
  mat.update();
  return mat;
}

export function createCarEntity(app, rgbColor) {
  const root = new pc.Entity('Car');
  app.root.addChild(root);

  const materials = [];
  const trackMat = (m) => {
    materials.push(m);
    return m;
  };

  const bodyMat = trackMat(
    makeColorMat(rgbColor[0], rgbColor[1], rgbColor[2], { metalness: 0.45, shininess: 65 })
  );
  const trimMat = trackMat(makeColorMat(0.08, 0.1, 0.14, { metalness: 0.25 }));
  const glassMat = trackMat(makeColorMat(0.06, 0.09, 0.15, { metalness: 0.85, shininess: 90 }));
  const tireMat = trackMat(makeColorMat(0.08, 0.09, 0.11));
  const rimMat = trackMat(makeColorMat(0.85, 0.88, 0.92, { metalness: 0.75 }));
  const headlightMat = trackMat(
    makeColorMat(1, 0.98, 0.8, { emissive: new pc.Color(1, 0.95, 0.6) })
  );
  const taillightMat = trackMat(
    makeColorMat(0.95, 0.2, 0.2, { emissive: new pc.Color(0.55, 0.05, 0.05) })
  );
  const flameMat = trackMat(
    makeColorMat(0.2, 0.85, 1.0, { emissive: new pc.Color(0.2, 0.85, 1.0) })
  );

  // Chassis (local forward is -Z)
  const chassis = new pc.Entity('Chassis');
  chassis.addComponent('render', { type: 'box', material: bodyMat, castShadows: true });
  chassis.setLocalPosition(0, 0.54, 0);
  chassis.setLocalScale(2.0, 0.54, 4.3);
  root.addChild(chassis);

  // Front splitter (-Z)
  const splitter = new pc.Entity('Splitter');
  splitter.addComponent('render', { type: 'box', material: trimMat, castShadows: true });
  splitter.setLocalPosition(0, 0.28, -2.02);
  splitter.setLocalScale(2.08, 0.14, 0.44);
  root.addChild(splitter);

  // Cabin
  const cabin = new pc.Entity('Cabin');
  cabin.addComponent('render', { type: 'box', material: glassMat, castShadows: true });
  cabin.setLocalPosition(0, 1.02, 0.15);
  cabin.setLocalScale(1.58, 0.5, 2.1);
  root.addChild(cabin);

  // Roof
  const roof = new pc.Entity('Roof');
  roof.addComponent('render', { type: 'box', material: bodyMat, castShadows: true });
  roof.setLocalPosition(0, 1.29, 0.2);
  roof.setLocalScale(1.44, 0.08, 1.42);
  root.addChild(roof);

  // Rear Spoiler (+Z)
  const wing = new pc.Entity('Wing');
  wing.addComponent('render', { type: 'box', material: trimMat, castShadows: true });
  wing.setLocalPosition(0, 1.06, 1.9);
  wing.setLocalScale(1.94, 0.09, 0.36);
  root.addChild(wing);

  for (const side of [-0.6, 0.6]) {
    const strut = new pc.Entity();
    strut.addComponent('render', { type: 'box', material: trimMat });
    strut.setLocalPosition(side, 0.9, 1.88);
    strut.setLocalScale(0.1, 0.24, 0.18);
    root.addChild(strut);

    // Headlights (-Z)
    const hl = new pc.Entity();
    hl.addComponent('render', { type: 'box', material: headlightMat });
    hl.setLocalPosition(side * 1.12, 0.56, -2.14);
    hl.setLocalScale(0.4, 0.16, 0.08);
    root.addChild(hl);

    // Taillights (+Z)
    const tl = new pc.Entity();
    tl.addComponent('render', { type: 'box', material: taillightMat });
    tl.setLocalPosition(side * 1.12, 0.6, 2.14);
    tl.setLocalScale(0.4, 0.16, 0.08);
    root.addChild(tl);
  }

  // Nitro Flames (+Z rear)
  const flames = [];
  for (const side of [-0.46, 0.46]) {
    const flame = new pc.Entity();
    flame.addComponent('render', { type: 'cone', material: flameMat });
    flame.setLocalPosition(side, 0.36, 2.65);
    flame.setEulerAngles(90, 0, 0);
    flame.setLocalScale(0.36, 1.1, 0.36);
    flame.enabled = false;
    root.addChild(flame);
    flames.push(flame);
  }

  // 4 Wheels (front axle at -Z, rear axle at +Z)
  const wheelRadius = 0.38;
  const frontPivots = [];
  const spinWheels = [];

  const wheelCoords = [
    { x: -1.04, z: -1.32, front: true },
    { x: 1.04, z: -1.32, front: true },
    { x: -1.04, z: 1.32, front: false },
    { x: 1.04, z: 1.32, front: false },
  ];

  for (const wc of wheelCoords) {
    const steerPivot = new pc.Entity();
    steerPivot.setLocalPosition(wc.x, wheelRadius, wc.z);

    const spinNode = new pc.Entity();
    const tire = new pc.Entity();
    tire.addComponent('render', { type: 'cylinder', material: tireMat, castShadows: true });
    tire.setEulerAngles(0, 0, 90);
    tire.setLocalScale(wheelRadius * 2, 0.32, wheelRadius * 2);

    const rim = new pc.Entity();
    rim.addComponent('render', { type: 'cylinder', material: rimMat });
    rim.setEulerAngles(0, 0, 90);
    rim.setLocalScale(0.42, 0.35, 0.42);

    spinNode.addChild(tire, rim);
    steerPivot.addChild(spinNode);
    root.addChild(steerPivot);

    if (wc.front) frontPivots.push(steerPivot);
    spinWheels.push(spinNode);
  }

  let wheelSpinDeg = 0;

  function setBodyColor(rgb) {
    bodyMat.diffuse.set(rgb[0], rgb[1], rgb[2]);
    bodyMat.update();
  }

  function updateVisuals({ speed, steerAngle, braking, boosting, dt }) {
    // Rotate wheels proportional to forward speed
    wheelSpinDeg -= ((speed / wheelRadius) * dt * 180) / Math.PI;
    for (let i = 0; i < spinWheels.length; i++) {
      spinWheels[i].setLocalEulerAngles(wheelSpinDeg, 0, 0);
    }

    // Turn front axle with steering
    const steerDeg = (steerAngle * 180) / Math.PI * 0.48;
    for (let i = 0; i < frontPivots.length; i++) {
      frontPivots[i].setLocalEulerAngles(0, steerDeg, 0);
    }

    // Brake light intensity
    taillightMat.emissive.set(braking ? 1.0 : 0.45, 0.05, 0.05);
    taillightMat.update();

    // Nitro exhaust flames
    const showFlames = boosting && speed > 4;
    for (let i = 0; i < flames.length; i++) {
      flames[i].enabled = showFlames;
      if (showFlames) {
        flames[i].setLocalScale(0.36, 0.8 + Math.random() * 0.6, 0.36);
      }
    }
  }

  function destroy() {
    root.destroy();
    for (const m of materials) m.destroy();
  }

  return {
    entity: root,
    setBodyColor,
    updateVisuals,
    destroy,
  };
}
