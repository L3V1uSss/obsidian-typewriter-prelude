'use strict';

// CYBERPUNK_2077_V5_NOBORDER
const PIXEL_SIZE = 3;
const SUB_FRAME_INTERVAL_MS = 85;   // ~12fps 像素潜艇节奏
const CYBER_FRAME_INTERVAL_MS = 50; // ~20fps 高清雨夜节奏
const DEEP_SEA_BLUE = '#0f386b';
const TERRAIN_TILE_W = 256;

const SPEED_FAR_RIDGE = 0.08;
const SPEED_NEAR_REEF = 0.24;
const SPEED_CRUISE_BIAS = 0.14;

const WEEKDAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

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

    // 悬停玻璃时钟状态（仅赛博朋克模式生效）
    this.isHovered = false;
    this.clockOpacity = 0;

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
    this.cyberStaticKey = '';
    this.cyberEntityKey = '';

    this.windowRect = { x: 8, y: 5, w: 100, h: 40, r: 8 };
    this.fish = [];
    this.distantFish = [];
    this.kelp = [];
    this.bubbles = [];
    this.plankton = [];

    // 赛博朋克动态实体
    this.rain = [];
    this.spinners = [];
    this.beacons = [];
    this.flickerSigns = [];
    this.twinkleWindows = [];
    this.rocket = { phase: 0.16, speed: 0.0032 };

    this._onPointerMove = (e) => {
      if (this.destroyed || !this.visible || this.mode !== 'cyberpunk') {
        this.isHovered = false;
        return;
      }
      const rect = this.canvas.getBoundingClientRect();
      const lx = e.clientX - rect.left;
      const ly = e.clientY - rect.top;
      const inside =
        lx >= 0 &&
        lx <= rect.width &&
        ly >= 0 &&
        ly <= Math.min(rect.height, this.paperTop);
      if (inside !== this.isHovered) {
        this.isHovered = inside;
        if (this.reducedMotion) {
          this.clockOpacity = inside ? 1 : 0;
          this.renderOnce();
        }
      }
    };
    this._onWindowBlur = () => {
      if (this.isHovered) {
        this.isHovered = false;
        if (this.reducedMotion) {
          this.clockOpacity = 0;
          this.renderOnce();
        }
      }
    };
    window.addEventListener('pointermove', this._onPointerMove, { passive: true });
    window.addEventListener('blur', this._onWindowBlur);
  }

  resize(width, height, ratio = 1) {
    if (this.destroyed) return;
    this.width = Math.max(1, Math.round(width));
    this.height = Math.max(1, Math.round(height));
    this.ratio = Math.min(2, ratio || 1);
    this.staticKey = '';
    this.cyberStaticKey = '';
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
          : 'aquarium';
    const visible = !!(state.visible && mode !== 'none' && state.paperTop > 0.5);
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
      this.isHovered = false;
      this.clockOpacity = 0;
      this.pause();
      this.canvas.style.display = 'none';
      return;
    }

    this.canvas.style.display = 'block';
    this.canvas.style.imageRendering = mode === 'aquarium' ? 'pixelated' : 'auto';

    const clipBottom = Math.max(0, Math.floor(this.height - (state.paperTop + 4)));
    this.canvas.style.clipPath = 'inset(0 0 ' + clipBottom + 'px 0)';

    // 强制校验物理像素尺寸，彻底避免 HTML <canvas> 默认 300x150 导致的缩放错误
    const sizeChanged = this._prepareCanvas();
    if (modeChanged || tankHChanged || sizeChanged) {
      this.staticKey = '';
      this.cyberStaticKey = '';
    }

    if (this.reducedMotion) {
      this.pause();
      this.renderOnce();
    } else {
      if (modeChanged || tankHChanged || sizeChanged || lightChanged || !this.rafId) {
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
  // 模式 2：赛博朋克 2077（全幅无边框夜之城雨夜 + 闪烁霓虹 + 升空火箭 + 悬停时钟）
  // ==========================================================================
  _initCyberEntities(w, h) {
    const key = w + 'x' + h;
    if (this.cyberEntityKey === key && this.rain.length) return;
    this.cyberEntityKey = key;
    const rand = seededRandom(w * 29 + h * 13 + 2077);

    // 1. 双景深微斜夜雨雨丝（全幅覆盖）
    this.rain = [];
    const dropCount = Math.max(42, Math.min(84, Math.floor(w / 12)));
    for (let i = 0; i < dropCount; i++) {
      const near = i % 3 === 0;
      this.rain.push({
        x: rand() * w,
        y: rand() * h,
        len: near ? (14 + rand() * 14) : (7 + rand() * 8),
        vy: near ? (7.5 + rand() * 4.5) : (4.0 + rand() * 2.5),
        vx: near ? -0.9 : -0.45,
        alpha: near ? (0.16 + rand() * 0.14) : (0.07 + rand() * 0.07)
      });
    }

    // 2. 远景穿梭浮空车（微弱尾灯光点）
    this.spinners = [];
    for (let i = 0; i < 6; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      this.spinners.push({
        x: rand() * w,
        y: h * (0.30 + rand() * 0.40),
        vx: dir * (0.45 + rand() * 0.75),
        color: dir > 0 ? '#ff4d6d' : '#6cf0ff',
        size: 1.4 + rand() * 1.1
      });
    }

    // 3. 摩天楼顶闪烁航空警示红灯
    this.beacons = [
      { x: w * 0.13, y: h * 0.09, phase: 0.2, speed: 0.09 },
      { x: w * 0.29, y: h * 0.18, phase: 1.9, speed: 0.07 },
      { x: w * 0.65, y: h * 0.14, phase: 3.1, speed: 0.11 },
      { x: w * 0.84, y: h * 0.10, phase: 4.5, speed: 0.08 }
    ];

    // 4. 少量随机明灭写字楼窗灯
    this.twinkleWindows = [];
    for (let i = 0; i < 18; i++) {
      const leftSide = i < 9;
      const x = leftSide ? (w * (0.09 + rand() * 0.24)) : (w * (0.62 + rand() * 0.34));
      const y = h * (0.18 + rand() * 0.68);
      this.twinkleWindows.push({
        x,
        y,
        w: 3 + rand() * 4,
        h: 1.8 + rand() * 1.4,
        color: rand() > 0.45 ? '#ffe082' : '#7aeaff',
        phase: rand() * Math.PI * 2,
        speed: 0.04 + rand() * 0.07
      });
    }

    // 5. 标志性霓虹招牌闪烁配置
    this.flickerSigns = [
      {
        kind: 'left-banner',
        x: w * 0.125,
        y: h * 0.68,
        w: w * 0.115,
        h: Math.max(10, h * 0.085),
        phase: 0.4
      },
      {
        kind: 'mid-board',
        x: w * 0.382,
        y: h * 0.48,
        w: w * 0.048,
        h: Math.max(8, h * 0.058),
        color: '#4de8ff',
        phase: 1.2
      },
      {
        kind: 'mid-board',
        x: w * 0.442,
        y: h * 0.49,
        w: w * 0.042,
        h: Math.max(8, h * 0.054),
        color: '#80f5ff',
        phase: 2.6
      },
      {
        kind: 'mid-board',
        x: w * 0.506,
        y: h * 0.485,
        w: w * 0.048,
        h: Math.max(8, h * 0.058),
        color: '#ffd966',
        phase: 3.8
      },
      {
        kind: 'right-pillar',
        x: w * 0.708,
        y: h * 0.22,
        w: Math.max(8, w * 0.022),
        h: h * 0.48,
        phase: 0.9
      },
      {
        kind: 'right-screen',
        x: w * 0.895,
        y: h * 0.15,
        w: Math.max(16, w * 0.055),
        h: h * 0.35,
        phase: 2.1
      }
    ];
  }

  _buildStaticCyberLayers(w, h) {
    const key = 'cyber-noborder:' + w + 'x' + h + '@' + this.ratio;
    if (this.cyberStaticKey === key) return;
    this.cyberStaticKey = key;

    const pw = Math.max(1, Math.round(w * this.ratio));
    const ph = Math.max(1, Math.round(h * this.ratio));

    this.cyberStaticCanvas.width = pw;
    this.cyberStaticCanvas.height = ph;
    const ctx = this.cyberStaticCtx;
    ctx.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // 1. 深邃夜空渐变（全幅铺满，无边框）
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#030817');
    sky.addColorStop(0.52, '#071430');
    sky.addColorStop(0.84, '#0c224a');
    sky.addColorStop(1, '#102d5c');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // 地平线冷青蓝城市光污染微晕
    const horizonGlow = ctx.createRadialGradient(
      w * 0.5,
      h * 0.90,
      w * 0.05,
      w * 0.5,
      h * 0.90,
      w * 0.62
    );
    horizonGlow.addColorStop(0, 'rgba(62, 185, 255, 0.22)');
    horizonGlow.addColorStop(0.5, 'rgba(28, 92, 178, 0.10)');
    horizonGlow.addColorStop(1, 'rgba(3, 8, 23, 0)');
    ctx.fillStyle = horizonGlow;
    ctx.fillRect(0, 0, w, h);

    const rand = seededRandom(w * 17 + h * 31 + 2077);

    // 2. 远景天际线剪影
    ctx.fillStyle = '#061129';
    const farCount = 16;
    for (let i = 0; i < farCount; i++) {
      const bx = (i / farCount) * w - 6;
      const bw = (w / farCount) * (0.75 + rand() * 0.7);
      const centerDist = Math.abs((bx + bw * 0.5 - w * 0.5) / (w * 0.5));
      const bh = h * (0.24 + rand() * 0.30) * (centerDist < 0.22 ? 0.55 : 1);
      ctx.fillRect(bx, h - bh, bw, bh + 8);
    }

    // 3. 左侧标志性斜梁巨构与暖黄窗格大厦
    const leftEdgeW = w * 0.095;
    ctx.fillStyle = '#081834';
    ctx.fillRect(0, 0, leftEdgeW, h);
    ctx.fillStyle = 'rgba(72, 224, 255, 0.62)';
    const gridRows = 16;
    for (let r = 0; r < gridRows; r++) {
      const gy = 6 + r * (h / gridRows);
      if (r % 5 === 2) continue;
      const blockH = Math.max(2, (h / gridRows) * 0.42);
      ctx.fillRect(leftEdgeW * 0.18, gy, leftEdgeW * 0.56, blockH);
    }

    const ltX = w * 0.11;
    const ltW = w * 0.22;
    ctx.fillStyle = '#07142b';
    ctx.fillRect(ltX, h * 0.01, ltW * 0.76, h);
    ctx.fillStyle = '#0d2042';
    ctx.beginPath();
    ctx.moveTo(ltX + ltW * 0.05, h * 0.40);
    ctx.lineTo(ltX + ltW * 0.95, h * 0.11);
    ctx.lineTo(ltX + ltW * 1.15, h * 0.32);
    ctx.lineTo(ltX + ltW * 0.22, h * 0.50);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 224, 125, 0.72)';
    for (let i = 0; i < 9; i++) {
      const wy = h * (0.04 + i * 0.032);
      const ww = ltW * (0.22 + (i % 3) * 0.06);
      ctx.fillRect(ltX + ltW * 0.36, wy, ww, 2.2);
    }

    // 左下宽体梯形商厦 + 暖黄横排灯窗
    const lbX = w * 0.07;
    const lbY = h * 0.42;
    const lbW = w * 0.28;
    const lbH = h * 0.58;
    ctx.fillStyle = '#081730';
    ctx.beginPath();
    ctx.moveTo(lbX + lbW * 0.08, lbY);
    ctx.lineTo(lbX + lbW * 0.82, lbY);
    ctx.lineTo(lbX + lbW, lbY + lbH);
    ctx.lineTo(lbX, lbY + lbH);
    ctx.closePath();
    ctx.fill();

    for (let row = 0; row < 11; row++) {
      const wy = lbY + 10 + row * ((lbH - 18) / 11);
      if (row === 4 || row === 5) continue;
      const spanStart = lbX + lbW * 0.12;
      const spanW = lbW * (0.64 + (row / 11) * 0.18);
      for (let seg = 0; seg < 12; seg++) {
        if (rand() < 0.26) continue;
        const sx = spanStart + (seg / 12) * spanW;
        const sw = (spanW / 12) * 0.68;
        ctx.fillStyle = rand() > 0.22 ? 'rgba(255, 220, 118, 0.75)' : 'rgba(110, 232, 255, 0.65)';
        ctx.fillRect(sx, wy, sw, 2.2);
      }
    }

    // 4. 右侧夜之城摩天楼群
    const rightTowers = [
      { rx: 0.61, rw: 0.08, ry: 0.23, col: '#07142b' },
      { rx: 0.68, rw: 0.10, ry: 0.11, col: '#081834' },
      { rx: 0.77, rw: 0.09, ry: 0.17, col: '#061126' },
      { rx: 0.85, rw: 0.15, ry: 0.03, col: '#081732' }
    ];
    for (let i = 0; i < rightTowers.length; i++) {
      const t = rightTowers[i];
      const tx = w * t.rx;
      const tw = w * t.rw;
      const ty = h * t.ry;
      const th = h - ty + 6;
      ctx.fillStyle = t.col;
      ctx.fillRect(tx, ty, tw, th);

      const cols = Math.max(3, Math.floor(tw / 8));
      const rows = Math.max(6, Math.floor(th / 7));
      for (let r = 1; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (rand() < 0.72) continue;
          const wx = tx + 4 + c * ((tw - 8) / cols);
          const wy = ty + 6 + r * ((th - 10) / rows);
          ctx.fillStyle = rand() > 0.4 ? 'rgba(90, 218, 255, 0.55)' : 'rgba(255, 206, 112, 0.5)';
          ctx.fillRect(wx, wy, 2.6, 1.8);
        }
      }
    }

    // 右侧小叠层紫红/蓝紫霓虹牌
    const stackX = w * 0.645;
    const stackColors = ['#7c4dff', '#ff4d94', '#38d9ff'];
    for (let i = 0; i < 3; i++) {
      const sy = h * (0.46 + i * 0.095);
      const sw = w * 0.042;
      const sh = Math.max(6, h * 0.048);
      ctx.save();
      ctx.shadowColor = stackColors[i];
      ctx.shadowBlur = 10;
      ctx.fillStyle = stackColors[i];
      ctx.globalAlpha = 0.72;
      ctx.fillRect(stackX, sy, sw, sh);
      ctx.restore();
    }

    // 中央远景航天港发射台底座
    const padX = w * 0.455;
    const padW = w * 0.09;
    const padY = h * 0.86;
    ctx.fillStyle = '#07152e';
    ctx.fillRect(padX, padY, padW, h - padY + 4);
    ctx.fillStyle = 'rgba(130, 225, 255, 0.45)';
    ctx.fillRect(padX + padW * 0.25, padY + 2, padW * 0.5, 1.5);
  }

  _drawCyberRocket(ctx, w, h) {
    if (!this.reducedMotion) {
      this.rocket.phase = (this.rocket.phase + this.rocket.speed) % 1;
    }
    const p = this.rocket.phase;
    if (p > 0.8) return;

    const t = p / 0.8;
    const ease = t * t * 0.35 + t * 0.65;
    const rx = w * 0.50;
    const startY = h * 0.87;
    const endY = h * 0.08;
    const ry = startY - (startY - endY) * ease;

    const fadeIn = Math.min(1, t / 0.08);
    const fadeOut = t > 0.78 ? Math.max(0, 1 - (t - 0.78) / 0.22) : 1;
    const alpha = fadeIn * fadeOut;
    if (alpha <= 0.01) return;

    const flicker = 0.88 + 0.12 * Math.sin(this.tick * 1.7);
    const trailLen = Math.min(startY - ry, Math.max(22, h * 0.36));

    ctx.save();
    ctx.globalAlpha = alpha;

    const smokeGrad = ctx.createLinearGradient(rx, ry, rx, ry + trailLen);
    smokeGrad.addColorStop(0, 'rgba(255, 244, 214, 0.88)');
    smokeGrad.addColorStop(0.18, 'rgba(255, 198, 120, 0.52)');
    smokeGrad.addColorStop(0.55, 'rgba(130, 205, 255, 0.22)');
    smokeGrad.addColorStop(1, 'rgba(80, 150, 220, 0)');
    ctx.fillStyle = smokeGrad;
    ctx.beginPath();
    ctx.moveTo(rx - 1.2, ry + 1);
    ctx.lineTo(rx + 1.2, ry + 1);
    ctx.lineTo(rx + 4.8 * flicker, ry + trailLen);
    ctx.lineTo(rx - 4.8 * flicker, ry + trailLen);
    ctx.closePath();
    ctx.fill();

    const flameGlow = ctx.createRadialGradient(rx, ry + 2, 0.5, rx, ry + 2, 13 * flicker);
    flameGlow.addColorStop(0, 'rgba(255, 252, 235, 0.95)');
    flameGlow.addColorStop(0.35, 'rgba(255, 206, 128, 0.55)');
    flameGlow.addColorStop(1, 'rgba(110, 210, 255, 0)');
    ctx.fillStyle = flameGlow;
    ctx.beginPath();
    ctx.arc(rx, ry + 2, 13 * flicker, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(rx, ry - 6);
    ctx.lineTo(rx + 1.5, ry + 1);
    ctx.lineTo(rx - 1.5, ry + 1);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  _drawCyberFlickerLights(ctx) {
    const t = this.tick;

    // 1. 写字楼随机微弱闪烁窗灯
    for (let i = 0; i < this.twinkleWindows.length; i++) {
      const tw = this.twinkleWindows[i];
      const on = Math.sin(t * tw.speed + tw.phase) > 0.15;
      if (!on) continue;
      ctx.fillStyle = tw.color;
      ctx.globalAlpha = 0.65;
      ctx.fillRect(tw.x, tw.y, tw.w, tw.h);
    }
    ctx.globalAlpha = 1;

    // 2. 霓虹招牌呼吸与电流微闪
    for (let i = 0; i < this.flickerSigns.length; i++) {
      const s = this.flickerSigns[i];
      const wave = 0.82 + 0.18 * Math.sin(t * 0.12 + s.phase);
      const glitch = Math.sin(t * 1.9 + s.phase * 7.3) > 0.965 ? 0.42 : 1;
      const power = wave * glitch;

      ctx.save();
      if (s.kind === 'left-banner') {
        ctx.globalAlpha = 0.85 * power;
        ctx.shadowColor = '#ff3d6e';
        ctx.shadowBlur = 12;
        ctx.fillStyle = '#ff3d6e';
        ctx.fillRect(s.x, s.y, s.w, s.h * 0.34);
        ctx.shadowColor = '#3ceeff';
        ctx.fillStyle = '#3ceeff';
        ctx.fillRect(s.x, s.y + s.h * 0.52, s.w, s.h * 0.34);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(s.x + s.w * 0.32, s.y + s.h * 0.16, s.w * 0.36, s.h * 0.62);
      } else if (s.kind === 'mid-board') {
        ctx.globalAlpha = 0.78 * power;
        ctx.shadowColor = s.color;
        ctx.shadowBlur = 14;
        ctx.fillStyle = s.color;
        ctx.fillRect(s.x, s.y, s.w, s.h);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.fillRect(s.x + 2, s.y + 2, s.w - 4, s.h * 0.45);
      } else if (s.kind === 'right-pillar') {
        ctx.globalAlpha = 0.88 * power;
        ctx.shadowColor = '#2eeeff';
        ctx.shadowBlur = 20;
        const pGrad = ctx.createLinearGradient(s.x, s.y, s.x, s.y + s.h);
        pGrad.addColorStop(0, '#9cfaff');
        pGrad.addColorStop(0.55, '#29dfff');
        pGrad.addColorStop(1, '#3c6eff');
        ctx.fillStyle = pGrad;
        ctx.fillRect(s.x, s.y, s.w, s.h);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
        ctx.fillRect(s.x + s.w * 0.3, s.y + 4, s.w * 0.4, s.h - 8);
      } else if (s.kind === 'right-screen') {
        ctx.globalAlpha = 0.86 * power;
        ctx.shadowColor = '#2ce8ff';
        ctx.shadowBlur = 22;
        ctx.fillStyle = '#3beaff';
        ctx.beginPath();
        ctx.moveTo(s.x, s.y + 6);
        ctx.lineTo(s.x + s.w, s.y);
        ctx.lineTo(s.x + s.w, s.y + s.h - 6);
        ctx.lineTo(s.x, s.y + s.h);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(225, 252, 255, 0.78)';
        ctx.beginPath();
        ctx.moveTo(s.x + 3, s.y + 10);
        ctx.lineTo(s.x + s.w - 3, s.y + 5);
        ctx.lineTo(s.x + s.w - 3, s.y + s.h * 0.52);
        ctx.lineTo(s.x + 3, s.y + s.h * 0.56);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // 3. 摩天楼顶闪烁航空红灯
    for (let i = 0; i < this.beacons.length; i++) {
      const b = this.beacons[i];
      const glow = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * b.speed + b.phase));
      ctx.save();
      ctx.globalAlpha = glow;
      ctx.fillStyle = '#ff3b5c';
      ctx.shadowColor = '#ff3b5c';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  _drawCyberHoverClock(ctx, w, h) {
    const target = this.isHovered ? 1 : 0;
    if (this.reducedMotion) {
      this.clockOpacity = target;
    } else {
      this.clockOpacity += (target - this.clockOpacity) * 0.18;
      if (Math.abs(target - this.clockOpacity) < 0.005) this.clockOpacity = target;
    }
    if (this.clockOpacity <= 0.01) return;

    const now = new Date();
    const dayStr = WEEKDAYS[now.getDay()].split('').join(' ');
    const dd = String(now.getDate()).padStart(2, '0');
    const dateStr = dd + ' ' + MONTHS[now.getMonth()] + ' ' + now.getFullYear();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const timeStr = '-' + hh + ':' + mm + '-';

    const cx = w * 0.5;
    const baseY = Math.max(26, h * 0.22);
    const scale = Math.max(0.72, Math.min(1.12, h / 210));

    ctx.save();
    ctx.globalAlpha = this.clockOpacity;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(72, 224, 255, 0.55)';
    ctx.shadowBlur = 10;

    ctx.fillStyle = 'rgba(236, 248, 255, 0.94)';
    ctx.font = '300 ' + Math.round(22 * scale) + 'px "Segoe UI", "Helvetica Neue", Arial, sans-serif';
    ctx.fillText(dayStr, cx, baseY);

    ctx.shadowBlur = 5;
    ctx.fillStyle = 'rgba(186, 226, 255, 0.82)';
    ctx.font = '400 ' + Math.round(10 * scale) + 'px "Segoe UI", "Helvetica Neue", Arial, sans-serif';
    ctx.fillText(dateStr, cx, baseY + 18 * scale);

    ctx.shadowBlur = 8;
    ctx.fillStyle = 'rgba(232, 248, 255, 0.92)';
    ctx.font = '500 ' + Math.round(15 * scale) + 'px "Consolas", "Segoe UI", monospace';
    ctx.fillText(timeStr, cx, baseY + 35 * scale);

    ctx.restore();
  }

  _renderCyberpunkFrame() {
    const ctx = this.ctx;
    if (!ctx) return;
    const w = this.width;
    const viewH = Math.max(96, Math.min(this.height, this.tankHeight));

    this._buildStaticCyberLayers(w, viewH);

    ctx.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.clearRect(0, 0, this.width, this.height);

    // 1. 全幅无边框夜之城静景底图
    ctx.drawImage(this.cyberStaticCanvas, 0, 0, w, viewH);

    // 2. 远景穿梭浮空车微光点
    for (let i = 0; i < this.spinners.length; i++) {
      const sp = this.spinners[i];
      if (!this.reducedMotion) {
        sp.x += sp.vx;
        if (sp.vx > 0 && sp.x > w + 10) sp.x = -10;
        if (sp.vx < 0 && sp.x < -10) sp.x = w + 10;
      }
      ctx.fillStyle = sp.color;
      ctx.globalAlpha = 0.72;
      ctx.fillRect(sp.x, sp.y, sp.size * 2.2, sp.size * 0.9);
    }
    ctx.globalAlpha = 1;

    // 3. 中央轨道火箭冉冉升起
    this._drawCyberRocket(ctx, w, viewH);

    // 4. 写字楼窗灯、霓虹招牌微闪与楼顶航空红灯
    this._drawCyberFlickerLights(ctx);

    // 5. 微斜细密夜雨
    ctx.lineCap = 'round';
    ctx.lineWidth = 1;
    for (let i = 0; i < this.rain.length; i++) {
      const d = this.rain[i];
      if (!this.reducedMotion) {
        d.x += d.vx;
        d.y += d.vy;
        if (d.y > viewH + 12 || d.x < -12) {
          d.y = -8 - (i % 7) * 4;
          d.x = ((d.x * 1.19 + 47 + this.tick * 3) % Math.max(20, w + 16));
        }
      }
      ctx.strokeStyle = 'rgba(155, 224, 255, ' + d.alpha.toFixed(3) + ')';
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x + d.vx * 1.8, d.y + d.len);
      ctx.stroke();
    }

    // 6. 鼠标悬停才淡入显示的玻璃全息时钟
    this._drawCyberHoverClock(ctx, w, viewH);

    // 7. 灯光氛围联动
    const dimAlpha = this.lighting ? Math.max(0, (1 - this.intensity) * 0.22) : 0.42;
    if (dimAlpha > 0.01) {
      ctx.fillStyle = 'rgba(3, 8, 20, ' + dimAlpha.toFixed(3) + ')';
      ctx.fillRect(0, 0, w, viewH);
    }
  }

  renderOnce() {
    if (this.destroyed || !this.visible || !this.width || !this.height) return;
    if (this.mode === 'cyberpunk') {
      this._renderCyberpunkFrame();
    } else {
      this._renderSubmarineFrame();
    }
  }

  _startLoop() {
    if (this.rafId || this.destroyed) return;
    const step = (now) => {
      this.rafId = 0;
      if (this.destroyed || !this.visible || this.mode === 'none' || this.reducedMotion) return;
      const interval = this.mode === 'cyberpunk' ? CYBER_FRAME_INTERVAL_MS : SUB_FRAME_INTERVAL_MS;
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
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('blur', this._onWindowBlur);
    this.fish = [];
    this.distantFish = [];
    this.kelp = [];
    this.bubbles = [];
    this.plankton = [];
    this.rain = [];
    this.spinners = [];
    this.beacons = [];
    this.flickerSigns = [];
    this.twinkleWindows = [];
    for (const c of [
      this.staticCanvas,
      this.farRidgeCanvas,
      this.nearReefCanvas,
      this.frameCanvas,
      this.cyberStaticCanvas
    ]) {
      c.width = 1;
      c.height = 1;
    }
  }
}

module.exports = { PaperBackdropLayer };
