const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const scoreEl = document.getElementById("scoreVal");
const bestEl = document.getElementById("bestVal");
const coinsEl = document.getElementById("coinsVal");
const finalScoreEl = document.getElementById("finalScore");
const finalBestEl = document.getElementById("finalBest");
const finalCoinsEl = document.getElementById("finalCoins");
const crashReasonEl = document.getElementById("crashReason");

const startOverlay = document.getElementById("startOverlay");
const gameOverOverlay = document.getElementById("gameOverOverlay");
const startBtn = document.getElementById("startBtn");
const restartBtn = document.getElementById("restartBtn");

const BEST_KEY = "ruinschase_best_v1";
let bestScore = Number(localStorage.getItem(BEST_KEY) || 0);
bestEl.textContent = bestScore.toLocaleString();

let viewW = 0;
let viewH = 0;
let dpr = 1;

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  viewW = canvas.clientWidth;
  viewH = canvas.clientHeight;
  canvas.width = Math.floor(viewW * dpr);
  canvas.height = Math.floor(viewH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener("resize", resize);
resize();

const state = {
  running: false,
  lane: 1, // 0, 1, 2
  targetLane: 1,
  laneX: 0,
  yOffset: 0,
  vy: 0,
  slideTimer: 0,
  speed: 360,
  maxSpeed: 840,
  distance: 0,
  coins: 0,
  scrollOffset: 0,
  spawnTimer: 0,
  inputQueue: [],
  obstacles: [],
  coinItems: []
};

function laneCenter(lane) {
  const trackW = Math.min(viewW * 0.86, 440);
  const left = (viewW - trackW) / 2;
  return left + (trackW / 3) * (lane + 0.5);
}

function resetGame() {
  state.running = true;
  state.lane = 1;
  state.targetLane = 1;
  state.laneX = laneCenter(1);
  state.yOffset = 0;
  state.vy = 0;
  state.slideTimer = 0;
  state.speed = 360;
  state.distance = 0;
  state.coins = 0;
  state.spawnTimer = 0.6;
  state.inputQueue = [];
  state.obstacles = [];
  state.coinItems = [];
  scoreEl.textContent = "0";
  coinsEl.textContent = "0";
  startOverlay.classList.add("hidden");
  gameOverOverlay.classList.add("hidden");
}

function queueAction(action) {
  if (!state.running) return;
  if (state.inputQueue.length < 2) {
    state.inputQueue.push({ action, expires: performance.now() + 160 });
  }
}

function applyBufferedInputs(now) {
  while (state.inputQueue.length) {
    const item = state.inputQueue[0];
    if (now > item.expires) {
      state.inputQueue.shift();
      continue;
    }
    if (item.action === "left" && state.targetLane > 0) {
      state.targetLane -= 1;
      state.inputQueue.shift();
      break;
    }
    if (item.action === "right" && state.targetLane < 2) {
      state.targetLane += 1;
      state.inputQueue.shift();
      break;
    }
    if (item.action === "jump" && state.yOffset === 0) {
      state.vy = 620;
      state.slideTimer = 0;
      state.inputQueue.shift();
      break;
    }
    if (item.action === "slide") {
      state.slideTimer = 0.55;
      if (state.yOffset > 0) state.vy = -750;
      state.inputQueue.shift();
      break;
    }
    state.inputQueue.shift();
  }
}

// Touch swipe support
let touchStartX = 0;
let touchStartY = 0;
canvas.addEventListener("touchstart", (e) => {
  const t = e.changedTouches[0];
  touchStartX = t.clientX;
  touchStartY = t.clientY;
}, { passive: true });

canvas.addEventListener("touchend", (e) => {
  const t = e.changedTouches[0];
  const dx = t.clientX - touchStartX;
  const dy = t.clientY - touchStartY;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
  if (Math.abs(dx) > Math.abs(dy)) {
    queueAction(dx < 0 ? "left" : "right");
  } else {
    queueAction(dy < 0 ? "jump" : "slide");
  }
}, { passive: true });

// Keyboard support for desktop testing
window.addEventListener("keydown", (e) => {
  if (e.key === "ArrowLeft" || e.key === "a") queueAction("left");
  if (e.key === "ArrowRight" || e.key === "d") queueAction("right");
  if (e.key === "ArrowUp" || e.key === "w" || e.key === " ") queueAction("jump");
  if (e.key === "ArrowDown" || e.key === "s") queueAction("slide");
});

function spawnWave() {
  const lane = Math.floor(Math.random() * 3);
  const kind = Math.random() < 0.35 ? "overhead" : "pillar"; // overhead = slide, pillar = jump/dodge
  state.obstacles.push({
    lane,
    kind,
    y: -60,
    h: kind === "overhead" ? 34 : 46
  });

  const coinLane = (lane + (Math.random() < 0.5 ? 1 : 2)) % 3;
  for (let i = 0; i < 3; i++) {
    state.coinItems.push({ lane: coinLane, y: -120 - i * 34, taken: false });
  }
}

function endGame(reason) {
  state.running = false;
  const score = Math.floor(state.distance) + state.coins * 15;
  if (score > bestScore) {
    bestScore = score;
    localStorage.setItem(BEST_KEY, String(bestScore));
  }
  crashReasonEl.textContent = reason;
  finalScoreEl.textContent = score.toLocaleString();
  finalBestEl.textContent = bestScore.toLocaleString();
  finalCoinsEl.textContent = String(state.coins);
  bestEl.textContent = bestScore.toLocaleString();
  gameOverOverlay.classList.remove("hidden");
}

let lastTime = performance.now();
function loop(now) {
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  if (state.running) {
    applyBufferedInputs(now);
    state.speed = Math.min(state.maxSpeed, state.speed + dt * 11);
    state.distance += (state.speed * dt) * 0.08;
    state.scrollOffset = (state.scrollOffset + state.speed * dt) % 80;

    // Smooth lane lerp
    const targetX = laneCenter(state.targetLane);
    state.laneX += (targetX - state.laneX) * Math.min(1, dt * 18);

    // Jump physics
    if (state.yOffset > 0 || state.vy > 0) {
      state.yOffset += state.vy * dt;
      state.vy -= 1750 * dt;
      if (state.yOffset <= 0) {
        state.yOffset = 0;
        state.vy = 0;
      }
    }
    if (state.slideTimer > 0) {
      state.slideTimer = Math.max(0, state.slideTimer - dt);
    }

    // Spawning
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnWave();
      state.spawnTimer = Math.max(0.58, 1.15 - (state.speed - 360) / 900);
    }

    const runnerY = viewH * 0.78;
    const runnerW = Math.min(viewW * 0.14, 54) * 0.72; // forgiving hitbox

    // Coins
    for (const c of state.coinItems) {
      c.y += state.speed * dt;
      if (!c.taken && Math.abs(c.y - runnerY) < 34 && Math.abs(laneCenter(c.lane) - state.laneX) < runnerW) {
        c.taken = true;
        state.coins += 1;
        coinsEl.textContent = String(state.coins);
      }
    }
    state.coinItems = state.coinItems.filter((c) => !c.taken && c.y < viewH + 80);

    // Obstacles
    for (const ob of state.obstacles) {
      ob.y += state.speed * dt;
      const hitLane = Math.abs(laneCenter(ob.lane) - state.laneX) < runnerW;
      const hitY = Math.abs(ob.y - runnerY) < 30;
      if (hitLane && hitY) {
        if (ob.kind === "pillar" && state.yOffset > 26) continue;
        if (ob.kind === "overhead" && state.slideTimer > 0) continue;
        endGame(ob.kind === "overhead" ? "STONE BEAM" : "RUIN PILLAR");
        break;
      }
    }
    state.obstacles = state.obstacles.filter((ob) => ob.y < viewH + 100);

    const score = Math.floor(state.distance) + state.coins * 15;
    scoreEl.textContent = score.toLocaleString();
  }

  draw();
  requestAnimationFrame(loop);
}

function draw() {
  ctx.clearRect(0, 0, viewW, viewH);

  // Temple ground
  const trackW = Math.min(viewW * 0.86, 440);
  const left = (viewW - trackW) / 2;
  ctx.fillStyle = "#1a2234";
  ctx.fillRect(left, 0, trackW, viewH);

  // Stone tiles
  ctx.strokeStyle = "rgba(251, 191, 36, 0.12)";
  ctx.lineWidth = 2;
  for (let y = -80 + state.scrollOffset; y < viewH + 80; y += 80) {
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(left + trackW, y);
    ctx.stroke();
  }

  // Lane dividers
  for (let i = 1; i < 3; i++) {
    const x = left + (trackW / 3) * i;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, viewH);
    ctx.stroke();
  }

  // Coins
  for (const c of state.coinItems) {
    const x = laneCenter(c.lane);
    ctx.fillStyle = "#fbbf24";
    ctx.beginPath();
    ctx.arc(x, c.y, 11, 0, Math.PI * 2);
    ctx.fill();
  }

  // Obstacles
  for (const ob of state.obstacles) {
    const x = laneCenter(ob.lane);
    const w = trackW / 3 - 22;
    ctx.fillStyle = ob.kind === "overhead" ? "#b45309" : "#475569";
    ctx.fillRect(x - w / 2, ob.y - ob.h / 2, w, ob.h);
    ctx.strokeStyle = ob.kind === "overhead" ? "#fbbf24" : "#94a3b8";
    ctx.strokeRect(x - w / 2, ob.y - ob.h / 2, w, ob.h);
  }

  // Runner
  const runnerY = viewH * 0.78 - state.yOffset;
  const h = state.slideTimer > 0 ? 28 : 48;
  const w = 34;
  ctx.fillStyle = "#38bdf8";
  ctx.beginPath();
  ctx.roundRect(state.laneX - w / 2, runnerY - h / 2, w, h, 10);
  ctx.fill();
}

startBtn.addEventListener("click", resetGame);
restartBtn.addEventListener("click", resetGame);
state.laneX = laneCenter(1);
requestAnimationFrame(loop);