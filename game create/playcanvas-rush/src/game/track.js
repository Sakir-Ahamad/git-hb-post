import * as pc from 'playcanvas';

export const ROAD_WIDTH = 16;
export const TOTAL_LAPS = 3;

const CONTROL_POINTS = [
  new pc.Vec3(0, 0, 0),
  new pc.Vec3(0, 0, -110),
  new pc.Vec3(45, 0, -210),
  new pc.Vec3(145, 0, -235),
  new pc.Vec3(225, 0, -170),
  new pc.Vec3(235, 0, -60),
  new pc.Vec3(165, 0, 20),
  new pc.Vec3(195, 0, 125),
  new pc.Vec3(110, 0, 185),
  new pc.Vec3(10, 0, 140),
  new pc.Vec3(-25, 0, 65),
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  const x =
    0.5 *
    (2 * p1.x +
      (-p0.x + p2.x) * t +
      (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
      (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3);
  const z =
    0.5 *
    (2 * p1.z +
      (-p0.z + p2.z) * t +
      (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * t2 +
      (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * t3);
  return new pc.Vec3(x, 0, z);
}

function sampleClosedSpline(points, sampleCount) {
  const n = points.length;
  const raw = [];
  for (let i = 0; i < sampleCount; i++) {
    const u = i / sampleCount;
    const scaled = u * n;
    const seg = Math.floor(scaled) % n;
    const localT = scaled - Math.floor(scaled);
    const p0 = points[(seg - 1 + n) % n];
    const p1 = points[seg];
    const p2 = points[(seg + 1) % n];
    const p3 = points[(seg + 2) % n];
    raw.push(catmullRom(p0, p1, p2, p3, localT));
  }

  const samples = [];
  for (let i = 0; i < sampleCount; i++) {
    const prev = raw[(i - 1 + sampleCount) % sampleCount];
    const curr = raw[i];
    const next = raw[(i + 1) % sampleCount];
    const tangent = new pc.Vec3().sub2(next, prev).normalize();
    // PlayCanvas forward is -Z; right = tangent x up
    const right = new pc.Vec3(-tangent.z, 0, tangent.x).normalize();
    samples.push({
      u: i / sampleCount,
      point: curr,
      tangent,
      right,
    });
  }
  return samples;
}

function createCanvasTexture(app, drawFn, width = 256, height = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) drawFn(ctx, width, height);

  const tex = new pc.Texture(app.graphicsDevice, {
    width,
    height,
    format: pc.PIXELFORMAT_RGBA8,
    mipmaps: true,
    addressU: pc.ADDRESS_REPEAT,
    addressV: pc.ADDRESS_REPEAT,
  });
  tex.setSource(canvas);
  return tex;
}

export function createTrack(app) {
  const root = new pc.Entity('TrackRoot');
  app.root.addChild(root);

  const SAMPLE_COUNT = 360;
  const samples = sampleClosedSpline(CONTROL_POINTS, SAMPLE_COUNT);
  const textures = [];
  const materials = [];

  const registerMat = (mat) => {
    materials.push(mat);
    return mat;
  };

  // Procedural Asphalt + Dashed Lane Markings Texture
  const roadTex = createCanvasTexture(
    app,
    (ctx, w, h) => {
      ctx.fillStyle = '#252a34';
      ctx.fillRect(0, 0, w, h);

      // Subtle asphalt grain
      for (let i = 0; i < 650; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.05)';
        ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
      }

      // Edge lines
      ctx.fillStyle = 'rgba(248, 250, 252, 0.78)';
      ctx.fillRect(8, 0, 5, h);
      ctx.fillRect(w - 13, 0, 5, h);

      // 2 dashed lane dividers (3 lanes)
      ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
      ctx.fillRect(w / 3 - 3, 24, 6, h * 0.55);
      ctx.fillRect((w * 2) / 3 - 3, 24, 6, h * 0.55);
    },
    256,
    256
  );
  textures.push(roadTex);

  const roadMat = registerMat(new pc.StandardMaterial());
  roadMat.diffuseMap = roadTex;
  roadMat.shininess = 18;
  roadMat.update();

  // Procedural Red/White Curb Texture
  const curbTex = createCanvasTexture(
    app,
    (ctx, w, h) => {
      ctx.fillStyle = '#e11d48';
      ctx.fillRect(0, 0, w, h / 2);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, h / 2, w, h / 2);
    },
    64,
    128
  );
  textures.push(curbTex);

  const curbMat = registerMat(new pc.StandardMaterial());
  curbMat.diffuseMap = curbTex;
  curbMat.update();

  // Procedural Checkered Banner Texture
  const checkerTex = createCanvasTexture(
    app,
    (ctx, w, h) => {
      const sz = 16;
      for (let y = 0; y < h; y += sz) {
        for (let x = 0; x < w; x += sz) {
          ctx.fillStyle = ((x / sz + y / sz) | 0) % 2 === 0 ? '#f8fafc' : '#0f172a';
          ctx.fillRect(x, y, sz, sz);
        }
      }
    },
    256,
    64
  );
  textures.push(checkerTex);

  const checkerMat = registerMat(new pc.StandardMaterial());
  checkerMat.diffuseMap = checkerTex;
  checkerMat.update();

  const groundMat = registerMat(new pc.StandardMaterial());
  groundMat.diffuse = new pc.Color(0.14, 0.24, 0.17);
  groundMat.update();

  const railMat = registerMat(new pc.StandardMaterial());
  railMat.diffuse = new pc.Color(0.75, 0.8, 0.86);
  railMat.metalness = 0.5;
  railMat.update();

  const trunkMat = registerMat(new pc.StandardMaterial());
  trunkMat.diffuse = new pc.Color(0.42, 0.22, 0.09);
  trunkMat.update();

  const crownMat = registerMat(new pc.StandardMaterial());
  crownMat.diffuse = new pc.Color(0.1, 0.45, 0.22);
  crownMat.update();

  const bldgMat = registerMat(new pc.StandardMaterial());
  bldgMat.diffuse = new pc.Color(0.32, 0.38, 0.48);
  bldgMat.update();

  const mtnMat = registerMat(new pc.StandardMaterial());
  mtnMat.diffuse = new pc.Color(0.24, 0.28, 0.38);
  mtnMat.update();

  // Ground plane
  const ground = new pc.Entity('Ground');
  ground.addComponent('render', { type: 'plane', material: groundMat, receiveShadows: true });
  ground.setLocalPosition(95, -0.08, -20);
  ground.setLocalScale(1400, 1, 1400);
  root.addChild(ground);

  // Build Road Segments, Curbs, and Guardrails
  const ROAD_SEGMENTS = 180;
  const step = SAMPLE_COUNT / ROAD_SEGMENTS;
  const halfW = ROAD_WIDTH / 2;

  for (let i = 0; i < ROAD_SEGMENTS; i++) {
    const idxA = Math.floor(i * step) % SAMPLE_COUNT;
    const idxB = Math.floor(((i + 1) % ROAD_SEGMENTS) * step) % SAMPLE_COUNT;
    const a = samples[idxA];
    const b = samples[idxB];

    const mid = new pc.Vec3().add2(a.point, b.point).mulScalar(0.5);
    const dir = new pc.Vec3().sub2(b.point, a.point);
    const segLen = dir.length();
    dir.normalize();
    const yawDeg = (Math.atan2(-dir.x, -dir.z) * 180) / Math.PI;
    const right = new pc.Vec3(-dir.z, 0, dir.x);

    // Asphalt segment
    const roadSeg = new pc.Entity();
    roadSeg.addComponent('render', { type: 'box', material: roadMat, receiveShadows: true });
    roadSeg.setLocalPosition(mid.x, 0, mid.z);
    roadSeg.setEulerAngles(0, yawDeg, 0);
    roadSeg.setLocalScale(ROAD_WIDTH, 0.12, segLen * 1.12);
    root.addChild(roadSeg);

    // Left & Right Curbs
    for (const side of [-1, 1]) {
      const curb = new pc.Entity();
      curb.addComponent('render', { type: 'box', material: curbMat, receiveShadows: true });
      curb.setLocalPosition(
        mid.x + right.x * side * (halfW + 0.45),
        0.04,
        mid.z + right.z * side * (halfW + 0.45)
      );
      curb.setEulerAngles(0, yawDeg, 0);
      curb.setLocalScale(0.9, 0.16, segLen * 1.08);
      root.addChild(curb);

      // Guardrail every 2nd segment
      if (i % 2 === 0) {
        const rail = new pc.Entity();
        rail.addComponent('render', { type: 'box', material: railMat, castShadows: true });
        rail.setLocalPosition(
          mid.x + right.x * side * (halfW + 1.3),
          0.65,
          mid.z + right.z * side * (halfW + 1.3)
        );
        rail.setEulerAngles(0, yawDeg, 0);
        rail.setLocalScale(0.24, 0.45, segLen * 2.1);
        root.addChild(rail);
      }
    }
  }

  // Start / Finish Gantry at u = 0
  const start = samples[0];
  const startYawDeg = (Math.atan2(-start.tangent.x, -start.tangent.z) * 180) / Math.PI;
  const gantry = new pc.Entity('StartGantry');
  gantry.setLocalPosition(start.point.x, 0, start.point.z);
  gantry.setEulerAngles(0, startYawDeg, 0);

  for (const side of [-1, 1]) {
    const pillar = new pc.Entity();
    pillar.addComponent('render', { type: 'box', material: railMat, castShadows: true });
    pillar.setLocalPosition(side * (halfW + 1.4), 3.1, 0);
    pillar.setLocalScale(0.7, 6.2, 0.7);
    gantry.addChild(pillar);
  }
  const banner = new pc.Entity();
  banner.addComponent('render', { type: 'box', material: checkerMat, castShadows: true });
  banner.setLocalPosition(0, 5.7, 0);
  banner.setLocalScale(ROAD_WIDTH + 3.4, 1.3, 0.45);
  gantry.addChild(banner);

  const startLine = new pc.Entity();
  startLine.addComponent('render', { type: 'box', material: checkerMat });
  startLine.setLocalPosition(0, 0.08, 0);
  startLine.setLocalScale(ROAD_WIDTH, 0.04, 2.2);
  gantry.addChild(startLine);
  root.addChild(gantry);

  // Scenery Props with Distance-based Recycling (enabled/disabled by proximity)
  const sceneryProps = [];
  let seed = 7331;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 95; i++) {
    const s = samples[Math.floor((i / 95) * SAMPLE_COUNT) % SAMPLE_COUNT];
    const side = rand() > 0.5 ? 1 : -1;
    const dist = halfW + 7 + rand() * 34;
    const pos = new pc.Vec3(
      s.point.x + s.right.x * side * dist,
      0,
      s.point.z + s.right.z * side * dist
    );

    // Ensure prop doesn't overlap another bend of the track
    let overlap = false;
    for (let k = 0; k < SAMPLE_COUNT; k += 8) {
      if (samples[k].point.distance(pos) < halfW + 4.5) {
        overlap = true;
        break;
      }
    }
    if (overlap) continue;

    const prop = new pc.Entity();
    prop.setLocalPosition(pos.x, 0, pos.z);

    if (i % 4 === 0) {
      // Stylized building
      const h = 8 + rand() * 18;
      const b = new pc.Entity();
      b.addComponent('render', { type: 'box', material: bldgMat, castShadows: true });
      b.setLocalPosition(0, h / 2, 0);
      b.setLocalScale(6 + rand() * 7, h, 6 + rand() * 7);
      prop.addChild(b);
    } else {
      // Stylized tree
      const sc = 0.85 + rand() * 0.7;
      const trunk = new pc.Entity();
      trunk.addComponent('render', { type: 'cylinder', material: trunkMat, castShadows: true });
      trunk.setLocalPosition(0, 1.3 * sc, 0);
      trunk.setLocalScale(0.6 * sc, 2.6 * sc, 0.6 * sc);

      const crown = new pc.Entity();
      crown.addComponent('render', { type: 'cone', material: crownMat, castShadows: true });
      crown.setLocalPosition(0, 4.4 * sc, 0);
      crown.setLocalScale(4.0 * sc, 5.2 * sc, 4.0 * sc);
      prop.addChild(trunk, crown);
    }

    root.addChild(prop);
    sceneryProps.push({ entity: prop, pos });
  }

  // Distant Mountains
  for (let i = 0; i < 18; i++) {
    const angle = (i / 18) * Math.PI * 2;
    const rad = 360 + rand() * 80;
    const sc = 0.9 + rand() * 1.0;
    const mtn = new pc.Entity();
    mtn.addComponent('render', { type: 'cone', material: mtnMat });
    mtn.setLocalPosition(95 + Math.cos(angle) * rad, 32 * sc, -20 + Math.sin(angle) * rad);
    mtn.setLocalScale(85 * sc, 75 * sc, 85 * sc);
    root.addChild(mtn);
  }

  function getFrameAt(u) {
    const wrapped = ((u % 1) + 1) % 1;
    const idx = Math.floor(wrapped * SAMPLE_COUNT) % SAMPLE_COUNT;
    return samples[idx];
  }

  function findClosestSample(pos, hintU) {
    if (hintU !== undefined) {
      const wrapped = ((hintU % 1) + 1) % 1;
      const center = Math.floor(wrapped * SAMPLE_COUNT) % SAMPLE_COUNT;
      let bestIdx = center;
      let bestDistSq = Infinity;
      for (let off = -22; off <= 22; off++) {
        const idx = (center + off + SAMPLE_COUNT) % SAMPLE_COUNT;
        const p = samples[idx].point;
        const dx = p.x - pos.x;
        const dz = p.z - pos.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestDistSq) {
          bestDistSq = d2;
          bestIdx = idx;
        }
      }
      return samples[bestIdx];
    }

    let best = samples[0];
    let bestDistSq = Infinity;
    for (let i = 0; i < SAMPLE_COUNT; i++) {
      const p = samples[i].point;
      const dx = p.x - pos.x;
      const dz = p.z - pos.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        best = samples[i];
      }
    }
    return best;
  }

  function updateScenery(playerPos) {
    const maxDistSq = 250 * 250;
    for (let i = 0; i < sceneryProps.length; i++) {
      const item = sceneryProps[i];
      const dx = item.pos.x - playerPos.x;
      const dz = item.pos.z - playerPos.z;
      const visible = dx * dx + dz * dz < maxDistSq;
      if (item.entity.enabled !== visible) {
        item.entity.enabled = visible;
      }
    }
  }

  function destroy() {
    root.destroy();
    for (const m of materials) m.destroy();
    for (const t of textures) t.destroy();
  }

  return {
    root,
    samples,
    roadWidth: ROAD_WIDTH,
    totalLaps: TOTAL_LAPS,
    getFrameAt,
    findClosestSample,
    updateScenery,
    destroy,
  };
}
