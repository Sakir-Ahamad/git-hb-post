import * as THREE from 'three';

export type TrackId = 'sunset' | 'midnight';

export interface TrackConfig {
  id: TrackId;
  name: string;
  subtitle: string;
  laps: number;
  roadWidth: number;
  skyTop: string;
  skyBottom: string;
  fogColor: string;
  groundColor: number;
  curbA: number;
  curbB: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  accentColor: number;
}

export const TRACK_CONFIGS: Record<TrackId, TrackConfig> = {
  sunset: {
    id: 'sunset',
    name: 'Sunset Circuit',
    subtitle: 'Sweeping coastal bends & warm golden-hour straights',
    laps: 3,
    roadWidth: 16,
    skyTop: '#1e3a8a',
    skyBottom: '#fb923c',
    fogColor: '#e89b72',
    groundColor: 0x2d4a36,
    curbA: 0xe11d48,
    curbB: 0xf8fafc,
    sunColor: 0xffe4b5,
    sunIntensity: 2.1,
    hemiSky: 0xfdba74,
    hemiGround: 0x1e293b,
    accentColor: 0x38bdf8,
  },
  midnight: {
    id: 'midnight',
    name: 'Neon Nightway',
    subtitle: 'Technical hairpins under glowing city skylines',
    laps: 3,
    roadWidth: 16,
    skyTop: '#020617',
    skyBottom: '#1e1b4b',
    fogColor: '#0f172a',
    groundColor: 0x0f172a,
    curbA: 0x06b6d4,
    curbB: 0xe879f9,
    sunColor: 0x93c5fd,
    sunIntensity: 1.4,
    hemiSky: 0x38bdf8,
    hemiGround: 0x090d16,
    accentColor: 0x22d3ee,
  },
};

export interface TrackSample {
  u: number;
  point: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
}

export interface TrackSystem {
  config: TrackConfig;
  group: THREE.Group;
  curve: THREE.CatmullRomCurve3;
  length: number;
  samples: TrackSample[];
  getFrameAt: (u: number) => TrackSample;
  findClosestSample: (pos: THREE.Vector3, hintU?: number) => TrackSample;
  dispose: () => void;
}

const SAMPLE_COUNT = 480;
const ROAD_SEGMENTS = 360;

function getControlPoints(trackId: TrackId): THREE.Vector3[] {
  if (trackId === 'midnight') {
    return [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, -110),
      new THREE.Vector3(55, 0, -195),
      new THREE.Vector3(150, 0, -205),
      new THREE.Vector3(210, 0, -135),
      new THREE.Vector3(165, 0, -55),
      new THREE.Vector3(220, 0, 35),
      new THREE.Vector3(185, 0, 145),
      new THREE.Vector3(85, 0, 175),
      new THREE.Vector3(-25, 0, 130),
      new THREE.Vector3(-60, 0, 55),
    ];
  }

  // Sunset Circuit
  return [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0, -120),
    new THREE.Vector3(45, 0, -220),
    new THREE.Vector3(145, 0, -250),
    new THREE.Vector3(235, 0, -190),
    new THREE.Vector3(250, 0, -75),
    new THREE.Vector3(175, 0, 15),
    new THREE.Vector3(205, 0, 125),
    new THREE.Vector3(120, 0, 195),
    new THREE.Vector3(15, 0, 150),
    new THREE.Vector3(-20, 0, 75),
  ];
}

function createSkyTexture(top: string, bottom: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, top);
    grad.addColorStop(0.62, bottom);
    grad.addColorStop(1, bottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 4, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCheckeredTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const size = 16;
    for (let y = 0; y < 32; y += size) {
      for (let x = 0; x < 128; x += size) {
        const even = ((x / size) + (y / size)) % 2 === 0;
        ctx.fillStyle = even ? '#f8fafc' : '#0f172a';
        ctx.fillRect(x, y, size, size);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildRibbonGeometry(
  curve: THREE.CatmullRomCurve3,
  segments: number,
  innerOffset: number,
  outerOffset: number,
  yOffset: number
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const up = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i <= segments; i++) {
    const u = (i % segments) / segments;
    const pt = curve.getPointAt(u);
    const tangent = curve.getTangentAt(u).setY(0).normalize();
    const right = new THREE.Vector3().crossVectors(tangent, up).normalize();

    const leftPt = pt.clone().addScaledVector(right, innerOffset);
    const rightPt = pt.clone().addScaledVector(right, outerOffset);

    positions.push(leftPt.x, leftPt.y + yOffset, leftPt.z);
    positions.push(rightPt.x, rightPt.y + yOffset, rightPt.z);

    normals.push(0, 1, 0, 0, 1, 0);
    uvs.push(0, i / segments, 1, i / segments);

    if (i < segments) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2);
      indices.push(base + 1, base + 3, base + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

export function createTrack(trackId: TrackId): TrackSystem {
  const config = TRACK_CONFIGS[trackId];
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const trackDispose = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const controlPoints = getControlPoints(trackId);
  const curve = new THREE.CatmullRomCurve3(controlPoints, true, 'catmullrom', 0.5);
  const length = curve.getLength();
  const up = new THREE.Vector3(0, 1, 0);

  // Precompute samples
  const samples: TrackSample[] = [];
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const u = i / SAMPLE_COUNT;
    const point = curve.getPointAt(u);
    const tangent = curve.getTangentAt(u).setY(0).normalize();
    const right = new THREE.Vector3().crossVectors(tangent, up).normalize();
    samples.push({ u, point, tangent, right });
  }

  // Sky dome
  const skyTex = trackDispose(createSkyTexture(config.skyTop, config.skyBottom));
  const skyGeo = trackDispose(new THREE.SphereGeometry(720, 24, 16));
  const skyMat = trackDispose(
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
  );
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.position.set(95, 0, -20);
  group.add(skyDome);

  // Ground plane
  const groundGeo = trackDispose(new THREE.PlaneGeometry(1600, 1600));
  const groundMat = trackDispose(
    new THREE.MeshStandardMaterial({ color: config.groundColor, roughness: 0.95 })
  );
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(95, -0.06, -20);
  ground.receiveShadow = true;
  group.add(ground);

  const halfW = config.roadWidth / 2;

  // Asphalt road surface
  const roadGeo = trackDispose(buildRibbonGeometry(curve, ROAD_SEGMENTS, -halfW, halfW, 0.01));
  const roadMat = trackDispose(
    new THREE.MeshStandardMaterial({ color: 0x262b36, roughness: 0.85, metalness: 0.08 })
  );
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  // Shoulder strips
  const leftShoulderGeo = trackDispose(
    buildRibbonGeometry(curve, ROAD_SEGMENTS, -halfW - 1.2, -halfW, 0.02)
  );
  const rightShoulderGeo = trackDispose(
    buildRibbonGeometry(curve, ROAD_SEGMENTS, halfW, halfW + 1.2, 0.02)
  );
  const shoulderMat = trackDispose(
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 })
  );
  const leftShoulder = new THREE.Mesh(leftShoulderGeo, shoulderMat);
  const rightShoulder = new THREE.Mesh(rightShoulderGeo, shoulderMat);
  leftShoulder.receiveShadow = true;
  rightShoulder.receiveShadow = true;
  group.add(leftShoulder, rightShoulder);

  // Curbs (instanced alternating blocks along both edges)
  const curbCount = 240;
  const curbGeo = trackDispose(new THREE.BoxGeometry(0.85, 0.14, (length / curbCount) * 0.92));
  const curbMatA = trackDispose(new THREE.MeshStandardMaterial({ color: config.curbA, roughness: 0.6 }));
  const curbMatB = trackDispose(new THREE.MeshStandardMaterial({ color: config.curbB, roughness: 0.6 }));

  const curbInstA = new THREE.InstancedMesh(curbGeo, curbMatA, curbCount);
  const curbInstB = new THREE.InstancedMesh(curbGeo, curbMatB, curbCount);
  curbInstA.receiveShadow = true;
  curbInstB.receiveShadow = true;

  const dummy = new THREE.Object3D();
  let idxA = 0;
  let idxB = 0;

  for (let i = 0; i < curbCount; i++) {
    const u = i / curbCount;
    const pt = curve.getPointAt(u);
    const tangent = curve.getTangentAt(u).setY(0).normalize();
    const right = new THREE.Vector3().crossVectors(tangent, up).normalize();
    const yaw = Math.atan2(tangent.x, tangent.z);

    const targetMesh = i % 2 === 0 ? curbInstA : curbInstB;
    const targetIdx = i % 2 === 0 ? idxA++ : idxB++;

    // Left curb
    dummy.position.copy(pt).addScaledVector(right, -halfW - 0.35);
    dummy.position.y = 0.05;
    dummy.rotation.set(0, yaw, 0);
    dummy.updateMatrix();
    targetMesh.setMatrixAt(targetIdx, dummy.matrix);

    // Right curb (put in opposite color or same alternating)
    const otherMesh = i % 2 === 0 ? curbInstB : curbInstA;
    const otherIdx = i % 2 === 0 ? idxB++ : idxA++;
    dummy.position.copy(pt).addScaledVector(right, halfW + 0.35);
    dummy.position.y = 0.05;
    dummy.rotation.set(0, yaw, 0);
    dummy.updateMatrix();
    otherMesh.setMatrixAt(otherIdx, dummy.matrix);
  }
  curbInstA.count = idxA;
  curbInstB.count = idxB;
  curbInstA.instanceMatrix.needsUpdate = true;
  curbInstB.instanceMatrix.needsUpdate = true;
  group.add(curbInstA, curbInstB);

  // Dashed lane markings (2 lane dividers for 3 lanes)
  const dashCount = 150;
  const dashGeo = trackDispose(new THREE.BoxGeometry(0.22, 0.02, 2.2));
  const dashMat = trackDispose(
    new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.85 })
  );
  const dashMesh = new THREE.InstancedMesh(dashGeo, dashMat, dashCount * 2);
  let dashIdx = 0;
  for (let i = 0; i < dashCount; i++) {
    const u = i / dashCount;
    const pt = curve.getPointAt(u);
    const tangent = curve.getTangentAt(u).setY(0).normalize();
    const right = new THREE.Vector3().crossVectors(tangent, up).normalize();
    const yaw = Math.atan2(tangent.x, tangent.z);

    for (const laneOffset of [-config.roadWidth / 6, config.roadWidth / 6]) {
      dummy.position.copy(pt).addScaledVector(right, laneOffset);
      dummy.position.y = 0.03;
      dummy.rotation.set(0, yaw, 0);
      dummy.updateMatrix();
      dashMesh.setMatrixAt(dashIdx++, dummy.matrix);
    }
  }
  dashMesh.instanceMatrix.needsUpdate = true;
  group.add(dashMesh);

  // Guardrails (posts + continuous top rails)
  const postCount = 120;
  const postGeo = trackDispose(new THREE.BoxGeometry(0.22, 0.9, 0.22));
  const postMat = trackDispose(
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.5, roughness: 0.4 })
  );
  const postMesh = new THREE.InstancedMesh(postGeo, postMat, postCount * 2);
  postMesh.castShadow = true;
  let postIdx = 0;
  for (let i = 0; i < postCount; i++) {
    const u = i / postCount;
    const pt = curve.getPointAt(u);
    const tangent = curve.getTangentAt(u).setY(0).normalize();
    const right = new THREE.Vector3().crossVectors(tangent, up).normalize();
    const yaw = Math.atan2(tangent.x, tangent.z);

    for (const side of [-1, 1]) {
      dummy.position.copy(pt).addScaledVector(right, side * (halfW + 1.35));
      dummy.position.y = 0.45;
      dummy.rotation.set(0, yaw, 0);
      dummy.updateMatrix();
      postMesh.setMatrixAt(postIdx++, dummy.matrix);
    }
  }
  postMesh.instanceMatrix.needsUpdate = true;
  group.add(postMesh);

  // Continuous guardrail beams
  const railMat = trackDispose(
    new THREE.MeshStandardMaterial({
      color: trackId === 'midnight' ? 0x38bdf8 : 0xcbd5e1,
      emissive: trackId === 'midnight' ? 0x0ea5e9 : 0x000000,
      emissiveIntensity: trackId === 'midnight' ? 0.45 : 0,
      metalness: 0.6,
      roughness: 0.35,
    })
  );
  const leftRailGeo = trackDispose(
    buildRibbonGeometry(curve, ROAD_SEGMENTS, -halfW - 1.38, -halfW - 1.18, 0.72)
  );
  const rightRailGeo = trackDispose(
    buildRibbonGeometry(curve, ROAD_SEGMENTS, halfW + 1.18, halfW + 1.38, 0.72)
  );
  group.add(new THREE.Mesh(leftRailGeo, railMat), new THREE.Mesh(rightRailGeo, railMat));

  // Distance / Chevron markers every 10% of track
  const markerGeo = trackDispose(new THREE.BoxGeometry(0.9, 1.4, 0.25));
  const markerMat = trackDispose(
    new THREE.MeshStandardMaterial({
      color: config.accentColor,
      emissive: config.accentColor,
      emissiveIntensity: 0.5,
    })
  );
  const markerMesh = new THREE.InstancedMesh(markerGeo, markerMat, 20);
  let markerIdx = 0;
  for (let i = 1; i <= 10; i++) {
    const u = (i * 0.1) % 1;
    const pt = curve.getPointAt(u);
    const tangent = curve.getTangentAt(u).setY(0).normalize();
    const right = new THREE.Vector3().crossVectors(tangent, up).normalize();
    const yaw = Math.atan2(tangent.x, tangent.z);

    for (const side of [-1, 1]) {
      dummy.position.copy(pt).addScaledVector(right, side * (halfW + 2.4));
      dummy.position.y = 0.85;
      dummy.rotation.set(0, yaw, 0);
      dummy.updateMatrix();
      markerMesh.setMatrixAt(markerIdx++, dummy.matrix);
    }
  }
  markerMesh.instanceMatrix.needsUpdate = true;
  group.add(markerMesh);

  // Start / Finish Gantry at u = 0
  const startPt = curve.getPointAt(0);
  const startTan = curve.getTangentAt(0).setY(0).normalize();
  const startRight = new THREE.Vector3().crossVectors(startTan, up).normalize();
  const startYaw = Math.atan2(startTan.x, startTan.z);

  const gantryGroup = new THREE.Group();
  gantryGroup.position.copy(startPt);
  gantryGroup.rotation.y = startYaw;

  const pillarGeo = trackDispose(new THREE.BoxGeometry(0.7, 6.2, 0.7));
  const pillarMat = trackDispose(
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.4, roughness: 0.4 })
  );
  const leftPillar = new THREE.Mesh(pillarGeo, pillarMat);
  leftPillar.position.set(-halfW - 1.5, 3.1, 0);
  leftPillar.castShadow = true;

  const rightPillar = new THREE.Mesh(pillarGeo, pillarMat);
  rightPillar.position.set(halfW + 1.5, 3.1, 0);
  rightPillar.castShadow = true;

  const bannerTex = trackDispose(createCheckeredTexture());
  const bannerGeo = trackDispose(new THREE.BoxGeometry(config.roadWidth + 3.6, 1.4, 0.5));
  const bannerMat = trackDispose(new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.5 }));
  const banner = new THREE.Mesh(bannerGeo, bannerMat);
  banner.position.set(0, 5.7, 0);
  banner.castShadow = true;

  // Start line on road
  const startLineGeo = trackDispose(new THREE.PlaneGeometry(config.roadWidth, 2.2));
  const startLineMat = trackDispose(
    new THREE.MeshBasicMaterial({ map: bannerTex, side: THREE.DoubleSide })
  );
  const startLine = new THREE.Mesh(startLineGeo, startLineMat);
  startLine.rotation.x = -Math.PI / 2;
  startLine.position.set(0, 0.035, 0);

  gantryGroup.add(leftPillar, rightPillar, banner, startLine);
  group.add(gantryGroup);

  // Unused startRight lint avoidance
  void startRight;

  // Scenery: Instanced Trees, Buildings, and Distant Mountains
  const treeCount = 130;
  const trunkGeo = trackDispose(new THREE.CylinderGeometry(0.32, 0.45, 2.6, 6));
  const trunkMat = trackDispose(new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 }));
  const crownGeo = trackDispose(new THREE.ConeGeometry(2.1, 5.5, 7));
  const crownMat = trackDispose(
    new THREE.MeshStandardMaterial({
      color: trackId === 'midnight' ? 0x064e3b : 0x15803d,
      roughness: 0.85,
    })
  );
  const trunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const crownMesh = new THREE.InstancedMesh(crownGeo, crownMat, treeCount);
  trunkMesh.castShadow = true;
  crownMesh.castShadow = true;

  // Deterministic pseudo-random generator for clean, repeatable scenery
  let seed = trackId === 'midnight' ? 4219 : 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  let treeIdx = 0;
  for (let i = 0; i < treeCount; i++) {
    const u = (i / treeCount + rand() * 0.006) % 1;
    const pt = curve.getPointAt(u);
    const tangent = curve.getTangentAt(u).setY(0).normalize();
    const right = new THREE.Vector3().crossVectors(tangent, up).normalize();
    const side = rand() > 0.5 ? 1 : -1;
    const dist = halfW + 7 + rand() * 34;

    const pos = pt.clone().addScaledVector(right, side * dist);
    // Skip if too close to any other part of the track
    let tooClose = false;
    for (let s = 0; s < samples.length; s += 8) {
      if (samples[s].point.distanceToSquared(pos) < (halfW + 4.5) ** 2) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;

    const scale = 0.85 + rand() * 0.75;
    dummy.position.set(pos.x, 1.3 * scale, pos.z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix();
    trunkMesh.setMatrixAt(treeIdx, dummy.matrix);

    dummy.position.set(pos.x, 4.6 * scale, pos.z);
    dummy.updateMatrix();
    crownMesh.setMatrixAt(treeIdx, dummy.matrix);
    treeIdx++;
  }
  trunkMesh.count = treeIdx;
  crownMesh.count = treeIdx;
  trunkMesh.instanceMatrix.needsUpdate = true;
  crownMesh.instanceMatrix.needsUpdate = true;
  group.add(trunkMesh, crownMesh);

  // Buildings / Grandstands
  const buildingCount = 44;
  const bldgGeo = trackDispose(new THREE.BoxGeometry(1, 1, 1));
  const bldgMat = trackDispose(
    new THREE.MeshStandardMaterial({
      color: trackId === 'midnight' ? 0x1e293b : 0x64748b,
      emissive: trackId === 'midnight' ? 0x0ea5e9 : 0x000000,
      emissiveIntensity: trackId === 'midnight' ? 0.18 : 0,
      roughness: 0.75,
    })
  );
  const bldgMesh = new THREE.InstancedMesh(bldgGeo, bldgMat, buildingCount);
  bldgMesh.castShadow = true;
  bldgMesh.receiveShadow = true;

  let bldgIdx = 0;
  for (let i = 0; i < buildingCount; i++) {
    const u = i / buildingCount;
    const pt = curve.getPointAt(u);
    const tangent = curve.getTangentAt(u).setY(0).normalize();
    const right = new THREE.Vector3().crossVectors(tangent, up).normalize();
    const side = i % 2 === 0 ? 1 : -1;
    const dist = halfW + 18 + rand() * 38;
    const pos = pt.clone().addScaledVector(right, side * dist);

    let tooClose = false;
    for (let s = 0; s < samples.length; s += 8) {
      if (samples[s].point.distanceToSquared(pos) < (halfW + 10) ** 2) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;

    const w = 7 + rand() * 9;
    const h = trackId === 'midnight' ? 16 + rand() * 38 : 8 + rand() * 18;
    const d = 7 + rand() * 9;
    dummy.position.set(pos.x, h / 2, pos.z);
    dummy.rotation.set(0, Math.atan2(tangent.x, tangent.z), 0);
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    bldgMesh.setMatrixAt(bldgIdx++, dummy.matrix);
  }
  bldgMesh.count = bldgIdx;
  bldgMesh.instanceMatrix.needsUpdate = true;
  group.add(bldgMesh);

  // Distant Mountains ring
  const mtnCount = 24;
  const mtnGeo = trackDispose(new THREE.ConeGeometry(45, 75, 5));
  const mtnMat = trackDispose(
    new THREE.MeshStandardMaterial({
      color: trackId === 'midnight' ? 0x1e1b4b : 0x475569,
      roughness: 0.95,
    })
  );
  const mtnMesh = new THREE.InstancedMesh(mtnGeo, mtnMat, mtnCount);
  for (let i = 0; i < mtnCount; i++) {
    const angle = (i / mtnCount) * Math.PI * 2;
    const radius = 370 + rand() * 95;
    const scale = 0.8 + rand() * 1.1;
    dummy.position.set(95 + Math.cos(angle) * radius, 32 * scale, -20 + Math.sin(angle) * radius);
    dummy.rotation.set(0, rand() * Math.PI, 0);
    dummy.scale.set(scale * 1.3, scale, scale * 1.3);
    dummy.updateMatrix();
    mtnMesh.setMatrixAt(i, dummy.matrix);
  }
  mtnMesh.instanceMatrix.needsUpdate = true;
  group.add(mtnMesh);

  function getFrameAt(u: number): TrackSample {
    const wrapped = ((u % 1) + 1) % 1;
    const idx = Math.floor(wrapped * SAMPLE_COUNT) % SAMPLE_COUNT;
    return samples[idx];
  }

  function findClosestSample(pos: THREE.Vector3, hintU?: number): TrackSample {
    if (hintU !== undefined) {
      const wrapped = ((hintU % 1) + 1) % 1;
      const centerIdx = Math.floor(wrapped * SAMPLE_COUNT) % SAMPLE_COUNT;
      let bestIdx = centerIdx;
      let bestDist = Infinity;
      const windowRadius = 24;
      for (let offset = -windowRadius; offset <= windowRadius; offset++) {
        const idx = (centerIdx + offset + SAMPLE_COUNT) % SAMPLE_COUNT;
        const d = samples[idx].point.distanceToSquared(pos);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = idx;
        }
      }
      return samples[bestIdx];
    }

    let best = samples[0];
    let bestDist = Infinity;
    for (let i = 0; i < samples.length; i++) {
      const d = samples[i].point.distanceToSquared(pos);
      if (d < bestDist) {
        bestDist = d;
        best = samples[i];
      }
    }
    return best;
  }

  function dispose() {
    for (const item of disposables) {
      item.dispose();
    }
  }

  return {
    config,
    group,
    curve,
    length,
    samples,
    getFrameAt,
    findClosestSample,
    dispose,
  };
}
