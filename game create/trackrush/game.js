(() => {
  "use strict";

  const STORAGE_KEYS = {
    highScore: "trackrush_high_score",
    totalCoins: "trackrush_total_coins",
    muted: "trackrush_muted",
    touchPad: "trackrush_touch_pad",
  };

  // DOM Elements
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const hud = document.getElementById("hud");
  const hudScore = document.getElementById("hudScore");
  const hudCoins = document.getElementById("hudCoins");
  const hudSpeed = document.getElementById("hudSpeed");
  const muteBtn = document.getElementById("muteBtn");
  const pauseBtn = document.getElementById("pauseBtn");
  const touchPadBtn = document.getElementById("touchPadBtn");
  const touchControls = document.getElementById("touchControls");
  const tcLeft = document.getElementById("tcLeft");
  const tcRight = document.getElementById("tcRight");
  const tcJump = document.getElementById("tcJump");
  const tcSlide = document.getElementById("tcSlide");
  const gameOverBadge = document.getElementById("gameOverBadge");

  const startOverlay = document.getElementById("startOverlay");
  const pauseOverlay = document.getElementById("pauseOverlay");
  const gameOverOverlay = document.getElementById("gameOverOverlay");

  const startHighScore = document.getElementById("startHighScore");
  const startTotalCoins = document.getElementById("startTotalCoins");
  const finalScoreEl = document.getElementById("finalScore");
  const finalHighScoreEl = document.getElementById("finalHighScore");
  const finalCoinsEl = document.getElementById("finalCoins");
  const finalTotalCoinsEl = document.getElementById("finalTotalCoins");
  const newBestPill = document.getElementById("newBestPill");

  const playBtn = document.getElementById("playBtn");
  const resumeBtn = document.getElementById("resumeBtn");
  const restartFromPauseBtn = document.getElementById("restartFromPauseBtn");
  const playAgainBtn = document.getElementById("playAgainBtn");

  /* ==================== Web Audio Sound Synthesizer ==================== */
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = localStorage.getItem(STORAGE_KEYS.muted) === "true";
    }

    ensureContext() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    playCoin() {
      const ac = this.ensureContext();
      if (!ac) return;
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(987.77, now); // B5
      osc.frequency.exponentialRampToValueAtTime(1318.51, now + 0.075); // E6
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.17);
    }

    playJump() {
      const ac = this.ensureContext();
      if (!ac) return;
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(210, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.15);
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.18);
    }

    playLane() {
      const ac = this.ensureContext();
      if (!ac) return;
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.055);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.065);
    }

    playCrash() {
      const ac = this.ensureContext();
      if (!ac) return;
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(155, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.34);
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.37);
    }
  }

  const sfx = new SoundEngine();

  /* ==================== Game State & Constants ==================== */
  let width = 0;
  let height = 0;
  let dpr = 1;

  let highScore = Number(localStorage.getItem(STORAGE_KEYS.highScore) || 0);
  let totalCoins = Number(localStorage.getItem(STORAGE_KEYS.totalCoins) || 0);

  const PLAYER_Z = 0.095; // Distance of runner from bottom camera
  const LANE_SPACING = 1.0; // Normalized lane unit (-1, 0, 1)

  let state = "start"; // "start" | "playing" | "paused" | "gameover"
  let score = 0;
  let runCoins = 0;
  let distance = 0;
  let baseSpeed = 0.4; // ~30% gentler starting speed (Z-units per second)
  let speedMultiplier = 1.0;
  let nextSpawnDist = 0.78;
  let lastTime = 0;
  let shakeTimer = 0;
  let graceTimer = 0; // 0.8s spawn grace / invulnerability window
  let crashFlash = 0;
  let showTouchPad = localStorage.getItem(STORAGE_KEYS.touchPad) === "true";

  // 120ms input buffer for responsive mid-air / mid-slide swipes
  let bufferedAction = null; // "jump" | "slide" | "left" | "right"
  let bufferTimer = 0;
  const BUFFER_WINDOW = 0.12;

  const player = {
    targetLane: 0, // -1, 0, 1
    laneX: 0,
    y: 0, // Height above track in world units
    vy: 0,
    jumping: false,
    sliding: false,
    slideTimer: 0,
    runPhase: 0,
  };

  let obstacles = [];
  let coins = [];
  let particles = [];
  let buildings = [];

  function initBuildings() {
    buildings = [];
    const palette = ["#132444", "#182d52", "#1e355e", "#101f3a"];
    const accents = ["#22d3ee", "#fbbf24", "#38bdf8", "#f472b6"];
    for (let i = 0; i < 16; i++) {
      const z = i / 16;
      buildings.push({
        side: -1,
        z,
        w: 0.42 + (i % 3) * 0.14,
        h: 0.85 + ((i * 7) % 5) * 0.28,
        color: palette[i % palette.length],
        glow: accents[i % accents.length],
      });
      buildings.push({
        side: 1,
        z,
        w: 0.42 + ((i + 1) % 3) * 0.14,
        h: 0.9 + ((i * 5) % 5) * 0.26,
        color: palette[(i + 1) % palette.length],
        glow: accents[(i + 2) % accents.length],
      });
    }
  }

  /* ==================== Pseudo-3D Projection ==================== */
  function getHorizonY() {
    return height * 0.34;
  }

  // Maps depth z in [0..1] (0 = camera/bottom, 1 = horizon) to screen space
  function project(worldX, worldY, z) {
    const horizonY = getHorizonY();
    const trackH = height - horizonY;
    const clampedZ = Math.max(-0.1, Math.min(1.05, z));

    // Perspective scale curve
    const scale = 1 / (clampedZ * 4.4 + 0.32);
    const maxScale = 1 / 0.32;
    const normScale = scale / maxScale; // 1.0 at z=0, ~0.068 at z=1

    const screenY = horizonY + trackH * normScale - worldY * normScale * (height * 0.31);
    const halfTrackAtBottom = Math.min(width * 0.44, 290);
    const lanePixelWidth = halfTrackAtBottom * 0.64 * normScale;
    const screenX = width * 0.5 + worldX * lanePixelWidth;

    return { x: screenX, y: screenY, scale: normScale, laneW: lanePixelWidth };
  }

  /* ==================== Resize & Initialization ==================== */
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function updateStoredUI() {
    startHighScore.textContent = highScore.toLocaleString();
    startTotalCoins.textContent = totalCoins.toLocaleString();
    muteBtn.classList.toggle("is-muted", sfx.muted);
    muteBtn.setAttribute("aria-label", sfx.muted ? "Unmute sound" : "Mute sound");
    touchPadBtn.classList.toggle("is-active", showTouchPad);
    touchControls.hidden = !(showTouchPad && state === "playing");
  }

  function resetRun() {
    score = 0;
    runCoins = 0;
    distance = 0;
    baseSpeed = 0.4;
    speedMultiplier = 1.0;
    nextSpawnDist = 0.78;
    shakeTimer = 0;
    graceTimer = 0.8;
    crashFlash = 0;
    bufferedAction = null;
    bufferTimer = 0;

    player.targetLane = 0;
    player.laneX = 0;
    player.y = 0;
    player.vy = 0;
    player.jumping = false;
    player.sliding = false;
    player.slideTimer = 0;
    player.runPhase = 0;

    obstacles = [];
    coins = [];
    particles = [];
    initBuildings();
    syncHud();
  }

  function syncHud() {
    hudScore.textContent = Math.floor(score).toLocaleString();
    hudCoins.textContent = runCoins.toLocaleString();
    hudSpeed.textContent = `${speedMultiplier.toFixed(1)}x`;
  }

  function startGame() {
    sfx.ensureContext();
    resetRun();
    state = "playing";
    startOverlay.hidden = true;
    pauseOverlay.hidden = true;
    gameOverOverlay.hidden = true;
    hud.hidden = false;
    updateStoredUI();
    lastTime = performance.now();
  }

  function pauseGame() {
    if (state !== "playing") return;
    state = "paused";
    pauseOverlay.hidden = false;
    updateStoredUI();
  }

  function resumeGame() {
    if (state !== "paused") return;
    state = "playing";
    pauseOverlay.hidden = true;
    updateStoredUI();
    lastTime = performance.now();
  }

  function triggerGameOver(reason = "CRASHED!") {
    state = "gameover";
    shakeTimer = 0.35;
    crashFlash = 0.32;
    sfx.playCrash();
    gameOverBadge.textContent = reason;

    const final = Math.floor(score);
    const isNewBest = final > highScore;
    if (isNewBest) {
      highScore = final;
      localStorage.setItem(STORAGE_KEYS.highScore, String(highScore));
    }

    totalCoins += runCoins;
    localStorage.setItem(STORAGE_KEYS.totalCoins, String(totalCoins));

    finalScoreEl.textContent = final.toLocaleString();
    finalHighScoreEl.textContent = highScore.toLocaleString();
    finalCoinsEl.textContent = runCoins.toLocaleString();
    finalTotalCoinsEl.textContent = totalCoins.toLocaleString();
    newBestPill.hidden = !isNewBest;

    updateStoredUI();
    hud.hidden = true;
    gameOverOverlay.hidden = false;
  }

  /* ==================== Player Actions ==================== */
  function queueAction(action) {
    bufferedAction = action;
    bufferTimer = BUFFER_WINDOW;
  }

  function moveLane(dir) {
    if (state !== "playing") return;
    const next = Math.max(-1, Math.min(1, player.targetLane + dir));
    if (next !== player.targetLane) {
      player.targetLane = next;
      sfx.playLane();
    }
  }

  function jump() {
    if (state !== "playing") return;
    if (!player.jumping) {
      player.jumping = true;
      player.vy = 2.85;
      player.sliding = false;
      player.slideTimer = 0;
      bufferedAction = null;
      sfx.playJump();
    } else {
      queueAction("jump");
    }
  }

  function slide() {
    if (state !== "playing") return;
    if (player.jumping) {
      // Fast-fall slam + buffer slide on landing
      player.vy = Math.min(player.vy, -3.8);
      queueAction("slide");
      return;
    }
    if (!player.sliding) {
      player.sliding = true;
      player.slideTimer = 0.62;
      bufferedAction = null;
      sfx.playLane();
    } else {
      queueAction("slide");
    }
  }

  /* ==================== Spawning (Guaranteed >= 1 Safe Lane) ==================== */
  function shuffle(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function spawnWave() {
    const lanes = shuffle([-1, 0, 1]);
    // Guarantee lanes[0] is NEVER a full train block
    const safeLane = lanes[0];
    const otherLanes = [lanes[1], lanes[2]];

    // Decide how many other lanes get obstacles (1 or 2)
    const blockCount = Math.random() < Math.min(0.68, 0.35 + (speedMultiplier - 1) * 0.25) ? 2 : 1;

    for (let i = 0; i < blockCount; i++) {
      const lane = otherLanes[i];
      const roll = Math.random();
      if (roll < 0.42) {
        obstacles.push({
          type: "train_static",
          lane,
          z: 1.02,
          length: 0.24,
          color: "#e11d48",
          stripe: "#fbbf24",
        });
      } else if (roll < 0.68) {
        obstacles.push({
          type: "train_moving",
          lane,
          z: 1.06,
          length: 0.24,
          speedBonus: 0.36,
          color: "#0284c7",
          stripe: "#22d3ee",
        });
      } else if (roll < 0.84) {
        obstacles.push({
          type: "barrier_low",
          lane,
          z: 1.0,
          length: 0.04,
        });
      } else {
        obstacles.push({
          type: "barrier_high",
          lane,
          z: 1.0,
          length: 0.04,
        });
      }
    }

    // Optionally place a jump/slide barrier on the safe lane for variety (always passable!)
    let safeBarrierType = null;
    if (Math.random() < 0.38) {
      safeBarrierType = Math.random() < 0.5 ? "barrier_low" : "barrier_high";
      obstacles.push({
        type: safeBarrierType,
        lane: safeLane,
        z: 1.0,
        length: 0.04,
      });
    }

    // Spawn glowing gold coins in lines or parabolic arcs
    const coinLane = Math.random() < 0.72 ? safeLane : otherLanes[blockCount === 1 ? 1 : 0];
    const coinCount = 4 + Math.floor(Math.random() * 3);
    const isArc = safeBarrierType === "barrier_low" && coinLane === safeLane;

    for (let c = 0; c < coinCount; c++) {
      const cz = 0.94 + c * 0.055;
      let cy = 0.16;
      if (isArc) {
        const t = c / Math.max(1, coinCount - 1);
        cy = 0.16 + Math.sin(t * Math.PI) * 0.44;
      }
      coins.push({
        lane: coinLane,
        z: cz,
        y: cy,
        spin: c * 0.6,
        collected: false,
      });
    }
  }

  function spawnCoinParticles(x, y) {
    for (let i = 0; i < 8; i++) {
      const ang = (Math.PI * 2 * i) / 8 + Math.random() * 0.4;
      const spd = 70 + Math.random() * 90;
      particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 35,
        life: 0.36,
        maxLife: 0.36,
        color: i % 2 === 0 ? "#fde047" : "#22d3ee",
      });
    }
  }

  /* ==================== Update Loop ==================== */
  function update(dt) {
    if (shakeTimer > 0) {
      shakeTimer = Math.max(0, shakeTimer - dt);
    }
    if (crashFlash > 0) {
      crashFlash = Math.max(0, crashFlash - dt);
    }

    if (state !== "playing") return;

    if (graceTimer > 0) {
      graceTimer = Math.max(0, graceTimer - dt);
    }

    // Gradual speed progression capped cleanly at 2.15x
    speedMultiplier = Math.min(2.15, 1.0 + distance * 0.018);
    const worldSpeed = baseSpeed * speedMultiplier;

    distance += worldSpeed * dt;
    score += worldSpeed * dt * 135;

    // Smooth lane lerp
    player.laneX += (player.targetLane - player.laneX) * Math.min(1, dt * 16);
    player.runPhase += dt * (10 + speedMultiplier * 4.2);

    // Input buffer decay
    if (bufferTimer > 0) {
      bufferTimer -= dt;
      if (bufferTimer <= 0) bufferedAction = null;
    }

    // Jump physics
    if (player.jumping) {
      player.y += player.vy * dt;
      player.vy -= 8.4 * dt;
      if (player.y <= 0) {
        player.y = 0;
        player.vy = 0;
        player.jumping = false;
        if (bufferedAction === "jump") jump();
        else if (bufferedAction === "slide") slide();
      }
    }

    // Slide timer
    if (player.sliding) {
      player.slideTimer -= dt;
      if (player.slideTimer <= 0) {
        player.sliding = false;
        player.slideTimer = 0;
        if (bufferedAction === "jump") jump();
        else if (bufferedAction === "slide") slide();
      }
    }

    // Scroll side buildings
    for (const b of buildings) {
      b.z -= worldSpeed * dt;
      if (b.z < -0.1) {
        b.z += 1.12;
      }
    }

    // Spawn waves with generous minimum safe reaction spacing
    nextSpawnDist -= worldSpeed * dt;
    if (nextSpawnDist <= 0) {
      spawnWave();
      nextSpawnDist = Math.max(0.56, 0.86 - (speedMultiplier - 1) * 0.16);
    }

    // Update coins & pickup check
    for (const c of coins) {
      c.z -= worldSpeed * dt;
      c.spin += dt * 7;

      if (!c.collected && Math.abs(c.z - PLAYER_Z) < 0.065) {
        const laneDiff = Math.abs(c.lane - player.laneX);
        const yDiff = Math.abs(c.y - (player.y + (player.sliding ? 0.12 : 0.25)));
        if (laneDiff < 0.52 && yDiff < 0.45) {
          c.collected = true;
          runCoins += 1;
          score += 25;
          sfx.playCoin();
          const p = project(c.lane, c.y, c.z);
          spawnCoinParticles(p.x, p.y);
        }
      }
    }
    coins = coins.filter((c) => !c.collected && c.z > -0.12);

    // Update obstacles & tighter, forgiving mobile-friendly hitboxes
    for (const obs of obstacles) {
      const obsSpeed = obs.type === "train_moving" ? worldSpeed + obs.speedBonus : worldSpeed;
      obs.z -= obsSpeed * dt;

      if (graceTimer > 0) continue;

      const zFront = obs.z;
      const zBack = obs.z + obs.length;
      const zOverlap = PLAYER_Z >= zFront - 0.006 && PLAYER_Z <= zBack - 0.008;
      const laneOverlap = Math.abs(obs.lane - player.laneX) < 0.31;

      if (zOverlap && laneOverlap) {
        if (obs.type === "train_static" || obs.type === "train_moving") {
          triggerGameOver(obs.type === "train_moving" ? "ONCOMING TRAIN!" : "TRAIN COLLISION!");
          return;
        }
        if (obs.type === "barrier_low" && player.y < 0.18) {
          triggerGameOver("TRIPPED ON BARRIER!");
          return;
        }
        if (obs.type === "barrier_high" && !player.sliding && player.y < 0.36) {
          triggerGameOver("HIT OVERHEAD SIGN!");
          return;
        }
      }
    }
    obstacles = obstacles.filter((obs) => obs.z + obs.length > -0.15);

    // Update particles
    for (const pt of particles) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 260 * dt;
      pt.life -= dt;
    }
    particles = particles.filter((pt) => pt.life > 0);

    syncHud();
  }

  /* ==================== Rendering ==================== */
  function drawSkyAndHorizon(horizonY) {
    const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY + 20);
    skyGrad.addColorStop(0, "#050b18");
    skyGrad.addColorStop(0.55, "#0f2242");
    skyGrad.addColorStop(1, "#1e3a5f");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, horizonY + 20);

    // Glowing horizon sun/halo
    const glow = ctx.createRadialGradient(width * 0.5, horizonY, 8, width * 0.5, horizonY, width * 0.42);
    glow.addColorStop(0, "rgba(34, 211, 238, 0.35)");
    glow.addColorStop(0.45, "rgba(59, 130, 246, 0.14)");
    glow.addColorStop(1, "rgba(5, 11, 24, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, horizonY + 20);

    // Distant skyline silhouettes
    ctx.fillStyle = "#0a1730";
    const step = 36;
    for (let x = 0; x < width + step; x += step) {
      const bh = 18 + Math.abs(Math.sin(x * 0.045)) * 42;
      ctx.fillRect(x, horizonY - bh, step - 3, bh + 2);
    }

    // Ground base below horizon
    const groundGrad = ctx.createLinearGradient(0, horizonY, 0, height);
    groundGrad.addColorStop(0, "#0b1324");
    groundGrad.addColorStop(1, "#070c18");
    ctx.fillStyle = groundGrad;
    ctx.fillRect(0, horizonY, width, height - horizonY);
  }

  function drawSideBuildings() {
    const sorted = [...buildings].sort((a, b) => b.z - a.z);
    for (const b of sorted) {
      if (b.z > 0.98) continue;
      const innerX = b.side * 1.65;
      const outerX = b.side * (1.65 + b.w * 2.1);
      const pFrontIn = project(innerX, 0, b.z);
      const pFrontOut = project(outerX, 0, b.z);
      const pTopIn = project(innerX, b.h, b.z);
      const pTopOut = project(outerX, b.h, b.z);

      const x0 = Math.min(pFrontIn.x, pFrontOut.x);
      const w = Math.abs(pFrontOut.x - pFrontIn.x);
      const h = pFrontIn.y - pTopIn.y;

      ctx.fillStyle = b.color;
      ctx.fillRect(x0, pTopIn.y, w, h);

      // Neon edge trim
      ctx.fillStyle = b.glow;
      ctx.globalAlpha = 0.35;
      ctx.fillRect(b.side < 0 ? pFrontIn.x - 3 : pFrontIn.x, pTopIn.y, 3, h);
      ctx.globalAlpha = 1;
    }
  }

  function drawRailwayTrack() {
    const pNearL = project(-1.55, 0, 0);
    const pNearR = project(1.55, 0, 0);
    const pFarL = project(-1.55, 0, 1);
    const pFarR = project(1.55, 0, 1);

    // Track ballast bed
    ctx.beginPath();
    ctx.moveTo(pFarL.x, pFarL.y);
    ctx.lineTo(pFarR.x, pFarR.y);
    ctx.lineTo(pNearR.x, pNearR.y);
    ctx.lineTo(pNearL.x, pNearL.y);
    ctx.closePath();
    ctx.fillStyle = "#162033";
    ctx.fill();

    // Side concrete curbs
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(pFarL.x, pFarL.y);
    ctx.lineTo(pNearL.x, pNearL.y);
    ctx.moveTo(pFarR.x, pFarR.y);
    ctx.lineTo(pNearR.x, pNearR.y);
    ctx.stroke();

    // Moving sleepers / ties across all 3 lanes
    const tieStep = 0.065;
    const offset = distance % tieStep;
    for (let z = 1 - offset; z >= 0; z -= tieStep) {
      const pL = project(-1.45, 0, z);
      const pR = project(1.45, 0, z);
      const thickness = Math.max(1.5, pL.scale * 9);
      ctx.fillStyle = "#2b374d";
      ctx.fillRect(pL.x, pL.y - thickness * 0.5, pR.x - pL.x, thickness);
    }

    // 6 steel rails (2 per lane) + subtle lane dividers
    const railOffsets = [-1.25, -0.75, -0.25, 0.25, 0.75, 1.25];
    for (const rx of railOffsets) {
      const top = project(rx, 0, 1);
      const bot = project(rx, 0, 0);
      ctx.strokeStyle = "#64748b";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(top.x, top.y);
      ctx.lineTo(bot.x, bot.y);
      ctx.stroke();
    }
  }

  function drawTrain(obs) {
    const zFront = Math.max(0.01, obs.z);
    const zBack = Math.min(1.02, obs.z + obs.length);
    const halfW = 0.42;
    const trainH = 0.72;

    const fBL = project(obs.lane - halfW, 0, zFront);
    const fBR = project(obs.lane + halfW, 0, zFront);
    const fTL = project(obs.lane - halfW, trainH, zFront);
    const bTL = project(obs.lane - halfW, trainH, zBack);
    const bTR = project(obs.lane + halfW, trainH, zBack);
    const bBL = project(obs.lane - halfW, 0, zBack);
    const bBR = project(obs.lane + halfW, 0, zBack);

    const w = fBR.x - fBL.x;
    const h = fBL.y - fTL.y;

    // Side face (toward center)
    ctx.fillStyle = "#0f172a";
    if (obs.lane <= 0) {
      ctx.beginPath();
      ctx.moveTo(fBR.x, fBR.y);
      ctx.lineTo(bBR.x, bBR.y);
      ctx.lineTo(bTR.x, bTR.y);
      ctx.lineTo(fBR.x, fTL.y);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(fBL.x, fBL.y);
      ctx.lineTo(bBL.x, bBL.y);
      ctx.lineTo(bTL.x, bTL.y);
      ctx.lineTo(fBL.x, fTL.y);
      ctx.closePath();
      ctx.fill();
    }

    // Roof
    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.moveTo(fTL.x, fTL.y);
    ctx.lineTo(bTL.x, bTL.y);
    ctx.lineTo(bTR.x, bTR.y);
    ctx.lineTo(fBR.x, fTL.y);
    ctx.closePath();
    ctx.fill();

    // Front carriage body
    ctx.fillStyle = obs.color;
    ctx.fillRect(fBL.x, fTL.y, w, h);

    // Accent stripe
    ctx.fillStyle = obs.stripe;
    ctx.fillRect(fBL.x, fTL.y + h * 0.54, w, h * 0.11);

    // Windshield
    ctx.fillStyle = "#bae6fd";
    ctx.fillRect(fBL.x + w * 0.14, fTL.y + h * 0.15, w * 0.72, h * 0.28);

    // Headlights
    const lightY = fTL.y + h * 0.76;
    const lightR = Math.max(2.5, w * 0.085);
    ctx.fillStyle = obs.type === "train_moving" ? "#fef08a" : "#e2e8f0";
    ctx.beginPath();
    ctx.arc(fBL.x + w * 0.24, lightY, lightR, 0, Math.PI * 2);
    ctx.arc(fBL.x + w * 0.76, lightY, lightR, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawLowBarrier(obs) {
    const pL = project(obs.lane - 0.44, 0, obs.z);
    const pR = project(obs.lane + 0.44, 0, obs.z);
    const pTop = project(obs.lane, 0.25, obs.z);
    const w = pR.x - pL.x;
    const h = pL.y - pTop.y;

    // Legs
    ctx.fillStyle = "#94a3b8";
    ctx.fillRect(pL.x + w * 0.1, pTop.y, Math.max(3, w * 0.08), h);
    ctx.fillRect(pR.x - w * 0.18, pTop.y, Math.max(3, w * 0.08), h);

    // Striped hurdle bar (jump over!)
    ctx.fillStyle = "#f97316";
    ctx.fillRect(pL.x, pTop.y, w, Math.max(6, h * 0.46));
    ctx.fillStyle = "#fef08a";
    ctx.fillRect(pL.x + w * 0.15, pTop.y, w * 0.16, Math.max(6, h * 0.46));
    ctx.fillRect(pL.x + w * 0.65, pTop.y, w * 0.16, Math.max(6, h * 0.46));
  }

  function drawHighBarrier(obs) {
    const pL = project(obs.lane - 0.45, 0, obs.z);
    const pR = project(obs.lane + 0.45, 0, obs.z);
    const pMid = project(obs.lane, 0.36, obs.z);
    const pTop = project(obs.lane, 0.64, obs.z);
    const w = pR.x - pL.x;
    const postW = Math.max(3, w * 0.08);

    // Tall side posts
    ctx.fillStyle = "#64748b";
    ctx.fillRect(pL.x, pTop.y, postW, pL.y - pTop.y);
    ctx.fillRect(pR.x - postW, pTop.y, postW, pR.y - pTop.y);

    // Overhead gantry sign (slide under!)
    const signH = pMid.y - pTop.y;
    ctx.fillStyle = "#dc2626";
    ctx.fillRect(pL.x, pTop.y, w, signH);
    ctx.fillStyle = "#fecaca";
    ctx.fillRect(pL.x + w * 0.12, pTop.y + signH * 0.35, w * 0.76, Math.max(3, signH * 0.22));
  }

  function drawCoin(c) {
    const p = project(c.lane, c.y, c.z);
    const r = Math.max(4, p.scale * 24);
    const spinScale = Math.max(0.24, Math.abs(Math.cos(c.spin)));

    // Ground shadow
    const pGround = project(c.lane, 0, c.z);
    ctx.fillStyle = "rgba(0, 0, 0, 0.3)";
    ctx.beginPath();
    ctx.ellipse(pGround.x, pGround.y, r * 0.8, r * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();

    // Glowing gold coin
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(spinScale, 1);

    ctx.fillStyle = "#f59e0b";
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#fde047";
    ctx.beginPath();
    ctx.arc(-r * 0.1, -r * 0.1, r * 0.72, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawRunner() {
    const pGround = project(player.laneX, 0, PLAYER_Z);
    const pBody = project(player.laneX, player.y, PLAYER_Z);
    const s = pBody.scale;

    // Ground shadow shrinks when jumping
    const shadowScale = Math.max(0.35, 1 - player.y * 0.7);
    ctx.fillStyle = "rgba(0, 0, 0, 0.44)";
    ctx.beginPath();
    ctx.ellipse(pGround.x, pGround.y + 4, 24 * s * shadowScale, 8 * s * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    const tilt = (player.targetLane - player.laneX) * 0.22;
    ctx.save();
    ctx.translate(pBody.x, pBody.y);
    ctx.rotate(tilt);

    if (player.sliding) {
      // Low crouched slide pose
      ctx.fillStyle = "#0ea5e9";
      ctx.fillRect(-18 * s, -24 * s, 36 * s, 20 * s);
      ctx.fillStyle = "#fde68a";
      ctx.beginPath();
      ctx.arc(10 * s, -30 * s, 10 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ef4444";
      ctx.fillRect(2 * s, -41 * s, 17 * s, 7 * s);
      ctx.restore();
      return;
    }

    const swing = player.jumping ? 0.5 : Math.sin(player.runPhase);
    const legSwing = swing * 12 * s;
    const armSwing = -swing * 11 * s;

    // Legs
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = Math.max(4, 9 * s);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-7 * s, -24 * s);
    ctx.lineTo(-9 * s, -4 * s + legSwing * 0.5);
    ctx.moveTo(7 * s, -24 * s);
    ctx.lineTo(9 * s, -4 * s - legSwing * 0.5);
    ctx.stroke();

    // Sneakers
    ctx.fillStyle = "#22d3ee";
    ctx.fillRect(-14 * s, -6 * s + legSwing * 0.5, 11 * s, 6 * s);
    ctx.fillRect(4 * s, -6 * s - legSwing * 0.5, 11 * s, 6 * s);

    // Backpack
    ctx.fillStyle = "#f97316";
    ctx.fillRect(-14 * s, -54 * s, 28 * s, 24 * s);

    // Hoodie torso
    ctx.fillStyle = "#0ea5e9";
    ctx.fillRect(-13 * s, -58 * s, 26 * s, 34 * s);

    // Arms
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = Math.max(3, 7 * s);
    ctx.beginPath();
    ctx.moveTo(-14 * s, -52 * s);
    ctx.lineTo(-19 * s, -34 * s + armSwing);
    ctx.moveTo(14 * s, -52 * s);
    ctx.lineTo(19 * s, -34 * s - armSwing);
    ctx.stroke();

    // Head & cap
    ctx.fillStyle = "#fde68a";
    ctx.beginPath();
    ctx.arc(0, -69 * s, 11 * s, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ef4444";
    ctx.beginPath();
    ctx.arc(0, -72 * s, 11.5 * s, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(-11 * s, -73 * s, 24 * s, 4 * s);

    ctx.restore();
  }

  function drawParticles() {
    for (const pt of particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function render() {
    ctx.save();
    if (shakeTimer > 0) {
      const mag = shakeTimer * 24;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    const horizonY = getHorizonY();
    drawSkyAndHorizon(horizonY);
    drawSideBuildings();
    drawRailwayTrack();

    // Painter's algorithm: sort coins & obstacles from far (z=1) to near (z=0)
    const drawables = [];
    for (const c of coins) drawables.push({ kind: "coin", z: c.z, item: c });
    for (const obs of obstacles) drawables.push({ kind: "obs", z: obs.z, item: obs });
    drawables.sort((a, b) => b.z - a.z);

    let runnerDrawn = false;
    for (const d of drawables) {
      if (!runnerDrawn && d.z < PLAYER_Z) {
        drawRunner();
        runnerDrawn = true;
      }
      if (d.kind === "coin") {
        drawCoin(d.item);
      } else {
        const obs = d.item;
        if (obs.type === "train_static" || obs.type === "train_moving") drawTrain(obs);
        else if (obs.type === "barrier_low") drawLowBarrier(obs);
        else drawHighBarrier(obs);
      }
    }
    if (!runnerDrawn) drawRunner();

    drawParticles();
    ctx.restore();

    if (crashFlash > 0) {
      ctx.fillStyle = `rgba(244, 63, 94, ${(crashFlash / 0.32) * 0.38})`;
      ctx.fillRect(0, 0, width, height);
    }
  }

  function loop(now) {
    const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  /* ==================== Input Handling (Touch Swipe + Buffer + Keyboard) ==================== */
  let touchStartX = 0;
  let touchStartY = 0;
  let swipeHandled = false;
  const SWIPE_THRESHOLD = 24;

  function processSwipe(dx, dy) {
    if (Math.abs(dx) < SWIPE_THRESHOLD && Math.abs(dy) < SWIPE_THRESHOLD) return false;
    if (Math.abs(dx) > Math.abs(dy)) {
      moveLane(dx > 0 ? 1 : -1);
    } else {
      if (dy < 0) jump();
      else slide();
    }
    return true;
  }

  canvas.addEventListener(
    "touchstart",
    (e) => {
      if (state === "playing") e.preventDefault();
      const t = e.changedTouches[0];
      touchStartX = t.clientX;
      touchStartY = t.clientY;
      swipeHandled = false;
    },
    { passive: false }
  );

  canvas.addEventListener(
    "touchmove",
    (e) => {
      if (state !== "playing") return;
      e.preventDefault();
      if (swipeHandled) return;
      const t = e.changedTouches[0];
      if (processSwipe(t.clientX - touchStartX, t.clientY - touchStartY)) {
        swipeHandled = true;
      }
    },
    { passive: false }
  );

  canvas.addEventListener(
    "touchend",
    (e) => {
      if (state !== "playing") return;
      e.preventDefault();
      if (swipeHandled) return;
      const t = e.changedTouches[0];
      processSwipe(t.clientX - touchStartX, t.clientY - touchStartY);
    },
    { passive: false }
  );

  document.addEventListener("keydown", (e) => {
    const key = e.key;
    if (key === "ArrowLeft" || key === "a" || key === "A") {
      moveLane(-1);
    } else if (key === "ArrowRight" || key === "d" || key === "D") {
      moveLane(1);
    } else if (key === "ArrowUp" || key === "w" || key === "W" || key === " ") {
      if (state === "playing") {
        e.preventDefault();
        jump();
      } else if (key === " " && (state === "start" || state === "gameover")) {
        e.preventDefault();
        startGame();
      }
    } else if (key === "ArrowDown" || key === "s" || key === "S") {
      if (state === "playing") {
        e.preventDefault();
        slide();
      }
    } else if (key === "p" || key === "P" || key === "Escape") {
      if (state === "playing") pauseGame();
      else if (state === "paused") resumeGame();
    } else if (key === "m" || key === "M") {
      toggleMute();
    } else if (key === "Enter" && (state === "start" || state === "gameover")) {
      startGame();
    }
  });

  function toggleMute() {
    sfx.muted = !sfx.muted;
    localStorage.setItem(STORAGE_KEYS.muted, String(sfx.muted));
    updateStoredUI();
  }

  function toggleTouchPad() {
    showTouchPad = !showTouchPad;
    localStorage.setItem(STORAGE_KEYS.touchPad, String(showTouchPad));
    updateStoredUI();
  }

  /* ==================== Button Wiring & Boot ==================== */
  playBtn.addEventListener("click", startGame);
  playAgainBtn.addEventListener("click", startGame);
  pauseBtn.addEventListener("click", pauseGame);
  resumeBtn.addEventListener("click", resumeGame);
  restartFromPauseBtn.addEventListener("click", startGame);
  muteBtn.addEventListener("click", toggleMute);
  touchPadBtn.addEventListener("click", toggleTouchPad);

  const bindTapBtn = (el, fn) => {
    el.addEventListener("touchstart", (e) => { e.preventDefault(); fn(); }, { passive: false });
    el.addEventListener("click", fn);
  };
  bindTapBtn(tcLeft, () => moveLane(-1));
  bindTapBtn(tcRight, () => moveLane(1));
  bindTapBtn(tcJump, jump);
  bindTapBtn(tcSlide, slide);

  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && state === "playing") pauseGame();
  });

  resize();
  initBuildings();
  updateStoredUI();
  lastTime = performance.now();
  requestAnimationFrame(loop);
})();
