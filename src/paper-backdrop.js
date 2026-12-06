/* tn-patch:coastal-town-woodcut-v1 */
/* tn-patch:pentiment-manuscript-v1 */
/* tn-patch:starry-night-impasto-oil-v2 */
/* tn-patch:starry-night-backdrop-v1 */
/* tn-patch:fix-cyber-drawimage-v1 */
/* tn-patch:cyberpunk-pixel-neon-v1 */
/* tn-patch:elden-golden-fire-palette-v1 */
/* tn-patch:clean-rei-and-elden-webgl-v1 */
/* tn-patch:background-shader-and-rei-v1 */
/* tn-patch:elden-ring-backdrop-v2-fbm-fire */
/* tn-patch:elden-ring-backdrop-v1 */
/* tn-patch:anim-perf-and-leak-fixes-v1 */
'use strict';
const { getBackgroundShader } = require('./background-shader.js');

// CYBERPUNK_2077_V5_NOBORDER
const PIXEL_SIZE = 3;
const SUB_FRAME_INTERVAL_MS = 85;   // ~12fps 像素潜艇节奏
const CYBER_FRAME_INTERVAL_MS = 50; // ~20fps 高清雨夜节奏
const CYBER_PIXEL_SIZE = 2;
const CYBER_PIXEL_INTERVAL_MS = 62; // ~16fps 纯正像素动画节奏
const PIXEL_FONT_3X5 = {
  M: ["101", "111", "101", "101", "101"],
  O: ["111", "101", "101", "101", "111"],
  N: ["111", "101", "101", "101", "101"],
  L: ["100", "100", "100", "100", "111"],
  I: ["111", "010", "010", "010", "111"],
  G: ["111", "100", "101", "101", "111"],
  H: ["101", "101", "111", "101", "101"],
  T: ["111", "010", "010", "010", "010"],
  F: ["111", "100", "110", "100", "100"],
  R: ["110", "101", "110", "101", "101"],
  E: ["111", "100", "110", "100", "111"],
  C: ["111", "100", "100", "100", "111"],
  A: ["010", "101", "111", "101", "101"],
  B: ["110", "101", "110", "101", "110"],
  S: ["111", "100", "111", "001", "111"],
  P: ["111", "101", "111", "100", "100"],
  K: ["101", "101", "110", "101", "101"],
  9: ["111", "101", "111", "001", "111"],
  8: ["111", "101", "111", "101", "111"],
};

const BILLBOARD_SILHOUETTE = [
  "......1111......",
  ".....111111.....",
  "....11111111....",
  "..1111111111....",
  ".111111111111...",
  "111..111111111..",
  ".....1111111111.",
  "....1111111111..",
  ".....11111111...",
  ".....111111.....",
  "....1111111.....",
  "....11111111....",
  "....11111111....",
  "...1111..1111...",
  "...111....1111..",
  "..111......111..",
  "..111......111..",
  "..11........111.",
  ".111........111.",
  ".11..........11.",
  "111..........111",
];
const DEEP_SEA_BLUE = '#0f386b';
const TERRAIN_TILE_W = 256;

const SPEED_FAR_RIDGE = 0.08;
const SPEED_NEAR_REEF = 0.24;
const SPEED_CRUISE_BIAS = 0.14;


const FISH_SPRITES = [
  {
    name: 'clownfish',
    palette: { '1': '#ff7426', '2': '#fff6e8', '3': '#e04819', E: '#171314' },
    frames: [
      ['...1111....', '.3.121121..', '33112112E1.', '.3.121121..', '...1111....'],
      ['...1111....', '3..121121..', '.3112112E1.', '3..121121..', '...1111....']
    ]
  },
  {
    name: 'blue-tang',
    palette: { '1': '#2d7dff', '2': '#152754', '3': '#ffd845', E: '#0f131f' },
    frames: [
      ['...11111...', '3..122211..', '33111211E1.', '3..111111..', '...1111....'],
      ['...11111...', '.3.122211..', '3.111211E1.', '.3.111111..', '...1111....']
    ]
  },
  {
    name: 'butterfly',
    palette: { '1': '#ffd347', '2': '#ff9624', '3': '#fff3a8', E: '#1e1612' },
    frames: [
      ['....311....', '...11211...', '3.111211E1.', '3311121111.', '...11211...', '....311....'],
      ['....311....', '...11211...', '33111211E1.', '3.11121111.', '...11211...', '....311....']
    ]
  },
  {
    name: 'coral-tetra',
    palette: { '1': '#ff5c8a', '2': '#7cf7ff', '3': '#ffd166', E: '#1a1118' },
    frames: [
      ['..11111....', '3122222E1..', '..11311....'],
      ['..11111....', '.322222E1..', '..11311....']
    ]
  },
  {
    name: 'angelfish',
    palette: { '1': '#39d9be', '2': '#156e75', '3': '#a9ffe8', E: '#101c21' },
    frames: [
      ['.....33....', '....3121...', '3..112111..', '33111211E1.', '....3121...', '.....33....'],
      ['.....33....', '....3121...', '.3.112111..', '3.111211E1.', '....3121...', '.....33....']
    ]
  }
];

const DISTANT_FISH_SHAPE = ['..111..', '1.1111.', '..111..'];

function seededRandom(seed) {
  let x = seed >>> 0;
  return () => {
    x += 0x6d2b79f5;
    let t = x;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function roundedRectSDF(px, py, rx, ry, rw, rh, r) {
  const cx = rx + rw * 0.5;
  const cy = ry + rh * 0.5;
  const hx = Math.max(1, rw * 0.5 - r);
  const hy = Math.max(1, rh * 0.5 - r);
  const dx = Math.abs(px - cx) - hx;
  const dy = Math.abs(py - cy) - hy;
  const outDist = Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
  const inDist = Math.min(Math.max(dx, dy), 0);
  return outDist + inDist - r;
}

class PaperBackdropLayer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = 0;
    this.height = 0;
    this.ratio = 1;
    this.tankHeight = 240;
    this.paperTop = 0;
    this.mode = 'aquarium';
    this.visible = false;
    this.lighting = true;
    this.intensity = 0.8;
    this.reducedMotion = false;
    this.destroyed = false;

    this.rafId = 0;
    this.lastFrameTime = 0;
    this.tick = 0;
    this.farScroll = 0;
    this.nearScroll = 0;
    this.staticKey = '';
    this.entityKey = '';

    this._cachedCanvasRect = null;
    this._lastSyncSig = '';
    this._lastClipBottom = -1;
    this._lastDisplay = '';
    this._lastRendering = '';

    // 潜艇模式离屏层
    this.staticCanvas = document.createElement('canvas');
    this.staticCtx = this.staticCanvas.getContext('2d');
    this.farRidgeCanvas = document.createElement('canvas');
    this.farRidgeCtx = this.farRidgeCanvas.getContext('2d');
    this.nearReefCanvas = document.createElement('canvas');
    this.nearReefCtx = this.nearReefCanvas.getContext('2d');
    this.frameCanvas = document.createElement('canvas');
    this.frameCtx = this.frameCanvas.getContext('2d');

    // 赛博朋克模式离屏层（全幅无边框，仅需单层静景缓存）
    this.cyberStaticCanvas = document.createElement('canvas');
    this.cyberStaticCtx = this.cyberStaticCanvas.getContext('2d');
    this.cyberCompositeCanvas = document.createElement('canvas');
    this.cyberCompositeCtx = this.cyberCompositeCanvas.getContext('2d');
    this.cyberStaticKey = '';
    this.cyberEntityKey = '';

    // 艾尔登法环模式离屏层
    this.eldenStaticCanvas = document.createElement('canvas');
    this.eldenStaticCtx = this.eldenStaticCanvas.getContext('2d');
    this.eldenStaticKey = '';
    this.eldenEntityKey = '';

    // 梵高星空模式离屏前景层（山脊、柏树、圣雷米村庄按尺寸缓存）
    this.starryStaticCanvas = document.createElement('canvas');
    this.starryStaticCtx = this.starryStaticCanvas.getContext('2d');
    this.starryStaticKey = '';
    this.coastalStaticKey = '';
    this.starryWindows = [];

    // 隐迹渐现 / Pentiment 静态手抄本离屏层
    this.pentimentStaticCanvas = document.createElement('canvas');
    this.pentimentStaticCtx = this.pentimentStaticCanvas.getContext('2d');
    this.pentimentStaticKey = '';

    // 滨海小城静态清线版画离屏层
    this.coastalStaticCanvas = document.createElement('canvas');
    this.coastalStaticCtx = this.coastalStaticCanvas.getContext('2d');
    this.coastalStaticKey = '';

    this.windowRect = { x: 8, y: 5, w: 100, h: 40, r: 8 };
    this.fish = [];
    this.distantFish = [];
    this.kelp = [];
    this.bubbles = [];
    this.plankton = [];

    // 赛博朋克像素夜城动态实体
    this.cyberTrain = { x: 0, speed: 0.42, carW: 42, carH: 11, cars: 2 };
    this.cyberBlinkWindows = [];
    this.cyberFloaters = [];
    this.cyberLayout = null;
    this.starryWindows = [];

    // 艾尔登法环动态实体
    this.eldenEmbers = [];
    this.eldenSparks = [];
    this.eldenMistOffset = 0;
    this.eldenRingGeo = null;

    this._onVisibilityChange = () => {
      if (this.destroyed) return;
      if (document.hidden) {
        this.pause();
      } else if (this.visible && this.mode !== 'none' && this.mode !== 'starry-night' && this.mode !== 'pentiment' && this.mode !== 'coastal-town' && !this.reducedMotion) {
        this.lastFrameTime = 0;
        this._startLoop();
      }
    };
    document.addEventListener('visibilitychange', this._onVisibilityChange);
  }

  resize(width, height, ratio = 1) {
    if (this.destroyed) return;
    this.width = Math.max(1, Math.round(width));
    this.height = Math.max(1, Math.round(height));
    this.ratio = Math.min(2, ratio || 1);
    this.staticKey = '';
    this.cyberStaticKey = '';
    this.eldenStaticKey = '';
    this.starryStaticKey = '';
    this.pentimentStaticKey = '';
    this.coastalStaticKey = '';
    this._cachedCanvasRect = null;
    this._lastSyncSig = '';
    this._lastClipBottom = -1;
    if (this.visible) {
      this._prepareCanvas();
      this.renderOnce();
    }
  }

  sync(state) {
    if (this.destroyed) return;
    const mode =
      state.mode === 'none'
        ? 'none'
        : state.mode === 'cyberpunk'
          ? 'cyberpunk'
          : state.mode === 'elden-ring' || state.mode === 'eldenring'
            ? 'elden-ring'
            : state.mode === 'starry-night' || state.mode === 'starrynight'
              ? 'starry-night'
              : state.mode === 'pentiment'
                ? 'pentiment'
            : state.mode === 'coastal-town' || state.mode === 'coastaltown'
              ? 'coastal-town'
            : 'aquarium';
    const visible = !!(state.visible && mode !== 'none' && state.paperTop > 0.5);
    const wasVisible = this.visible;
    const nextTankH = Math.max(96, Math.round(state.tankHeight || state.paperTop || 220));
    const modeChanged = this.mode !== mode;
    const tankHChanged = Math.abs(this.tankHeight - nextTankH) > 2;
    const lightChanged =
      this.lighting !== !!state.lighting ||
      Math.abs(this.intensity - (state.intensity ?? 0.8)) > 0.02;

    this.mode = mode;
    this.visible = visible;
    this.paperTop = state.paperTop || 0;
    this.lighting = !!state.lighting;
    this.intensity = state.intensity ?? 0.8;
    this.reducedMotion = !!state.reducedMotion;
    this.tankHeight = nextTankH;

    if (!visible) {
      this.pause();
      this._lastSyncSig = '';
      if (this._lastDisplay !== 'none') {
        this._lastDisplay = 'none';
        this.canvas.style.display = 'none';
      }
      return;
    }

    if (!wasVisible) {
      this._cachedCanvasRect = null;
    }
    if (this._lastDisplay !== 'block') {
      this._lastDisplay = 'block';
      this.canvas.style.display = 'block';
    }
    const nextRendering = mode === 'aquarium' ? 'pixelated' : 'auto';
    if (this._lastRendering !== nextRendering) {
      this._lastRendering = nextRendering;
      this.canvas.style.imageRendering = nextRendering;
    }

    const clipBottom = Math.max(0, Math.floor(this.height - (state.paperTop + 4)));
    if (clipBottom !== this._lastClipBottom) {
      this._lastClipBottom = clipBottom;
      this.canvas.style.clipPath = 'inset(0 0 ' + clipBottom + 'px 0)';
    }

    // 强制校验物理像素尺寸，彻底避免 HTML <canvas> 默认 300x150 导致的缩放错误
    const sizeChanged = this._prepareCanvas();
    if (modeChanged || tankHChanged || sizeChanged) {
      this.staticKey = '';
      this.cyberStaticKey = '';
      this.eldenStaticKey = '';
      this.starryStaticKey = '';
      this.pentimentStaticKey = '';
      this.coastalStaticKey = '';
      this._cachedCanvasRect = null;
    }

    const syncSig =
      mode +
      '|' +
      nextTankH +
      '|' +
      (this.lighting ? 1 : 0) +
      '|' +
      Math.round(this.intensity * 100) +
      '|' +
      (this.reducedMotion ? 1 : 0);
    const sigChanged = syncSig !== this._lastSyncSig;
    this._lastSyncSig = syncSig;

    if (this.reducedMotion || this.mode === 'starry-night' || this.mode === 'pentiment' || this.mode === 'coastal-town') {
      this.pause();
      if (!wasVisible || modeChanged || tankHChanged || sizeChanged || lightChanged || sigChanged) {
        this.renderOnce();
      }
    } else {
      if (!wasVisible || modeChanged || tankHChanged || sizeChanged || lightChanged || !this.rafId) {
        this.renderOnce();
      }
      this._startLoop();
    }
  }

  pause() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  _prepareCanvas() {
    if (!this.width || !this.height) return false;
    let changed = false;
    if (this.mode === 'cyberpunk') {
      const w = Math.max(1, Math.round(this.width * this.ratio));
      const h = Math.max(1, Math.round(this.height * this.ratio));
      if (this.canvas.width !== w) {
        this.canvas.width = w;
        changed = true;
      }
      if (this.canvas.height !== h) {
        this.canvas.height = h;
        changed = true;
      }
      const viewH = Math.max(96, Math.min(this.height, this.tankHeight));
      this._initCyberEntities(this.width, viewH);
    } else if (this.mode === 'elden-ring') {
      const w = Math.max(1, Math.round(this.width * this.ratio));
      const h = Math.max(1, Math.round(this.height * this.ratio));
      if (this.canvas.width !== w) {
        this.canvas.width = w;
        changed = true;
      }
      if (this.canvas.height !== h) {
        this.canvas.height = h;
        changed = true;
      }
      const viewH = Math.max(96, Math.min(this.height, this.tankHeight));
      this._initEldenEntities(this.width, viewH);
    } else if (this.mode === 'starry-night' || this.mode === 'pentiment' || this.mode === 'coastal-town') {
      const w = Math.max(1, Math.round(this.width * this.ratio));
      const h = Math.max(1, Math.round(this.height * this.ratio));
      if (this.canvas.width !== w) {
        this.canvas.width = w;
        changed = true;
      }
      if (this.canvas.height !== h) {
        this.canvas.height = h;
        changed = true;
      }
    } else {
      const gw = Math.max(64, Math.ceil(this.width / PIXEL_SIZE));
      const gh = Math.max(32, Math.ceil(this.height / PIXEL_SIZE));
      if (this.canvas.width !== gw) {
        this.canvas.width = gw;
        changed = true;
      }
      if (this.canvas.height !== gh) {
        this.canvas.height = gh;
        changed = true;
      }
      const tankGh = Math.max(32, Math.min(gh, Math.ceil(this.tankHeight / PIXEL_SIZE)));
      this.windowRect = this._computeWindowRect(gw, tankGh);
      this._initSubmarineEntities(gw, tankGh);
    }
    return changed;
  }

  // ==========================================================================
  // 模式 1：夜晚的潜水艇（像素深海慢速巡航，保留潜艇圆角铆钉舷窗）
  // ==========================================================================
  _computeWindowRect(gw, tankGh) {
    const padX = Math.max(8, Math.min(18, Math.round(gw * 0.045)));
    const padTop = Math.max(6, Math.min(12, Math.round(tankGh * 0.1)));
    const padBottom = Math.max(7, Math.min(13, Math.round(tankGh * 0.12)));
    const w = Math.max(24, gw - padX * 2);
    const h = Math.max(18, tankGh - padTop - padBottom);
    const r = Math.max(6, Math.min(15, Math.round(Math.min(w, h) * 0.24)));
    return { x: padX, y: padTop, w, h, r };
  }

  _initSubmarineEntities(gw, tankGh) {
    const key = gw + 'x' + tankGh;
    if (this.entityKey === key && this.fish.length) return;
    this.entityKey = key;
    const rand = seededRandom(gw * 31 + tankGh * 17 + 2026);
    const wr = this.windowRect;

    this.kelp = [];
    const kelpCount = Math.max(6, Math.min(11, Math.floor(wr.w / 30)));
    const kelpSpan = wr.w + 20;
    for (let i = 0; i < kelpCount; i++) {
      const baseX = wr.x - 10 + ((i + 0.5) / kelpCount) * kelpSpan + (rand() - 0.5) * 10;
      const maxH = Math.max(8, Math.floor(wr.h * (0.22 + rand() * 0.34)));
      this.kelp.push({
        x: baseX,
        height: maxH,
        phase: rand() * Math.PI * 2,
        speed: 0.12 + rand() * 0.08,
        tone: i % 2 === 0 ? ['#114b3c', '#1f7a58', '#3fb379'] : ['#0d3d35', '#17624c', '#2e9468']
      });
    }

    this.fish = FISH_SPRITES.map((sprite, idx) => {
      const dir = idx % 2 === 0 ? 1 : -1;
      const laneTop = wr.y + 7;
      const laneBottom = Math.max(laneTop + 8, wr.y + wr.h - 11);
      const baseY = laneTop + ((idx + 0.5) / FISH_SPRITES.length) * (laneBottom - laneTop);
      const swimSpeed = 0.24 + rand() * 0.26;
      return {
        sprite,
        x: wr.x + rand() * wr.w,
        y: baseY,
        baseY,
        dir,
        vx: dir * swimSpeed - SPEED_CRUISE_BIAS,
        bobPhase: rand() * Math.PI * 2,
        bobAmp: 1.0 + rand() * 1.4,
        frameOffset: idx
      };
    });

    this.distantFish = [];
    for (let i = 0; i < 4; i++) {
      const dir = i % 2 === 0 ? -1 : 1;
      this.distantFish.push({
        x: wr.x + rand() * wr.w,
        y: wr.y + 6 + rand() * Math.max(8, wr.h - 16),
        dir,
        vx: dir * (0.06 + rand() * 0.06) - SPEED_FAR_RIDGE,
        phase: rand() * Math.PI * 2
      });
    }

    this.plankton = [];
    for (let i = 0; i < 28; i++) {
      const near = i % 3 === 0;
      this.plankton.push({
        x: wr.x + rand() * wr.w,
        y: wr.y + rand() * wr.h,
        vx: near ? -(0.28 + rand() * 0.14) : -(0.12 + rand() * 0.08),
        vy: (rand() - 0.5) * 0.03,
        phase: rand() * Math.PI * 2,
        bright: near
      });
    }

    this.bubbles = [];
    for (let i = 0; i < 9; i++) {
      this.bubbles.push({
        x: wr.x + 6 + rand() * Math.max(10, wr.w - 12),
        y: wr.y + 4 + rand() * Math.max(8, wr.h - 8),
        vx: -(0.14 + rand() * 0.12),
        vy: 0.22 + rand() * 0.24,
        phase: rand() * Math.PI * 2,
        size: rand() > 0.74 ? 2 : 1
      });
    }
  }

  _buildTerrainTiles() {
    const farH = 16;
    this.farRidgeCanvas.width = TERRAIN_TILE_W;
    this.farRidgeCanvas.height = farH;
    const frCtx = this.farRidgeCtx;
    frCtx.imageSmoothingEnabled = false;
    frCtx.clearRect(0, 0, TERRAIN_TILE_W, farH);

    for (let x = 0; x < TERRAIN_TILE_W; x++) {
      const a = (x / TERRAIN_TILE_W) * Math.PI * 2;
      const h = Math.max(3, Math.min(farH - 1, Math.round(
        7.5 + Math.sin(a * 2) * 3.0 + Math.cos(a * 3 + 1.1) * 2.2 + Math.sin(a * 5 + 2.4) * 1.1
      )));
      for (let y = farH - h; y < farH; y++) {
        frCtx.fillStyle = y === farH - h ? '#0d315e' : '#0b2a52';
        frCtx.fillRect(x, y, 1, 1);
      }
    }

    const nearH = 10;
    this.nearReefCanvas.width = TERRAIN_TILE_W;
    this.nearReefCanvas.height = nearH;
    const nrCtx = this.nearReefCtx;
    nrCtx.imageSmoothingEnabled = false;
    nrCtx.clearRect(0, 0, TERRAIN_TILE_W, nearH);
    const rand = seededRandom(20261129);

    for (let x = 0; x < TERRAIN_TILE_W; x++) {
      const a = (x / TERRAIN_TILE_W) * Math.PI * 2;
      const h = Math.max(2, Math.min(nearH - 1, Math.round(
        4.2 + Math.sin(a * 4 + 0.5) * 1.8 + Math.cos(a * 7 + 2.0) * 1.2 + Math.sin(a * 11) * 0.6
      )));
      for (let y = nearH - h; y < nearH; y++) {
        nrCtx.fillStyle = y === nearH - h ? '#0a274b' : (rand() > 0.78 ? '#061a36' : '#082140');
        nrCtx.fillRect(x, y, 1, 1);
      }
    }
  }

  _buildStaticSubmarineLayers(gw, tankGh) {
    const key = 'night-sub:' + gw + 'x' + tankGh;
    if (this.staticKey === key) return;
    this.staticKey = key;

    const wr = this._computeWindowRect(gw, tankGh);
    this.windowRect = wr;
    this._buildTerrainTiles();

    this.staticCanvas.width = gw;
    this.staticCanvas.height = tankGh;
    const sctx = this.staticCtx;
    sctx.imageSmoothingEnabled = false;
    sctx.fillStyle = DEEP_SEA_BLUE;
    sctx.fillRect(0, 0, gw, tankGh);

    const grad = sctx.createRadialGradient(
      wr.x + wr.w * 0.5,
      wr.y + wr.h * 0.42,
      Math.min(wr.w, wr.h) * 0.18,
      wr.x + wr.w * 0.5,
      wr.y + wr.h * 0.5,
      Math.max(wr.w, wr.h) * 0.74
    );
    grad.addColorStop(0, 'rgba(32, 110, 182, 0.10)');
    grad.addColorStop(0.65, 'rgba(15, 56, 107, 0.0)');
    grad.addColorStop(1, 'rgba(5, 19, 41, 0.46)');
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, gw, tankGh);

    this.frameCanvas.width = gw;
    this.frameCanvas.height = tankGh;
    const fctx = this.frameCtx;
    fctx.imageSmoothingEnabled = false;
    fctx.clearRect(0, 0, gw, tankGh);

    const hullRand = seededRandom(gw * 7 + tankGh * 11 + 88);
    const rimOuter = 3.6;
    const rimBevel = 2.4;
    const rimInner = 1.0;

    for (let y = 0; y < tankGh; y++) {
      for (let x = 0; x < gw; x++) {
        const d = roundedRectSDF(x + 0.5, y + 0.5, wr.x, wr.y, wr.w, wr.h, wr.r);
        if (d <= -1.2) continue;
        if (d <= 0) {
          fctx.fillStyle = 'rgba(4, 15, 32, 0.68)';
          fctx.fillRect(x, y, 1, 1);
        } else if (d <= rimInner) {
          fctx.fillStyle = '#0e131b';
          fctx.fillRect(x, y, 1, 1);
        } else if (d <= rimBevel) {
          const litSide = (y < wr.y + wr.h * 0.5) || (x < wr.x + wr.w * 0.25);
          fctx.fillStyle = litSide ? '#566478' : '#2a3342';
          fctx.fillRect(x, y, 1, 1);
        } else if (d <= rimOuter) {
          fctx.fillStyle = '#384354';
          fctx.fillRect(x, y, 1, 1);
        } else if (d <= rimOuter + 1.2) {
          fctx.fillStyle = '#10141c';
          fctx.fillRect(x, y, 1, 1);
        } else {
          const seam = (x === Math.round(gw * 0.25) || x === Math.round(gw * 0.75));
          if (seam) {
            fctx.fillStyle = '#141821';
          } else {
            const n = hullRand();
            fctx.fillStyle = n > 0.88 ? '#232a36' : (n < 0.12 ? '#171c26' : '#1d232e');
          }
          fctx.fillRect(x, y, 1, 1);
        }
      }
    }

    const drawRivet = (rx, ry) => {
      const ix = Math.round(rx);
      const iy = Math.round(ry);
      if (ix < 1 || ix >= gw - 1 || iy < 1 || iy >= tankGh - 1) return;
      fctx.fillStyle = '#20180e';
      fctx.fillRect(ix, iy + 1, 1, 1);
      fctx.fillStyle = '#b89458';
      fctx.fillRect(ix, iy, 1, 1);
    };

    const topRivetY = wr.y - 2.6;
    const botRivetY = wr.y + wr.h + 2.2;
    const leftRivetX = wr.x - 2.6;
    const rightRivetX = wr.x + wr.w + 2.2;
    const stepX = Math.max(12, Math.round((wr.w - wr.r * 2) / Math.max(4, Math.floor((wr.w - wr.r * 2) / 16))));
    for (let x = wr.x + wr.r; x <= wr.x + wr.w - wr.r; x += stepX) {
      drawRivet(x, topRivetY);
      drawRivet(x, botRivetY);
    }
    const stepY = Math.max(10, Math.round((wr.h - wr.r * 2) / Math.max(2, Math.floor((wr.h - wr.r * 2) / 14))));
    for (let y = wr.y + wr.r; y <= wr.y + wr.h - wr.r; y += stepY) {
      drawRivet(leftRivetX, y);
      drawRivet(rightRivetX, y);
    }
    const crOff = wr.r * 0.28 + 1.8;
    drawRivet(wr.x + crOff - 2.5, wr.y + crOff - 2.5);
    drawRivet(wr.x + wr.w - crOff + 2.0, wr.y + crOff - 2.5);
    drawRivet(wr.x + crOff - 2.5, wr.y + wr.h - crOff + 2.0);
    drawRivet(wr.x + wr.w - crOff + 2.0, wr.y + wr.h - crOff + 2.0);

    fctx.fillStyle = '#12161f';
    fctx.fillRect(0, 0, gw, 1);
    fctx.fillStyle = '#2d3647';
    fctx.fillRect(0, 1, gw, 1);
  }

  _drawTiledStrip(ctx, tileCanvas, scrollX, destY, gw) {
    const offset = ((Math.floor(scrollX) % TERRAIN_TILE_W) + TERRAIN_TILE_W) % TERRAIN_TILE_W;
    for (let x = -offset; x < gw; x += TERRAIN_TILE_W) {
      ctx.drawImage(tileCanvas, x, destY);
    }
  }

  _renderSubmarineFrame() {
    const ctx = this.ctx;
    if (!ctx) return;
    const gw = this.canvas.width;
    const tankGh = Math.max(32, Math.min(this.canvas.height, Math.ceil(this.tankHeight / PIXEL_SIZE)));

    this._buildStaticSubmarineLayers(gw, tankGh);
    const wr = this.windowRect;

    if (!this.reducedMotion) {
      this.farScroll += SPEED_FAR_RIDGE;
      this.nearScroll += SPEED_NEAR_REEF;
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    ctx.drawImage(this.staticCanvas, 0, 0);

    const farY = wr.y + wr.h - this.farRidgeCanvas.height;
    this._drawTiledStrip(ctx, this.farRidgeCanvas, this.farScroll, farY, gw);

    ctx.fillStyle = '#092447';
    for (let i = 0; i < this.distantFish.length; i++) {
      const df = this.distantFish[i];
      if (!this.reducedMotion) {
        df.x += df.vx;
        if (df.vx > 0 && df.x > wr.x + wr.w + 10) df.x = wr.x - 10;
        if (df.vx < 0 && df.x < wr.x - 10) df.x = wr.x + wr.w + 10;
      }
      const dy = Math.round(df.y + Math.sin(this.tick * 0.08 + df.phase) * 0.8);
      const dx = Math.round(df.x);
      const flip = df.dir < 0;
      for (let r = 0; r < DISTANT_FISH_SHAPE.length; r++) {
        const line = DISTANT_FISH_SHAPE[r];
        for (let c = 0; c < line.length; c++) {
          if (line[c] === '.') continue;
          const px = flip ? dx + (line.length - 1 - c) : dx + c;
          ctx.fillRect(px, dy + r, 1, 1);
        }
      }
    }

    const nearY = wr.y + wr.h - this.nearReefCanvas.height;
    this._drawTiledStrip(ctx, this.nearReefCanvas, this.nearScroll, nearY, gw);

    const reefBase = wr.y + wr.h - 2;
    for (let i = 0; i < this.kelp.length; i++) {
      const k = this.kelp[i];
      if (!this.reducedMotion) {
        k.x -= SPEED_NEAR_REEF;
        if (k.x < wr.x - 10) k.x = wr.x + wr.w + 10;
      }
      const rootX = Math.round(k.x);
      for (let h = 0; h < k.height; h++) {
        const y = reefBase - h;
        if (y <= wr.y) break;
        const sway = Math.round(
          Math.sin(this.tick * k.speed + k.phase + h * 0.3) * (0.45 + h / 14) - h * 0.07
        );
        const x = rootX + sway;
        ctx.fillStyle = h % 3 === 0 ? k.tone[0] : k.tone[1];
        ctx.fillRect(x, y, 2, 1);
        if (h % 4 === 2 && h > 2) {
          ctx.fillStyle = k.tone[2];
          ctx.fillRect(x + (h % 8 === 2 ? -1 : 2), y, 1, 1);
        }
      }
    }

    for (let i = 0; i < this.plankton.length; i++) {
      const p = this.plankton[i];
      if (!this.reducedMotion) {
        p.x += p.vx;
        p.y += p.vy + Math.sin(this.tick * 0.09 + p.phase) * 0.03;
        if (p.x < wr.x - 2) p.x = wr.x + wr.w + 1;
        if (p.y < wr.y) p.y = wr.y + wr.h - 1;
        if (p.y >= wr.y + wr.h) p.y = wr.y;
      }
      const shimmer = 0.24 + 0.32 * (0.5 + 0.5 * Math.sin(this.tick * 0.14 + p.phase));
      ctx.fillStyle = p.bright
        ? 'rgba(170, 232, 255, ' + shimmer.toFixed(2) + ')'
        : 'rgba(110, 185, 235, ' + (shimmer * 0.68).toFixed(2) + ')';
      ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
    }

    for (let i = 0; i < this.fish.length; i++) {
      const f = this.fish[i];
      if (!this.reducedMotion) {
        f.x += f.vx;
        if (f.vx > 0 && f.x > wr.x + wr.w + 14) f.x = wr.x - 14;
        else if (f.vx <= 0 && f.x < wr.x - 14) f.x = wr.x + wr.w + 14;
        f.y = f.baseY + Math.sin(this.tick * 0.13 + f.bobPhase) * f.bobAmp;
      }
      const frameIdx = Math.floor((this.tick + f.frameOffset * 2) / 3) % f.sprite.frames.length;
      const rows = f.sprite.frames[frameIdx];
      const sprW = rows[0].length;
      const sprH = rows.length;
      const drawX = Math.round(f.x - sprW / 2);
      const drawY = Math.round(f.y - sprH / 2);
      const flip = f.dir < 0;

      for (let r = 0; r < sprH; r++) {
        const row = rows[r];
        for (let c = 0; c < sprW; c++) {
          const ch = row[c];
          if (ch === '.') continue;
          const color = f.sprite.palette[ch];
          if (!color) continue;
          const px = flip ? drawX + (sprW - 1 - c) : drawX + c;
          ctx.fillStyle = color;
          ctx.fillRect(px, drawY + r, 1, 1);
        }
      }
    }

    for (let i = 0; i < this.bubbles.length; i++) {
      const b = this.bubbles[i];
      if (!this.reducedMotion) {
        b.x += b.vx;
        b.y -= b.vy;
        if (b.y < wr.y || b.x < wr.x - 3) {
          b.y = wr.y + wr.h - 2;
          b.x = wr.x + 12 + ((b.x * 1.37 + 31 + this.tick) % Math.max(12, wr.w - 14));
        }
      }
      const bx = Math.round(b.x + Math.sin(this.tick * 0.18 + b.phase) * 0.6);
      const by = Math.round(b.y);
      ctx.fillStyle = 'rgba(195, 244, 255, 0.68)';
      ctx.fillRect(bx, by, b.size, b.size);
    }

    ctx.drawImage(this.frameCanvas, 0, 0);

    const dimAlpha = this.lighting ? Math.max(0, (1 - this.intensity) * 0.24) : 0.44;
    if (dimAlpha > 0.01) {
      ctx.fillStyle = 'rgba(4, 10, 22, ' + dimAlpha.toFixed(3) + ')';
      ctx.fillRect(0, 0, gw, tankGh);
    }
  }

  // ==========================================================================
  // 模式 2：赛博朋克（九龙/新东京像素霓虹夜城 + 绯红雾谷 + 高架像素电车 + WebGL2 Bloom）
  // ==========================================================================
  _drawPixelText(ctx, text, x, y, color, opts = {}) {
    const scale = opts.scale || 1;
    const vertical = !!opts.vertical;
    const gap = opts.gap ?? scale;
    ctx.fillStyle = color;
    let cx = Math.round(x);
    let cy = Math.round(y);
    for (let i = 0; i < text.length; i++) {
      const ch = text[i].toUpperCase();
      const glyph = PIXEL_FONT_3X5[ch];
      if (glyph) {
        for (let r = 0; r < glyph.length; r++) {
          const row = glyph[r];
          for (let c = 0; c < row.length; c++) {
            if (row[c] === "1") {
              ctx.fillRect(cx + c * scale, cy + r * scale, scale, scale);
            }
          }
        }
      }
      if (vertical) {
        cy += 5 * scale + gap;
      } else {
        cx += (glyph ? 3 * scale : 2 * scale) + gap;
      }
    }
  }

  _drawTiledRoof(ctx, x, y, w, h, roofDark, roofMid, tileHi) {
    const rx = Math.round(x);
    const ry = Math.round(y);
    const rw = Math.max(4, Math.round(w));
    const rh = Math.max(3, Math.round(h));
    for (let row = 0; row < rh; row++) {
      const indent = Math.max(0, Math.floor((rh - 1 - row) * 0.65));
      const lx = rx + indent;
      const lw = Math.max(2, rw - indent * 2);
      ctx.fillStyle = row === 0 ? tileHi : row < rh - 1 ? roofMid : roofDark;
      ctx.fillRect(lx, ry + row, lw, 1);
      if (row > 0 && row < rh - 1) {
        ctx.fillStyle = tileHi;
        for (let tx = lx + (row % 2); tx < lx + lw - 1; tx += 3) {
          ctx.fillRect(tx, ry + row, 1, 1);
        }
      }
    }
    // 屋檐下暗影线
    ctx.fillStyle = "#120912";
    ctx.fillRect(rx - 1, ry + rh, rw + 2, 1);
  }

  _drawPixelTreeCanopy(ctx, startX, baseY, width, height, dir, rand) {
    // 暗青黑剪影树冠，营造参考图左右两侧的电影感前景遮挡
    const cols = Math.max(6, Math.round(width));
    for (let i = 0; i < cols; i++) {
      const t = i / cols;
      const x = dir > 0 ? startX + i : startX - i;
      const arch = Math.pow(1 - t, 0.72);
      const puff = Math.sin(i * 0.42 + rand() * 0.6) * 2.4 + Math.cos(i * 0.19) * 2.2;
      const topY = Math.round(baseY - height * arch + puff);
      const botY = Math.round(baseY + height * 0.34 * arch - Math.sin(i * 0.35) * 2.0);
      if (botY <= topY) continue;
      ctx.fillStyle = "#061015";
      ctx.fillRect(x, topY, 1, botY - topY);
      // 树冠受霓虹微照的极细墨绿像素叶点
      ctx.fillStyle = "#10282c";
      ctx.fillRect(x, topY, 1, Math.min(2, botY - topY));
      if ((i + topY) % 3 === 0 && botY - topY > 3) {
        ctx.fillStyle = "#16383b";
        ctx.fillRect(x, topY + 1, 1, 1);
      }
      if (t > 0.55 && rand() > 0.55) {
        ctx.fillStyle = "#0a1c20";
        ctx.fillRect(x + dir, topY + Math.floor((botY - topY) * 0.4), 2, 1);
      }
    }
  }

  _computeCyberLayout(gw, gh) {
    const cx = Math.floor(gw * 0.5);
    const trackY = Math.max(36, Math.round(gh * 0.83));
    const bridgeH = Math.max(5, Math.min(9, Math.round(gh * 0.065)));
    const waterY = Math.min(gh - 2, trackY + bridgeH);
    const coreW = Math.max(168, Math.min(gw, Math.round(Math.max(gh * 1.95, 220))));
    const leftBlockEnd = cx - Math.round(coreW * 0.10);
    const rightBlockStart = cx + Math.round(coreW * 0.14);

    // 左中标志性绯红 MOON LIGHT 大广告牌（随视口高度自适应，绝不截断）
    const bbW = Math.max(30, Math.min(52, Math.round(gh * 0.34)));
    const bbH = Math.max(24, Math.min(54, Math.round(gh * 0.36)));
    const bbX = Math.max(4, leftBlockEnd - bbW - Math.round(coreW * 0.04));
    const bbY = Math.max(3, Math.round(gh * 0.045));

    return {
      gw,
      gh,
      cx,
      coreW,
      trackY,
      bridgeH,
      waterY,
      leftBlockEnd,
      rightBlockStart,
      billboard: { x: bbX, y: bbY, w: bbW, h: bbH },
    };
  }

  _initCyberEntities(w, h) {
    const gw = Math.max(120, Math.ceil(w / CYBER_PIXEL_SIZE));
    const gh = Math.max(48, Math.ceil(h / CYBER_PIXEL_SIZE));
    const key = "cyber-px-v1:" + gw + "x" + gh;
    if (this.cyberEntityKey === key && this.cyberLayout) return;
    this.cyberEntityKey = key;
    this.cyberStaticKey = "";

    const layout = this._computeCyberLayout(gw, gh);
    this.cyberLayout = layout;
    const rand = seededRandom(gw * 41 + gh * 23 + 207708);

    // 1. 高架像素电车（双节/三节车厢匀速巡航）
    const carW = Math.max(36, Math.min(54, Math.round(gh * 0.42)));
    this.cyberTrain = {
      x: Math.round(gw * 0.42),
      speed: 0.42,
      carW,
      carH: Math.max(9, Math.min(14, Math.round(gh * 0.115))),
      cars: 2,
    };

    // 2. 缓慢明灭的高楼窗灯
    this.cyberBlinkWindows = [];
    const winCount = Math.max(14, Math.min(34, Math.floor(gw / 14)));
    for (let i = 0; i < winCount; i++) {
      const wx = Math.floor(rand() * (gw - 6)) + 3;
      const wy = Math.floor(rand() * Math.max(12, layout.trackY - 12)) + 4;
      this.cyberBlinkWindows.push({
        x: wx,
        y: wy,
        w: rand() > 0.6 ? 2 : 1,
        h: 1,
        color: rand() > 0.45 ? "#ffe375" : rand() > 0.45 ? "#7cf5ff" : "#ff637c",
        phase: rand() * Math.PI * 2,
        speed: 0.04 + rand() * 0.06,
      });
    }

    // 3. 远景峡谷飘浮微光穿梭点（极克制的远空车流）
    this.cyberFloaters = [];
    for (let i = 0; i < 6; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      this.cyberFloaters.push({
        x: rand() * gw,
        y: Math.round(layout.trackY * (0.18 + rand() * 0.50)),
        vx: dir * (0.18 + rand() * 0.28),
        color: dir > 0 ? "#ff4e6a" : "#68f2ff",
      });
    }
  }

  _buildStaticCyberLayers(gw, gh) {
    const key = "cyber-px-static:" + gw + "x" + gh;
    if (this.cyberStaticKey === key) return;
    this.cyberStaticKey = key;

    const layout = this.cyberLayout || this._computeCyberLayout(gw, gh);
    this.cyberLayout = layout;
    const { cx, coreW, trackY, bridgeH, waterY, leftBlockEnd, rightBlockStart, billboard } = layout;
    const rand = seededRandom(gw * 19 + gh * 37 + 9982015);

    this.cyberStaticCanvas.width = gw;
    this.cyberStaticCanvas.height = gh;
    const ctx = this.cyberStaticCtx;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, gw, gh);

    // 1. 夜空与标志性深绯红城市雾谷基底
    const sky = ctx.createLinearGradient(0, 0, 0, trackY);
    sky.addColorStop(0, "#05070e");
    sky.addColorStop(0.32, "#130b19");
    sky.addColorStop(0.66, "#4d1227");
    sky.addColorStop(1, "#981e3b");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, gw, trackY);

    // 中央峡谷炽热绯红雾晕（核心氛围锚点）
    const canyonGrad = ctx.createRadialGradient(
      cx + coreW * 0.02,
      trackY * 0.66,
      4,
      cx + coreW * 0.02,
      trackY * 0.62,
      Math.max(coreW * 0.56, gh * 0.72),
    );
    canyonGrad.addColorStop(0, "rgba(255, 58, 92, 0.72)");
    canyonGrad.addColorStop(0.42, "rgba(182, 28, 62, 0.36)");
    canyonGrad.addColorStop(1, "rgba(10, 12, 22, 0)");
    ctx.fillStyle = canyonGrad;
    ctx.fillRect(0, 0, gw, trackY);

    // 2. 全宽远景高密度暗色摩天楼群（宽屏自动向左右无缝铺满）
    const farStep = 14;
    for (let bx = -4; bx < gw + 4; bx += farStep) {
      const distCenter = Math.abs(bx - cx) / Math.max(40, coreW * 0.5);
      const bw = farStep - 2 + Math.floor(rand() * 5);
      const isCanyon = distCenter < 0.22;
      const bh = isCanyon
        ? Math.round(trackY * (0.48 + rand() * 0.44))
        : Math.round(trackY * (0.62 + rand() * 0.36));
      const by = trackY - bh;
      ctx.fillStyle = isCanyon ? "#1d0c19" : distCenter > 1.0 ? "#090d18" : "#0e1220";
      ctx.fillRect(bx, by, bw, bh);

      // 远景楼体竖排点阵窗灯（原图极具特色的细密橙粉/暖黄微光列）
      const cols = Math.max(1, Math.floor((bw - 3) / 3));
      for (let c = 0; c < cols; c++) {
        if (rand() < 0.32) continue;
        const wx = bx + 2 + c * 3;
        for (let wy = by + 3; wy < trackY - 5; wy += 3) {
          if (rand() < 0.58) continue;
          const warmPick = rand();
          ctx.fillStyle = isCanyon
            ? warmPick > 0.45 ? "#ff7a68" : "#ffcf6e"
            : warmPick > 0.65 ? "#ffe57a" : warmPick > 0.35 ? "#63d8e8" : "#c85b6a";
          ctx.fillRect(wx, wy, rand() > 0.55 ? 2 : 1, 1);
        }
      }
    }

    // 3. 中央绯红峡谷核心高层与悬吊霓虹招牌（绿/青/粉红/橙）
    const alleyLeft = leftBlockEnd;
    const alleyRight = rightBlockStart;
    const alleyMid = Math.round((alleyLeft + alleyRight) * 0.5);
    // 中央深绯红纵深楼影
    ctx.fillStyle = "#5c142a";
    ctx.fillRect(alleyMid - 12, Math.round(trackY * 0.36), 14, Math.round(trackY * 0.64));
    ctx.fillStyle = "#7a1935";
    ctx.fillRect(alleyMid + 4, Math.round(trackY * 0.44), 12, Math.round(trackY * 0.56));
    for (let wy = Math.round(trackY * 0.40); wy < trackY - 4; wy += 3) {
      ctx.fillStyle = wy % 6 === 0 ? "#ffd472" : "#ff6b7c";
      ctx.fillRect(alleyMid - 9, wy, 2, 1);
      ctx.fillRect(alleyMid - 5, wy, 1, 1);
      ctx.fillRect(alleyMid + 7, wy + 1, 2, 1);
    }

    // 峡谷招牌 1：亮红竖排灯牌（靠近广告牌右侧）
    const redSignX = billboard.x + billboard.w + 3;
    const redSignY = billboard.y + Math.round(billboard.h * 0.58);
    ctx.fillStyle = "#ff3858";
    ctx.fillRect(redSignX, redSignY, 5, Math.min(18, Math.round(gh * 0.14)));
    ctx.fillStyle = "#fff1f5";
    for (let sy = redSignY + 2; sy < redSignY + Math.min(16, Math.round(gh * 0.12)); sy += 3) {
      ctx.fillRect(redSignX + 2, sy, 1, 2);
    }

    // 峡谷招牌 2：圆角荧光绿店铺灯箱
    const grnSignX = alleyMid - 7;
    const grnSignY = Math.round(trackY * 0.50);
    ctx.fillStyle = "#3bf58a";
    ctx.fillRect(grnSignX + 1, grnSignY, 9, 8);
    ctx.fillRect(grnSignX, grnSignY + 1, 11, 6);
    ctx.fillStyle = "#0b2e1e";
    ctx.fillRect(grnSignX + 3, grnSignY + 2, 5, 2);
    ctx.fillRect(grnSignX + 2, grnSignY + 5, 7, 1);

    // 峡谷招牌 3：青色霓虹框灯箱（右峡谷中下）
    const cySignX = alleyRight - 7;
    const cySignY = Math.round(trackY * 0.62);
    ctx.fillStyle = "#36f2ff";
    ctx.fillRect(cySignX, cySignY, 6, 13);
    ctx.fillStyle = "#0c2233";
    ctx.fillRect(cySignX + 1, cySignY + 1, 4, 11);
    ctx.fillStyle = "#9ef8ff";
    ctx.fillRect(cySignX + 2, cySignY + 3, 2, 7);

    // 4. 左中主街区：密集九龙公寓 + 空调外机 + 赤红瓦片飞檐 + 暖黄格子窗
    const leftBodyX = Math.max(0, billboard.x - Math.round(coreW * 0.24));
    const leftBodyW = Math.max(36, leftBlockEnd - leftBodyX);
    const leftUpperY = billboard.y + Math.round(billboard.h * 0.72);

    // 左侧外延辅助楼群（宽屏铺满左翼）
    for (let wx = leftBodyX - 28; wx > -28; wx -= 24) {
      const bTop = Math.round(trackY * (0.14 + rand() * 0.34));
      ctx.fillStyle = "#111726";
      ctx.fillRect(wx, bTop, 22, trackY - bTop);
      this._drawTiledRoof(ctx, wx - 1, bTop - 3, 24, 4, "#40141c", "#7c262b", "#d6634d");
      for (let ry = bTop + 5; ry < trackY - 12; ry += 8) {
        for (let cx2 = wx + 3; cx2 < wx + 18; cx2 += 6) {
          if (rand() < 0.42) continue;
          ctx.fillStyle = rand() > 0.3 ? "#ffd258" : "#6df2e6";
          ctx.fillRect(cx2, ry, 4, 4);
          ctx.fillStyle = "#261a18";
          ctx.fillRect(cx2 + 2, ry, 1, 4);
        }
      }
    }

    // 主左楼暗蓝灰立面
    ctx.fillStyle = "#141a2b";
    ctx.fillRect(leftBodyX, leftUpperY, leftBodyW, trackY - leftUpperY);
    ctx.fillStyle = "#1c2438";
    ctx.fillRect(leftBodyX, leftUpperY, Math.round(leftBodyW * 0.56), trackY - leftUpperY);

    // 左楼标志性双层赤红瓦片飞檐
    const eaveY1 = Math.round(trackY * 0.51);
    this._drawTiledRoof(ctx, leftBodyX - 2, eaveY1, leftBodyW + 5, 5, "#42141c", "#8c2b2f", "#e87858");

    // 飞檐上方暖黄公寓窗 + 灰色像素空调外机
    for (let wy = leftUpperY + 4; wy < eaveY1 - 6; wy += 8) {
      for (let wx = leftBodyX + 4; wx < leftBlockEnd - 8; wx += 9) {
        const lit = rand() > 0.32;
        ctx.fillStyle = lit ? "#ffce54" : "#0b0f1a";
        ctx.fillRect(wx, wy, 5, 5);
        ctx.fillStyle = "#182032";
        ctx.fillRect(wx + 2, wy, 1, 5);
        ctx.fillRect(wx, wy + 2, 5, 1);
        if (rand() > 0.45) {
          // 空调外机小方块 + 散热圆扇
          ctx.fillStyle = "#525e74";
          ctx.fillRect(wx + 5, wy + 2, 3, 3);
          ctx.fillStyle = "#232a3a";
          ctx.fillRect(wx + 6, wy + 3, 1, 1);
        }
      }
    }

    // 飞檐下方：暗红铁栏杆走廊 + 暖黄大四格亮窗群（原图左下方经典结构）
    const midWinY = Math.round(trackY * 0.67);
    ctx.fillStyle = "#2a121d";
    ctx.fillRect(leftBodyX + 2, eaveY1 + 6, leftBodyW - 4, Math.max(6, midWinY - eaveY1 - 8));
    // 青白冷光阳台夹层
    ctx.fillStyle = "#7cf8e2";
    ctx.fillRect(leftBodyX + Math.round(leftBodyW * 0.25), eaveY1 + 7, Math.round(leftBodyW * 0.36), 4);
    // 暖黄四连大窗
    const bigWinH = Math.max(7, Math.min(11, trackY - midWinY - 12));
    for (let wx = leftBodyX + 6; wx < leftBlockEnd - 10; wx += 10) {
      ctx.fillStyle = "#ffda66";
      ctx.fillRect(wx, midWinY, 7, bigWinH);
      ctx.fillStyle = "#2a1f1b";
      ctx.fillRect(wx + 3, midWinY, 1, bigWinH);
      ctx.fillRect(wx, midWinY + Math.floor(bigWinH * 0.5), 7, 1);
      // 窗下小空调外机
      ctx.fillStyle = "#59667a";
      ctx.fillRect(wx + 1, midWinY + bigWinH + 1, 4, 3);
    }

    // 左下贴近月台的亮青绿小铺门面与暖黄入口灯
    const shopY = Math.max(midWinY + bigWinH + 5, trackY - 11);
    ctx.fillStyle = "#0e1522";
    ctx.fillRect(leftBodyX, shopY, leftBodyW, trackY - shopY);
    ctx.fillStyle = "#88ffe8";
    ctx.fillRect(leftBodyX + 4, shopY + 2, Math.round(leftBodyW * 0.35), Math.max(4, trackY - shopY - 3));
    ctx.fillStyle = "#48f278";
    ctx.fillRect(leftBodyX + Math.round(leftBodyW * 0.44), shopY + 1, 10, 2);
    ctx.fillStyle = "#ffe078";
    ctx.fillRect(leftBodyX + Math.round(leftBodyW * 0.46), shopY + 4, 8, Math.max(3, trackY - shopY - 5));

    // 5. 左中标志性绯红 MOON LIGHT 大广告牌（静态底层框 + 剪影 + 像素字 + 竖排 FREE）
    ctx.fillStyle = "#1c0a14";
    ctx.fillRect(billboard.x - 2, billboard.y - 2, billboard.w + 4, billboard.h + 4);
    ctx.fillStyle = "#e82c4c";
    ctx.fillRect(billboard.x, billboard.y, billboard.w, billboard.h);
    for (let sy = billboard.y; sy < billboard.y + billboard.h; sy += 2) {
      ctx.fillStyle = "#c91e3e";
      ctx.fillRect(billboard.x, sy, billboard.w, 1);
    }
    // 暗色高挑剪影（按广告牌高度等比缩放）
    const silRows = BILLBOARD_SILHOUETTE.length;
    const silCols = BILLBOARD_SILHOUETTE[0].length;
    const silScaleX = (billboard.w * 0.68) / silCols;
    const silScaleY = (billboard.h * 0.88) / silRows;
    const silOx = billboard.x + Math.round(billboard.w * 0.16);
    const silOy = billboard.y + Math.round(billboard.h * 0.08);
    ctx.fillStyle = "#1e0a16";
    for (let r = 0; r < silRows; r++) {
      const line = BILLBOARD_SILHOUETTE[r];
      for (let c = 0; c < silCols; c++) {
        if (line[c] === "1") {
          ctx.fillRect(
            Math.round(silOx + c * silScaleX),
            Math.round(silOy + r * silScaleY),
            Math.max(1, Math.ceil(silScaleX)),
            Math.max(1, Math.ceil(silScaleY)),
          );
        }
      }
    }
    // 广告牌像素文字 MOON / LIGHT
    const txtY = billboard.y + Math.round(billboard.h * 0.34);
    this._drawPixelText(ctx, "MOON", billboard.x + Math.round(billboard.w * 0.28), txtY, "#f6fbff", { scale: 1, gap: 1 });
    this._drawPixelText(ctx, "LIGHT", billboard.x + Math.round(billboard.w * 0.22), txtY + 7, "#f6fbff", { scale: 1, gap: 1 });
    // 广告牌左缘竖排青色 FREE 灯箱
    const freeX = billboard.x + 1;
    const freeY = billboard.y + Math.round(billboard.h * 0.44);
    const freeH = Math.min(26, billboard.h - (freeY - billboard.y) - 2);
    if (freeH >= 16) {
      ctx.fillStyle = "#0d2e3a";
      ctx.fillRect(freeX, freeY, 7, freeH);
      ctx.fillStyle = "#48f8e8";
      ctx.fillRect(freeX, freeY, 7, 1);
      ctx.fillRect(freeX, freeY + freeH - 1, 7, 1);
      this._drawPixelText(ctx, "FREE", freeX + 2, freeY + 2, "#60fff0", { scale: 1, vertical: true, gap: 1 });
    }
    // 广告牌顶边霓虹青管与左侧条状霓虹
    ctx.fillStyle = "#52f4ff";
    ctx.fillRect(billboard.x - 14, billboard.y + 6, 14, 2);
    ctx.fillStyle = "#ffcb57";
    ctx.fillRect(billboard.x - 18, billboard.y + 15, 16, 3);

    // 6. 右侧街区：HOTEL 高楼 + 红瓦骑楼 + 便利店 + 复古拱窗咖啡馆 + 外延楼群
    const rightBodyW = Math.max(42, Math.round(coreW * 0.34));
    const rightTowerTop = Math.max(2, Math.round(gh * 0.04));
    // 右上高耸暗蓝灰摩天楼
    ctx.fillStyle = "#0e1524";
    ctx.fillRect(rightBlockStart + 4, rightTowerTop, rightBodyW, trackY - rightTowerTop);
    // 标志性竖排亮绿 HOTEL 霓虹字
    if (gh >= 64) {
      this._drawPixelText(ctx, "HOTEL", rightBlockStart + 10, rightTowerTop + 6, "#58ff7a", {
        scale: 1,
        vertical: true,
        gap: 1,
      });
    }
    // HOTEL 右下方青色横排电子招牌
    const rCyanY = Math.round(trackY * 0.34);
    ctx.fillStyle = "#0c2236";
    ctx.fillRect(rightBlockStart + 8, rCyanY, 26, 8);
    this._drawPixelText(ctx, "BOMB99", rightBlockStart + 10, rCyanY + 2, "#46e8ff", { scale: 1, gap: 1 });
    ctx.fillStyle = "#ff4e58";
    ctx.fillRect(rightBlockStart + 6, rCyanY - 4, 16, 2);

    // 右侧红瓦飞檐 + 复古便利店与咖啡馆骑楼
    const rEaveY = Math.round(trackY * 0.45);
    ctx.fillStyle = "#191c2b";
    ctx.fillRect(rightBlockStart, rEaveY + 3, rightBodyW + 10, trackY - (rEaveY + 3));
    this._drawTiledRoof(ctx, rightBlockStart - 3, rEaveY, rightBodyW + 14, 5, "#42131b", "#8a292e", "#e57555");

    // 便利店顶上三色标志条纹（绿/橙/红）+ 明亮青白冷光玻璃窗
    const convY = Math.round(trackY * 0.59);
    const convX = rightBlockStart + 6;
    const convW = Math.min(28, rightBodyW - 10);
    ctx.fillStyle = "#42e876";
    ctx.fillRect(convX, convY, convW, 1);
    ctx.fillStyle = "#ff9638";
    ctx.fillRect(convX, convY + 1, convW, 1);
    ctx.fillStyle = "#ff3e56";
    ctx.fillRect(convX, convY + 2, convW, 1);
    ctx.fillStyle = "#b8fff0";
    ctx.fillRect(convX + 1, convY + 4, convW - 2, 7);
    ctx.fillStyle = "#22343c";
    ctx.fillRect(convX + Math.round(convW * 0.45), convY + 4, 1, 7);

    // 二楼复古拱窗咖啡馆（青绿窗格）
    const cafeY = Math.min(trackY - 12, convY + 13);
    ctx.fillStyle = "#231926";
    ctx.fillRect(rightBlockStart + 2, cafeY, rightBodyW + 4, trackY - cafeY);
    for (let ax = rightBlockStart + 6; ax < rightBlockStart + rightBodyW - 6; ax += 9) {
      ctx.fillStyle = "#6cf5df";
      ctx.fillRect(ax + 1, cafeY + 2, 5, 7);
      ctx.fillRect(ax, cafeY + 3, 7, 6);
      ctx.fillStyle = "#1b2832";
      ctx.fillRect(ax + 3, cafeY + 2, 1, 7);
      ctx.fillRect(ax, cafeY + 6, 7, 1);
    }

    // 右翼外延建筑（宽屏自然铺满右侧）
    for (let wx = rightBlockStart + rightBodyW + 8; wx < gw + 12; wx += 24) {
      const bTop = Math.round(trackY * (0.12 + rand() * 0.36));
      ctx.fillStyle = "#101625";
      ctx.fillRect(wx, bTop, 22, trackY - bTop);
      this._drawTiledRoof(ctx, wx - 1, bTop - 3, 24, 4, "#3e131b", "#7a252a", "#d2624c");
      for (let ry = bTop + 5; ry < trackY - 10; ry += 7) {
        for (let cx2 = wx + 3; cx2 < wx + 18; cx2 += 6) {
          if (rand() < 0.45) continue;
          ctx.fillStyle = rand() > 0.35 ? "#ffce54" : "#60e8e0";
          ctx.fillRect(cx2, ry, 4, 4);
        }
      }
    }

    // 7. 左右前景暗墨绿树冠剪影（营造参考图经典的画框层次）
    this._drawPixelTreeCanopy(ctx, 0, Math.round(trackY * 0.56), Math.round(coreW * 0.24), Math.round(gh * 0.16), 1, rand);
    this._drawPixelTreeCanopy(ctx, gw - 1, Math.round(trackY * 0.52), Math.round(coreW * 0.26), Math.round(gh * 0.14), -1, rand);

    // 8. 全宽底部高架铁道桥 + 钢桁架 + 桥下暗水霓虹倒影
    // 桥面暗钢梁
    ctx.fillStyle = "#1a1e2a";
    ctx.fillRect(0, trackY, gw, bridgeH);
    ctx.fillStyle = "#3c455c";
    ctx.fillRect(0, trackY, gw, 1);
    ctx.fillStyle = "#2b3244";
    ctx.fillRect(0, trackY + 2, gw, 1);
    ctx.fillStyle = "#0e111a";
    ctx.fillRect(0, trackY + bridgeH - 1, gw, 1);

    // 桥下暗渊与霓虹倒影基底
    const waterH = Math.max(2, gh - waterY);
    const waterGrad = ctx.createLinearGradient(0, waterY, 0, gh);
    waterGrad.addColorStop(0, "#120a14");
    waterGrad.addColorStop(1, "#070911");
    ctx.fillStyle = waterGrad;
    ctx.fillRect(0, waterY, gw, waterH);

    // 桥下钢桥墩与交叉斜撑桁架
    const pierSpan = 34;
    for (let px = 14; px < gw; px += pierSpan) {
      ctx.fillStyle = "#121622";
      ctx.fillRect(px, waterY, 4, waterH);
      ctx.fillStyle = "#1d2233";
      ctx.fillRect(px + 1, waterY, 1, waterH);
    }

    // 桥下垂直破碎霓虹光柱倒影（绯红、暖黄、青蓝）
    for (let rx = 3; rx < gw - 3; rx += 5) {
      if (rand() < 0.35) continue;
      const nearCenter = Math.abs(rx - cx) < coreW * 0.24;
      const col = nearCenter
        ? rand() > 0.35 ? "#a82442" : "#e8a848"
        : rand() > 0.55 ? "#3898aa" : "#782438";
      ctx.fillStyle = col;
      for (let ry = waterY + 1; ry < gh; ry += 2) {
        if (rand() > 0.38) ctx.fillRect(rx, ry, rand() > 0.6 ? 2 : 1, 1);
      }
    }
  }

  _drawPixelTrain(ctx, layout) {
    const tr = this.cyberTrain;
    const { gw, trackY, waterY, gh } = layout;
    const totalW = tr.cars * (tr.carW + 2);
    if (!this.reducedMotion) {
      tr.x -= tr.speed;
      if (tr.x + totalW < -24) {
        tr.x = gw + 18;
      }
    }

    const headX = Math.round(tr.x);
    const bodyY = trackY - tr.carH;

    // 1. 电车前方扫过铁轨的暖黄车头探照灯光晕
    const beamW = 28;
    const beamGrad = ctx.createLinearGradient(headX, trackY - 3, headX - beamW, trackY - 1);
    beamGrad.addColorStop(0, "rgba(255, 232, 128, 0.82)");
    beamGrad.addColorStop(0.45, "rgba(255, 192, 72, 0.36)");
    beamGrad.addColorStop(1, "rgba(255, 168, 48, 0)");
    ctx.fillStyle = beamGrad;
    ctx.fillRect(headX - beamW, trackY - 5, beamW, 6);

    // 2. 逐节绘制像素车厢（深灰车体 + 红棕腰线 + 亮青蓝斜反光车窗）
    for (let c = 0; c < tr.cars; c++) {
      const cx = headX + c * (tr.carW + 2);
      if (cx > gw + 6 || cx + tr.carW < -6) continue;

      // 车厢主体与圆角车顶
      ctx.fillStyle = "#222938";
      ctx.fillRect(cx, bodyY + 1, tr.carW, tr.carH - 1);
      ctx.fillStyle = "#364054";
      ctx.fillRect(cx + 1, bodyY, tr.carW - 2, 1);
      // 复古铁锈红车身饰条
      ctx.fillStyle = "#94483a";
      ctx.fillRect(cx, bodyY + tr.carH - 3, tr.carW, 1);
      // 车底阴影与转向架车轮
      ctx.fillStyle = "#0e111a";
      ctx.fillRect(cx + 1, trackY - 1, tr.carW - 2, 1);

      // 明亮青蓝车窗阵列（带白色斜光反射线）
      const winH = Math.max(3, tr.carH - 6);
      const winY = bodyY + 2;
      for (let wx = cx + 3; wx < cx + tr.carW - 5; wx += 8) {
        const ww = Math.min(6, cx + tr.carW - 3 - wx);
        if (ww < 3) break;
        ctx.fillStyle = "#48d8f0";
        ctx.fillRect(wx, winY, ww, winH);
        ctx.fillStyle = "#a8fbff";
        ctx.fillRect(wx + 1, winY, Math.max(1, ww - 3), 1);
        ctx.fillRect(wx, winY + 1, 1, Math.max(1, winH - 2));
      }

      // 车头灯（首节左端）与车尾红灯（末节右端）
      if (c === 0) {
        ctx.fillStyle = "#fff6b8";
        ctx.fillRect(cx, trackY - 4, 2, 2);
      }
      if (c === tr.cars - 1) {
        ctx.fillStyle = "#ff2e48";
        ctx.fillRect(cx + tr.carW - 1, trackY - 4, 1, 2);
      }

      // 车厢青光在水面的微弱同步倒影
      if (gh > waterY + 2) {
        ctx.fillStyle = "rgba(86, 224, 245, 0.26)";
        ctx.fillRect(cx + 4, waterY + 1, tr.carW - 8, Math.min(4, gh - waterY - 1));
      }
    }
  }

  _renderCyberpunkFrame() {
    const ctx = this.ctx;
    if (!ctx) return;
    const w = this.width;
    const viewH = Math.max(96, Math.min(this.height, this.tankHeight));
    const gw = Math.max(120, Math.ceil(w / CYBER_PIXEL_SIZE));
    const gh = Math.max(48, Math.ceil(viewH / CYBER_PIXEL_SIZE));

    this._initCyberEntities(w, viewH);
    this._buildStaticCyberLayers(gw, gh);
    const layout = this.cyberLayout;

    // 在虚拟像素缓冲中合成静景 + 霓虹微闪 + 移动电车
    if (this.cyberCompositeCanvas.width !== gw || this.cyberCompositeCanvas.height !== gh) {
      this.cyberCompositeCanvas.width = gw;
      this.cyberCompositeCanvas.height = gh;
    }
    const pctx = this.cyberCompositeCtx;
    pctx.imageSmoothingEnabled = false;
    pctx.clearRect(0, 0, gw, gh);
    pctx.drawImage(this.cyberStaticCanvas, 0, 0);

    const t = this.tick;
    // 1. MOON LIGHT 大屏缓慢向下滚动的亮绯红扫描亮线 + 偶发极轻电流微闪
    const bb = layout.billboard;
    const scanOff = this.reducedMotion ? 4 : Math.floor((t * 0.55) % Math.max(4, bb.h));
    pctx.fillStyle = "rgba(255, 168, 186, 0.22)";
    pctx.fillRect(bb.x, bb.y + scanOff, bb.w, 2);
    if (!this.reducedMotion && Math.sin(t * 2.3) > 0.97) {
      pctx.fillStyle = "rgba(255, 255, 255, 0.14)";
      pctx.fillRect(bb.x, bb.y, bb.w, bb.h);
    }

    // 2. 缓慢明灭的高楼窗灯
    for (let i = 0; i < this.cyberBlinkWindows.length; i++) {
      const bw = this.cyberBlinkWindows[i];
      if (Math.sin(t * bw.speed + bw.phase) > 0.25) {
        pctx.fillStyle = bw.color;
        pctx.fillRect(bw.x, bw.y, bw.w, bw.h);
      }
    }

    // 3. 远空缓慢穿行的悬浮微光点
    for (let i = 0; i < this.cyberFloaters.length; i++) {
      const fl = this.cyberFloaters[i];
      if (!this.reducedMotion) {
        fl.x += fl.vx;
        if (fl.x > gw + 4) fl.x = -3;
        if (fl.x < -4) fl.x = gw + 3;
      }
      pctx.fillStyle = fl.color;
      pctx.fillRect(Math.round(fl.x), fl.y, 2, 1);
    }

    // 4. 高架桥像素电车与车头暖光
    this._drawPixelTrain(pctx, layout);

    // 5. 高架桥面周期呼吸的红色轨道信号灯
    const sigPulse = 0.55 + 0.45 * Math.sin(t * 0.16);
    pctx.fillStyle = sigPulse > 0.65 ? "#ff304c" : "#881628";
    for (let sx = 22; sx < gw - 12; sx += 58) {
      pctx.fillRect(sx, layout.trackY + 2, 2, 2);
    }

    // 6. 交由全局单例 WebGL2 渲染器执行 NEAREST 锐利像素放大 + 阈值霓虹 Bloom + 暗水微涟漪
    const lightFactor = this.lighting ? 0.78 + 0.22 * this.intensity : 0.66;
    const timeSec = this.reducedMotion ? 0 : t * (CYBER_PIXEL_INTERVAL_MS / 1000);
    const waterLine = layout.waterY / Math.max(1, gh);

    ctx.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);
    const glOk = getBackgroundShader().renderCyberPixel(
      ctx,
      this.cyberCompositeCanvas,
      w,
      viewH,
      this.ratio,
      { time: timeSec, light: lightFactor, waterLine },
    );
    if (!glOk) {
      // 纯 2D 自动降级：保持绝对锐利像素放大与克制环境联动
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.cyberCompositeCanvas, 0, 0, w, viewH);
      if (lightFactor < 0.98) {
        ctx.fillStyle = "rgba(6, 8, 16, " + ((1 - lightFactor) * 0.34).toFixed(3) + ")";
        ctx.fillRect(0, 0, w, viewH);
      }
    }
  }

  // ==========================================================================
  // 模式 3：艾尔登法环（第一版静谧墨绿氛围 + WebGL2 湍流火焰法环 + 废墟剪影与小骑士）
  // ==========================================================================
  _computeEldenRingGeo(w, h) {
    const cx = w * 0.5;
    const groundY = h - Math.max(4, h * 0.045);
    const knightH = Math.max(22, Math.min(54, h * 0.23));
    const maxRByH = (h - knightH - 18) / 2.55;
    const r = Math.max(18, Math.min(maxRByH, w * 0.155, 96));
    const minCy = r * 1.42 + 6;
    const maxCy = Math.max(minCy, groundY - knightH - r * 0.90);
    const cy = Math.max(minCy, Math.min(maxCy, h * 0.45));
    return { cx, cy, r, groundY, knightH };
  }

  _initEldenEntities(w, h) {
    const key = "webgl-v1:" + w + "x" + h;
    if (this.eldenEntityKey === key && this.eldenEmbers.length) return;
    this.eldenEntityKey = key;
    const rand = seededRandom(w * 43 + h * 19 + 20260225);
    const geo = this._computeEldenRingGeo(w, h);
    this.eldenRingGeo = geo;

    this.eldenEmbers = [];
    const emberCount = Math.max(30, Math.min(72, Math.floor(w / 13)));
    for (let i = 0; i < emberCount; i++) {
      const near = i % 3 === 0;
      const aroundRing = i % 2 === 0;
      const x = aroundRing
        ? geo.cx + (rand() - 0.5) * Math.min(w * 0.84, geo.r * 5.0)
        : rand() * w;
      this.eldenEmbers.push({
        x,
        y: rand() * h,
        size: near ? 1.25 + rand() * 1.25 : 0.7 + rand() * 0.75,
        vy: -(near ? 0.36 + rand() * 0.36 : 0.15 + rand() * 0.20),
        vx: (rand() - 0.5) * (near ? 0.24 : 0.12),
        alpha: near ? 0.40 + rand() * 0.42 : 0.16 + rand() * 0.22,
        phase: rand() * Math.PI * 2,
        speed: 0.05 + rand() * 0.08,
        tone:
          rand() > 0.35
            ? "rgba(255, 214, 38, "
            : rand() > 0.45
              ? "rgba(255, 178, 16, "
              : "rgba(255, 242, 138, ",
      });
    }

    this.eldenSparks = [];
    for (let i = 0; i < 22; i++) {
      this.eldenSparks.push({
        circleIdx: i % 4,
        angle: rand() * Math.PI * 2,
        life: rand(),
        speed: 0.014 + rand() * 0.022,
        driftX: (rand() - 0.5) * 0.42,
        driftY: -(0.24 + rand() * 0.38),
        size: 0.85 + rand() * 1.05,
      });
    }
  }

  // 仅当设备不支持 WebGL2 时的自动降级静景烘焙（保持第一版静谧质感）
  _buildStaticEldenFallback(w, h, geo) {
    const key = "elden-fb:" + w + "x" + h + "@" + this.ratio;
    if (this.eldenStaticKey === key) return;
    this.eldenStaticKey = key;

    const pw = Math.max(1, Math.round(w * this.ratio));
    const ph = Math.max(1, Math.round(h * this.ratio));
    this.eldenStaticCanvas.width = pw;
    this.eldenStaticCanvas.height = ph;
    const ctx = this.eldenStaticCtx;
    ctx.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const { cx, cy, r } = geo;
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#020b0d");
    sky.addColorStop(0.38, "#061d21");
    sky.addColorStop(0.76, "#0c2e31");
    sky.addColorStop(1, "#040d0e");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    const backGlow = ctx.createRadialGradient(cx, cy + r * 0.1, r * 0.1, cx, cy + r * 0.15, Math.max(w * 0.36, r * 3.2));
    backGlow.addColorStop(0, "rgba(255, 188, 68, 0.30)");
    backGlow.addColorStop(0.32, "rgba(220, 122, 28, 0.14)");
    backGlow.addColorStop(1, "rgba(6, 28, 32, 0)");
    ctx.fillStyle = backGlow;
    ctx.fillRect(0, 0, w, h);

    const drawRune = (c) => {
      const topArcY = cy - r * 1.30;
      c.beginPath();
      c.moveTo(cx - r * 0.94, topArcY - r * 0.14);
      c.quadraticCurveTo(cx, topArcY + r * 0.12, cx + r * 0.94, topArcY - r * 0.14);
      c.stroke();
      c.beginPath();
      c.moveTo(cx, topArcY + r * 0.01);
      c.lineTo(cx, cy + r * 1.04);
      c.stroke();
      const circles = [
        [cx, cy - r * 0.35, r * 0.50],
        [cx - r * 0.33, cy + r * 0.11, r * 0.51],
        [cx + r * 0.33, cy + r * 0.11, r * 0.51],
        [cx, cy + r * 0.35, r * 0.49],
      ];
      for (let i = 0; i < circles.length; i++) {
        c.beginPath();
        c.arc(circles[i][0], circles[i][1], circles[i][2], 0, Math.PI * 2);
        c.stroke();
      }
      c.beginPath();
      c.arc(cx, cy + r * 0.02, r * 0.92, Math.PI * 0.09, Math.PI * 0.91);
      c.stroke();
    };
    ctx.save();
    ctx.lineCap = "round";
    ctx.shadowColor = "rgba(255, 178, 12, 0.9)";
    ctx.shadowBlur = Math.max(8, r * 0.28);
    ctx.strokeStyle = "rgba(255, 198, 28, 0.62)";
    ctx.lineWidth = Math.max(2.6, r * 0.075);
    drawRune(ctx);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(255, 244, 152, 0.94)";
    ctx.lineWidth = Math.max(0.85, r * 0.018);
    drawRune(ctx);
    ctx.restore();
  }

  // 第一版同款低调废墟拱桥剪影与焦土地平线（离屏按尺寸缓存，零每帧重构开销）
  _buildEldenForegroundOverlay(w, h, geo) {
    const key = "elden-fg:" + w + "x" + h + "@" + this.ratio;
    if (this.eldenStaticKey === key) return;
    this.eldenStaticKey = key;

    const pw = Math.max(1, Math.round(w * this.ratio));
    const ph = Math.max(1, Math.round(h * this.ratio));
    this.eldenStaticCanvas.width = pw;
    this.eldenStaticCanvas.height = ph;
    const ctx = this.eldenStaticCtx;
    ctx.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const rand = seededRandom(w * 29 + h * 17 + 7771);
    const drawRuinsWing = (isRight) => {
      const dir = isRight ? -1 : 1;
      const edgeX = isRight ? w : 0;
      const span = Math.min(w * 0.40, Math.max(115, w * 0.34));
      const baseY = h * 0.87;
      const ridgeTop = h * 0.58;
      ctx.fillStyle = "rgba(7, 23, 26, 0.72)";
      ctx.beginPath();
      ctx.moveTo(edgeX, h);
      ctx.lineTo(edgeX, ridgeTop);
      const steps = 10;
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        const x = edgeX + dir * span * t;
        const y = ridgeTop + (baseY - ridgeTop) * Math.pow(t, 1.15) + (rand() - 0.5) * h * 0.05;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(edgeX + dir * span * 1.08, h);
      ctx.closePath();
      ctx.fill();

      const archW = Math.max(10, Math.min(20, span * 0.085));
      const archCount = Math.max(2, Math.min(5, Math.floor(span / (archW * 2.1))));
      const startX = edgeX + dir * (span * 0.12);
      ctx.fillStyle = "rgba(5, 18, 21, 0.84)";
      for (let a = 0; a < archCount; a++) {
        const ax = startX + dir * a * archW * 1.65;
        const frac = a / Math.max(1, archCount);
        const colTop = ridgeTop + (baseY - ridgeTop) * (0.28 + frac * 0.45);
        const pillarW = Math.max(3, archW * 0.30);
        ctx.fillRect(ax - pillarW * 0.5, colTop, pillarW, h - colTop);
        if (a < archCount - 1) {
          const nextX = startX + dir * (a + 1) * archW * 1.65;
          const midX = (ax + nextX) * 0.5;
          ctx.beginPath();
          ctx.moveTo(ax, colTop);
          ctx.lineTo(nextX, colTop + 4);
          ctx.lineTo(nextX, colTop + 10);
          ctx.quadraticCurveTo(midX, colTop + 2, ax, colTop + 8);
          ctx.closePath();
          ctx.fill();
        }
      }
    };
    drawRuinsWing(false);
    drawRuinsWing(true);

    // 底部低调战场起伏地面
    const groundBase = geo.groundY - 1;
    ctx.fillStyle = "#040b0c";
    ctx.beginPath();
    ctx.moveTo(-4, h + 4);
    for (let x = -4; x <= w + 12; x += 14) {
      const bump = Math.sin(x * 0.025 + 1.1) * 3.0 + Math.cos(x * 0.068) * 1.6;
      ctx.lineTo(x, groundBase + bump);
    }
    ctx.lineTo(w + 12, h + 4);
    ctx.closePath();
    ctx.fill();
  }

  _drawEldenKnight(ctx, w, h, geo) {
    const s = Math.max(0.42, Math.min(1.02, geo.knightH / 34));
    const kx = w * 0.485;
    const baseY = geo.groundY;
    const wave1 = this.reducedMotion ? 0 : Math.sin(this.tick * 0.14) * 2.1 * s;
    const wave2 = this.reducedMotion ? 0 : Math.cos(this.tick * 0.19 + 1.1) * 1.7 * s;

    ctx.save();
    // 迎风向左飘荡的破损斗篷
    ctx.fillStyle = "#081417";
    ctx.beginPath();
    ctx.moveTo(kx - 2 * s, baseY - 22 * s);
    ctx.bezierCurveTo(
      kx - 14 * s,
      baseY - 25 * s + wave1 * 0.4,
      kx - 28 * s,
      baseY - 21 * s - wave2 * 0.7,
      kx - 42 * s,
      baseY - 23 * s + wave1,
    );
    ctx.lineTo(kx - 36 * s, baseY - 17 * s + wave2);
    ctx.bezierCurveTo(
      kx - 24 * s,
      baseY - 15 * s + wave1 * 0.5,
      kx - 13 * s,
      baseY - 16 * s,
      kx - 3 * s,
      baseY - 14 * s,
    );
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "rgba(255, 206, 108, 0.36)";
    ctx.lineWidth = Math.max(0.7, 0.9 * s);
    ctx.beginPath();
    ctx.moveTo(kx - 2 * s, baseY - 22 * s);
    ctx.bezierCurveTo(
      kx - 14 * s,
      baseY - 25 * s + wave1 * 0.4,
      kx - 28 * s,
      baseY - 21 * s - wave2 * 0.7,
      kx - 42 * s,
      baseY - 23 * s + wave1,
    );
    ctx.stroke();

    // 单膝跪地小比例骑士剪影
    ctx.fillStyle = "#060e10";
    ctx.beginPath();
    ctx.arc(kx + 4 * s, baseY - 24 * s, 3.8 * s, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(kx - 3 * s, baseY - 22 * s);
    ctx.quadraticCurveTo(kx + 2 * s, baseY - 24 * s, kx + 7 * s, baseY - 19 * s);
    ctx.lineTo(kx + 12 * s, baseY - 13 * s);
    ctx.lineTo(kx + 9 * s, baseY - 11 * s);
    ctx.lineTo(kx + 4 * s, baseY - 14 * s);
    ctx.lineTo(kx + 6 * s, baseY - 7 * s);
    ctx.lineTo(kx + 11 * s, baseY);
    ctx.lineTo(kx + 3 * s, baseY);
    ctx.lineTo(kx, baseY - 6 * s);
    ctx.lineTo(kx - 8 * s, baseY);
    ctx.lineTo(kx - 13 * s, baseY);
    ctx.lineTo(kx - 6 * s, baseY - 13 * s);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "rgba(255, 212, 118, 0.40)";
    ctx.lineWidth = Math.max(0.75, 0.95 * s);
    ctx.beginPath();
    ctx.moveTo(kx - 3 * s, baseY - 22 * s);
    ctx.quadraticCurveTo(kx + 3 * s, baseY - 25.5 * s, kx + 7.5 * s, baseY - 20 * s);
    ctx.stroke();

    // 垂直插地大剑与十字护手
    const swordX = kx + 12.2 * s;
    ctx.strokeStyle = "#182628";
    ctx.lineWidth = Math.max(1.4, 2.0 * s);
    ctx.beginPath();
    ctx.moveTo(swordX, baseY - 19.5 * s);
    ctx.lineTo(swordX, baseY + 1.5 * s);
    ctx.stroke();

    ctx.strokeStyle = "rgba(224, 204, 154, 0.65)";
    ctx.lineWidth = Math.max(0.8, 1.1 * s);
    ctx.beginPath();
    ctx.moveTo(swordX - 4.2 * s, baseY - 14.5 * s);
    ctx.lineTo(swordX + 4.2 * s, baseY - 14.5 * s);
    ctx.moveTo(swordX + 0.4 * s, baseY - 14.5 * s);
    ctx.lineTo(swordX + 0.4 * s, baseY - 1 * s);
    ctx.stroke();
    ctx.restore();
  }

  _renderEldenFrame() {
    const ctx = this.ctx;
    if (!ctx) return;
    const w = this.width;
    const viewH = Math.max(96, Math.min(this.height, this.tankHeight));
    const geo = this._computeEldenRingGeo(w, viewH);
    this.eldenRingGeo = geo;
    this._initEldenEntities(w, viewH);

    const lightFactor = this.lighting ? 0.78 + 0.22 * this.intensity : 0.64;
    const timeSec = this.reducedMotion ? 0 : this.tick * (CYBER_FRAME_INTERVAL_MS / 1000);

    ctx.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.clearRect(0, 0, this.width, this.height);

    // 1. WebGL2 逐像素墨绿微雾天穹 + 原图级燃烧熔金火焰法环（失败自动降级 2D）
    const glOk = getBackgroundShader().renderEldenRing(ctx, w, viewH, this.ratio, {
      geo,
      time: timeSec,
      light: lightFactor,
    });
    if (glOk) {
      this._buildEldenForegroundOverlay(w, viewH, geo);
      ctx.drawImage(this.eldenStaticCanvas, 0, 0, w, viewH);
    } else {
      this._buildStaticEldenFallback(w, viewH, geo);
      ctx.drawImage(this.eldenStaticCanvas, 0, 0, w, viewH);
    }

    // 2. 沿法环边缘轻盈升起的细小火花
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const { cx, cy, r } = geo;
    const sparkCircles = [
      [cx, cy - r * 0.35, r * 0.50],
      [cx - r * 0.33, cy + r * 0.11, r * 0.51],
      [cx + r * 0.33, cy + r * 0.11, r * 0.51],
      [cx, cy + r * 0.35, r * 0.49],
    ];
    for (let i = 0; i < this.eldenSparks.length; i++) {
      const sp = this.eldenSparks[i];
      if (!this.reducedMotion) {
        sp.life += sp.speed;
        if (sp.life >= 1) {
          sp.life = 0;
          sp.angle = (sp.angle + 1.37 + (i % 5) * 0.41) % (Math.PI * 2);
        }
      }
      const c = sparkCircles[sp.circleIdx];
      const sx = c[0] + Math.cos(sp.angle) * c[2] + sp.driftX * sp.life * r * 0.24;
      const sy = c[1] + Math.sin(sp.angle) * c[2] + sp.driftY * sp.life * r * 0.30;
      const fade = Math.sin(sp.life * Math.PI);
      ctx.fillStyle = "rgba(255, 222, 54, " + (fade * 0.76 * (0.35 + 0.65 * lightFactor)).toFixed(3) + ")";
      ctx.fillRect(sx, sy, sp.size, sp.size);
    }
    ctx.restore();

    // 3. 缓缓流动的低调山谷墨绿雾带
    if (!this.reducedMotion) {
      this.eldenMistOffset += 0.016;
    }
    ctx.save();
    const mistBaseY = viewH * 0.74;
    const mistGrad = ctx.createLinearGradient(0, viewH * 0.58, 0, viewH);
    mistGrad.addColorStop(0, "rgba(18, 56, 58, 0)");
    mistGrad.addColorStop(0.55, "rgba(20, 62, 60, 0.20)");
    mistGrad.addColorStop(1, "rgba(5, 16, 18, 0.46)");
    ctx.fillStyle = mistGrad;
    ctx.beginPath();
    ctx.moveTo(-8, viewH + 4);
    for (let x = -8; x <= w + 18; x += 22) {
      const wave =
        Math.sin(x * 0.012 + this.eldenMistOffset) * 5.5 +
        Math.cos(x * 0.026 - this.eldenMistOffset * 0.7) * 2.8;
      ctx.lineTo(x, mistBaseY + wave);
    }
    ctx.lineTo(w + 18, viewH + 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 4. 底部小比例跪地褪色者骑士
    this._drawEldenKnight(ctx, w, viewH, geo);

    // 5. 稀疏缓升的金色微尘余烬
    for (let i = 0; i < this.eldenEmbers.length; i++) {
      const e = this.eldenEmbers[i];
      if (!this.reducedMotion) {
        e.y += e.vy;
        e.x += e.vx + Math.sin(this.tick * e.speed + e.phase) * 0.15;
        if (e.y < -6) {
          e.y = viewH + 4;
          e.x = (e.x + w * 1.13 + this.tick * 7) % w;
        }
        if (e.x < -6) e.x = w + 4;
        if (e.x > w + 6) e.x = -4;
      }
      const tw = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(this.tick * 0.14 + e.phase));
      ctx.fillStyle = e.tone + (e.alpha * tw * lightFactor).toFixed(3) + ")";
      ctx.fillRect(e.x, e.y, e.size, e.size);
    }
  }

  // ==========================================================================
  // 模式 4：梵高星空（完全静态 · 3500+ 真实多鬃厚涂油画笔触 + WebGL2 浮雕与画布质感）
  // ==========================================================================
  _rgbStr(r, g, b, a = 1) {
    const cr = Math.max(0, Math.min(255, Math.round(r)));
    const cg = Math.max(0, Math.min(255, Math.round(g)));
    const cb = Math.max(0, Math.min(255, Math.round(b)));
    return a >= 0.995
      ? "rgb(" + cr + "," + cg + "," + cb + ")"
      : "rgba(" + cr + "," + cg + "," + cb + "," + a.toFixed(2) + ")";
  }

  // 核心厚涂油画单笔渲染：带底部颜料微阴影 + 多根猪鬃毛色差条纹 + 顶部堆漆高光脊
  _drawImpastoStroke(ctx, x0, y0, x1, y1, x2, y2, width, rgb, alpha = 0.95) {
    const r = rgb[0];
    const g = rgb[1];
    const b = rgb[2];
    const dx = x2 - x0;
    const dy = y2 - y0;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;

    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // 1. 厚颜料边缘压在画布上的微小暗影
    ctx.strokeStyle = this._rgbStr(r * 0.52, g * 0.56, b * 0.62, alpha * 0.36);
    ctx.lineWidth = width * 1.06;
    ctx.beginPath();
    ctx.moveTo(x0 + 0.65, y0 + 0.85);
    ctx.quadraticCurveTo(x1 + 0.65, y1 + 0.85, x2 + 0.65, y2 + 0.85);
    ctx.stroke();

    // 2. 主颜料饱和笔身
    ctx.strokeStyle = this._rgbStr(r, g, b, alpha);
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(x1, y1, x2, y2);
    ctx.stroke();

    // 3. 猪鬃刷毛暗丝与受光亮丝（赋予每笔真实立体涂刷感）
    if (width >= 2.2) {
      const off = width * 0.25;
      ctx.strokeStyle = this._rgbStr(r - 22, g - 18, b - 10, alpha * 0.52);
      ctx.lineWidth = Math.max(0.75, width * 0.32);
      ctx.beginPath();
      ctx.moveTo(x0 - nx * off, y0 - ny * off);
      ctx.quadraticCurveTo(x1 - nx * off, y1 - ny * off, x2 - nx * off, y2 - ny * off);
      ctx.stroke();

      ctx.strokeStyle = this._rgbStr(r + 28, g + 26, b + 20, alpha * 0.48);
      ctx.lineWidth = Math.max(0.65, width * 0.28);
      ctx.beginPath();
      ctx.moveTo(x0 + nx * off, y0 + ny * off);
      ctx.quadraticCurveTo(x1 + nx * off, y1 + ny * off, x2 + nx * off, y2 + ny * off);
      ctx.stroke();
    }
  }

  // 沿《星月夜》经典风涡矢量场（中心主大旋涡 + 右下伴生回旋 + 左侧涌浪）追踪弯曲短笔触
  _evalStarryFlow(nx, ny) {
    let vx = 1.0;
    let vy = 0.20 * Math.cos(nx * 2.15 + 0.35) - 0.12 * Math.sin(ny * 4.4);

    const addVortex = (cx, cy, strength, rad) => {
      const dx = nx - cx;
      const dy = (ny - cy) * 1.18;
      const r2 = dx * dx + dy * dy;
      const w = Math.exp(-r2 / (rad * rad));
      const inv = 1 / (Math.sqrt(r2) + 0.045);
      vx += (-dy * inv) * strength * w;
      vy += (dx * inv) * strength * w;
    };

    // 中央主旋涡（逆时针大卷）与右下方伴生回旋（顺时针小卷尾）
    addVortex(-0.04, 0.42, -2.55, 0.34);
    addVortex( 0.31, 0.51,  1.95, 0.22);
    // 右上方新月周边柔顺环流
    addVortex( 0.78, 0.22,  1.25, 0.22);
    // 左侧柏树旁大金星微环流
    addVortex(-0.34, 0.56, -0.95, 0.16);

    // 靠近阿尔皮勒山脊上方转为向右上方轻扬的贴山流线
    if (ny > 0.56) {
      const low = Math.min(1, (ny - 0.56) / 0.24);
      const slopeVy = nx > 0.1 ? -0.34 : 0.08 * Math.sin(nx * 3.2);
      vx = vx * (1 - low * 0.55) + 1.15 * (low * 0.55);
      vy = vy * (1 - low * 0.55) + slopeVy * (low * 0.55);
    }

    const mag = Math.hypot(vx, vy) || 1;
    return { vx: vx / mag, vy: vy / mag };
  }

  // 完整静态离屏油画烘焙（全画同源厚涂笔触，只在尺寸变动时执行一次）
  _buildStaticStarryPainting(w, h) {
    const bakeRatio = Math.min(1.5, Math.max(1, this.ratio || 1));
    const key = "starry-oil-v2:" + w + "x" + h + "@" + bakeRatio;
    if (this.starryStaticKey === key) return;
    this.starryStaticKey = key;

    const pw = Math.max(2, Math.round(w * bakeRatio));
    const ph = Math.max(2, Math.round(h * bakeRatio));
    this.starryStaticCanvas.width = pw;
    this.starryStaticCanvas.height = ph;
    const ctx = this.starryStaticCtx;
    ctx.setTransform(bakeRatio, 0, 0, bakeRatio, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const rand = seededRandom(w * 53 + h * 29 + 18890619);
    const cx = w * 0.5;
    const coreW = Math.min(w, Math.max(h * 1.92, 340));
    const sx = coreW * 0.5;
    const s = Math.max(0.56, Math.min(1.22, h / 225));
    const toX = (nx) => cx + nx * sx;
    const toY = (ny) => ny * h;
    const jitterRgb = (base, j = 14) => [
      base[0] + (rand() - 0.5) * j,
      base[1] + (rand() - 0.5) * j,
      base[2] + (rand() - 0.5) * j,
    ];

    // 阿尔皮勒群山曲线（右侧起伏抬升，呼应原画经典山势）
    const mountainY = (x) => {
      const nx = (x - cx) / sx;
      const rightClimb = Math.max(0, nx - 0.15) * 0.085 * h;
      const wave =
        Math.sin(nx * 2.75 - 0.45) * h * 0.042 +
        Math.cos(nx * 5.2 + 0.9) * h * 0.022 +
        Math.sin(nx * 1.25 + 0.3) * h * 0.026;
      return Math.max(h * 0.56, Math.min(h * 0.84, h * 0.775 - rightClimb + wave));
    };

    // ------------------------------------------------------------------------
    // 第 1 层：油画底色铺底（深群青/钴蓝底 + 山脊上方淡黄绿地平光带）
    // ------------------------------------------------------------------------
    const skyBase = ctx.createLinearGradient(0, 0, 0, h);
    skyBase.addColorStop(0, "#0b1d4c");
    skyBase.addColorStop(0.45, "#153882");
    skyBase.addColorStop(0.72, "#2a5ea8");
    skyBase.addColorStop(1, "#0b1938");
    ctx.fillStyle = skyBase;
    ctx.fillRect(0, 0, w, h);

    // 山脊上方柔和的黄绿/浅天青底光（透出在厚涂笔触缝隙间）
    const horizGrad = ctx.createLinearGradient(0, h * 0.54, 0, h * 0.82);
    horizGrad.addColorStop(0, "rgba(120, 178, 212, 0)");
    horizGrad.addColorStop(0.58, "rgba(176, 214, 206, 0.36)");
    horizGrad.addColorStop(1, "rgba(38, 78, 140, 0)");
    ctx.fillStyle = horizGrad;
    ctx.fillRect(0, h * 0.54, w, h * 0.28);

    // ------------------------------------------------------------------------
    // 第 2 层：满幅天空离散曲线厚涂笔触（沿风涡流场分层铺色，绝不糊成雾）
    // ------------------------------------------------------------------------
    const skyDeep = [
      [13, 33, 86],
      [20, 50, 118],
      [26, 66, 146],
      [18, 44, 102],
    ];
    const skyMid = [
      [36, 86, 172],
      [48, 108, 192],
      [68, 134, 208],
      [28, 70, 152],
    ];
    const skySwirlLight = [
      [124, 182, 224],
      [168, 212, 232],
      [216, 234, 226],
      [88, 150, 212],
    ];
    const skyHorizon = [
      [194, 222, 198],
      [226, 234, 184],
      [148, 202, 216],
    ];

    const stepX = Math.max(6.2, Math.min(9.5, h * 0.038));
    const stepY = Math.max(4.6, Math.min(7.2, h * 0.028));
    const strokeBaseLen = stepX * 1.48;
    const strokeBaseW = Math.max(2.3, Math.min(3.8, h * 0.0145));

    const sampleSkyColor = (x, y) => {
      const nx = (x - cx) / sx;
      const ny = y / h;
      const mY = mountainY(x);
      const distAboveMount = (mY - y) / h;

      // 1. 山脊上方浅青黄地平流带（右侧更明亮宽阔）
      const rightLift = nx > 0.05 ? 0.13 : 0.075;
      if (distAboveMount > -0.02 && distAboveMount < rightLift && rand() < 0.72) {
        return jitterRgb(skyHorizon[Math.floor(rand() * skyHorizon.length)], 16);
      }

      // 2. 中央 S 形双涡旋云带高亮判断
      const dMain = Math.hypot((nx + 0.04) * 0.92, (ny - 0.42) * 1.25);
      const dSub = Math.hypot((nx - 0.31) * 1.05, (ny - 0.51) * 1.32);
      const riverY = 0.36 + 0.08 * Math.sin(nx * 2.5 + 0.6);
      const onRiver = Math.abs(ny - riverY) < 0.115 && nx > -1.05 && nx < 0.42;
      const onSwirl = (dMain < 0.30 && dMain > 0.07) || (dSub < 0.21 && dSub > 0.05);

      if ((onSwirl || onRiver) && rand() < 0.62) {
        // 在亮涡旋中穿插少量深蓝沟壑笔触，强化梵高螺旋层次
        if (rand() < 0.20) return jitterRgb(skyDeep[Math.floor(rand() * skyDeep.length)], 12);
        return jitterRgb(skySwirlLight[Math.floor(rand() * skySwirlLight.length)], 16);
      }

      // 3. 普通深空与中蓝层
      const upperBias = ny < 0.26 ? 0.64 : 0.38;
      const pal = rand() < upperBias ? skyDeep : skyMid;
      return jitterRgb(pal[Math.floor(rand() * pal.length)], 16);
    };

    // 两遍分层网格铺涂（底遍略宽覆盖，表遍略细锐化笔触方向感）
    for (let pass = 0; pass < 2; pass++) {
      const pStepX = pass === 0 ? stepX * 1.18 : stepX * 0.96;
      const pStepY = pass === 0 ? stepY * 1.18 : stepY * 0.96;
      for (let gy = -4; gy < h * 0.85; gy += pStepY) {
        for (let gx = -6; gx < w + 6; gx += pStepX) {
          const x = gx + (rand() - 0.5) * pStepX * 0.88;
          const y = gy + (rand() - 0.5) * pStepY * 0.88;
          if (y > mountainY(x) + 6 * s) continue;

          const nx0 = (x - cx) / sx;
          const ny0 = y / h;
          const f0 = this._evalStarryFlow(nx0, ny0);
          const halfL = strokeBaseLen * (0.42 + rand() * 0.36) * (pass === 0 ? 1.12 : 0.90);
          const mx = x + f0.vx * halfL * 0.55;
          const my = y + f0.vy * halfL * 0.55;
          const f1 = this._evalStarryFlow((mx - cx) / sx, my / h);
          const x0 = x - f0.vx * halfL * 0.55;
          const y0 = y - f0.vy * halfL * 0.55;
          const x2 = x + f1.vx * halfL * 0.85;
          const y2 = y + f1.vy * halfL * 0.85;
          const sw = strokeBaseW * (pass === 0 ? 1.18 : 0.82) * (0.82 + rand() * 0.36);
          this._drawImpastoStroke(ctx, x0, y0, mx, my, x2, y2, sw, sampleSkyColor(x, y), pass === 0 ? 0.92 : 0.96);
        }
      }
    }

    // ------------------------------------------------------------------------
    // 第 3 层：显式精绘标志性双回旋风带与山脊白青浪涌（锁死原画螺旋节奏）
    // ------------------------------------------------------------------------
    const paintFlowRibbon = (startNx, startNy, steps, stepPx, palette, widthMul, dir = 1) => {
      let px = toX(startNx);
      let py = toY(startNy);
      for (let i = 0; i < steps; i++) {
        const nx = (px - cx) / sx;
        const ny = py / h;
        if (py > mountainY(px) - 2) break;
        const f = this._evalStarryFlow(nx, ny);
        const seg = stepPx * (0.8 + rand() * 0.45);
        const mx = px + f.vx * dir * seg * 0.5;
        const my = py + f.vy * dir * seg * 0.5;
        const f2 = this._evalStarryFlow((mx - cx) / sx, my / h);
        const ex = px + f2.vx * dir * seg;
        const ey = py + f2.vy * dir * seg;
        const col = jitterRgb(palette[i % palette.length], 14);
        this._drawImpastoStroke(ctx, px, py, mx, my, ex, ey, strokeBaseW * widthMul, col, 0.95);
        px = ex + f2.vx * dir * (1.2 + rand() * 1.4);
        py = ey + f2.vy * dir * (1.2 + rand() * 1.4);
      }
    };

    const ribbonPale = [[206, 228, 232], [156, 202, 228], [234, 240, 224], [116, 174, 218]];
    const ribbonDark = [[16, 42, 106], [26, 68, 148], [14, 34, 88]];
    const swirlSeeds = [
      [-0.95, 0.30, 20, ribbonPale, 1.05],
      [-0.82, 0.34, 22, ribbonDark, 0.92],
      [-0.58, 0.28, 22, ribbonPale, 1.12],
      [-0.35, 0.25, 24, ribbonPale, 1.08],
      [-0.22, 0.32, 20, ribbonDark, 0.95],
      [-0.08, 0.29, 22, ribbonPale, 1.04],
      [ 0.14, 0.42, 18, ribbonPale, 1.02],
      [ 0.26, 0.40, 16, ribbonDark, 0.88],
      [ 0.24, 0.58, 16, ribbonPale, 0.98],
      [ 0.18, 0.70, 18, skyHorizon, 1.10],
      [ 0.38, 0.66, 18, skyHorizon, 1.15],
      [ 0.62, 0.58, 16, skyHorizon, 1.08],
    ];
    for (let i = 0; i < swirlSeeds.length; i++) {
      const sd = swirlSeeds[i];
      paintFlowRibbon(sd[0], sd[1], sd[2], Math.max(7, stepX * 1.15), sd[3], sd[4], 1);
    }

    // ------------------------------------------------------------------------
    // 第 4 层：真实手绘短笔触同心星芒与右上金黄新月（彻底告别数学复眼）
    // ------------------------------------------------------------------------
    const paintStarOil = (nx, ny, radiusPx, isVenus = false) => {
      const x = toX(nx);
      const y = toY(ny);
      const ringColors = isVenus
        ? [
            [168, 212, 228],
            [218, 236, 224],
            [248, 246, 202],
            [255, 234, 108],
          ]
        : [
            [132, 184, 218],
            [208, 228, 206],
            [248, 232, 128],
            [255, 212, 56],
          ];
      const ringCount = isVenus ? 4 : 3;
      for (let ri = 0; ri < ringCount; ri++) {
        const frac = (ringCount - ri) / ringCount;
        const rr = radiusPx * (0.48 + frac * 1.48);
        const circum = 2 * Math.PI * rr;
        const dabs = Math.max(7, Math.round(circum / Math.max(5.5, strokeBaseLen * 0.72)));
        const baseAngle = rand() * Math.PI * 2;
        const colBase = ringColors[Math.min(ringColors.length - 1, ri)];
        for (let di = 0; di < dabs; di++) {
          const a0 = baseAngle + (di / dabs) * Math.PI * 2 + (rand() - 0.5) * 0.14;
          const span = (Math.PI * 2 / dabs) * (0.62 + rand() * 0.24);
          const rJit = rr + (rand() - 0.5) * strokeBaseW * 0.9;
          const am = a0 + span * 0.5;
          const a1 = a0 + span;
          this._drawImpastoStroke(
            ctx,
            x + Math.cos(a0) * rJit,
            y + Math.sin(a0) * rJit,
            x + Math.cos(am) * (rJit + 0.6),
            y + Math.sin(am) * (rJit + 0.6),
            x + Math.cos(a1) * rJit,
            y + Math.sin(a1) * rJit,
            strokeBaseW * (0.85 + rand() * 0.35),
            jitterRgb(colBase, 16),
            0.94,
          );
        }
      }
      // 温暖厚涂星芯（多层叠加小笔点）
      ctx.fillStyle = isVenus ? "#fffbe0" : "#ffe652";
      ctx.beginPath();
      ctx.arc(x, y, Math.max(2.6, radiusPx * 0.44), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = isVenus ? "#ffe45e" : "#ffbe1f";
      ctx.beginPath();
      ctx.arc(x + 0.4, y + 0.4, Math.max(1.8, radiusPx * 0.25), 0, Math.PI * 2);
      ctx.fill();
    };

    // 右上标志性金黄新月（暖橘黄厚涂弯月 + 奶油黄/淡青光环笔触，内部干净无杂纹）
    const paintMoonOil = (nx, ny, moonR) => {
      const mx = toX(nx);
      const my = toY(ny);
      const haloPal = [
        [124, 184, 218],
        [204, 226, 204],
        [244, 236, 164],
        [255, 224, 92],
      ];
      for (let ri = 0; ri < 4; ri++) {
        const rr = moonR * (2.55 - ri * 0.42);
        const dabs = Math.max(11, Math.round((2 * Math.PI * rr) / Math.max(6, strokeBaseLen * 0.78)));
        const aOff = ri * 0.45;
        for (let di = 0; di < dabs; di++) {
          const a0 = aOff + (di / dabs) * Math.PI * 2 + (rand() - 0.5) * 0.10;
          const span = (Math.PI * 2 / dabs) * (0.68 + rand() * 0.22);
          const rJ = rr + (rand() - 0.5) * strokeBaseW * 0.8;
          const am = a0 + span * 0.5;
          const a1 = a0 + span;
          this._drawImpastoStroke(
            ctx,
            mx + Math.cos(a0) * rJ,
            my + Math.sin(a0) * rJ,
            mx + Math.cos(am) * (rJ + 0.7),
            my + Math.sin(am) * (rJ + 0.7),
            mx + Math.cos(a1) * rJ,
            my + Math.sin(a1) * rJ,
            strokeBaseW * 1.08,
            jitterRgb(haloPal[ri], 15),
            0.95,
          );
        }
      }

      // 满月内圈淡淡奶油黄暖底（呼应原画月亮环内温暖浅黄底色）
      ctx.fillStyle = "#f2df8a";
      ctx.beginPath();
      ctx.arc(mx, my, moonR * 1.02, 0, Math.PI * 2);
      ctx.fill();

      // 炽热铬黄弯月本体（沿右下方弧线厚涂叠笔）
      ctx.save();
      ctx.beginPath();
      ctx.arc(mx, my, moonR, 0, Math.PI * 2);
      ctx.clip();
      // 内凹淡金黄阴影月面
      ctx.fillStyle = "#e6ca68";
      ctx.beginPath();
      ctx.arc(mx - moonR * 0.28, my - moonR * 0.20, moonR * 0.74, 0, Math.PI * 2);
      ctx.fill();
      // 外弯饱和金黄/橘黄新月（多道厚涂弧笔）
      const cArcs = [
        { r: moonR * 0.82, w: moonR * 0.36, col: [246, 174, 24] },
        { r: moonR * 0.76, w: moonR * 0.30, col: [255, 214, 34] },
        { r: moonR * 0.70, w: moonR * 0.18, col: [255, 238, 108] },
      ];
      for (let ci = 0; ci < cArcs.length; ci++) {
        const ca = cArcs[ci];
        ctx.strokeStyle = this._rgbStr(ca.col[0], ca.col[1], ca.col[2], 0.96);
        ctx.lineWidth = ca.w;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(mx + moonR * 0.06, my + moonR * 0.05, ca.r, -Math.PI * 0.28, Math.PI * 1.06);
        ctx.stroke();
      }
      ctx.restore();
    };

    const starList = [
      { nx: -0.34, ny: 0.56, r: 10.5, venus: true },
      { nx: -0.84, ny: 0.13, r: 7.4, venus: false },
      { nx: -0.54, ny: 0.21, r: 7.0, venus: false },
      { nx: -0.32, ny: 0.11, r: 6.2, venus: false },
      { nx: -0.15, ny: 0.14, r: 5.5, venus: false },
      { nx:  0.24, ny: 0.15, r: 7.8, venus: false },
      { nx:  0.46, ny: 0.30, r: 6.8, venus: false },
      { nx: -0.92, ny: 0.48, r: 5.8, venus: false },
      { nx: -0.74, ny: 0.49, r: 6.2, venus: false },
      { nx: -0.41, ny: 0.36, r: 5.2, venus: false },
    ];
    if (w > coreW * 1.12) {
      starList.push(
        { nx: -1.24, ny: 0.24, r: 6.4, venus: false },
        { nx: -1.56, ny: 0.40, r: 5.8, venus: false },
        { nx:  1.18, ny: 0.30, r: 6.6, venus: false },
        { nx:  1.52, ny: 0.18, r: 5.8, venus: false },
      );
    }
    for (let i = 0; i < starList.length; i++) {
      const st = starList[i];
      const sxPos = toX(st.nx);
      if (sxPos < -30 || sxPos > w + 30) continue;
      paintStarOil(st.nx, st.ny, st.r * s, st.venus);
    }
    paintMoonOil(0.78, 0.22, Math.max(11, Math.min(24, h * 0.084)));

    // ------------------------------------------------------------------------
    // 第 5 层：阿尔皮勒群山（深群青/钴蓝斜笔触 + 粗犷黑蓝山脊轮廓）
    // ------------------------------------------------------------------------
    ctx.fillStyle = "#162d66";
    ctx.beginPath();
    ctx.moveTo(-4, h + 4);
    for (let x = -4; x <= w + 10; x += 6) ctx.lineTo(x, mountainY(x));
    ctx.lineTo(w + 10, h + 4);
    ctx.closePath();
    ctx.fill();

    // 山坡斜向厚涂短笔触（模拟受月光照耀的蓝紫群山）
    const mountPal = [[22, 48, 114], [38, 76, 154], [62, 108, 186], [16, 36, 88]];
    for (let x = 2; x < w - 2; x += Math.max(6, 7.5 * s)) {
      const topY = mountainY(x);
      const slope = Math.atan2(mountainY(x + 8) - topY, 8);
      for (let row = 0; row < 5; row++) {
        const py = topY + (3 + row * 6.2) * s + (rand() - 0.5) * 2.5;
        if (py > h * 0.90) break;
        const len = (8 + rand() * 7) * s;
        const ang = slope * 0.72 + (rand() - 0.5) * 0.22;
        const dx = Math.cos(ang) * len * 0.5;
        const dy = Math.sin(ang) * len * 0.5;
        const col = row === 0 ? [12, 26, 66] : mountPal[Math.floor(rand() * mountPal.length)];
        this._drawImpastoStroke(ctx, x - dx, py - dy, x, py - 0.8, x + dx, py + dy, strokeBaseW * 1.05, jitterRgb(col, 14), 0.95);
      }
    }

    // 山脊粗黑蓝油画勾边
    ctx.strokeStyle = "#081432";
    ctx.lineWidth = Math.max(2.0, 2.8 * s);
    ctx.beginPath();
    for (let x = -4; x <= w + 10; x += 6) {
      const y = mountainY(x);
      if (x === -4) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // ------------------------------------------------------------------------
    // 第 6 层：山脚卷曲橄榄树林带 + 圣雷米村庄与高耸尖顶教堂
    // ------------------------------------------------------------------------
    const bushBandY = (x) => Math.min(h * 0.89, mountainY(x) + 18 * s);
    const bushPal = [[16, 46, 52], [28, 72, 74], [48, 102, 102], [12, 32, 48], [92, 148, 146]];
    for (let x = -4; x < w + 8; x += Math.max(8, 10.5 * s)) {
      const by = bushBandY(x) + (rand() - 0.5) * 6 * s;
      const r = (5.5 + rand() * 4.5) * s;
      // 每簇灌木用 3 道弧形笔触卷出油画丛林感
      for (let k = 0; k < 3; k++) {
        const a0 = -Math.PI * 0.9 + k * 0.55 + (rand() - 0.5) * 0.3;
        const a1 = a0 + 1.15;
        const am = (a0 + a1) * 0.5;
        const rr = r * (0.55 + k * 0.24);
        this._drawImpastoStroke(
          ctx,
          x + Math.cos(a0) * rr,
          by + Math.sin(a0) * rr * 0.72,
          x + Math.cos(am) * rr * 1.12,
          by + Math.sin(am) * rr * 0.78,
          x + Math.cos(a1) * rr,
          by + Math.sin(a1) * rr * 0.72,
          strokeBaseW * 0.95,
          jitterRgb(bushPal[Math.floor(rand() * bushPal.length)], 16),
          0.95,
        );
      }
    }

    // 村庄底部暗蓝油画地基
    ctx.fillStyle = "#0a162b";
    ctx.fillRect(0, h * 0.87, w, h * 0.15);

    // 油画风格农舍绘制（短厚涂墙面 + 深蓝轮廓线 + 温暖橘黄窗点）
    const paintCottageOil = (hx, baseY, cw, ch, roofH, opts = {}) => {
      const x0 = hx - cw * 0.5;
      const wallTop = baseY - ch;
      const wallCol = opts.wall || [38, 66, 102];
      const litCol = opts.lit || [74, 108, 146];
      const roofCol = opts.roof || [18, 36, 72];

      ctx.fillStyle = this._rgbStr(wallCol[0], wallCol[1], wallCol[2]);
      ctx.fillRect(x0, wallTop, cw, ch + 3);
      ctx.fillStyle = this._rgbStr(litCol[0], litCol[1], litCol[2]);
      ctx.fillRect(x0 + cw * 0.52, wallTop, cw * 0.48, ch + 3);

      // 墙面水平油画笔触肌理
      this._drawImpastoStroke(ctx, x0 + 1, wallTop + ch * 0.35, hx, wallTop + ch * 0.35, x0 + cw - 1, wallTop + ch * 0.35, Math.max(1.8, 2.2 * s), jitterRgb(wallCol, 18), 0.75);

      // 斜坡屋顶
      ctx.fillStyle = this._rgbStr(roofCol[0], roofCol[1], roofCol[2]);
      ctx.beginPath();
      ctx.moveTo(x0 - 2.2 * s, wallTop + 1);
      ctx.lineTo(hx, wallTop - roofH);
      ctx.lineTo(x0 + cw + 2.2 * s, wallTop + 1);
      ctx.closePath();
      ctx.fill();

      // 梵高特色的粗黑蓝油画勾边
      ctx.strokeStyle = "#060e1f";
      ctx.lineWidth = Math.max(1.1, 1.45 * s);
      ctx.strokeRect(x0, wallTop, cw, ch + 2);
      ctx.beginPath();
      ctx.moveTo(x0 - 2.2 * s, wallTop + 1);
      ctx.lineTo(hx, wallTop - roofH);
      ctx.lineTo(x0 + cw + 2.2 * s, wallTop + 1);
      ctx.stroke();

      // 屋脊淡蓝受光笔触
      this._drawImpastoStroke(ctx, hx, wallTop - roofH, hx + cw * 0.28, wallTop - roofH * 0.45, x0 + cw + 1.5 * s, wallTop + 0.5, Math.max(1.0, 1.3 * s), [138, 178, 212], 0.78);

      // 温暖厚涂金黄小窗（不规则手工笔点感）
      const wCount = opts.windows ?? (cw > 15 * s ? 2 : 1);
      for (let wi = 0; wi < wCount; wi++) {
        if (rand() < 0.14) continue;
        const wx = x0 + (cw / (wCount + 1)) * (wi + 1) - 1.5 * s;
        const wy = wallTop + ch * 0.34;
        const ww = Math.max(2.3, 3.0 * s);
        const wh = Math.max(2.8, 3.8 * s);
        ctx.fillStyle = "rgba(255, 198, 52, 0.34)";
        ctx.fillRect(wx - 1.4, wy - 1.4, ww + 2.8, wh + 2.8);
        ctx.fillStyle = rand() > 0.35 ? "#ffd447" : "#ffea85";
        ctx.fillRect(wx, wy, ww, wh);
      }
    };

    // 后排与中排圣雷米村舍群（穿插少量原画同款暗陶红屋顶）
    const cottages = [
      { nx: -0.26, cw: 18, ch: 11, rh: 7, roof: [82, 42, 34] },
      { nx: -0.17, cw: 15, ch: 10, rh: 6, roof: [22, 42, 82] },
      { nx: -0.09, cw: 20, ch: 12, rh: 7, roof: [18, 36, 70] },
      { nx: -0.01, cw: 16, ch: 10, rh: 6, roof: [30, 56, 94] },
      { nx:  0.20, cw: 21, ch: 12, rh: 8, roof: [20, 38, 76] },
      { nx:  0.29, cw: 17, ch: 11, rh: 7, roof: [76, 44, 36] },
      { nx:  0.38, cw: 19, ch: 11, rh: 7, roof: [22, 42, 80] },
      { nx:  0.48, cw: 17, ch: 10, rh: 6, roof: [18, 36, 72] },
      { nx:  0.58, cw: 19, ch: 11, rh: 7, roof: [26, 48, 86] },
      { nx:  0.69, cw: 16, ch: 10, rh: 6, roof: [20, 38, 74] },
    ];
    for (let i = 0; i < cottages.length; i++) {
      const ct = cottages[i];
      const hx = toX(ct.nx);
      const by = Math.min(h - 1, Math.max(h * 0.89, bushBandY(hx) + (i % 2 === 0 ? 7 : 12) * s));
      paintCottageOil(hx, by, ct.cw * s, ct.ch * s, ct.rh * s, {
        wall: i % 3 === 0 ? [48, 74, 108] : [32, 58, 94],
        lit: i % 3 === 0 ? [86, 118, 152] : [66, 98, 138],
        roof: ct.roof,
      });
    }

    // 标志性圣雷米尖顶教堂（原画同款浅银蓝石墙 + 细长锥顶刺破山脊线）
    const churchX = toX(0.10);
    const churchBaseY = Math.min(h - 1, h * 0.94);
    const naveW = 24 * s;
    const naveH = 14 * s;
    const towerW = 8.4 * s;
    const towerH = 18 * s;
    const spireTopY = Math.min(mountainY(churchX) - 24 * s, h * 0.56);
    const towerTopY = churchBaseY - naveH - towerH;

    // 礼拜堂浅银蓝石墙
    ctx.fillStyle = "#486b94";
    ctx.fillRect(churchX - naveW * 0.5, churchBaseY - naveH, naveW, naveH + 4);
    ctx.fillStyle = "#84a4c4";
    ctx.fillRect(churchX - naveW * 0.08, churchBaseY - naveH, naveW * 0.56, naveH + 4);
    ctx.fillStyle = "#182d52";
    ctx.beginPath();
    ctx.moveTo(churchX - naveW * 0.58, churchBaseY - naveH + 1);
    ctx.lineTo(churchX, churchBaseY - naveH - 9 * s);
    ctx.lineTo(churchX + naveW * 0.58, churchBaseY - naveH + 1);
    ctx.closePath();
    ctx.fill();

    // 钟楼与直刺夜空的针形尖顶
    ctx.fillStyle = "#52769e";
    ctx.fillRect(churchX - towerW * 0.5, towerTopY, towerW, towerH + 4);
    ctx.fillStyle = "#96b5d2";
    ctx.fillRect(churchX, towerTopY, towerW * 0.5, towerH + 4);
    ctx.fillStyle = "#2b466e";
    ctx.beginPath();
    ctx.moveTo(churchX - towerW * 0.64, towerTopY + 1);
    ctx.lineTo(churchX, spireTopY);
    ctx.lineTo(churchX + towerW * 0.64, towerTopY + 1);
    ctx.closePath();
    ctx.fill();

    // 尖顶亮银蓝受光面 + 深黑蓝粗勾边
    this._drawImpastoStroke(ctx, churchX, spireTopY + 2, churchX + towerW * 0.22, (spireTopY + towerTopY) * 0.5, churchX + towerW * 0.45, towerTopY, Math.max(1.2, 1.5 * s), [176, 204, 224], 0.92);
    ctx.strokeStyle = "#060e1f";
    ctx.lineWidth = Math.max(1.15, 1.45 * s);
    ctx.strokeRect(churchX - naveW * 0.5, churchBaseY - naveH, naveW, naveH + 2);
    ctx.beginPath();
    ctx.moveTo(churchX - towerW * 0.64, towerTopY + 1);
    ctx.lineTo(churchX, spireTopY);
    ctx.lineTo(churchX + towerW * 0.64, towerTopY + 1);
    ctx.stroke();

    // 教堂礼拜堂暖窗
    ctx.fillStyle = "#ffd954";
    ctx.fillRect(churchX - 5.5 * s, churchBaseY - naveH * 0.58, Math.max(2.4, 3.0 * s), Math.max(3.6, 4.6 * s));
    ctx.fillRect(churchX + 2.6 * s, churchBaseY - naveH * 0.58, Math.max(2.4, 3.0 * s), Math.max(3.6, 4.6 * s));

    // 前排紧贴底边的小村舍与宽屏两侧远郊农舍
    const frontRow = [-0.14, 0.01, 0.25, 0.44, 0.63];
    for (let i = 0; i < frontRow.length; i++) {
      paintCottageOil(toX(frontRow[i]), h + 1, 16 * s, 8.5 * s, 5.5 * s, {
        wall: [26, 48, 82],
        lit: [52, 82, 118],
        roof: [14, 28, 56],
        windows: 1,
      });
    }
    if (w > coreW * 1.12) {
      const wingStep = Math.max(48, 58 * s);
      for (let side = -1; side <= 1; side += 2) {
        for (let dx = sx + wingStep * 0.45; dx < w * 0.48; dx += wingStep) {
          const hx = cx + side * dx;
          if (rand() > 0.35) {
            paintCottageOil(hx, h + 1, 15 * s, 9 * s, 5.5 * s, {
              wall: [24, 46, 78],
              lit: [48, 76, 112],
              roof: [14, 28, 54],
              windows: 1,
            });
          }
        }
      }
    }

    // ------------------------------------------------------------------------
    // 第 7 层：左侧前景火焰状柏树（深墨绿 + 焦赭棕 + 黑蓝厚涂向上扭曲笔触）
    // ------------------------------------------------------------------------
    const cypX = Math.max(34 * s, toX(-0.62));
    const cypTop = Math.max(6, h * 0.055);
    const cypH = h - cypTop + 8;
    const cypW = Math.max(20, Math.min(48, h * 0.165));

    const evalCypressCenter = (ox, height, t, bendDir, phase) => {
      return ox + Math.sin(t * 5.0 + phase) * cypW * 0.24 * bendDir + t * t * cypW * 0.14 * bendDir;
    };

    const paintCypressTongue = (ox, topY, height, maxW, bendDir, phase, strokeCount) => {
      // 1. 深黑绿底层打底，保证剪影饱满厚重
      ctx.fillStyle = "#081412";
      ctx.beginPath();
      ctx.moveTo(ox - maxW * 0.92, topY + height);
      const steps = 16;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const y = topY + height * (1 - t);
        const env = Math.pow(1 - t, 0.72) * (0.48 + 0.52 * Math.sin(t * Math.PI * 0.90 + 0.22));
        const tx = evalCypressCenter(ox, height, t, bendDir, phase);
        ctx.lineTo(tx - maxW * env * 0.92, y);
      }
      ctx.lineTo(evalCypressCenter(ox, height, 1, bendDir, phase), topY - 4 * s);
      for (let i = steps; i >= 0; i--) {
        const t = i / steps;
        const y = topY + height * (1 - t);
        const env = Math.pow(1 - t, 0.72) * (0.48 + 0.52 * Math.sin(t * Math.PI * 0.90 + 0.22));
        const tx = evalCypressCenter(ox, height, t, bendDir, phase);
        ctx.lineTo(tx + maxW * env * 0.92, y);
      }
      ctx.closePath();
      ctx.fill();

      // 2. 密铺向上扭曲的厚涂油画笔触（深松绿、橄榄绿、梵高招牌焦赭红棕与黑蓝）
      const cypPal = [
        [16, 44, 32],
        [28, 64, 40],
        [68, 42, 24],
        [92, 54, 28],
        [12, 28, 34],
        [38, 78, 62],
      ];
      for (let i = 0; i < strokeCount; i++) {
        const t = 0.04 + rand() * 0.90;
        const t2 = Math.min(0.99, t + 0.07 + rand() * 0.06);
        const tm = (t + t2) * 0.5;
        const env0 = Math.pow(1 - t, 0.72) * (0.48 + 0.52 * Math.sin(t * Math.PI * 0.90 + 0.22));
        const env1 = Math.pow(1 - tm, 0.72) * (0.48 + 0.52 * Math.sin(tm * Math.PI * 0.90 + 0.22));
        const env2 = Math.pow(1 - t2, 0.72) * (0.48 + 0.52 * Math.sin(t2 * Math.PI * 0.90 + 0.22));
        const lane = (rand() - 0.5) * 1.65;
        const x0 = evalCypressCenter(ox, height, t, bendDir, phase) + lane * maxW * env0;
        const y0 = topY + height * (1 - t);
        const xm = evalCypressCenter(ox, height, tm, bendDir, phase) + lane * maxW * env1 + (rand() - 0.5) * 2.5;
        const ym = topY + height * (1 - tm);
        const x2 = evalCypressCenter(ox, height, t2, bendDir, phase) + lane * maxW * env2;
        const y2 = topY + height * (1 - t2);
        const isRightRim = lane > 0.58;
        const col = isRightRim
          ? [46, 92, 108]
          : cypPal[Math.floor(rand() * cypPal.length)];
        this._drawImpastoStroke(ctx, x0, y0, xm, ym, x2, y2, Math.max(1.8, strokeBaseW * (0.75 + rand() * 0.45)), jitterRgb(col, 16), 0.94);
      }
    };

    // 三簇相互缠绕的经典火焰柏树枝（左副枝 -> 主高尖枝 -> 右前翻卷枝）
    paintCypressTongue(cypX - cypW * 0.44, cypTop + cypH * 0.25, cypH * 0.78, cypW * 0.60, -1, 1.4, 72);
    paintCypressTongue(cypX, cypTop, cypH, cypW * 0.96, 1, 0.3, 130);
    paintCypressTongue(cypX + cypW * 0.52, cypTop + cypH * 0.38, cypH * 0.65, cypW * 0.56, 1, 2.3, 64);
  }

  _renderStarryNightFrame() {
    const ctx = this.ctx;
    if (!ctx) return;
    const w = this.width;
    const viewH = Math.max(96, Math.min(this.height, this.tankHeight));
    const lightFactor = this.lighting ? 0.78 + 0.22 * this.intensity : 0.64;

    // 1. 仅在窗口尺寸变动时离屏烘焙完整离散厚涂油画
    this._buildStaticStarryPainting(w, viewH);

    ctx.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.clearRect(0, 0, this.width, this.height);

    // 2. 交由全局单例 WebGL2 叠加笔触微浮雕侧光、亚麻画布织纹与环境/星光分离控光
    const glOk = getBackgroundShader().renderStarryNight(
      ctx,
      this.starryStaticCanvas,
      w,
      viewH,
      this.ratio,
      { light: lightFactor },
    );
    if (!glOk) {
      // 纯 2D 自动降级：直接呈现完整离屏厚涂油画
      ctx.drawImage(this.starryStaticCanvas, 0, 0, w, viewH);
      if (lightFactor < 0.98) {
        ctx.fillStyle = "rgba(4, 10, 26, " + ((1 - lightFactor) * 0.36).toFixed(3) + ")";
        ctx.fillRect(0, 0, w, viewH);
      }
    }
  }

  // ==========================================================================
  // 模式 5：隐迹渐现 / Pentiment（完全静态 · 中世纪泥金手抄本木刻插画）
  // ==========================================================================
  _inkLine(ctx, x1, y1, x2, y2, rand, lw, color, wobble = 0.75) {
    const dist = Math.hypot(x2 - x1, y2 - y1);
    const segs = Math.max(2, Math.min(18, Math.ceil(dist / 12)));
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      const px = x1 + (x2 - x1) * t + (rand() - 0.5) * wobble;
      const py = y1 + (y2 - y1) * t + (rand() - 0.5) * wobble;
      ctx.lineTo(px, py);
    }
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
  }

  _drawManuscriptStar(ctx, x, y, r, rays, col, rand) {
    ctx.save();
    ctx.strokeStyle = col;
    ctx.lineCap = "round";
    ctx.lineWidth = Math.max(0.85, r * 0.23);
    const baseA = rand() * Math.PI;
    for (let i = 0; i < rays; i++) {
      const a = baseA + (i / rays) * Math.PI + (rand() - 0.5) * 0.14;
      const len = r * (0.78 + rand() * 0.34);
      ctx.beginPath();
      ctx.moveTo(x - Math.cos(a) * len, y - Math.sin(a) * len);
      ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
      ctx.stroke();
    }
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0.8, r * 0.24), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawManuscriptCloudBand(ctx, xStart, xEnd, baseY, amp, stepW, s, rand) {
    // 中世纪卷云带：蓝水彩阴影底 + 粉白滚卷 S/C 浪脊 + 铁胆墨线勾边 + 云底浅蓝弧线排纹
    const pts = [];
    let x = xStart - stepW * 0.4;
    let idx = 0;
    while (x <= xEnd + stepW) {
      const w = stepW * (0.82 + rand() * 0.38);
      const h = amp * (0.76 + rand() * 0.44);
      pts.push({ x, w, h, curlDir: idx % 2 === 0 ? 1 : -1, lift: (rand() - 0.5) * amp * 0.28 });
      x += w * 0.86;
      idx++;
    }

    // 1. 下层青蓝水彩云底填充
    ctx.save();
    ctx.fillStyle = "rgba(92, 118, 178, 0.62)";
    ctx.beginPath();
    ctx.moveTo(xStart - 10, baseY + amp * 1.45);
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const cy = baseY + p.lift;
      ctx.bezierCurveTo(
        p.x + p.w * 0.16, cy - p.h * 0.95,
        p.x + p.w * 0.72, cy - p.h * 1.05,
        p.x + p.w * 0.88, cy + p.h * 0.28,
      );
    }
    ctx.lineTo(xEnd + 16, baseY + amp * 1.45);
    ctx.closePath();
    ctx.fill();

    // 2. 逐朵粉白卷云浪头（白粉高光 + 淡紫灰暗肚 + 卷曲内勾墨线）
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const cy = baseY + p.lift;
      const cx = p.x + p.w * 0.46;

      // 粉白卷云主体
      ctx.fillStyle = i % 3 === 0 ? "#ebe8e1" : "#dfe2ea";
      ctx.beginPath();
      ctx.moveTo(p.x - p.w * 0.06, cy + p.h * 0.34);
      ctx.bezierCurveTo(
        p.x + p.w * 0.04, cy - p.h * 0.78,
        p.x + p.w * 0.66, cy - p.h * 0.98,
        p.x + p.w * 0.90, cy - p.h * 0.14,
      );
      ctx.bezierCurveTo(
        p.x + p.w * 1.04, cy + p.h * 0.36,
        p.x + p.w * 0.56, cy + p.h * 0.62,
        p.x + p.w * 0.34, cy + p.h * 0.24,
      );
      ctx.bezierCurveTo(
        p.x + p.w * 0.22, cy + p.h * 0.52,
        p.x + p.w * 0.04, cy + p.h * 0.56,
        p.x - p.w * 0.06, cy + p.h * 0.34,
      );
      ctx.closePath();
      ctx.fill();

      // 云腹淡青紫水彩阴影
      ctx.fillStyle = "rgba(116, 134, 184, 0.48)";
      ctx.beginPath();
      ctx.ellipse(cx + p.w * 0.06, cy + p.h * 0.14, p.w * 0.30, p.h * 0.26, -0.12, 0, Math.PI * 2);
      ctx.fill();

      // 铁胆墨水手绘轮廓与中世纪标志性内卷蜗旋
      ctx.strokeStyle = "#261e1d";
      ctx.lineWidth = Math.max(0.85, 1.15 * s);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(p.x - p.w * 0.04, cy + p.h * 0.30);
      ctx.bezierCurveTo(
        p.x + p.w * 0.05, cy - p.h * 0.78,
        p.x + p.w * 0.66, cy - p.h * 0.96,
        p.x + p.w * 0.89, cy - p.h * 0.12,
      );
      ctx.bezierCurveTo(
        p.x + p.w * 0.98, cy + p.h * 0.28,
        p.x + p.w * 0.62, cy + p.h * 0.44,
        p.x + p.w * 0.52, cy + p.h * 0.10,
      );
      ctx.stroke();

      // 内卷小勾与云底白色/浅蓝风纹排线
      ctx.strokeStyle = "rgba(44, 42, 68, 0.72)";
      ctx.lineWidth = Math.max(0.7, 0.9 * s);
      ctx.beginPath();
      ctx.arc(p.x + p.w * 0.36, cy - p.h * 0.04, Math.max(1.5, p.h * 0.24), 0.3, Math.PI * 1.45);
      ctx.stroke();

      ctx.strokeStyle = "rgba(222, 230, 246, 0.56)";
      ctx.lineWidth = Math.max(0.65, 0.85 * s);
      for (let hIdx = 0; hIdx < 3; hIdx++) {
        const hx = p.x + p.w * (0.14 + hIdx * 0.22);
        const hy = cy + p.h * 0.48;
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.quadraticCurveTo(hx + p.w * 0.08, hy + p.h * 0.34, hx + p.w * 0.18, hy + p.h * 0.56);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  _drawGoldLadder(ctx, bx, by, tx, ty, ladderW, rungs, s, rand) {
    const dx = tx - bx;
    const dy = ty - by;
    const len = Math.hypot(dx, dy) || 1;
    const nx = (-dy / len) * (ladderW * 0.5);
    const ny = (dx / len) * (ladderW * 0.5);
    const railW = Math.max(1.6, 2.2 * s);
    const inkW = Math.max(0.75, 0.95 * s);

    const drawBar = (x1, y1, x2, y2, w) => {
      this._inkLine(ctx, x1, y1, x2, y2, rand, w + inkW * 1.6, "#2c1e12", 0.55);
      this._inkLine(ctx, x1, y1, x2, y2, rand, w, "#deb040", 0.45);
      this._inkLine(ctx, x1 - 0.3, y1 - 0.3, x2 - 0.3, y2 - 0.3, rand, Math.max(0.6, w * 0.38), "#f8dc7c", 0.35);
    };

    // 先绘横档再绘双竖扶手，保证结构干脆利落
    for (let i = 1; i <= rungs; i++) {
      const t = i / (rungs + 1);
      const rx = bx + dx * t;
      const ry = by + dy * t;
      drawBar(rx - nx, ry - ny, rx + nx, ry + ny, Math.max(1.2, railW * 0.78));
    }
    drawBar(bx - nx, by - ny, tx - nx, ty - ny, railW);
    drawBar(bx + nx, by + ny, tx + nx, ty + ny, railW);
  }

  _drawPentimentDeity(ctx, cx, cy, s, rand) {
    // 右上：烈焰日轮光环 + 蓝涡金丝云座 + 金冠赭黄袍神祇（克制古版画细墨线）
    ctx.save();
    const ink = "#241812";
    const lw = Math.max(0.85, 1.1 * s);

    // 1. 底座深青蓝涡旋云团与金色装饰竖琴卷草
    ctx.fillStyle = "#1d589c";
    ctx.beginPath();
    ctx.ellipse(cx - 2 * s, cy + 16 * s, 32 * s, 14 * s, -0.05, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#e0b848";
    ctx.lineWidth = Math.max(0.8, 1.05 * s);
    for (let i = 0; i < 4; i++) {
      const sx = cx - (22 - i * 8) * s;
      const sy = cy + (10 + (i % 2) * 5) * s;
      ctx.beginPath();
      ctx.arc(sx, sy, (4.2 + (i % 2) * 2.1) * s, 0.2, Math.PI * 1.75);
      ctx.stroke();
    }
    // 右侧金色装饰琴弦竖纹（呼应原画右缘金线）
    const hx = cx + 24 * s;
    for (let k = 0; k < 3; k++) {
      this._inkLine(ctx, hx + k * 2.6 * s, cy - 3 * s, hx + k * 2.6 * s, cy + 17 * s, rand, Math.max(0.75, 0.9 * s), "#e2bb4e", 0.5);
    }
    ctx.beginPath();
    ctx.arc(hx + 3 * s, cy + 2 * s, 5 * s, Math.PI * 0.5, Math.PI * 1.9);
    ctx.stroke();

    // 2. 炽热波浪形烈焰日轮光环（朱红橘外焰 + 暖金内焰）
    const headX = cx + 2 * s;
    const headY = cy - 9 * s;
    const rays = 15;
    for (let i = 0; i < rays; i++) {
      const a = -Math.PI * 1.08 + (i / (rays - 1)) * Math.PI * 1.24;
      const rIn = 10.5 * s;
      const rOut = (23 + (i % 2) * 5.5 + (rand() - 0.5) * 2.5) * s;
      const aMid = a + (i % 2 === 0 ? 0.14 : -0.14);
      const aSide = 0.13;
      ctx.fillStyle = i % 2 === 0 ? "#e66a2c" : "#f2a638";
      ctx.beginPath();
      ctx.moveTo(headX + Math.cos(a - aSide) * rIn, headY + Math.sin(a - aSide) * rIn);
      ctx.quadraticCurveTo(
        headX + Math.cos(aMid) * (rIn + rOut) * 0.52,
        headY + Math.sin(aMid) * (rIn + rOut) * 0.52,
        headX + Math.cos(a) * rOut,
        headY + Math.sin(a) * rOut,
      );
      ctx.quadraticCurveTo(
        headX + Math.cos(aMid) * (rIn + rOut) * 0.48,
        headY + Math.sin(aMid) * (rIn + rOut) * 0.48,
        headX + Math.cos(a + aSide) * rIn,
        headY + Math.sin(a + aSide) * rIn,
      );
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(0.65, 0.8 * s);
      ctx.stroke();
    }

    // 日轮内圆暖橘晕底
    ctx.fillStyle = "#f28e34";
    ctx.beginPath();
    ctx.arc(headX, headY, 13 * s, 0, Math.PI * 2);
    ctx.fill();

    // 3. 赭黄长袍躯干 + 暗褐阴影 + 木刻平行衣褶排线
    ctx.fillStyle = "#d4a438";
    ctx.beginPath();
    ctx.moveTo(cx - 17 * s, cy + 4 * s);
    ctx.quadraticCurveTo(cx - 12 * s, cy - 2 * s, cx + 12 * s, cy - 1 * s);
    ctx.quadraticCurveTo(cx + 21 * s, cy + 7 * s, cx + 17 * s, cy + 19 * s);
    ctx.quadraticCurveTo(cx + 2 * s, cy + 25 * s, cx - 15 * s, cy + 17 * s);
    ctx.closePath();
    ctx.fill();

    // 袍身下半深赭红棕阴影
    ctx.fillStyle = "rgba(148, 78, 28, 0.52)";
    ctx.beginPath();
    ctx.ellipse(cx + 2 * s, cy + 16 * s, 14 * s, 6.2 * s, 0.08, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = ink;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(cx - 17 * s, cy + 4 * s);
    ctx.quadraticCurveTo(cx - 12 * s, cy - 2 * s, cx + 12 * s, cy - 1 * s);
    ctx.quadraticCurveTo(cx + 21 * s, cy + 7 * s, cx + 17 * s, cy + 19 * s);
    ctx.quadraticCurveTo(cx + 2 * s, cy + 25 * s, cx - 15 * s, cy + 17 * s);
    ctx.closePath();
    ctx.stroke();

    // 袍褶木刻细线
    for (let f = 0; f < 4; f++) {
      this._inkLine(ctx, cx - (10 - f * 6) * s, cy + (4 + f) * s, cx - (6 - f * 5) * s, cy + (14 + f) * s, rand, Math.max(0.65, 0.8 * s), "rgba(52, 32, 16, 0.72)", 0.4);
    }

    // 4. 举起的赐福右手（简洁手掌轮廓）
    const handX = cx - 18.5 * s;
    const handY = cy + 2 * s;
    ctx.fillStyle = "#e8d2b6";
    ctx.beginPath();
    ctx.ellipse(handX, handY, 3.2 * s, 5.2 * s, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(0.75, 0.9 * s);
    ctx.stroke();

    // 5. 银白胡须、面容与锯齿金冠（极简古版画留白五官）
    ctx.fillStyle = "#ded8cc";
    ctx.beginPath();
    ctx.ellipse(headX, headY + 3.2 * s, 7.6 * s, 8.2 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.stroke();

    ctx.fillStyle = "#ebd7bd";
    ctx.beginPath();
    ctx.ellipse(headX, headY + 0.6 * s, 5.4 * s, 5.8 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // 克制木刻小墨点五官
    ctx.fillStyle = ink;
    ctx.fillRect(headX - 2.3 * s, headY - 0.6 * s, 1.3 * s, 0.9 * s);
    ctx.fillRect(headX + 1.1 * s, headY - 0.6 * s, 1.3 * s, 0.9 * s);
    ctx.fillRect(headX - 0.4 * s, headY + 0.5 * s, 0.8 * s, 1.8 * s);
    ctx.fillRect(headX - 1.3 * s, headY + 3.2 * s, 2.6 * s, 0.75 * s);

    // 三齿鎏金王冠
    ctx.fillStyle = "#e8be4c";
    ctx.beginPath();
    ctx.moveTo(headX - 6.8 * s, headY - 4.2 * s);
    ctx.lineTo(headX - 7.4 * s, headY - 10.2 * s);
    ctx.lineTo(headX - 3.6 * s, headY - 7.5 * s);
    ctx.lineTo(headX, headY - 11.4 * s);
    ctx.lineTo(headX + 3.6 * s, headY - 7.5 * s);
    ctx.lineTo(headX + 7.4 * s, headY - 10.2 * s);
    ctx.lineTo(headX + 6.8 * s, headY - 4.2 * s);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(0.75, 0.95 * s);
    ctx.stroke();
    ctx.restore();
  }

  _drawPentimentClimber(ctx, x, footY, s, rand) {
    // 左下：沿金梯攀登的紫红长袍女子（优雅侧影 + 垂坠衣褶 + 编发）
    ctx.save();
    const ink = "#241812";
    const lw = Math.max(0.85, 1.1 * s);

    // 伸向梯子的双臂与衣袖
    ctx.fillStyle = "#6c435d";
    ctx.beginPath();
    ctx.moveTo(x + 2 * s, footY - 38 * s);
    ctx.lineTo(x + 17 * s, footY - 49 * s);
    ctx.lineTo(x + 19 * s, footY - 45 * s);
    ctx.lineTo(x + 6 * s, footY - 32 * s);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = lw;
    ctx.stroke();

    // 紫红中世纪长裙与垂坠外袍
    ctx.fillStyle = "#744764";
    ctx.beginPath();
    ctx.moveTo(x - 10 * s, footY);
    ctx.quadraticCurveTo(x - 11 * s, footY - 22 * s, x - 3 * s, footY - 39 * s);
    ctx.lineTo(x + 7 * s, footY - 37 * s);
    ctx.quadraticCurveTo(x + 13 * s, footY - 22 * s, x + 10 * s, footY - 12 * s);
    ctx.quadraticCurveTo(x + 15 * s, footY - 5 * s, x + 8 * s, footY);
    ctx.closePath();
    ctx.fill();

    // 袍身受光亮面与暗紫垂褶
    ctx.fillStyle = "rgba(154, 106, 134, 0.45)";
    ctx.beginPath();
    ctx.moveTo(x - 2 * s, footY - 36 * s);
    ctx.lineTo(x + 5 * s, footY - 35 * s);
    ctx.lineTo(x + 6 * s, footY - 3 * s);
    ctx.lineTo(x - 4 * s, footY - 2 * s);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = ink;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(x - 10 * s, footY);
    ctx.quadraticCurveTo(x - 11 * s, footY - 22 * s, x - 3 * s, footY - 39 * s);
    ctx.lineTo(x + 7 * s, footY - 37 * s);
    ctx.quadraticCurveTo(x + 13 * s, footY - 22 * s, x + 10 * s, footY - 12 * s);
    ctx.quadraticCurveTo(x + 15 * s, footY - 5 * s, x + 8 * s, footY);
    ctx.closePath();
    ctx.stroke();

    // 细金领边与竖向衣褶排线
    this._inkLine(ctx, x - 3 * s, footY - 38 * s, x + 7 * s, footY - 36 * s, rand, Math.max(0.9, 1.2 * s), "#e2ba52", 0.3);
    for (let i = 0; i < 4; i++) {
      this._inkLine(ctx, x - (6 - i * 3.8) * s, footY - (32 - i * 2) * s, x - (7 - i * 4.2) * s, footY - 3 * s, rand, Math.max(0.65, 0.85 * s), "rgba(42, 20, 34, 0.78)", 0.5);
    }

    // 仰望星空的侧脸与金色束发
    const hx = x + 3.5 * s;
    const hy = footY - 45.5 * s;
    ctx.fillStyle = "#ecd7bc";
    ctx.beginPath();
    ctx.ellipse(hx, hy, 4.4 * s, 5.4 * s, -0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(0.75, 0.9 * s);
    ctx.stroke();

    // 金褐编发与极简侧脸墨点
    ctx.fillStyle = "#c89642";
    ctx.beginPath();
    ctx.arc(hx - 2.6 * s, hy - 0.8 * s, 3.8 * s, Math.PI * 0.4, Math.PI * 1.65);
    ctx.lineTo(hx - 6.8 * s, hy + 5.4 * s);
    ctx.lineTo(hx - 3.2 * s, hy + 5.8 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = ink;
    ctx.fillRect(hx + 1.6 * s, hy - 1.2 * s, 1.1 * s, 0.85 * s);
    // 抓梯小手
    ctx.fillStyle = "#ecd7bc";
    ctx.beginPath();
    ctx.arc(x + 18.2 * s, footY - 47.2 * s, 2.2 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  _drawPentimentScholar(ctx, x, footY, s, rand) {
    // 右下：朱红长袍、青蓝腰带、手捧翻开手抄本的学者
    ctx.save();
    const ink = "#241812";
    const lw = Math.max(0.85, 1.1 * s);

    // 1. 宽大朱红长袍与抬起的左臂
    ctx.fillStyle = "#c94426";
    ctx.beginPath();
    ctx.moveTo(x - 16 * s, footY);
    ctx.quadraticCurveTo(x - 18 * s, footY - 22 * s, x - 9 * s, footY - 35 * s);
    ctx.lineTo(x + 9 * s, footY - 35 * s);
    ctx.quadraticCurveTo(x + 19 * s, footY - 21 * s, x + 17 * s, footY);
    ctx.closePath();
    ctx.fill();

    // 亮橘红高光与暗红衣褶
    ctx.fillStyle = "rgba(236, 114, 58, 0.45)";
    ctx.beginPath();
    ctx.ellipse(x + 4 * s, footY - 17 * s, 8 * s, 13 * s, 0.12, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = ink;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(x - 16 * s, footY);
    ctx.quadraticCurveTo(x - 18 * s, footY - 22 * s, x - 9 * s, footY - 35 * s);
    ctx.lineTo(x + 9 * s, footY - 35 * s);
    ctx.quadraticCurveTo(x + 19 * s, footY - 21 * s, x + 17 * s, footY);
    ctx.closePath();
    ctx.stroke();

    // 青蓝腰带（原画标志性配色点睛）
    ctx.fillStyle = "#52788a";
    ctx.fillRect(x - 7 * s, footY - 22 * s, 14 * s, 3.2 * s);
    ctx.strokeRect(x - 7 * s, footY - 22 * s, 14 * s, 3.2 * s);

    for (let i = 0; i < 4; i++) {
      this._inkLine(ctx, x - (11 - i * 7) * s, footY - 18 * s, x - (12 - i * 7.5) * s, footY - 2 * s, rand, Math.max(0.65, 0.85 * s), "rgba(86, 22, 12, 0.78)", 0.5);
    }

    // 2. 抬起示意的手掌
    ctx.fillStyle = "#ecd7bc";
    ctx.beginPath();
    ctx.ellipse(x - 12.5 * s, footY - 35.5 * s, 2.4 * s, 4.0 * s, -0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 3. 膝上翻开的羊皮纸古籍（带微型墨线字行与朱砂首字母）
    const bx = x - 6.5 * s;
    const by = footY - 16.5 * s;
    ctx.fillStyle = "#efe3cc";
    ctx.beginPath();
    ctx.moveTo(bx - 7 * s, by + 2 * s);
    ctx.lineTo(bx, by - 4 * s);
    ctx.lineTo(bx + 8.5 * s, by + 1 * s);
    ctx.lineTo(bx + 1.5 * s, by + 7.5 * s);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(0.75, 0.95 * s);
    ctx.stroke();
    this._inkLine(ctx, bx, by - 4 * s, bx + 1.5 * s, by + 7.5 * s, rand, Math.max(0.65, 0.8 * s), ink, 0.25);
    ctx.fillStyle = "#c43824";
    ctx.fillRect(bx - 3.6 * s, by + 0.4 * s, 1.4 * s, 1.4 * s);

    // 4. 银白披肩胡须、平静面容与中世纪红学者帽
    const hx = x + 1.5 * s;
    const hy = footY - 41.5 * s;
    ctx.fillStyle = "#dcd5c8";
    ctx.beginPath();
    ctx.ellipse(hx, hy + 2.8 * s, 6.8 * s, 7.2 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#ebd7bc";
    ctx.beginPath();
    ctx.ellipse(hx - 0.5 * s, hy + 0.5 * s, 4.6 * s, 5.0 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = ink;
    ctx.fillRect(hx - 2.2 * s, hy - 0.5 * s, 1.1 * s, 0.85 * s);
    ctx.fillRect(hx + 0.5 * s, hy - 0.5 * s, 1.1 * s, 0.85 * s);
    ctx.fillRect(hx - 0.8 * s, hy + 0.8 * s, 0.75 * s, 1.5 * s);

    // 红帽冠
    ctx.fillStyle = "#cf4628";
    ctx.beginPath();
    ctx.ellipse(hx + 0.6 * s, hy - 4.8 * s, 7.2 * s, 3.6 * s, 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  _buildStaticPentimentPainting(w, h) {
    const bakeRatio = Math.min(1.5, Math.max(1, this.ratio || 1));
    const key = "pentiment-v1:" + w + "x" + h + "@" + bakeRatio;
    if (this.pentimentStaticKey === key) return;
    this.pentimentStaticKey = key;

    const pw = Math.max(2, Math.round(w * bakeRatio));
    const ph = Math.max(2, Math.round(h * bakeRatio));
    this.pentimentStaticCanvas.width = pw;
    this.pentimentStaticCanvas.height = ph;
    const ctx = this.pentimentStaticCtx;
    ctx.setTransform(bakeRatio, 0, 0, bakeRatio, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const rand = seededRandom(w * 47 + h * 31 + 151806);
    const pad = Math.max(5, Math.min(11, Math.round(Math.min(w, h) * 0.036)));
    const ix = pad;
    const iy = pad;
    const iw = Math.max(40, w - pad * 2);
    const ih = Math.max(40, h - pad * 2);
    const cx = w * 0.5;
    const coreW = Math.min(iw, Math.max(ih * 2.08, 360));
    const s = Math.max(0.48, Math.min(1.18, ih / 215));

    // 1. 外圈古旧暖羊皮纸基底 + 斑驳暗金箔边框
    const vellum = ctx.createLinearGradient(0, 0, w, h);
    vellum.addColorStop(0, "#d7c398");
    vellum.addColorStop(0.5, "#cdb583");
    vellum.addColorStop(1, "#c4aa76");
    ctx.fillStyle = vellum;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.beginPath();
    ctx.rect(ix, iy, iw, ih);
    ctx.clip();

    // 2. 中下部钴蓝/矢车菊蓝矿物水彩底 + 上部拱形深青金石星穹
    const cloudTopY = iy + ih * 0.40;
    const midGrad = ctx.createLinearGradient(0, iy, 0, iy + ih);
    midGrad.addColorStop(0, "#152d62");
    midGrad.addColorStop(0.38, "#1e4182");
    midGrad.addColorStop(0.42, "#395cb4");
    midGrad.addColorStop(0.78, "#476cc2");
    midGrad.addColorStop(1, "#3354a6");
    ctx.fillStyle = midGrad;
    ctx.fillRect(ix, iy, iw, ih);

    // 拱形青金石干刷星穹色带（呼应原画左上到右上的弧形深蓝笔刷感）
    for (let arcIdx = 0; arcIdx < 9; arcIdx++) {
      const rr = Math.max(iw * 0.42, ih * 1.1) * (0.48 + arcIdx * 0.11);
      ctx.strokeStyle = arcIdx % 2 === 0 ? "rgba(18, 42, 92, 0.36)" : "rgba(42, 78, 138, 0.24)";
      ctx.lineWidth = Math.max(6, 12 * s);
      ctx.beginPath();
      ctx.arc(cx - coreW * 0.04, iy + ih * 0.68, rr, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
    }

    // 3. 手绘星穹金箔星与氧化古铜暗星（全宽散落，避开右上神祇区域）
    const deityX = cx + coreW * 0.31;
    const deityY = iy + ih * 0.23;
    const starCount = Math.max(26, Math.min(58, Math.floor(iw / 18)));
    for (let i = 0; i < starCount; i++) {
      const sx = ix + 10 + rand() * (iw - 20);
      const sy = iy + 7 + rand() * Math.max(12, ih * 0.32);
      if (Math.hypot(sx - deityX, sy - deityY) < 38 * s) continue;
      const bright = rand() > 0.38;
      const col = bright ? (rand() > 0.4 ? "#f4d872" : "#e3ba4e") : "#8b703d";
      const sr = (bright ? 3.2 + rand() * 2.5 : 2.3 + rand() * 1.9) * s;
      this._drawManuscriptStar(ctx, sx, sy, sr, rand() > 0.45 ? 4 : 3, col, rand);
    }

    // 4. 右上烈焰日轮冠冕神祇（置于顶层卷云之前，下半身隐入云海）
    this._drawPentimentDeity(ctx, deityX, deityY, s * 0.94, rand);

    // 5. 三层横向中世纪手抄本卷云带 + 穿插其中的登天金梯
    const cloudAmp = Math.max(8, ih * 0.072);
    const cloudStep = Math.max(24, Math.min(46, ih * 0.19));
    const yBand1 = cloudTopY;
    const yBand2 = iy + ih * 0.62;
    const yBand3 = iy + ih * 0.84;

    // 第一层卷云 + 穿入星穹的上层金梯
    this._drawManuscriptCloudBand(ctx, ix, ix + iw, yBand1, cloudAmp, cloudStep, s, rand);
    this._drawGoldLadder(
      ctx,
      cx - coreW * 0.12,
      yBand1 + ih * 0.16,
      cx - coreW * 0.085,
      iy + ih * 0.31,
      Math.max(8, 13 * s),
      5,
      s,
      rand,
    );

    // 第二层卷云 + 中右倾斜金梯 + 贯穿左中的主登天金梯
    this._drawManuscriptCloudBand(ctx, ix, ix + iw, yBand2, cloudAmp * 1.04, cloudStep * 1.05, s, rand);
    this._drawGoldLadder(
      ctx,
      cx + coreW * 0.19,
      yBand2 + ih * 0.17,
      cx + coreW * 0.145,
      yBand1 + ih * 0.10,
      Math.max(8, 13 * s),
      6,
      s,
      rand,
    );
    const climberX = cx - coreW * 0.27;
    this._drawGoldLadder(
      ctx,
      climberX + 5 * s,
      iy + ih + 2,
      climberX + 24 * s,
      yBand2 - ih * 0.05,
      Math.max(9, 14 * s),
      7,
      s,
      rand,
    );

    // 第三层卷云 + 右下学者旁金梯
    this._drawManuscriptCloudBand(ctx, ix, ix + iw, yBand3, cloudAmp * 0.96, cloudStep * 0.98, s, rand);
    const scholarX = cx + coreW * 0.28;
    this._drawGoldLadder(
      ctx,
      scholarX - 18 * s,
      iy + ih + 2,
      scholarX - 24 * s,
      yBand2 + ih * 0.11,
      Math.max(8.5, 13 * s),
      6,
      s,
      rand,
    );

    // 6. 前景两位人间人物（左下紫袍登梯女子、右下红袍捧书学者）
    this._drawPentimentClimber(ctx, climberX, iy + ih - 3 * s, s * 0.96, rand);
    this._drawPentimentScholar(ctx, scholarX, iy + ih - 3 * s, s * 0.96, rand);

    ctx.restore();

    // 7. 泥金窄框与手工抖动铁胆墨水双线画框
    ctx.strokeStyle = "#c89e44";
    ctx.lineWidth = Math.max(1.8, pad * 0.42);
    ctx.strokeRect(ix - 1, iy - 1, iw + 2, ih + 2);
    this._inkLine(ctx, ix, iy, ix + iw, iy, rand, Math.max(1.0, 1.3 * s), "#2b1d14", 0.65);
    this._inkLine(ctx, ix + iw, iy, ix + iw, iy + ih, rand, Math.max(1.0, 1.3 * s), "#2b1d14", 0.65);
    this._inkLine(ctx, ix + iw, iy + ih, ix, iy + ih, rand, Math.max(1.0, 1.3 * s), "#2b1d14", 0.65);
    this._inkLine(ctx, ix, iy + ih, ix, iy, rand, Math.max(1.0, 1.3 * s), "#2b1d14", 0.65);
    ctx.strokeStyle = "rgba(68, 46, 28, 0.45)";
    ctx.lineWidth = 0.8;
    ctx.strokeRect(ix - 2.5, iy - 2.5, iw + 5, ih + 5);
  }

  _renderPentimentFrame() {
    const ctx = this.ctx;
    if (!ctx) return;
    const w = this.width;
    const viewH = Math.max(96, Math.min(this.height, this.tankHeight));
    const lightFactor = this.lighting ? 0.78 + 0.22 * this.intensity : 0.64;

    this._buildStaticPentimentPainting(w, viewH);

    ctx.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.clearRect(0, 0, this.width, this.height);

    const glOk = getBackgroundShader().renderPentiment(
      ctx,
      this.pentimentStaticCanvas,
      w,
      viewH,
      this.ratio,
      { light: lightFactor },
    );
    if (!glOk) {
      ctx.drawImage(this.pentimentStaticCanvas, 0, 0, w, viewH);
      if (lightFactor < 0.98) {
        ctx.fillStyle = "rgba(18, 12, 8, " + ((1 - lightFactor) * 0.34).toFixed(3) + ")";
        ctx.fillRect(0, 0, w, viewH);
      }
    }
  }
  // ==========================================================================
  // 模式 6：滨海小城（完全静态 · 清线版画地中海山城 + 马赛克圣殿 + 纹章旗与飞鸦）
  // ==========================================================================
  _drawWoodcutHouse(ctx, x, baseY, w, h, roofH, opts, ink, lw, rand) {
    const wallCol = opts.wall || "#f0e5c8";
    const shadeCol = opts.shade || "#d8c9a4";
    const roofCol = opts.roof || "#de4c2d";
    const wallTop = baseY - h;
    const split = x + w * (opts.split ?? 0.58);

    // 主墙与侧墙
    ctx.fillStyle = wallCol;
    ctx.fillRect(x, wallTop, w, h + 1);
    ctx.fillStyle = shadeCol;
    ctx.fillRect(split, wallTop, x + w - split, h + 1);
    ctx.strokeStyle = ink;
    ctx.lineWidth = lw;
    ctx.strokeRect(x, wallTop, w, h + 1);
    ctx.beginPath();
    ctx.moveTo(split, wallTop);
    ctx.lineTo(split, baseY + 1);
    ctx.stroke();

    // 朱红斜坡瓦顶（配手工墨线瓦格）
    const ridgeL = x + w * 0.20;
    const ridgeR = x + w * 0.84;
    const ridgeY = wallTop - roofH;
    ctx.fillStyle = roofCol;
    ctx.beginPath();
    ctx.moveTo(x - 1.5, wallTop + 0.5);
    ctx.lineTo(ridgeL, ridgeY);
    ctx.lineTo(ridgeR, ridgeY);
    ctx.lineTo(x + w + 1.5, wallTop + 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 瓦垄横线与交错瓦片竖纹
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = "rgba(38, 18, 12, 0.72)";
    ctx.lineWidth = Math.max(0.55, lw * 0.65);
    const rows = Math.max(2, Math.min(4, Math.round(roofH / 3.8)));
    for (let r = 1; r < rows; r++) {
      const ry = ridgeY + (roofH * r) / rows;
      ctx.beginPath();
      ctx.moveTo(x - 2, ry);
      ctx.lineTo(x + w + 2, ry);
      ctx.stroke();
      const step = Math.max(3.2, w / 5);
      for (let tx = x + (r % 2) * (step * 0.5); tx < x + w; tx += step) {
        ctx.beginPath();
        ctx.moveTo(tx, ry - roofH / rows);
        ctx.lineTo(tx - 0.6, ry);
        ctx.stroke();
      }
    }
    ctx.restore();

    // 黑色拱形小窗
    ctx.fillStyle = "#221d1a";
    const winCols = Math.max(1, Math.min(3, Math.floor(w / 7.5)));
    for (let i = 0; i < winCols; i++) {
      if (rand() < 0.22 && winCols > 1) continue;
      const wx = x + ((i + 0.5) / winCols) * (split - x);
      const wy = wallTop + h * 0.34;
      const wr = Math.max(1.1, Math.min(2.1, w * 0.08));
      ctx.beginPath();
      ctx.arc(wx, wy, wr, Math.PI, 0);
      ctx.lineTo(wx + wr, wy + wr * 1.6);
      ctx.lineTo(wx - wr, wy + wr * 1.6);
      ctx.closePath();
      ctx.fill();
    }
  }

  _drawArchRow(ctx, x, y, count, archW, archH, gap, fillCol, ink, lw) {
    ctx.fillStyle = fillCol;
    ctx.strokeStyle = ink;
    ctx.lineWidth = lw;
    for (let i = 0; i < count; i++) {
      const ax = x + i * (archW + gap);
      const r = archW * 0.5;
      ctx.beginPath();
      ctx.arc(ax + r, y + r, r, Math.PI, 0);
      ctx.lineTo(ax + archW, y + archH);
      ctx.lineTo(ax, y + archH);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  _drawHeraldicBanner(ctx, x, y, w, h, kind, s, ink, lw) {
    const notch = h * 0.18;
    ctx.save();
    // 燕尾旗面
    ctx.fillStyle = kind === "sword" ? "#f2ebd6" : "#3a5798";
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x + w * 0.5, y + h - notch);
    ctx.lineTo(x, y + h);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = lw;
    ctx.stroke();

    // 旗内双边饰线
    ctx.strokeStyle = kind === "sword" ? "#5f7086" : "#9db6e6";
    ctx.lineWidth = Math.max(0.6, lw * 0.65);
    ctx.beginPath();
    ctx.moveTo(x + 2 * s, y + 2 * s);
    ctx.lineTo(x + 2 * s, y + h - 3.5 * s);
    ctx.moveTo(x + w - 2 * s, y + 2 * s);
    ctx.lineTo(x + w - 2 * s, y + h - 3.5 * s);
    ctx.stroke();

    const cx = x + w * 0.5;
    const cy = y + h * 0.44;
    if (kind === "sword") {
      // 朱红宝剑与正义天平纹章
      ctx.strokeStyle = "#d94a28";
      ctx.fillStyle = "#d94a28";
      ctx.lineWidth = Math.max(0.95, 1.3 * s);
      ctx.beginPath();
      ctx.moveTo(cx, y + h * 0.14);
      ctx.lineTo(cx, y + h * 0.72);
      ctx.moveTo(cx - w * 0.30, cy - h * 0.08);
      ctx.lineTo(cx + w * 0.30, cy - h * 0.08);
      ctx.stroke();
      // 两侧天平小盘
      ctx.beginPath();
      ctx.arc(cx - w * 0.28, cy + h * 0.05, Math.max(1.5, w * 0.14), 0, Math.PI);
      ctx.arc(cx + w * 0.28, cy + h * 0.05, Math.max(1.5, w * 0.14), 0, Math.PI);
      ctx.fill();
    } else {
      // 金黄展翅翼龙/狮鹫徽章
      ctx.fillStyle = "#ecc552";
      ctx.strokeStyle = "#2b2012";
      ctx.lineWidth = Math.max(0.55, 0.7 * s);
      ctx.beginPath();
      ctx.moveTo(cx, cy - h * 0.14);
      ctx.lineTo(cx + w * 0.32, cy - h * 0.20);
      ctx.lineTo(cx + w * 0.22, cy + h * 0.04);
      ctx.lineTo(cx + w * 0.10, cy + h * 0.18);
      ctx.lineTo(cx, cy + h * 0.08);
      ctx.lineTo(cx - w * 0.10, cy + h * 0.18);
      ctx.lineTo(cx - w * 0.22, cy + h * 0.04);
      ctx.lineTo(cx - w * 0.32, cy - h * 0.20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawWoodcutCrow(ctx, x, y, size, angle) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = "#1c1c1a";
    ctx.beginPath();
    ctx.moveTo(-size * 1.15, -size * 0.18);
    ctx.quadraticCurveTo(-size * 0.45, -size * 0.72, 0, -size * 0.14);
    ctx.quadraticCurveTo(size * 0.48, -size * 0.74, size * 1.18, -size * 0.15);
    ctx.quadraticCurveTo(size * 0.52, -size * 0.10, size * 0.16, size * 0.28);
    ctx.lineTo(0, size * 0.48);
    ctx.lineTo(-size * 0.18, size * 0.26);
    ctx.quadraticCurveTo(-size * 0.54, -size * 0.08, -size * 1.15, -size * 0.18);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  _buildStaticCoastalPainting(w, h) {
    const bakeRatio = Math.min(1.5, Math.max(1, this.ratio || 1));
    const key = "coastal-town-v1:" + w + "x" + h + "@" + bakeRatio;
    if (this.coastalStaticKey === key) return;
    this.coastalStaticKey = key;

    const pw = Math.max(2, Math.round(w * bakeRatio));
    const ph = Math.max(2, Math.round(h * bakeRatio));
    this.coastalStaticCanvas.width = pw;
    this.coastalStaticCanvas.height = ph;
    const ctx = this.coastalStaticCtx;
    ctx.setTransform(bakeRatio, 0, 0, bakeRatio, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const rand = seededRandom(w * 61 + h * 37 + 202605);
    const ink = "#1c1c19";
    const outerPad = Math.max(4, Math.min(8, Math.round(Math.min(w, h) * 0.028)));
    const borderW = Math.max(4, Math.min(7, Math.round(Math.min(w, h) * 0.024)));
    const ix = outerPad + borderW;
    const iy = outerPad + borderW;
    const iw = Math.max(60, w - ix * 2);
    const ih = Math.max(60, h - iy * 2);
    const cx = w * 0.5;
    const coreW = Math.min(iw, Math.max(ih * 2.15, 340));
    const s = Math.max(0.46, Math.min(1.16, ih / 215));
    const lw = Math.max(0.85, 1.15 * s);

    // ------------------------------------------------------------------------
    // 第 1 层：古籍牌面暖米纸底 + 深青灰粗画框
    // ------------------------------------------------------------------------
    ctx.fillStyle = "#efe4c2";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#486e7d";
    ctx.fillRect(outerPad, outerPad, w - outerPad * 2, h - outerPad * 2);
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(1.2, 1.6 * s);
    ctx.strokeRect(outerPad, outerPad, w - outerPad * 2, h - outerPad * 2);

    ctx.save();
    ctx.beginPath();
    ctx.rect(ix, iy, iw, ih);
    ctx.clip();

    // ------------------------------------------------------------------------
    // 第 2 层：灰绿晴空（含淡金罗马数字 V）+ 钴蓝横纹远海 + 帆船与礁石
    // ------------------------------------------------------------------------
    const horizonY = iy + ih * 0.145;
    const seaBotY = iy + ih * 0.255;
    ctx.fillStyle = "#82a89f";
    ctx.fillRect(ix, iy, iw, horizonY - iy + 2);

    // 天空罗马数字 V 与左右细点（呼应塔罗第 V 号牌构图）
    const vX = cx - coreW * 0.16;
    const vY = iy + Math.max(6, (horizonY - iy) * 0.56);
    const vS = Math.max(3.6, 5.4 * s);
    ctx.strokeStyle = "#f2e8c4";
    ctx.fillStyle = "#f2e8c4";
    ctx.lineWidth = Math.max(1.0, 1.3 * s);
    ctx.beginPath();
    ctx.moveTo(vX - vS, vY - vS * 0.72);
    ctx.lineTo(vX + vS, vY - vS * 0.72);
    ctx.moveTo(vX - vS, vY + vS * 0.72);
    ctx.lineTo(vX + vS, vY + vS * 0.72);
    ctx.moveTo(vX - vS * 0.62, vY - vS * 0.68);
    ctx.lineTo(vX, vY + vS * 0.64);
    ctx.lineTo(vX + vS * 0.62, vY - vS * 0.68);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(vX - vS * 1.45, vY, Math.max(0.9, 1.1 * s), 0, Math.PI * 2);
    ctx.arc(vX + vS * 1.45, vY, Math.max(0.9, 1.1 * s), 0, Math.PI * 2);
    ctx.fill();

    // 钴蓝海面与手工波纹排线
    ctx.fillStyle = "#416398";
    ctx.fillRect(ix, horizonY, iw, seaBotY - horizonY + 14);
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(0.8, lw * 0.85);
    ctx.beginPath();
    ctx.moveTo(ix, horizonY);
    ctx.lineTo(ix + iw, horizonY);
    ctx.stroke();
    for (let wy = horizonY + 2.5 * s; wy < seaBotY + 4; wy += Math.max(2.4, 3.2 * s)) {
      ctx.strokeStyle = wy % 2 > 1 ? "rgba(170, 200, 232, 0.36)" : "rgba(28, 46, 82, 0.45)";
      ctx.lineWidth = Math.max(0.6, 0.8 * s);
      for (let wx = ix + 4; wx < ix + iw - 10; wx += 18 + rand() * 24) {
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx + 8 + rand() * 14, wy);
        ctx.stroke();
      }
    }

    // 远海礁石与右侧鼓帆小船
    const drawRock = (rx, ry, rw, rh) => {
      ctx.fillStyle = "#8a9978";
      ctx.beginPath();
      ctx.moveTo(rx - rw, ry);
      ctx.quadraticCurveTo(rx - rw * 0.2, ry - rh, rx + rw * 0.25, ry - rh * 0.92);
      ctx.lineTo(rx + rw, ry);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(0.75, lw * 0.8);
      ctx.stroke();
    };
    drawRock(cx - coreW * 0.30, horizonY + 1, 7 * s, 9 * s);
    drawRock(cx - coreW * 0.06, horizonY + 1, 6 * s, 6 * s);

    const shipX = Math.min(ix + iw - 18 * s, cx + coreW * 0.42);
    const shipY = horizonY + 5 * s;
    ctx.fillStyle = "#5c3d26";
    ctx.beginPath();
    ctx.moveTo(shipX - 7 * s, shipY);
    ctx.lineTo(shipX + 7 * s, shipY);
    ctx.lineTo(shipX + 4.5 * s, shipY + 3.8 * s);
    ctx.lineTo(shipX - 4.5 * s, shipY + 3.8 * s);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(0.7, lw * 0.75);
    ctx.stroke();
    ctx.fillStyle = "#f2e8cc";
    ctx.beginPath();
    ctx.moveTo(shipX, shipY - 11 * s);
    ctx.quadraticCurveTo(shipX - 7.5 * s, shipY - 5 * s, shipX - 1 * s, shipY - 1 * s);
    ctx.lineTo(shipX + 3.5 * s, shipY - 2 * s);
    ctx.quadraticCurveTo(shipX + 1 * s, shipY - 6.5 * s, shipX, shipY - 11 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // ------------------------------------------------------------------------
    // 第 3 层：左侧橄榄绿山丘、中上白墙山顶城堡、右侧岩峰灯塔
    // ------------------------------------------------------------------------
    // 左侧连绵橄榄绿山丘（宽屏自然向左侧延伸）
    ctx.fillStyle = "#b1b462";
    ctx.beginPath();
    ctx.moveTo(ix - 2, seaBotY + 26 * s);
    ctx.lineTo(ix - 2, horizonY + 2 * s);
    ctx.quadraticCurveTo(cx - coreW * 0.42, horizonY - 10 * s, cx - coreW * 0.28, horizonY + 4 * s);
    ctx.quadraticCurveTo(cx - coreW * 0.16, horizonY + 12 * s, cx - coreW * 0.04, seaBotY + 8 * s);
    ctx.lineTo(cx - coreW * 0.04, seaBotY + 26 * s);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = lw;
    ctx.stroke();
    // 山丘等高线版画细纹
    ctx.strokeStyle = "rgba(72, 78, 36, 0.72)";
    ctx.lineWidth = Math.max(0.65, lw * 0.7);
    for (let hIdx = 0; hIdx < 3; hIdx++) {
      const hy = horizonY + (5 + hIdx * 5.2) * s;
      ctx.beginPath();
      ctx.moveTo(ix + 4, hy);
      ctx.quadraticCurveTo(cx - coreW * 0.34, hy - 5 * s, cx - coreW * 0.14, hy + 4 * s);
      ctx.stroke();
    }

    // 右侧赭石岩峰与高耸条纹石灯塔
    const cliffX = cx + coreW * 0.32;
    ctx.fillStyle = "#cbb889";
    ctx.beginPath();
    ctx.moveTo(cliffX - 28 * s, seaBotY + 24 * s);
    ctx.lineTo(cliffX - 18 * s, horizonY + 5 * s);
    ctx.lineTo(cliffX - 5 * s, horizonY - 2 * s);
    ctx.lineTo(cliffX + 12 * s, horizonY - 1 * s);
    ctx.lineTo(ix + iw + 4, seaBotY + 12 * s);
    ctx.lineTo(ix + iw + 4, seaBotY + 26 * s);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = lw;
    ctx.stroke();
    // 岩峰棱线阴影
    for (let k = 0; k < 4; k++) {
      const rx = cliffX - (10 - k * 7) * s;
      ctx.beginPath();
      ctx.moveTo(rx, horizonY + 3 * s);
      ctx.lineTo(rx - 4 * s, seaBotY + 12 * s);
      ctx.stroke();
    }
    // 条纹灯塔
    const lhX = cliffX + 2 * s;
    const lhBaseY = horizonY + 2 * s;
    const lhW = 8.5 * s;
    const lhH = 22 * s;
    ctx.fillStyle = "#f0e6ca";
    ctx.beginPath();
    ctx.moveTo(lhX - lhW * 0.65, lhBaseY);
    ctx.lineTo(lhX - lhW * 0.35, lhBaseY - lhH);
    ctx.lineTo(lhX + lhW * 0.35, lhBaseY - lhH);
    ctx.lineTo(lhX + lhW * 0.65, lhBaseY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#6c848c";
    ctx.fillRect(lhX - lhW * 0.48, lhBaseY - lhH * 0.38, lhW * 0.96, 2.5 * s);
    ctx.fillRect(lhX - lhW * 0.40, lhBaseY - lhH * 0.72, lhW * 0.80, 2.2 * s);
    ctx.fillStyle = "#de5634";
    ctx.beginPath();
    ctx.moveTo(lhX - lhW * 0.42, lhBaseY - lhH);
    ctx.lineTo(lhX, lhBaseY - lhH - 5.5 * s);
    ctx.lineTo(lhX + lhW * 0.42, lhBaseY - lhH);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 中上白墙山顶城堡群（含最高瞭望主塔与城垛）
    const citX = cx + coreW * 0.06;
    const citBaseY = seaBotY + 10 * s;
    const citTowers = [
      { dx: -34, w: 12, h: 24, cap: "crenel" },
      { dx: -20, w: 16, h: 19, cap: "crenel" },
      { dx:  -6, w: 14, h: 27, cap: "crenel" },
      { dx:   8, w: 16, h: 21, cap: "crenel" },
      { dx:  20, w: 12, h: 36, cap: "spire" },
      { dx:  33, w: 14, h: 22, cap: "roof" },
    ];
    for (let i = 0; i < citTowers.length; i++) {
      const t = citTowers[i];
      const tx = citX + t.dx * s;
      const tw = t.w * s;
      const th = t.h * s;
      const ty = citBaseY - th;
      ctx.fillStyle = "#f2e8cc";
      ctx.fillRect(tx, ty, tw, th + 6);
      ctx.fillStyle = "#dcd0ae";
      ctx.fillRect(tx + tw * 0.62, ty, tw * 0.38, th + 6);
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(0.8, lw * 0.9);
      ctx.strokeRect(tx, ty, tw, th + 6);
      if (t.cap === "crenel") {
        for (let m = 0; m < 3; m++) {
          ctx.fillStyle = "#f2e8cc";
          ctx.fillRect(tx + m * (tw / 3), ty - 3 * s, tw / 4.2, 3 * s);
          ctx.strokeRect(tx + m * (tw / 3), ty - 3 * s, tw / 4.2, 3 * s);
        }
      } else if (t.cap === "spire") {
        ctx.fillStyle = "#7a959a";
        ctx.beginPath();
        ctx.moveTo(tx - 1.5 * s, ty);
        ctx.lineTo(tx + tw * 0.5, ty - 11 * s);
        ctx.lineTo(tx + tw + 1.5 * s, ty);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = "#de4b2c";
        ctx.beginPath();
        ctx.moveTo(tx - 1.5 * s, ty);
        ctx.lineTo(tx + tw * 0.5, ty - 7 * s);
        ctx.lineTo(tx + tw + 1.5 * s, ty);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = ink;
      ctx.fillRect(tx + tw * 0.25, ty + 4 * s, Math.max(1.2, 1.8 * s), 4.2 * s);
      ctx.fillRect(tx + tw * 0.55, ty + 4 * s, Math.max(1.2, 1.8 * s), 4.2 * s);
    }

    // ------------------------------------------------------------------------
    // 第 4 层：全宽层叠红瓦白墙地中海阶梯山城（从远到近 3 排无缝延展）
    // ------------------------------------------------------------------------
    const townRows = [
      { y: iy + ih * 0.36, hMin: 11, hMax: 15, wMin: 13, wMax: 19, roof: 7 },
      { y: iy + ih * 0.48, hMin: 15, hMax: 21, wMin: 18, wMax: 27, roof: 10 },
      { y: iy + ih * 0.62, hMin: 20, hMax: 28, wMin: 23, wMax: 35, roof: 13 },
    ];
    const roofPalette = ["#de4a2b", "#e65b35", "#cc3f23", "#e25230"];
    for (let rIdx = 0; rIdx < townRows.length; rIdx++) {
      const row = townRows[rIdx];
      let hx = ix - 8 * s;
      while (hx < ix + iw + 6 * s) {
        const hw = (row.wMin + rand() * (row.wMax - row.wMin)) * s;
        const hh = (row.hMin + rand() * (row.hMax - row.hMin)) * s;
        const rh = row.roof * (0.82 + rand() * 0.36) * s;
        const by = row.y + (rand() - 0.5) * 9 * s;
        this._drawWoodcutHouse(
          ctx,
          hx,
          by,
          hw,
          hh,
          rh,
          {
            wall: rand() > 0.3 ? "#f2e8cc" : "#ebe0be",
            shade: "#d6c7a2",
            roof: roofPalette[Math.floor(rand() * roofPalette.length)],
          },
          ink,
          Math.max(0.75, lw * (0.78 + rIdx * 0.11)),
          rand,
        );
        hx += hw * (0.76 + rand() * 0.26);
      }
    }

    // 中景特色圆顶建筑群（左蓝绿波纹穹顶 + 中红赭穹顶 + 右侧高耸钟楼与红尖塔）
    const midBaseY = iy + ih * 0.72;
    // 左中蓝绿波纹穹顶阁楼
    const dLX = cx - coreW * 0.24;
    const dLW = 30 * s;
    ctx.fillStyle = "#487494";
    ctx.beginPath();
    ctx.arc(dLX, midBaseY - 22 * s, dLW * 0.52, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = lw;
    ctx.stroke();
    ctx.strokeStyle = "#a6b65e";
    ctx.lineWidth = Math.max(1.2, 1.8 * s);
    ctx.beginPath();
    ctx.moveTo(dLX - dLW * 0.44, midBaseY - 26 * s);
    ctx.quadraticCurveTo(dLX, midBaseY - 32 * s, dLX + dLW * 0.44, midBaseY - 26 * s);
    ctx.stroke();
    ctx.fillStyle = "#efe5c6";
    ctx.fillRect(dLX - dLW * 0.54, midBaseY - 22 * s, dLW * 1.08, 28 * s);
    ctx.strokeStyle = ink;
    ctx.lineWidth = lw;
    ctx.strokeRect(dLX - dLW * 0.54, midBaseY - 22 * s, dLW * 1.08, 28 * s);
    this._drawArchRow(ctx, dLX - dLW * 0.44, midBaseY - 19 * s, 4, 4.6 * s, 6.2 * s, 1.9 * s, "#2c241e", ink, Math.max(0.7, lw * 0.8));

    // 右中高耸方钟楼（带暗铜钟与红瓦尖顶）
    const campX = cx + coreW * 0.22;
    const campW = 24 * s;
    const campTopY = iy + ih * 0.39;
    ctx.fillStyle = "#efe4c4";
    ctx.fillRect(campX - campW * 0.5, campTopY, campW, midBaseY - campTopY + 18 * s);
    ctx.fillStyle = "#d6c69e";
    ctx.fillRect(campX + campW * 0.14, campTopY, campW * 0.36, midBaseY - campTopY + 18 * s);
    ctx.strokeStyle = ink;
    ctx.lineWidth = lw;
    ctx.strokeRect(campX - campW * 0.5, campTopY, campW, midBaseY - campTopY + 18 * s);
    // 钟室开口与铜钟
    ctx.fillStyle = "#2b2420";
    ctx.fillRect(campX - campW * 0.30, campTopY + 6 * s, campW * 0.46, 13 * s);
    ctx.fillStyle = "#627688";
    ctx.beginPath();
    ctx.arc(campX - campW * 0.07, campTopY + 14 * s, 3.8 * s, Math.PI, 0);
    ctx.lineTo(campX + campW * 0.10, campTopY + 18 * s);
    ctx.lineTo(campX - campW * 0.24, campTopY + 18 * s);
    ctx.closePath();
    ctx.fill();
    // 钟楼红瓦四坡顶
    ctx.fillStyle = "#de4e2d";
    ctx.beginPath();
    ctx.moveTo(campX - campW * 0.62, campTopY);
    ctx.lineTo(campX, campTopY - 12 * s);
    ctx.lineTo(campX + campW * 0.62, campTopY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 右侧红瓦八角尖塔（带蓝底三角装饰带）
    const turX = cx + coreW * 0.31;
    const turW = 20 * s;
    const turTopY = iy + ih * 0.56;
    ctx.fillStyle = "#efe4c6";
    ctx.fillRect(turX - turW * 0.5, turTopY, turW, iy + ih - turTopY);
    ctx.strokeRect(turX - turW * 0.5, turTopY, turW, iy + ih - turTopY);
    ctx.fillStyle = "#3f5d92";
    ctx.fillRect(turX - turW * 0.5, turTopY, turW, 5.5 * s);
    ctx.strokeRect(turX - turW * 0.5, turTopY, turW, 5.5 * s);
    ctx.fillStyle = "#c95830";
    ctx.beginPath();
    ctx.moveTo(turX - turW * 0.62, turTopY);
    ctx.lineTo(turX, turTopY - 22 * s);
    ctx.lineTo(turX + turW * 0.62, turTopY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // ------------------------------------------------------------------------
    // 第 5 层：前景暖赭色手绘卵石广场路面（全宽贴底）
    // ------------------------------------------------------------------------
    const plazaTopY = iy + ih * 0.80;
    ctx.fillStyle = "#e2bc7d";
    ctx.fillRect(ix, plazaTopY, iw, iy + ih - plazaTopY + 2);
    const cobPal = ["#d99b56", "#cc8242", "#e8c88c", "#d48d4a"];
    for (let cy = plazaTopY + 3 * s; cy < iy + ih + 2; cy += Math.max(4.5, 6.0 * s)) {
      for (let cx2 = ix + 3; cx2 < ix + iw; cx2 += Math.max(6.5, 8.8 * s)) {
        const jx = cx2 + (rand() - 0.5) * 4 * s;
        const jy = cy + (rand() - 0.5) * 2.5 * s;
        const rx = (2.8 + rand() * 2.4) * s;
        const ry = (1.8 + rand() * 1.4) * s;
        ctx.fillStyle = cobPal[Math.floor(rand() * cobPal.length)];
        ctx.strokeStyle = "#98562b";
        ctx.lineWidth = Math.max(0.6, 0.8 * s);
        ctx.beginPath();
        ctx.ellipse(jx, jy, rx, ry, (rand() - 0.5) * 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // ------------------------------------------------------------------------
    // 第 6 层：居中核心圣殿（蓝紫拼花马赛克大穹顶 + 红鳞圆顶 + 爱奥尼柱拱门 + 双纹章石塔）
    // ------------------------------------------------------------------------
    const portalBaseY = iy + ih * 0.94;
    const portalW = Math.min(coreW * 0.25, 84 * s);
    const portalH = Math.min(ih * 0.32, 62 * s);
    const portalTopY = portalBaseY - portalH;
    const domeR = portalW * 0.66;
    const domeBaseY = portalTopY - 8 * s;

    // 1. 后方多瓣拼花马赛克大穹顶（钴蓝 / 紫罗兰 / 暖橘 / 淡熏衣草镶嵌块）
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, domeBaseY + domeR * 0.20, domeR, Math.PI * 1.02, -Math.PI * 0.02);
    ctx.closePath();
    ctx.fillStyle = "#547db8";
    ctx.fill();
    ctx.clip();
    const goreColors = ["#4d7bb8", "#6d589f", "#d27342", "#8876b5", "#5a86c2"];
    for (let g = 0; g < 5; g++) {
      const gx0 = cx - domeR + (g * 2 * domeR) / 5;
      ctx.fillStyle = goreColors[g];
      ctx.beginPath();
      ctx.moveTo(cx, domeBaseY - domeR * 0.82);
      ctx.lineTo(gx0, domeBaseY + domeR * 0.3);
      ctx.lineTo(gx0 + (2 * domeR) / 5, domeBaseY + domeR * 0.3);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(0.75, lw * 0.85);
      ctx.stroke();
    }
    // 马赛克小瓷片手绘网格
    ctx.strokeStyle = "rgba(240, 232, 212, 0.52)";
    ctx.lineWidth = Math.max(0.55, 0.72 * s);
    for (let r = 1; r <= 5; r++) {
      ctx.beginPath();
      ctx.arc(cx, domeBaseY + domeR * 0.20, domeR * (r / 5.5), Math.PI, 0);
      ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(1.1, lw * 1.15);
    ctx.beginPath();
    ctx.arc(cx, domeBaseY + domeR * 0.20, domeR, Math.PI * 1.02, -Math.PI * 0.02);
    ctx.stroke();
    // 穹顶金色宝顶小尖
    ctx.fillStyle = "#e8c456";
    ctx.beginPath();
    ctx.arc(cx, domeBaseY - domeR * 0.82, 3.2 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 2. 前排中央朱红鱼鳞半圆顶
    const redDomeR = portalW * 0.48;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, portalTopY + 3 * s, redDomeR, Math.PI, 0);
    ctx.closePath();
    ctx.fillStyle = "#de472b";
    ctx.fill();
    ctx.clip();
    ctx.strokeStyle = "rgba(88, 22, 12, 0.68)";
    ctx.lineWidth = Math.max(0.55, 0.75 * s);
    for (let ry = portalTopY - redDomeR; ry < portalTopY + 4; ry += Math.max(3.2, 4.2 * s)) {
      for (let rx = cx - redDomeR; rx < cx + redDomeR; rx += Math.max(4.5, 5.8 * s)) {
        ctx.beginPath();
        ctx.arc(rx + ((Math.round(ry) % 2) * 2.5 * s), ry, 2.6 * s, 0, Math.PI);
        ctx.stroke();
      }
    }
    ctx.restore();
    ctx.strokeStyle = ink;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(cx, portalTopY + 3 * s, redDomeR, Math.PI, 0);
    ctx.closePath();
    ctx.stroke();

    // 3. 左右对称双石堡塔（配双层拱廊、亭顶与标志性双纹章旗帜）
    const towerW = Math.max(24 * s, portalW * 0.44);
    const towerH = portalH * 1.24;
    const towerTopY = portalBaseY - towerH;
    const leftTX = cx - portalW * 0.5 - towerW + 3 * s;
    const rightTX = cx + portalW * 0.5 - 3 * s;

    const drawFlankTower = (tx, side) => {
      ctx.fillStyle = "#efe5c6";
      ctx.fillRect(tx, towerTopY, towerW, towerH + 3);
      ctx.fillStyle = "#d8c9a2";
      ctx.fillRect(side < 0 ? tx : tx + towerW * 0.62, towerTopY, towerW * 0.38, towerH + 3);
      ctx.strokeStyle = ink;
      ctx.lineWidth = lw;
      ctx.strokeRect(tx, towerTopY, towerW, towerH + 3);

      // 石砖横缝与上层拱窗
      ctx.strokeStyle = "rgba(62, 52, 38, 0.45)";
      ctx.lineWidth = Math.max(0.55, lw * 0.65);
      for (let sy = towerTopY + 12 * s; sy < portalBaseY; sy += 9 * s) {
        ctx.beginPath();
        ctx.moveTo(tx, sy);
        ctx.lineTo(tx + towerW, sy);
        ctx.stroke();
      }
      this._drawArchRow(
        ctx,
        tx + towerW * 0.14,
        towerTopY + 5 * s,
        side < 0 ? 3 : 2,
        side < 0 ? towerW * 0.19 : towerW * 0.28,
        10 * s,
        towerW * 0.08,
        "#2c241e",
        ink,
        Math.max(0.7, lw * 0.8),
      );

      // 塔顶精致冠亭（左红条纹圆顶、右蓝顶八角亭）
      const capH = 14 * s;
      ctx.fillStyle = "#efe5c6";
      ctx.fillRect(tx + towerW * 0.08, towerTopY - capH, towerW * 0.84, capH);
      ctx.strokeStyle = ink;
      ctx.lineWidth = lw;
      ctx.strokeRect(tx + towerW * 0.08, towerTopY - capH, towerW * 0.84, capH);
      this._drawArchRow(ctx, tx + towerW * 0.18, towerTopY - capH + 4 * s, 3, towerW * 0.16, 7 * s, towerW * 0.07, "#2c241e", ink, Math.max(0.65, lw * 0.7));
      ctx.fillStyle = side < 0 ? "#de5632" : "#44629a";
      ctx.beginPath();
      ctx.arc(tx + towerW * 0.5, towerTopY - capH, towerW * 0.40, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 塔身悬垂纹章旗（左：白底红剑天平；右：蓝底金翼龙）
      const bw = towerW * 0.58;
      const bh = Math.min(towerH * 0.56, 36 * s);
      this._drawHeraldicBanner(
        ctx,
        tx + (towerW - bw) * 0.5,
        towerTopY + 20 * s,
        bw,
        bh,
        side < 0 ? "sword" : "dragon",
        s,
        ink,
        Math.max(0.75, lw * 0.85),
      );
    };
    drawFlankTower(leftTX, -1);
    drawFlankTower(rightTX, 1);

    // 4. 圣殿中央拱门立面（暖赭石额枋 + 爱奥尼卷涡双石柱 + 深邃拱门）
    const pX = cx - portalW * 0.5;
    ctx.fillStyle = "#efe5c6";
    ctx.fillRect(pX, portalTopY, portalW, portalH + 2);
    ctx.strokeStyle = ink;
    ctx.lineWidth = lw;
    ctx.strokeRect(pX, portalTopY, portalW, portalH + 2);

    // 顶部齿饰檐口与暖赭横梁
    ctx.fillStyle = "#e09c46";
    ctx.fillRect(pX - 2 * s, portalTopY, portalW + 4 * s, 8.5 * s);
    ctx.strokeRect(pX - 2 * s, portalTopY, portalW + 4 * s, 8.5 * s);
    ctx.fillStyle = "#efe5c6";
    ctx.fillRect(pX - 3 * s, portalTopY - 3 * s, portalW + 6 * s, 3.5 * s);
    ctx.strokeRect(pX - 3 * s, portalTopY - 3 * s, portalW + 6 * s, 3.5 * s);

    // 左右爱奥尼柱身与卷涡柱头
    const colW = Math.max(5.5, 7.5 * s);
    const colTopY = portalTopY + 8.5 * s;
    const colH = portalBaseY - colTopY + 1;
    const colXs = [pX + 4 * s, pX + portalW - 4 * s - colW];
    for (let ci = 0; ci < 2; ci++) {
      const x0 = colXs[ci];
      ctx.fillStyle = "#f2e9cd";
      ctx.fillRect(x0, colTopY, colW, colH);
      ctx.strokeRect(x0, colTopY, colW, colH);
      ctx.strokeStyle = "rgba(62, 50, 36, 0.55)";
      ctx.lineWidth = Math.max(0.55, lw * 0.65);
      ctx.beginPath();
      ctx.moveTo(x0 + colW * 0.34, colTopY + 4 * s);
      ctx.lineTo(x0 + colW * 0.34, portalBaseY);
      ctx.moveTo(x0 + colW * 0.66, colTopY + 4 * s);
      ctx.lineTo(x0 + colW * 0.66, portalBaseY);
      ctx.stroke();
      // 爱奥尼双卷涡柱头
      ctx.fillStyle = "#f2e9cd";
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(0.75, lw * 0.85);
      ctx.beginPath();
      ctx.arc(x0 - 1.2 * s, colTopY + 2.5 * s, 2.4 * s, 0, Math.PI * 2);
      ctx.arc(x0 + colW + 1.2 * s, colTopY + 2.5 * s, 2.4 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 中央深褐圣殿大拱门
    const doorW = portalW * 0.48;
    const doorR = doorW * 0.5;
    const doorTopY = portalTopY + 18 * s;
    ctx.fillStyle = "#3c2c24";
    ctx.beginPath();
    ctx.arc(cx, doorTopY + doorR, doorR, Math.PI, 0);
    ctx.lineTo(cx + doorR, portalBaseY + 2);
    ctx.lineTo(cx - doorR, portalBaseY + 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(1.0, lw * 1.1);
    ctx.stroke();
    // 外环浅石拱券线
    ctx.strokeStyle = "#8a7254";
    ctx.lineWidth = Math.max(0.75, lw * 0.8);
    ctx.beginPath();
    ctx.arc(cx, doorTopY + doorR, doorR + 2.8 * s, Math.PI, 0);
    ctx.stroke();

    // ------------------------------------------------------------------------
    // 第 7 层：掠过红瓦屋顶与圣殿上空的 5 只手绘黑鸦（纯建筑全景 + 飞鸟）
    // ------------------------------------------------------------------------
    const crows = [
      { x: cx + coreW * 0.08, y: iy + ih * 0.34, sz: 5.2, a: -0.22 },
      { x: cx + coreW * 0.05, y: iy + ih * 0.43, sz: 5.8, a:  0.18 },
      { x: cx - coreW * 0.14, y: iy + ih * 0.38, sz: 4.5, a:  0.12 },
      { x: cx + coreW * 0.27, y: iy + ih * 0.28, sz: 4.2, a: -0.15 },
      { x: cx - coreW * 0.29, y: iy + ih * 0.26, sz: 4.0, a:  0.24 },
    ];
    for (let i = 0; i < crows.length; i++) {
      this._drawWoodcutCrow(ctx, crows[i].x, crows[i].y, crows[i].sz * s, crows[i].a);
    }

    ctx.restore();

    // 内框清线墨边收尾
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(1.1, 1.45 * s);
    ctx.strokeRect(ix, iy, iw, ih);
  }

  _renderCoastalTownFrame() {
    const ctx = this.ctx;
    if (!ctx) return;
    const w = this.width;
    const viewH = Math.max(96, Math.min(this.height, this.tankHeight));
    const lightFactor = this.lighting ? 0.78 + 0.22 * this.intensity : 0.64;

    this._buildStaticCoastalPainting(w, viewH);

    ctx.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.clearRect(0, 0, this.width, this.height);

    const glOk = getBackgroundShader().renderCoastalTown(
      ctx,
      this.coastalStaticCanvas,
      w,
      viewH,
      this.ratio,
      { light: lightFactor },
    );
    if (!glOk) {
      ctx.drawImage(this.coastalStaticCanvas, 0, 0, w, viewH);
      if (lightFactor < 0.98) {
        ctx.fillStyle = "rgba(22, 16, 10, " + ((1 - lightFactor) * 0.30).toFixed(3) + ")";
        ctx.fillRect(0, 0, w, viewH);
      }
    }
  }
  renderOnce() {
    if (this.destroyed || !this.visible || !this.width || !this.height) return;
    if (this.mode === 'cyberpunk') {
      this._renderCyberpunkFrame();
    } else if (this.mode === 'elden-ring') {
      this._renderEldenFrame();
    } else if (this.mode === 'starry-night') {
      this._renderStarryNightFrame();
    } else if (this.mode === 'pentiment') {
      this._renderPentimentFrame();
    } else if (this.mode === 'coastal-town') {
      this._renderCoastalTownFrame();
    } else {
      this._renderSubmarineFrame();
    }
  }

  _startLoop() {
    if (this.rafId || this.destroyed || document.hidden || this.mode === 'starry-night' || this.mode === 'pentiment' || this.mode === 'coastal-town') return;
    const step = (now) => {
      this.rafId = 0;
      if (this.destroyed || document.hidden || !this.visible || this.mode === 'none' || this.mode === 'starry-night' || this.mode === 'pentiment' || this.reducedMotion || this.mode === 'coastal-town') return;
      const interval = this.mode === 'aquarium' ? SUB_FRAME_INTERVAL_MS : this.mode === 'starry-night' ? 75 : this.mode === 'cyberpunk' ? CYBER_PIXEL_INTERVAL_MS : CYBER_FRAME_INTERVAL_MS;
      if (!this.lastFrameTime || now - this.lastFrameTime >= interval) {
        this.lastFrameTime = now;
        this.tick += 1;
        this.renderOnce();
      }
      this.rafId = requestAnimationFrame(step);
    };
    this.rafId = requestAnimationFrame(step);
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.pause();
    document.removeEventListener('visibilitychange', this._onVisibilityChange);
    this._cachedCanvasRect = null;
    this.fish = [];
    this.distantFish = [];
    this.kelp = [];
    this.bubbles = [];
    this.plankton = [];
    this.cyberBlinkWindows = [];
    this.cyberFloaters = [];
    this.cyberLayout = null;
    for (const c of [
      this.staticCanvas,
      this.farRidgeCanvas,
      this.nearReefCanvas,
      this.frameCanvas,
            this.cyberStaticCanvas,
      this.cyberCompositeCanvas,
      this.eldenStaticCanvas,
      this.starryStaticCanvas,
      this.pentimentStaticCanvas,
      this.coastalStaticCanvas
    ]) {
      c.width = 1;
      c.height = 1;
    }
  }
}

module.exports = { PaperBackdropLayer };
