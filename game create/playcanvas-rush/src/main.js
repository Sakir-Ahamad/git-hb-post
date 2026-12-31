import * as pc from 'playcanvas';
import './style.css';
import { createTrack } from './game/track.js';
import { createCarEntity } from './game/car.js';
import { createRacers, respawnRacer, stepPhysics } from './game/physics.js';
import { AudioEngine } from './game/audio.js';
import { createHud } from './ui/hud.js';

const BEST_TIME_KEY = 'veloce_3d_best_time';

function loadBestTime() {
  try {
    const raw = localStorage.getItem(BEST_TIME_KEY);
    if (!raw) return null;
    const val = parseFloat(raw);
    return Number.isFinite(val) && val > 0 ? val : null;
  } catch {
    return null;
  }
}

function saveBestTime(sec) {
  try {
    localStorage.setItem(BEST_TIME_KEY, sec.toFixed(2));
  } catch {
    // Ignore storage errors
  }
}

function initGame() {
  const canvas = document.getElementById('application-canvas');
  const uiRoot = document.getElementById('ui-root');
  if (!canvas || !uiRoot) return;

  const app = new pc.Application(canvas, {
    graphicsDeviceOptions: { antialias: true },
  });
  app.setCanvasFillMode(pc.FILLMODE_FILL_WINDOW);
  app.setCanvasResolution(pc.RESOLUTION_AUTO);
  app.graphicsDevice.maxPixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  app.start();

  // Fog & Ambient Lighting
  app.scene.ambientLight = new pc.Color(0.34, 0.38, 0.5);
  if (app.scene.fog && typeof app.scene.fog === 'object') {
    app.scene.fog.type = pc.FOG_EXP2;
    app.scene.fog.color = new pc.Color(0.16, 0.25, 0.42);
    app.scene.fog.density = 0.0024;
  }

  // Sun Directional Light with Shadows
  const sun = new pc.Entity('SunLight');
  sun.addComponent('light', {
    type: 'directional',
    color: new pc.Color(1, 0.94, 0.84),
    intensity: 1.55,
    castShadows: true,
    shadowBias: 0.2,
    shadowDistance: 120,
    shadowResolution: 1024,
  });
  sun.setEulerAngles(48, 32, 0);
  app.root.addChild(sun);

  // Camera
  const camera = new pc.Entity('MainCamera');
  camera.addComponent('camera', {
    clearColor: new pc.Color(0.12, 0.2, 0.36),
    fov: 62,
    nearClip: 0.5,
    farClip: 900,
  });
  app.root.addChild(camera);

  // World & Audio
  const audio = new AudioEngine();
  const track = createTrack(app);

  let playerRgb = [0.22, 0.74, 0.97];
  let racers = createRacers(track, playerRgb);
  const carEntities = new Map();

  for (const r of racers) {
    const carVis = createCarEntity(app, r.rgb);
    carVis.entity.setLocalPosition(r.pos.x, r.pos.y, r.pos.z);
    carVis.entity.setEulerAngles(0, (r.yaw * 180) / Math.PI, 0);
    carEntities.set(r.id, carVis);
  }

  let phase = 'title'; // 'title' | 'countdown' | 'racing' | 'paused' | 'finished'
  let raceTime = 0;
  let countdownTimer = 3.2;
  let lastBeep = 4;
  let collisionCooldown = 0;
  let bestTime = loadBestTime();

  const input = {
    throttle: false,
    brake: false,
    left: false,
    right: false,
    drift: false,
    boost: false,
  };

  function resetRace() {
    racers = createRacers(track, playerRgb);
    for (const r of racers) {
      const ce = carEntities.get(r.id);
      if (ce) {
        ce.setBodyColor(r.rgb);
        ce.entity.setLocalPosition(r.pos.x, r.pos.y, r.pos.z);
        ce.entity.setEulerAngles(0, (r.yaw * 180) / Math.PI, 0);
      }
    }
    raceTime = 0;
    countdownTimer = 3.2;
    lastBeep = 4;
    collisionCooldown = 0;
  }

  const hud = createHud(uiRoot, {
    onPlay: () => {
      audio.init();
      resetRace();
      phase = 'countdown';
      hud.setPhase('countdown');
      hud.setCountdown('3');
      hud.updateTelemetry({
        speedKmh: 0,
        lap: 1,
        totalLaps: track.totalLaps,
        position: 4,
        totalRacers: 4,
        boost: 100,
      });
    },
    onPause: () => {
      if (phase === 'racing') {
        phase = 'paused';
        hud.setPhase('paused');
      }
    },
    onResume: () => {
      if (phase === 'paused') {
        phase = 'racing';
        hud.setPhase('racing');
      }
    },
    onTitle: () => {
      resetRace();
      phase = 'title';
      hud.setPhase('title');
      hud.setTitleBest(bestTime);
    },
    onPaintChange: (rgb) => {
      playerRgb = rgb;
      const p = racers.find((r) => r.isPlayer);
      if (p) p.rgb = rgb;
      const ce = carEntities.get('player');
      if (ce) ce.setBodyColor(rgb);
    },
    onToggleMute: () => {
      audio.init();
      audio.setMuted(!audio.muted);
      hud.setMuted(audio.muted);
    },
    onRespawn: () => {
      if (phase === 'racing') {
        const p = racers.find((r) => r.isPlayer);
        if (p) respawnRacer(p, track);
      }
    },
    onTouchInput: (key, active) => {
      input[key] = active;
    },
  });

  hud.setPhase('title');
  hud.setTitleBest(bestTime);

  // Input listeners
  const setKey = (code, down) => {
    if (code === 'KeyW' || code === 'ArrowUp') input.throttle = down;
    if (code === 'KeyS' || code === 'ArrowDown') input.brake = down;
    if (code === 'KeyA' || code === 'ArrowLeft') input.left = down;
    if (code === 'KeyD' || code === 'ArrowRight') input.right = down;
    if (code === 'Space') input.drift = down;
    if (code === 'ShiftLeft' || code === 'ShiftRight') input.boost = down;
  };

  const onKeyDown = (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    setKey(e.code, true);
    if (e.code === 'KeyR' && phase === 'racing') {
      const p = racers.find((r) => r.isPlayer);
      if (p) respawnRacer(p, track);
    }
    if (e.code === 'Escape') {
      if (phase === 'racing') {
        phase = 'paused';
        hud.setPhase('paused');
      } else if (phase === 'paused') {
        phase = 'racing';
        hud.setPhase('racing');
      }
    }
  };

  const onKeyUp = (e) => setKey(e.code, false);
  const onResize = () => app.resizeCanvas();

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('resize', onResize);

  // Chase-cam vectors
  const camPos = new pc.Vec3();
  const camTarget = new pc.Vec3();
  const lookTarget = new pc.Vec3();
  let titleAngle = 0;

  app.on('update', (rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const player = racers.find((r) => r.isPlayer);

    if (phase === 'title') {
      titleAngle += dt * 0.35;
      camera.setLocalPosition(
        player.pos.x + Math.sin(titleAngle) * 11,
        4.2,
        player.pos.z + Math.cos(titleAngle) * 11
      );
      camera.lookAt(player.pos.x, 1.0, player.pos.z);
      track.updateScenery(player.pos);
      audio.updateEngine(0, false, false);
      return;
    }

    if (phase === 'countdown') {
      countdownTimer -= dt;
      const sec = Math.ceil(countdownTimer);
      if (sec !== lastBeep && sec >= 1 && sec <= 3) {
        lastBeep = sec;
        hud.setCountdown(String(sec));
        audio.playCountdownBeep(false);
      }
      if (countdownTimer <= 0) {
        hud.setCountdown('GO!');
        audio.playCountdownBeep(true);
        phase = 'racing';
        hud.setPhase('racing');
      }

      const fwdX = -Math.sin(player.yaw);
      const fwdZ = -Math.cos(player.yaw);
      camera.setLocalPosition(player.pos.x - fwdX * 9.5, 4.1, player.pos.z - fwdZ * 9.5);
      camera.lookAt(player.pos.x + fwdX * 8, 1.1, player.pos.z + fwdZ * 8);
      track.updateScenery(player.pos);
      audio.updateEngine(4, false, true);
      return;
    }

    if (phase === 'racing') {
      raceTime += dt;
      collisionCooldown = Math.max(0, collisionCooldown - dt);
      const wasBoosting = player.boosting;

      const res = stepPhysics(racers, track, input, dt, raceTime, wasBoosting);

      if (res.boostStarted) audio.playBoostWhoosh();
      if (res.collided && collisionCooldown <= 0) {
        audio.playCollisionThud();
        collisionCooldown = 0.25;
      }
      if (res.lapCompleted !== null) audio.playLapChime();

      for (const r of racers) {
        const ce = carEntities.get(r.id);
        if (!ce) continue;
        ce.entity.setLocalPosition(r.pos.x, r.pos.y, r.pos.z);
        ce.entity.setEulerAngles(0, ((r.yaw + r.driftSlip) * 180) / Math.PI, 0);
        ce.updateVisuals({
          speed: r.speed,
          steerAngle: r.steerAngle,
          braking: r.braking,
          boosting: r.boosting,
          dt,
        });
      }

      // Smooth Chase-Cam with Look-Ahead & Speed-Based FOV Kick
      const fwdX = -Math.sin(player.yaw);
      const fwdZ = -Math.cos(player.yaw);
      const backDist = 9.2 + (player.boosting ? 1.1 : 0);
      camTarget.set(player.pos.x - fwdX * backDist, 4.0, player.pos.z - fwdZ * backDist);
      camPos.lerp(camera.getLocalPosition(), camTarget, Math.min(1, dt * 8.5));
      camera.setLocalPosition(camPos);

      lookTarget.set(player.pos.x + fwdX * 10, 1.1, player.pos.z + fwdZ * 10);
      camera.lookAt(lookTarget);

      const targetFov = 62 + Math.min(18, (Math.abs(player.speed) / 70) * 18);
      camera.camera.fov += (targetFov - camera.camera.fov) * Math.min(1, dt * 6);

      track.updateScenery(player.pos);
      audio.updateEngine(Math.abs(player.speed), player.boosting, true);

      hud.updateTelemetry({
        speedKmh: Math.abs(player.speed) * 3.6,
        lap: player.lap,
        totalLaps: track.totalLaps,
        position: res.playerPosition,
        totalRacers: racers.length,
        boost: player.boost,
      });

      if (res.playerFinished) {
        const total = player.finishTime ?? raceTime;
        const isNewBest = bestTime === null || total < bestTime;
        if (isNewBest) {
          bestTime = total;
          saveBestTime(total);
        }
        phase = 'finished';
        hud.setPhase('finished');
        hud.setFinishStats({
          totalTime: total,
          bestLap: player.bestLapTime,
          bestRecord: bestTime,
          position: res.playerPosition,
          isNewBest,
        });
        audio.playLapChime();
        audio.updateEngine(0, false, false);
      }
      return;
    }

    audio.updateEngine(0, false, false);
  });

  function teardown() {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('beforeunload', teardown);
    audio.destroy();
    hud.destroy();
    track.destroy();
    carEntities.forEach((c) => c.destroy());
    app.destroy();
  }

  window.addEventListener('beforeunload', teardown);
  return teardown;
}

initGame();
