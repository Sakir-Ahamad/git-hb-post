import * as pc from 'playcanvas';

const MAX_SPEED = 56;
const BOOST_MAX_SPEED = 72;
const ACCEL = 33;
const BOOST_ACCEL = 52;
const BRAKE_DECEL = 42;
const REVERSE_MAX = -16;
const CAR_RADIUS = 1.65;

export function createRacers(track, playerRgb) {
  const slots = [
    { id: 'ai-1', isPlayer: false, rgb: [0.95, 0.25, 0.35], u: 0.991, lane: -3.4, maxSpd: 51.5 },
    { id: 'ai-2', isPlayer: false, rgb: [0.98, 0.8, 0.12], u: 0.984, lane: 3.4, maxSpd: 50.0 },
    { id: 'ai-3', isPlayer: false, rgb: [0.66, 0.33, 0.97], u: 0.977, lane: -3.4, maxSpd: 48.5 },
    { id: 'player', isPlayer: true, rgb: playerRgb, u: 0.97, lane: 3.4, maxSpd: MAX_SPEED },
  ];

  return slots.map((s) => {
    const sample = track.getFrameAt(s.u);
    const pos = new pc.Vec3(
      sample.point.x + sample.right.x * s.lane,
      0,
      sample.point.z + sample.right.z * s.lane
    );
    const yaw = Math.atan2(-sample.tangent.x, -sample.tangent.z);

    return {
      id: s.id,
      isPlayer: s.isPlayer,
      rgb: s.rgb,
      pos,
      vel: new pc.Vec3(0, 0, 0),
      yaw,
      speed: 0,
      steerAngle: 0,
      driftSlip: 0,
      boost: 100,
      boosting: false,
      braking: false,
      u: s.u,
      lap: 0,
      totalProgress: s.u - 1,
      finished: false,
      finishTime: null,
      bestLapTime: null,
      lapStartTime: 0,
      laneOffset: s.lane,
      targetLaneOffset: s.lane,
      laneTimer: 1.5 + Math.random() * 2,
      baseMaxSpeed: s.maxSpd,
    };
  });
}

export function respawnRacer(racer, track) {
  const sample = track.findClosestSample(racer.pos, racer.u);
  racer.pos.set(sample.point.x, 0, sample.point.z);
  racer.vel.set(0, 0, 0);
  racer.speed = 0;
  racer.driftSlip = 0;
  racer.yaw = Math.atan2(-sample.tangent.x, -sample.tangent.z);
  racer.u = sample.u;
}

function updateLap(racer, newU, raceTime, totalLaps) {
  const prevU = racer.u;
  let lapCompleted = null;
  let justFinished = false;

  if (prevU > 0.85 && newU < 0.15) {
    if (racer.lap >= 1 && !racer.finished) {
      const lapDur = raceTime - racer.lapStartTime;
      if (racer.bestLapTime === null || lapDur < racer.bestLapTime) {
        racer.bestLapTime = lapDur;
      }
      lapCompleted = racer.lap;
    }
    racer.lap += 1;
    racer.lapStartTime = raceTime;
    if (racer.lap > totalLaps && !racer.finished) {
      racer.finished = true;
      racer.finishTime = raceTime;
      justFinished = true;
    }
  } else if (prevU < 0.15 && newU > 0.85) {
    racer.lap -= 1;
  }

  racer.u = newU;
  racer.totalProgress = racer.lap - 1 + racer.u;
  return { lapCompleted, justFinished };
}

export function stepPhysics(racers, track, input, dt, raceTime, wasBoosting) {
  const player = racers.find((r) => r.isPlayer);
  const maxLat = track.roadWidth * 0.5 - 1.15;
  let collided = false;
  let lapCompleted = null;
  let playerFinished = false;

  // --- Player ---
  const steerInput = (input.left ? 1 : 0) - (input.right ? 1 : 0);
  player.steerAngle += (steerInput * 0.9 - player.steerAngle) * Math.min(1, dt * 12);

  const canBoost = input.boost && player.boost > 2 && !player.finished;
  player.boosting = canBoost;
  const boostStarted = canBoost && !wasBoosting;

  if (canBoost) {
    player.boost = Math.max(0, player.boost - dt * 28);
  } else {
    const rate = input.drift && Math.abs(player.speed) > 15 ? 18 : 8;
    player.boost = Math.min(100, player.boost + dt * rate);
  }

  // PlayCanvas local forward is -Z
  const fwd = new pc.Vec3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
  const right = new pc.Vec3(Math.cos(player.yaw), 0, -Math.sin(player.yaw));

  let fwdSpeed = player.vel.dot(fwd);
  let latSpeed = player.vel.dot(right);
  player.braking = input.brake && fwdSpeed > 2;

  if (!player.finished) {
    if (canBoost) fwdSpeed += BOOST_ACCEL * dt;
    else if (input.throttle) fwdSpeed += ACCEL * dt;
    else if (input.brake) {
      fwdSpeed -= fwdSpeed > 0.5 ? BRAKE_DECEL * dt : ACCEL * 0.65 * dt;
    } else {
      fwdSpeed *= Math.max(0, 1 - dt * 0.85);
    }
  } else {
    fwdSpeed *= Math.max(0, 1 - dt * 1.4);
  }

  const top = canBoost ? BOOST_MAX_SPEED : MAX_SPEED;
  fwdSpeed = Math.max(REVERSE_MAX, Math.min(top, fwdSpeed));

  const speedNorm = Math.min(1, Math.abs(fwdSpeed) / 14);
  const turnSign = fwdSpeed >= -0.5 ? 1 : -1;
  const driftMult = input.drift ? 1.32 : 1.0;
  player.yaw += player.steerAngle * 2.25 * speedNorm * driftMult * turnSign * dt;

  const grip = input.drift ? 3.1 : 9.5;
  latSpeed *= Math.max(0, 1 - grip * dt);

  const targetSlip = input.drift ? player.steerAngle * 0.24 * speedNorm : 0;
  player.driftSlip += (targetSlip - player.driftSlip) * Math.min(1, dt * 8);

  const newFwd = new pc.Vec3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
  const newRight = new pc.Vec3(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
  player.vel.set(
    newFwd.x * fwdSpeed + newRight.x * latSpeed,
    0,
    newFwd.z * fwdSpeed + newRight.z * latSpeed
  );
  player.speed = fwdSpeed;

  player.pos.x += player.vel.x * dt;
  player.pos.z += player.vel.z * dt;

  // Barrier collision
  const pSample = track.findClosestSample(player.pos, player.u);
  const dx = player.pos.x - pSample.point.x;
  const dz = player.pos.z - pSample.point.z;
  const pLat = dx * pSample.right.x + dz * pSample.right.z;

  if (Math.abs(pLat) > maxLat) {
    const sign = Math.sign(pLat);
    player.pos.x = pSample.point.x + pSample.right.x * sign * maxLat;
    player.pos.z = pSample.point.z + pSample.right.z * sign * maxLat;

    const outVel = (player.vel.x * pSample.right.x + player.vel.z * pSample.right.z) * sign;
    if (outVel > 0) {
      player.vel.x -= pSample.right.x * sign * outVel * 1.35;
      player.vel.z -= pSample.right.z * sign * outVel * 1.35;
      player.vel.mulScalar(0.84);
      if (outVel > 3.5) collided = true;
    }
  }

  const pLap = updateLap(player, pSample.u, raceTime, track.totalLaps);
  if (pLap.lapCompleted !== null) lapCompleted = pLap.lapCompleted;
  if (pLap.justFinished) playerFinished = true;

  // --- AI Rivals ---
  for (let i = 0; i < racers.length; i++) {
    const ai = racers[i];
    if (ai.isPlayer) continue;

    ai.laneTimer -= dt;
    if (ai.laneTimer <= 0) {
      ai.targetLaneOffset = (Math.random() - 0.5) * (track.roadWidth - 5.2);
      ai.laneTimer = 1.8 + Math.random() * 2.5;
    }

    for (let j = 0; j < racers.length; j++) {
      if (i === j) continue;
      const other = racers[j];
      const du = (other.u - ai.u + 1) % 1;
      if (du > 0 && du < 0.035 && Math.abs(other.laneOffset - ai.laneOffset) < 2.6) {
        ai.targetLaneOffset = other.laneOffset > 0 ? -3.6 : 3.6;
      }
    }

    ai.laneOffset += (ai.targetLaneOffset - ai.laneOffset) * Math.min(1, dt * 2.4);

    // Rubber-banding
    const gap = player.totalProgress - ai.totalProgress;
    const rubberBand = Math.max(-7.5, Math.min(9.0, gap * 42));
    const targetSpd = ai.finished ? 18 : Math.max(32, ai.baseMaxSpeed + rubberBand);
    ai.speed += (targetSpd - ai.speed) * Math.min(1, dt * 2.2);

    const lookFrame = track.getFrameAt((ai.u + 0.024) % 1);
    const tx = lookFrame.point.x + lookFrame.right.x * ai.laneOffset - ai.pos.x;
    const tz = lookFrame.point.z + lookFrame.right.z * ai.laneOffset - ai.pos.z;
    const desiredYaw = Math.atan2(-tx, -tz);

    let yawDiff = desiredYaw - ai.yaw;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;

    ai.steerAngle = Math.max(-0.8, Math.min(0.8, yawDiff * 1.8));
    ai.yaw += yawDiff * Math.min(1, dt * 6.5);

    ai.vel.set(-Math.sin(ai.yaw) * ai.speed, 0, -Math.cos(ai.yaw) * ai.speed);
    ai.pos.x += ai.vel.x * dt;
    ai.pos.z += ai.vel.z * dt;

    const aiSample = track.findClosestSample(ai.pos, ai.u);
    updateLap(ai, aiSample.u, raceTime, track.totalLaps);
  }

  // --- Car-to-Car Collisions ---
  for (let i = 0; i < racers.length; i++) {
    for (let j = i + 1; j < racers.length; j++) {
      const a = racers[i];
      const b = racers[j];
      const cdx = a.pos.x - b.pos.x;
      const cdz = a.pos.z - b.pos.z;
      const dist = Math.hypot(cdx, cdz);
      const minDist = CAR_RADIUS * 2;

      if (dist > 0.001 && dist < minDist) {
        const nx = cdx / dist;
        const nz = cdz / dist;
        const overlap = (minDist - dist) * 0.5;
        a.pos.x += nx * overlap;
        a.pos.z += nz * overlap;
        b.pos.x -= nx * overlap;
        b.pos.z -= nz * overlap;

        const sepVel = (a.vel.x - b.vel.x) * nx + (a.vel.z - b.vel.z) * nz;
        if (sepVel < 0) {
          const imp = -sepVel * 0.65;
          a.vel.x += nx * imp;
          a.vel.z += nz * imp;
          b.vel.x -= nx * imp;
          b.vel.z -= nz * imp;
          if ((a.isPlayer || b.isPlayer) && Math.abs(sepVel) > 4) {
            collided = true;
          }
        }
      }
    }
  }

  // --- Position ---
  const sorted = [...racers].sort((a, b) => {
    if (a.finished && b.finished) return (a.finishTime ?? 0) - (b.finishTime ?? 0);
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.totalProgress - a.totalProgress;
  });

  return {
    collided,
    boostStarted,
    lapCompleted,
    playerFinished,
    playerPosition: sorted.findIndex((r) => r.isPlayer) + 1,
  };
}
