import { esc } from "../core/i18n.js";

const BEST_2048_KEY = "arsin_arcade_2048_best";
const BEST_SNAKE_KEY = "arsin_arcade_snake_best";
const LOCAL_HOF_KEY = "arsin_arcade_local_hof_v1";
const LOCAL_POLL_KEY = "arsin_portal_poll_vote_v1";
const LOCAL_GB_KEY = "arsin_portal_guestbook_v1";

// Lightweight Web Audio API Synth SFX (zero external audio files)
class SoundFX {
  constructor() {
    this.enabled = true;
    this.ctx = null;
  }
  playTone(freq, duration = 0.09, type = "sine", vol = 0.06) {
    if (!this.enabled) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.ctx) this.ctx = new AudioCtx();
      if (this.ctx.state === "suspended") this.ctx.resume();

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
      gain.gain.setValueAtTime(vol, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + duration);
    } catch {
      // Ignore WebAudio restrictions
    }
  }
  move() {
    this.playTone(210, 0.05, "triangle", 0.03);
  }
  merge(tileVal) {
    const step = Math.min(12, Math.max(1, Math.log2(tileVal || 2)));
    this.playTone(260 + step * 52, 0.11, "sine", 0.065);
  }
  eat() {
    this.playTone(540, 0.09, "sine", 0.06);
  }
  gameOver() {
    this.playTone(150, 0.25, "sawtooth", 0.05);
  }
}

function readJsonStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJsonStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export const arcadePage = {
  id: "arcade",
  icon: "🕹️",
  label: { en: "Arcade", fa: "آرکید و تعامل" },
  badge: { en: "PLAY", fa: "بازی" },

  render(ctx) {
    const { lang } = ctx;
    const isFa = lang === "fa";

    return `
      <section class="section" style="margin-top:0;">
        <div class="section-header">
          <div>
            <h1 class="section-title">🕹️ ${isFa ? "آرکید تعاملی — بازی ۶۰ فریم، نظرسنجی و دفترچه یادگار" : "Interactive Hub — 60fps Arcade, Poll & Visitor Log"}</h1>
            <p class="section-sub">${isFa ? "همه تعامل‌ها به‌صورت آنی و مستقیم همین‌جا اجرا می‌شوند — بدون نیاز به ساخت Issue در گیت‌هاب." : "Play 2048 & Cyber Snake at 60fps, vote in the build poll, or sign the terminal log — instant & issue-free."}</p>
          </div>
          <div class="arcade-tabs" id="arcade-tabs" role="tablist">
            <button type="button" class="arcade-tab active" data-tab="2048" role="tab">🕹️ 2048</button>
            <button type="button" class="arcade-tab" data-tab="snake" role="tab">🐍 ${isFa ? "مار نئونی" : "Cyber Snake"}</button>
            <button type="button" class="arcade-tab" data-tab="poll" role="tab">🗳️ ${isFa ? "نظرسنجی" : "Poll"}</button>
            <button type="button" class="arcade-tab" data-tab="guestbook" role="tab">📟 ${isFa ? "دفترچه یادگار" : "Guestbook"}</button>
          </div>
        </div>

        <div id="arcade-stage"></div>
      </section>
    `;
  },

  mount(root, ctx) {
    const stage = root.querySelector("#arcade-stage");
    const tabsEl = root.querySelector("#arcade-tabs");
    const sfx = new SoundFX();

    const rawTab = (ctx.params?.get("tab") || "2048").toLowerCase();
    const initialTab = ["2048", "snake", "poll", "guestbook"].includes(rawTab) ? rawTab : "2048";
    const initialVote = ctx.params?.get("vote") || "";

    let activeTab = initialTab;
    let cleanupTab = null;

    const mountTab = (tab, autoVote = "") => {
      if (typeof cleanupTab === "function") {
        cleanupTab();
        cleanupTab = null;
      }
      activeTab = tab;
      tabsEl.querySelectorAll(".arcade-tab").forEach((b) => {
        b.classList.toggle("active", b.dataset.tab === tab);
      });

      if (tab === "2048") {
        cleanupTab = mount2048(stage, ctx, sfx);
      } else if (tab === "snake") {
        cleanupTab = mountSnake(stage, ctx, sfx);
      } else if (tab === "poll") {
        cleanupTab = mountPoll(stage, ctx, autoVote);
      } else {
        cleanupTab = mountGuestbook(stage, ctx);
      }
    };

    const onTabClick = (e) => {
      const btn = e.target.closest(".arcade-tab");
      if (!btn || btn.dataset.tab === activeTab) return;
      mountTab(btn.dataset.tab);
    };

    tabsEl.addEventListener("click", onTabClick);
    mountTab(initialTab, initialVote);

    return () => {
      tabsEl.removeEventListener("click", onTabClick);
      if (typeof cleanupTab === "function") cleanupTab();
    };
  },

  onLiveUpdate(root, ctx) {
    const hofEl = root.querySelector("#gh-hof-list");
    if (hofEl && ctx.live.arcade) {
      hofEl.innerHTML = renderHallOfFame(ctx.live.arcade, ctx.lang);
    }
  },
};

// ---------------------------------------------------------------------------
// TAB 1: Real-Time 60fps 2048
// ---------------------------------------------------------------------------

function mount2048(container, ctx, sfx) {
  const isFa = ctx.lang === "fa";

  container.innerHTML = `
    <div class="arcade-layout">
      <div>
        <div class="board-shell" id="board-2048-shell">
          <div class="board-2048" id="board-2048" aria-label="2048 game grid"></div>
          <div class="board-overlay" id="overlay-2048" hidden>
            <h2 id="overlay-2048-title" style="margin:0;font-size:1.7rem;"></h2>
            <p id="overlay-2048-sub" style="margin:0;color:var(--text-secondary);"></p>
            <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center;margin-top:8px;">
              <button type="button" id="overlay-continue" class="btn-primary btn-sm" hidden>${isFa ? "ادامه بازی" : "Keep Playing"}</button>
              <button type="button" id="overlay-restart" class="btn-secondary btn-sm">🔄 ${isFa ? "بازی جدید" : "New Game"}</button>
            </div>
          </div>
        </div>

        <div class="dpad" aria-label="Directional controls">
          <button type="button" class="dpad-btn dpad-up" data-dir="up" aria-label="Up">↑</button>
          <button type="button" class="dpad-btn dpad-left" data-dir="left" aria-label="Left">←</button>
          <button type="button" class="dpad-btn dpad-down" data-dir="down" aria-label="Down">↓</button>
          <button type="button" class="dpad-btn dpad-right" data-dir="right" aria-label="Right">→</button>
        </div>
      </div>

      <div class="arcade-hud">
        <div class="hud-metrics">
          <div class="stat-tile" style="--stat-color:#38BDF8">
            <div class="stat-label">${isFa ? "امتیاز" : "SCORE"}</div>
            <div class="stat-value" id="g2048-score">0</div>
          </div>
          <div class="stat-tile" style="--stat-color:#A855F7">
            <div class="stat-label">${isFa ? "رکورد شما" : "YOUR BEST"}</div>
            <div class="stat-value" id="g2048-best">0</div>
          </div>
          <div class="stat-tile" style="--stat-color:#10B981">
            <div class="stat-label">${isFa ? "بیشترین کاشی" : "MAX TILE"}</div>
            <div class="stat-value" id="g2048-max">2</div>
          </div>
        </div>

        <div class="card" style="padding:18px;">
          <div class="hud-actions">
            <button type="button" id="btn-2048-new" class="btn-primary btn-sm">🔄 ${isFa ? "شروع مجدد (R)" : "New Game (R)"}</button>
            <button type="button" id="btn-2048-undo" class="btn-secondary btn-sm" disabled>↩️ ${isFa ? "برگشت (Z)" : "Undo (Z)"}</button>
            <button type="button" id="btn-2048-sfx" class="btn-ghost btn-sm">🔊 ${isFa ? "صدا روشن" : "SFX On"}</button>
          </div>
          <p style="margin:12px 0 0;font-size:0.84rem;color:var(--text-secondary);">
            ${
              isFa
                ? "کلیدهای جهت‌نما (↑ ↓ ← →) یا WASD روی کیبورد، یا کشیدن انگشت (Swipe) روی موبایل. کاشی‌های هم‌عدد را ترکیب کنید تا به 2048 برسید!"
                : "Use Arrow Keys / WASD on desktop or swipe on mobile. Merge matching tiles to reach 2048 and beyond!"
            }
          </p>
        </div>

        <div class="card" style="padding:18px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
            <strong class="mono" style="font-size:0.82rem;color:var(--accent-cyan);">🏆 ${isFa ? "جدول امتیازات 2048" : "2048 HALL OF FAME"}</strong>
          </div>
          <form id="hof-save-form" style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap;">
            <input id="hof-player-name" class="search-input" style="min-width:160px;flex:1;padding:7px 13px;" maxlength="20" placeholder="${isFa ? "نام یا @یوزرنیم شما..." : "Your name or @handle..."}" />
            <button type="submit" class="btn-secondary btn-sm">🏆 ${isFa ? "ثبت امتیاز فعلی" : "Save Score"}</button>
          </form>
          <div id="hof-status" style="margin-top:6px;font-size:0.78rem;color:var(--accent-emerald);"></div>
          <div class="hof-list" id="gh-hof-list">
            ${renderHallOfFame(ctx.live.arcade, ctx.lang)}
          </div>
        </div>
      </div>
    </div>
  `;

  const boardEl = container.querySelector("#board-2048");
  const shellEl = container.querySelector("#board-2048-shell");
  const scoreEl = container.querySelector("#g2048-score");
  const bestEl = container.querySelector("#g2048-best");
  const maxEl = container.querySelector("#g2048-max");
  const overlayEl = container.querySelector("#overlay-2048");
  const overlayTitle = container.querySelector("#overlay-2048-title");
  const overlaySub = container.querySelector("#overlay-2048-sub");
  const overlayContinue = container.querySelector("#overlay-continue");
  const overlayRestart = container.querySelector("#overlay-restart");
  const undoBtn = container.querySelector("#btn-2048-undo");
  const newBtn = container.querySelector("#btn-2048-new");
  const sfxBtn = container.querySelector("#btn-2048-sfx");
  const hofForm = container.querySelector("#hof-save-form");
  const hofInput = container.querySelector("#hof-player-name");
  const hofStatus = container.querySelector("#hof-status");
  const hofList = container.querySelector("#gh-hof-list");

  let grid = [];
  let score = 0;
  let moves = 0;
  let best = Number(localStorage.getItem(BEST_2048_KEY) || 0);
  let prevState = null;
  let wonAcknowledged = false;
  let gameOver = false;
  let lastSpawn = null;
  let lastMerged = new Set();

  const cloneGrid = (g) => g.map((r) => [...r]);

  const spawn = () => {
    const empties = [];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        if (grid[r][c] === 0) empties.push([r, c]);
      }
    }
    if (!empties.length) return null;
    const [r, c] = empties[Math.floor(Math.random() * empties.length)];
    grid[r][c] = Math.random() < 0.1 ? 4 : 2;
    return `${r},${c}`;
  };

  const slideLine = (line) => {
    const vals = line.filter((v) => v !== 0);
    const out = [];
    const mergedIndices = [];
    let gained = 0;
    let maxMerged = 0;
    let i = 0;
    while (i < vals.length) {
      if (i + 1 < vals.length && vals[i] === vals[i + 1]) {
        const v = vals[i] * 2;
        mergedIndices.push(out.length);
        out.push(v);
        gained += v;
        maxMerged = Math.max(maxMerged, v);
        i += 2;
      } else {
        out.push(vals[i]);
        i += 1;
      }
    }
    while (out.length < 4) out.push(0);
    return { out, gained, mergedIndices, maxMerged };
  };

  const canMove = () => {
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        if (grid[r][c] === 0) return true;
        if (c < 3 && grid[r][c] === grid[r][c + 1]) return true;
        if (r < 3 && grid[r][c] === grid[r + 1][c]) return true;
      }
    }
    return false;
  };

  const getMaxTile = () => Math.max(...grid.flat());

  const draw = () => {
    let cells = "";
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const v = grid[r][c];
        const key = `${r},${c}`;
        const cls = v > 2048 ? "tile-big" : `tile-${v}`;
        const anim = key === lastSpawn ? " tile-spawn" : lastMerged.has(key) ? " tile-merged" : "";
        cells += `<div class="tile-cell ${cls}${anim}">${v > 0 ? v : ""}</div>`;
      }
    }
    boardEl.innerHTML = cells;
    scoreEl.textContent = String(score);
    bestEl.textContent = String(best);
    maxEl.textContent = String(getMaxTile());
    undoBtn.disabled = !prevState;
  };

  const reset = () => {
    grid = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
    score = 0;
    moves = 0;
    prevState = null;
    wonAcknowledged = false;
    gameOver = false;
    lastMerged = new Set();
    spawn();
    lastSpawn = spawn();
    overlayEl.hidden = true;
    draw();
  };

  const move = (dir) => {
    if (gameOver || (!overlayEl.hidden && !wonAcknowledged)) return;
    const before = cloneGrid(grid);
    const next = cloneGrid(grid);
    let gained = 0;
    let maxMerged = 0;
    const mergedSet = new Set();

    if (dir === "left") {
      for (let r = 0; r < 4; r++) {
        const res = slideLine(next[r]);
        next[r] = res.out;
        gained += res.gained;
        maxMerged = Math.max(maxMerged, res.maxMerged);
        res.mergedIndices.forEach((c) => mergedSet.add(`${r},${c}`));
      }
    } else if (dir === "right") {
      for (let r = 0; r < 4; r++) {
        const res = slideLine([...next[r]].reverse());
        next[r] = res.out.reverse();
        gained += res.gained;
        maxMerged = Math.max(maxMerged, res.maxMerged);
        res.mergedIndices.forEach((idx) => mergedSet.add(`${r},${3 - idx}`));
      }
    } else if (dir === "up") {
      for (let c = 0; c < 4; c++) {
        const col = [next[0][c], next[1][c], next[2][c], next[3][c]];
        const res = slideLine(col);
        for (let r = 0; r < 4; r++) next[r][c] = res.out[r];
        gained += res.gained;
        maxMerged = Math.max(maxMerged, res.maxMerged);
        res.mergedIndices.forEach((r) => mergedSet.add(`${r},${c}`));
      }
    } else if (dir === "down") {
      for (let c = 0; c < 4; c++) {
        const col = [next[3][c], next[2][c], next[1][c], next[0][c]];
        const res = slideLine(col);
        for (let i = 0; i < 4; i++) next[3 - i][c] = res.out[i];
        gained += res.gained;
        maxMerged = Math.max(maxMerged, res.maxMerged);
        res.mergedIndices.forEach((i) => mergedSet.add(`${3 - i},${c}`));
      }
    }

    const changed = before.some((row, r) => row.some((v, c) => v !== next[r][c]));
    if (!changed) return;

    prevState = { grid: before, score, moves };
    grid = next;
    score += gained;
    moves += 1;
    if (score > best) {
      best = score;
      localStorage.setItem(BEST_2048_KEY, String(best));
    }
    lastMerged = mergedSet;
    lastSpawn = spawn();

    if (gained > 0) sfx.merge(maxMerged);
    else sfx.move();

    draw();

    if (!wonAcknowledged && getMaxTile() >= 2048) {
      overlayTitle.textContent = isFa ? "🏆 تبریک! به 2048 رسیدید!" : "🏆 2048 Reached!";
      overlaySub.textContent = isFa
        ? `امتیاز شما: ${score} — می‌توانید برای رکورد بالاتر ادامه دهید.`
        : `Score: ${score} — Keep playing for 4096+!`;
      overlayContinue.hidden = false;
      overlayEl.hidden = false;
    } else if (!canMove()) {
      gameOver = true;
      sfx.gameOver();
      overlayTitle.textContent = isFa ? "💥 پایان بازی!" : "💥 Game Over";
      overlaySub.textContent = isFa
        ? `امتیاز نهایی: ${score} · بیشترین کاشی: ${getMaxTile()}`
        : `Final Score: ${score} · Highest Tile: ${getMaxTile()}`;
      overlayContinue.hidden = true;
      overlayEl.hidden = false;
    }
  };

  const undo = () => {
    if (!prevState) return;
    grid = prevState.grid;
    score = prevState.score;
    moves = prevState.moves;
    prevState = null;
    gameOver = false;
    lastSpawn = null;
    lastMerged = new Set();
    overlayEl.hidden = true;
    draw();
  };

  const onSaveScore = (e) => {
    e.preventDefault();
    const rawName = (hofInput.value || "").replace(/^@+/, "").trim() || "Player";
    const scoreToSave = Math.max(score, best);
    if (scoreToSave <= 0) {
      hofStatus.textContent = isFa ? "اول چند حرکت انجام دهید تا امتیاز بگیرید!" : "Make a few moves first to earn points!";
      return;
    }
    const localHof = readJsonStorage(LOCAL_HOF_KEY, {});
    const prev = localHof[rawName] || { moves: 0, points: 0 };
    localHof[rawName] = {
      moves: Math.max(prev.moves || 0, moves || 1),
      points: Math.max(prev.points || 0, scoreToSave),
    };
    writeJsonStorage(LOCAL_HOF_KEY, localHof);
    hofList.innerHTML = renderHallOfFame(ctx.live.arcade, ctx.lang);
    hofStatus.textContent = isFa
      ? `✓ امتیاز ${scoreToSave} برای @${rawName} ثبت شد!`
      : `✓ Saved ${scoreToSave} pts for @${rawName}!`;
  };

  const onKeyDown = (e) => {
    if (["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName)) return;
    const map = {
      ArrowLeft: "left",
      ArrowRight: "right",
      ArrowUp: "up",
      ArrowDown: "down",
      a: "left",
      A: "left",
      d: "right",
      D: "right",
      w: "up",
      W: "up",
      s: "down",
      S: "down",
    };
    if (map[e.key]) {
      e.preventDefault();
      move(map[e.key]);
    } else if (e.key === "z" || e.key === "Z") {
      undo();
    } else if (e.key === "r" || e.key === "R") {
      reset();
    }
  };

  let touchStartX = 0;
  let touchStartY = 0;
  const onTouchStart = (e) => {
    if (!e.touches.length) return;
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  };
  const onTouchEnd = (e) => {
    if (!e.changedTouches.length) return;
    const dx = e.changedTouches[0].clientX - touchStartX;
    const dy = e.changedTouches[0].clientY - touchStartY;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 26) return;
    if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? "right" : "left");
    else move(dy > 0 ? "down" : "up");
  };

  const onDpad = (e) => {
    const btn = e.target.closest("[data-dir]");
    if (btn) move(btn.dataset.dir);
  };

  const onContinue = () => {
    wonAcknowledged = true;
    overlayEl.hidden = true;
  };

  const onToggleSfx = () => {
    sfx.enabled = !sfx.enabled;
    sfxBtn.textContent = sfx.enabled
      ? `🔊 ${isFa ? "صدا روشن" : "SFX On"}`
      : `🔇 ${isFa ? "بی‌صدا" : "Muted"}`;
  };

  window.addEventListener("keydown", onKeyDown, { passive: false });
  shellEl.addEventListener("touchstart", onTouchStart, { passive: true });
  shellEl.addEventListener("touchend", onTouchEnd, { passive: true });
  container.addEventListener("click", onDpad);
  newBtn.addEventListener("click", reset);
  undoBtn.addEventListener("click", undo);
  overlayRestart.addEventListener("click", reset);
  overlayContinue.addEventListener("click", onContinue);
  sfxBtn.addEventListener("click", onToggleSfx);
  hofForm.addEventListener("submit", onSaveScore);

  reset();

  return () => {
    window.removeEventListener("keydown", onKeyDown);
    shellEl.removeEventListener("touchstart", onTouchStart);
    shellEl.removeEventListener("touchend", onTouchEnd);
    container.removeEventListener("click", onDpad);
  };
}

// ---------------------------------------------------------------------------
// TAB 2: Real-Time 60fps Cyber Snake
// ---------------------------------------------------------------------------

function mountSnake(container, ctx, sfx) {
  const isFa = ctx.lang === "fa";

  container.innerHTML = `
    <div class="arcade-layout">
      <div>
        <div class="board-shell" id="snake-shell">
          <canvas id="snake-canvas" class="snake-canvas" width="400" height="400"></canvas>
          <div class="board-overlay" id="overlay-snake" hidden>
            <h2 id="overlay-snake-title" style="margin:0;">💥 ${isFa ? "پایان بازی!" : "Game Over"}</h2>
            <p id="overlay-snake-sub" style="margin:0;color:var(--text-secondary);"></p>
            <button type="button" id="snake-restart" class="btn-primary btn-sm">🔄 ${isFa ? "بازی مجدد" : "Play Again"}</button>
          </div>
        </div>
        <div class="dpad" aria-label="Snake controls">
          <button type="button" class="dpad-btn dpad-up" data-sdir="up">↑</button>
          <button type="button" class="dpad-btn dpad-left" data-sdir="left">←</button>
          <button type="button" class="dpad-btn dpad-down" data-sdir="down">↓</button>
          <button type="button" class="dpad-btn dpad-right" data-sdir="right">→</button>
        </div>
      </div>

      <div class="arcade-hud">
        <div class="hud-metrics">
          <div class="stat-tile" style="--stat-color:#10B981">
            <div class="stat-label">${isFa ? "امتیاز" : "SCORE"}</div>
            <div class="stat-value" id="snake-score">0</div>
          </div>
          <div class="stat-tile" style="--stat-color:#A855F7">
            <div class="stat-label">${isFa ? "رکورد" : "BEST"}</div>
            <div class="stat-value" id="snake-best">0</div>
          </div>
          <div class="stat-tile" style="--stat-color:#38BDF8">
            <div class="stat-label">${isFa ? "طول مار" : "LENGTH"}</div>
            <div class="stat-value" id="snake-len">3</div>
          </div>
        </div>

        <div class="card" style="padding:18px;">
          <div class="hud-actions">
            <button type="button" id="snake-new-btn" class="btn-primary btn-sm">🔄 ${isFa ? "شروع مجدد (R)" : "Restart (R)"}</button>
            <button type="button" id="snake-pause-btn" class="btn-secondary btn-sm">⏸ ${isFa ? "توقف (Space)" : "Pause (Space)"}</button>
          </div>
          <p style="margin:12px 0 0;font-size:0.86rem;color:var(--text-secondary);">
            ${
              isFa
                ? "الهام‌گرفته از انیمیشن مار مشارکت گیت‌هاب شما! با کلیدهای جهت‌نما یا WASD مار نئونی را هدایت کنید و بسته‌های انرژی را جمع کنید."
                : "Inspired by the GitHub Contribution Snake! Steer with Arrows / WASD or swipe to collect glowing energy nodes."
            }
          </p>
        </div>
      </div>
    </div>
  `;

  const canvas = container.querySelector("#snake-canvas");
  const ctx2d = canvas.getContext("2d");
  const scoreEl = container.querySelector("#snake-score");
  const bestEl = container.querySelector("#snake-best");
  const lenEl = container.querySelector("#snake-len");
  const overlayEl = container.querySelector("#overlay-snake");
  const overlaySub = container.querySelector("#overlay-snake-sub");
  const pauseBtn = container.querySelector("#snake-pause-btn");

  const GRID = 20;
  const CELL = canvas.width / GRID;
  let snake = [];
  let dir = { x: 1, y: 0 };
  let nextDir = { x: 1, y: 0 };
  let food = { x: 14, y: 10 };
  let score = 0;
  let best = Number(localStorage.getItem(BEST_SNAKE_KEY) || 0);
  let paused = false;
  let dead = false;
  let timerId = null;

  const placeFood = () => {
    while (true) {
      const fx = Math.floor(Math.random() * GRID);
      const fy = Math.floor(Math.random() * GRID);
      if (!snake.some((s) => s.x === fx && s.y === fy)) {
        food = { x: fx, y: fy };
        return;
      }
    }
  };

  const draw = () => {
    ctx2d.fillStyle = "#060b16";
    ctx2d.fillRect(0, 0, canvas.width, canvas.height);

    ctx2d.fillStyle = "#162138";
    for (let x = 0; x < GRID; x++) {
      for (let y = 0; y < GRID; y++) {
        ctx2d.fillRect(x * CELL + CELL / 2 - 1, y * CELL + CELL / 2 - 1, 2, 2);
      }
    }

    ctx2d.save();
    ctx2d.shadowColor = "#38BDF8";
    ctx2d.shadowBlur = 14;
    ctx2d.fillStyle = "#38BDF8";
    ctx2d.beginPath();
    ctx2d.arc(food.x * CELL + CELL / 2, food.y * CELL + CELL / 2, CELL * 0.36, 0, Math.PI * 2);
    ctx2d.fill();
    ctx2d.restore();

    snake.forEach((seg, idx) => {
      const isHead = idx === 0;
      ctx2d.fillStyle = isHead ? "#34D399" : idx % 2 === 0 ? "#10B981" : "#059669";
      const pad = isHead ? 1.5 : 2.5;
      ctx2d.beginPath();
      ctx2d.roundRect(seg.x * CELL + pad, seg.y * CELL + pad, CELL - pad * 2, CELL - pad * 2, 5);
      ctx2d.fill();
    });
  };

  const schedule = () => {
    clearTimeout(timerId);
    if (dead || paused) return;
    const speed = Math.max(68, 135 - Math.floor(score / 20) * 6);
    timerId = setTimeout(tick, speed);
  };

  const tick = () => {
    if (dead || paused) return;
    dir = nextDir;
    const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };

    if (
      head.x < 0 ||
      head.x >= GRID ||
      head.y < 0 ||
      head.y >= GRID ||
      snake.some((s) => s.x === head.x && s.y === head.y)
    ) {
      dead = true;
      sfx.gameOver();
      overlaySub.textContent = isFa ? `امتیاز نهایی: ${score}` : `Final Score: ${score}`;
      overlayEl.hidden = false;
      return;
    }

    snake.unshift(head);
    if (head.x === food.x && head.y === food.y) {
      score += 10;
      sfx.eat();
      if (score > best) {
        best = score;
        localStorage.setItem(BEST_SNAKE_KEY, String(best));
      }
      placeFood();
    } else {
      snake.pop();
    }

    scoreEl.textContent = String(score);
    bestEl.textContent = String(best);
    lenEl.textContent = String(snake.length);
    draw();
    schedule();
  };

  const setDirection = (d) => {
    const map = {
      up: { x: 0, y: -1 },
      down: { x: 0, y: 1 },
      left: { x: -1, y: 0 },
      right: { x: 1, y: 0 },
    };
    const cand = map[d];
    if (!cand) return;
    if (cand.x === -dir.x && cand.y === -dir.y) return;
    nextDir = cand;
  };

  const restart = () => {
    snake = [
      { x: 10, y: 10 },
      { x: 9, y: 10 },
      { x: 8, y: 10 },
    ];
    dir = { x: 1, y: 0 };
    nextDir = { x: 1, y: 0 };
    score = 0;
    paused = false;
    dead = false;
    overlayEl.hidden = true;
    placeFood();
    scoreEl.textContent = "0";
    bestEl.textContent = String(best);
    lenEl.textContent = "3";
    pauseBtn.textContent = `⏸ ${isFa ? "توقف (Space)" : "Pause (Space)"}`;
    draw();
    schedule();
  };

  const togglePause = () => {
    if (dead) return;
    paused = !paused;
    pauseBtn.textContent = paused
      ? `▶ ${isFa ? "ادامه (Space)" : "Resume (Space)"}`
      : `⏸ ${isFa ? "توقف (Space)" : "Pause (Space)"}`;
    if (!paused) schedule();
  };

  const onKeyDown = (e) => {
    const map = {
      ArrowUp: "up",
      ArrowDown: "down",
      ArrowLeft: "left",
      ArrowRight: "right",
      w: "up",
      W: "up",
      s: "down",
      S: "down",
      a: "left",
      A: "left",
      d: "right",
      D: "right",
    };
    if (map[e.key]) {
      e.preventDefault();
      setDirection(map[e.key]);
    } else if (e.key === " ") {
      e.preventDefault();
      togglePause();
    } else if (e.key === "r" || e.key === "R") {
      restart();
    }
  };

  const onClick = (e) => {
    const btn = e.target.closest("[data-sdir]");
    if (btn) setDirection(btn.dataset.sdir);
  };

  window.addEventListener("keydown", onKeyDown, { passive: false });
  container.addEventListener("click", onClick);
  container.querySelector("#snake-new-btn").addEventListener("click", restart);
  container.querySelector("#snake-restart").addEventListener("click", restart);
  pauseBtn.addEventListener("click", togglePause);

  restart();

  return () => {
    clearTimeout(timerId);
    window.removeEventListener("keydown", onKeyDown);
    container.removeEventListener("click", onClick);
  };
}

// ---------------------------------------------------------------------------
// TAB 3: Instant Interactive Community Build Poll (Zero GitHub Issues!)
// ---------------------------------------------------------------------------

function mountPoll(container, ctx, autoVote = "") {
  const isFa = ctx.lang === "fa";
  const validIds = new Set(ctx.config.pollOptions.map((o) => o.id));

  let myVote = localStorage.getItem(LOCAL_POLL_KEY) || "";
  if (autoVote && validIds.has(autoVote)) {
    myVote = autoVote;
    localStorage.setItem(LOCAL_POLL_KEY, myVote);
  }

  const drawPoll = () => {
    const baseVotes = { ...(ctx.live.arcade?.poll?.votes || {}) };
    const counts = Object.fromEntries(ctx.config.pollOptions.map((o) => [o.id, 0]));
    Object.values(baseVotes).forEach((id) => {
      if (id in counts) counts[id] += 1;
    });
    if (myVote && myVote in counts) {
      counts[myVote] += 1;
    }
    const total = Object.values(counts).reduce((a, b) => a + b, 0);

    const rows = ctx.config.pollOptions
      .map((o) => {
        const cnt = counts[o.id];
        const pct = total > 0 ? Math.round((cnt / total) * 100) : 0;
        const selected = myVote === o.id;
        return `
          <div class="poll-row card" style="padding:16px;border-color:${selected ? o.color : "var(--border-subtle)"};margin-top:12px;">
            <div class="poll-row-head">
              <span><strong class="mono" style="color:${o.color}">0${o.id}</strong> · <strong>${esc(o.title)}</strong></span>
              <span class="mono" style="color:${o.color};font-weight:700;">${pct}% (${cnt})</span>
            </div>
            <div class="poll-track">
              <div class="poll-fill" style="width:${pct}%;background:${o.color}"></div>
            </div>
            <div style="margin-top:10px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
              <button type="button" class="${selected ? "btn-primary" : "btn-secondary"} btn-sm" data-vote="${o.id}">
                ${selected ? (isFa ? "✓ رأی انتخاب‌شده شما" : "✓ Your Current Vote") : isFa ? `🗳️ رأی به گزینه ${o.id}` : `🗳️ Vote Option #${o.id}`}
              </button>
              ${selected ? `<span class="mono" style="font-size:0.75rem;color:var(--accent-emerald);">${isFa ? "ذخیره آنی انجام شد" : "Recorded instantly"}</span>` : ""}
            </div>
          </div>
        `;
      })
      .join("");

    container.innerHTML = `
      <div class="card card-rail" style="--rail-color:#A855F7">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
          <div>
            <h2 class="section-title" style="font-size:1.3rem;">🗳️ ${isFa ? "پروژه متن‌باز بعدی چه باشد؟" : "What Should I Build or Open-Source Next?"}</h2>
            <p class="section-sub">${isFa ? "روی گزینه مورد علاقه‌تان کلیک کنید — رأی شما آنی ثبت می‌شود و هر زمان می‌توانید تغییر دهید." : "Click any option below to cast or switch your vote instantly right here in the portal."}</p>
          </div>
          <span class="status-pill mono">${total} ${isFa ? "رأی" : "VOTES"}</span>
        </div>
        ${rows}
      </div>
    `;
  };

  const onClick = (e) => {
    const btn = e.target.closest("[data-vote]");
    if (!btn) return;
    const chosen = btn.dataset.vote;
    if (!validIds.has(chosen)) return;
    myVote = chosen;
    localStorage.setItem(LOCAL_POLL_KEY, myVote);
    drawPoll();
  };

  container.addEventListener("click", onClick);
  drawPoll();

  return () => container.removeEventListener("click", onClick);
}

// ---------------------------------------------------------------------------
// TAB 4: Instant Interactive Terminal Guestbook (Zero GitHub Issues!)
// ---------------------------------------------------------------------------

function mountGuestbook(container, ctx) {
  const isFa = ctx.lang === "fa";

  const drawGb = (notice = "") => {
    const remoteEntries = ctx.live.arcade?.guestbook?.entries || [
      {
        user: "ArsinShaabani",
        message: "System online! Play 2048, vote in the poll, or leave a note!",
        date: "2026-12-29",
      },
    ];
    const localEntries = readJsonStorage(LOCAL_GB_KEY, []);
    const entries = [...localEntries, ...remoteEntries].slice(0, 10);

    container.innerHTML = `
      <div class="card card-rail" style="--rail-color:#10B981">
        <div class="section-header" style="margin-bottom:14px;">
          <div>
            <h2 class="section-title" style="font-size:1.3rem;">📟 ${isFa ? "دفترچه یادگار ترمینالی" : "Interactive Visitor Terminal Log"}</h2>
            <p class="section-sub">${isFa ? "پیام خود را مستقیماً در ترمینال زیر بنویسید تا همین‌جا ثبت شود." : "Drop a signal straight into the terminal log below — instant & issue-free."}</p>
          </div>
        </div>

        <form id="gb-form" style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:16px;">
          <input id="gb-user" class="search-input" style="min-width:160px;flex:0 1 200px;" maxlength="22" placeholder="${isFa ? "نام یا @یوزرنیم" : "Name or @handle"}" required />
          <input id="gb-msg" class="search-input" style="min-width:220px;flex:1;" maxlength="90" placeholder="${isFa ? "یادداشت کوتاه شما..." : "Write a short note..."}" required />
          <button type="submit" class="btn-primary btn-sm">✍️ ${isFa ? "ثبت در ترمینال" : "Post Signal"}</button>
        </form>
        ${notice ? `<div style="margin-bottom:12px;font-size:0.84rem;color:var(--accent-emerald);">${esc(notice)}</div>` : ""}

        <div class="guestbook-terminal">
          <div><span class="term-user">arsin@silicon-cloud</span>:<span class="term-path">~</span>$ tail -n 10 /var/log/visitors.log</div>
          ${entries
            .map(
              (e) =>
                `<div class="gb-line"><span class="gb-date">[${esc(e.date)}]</span> <span class="gb-user">@${esc(e.user)}</span> <span style="color:#818cf8">›</span> ${esc(e.message)}</div>`
            )
            .join("")}
          <div><span class="term-user">arsin@silicon-cloud</span>:<span class="term-path">~</span>$ <span class="term-cursor"></span></div>
        </div>
      </div>
    `;

    const form = container.querySelector("#gb-form");
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const user = (container.querySelector("#gb-user").value || "").replace(/^@+/, "").trim().slice(0, 22);
      const message = (container.querySelector("#gb-msg").value || "").trim().slice(0, 90);
      if (!user || !message) return;

      const saved = readJsonStorage(LOCAL_GB_KEY, []);
      saved.unshift({ user, message, date: todayIso() });
      writeJsonStorage(LOCAL_GB_KEY, saved.slice(0, 15));
      drawGb(isFa ? `✓ پیام شما با نام @${user} در ترمینال ثبت شد!` : `✓ Signal logged for @${user}!`);
    });
  };

  drawGb();
  return null;
}

function renderHallOfFame(arcade, lang) {
  const isFa = lang === "fa";
  const remoteLb = arcade?.game_2048?.leaderboard || { ArsinShaabani: { moves: 14, points: 60 } };
  const localLb = readJsonStorage(LOCAL_HOF_KEY, {});
  const merged = { ...remoteLb };

  Object.entries(localLb).forEach(([u, st]) => {
    const prev = merged[u] || { moves: 0, points: 0 };
    merged[u] = {
      moves: Math.max(prev.moves || 0, st.moves || 0),
      points: Math.max(prev.points || 0, st.points || 0),
    };
  });

  const ranked = Object.entries(merged)
    .sort((a, b) => (b[1].points || 0) - (a[1].points || 0) || (b[1].moves || 0) - (a[1].moves || 0))
    .slice(0, 5);

  if (!ranked.length) {
    return `<div style="color:var(--text-muted);font-size:0.85rem;">${isFa ? "اولین بازیکن باشید!" : "Be the first player on the board!"}</div>`;
  }

  return ranked
    .map(
      ([u, st], idx) => `
      <div class="hof-row">
        <div>
          <span class="hof-rank">0${idx + 1}</span>
          <strong>@${esc(u)}</strong>
        </div>
        <div class="mono" style="font-size:0.78rem;">
          <span style="color:var(--text-muted);margin-inline-end:10px;">${st.moves || 0} mv</span>
          <strong style="color:var(--accent-cyan);">+${st.points || 0} pts</strong>
        </div>
      </div>
    `
    )
    .join("");
}
