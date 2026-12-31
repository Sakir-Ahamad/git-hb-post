import * as THREE from 'three';
import { TrackSystem } from '../scene/track';

export interface InputState {
  throttle: boolean;
  brake: boolean;
  left: boolean;
  right: boolean;
  drift: boolean;
  boost: boolean;
}

export interface RacerState {
  id: string;
  name: string;
  isPlayer: boolean;
  color: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  speed: number;
  steerAngle: number;
  driftSlip: number;
  boost: number; // 0..100
  boosting: boolean;
  braking: boolean;
  u: number;
  lap: number; // 1-indexed during race
  totalProgress: number; // (lap - 1) + u
  finished: boolean;
  finishTime: number | null;
  bestLapTime: number | null;
  lapStartTime: number;
  // AI specific
  laneOffset: number;
  targetLaneOffset: number;
  laneTimer: number;
  baseMaxSpeed: number;
}

export interface PhysicsStepResult {
  collided: boolean;
  boostStarted: boolean;
  lapCompleted: number | null;
  playerFinished: boolean;
  playerPosition: number;
}

const MAX_SPEED = 58; // ~208 km/h
const BOOST_MAX_SPEED = 74; // ~266 km/h
const ACCEL = 34;
const BOOST_ACCEL = 54;
const BRAKE_DECEL = 44;
const REVERSE_MAX = -16;
const CAR_RADIUS = 1.65;

export function createRaceState(track: TrackSystem, playerColor: number): RacerState[] {
  const racers: RacerState[] = [];
  const totalLaps = track.config.laps;
  void totalLaps;

  // Grid positions behind start line (u = 0.992 .. 0.974)
  const gridSlots = [
    { id: 'ai-1', name: 'Viper', isPlayer: false, color: 0xf43f5e, u: 0.992, lane: -3.4, speed: 53 },
    { id: 'ai-2', name: 'Volt', isPlayer: false, color: 0xfacc15, u: 0.985, lane: 3.4, speed: 51.5 },
    { id: 'ai-3', name: 'Phantom', isPlayer: false, color: 0xa855f7, u: 0.978, lane: -3.4, speed: 50 },
    { id: 'player', name: 'You', isPlayer: true, color: playerColor, u: 0.971, lane: 3.4, speed: MAX_SPEED },
  ];

  for (const slot of gridSlots) {
    const sample = track.getFrameAt(slot.u);
    const pos = sample.point.clone().addScaledVector(sample.right, slot.lane);
    const yaw = Math.atan2(sample.tangent.x, sample.tangent.z);

    racers.push({
      id: slot.id,
      name: slot.name,
      isPlayer: slot.isPlayer,
      color: slot.color,
      pos,
      vel: new THREE.Vector3(),
      yaw,
      speed: 0,
      steerAngle: 0,
      driftSlip: 0,
      boost: 100,
      boosting: false,
      braking: false,
      u: slot.u,
      lap: 0, // Crosses 0 -> 1 right after launch
      totalProgress: slot.u - 1,
      finished: false,
      finishTime: null,
      bestLapTime: null,
      lapStartTime: 0,
      laneOffset: slot.lane,
      targetLaneOffset: slot.lane,
      laneTimer: 1 + Math.random() * 2,
      baseMaxSpeed: slot.speed,
    });
  }

  return racers;
}

export function respawnRacer(racer: RacerState, track: TrackSystem): void {
  const sample = track.findClosestSample(racer.pos, racer.u);
  racer.pos.copy(sample.point);
  racer.vel.set(0, 0, 0);
  racer.speed = 0;
  racer.driftSlip = 0;
  racer.yaw = Math.atan2(sample.tangent.x, sample.tangent.z);
  racer.u = sample.u;
}

function updateLapProgress(
  racer: RacerState,
  newU: number,
  raceTime: number,
  totalLaps: number
): { lapCompleted: number | null; justFinished: boolean } {
  const prevU = racer.u;
  let lapCompleted: number | null = null;
  let justFinished = false;

  if (prevU > 0.85 && newU < 0.15) {
    if (racer.lap >= 1 && !racer.finished) {
      const lapDuration = raceTime - racer.lapStartTime;
      if (racer.bestLapTime === null || lapDuration < racer.bestLapTime) {
        racer.bestLapTime = lapDuration;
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
  racer.totalProgress = (racer.lap - 1) + racer.u;
  return { lapCompleted, justFinished };
}

export function stepPhysics(
  racers: RacerState[],
  track: TrackSystem,
  input: InputState,
  dt: number,
  raceTime: number,
  wasBoosting: boolean
): PhysicsStepResult {
  const player = racers.find((r) => r.isPlayer)!;
  const maxLateral = track.config.roadWidth * 0.5 - 1.15;
  let collided = false;
  let lapCompleted: number | null = null;
  let playerFinished = false;

  // --- 1. Player Physics ---
  const steerInput = (input.left ? 1 : 0) - (input.right ? 1 : 0);
  const targetSteer = steerInput * 0.9;
  player.steerAngle += (targetSteer - player.steerAngle) * Math.min(1, dt * 12);

  const canBoost = input.boost && player.boost > 2 && !player.finished;
  player.boosting = canBoost;
  const boostStarted = canBoost && !wasBoosting;

  if (canBoost) {
    player.boost = Math.max(0, player.boost - dt * 28);
  } else {
    const rechargeRate = input.drift && Math.abs(player.speed) > 15 ? 18 : 8;
    player.boost = Math.min(100, player.boost + dt * rechargeRate);
  }

  const forward = new THREE.Vector3(Math.sin(player.yaw), 0, Math.cos(player.yaw));
  const right = new THREE.Vector3(Math.cos(player.yaw), 0, -Math.sin(player.yaw));

  let forwardSpeed = player.vel.dot(forward);
  let lateralSpeed = player.vel.dot(right);

  player.braking = input.brake && forwardSpeed > 2;

  if (!player.finished) {
    if (canBoost) {
      forwardSpeed += BOOST_ACCEL * dt;
    } else if (input.throttle) {
      forwardSpeed += ACCEL * dt;
    } else if (input.brake) {
      if (forwardSpeed > 0.5) {
        forwardSpeed -= BRAKE_DECEL * dt;
      } else {
        forwardSpeed -= ACCEL * 0.65 * dt;
      }
    } else {
      // Natural coasting drag
      forwardSpeed *= Math.max(0, 1 - dt * 0.85);
    }
  } else {
    // Gentle slowdown after crossing finish
    forwardSpeed *= Math.max(0, 1 - dt * 1.4);
  }

  const topSpeed = canBoost ? BOOST_MAX_SPEED : MAX_SPEED;
  forwardSpeed = Math.max(REVERSE_MAX, Math.min(topSpeed, forwardSpeed));

  // Steering scales with speed (smooth at low & high speed)
  const speedNorm = Math.min(1, Math.abs(forwardSpeed) / 14);
  const turnSign = forwardSpeed >= -0.5 ? 1 : -1;
  const driftTurnBoost = input.drift ? 1.32 : 1.0;
  const turnRate = 2.25 * speedNorm * driftTurnBoost * turnSign;
  player.yaw += player.steerAngle * turnRate * dt;

  // Drift & lateral grip
  const grip = input.drift ? 3.2 : 9.5;
  lateralSpeed *= Math.max(0, 1 - grip * dt);

  const targetSlip = input.drift ? player.steerAngle * 0.24 * speedNorm : 0;
  player.driftSlip += (targetSlip - player.driftSlip) * Math.min(1, dt * 8);

  // Reconstruct world velocity
  const newForward = new THREE.Vector3(Math.sin(player.yaw), 0, Math.cos(player.yaw));
  const newRight = new THREE.Vector3(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
  player.vel.copy(newForward).multiplyScalar(forwardSpeed).addScaledVector(newRight, lateralSpeed);
  player.speed = forwardSpeed;

  player.pos.addScaledVector(player.vel, dt);

  // Track barrier collision for player
  const pSample = track.findClosestSample(player.pos, player.u);
  const toPlayer = new THREE.Vector3().subVectors(player.pos, pSample.point);
  const pLat = toPlayer.dot(pSample.right);

  if (Math.abs(pLat) > maxLateral) {
    const sign = Math.sign(pLat);
    player.pos.copy(pSample.point).addScaledVector(pSample.right, sign * maxLateral);

    // Dampen outward velocity component
    const outwardVel = player.vel.dot(pSample.right) * sign;
    if (outwardVel > 0) {
      player.vel.addScaledVector(pSample.right, -sign * outwardVel * 1.35);
      player.vel.multiplyScalar(0.84);
      if (outwardVel > 3.5) {
        collided = true;
      }
    }
  }

  const pLapRes = updateLapProgress(player, pSample.u, raceTime, track.config.laps);
  if (pLapRes.lapCompleted !== null) lapCompleted = pLapRes.lapCompleted;
  if (pLapRes.justFinished) playerFinished = true;

  // --- 2. AI Rival Cars ---
  for (const ai of racers) {
    if (ai.isPlayer) continue;

    ai.laneTimer -= dt;
    if (ai.laneTimer <= 0) {
      ai.targetLaneOffset = (Math.random() - 0.5) * (track.config.roadWidth - 5.2);
      ai.laneTimer = 1.8 + Math.random() * 2.6;
    }

    // Check if another car is close ahead in same lane -> switch lane to overtake
    for (const other of racers) {
      if (other === ai) continue;
      const du = ((other.u - ai.u) + 1) % 1;
      if (du > 0 && du < 0.035 && Math.abs(other.laneOffset - ai.laneOffset) < 2.6) {
        ai.targetLaneOffset = other.laneOffset > 0 ? -3.6 : 3.6;
      }
    }

    ai.laneOffset += (ai.targetLaneOffset - ai.laneOffset) * Math.min(1, dt * 2.4);

    // Rubber-banding relative to player
    const gap = player.totalProgress - ai.totalProgress;
    const rubberBand = Math.max(-7.5, Math.min(9.5, gap * 45));
    const targetSpeed = ai.finished ? 20 : Math.max(32, ai.baseMaxSpeed + rubberBand);

    ai.speed += (targetSpeed - ai.speed) * Math.min(1, dt * 2.2);

    const lookAheadU = (ai.u + 0.022) % 1;
    const targetFrame = track.getFrameAt(lookAheadU);
    const targetPos = targetFrame.point.clone().addScaledVector(targetFrame.right, ai.laneOffset);

    const toTarget = targetPos.sub(ai.pos);
    const desiredYaw = Math.atan2(toTarget.x, toTarget.z);
    let yawDiff = desiredYaw - ai.yaw;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;

    ai.steerAngle = Math.max(-0.8, Math.min(0.8, yawDiff * 1.8));
    ai.yaw += yawDiff * Math.min(1, dt * 6.5);

    const aiForward = new THREE.Vector3(Math.sin(ai.yaw), 0, Math.cos(ai.yaw));
    ai.vel.copy(aiForward).multiplyScalar(ai.speed);
    ai.pos.addScaledVector(ai.vel, dt);

    const aiSample = track.findClosestSample(ai.pos, ai.u);
    updateLapProgress(ai, aiSample.u, raceTime, track.config.laps);
  }

  // --- 3. Car-to-Car Collisions ---
  for (let i = 0; i < racers.length; i++) {
    for (let j = i + 1; j < racers.length; j++) {
      const a = racers[i];
      const b = racers[j];
      const delta = new THREE.Vector3().subVectors(a.pos, b.pos);
      delta.y = 0;
      const dist = delta.length();
      const minDist = CAR_RADIUS * 2;

      if (dist > 0.001 && dist < minDist) {
        const normal = delta.divideScalar(dist);
        const overlap = (minDist - dist) * 0.5;
        a.pos.addScaledVector(normal, overlap);
        b.pos.addScaledVector(normal, -overlap);

        const relVel = new THREE.Vector3().subVectors(a.vel, b.vel);
        const sepVel = relVel.dot(normal);
        if (sepVel < 0) {
          const impulse = normal.multiplyScalar(-sepVel * 0.65);
          a.vel.add(impulse);
          b.vel.sub(impulse);
          if ((a.isPlayer || b.isPlayer) && Math.abs(sepVel) > 4) {
            collided = true;
          }
        }
      }
    }
  }

  // --- 4. Compute Player Position (1..4) ---
  const sorted = [...racers].sort((a, b) => {
    if (a.finished && b.finished) {
      return (a.finishTime ?? 0) - (b.finishTime ?? 0);
    }
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.totalProgress - a.totalProgress;
  });
  const playerPosition = sorted.findIndex((r) => r.isPlayer) + 1;

  return {
    collided,
    boostStarted,
    lapCompleted,
    playerFinished,
    playerPosition,
  };
}
