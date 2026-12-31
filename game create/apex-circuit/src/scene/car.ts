import * as THREE from 'three';

export interface CarVisuals {
  group: THREE.Group;
  updateVisuals: (params: {
    speed: number;
    steerAngle: number;
    braking: boolean;
    boosting: boolean;
    dt: number;
  }) => void;
  setBodyColor: (hex: number) => void;
  dispose: () => void;
}

export function createCarMesh(bodyColorHex: number): CarVisuals {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Materials
  const bodyMat = track(
    new THREE.MeshStandardMaterial({
      color: bodyColorHex,
      metalness: 0.45,
      roughness: 0.28,
    })
  );
  const darkTrimMat = track(
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.65, metalness: 0.25 })
  );
  const glassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.85,
      roughness: 0.12,
    })
  );
  const headlightMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: 0xfef08a,
      emissiveIntensity: 1.4,
    })
  );
  const taillightMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 0.7,
    })
  );
  const tireMat = track(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.88 }));
  const rimMat = track(
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.75, roughness: 0.25 })
  );
  const flameMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.85,
    })
  );

  // Lower chassis
  const chassisGeo = track(new THREE.BoxGeometry(2.05, 0.56, 4.35));
  const chassis = new THREE.Mesh(chassisGeo, bodyMat);
  chassis.position.set(0, 0.55, 0);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  group.add(chassis);

  // Front splitter & rear diffuser
  const splitterGeo = track(new THREE.BoxGeometry(2.12, 0.14, 0.45));
  const splitter = new THREE.Mesh(splitterGeo, darkTrimMat);
  splitter.position.set(0, 0.28, 2.05);
  splitter.castShadow = true;
  group.add(splitter);

  // Cabin / greenhouse
  const cabinGeo = track(new THREE.BoxGeometry(1.62, 0.52, 2.15));
  const cabin = new THREE.Mesh(cabinGeo, glassMat);
  cabin.position.set(0, 1.04, -0.15);
  cabin.castShadow = true;
  group.add(cabin);

  // Roof cap
  const roofGeo = track(new THREE.BoxGeometry(1.48, 0.08, 1.45));
  const roof = new THREE.Mesh(roofGeo, bodyMat);
  roof.position.set(0, 1.32, -0.2);
  roof.castShadow = true;
  group.add(roof);

  // Rear spoiler
  const wingGeo = track(new THREE.BoxGeometry(1.98, 0.09, 0.36));
  const wing = new THREE.Mesh(wingGeo, darkTrimMat);
  wing.position.set(0, 1.08, -1.92);
  wing.castShadow = true;

  const strutGeo = track(new THREE.BoxGeometry(0.1, 0.26, 0.18));
  const leftStrut = new THREE.Mesh(strutGeo, darkTrimMat);
  leftStrut.position.set(-0.62, 0.92, -1.9);
  const rightStrut = new THREE.Mesh(strutGeo, darkTrimMat);
  rightStrut.position.set(0.62, 0.92, -1.9);
  group.add(wing, leftStrut, rightStrut);

  // Headlights (front is +Z)
  const lightGeo = track(new THREE.BoxGeometry(0.42, 0.16, 0.1));
  const hlLeft = new THREE.Mesh(lightGeo, headlightMat);
  hlLeft.position.set(-0.68, 0.58, 2.16);
  const hlRight = new THREE.Mesh(lightGeo, headlightMat);
  hlRight.position.set(0.68, 0.58, 2.16);
  group.add(hlLeft, hlRight);

  // Taillights (rear is -Z)
  const tlLeft = new THREE.Mesh(lightGeo, taillightMat);
  tlLeft.position.set(-0.68, 0.62, -2.16);
  const tlRight = new THREE.Mesh(lightGeo, taillightMat);
  tlRight.position.set(0.68, 0.62, -2.16);
  group.add(tlLeft, tlRight);

  // Boost exhaust flames
  const flameGeo = track(new THREE.ConeGeometry(0.22, 1.15, 8));
  flameGeo.rotateX(-Math.PI / 2);
  const flameLeft = new THREE.Mesh(flameGeo, flameMat);
  flameLeft.position.set(-0.48, 0.36, -2.65);
  flameLeft.visible = false;

  const flameRight = new THREE.Mesh(flameGeo, flameMat);
  flameRight.position.set(0.48, 0.36, -2.65);
  flameRight.visible = false;
  group.add(flameLeft, flameRight);

  // Wheels
  const wheelRadius = 0.38;
  const tireGeo = track(new THREE.CylinderGeometry(wheelRadius, wheelRadius, 0.34, 16));
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = track(new THREE.CylinderGeometry(0.22, 0.22, 0.36, 10));
  rimGeo.rotateZ(Math.PI / 2);

  const frontWheelPivots: THREE.Group[] = [];
  const wheelSpinMeshes: THREE.Group[] = [];

  const wheelPositions: Array<{ x: number; z: number; isFront: boolean }> = [
    { x: -1.04, z: 1.32, isFront: true },
    { x: 1.04, z: 1.32, isFront: true },
    { x: -1.04, z: -1.32, isFront: false },
    { x: 1.04, z: -1.32, isFront: false },
  ];

  for (const wp of wheelPositions) {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(wp.x, wheelRadius, wp.z);

    const spinGroup = new THREE.Group();
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, rimMat);
    spinGroup.add(tire, rim);

    steerPivot.add(spinGroup);
    group.add(steerPivot);

    if (wp.isFront) {
      frontWheelPivots.push(steerPivot);
    }
    wheelSpinMeshes.push(spinGroup);
  }

  let spinAngle = 0;

  function updateVisuals({
    speed,
    steerAngle,
    braking,
    boosting,
    dt,
  }: {
    speed: number;
    steerAngle: number;
    braking: boolean;
    boosting: boolean;
    dt: number;
  }) {
    // Spin wheels proportionally to forward speed
    spinAngle += (speed / wheelRadius) * dt;
    for (const w of wheelSpinMeshes) {
      w.rotation.x = spinAngle;
    }

    // Turn front wheels with steering
    for (const pivot of frontWheelPivots) {
      pivot.rotation.y = steerAngle * 0.45;
    }

    // Brighten taillights when braking
    taillightMat.emissiveIntensity = braking ? 2.4 : 0.7;

    // Boost flame flicker
    if (boosting && speed > 4) {
      const flicker = 0.8 + Math.random() * 0.55;
      flameLeft.visible = true;
      flameRight.visible = true;
      flameLeft.scale.set(1, 1, flicker);
      flameRight.scale.set(1, 1, flicker);
    } else {
      flameLeft.visible = false;
      flameRight.visible = false;
    }
  }

  function setBodyColor(hex: number) {
    bodyMat.color.setHex(hex);
  }

  function dispose() {
    for (const item of disposables) {
      item.dispose();
    }
  }

  return {
    group,
    updateVisuals,
    setBodyColor,
    dispose,
  };
}
