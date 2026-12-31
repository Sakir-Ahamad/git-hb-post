import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { HUD } from './components/HUD';
import { AudioEngine } from './game/audio';
import {
  createRaceState,
  InputState,
  RacerState,
  respawnRacer,
  stepPhysics,
} from './game/physics';
import { CarVisuals, createCarMesh } from './scene/car';
import { createTrack, TRACK_CONFIGS, TrackId, TrackSystem } from './scene/track';

type GamePhase = 'title' | 'countdown' | 'racing' | 'paused' | 'finished';

const PAINT_OPTIONS = [
  { name: 'Cobalt', hex: 0x38bdf8, css: '#38bdf8' },
  { name: 'Crimson', hex: 0xef4444, css: '#ef4444' },
  { name: 'Emerald', hex: 0x22c55e, css: '#22c55e' },
  { name: 'Solar', hex: 0xf97316, css: '#f97316' },
  { name: 'Pearl', hex: 0xe2e8f0, css: '#e2e8f0' },
];

const BEST_TIME_PREFIX = 'apex_circuit_best_';

function loadBestTime(trackId: TrackId): number | null {
  try {
    const raw = localStorage.getItem(`${BEST_TIME_PREFIX}${trackId}`);
    if (!raw) return null;
    const val = parseFloat(raw);
    return Number.isFinite(val) && val > 0 ? val : null;
  } catch {
    return null;
  }
}

function saveBestTime(trackId: TrackId, sec: number): void {
  try {
    localStorage.setItem(`${BEST_TIME_PREFIX}${trackId}`, sec.toFixed(2));
  } catch {
    // Ignore storage errors
  }
}

function formatTime(sec: number | null): string {
  if (sec === null || !Number.isFinite(sec)) return '--:--.--';
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${mins}:${rem.toFixed(2).padStart(5, '0')}`;
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const audioRef = useRef<AudioEngine | null>(null);

  const [phase, setPhase] = useState<GamePhase>('title');
  const [trackId, setTrackId] = useState<TrackId>('sunset');
  const [paintHex, setPaintHex] = useState<number>(PAINT_OPTIONS[0].hex);
  const [muted, setMuted] = useState(false);
  const [countdownLabel, setCountdownLabel] = useState('3');
  const [bestTime, setBestTime] = useState<number | null>(() => loadBestTime('sunset'));

  const [hudState, setHudState] = useState({
    speedKmh: 0,
    lap: 1,
    position: 4,
    boost: 100,
  });

  const [finishStats, setFinishStats] = useState<{
    totalTime: number;
    bestLap: number | null;
    position: number;
    isNewBest: boolean;
  } | null>(null);

  // Mutable refs for the 60fps loop
  const phaseRef = useRef<GamePhase>('title');
  const inputRef = useRef<InputState>({
    throttle: false,
    brake: false,
    left: false,
    right: false,
    drift: false,
    boost: false,
  });

  const sceneRefs = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    track: TrackSystem;
    racers: RacerState[];
    carMeshes: Map<string, CarVisuals>;
    sunLight: THREE.DirectionalLight;
    hemiLight: THREE.HemisphereLight;
    raceTime: number;
    countdownTimer: number;
    lastBeepSecond: number;
    collisionCooldown: number;
  } | null>(null);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    setBestTime(loadBestTime(trackId));
  }, [trackId]);

  const rebuildWorld = useCallback(
    (selectedTrack: TrackId, selectedColor: number) => {
      const refs = sceneRefs.current;
      if (!refs) return;

      // Dispose previous track & car meshes
      refs.scene.remove(refs.track.group);
      refs.track.dispose();
      refs.carMeshes.forEach((cm) => {
        refs.scene.remove(cm.group);
        cm.dispose();
      });
      refs.carMeshes.clear();

      // Build new track
      const newTrack = createTrack(selectedTrack);
      refs.track = newTrack;
      refs.scene.add(newTrack.group);
      refs.scene.fog = new THREE.Fog(newTrack.config.fogColor, 95, 420);

      // Update lighting palette
      refs.sunLight.color.setHex(newTrack.config.sunColor);
      refs.sunLight.intensity = newTrack.config.sunIntensity;
      refs.hemiLight.color.setHex(newTrack.config.hemiSky);
      refs.hemiLight.groundColor.setHex(newTrack.config.hemiGround);

      // Build racers & car meshes
      const racers = createRaceState(newTrack, selectedColor);
      refs.racers = racers;
      for (const racer of racers) {
        const cm = createCarMesh(racer.color);
        cm.group.position.copy(racer.pos);
        cm.group.rotation.y = racer.yaw;
        refs.scene.add(cm.group);
        refs.carMeshes.set(racer.id, cm);
      }

      refs.raceTime = 0;
      refs.countdownTimer = 3.2;
      refs.lastBeepSecond = 4;
      refs.collisionCooldown = 0;
    },
    []
  );

  // Mount Three.js renderer & animation loop
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const audio = new AudioEngine();
    audioRef.current = audio;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      62,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.5,
      900
    );

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const hemiLight = new THREE.HemisphereLight(0xfdba74, 0x1e293b, 0.85);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xffe4b5, 2.1);
    sunLight.position.set(80, 120, 60);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 260;
    const d = 65;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    scene.add(sunLight);
    scene.add(sunLight.target);

    const initialTrack = createTrack('sunset');
    scene.add(initialTrack.group);
    scene.fog = new THREE.Fog(initialTrack.config.fogColor, 95, 420);

    const racers = createRaceState(initialTrack, PAINT_OPTIONS[0].hex);
    const carMeshes = new Map<string, CarVisuals>();
    for (const r of racers) {
      const cm = createCarMesh(r.color);
      cm.group.position.copy(r.pos);
      cm.group.rotation.y = r.yaw;
      scene.add(cm.group);
      carMeshes.set(r.id, cm);
    }

    sceneRefs.current = {
      scene,
      camera,
      renderer,
      track: initialTrack,
      racers,
      carMeshes,
      sunLight,
      hemiLight,
      raceTime: 0,
      countdownTimer: 3.2,
      lastBeepSecond: 4,
      collisionCooldown: 0,
    };

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    let lastTime = performance.now();
    let hudSyncTimer = 0;
    let rafId = 0;
    const camPosTarget = new THREE.Vector3();
    const camLookTarget = new THREE.Vector3();

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const refs = sceneRefs.current;
      if (!refs) return;
      const currentPhase = phaseRef.current;
      const player = refs.racers.find((r) => r.isPlayer)!;

      if (currentPhase === 'title') {
        // Gentle showcase orbit around player car on grid
        const angle = now * 0.00035;
        camera.position.set(
          player.pos.x + Math.sin(angle) * 11,
          player.pos.y + 4.2,
          player.pos.z + Math.cos(angle) * 11
        );
        camera.lookAt(player.pos.x, player.pos.y + 1.0, player.pos.z);
        audio.updateEngine(0, false, false);
      } else if (currentPhase === 'countdown') {
        refs.countdownTimer -= dt;
        const sec = Math.ceil(refs.countdownTimer);
        if (sec !== refs.lastBeepSecond && sec >= 1 && sec <= 3) {
          refs.lastBeepSecond = sec;
          setCountdownLabel(String(sec));
          audio.playCountdownBeep(false);
        }
        if (refs.countdownTimer <= 0) {
          setCountdownLabel('GO!');
          audio.playCountdownBeep(true);
          phaseRef.current = 'racing';
          setPhase('racing');
        }
        // Chase cam behind player
        const back = new THREE.Vector3(Math.sin(player.yaw), 0, Math.cos(player.yaw));
        camera.position.copy(player.pos).addScaledVector(back, -9.5).add(new THREE.Vector3(0, 4.1, 0));
        camera.lookAt(player.pos.x + back.x * 8, player.pos.y + 1.1, player.pos.z + back.z * 8);
        audio.updateEngine(4, false, true);
      } else if (currentPhase === 'racing') {
        refs.raceTime += dt;
        refs.collisionCooldown = Math.max(0, refs.collisionCooldown - dt);
        const wasBoosting = player.boosting;

        const res = stepPhysics(
          refs.racers,
          refs.track,
          inputRef.current,
          dt,
          refs.raceTime,
          wasBoosting
        );

        if (res.boostStarted) {
          audio.playBoostWhoosh();
        }
        if (res.collided && refs.collisionCooldown <= 0) {
          audio.playCollisionThud();
          refs.collisionCooldown = 0.25;
        }
        if (res.lapCompleted !== null) {
          audio.playLapChime();
        }

        // Update car visuals
        for (const r of refs.racers) {
          const cm = refs.carMeshes.get(r.id);
          if (!cm) continue;
          cm.group.position.copy(r.pos);
          cm.group.rotation.y = r.yaw + r.driftSlip;
          cm.updateVisuals({
            speed: r.speed,
            steerAngle: r.steerAngle,
            braking: r.braking,
            boosting: r.boosting,
            dt,
          });
        }

        // Dynamic Chase Camera + Speed-based FOV kick
        const forward = new THREE.Vector3(Math.sin(player.yaw), 0, Math.cos(player.yaw));
        camPosTarget
          .copy(player.pos)
          .addScaledVector(forward, -9.2 - (player.boosting ? 1.1 : 0))
          .add(new THREE.Vector3(0, 4.0, 0));
        camera.position.lerp(camPosTarget, Math.min(1, dt * 8.5));

        camLookTarget.copy(player.pos).addScaledVector(forward, 10).add(new THREE.Vector3(0, 1.1, 0));
        camera.lookAt(camLookTarget);

        const targetFov = 62 + Math.min(18, (Math.abs(player.speed) / 72) * 18);
        camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 6);
        camera.updateProjectionMatrix();

        // Keep shadow frustum centered near player
        sunLight.position.set(player.pos.x + 45, 85, player.pos.z + 35);
        sunLight.target.position.copy(player.pos);

        audio.updateEngine(Math.abs(player.speed), player.boosting, true);

        hudSyncTimer += dt;
        if (hudSyncTimer >= 0.05) {
          hudSyncTimer = 0;
          setHudState({
            speedKmh: Math.abs(player.speed) * 3.6,
            lap: player.lap,
            position: res.playerPosition,
            boost: player.boost,
          });
        }

        if (res.playerFinished) {
          const totalTime = player.finishTime ?? refs.raceTime;
          const prevBest = loadBestTime(refs.track.config.id);
          const isNewBest = prevBest === null || totalTime < prevBest;
          if (isNewBest) {
            saveBestTime(refs.track.config.id, totalTime);
            setBestTime(totalTime);
          }
          setFinishStats({
            totalTime,
            bestLap: player.bestLapTime,
            position: res.playerPosition,
            isNewBest,
          });
          phaseRef.current = 'finished';
          setPhase('finished');
          audio.playLapChime();
          audio.updateEngine(0, false, false);
        }
      } else {
        audio.updateEngine(0, false, false);
      }

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      audio.dispose();

      if (sceneRefs.current) {
        sceneRefs.current.track.dispose();
        sceneRefs.current.carMeshes.forEach((cm) => cm.dispose());
      }
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Keyboard bindings
  useEffect(() => {
    const updateKey = (code: string, down: boolean) => {
      const inp = inputRef.current;
      if (code === 'KeyW' || code === 'ArrowUp') inp.throttle = down;
      if (code === 'KeyS' || code === 'ArrowDown') inp.brake = down;
      if (code === 'KeyA' || code === 'ArrowLeft') inp.left = down;
      if (code === 'KeyD' || code === 'ArrowRight') inp.right = down;
      if (code === 'Space') inp.drift = down;
      if (code === 'ShiftLeft' || code === 'ShiftRight') inp.boost = down;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      updateKey(e.code, true);

      if (e.code === 'KeyR' && phaseRef.current === 'racing' && sceneRefs.current) {
        const player = sceneRefs.current.racers.find((r) => r.isPlayer);
        if (player) respawnRacer(player, sceneRefs.current.track);
      }
      if (e.code === 'Escape') {
        if (phaseRef.current === 'racing') setPhase('paused');
        else if (phaseRef.current === 'paused') setPhase('racing');
      }
    };

    const onKeyUp = (e: KeyboardEvent) => updateKey(e.code, false);

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  const handleTrackChange = (id: TrackId) => {
    setTrackId(id);
    rebuildWorld(id, paintHex);
  };

  const handlePaintChange = (hex: number) => {
    setPaintHex(hex);
    const refs = sceneRefs.current;
    if (refs) {
      const player = refs.racers.find((r) => r.isPlayer);
      const cm = refs.carMeshes.get('player');
      if (player) player.color = hex;
      if (cm) cm.setBodyColor(hex);
    }
  };

  const startRace = () => {
    audioRef.current?.init();
    rebuildWorld(trackId, paintHex);
    setFinishStats(null);
    setCountdownLabel('3');
    setHudState({ speedKmh: 0, lap: 1, position: 4, boost: 100 });
    setPhase('countdown');
  };

  const handleToggleMute = () => {
    audioRef.current?.init();
    const next = !muted;
    setMuted(next);
    audioRef.current?.setMuted(next);
  };

  const handleRespawn = () => {
    if (phaseRef.current === 'racing' && sceneRefs.current) {
      const player = sceneRefs.current.racers.find((r) => r.isPlayer);
      if (player) respawnRacer(player, sceneRefs.current.track);
    }
  };

  const handleTouchInput = (key: keyof InputState, active: boolean) => {
    inputRef.current[key] = active;
  };

  return (
    <div className="app-root">
      <div className="canvas-mount" ref={mountRef} />

      {(phase === 'countdown' || phase === 'racing') && (
        <HUD
          speedKmh={hudState.speedKmh}
          lap={hudState.lap}
          totalLaps={TRACK_CONFIGS[trackId].laps}
          position={hudState.position}
          totalRacers={4}
          boost={hudState.boost}
          muted={muted}
          isRacing={phase === 'racing'}
          onToggleMute={handleToggleMute}
          onPause={() => setPhase('paused')}
          onRespawn={handleRespawn}
          onTouchInput={handleTouchInput}
        />
      )}

      {phase === 'countdown' && (
        <div className="countdown-banner">
          <div className="countdown-text">{countdownLabel}</div>
        </div>
      )}

      {phase === 'title' && (
        <div className="overlay-backdrop">
          <div className="overlay-card">
            <span className="badge">3D ARCADE RACING</span>
            <h1 className="game-title">APEX CIRCUIT</h1>
            <p className="game-sub">Drift corners, hit nitro on straights, and beat 3 AI rivals.</p>

            <div className="section-label">GARAGE PAINT</div>
            <div className="swatch-row">
              {PAINT_OPTIONS.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  className={`swatch ${paintHex === p.hex ? 'active' : ''}`}
                  style={{ backgroundColor: p.css }}
                  title={p.name}
                  aria-label={`Select ${p.name} paint`}
                  onClick={() => handlePaintChange(p.hex)}
                />
              ))}
            </div>

            <div className="section-label">SELECT CIRCUIT</div>
            <div className="track-grid">
              {(['sunset', 'midnight'] as TrackId[]).map((id) => {
                const cfg = TRACK_CONFIGS[id];
                return (
                  <button
                    key={id}
                    type="button"
                    className={`track-option ${trackId === id ? 'active' : ''}`}
                    onClick={() => handleTrackChange(id)}
                  >
                    <strong>{cfg.name}</strong>
                    <span>{cfg.laps} Laps</span>
                  </button>
                );
              })}
            </div>

            <div className="best-line">
              Best Race Time: {formatTime(bestTime)}
            </div>

            <div className="controls-summary">
              <strong>Desktop:</strong> WASD / Arrows &middot; Space Drift &middot; Shift Nitro &middot; R Respawn
              <br />
              <strong>Mobile:</strong> On-screen Steer, Gas, Brake &amp; Nitro
            </div>

            <button type="button" className="btn-primary" onClick={startRace}>
              START RACE
            </button>
          </div>
        </div>
      )}

      {phase === 'paused' && (
        <div className="overlay-backdrop">
          <div className="overlay-card">
            <span className="badge">PAUSED</span>
            <h2 className="game-title">RACE PAUSED</h2>
            <p className="game-sub">Catch your breath or head back to the garage.</p>
            <div className="btn-row">
              <button type="button" className="btn-secondary" onClick={() => setPhase('title')}>
                GARAGE
              </button>
              <button type="button" className="btn-secondary" onClick={startRace}>
                RESTART
              </button>
              <button type="button" className="btn-primary" onClick={() => setPhase('racing')}>
                RESUME
              </button>
            </div>
          </div>
        </div>
      )}

      {phase === 'finished' && finishStats && (
        <div className="overlay-backdrop">
          <div className="overlay-card">
            <span className="badge">
              {finishStats.isNewBest ? 'NEW TRACK RECORD!' : 'RACE COMPLETE'}
            </span>
            <h2 className="game-title">
              FINISHED #{finishStats.position}
            </h2>

            <div className="stats-grid">
              <div className="stat-tile">
                <span>TOTAL TIME</span>
                <strong>{formatTime(finishStats.totalTime)}</strong>
              </div>
              <div className="stat-tile">
                <span>BEST LAP</span>
                <strong>{formatTime(finishStats.bestLap)}</strong>
              </div>
              <div className="stat-tile">
                <span>TRACK RECORD</span>
                <strong>{formatTime(bestTime)}</strong>
              </div>
              <div className="stat-tile">
                <span>POSITION</span>
                <strong>#{finishStats.position} / 4</strong>
              </div>
            </div>

            <div className="btn-row">
              <button type="button" className="btn-secondary" onClick={() => setPhase('title')}>
                GARAGE
              </button>
              <button type="button" className="btn-primary" onClick={startRace}>
                RACE AGAIN
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
