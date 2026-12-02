/* tn-patch:theater-transition-v2 */
// True Static Pre-Rendered Independent Left & Right Victorian Theater Wings v3
// - Pre-renders velvet drapery & walnut desk into static left/right canvases once
// - Sidebar collapse/expand ONLY adjusts CSS clip-box widths (0 canvas reallocs, 0 redraws per frame)
// - Drapery folds & walnut grain stay stationary in screen space as sidebars glide away

const CURTAIN_PALETTES = {
  burgundy: {
    id: "burgundy",
    name: "勃艮第酒红丝绒",
    enName: "Victorian Burgundy Velvet",
    deep: [34, 7, 13],
    mid: [82, 16, 29],
    highlight: [132, 30, 48],
    gold: "#c8a256",
    goldBright: "#ebd08b",
    goldDark: "#705421",
  },
  emerald: {
    id: "emerald",
    name: "孔雀墨绿丝绒",
    enName: "Peacock Emerald Velvet",
    deep: [6, 26, 22],
    mid: [14, 62, 52],
    highlight: [28, 102, 85],
    gold: "#c8a45a",
    goldBright: "#ebd393",
    goldDark: "#6e5624",
  },
};

function rgbStr(rgb, scale, alpha = 1) {
  const r = Math.max(0, Math.min(255, Math.round(rgb[0] * scale)));
  const g = Math.max(0, Math.min(255, Math.round(rgb[1] * scale)));
  const b = Math.max(0, Math.min(255, Math.round(rgb[2] * scale)));
  return alpha >= 1
    ? "rgb(" + r + "," + g + "," + b + ")"
    : "rgba(" + r + "," + g + "," + b + "," + alpha + ")";
}

function drawVelvetDrapery(ctx, x, y, w, h, side, palette, lightFactor) {
  if (w < 4 || h < 4) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  ctx.fillStyle = rgbStr(palette.deep, lightFactor);
  ctx.fillRect(x, y, w, h);

  const foldCount = Math.max(6, Math.round(w / 38));
  const foldW = w / foldCount;
  for (let i = 0; i < foldCount; i++) {
    const fx = x + i * foldW;
    const grad = ctx.createLinearGradient(fx, y, fx + foldW, y);
    const sway = (i % 2 === 0 ? 1 : 0.92) * lightFactor;
    grad.addColorStop(0.0, rgbStr(palette.deep, sway * 0.85));
    grad.addColorStop(0.24, rgbStr(palette.mid, sway));
    grad.addColorStop(0.48, rgbStr(palette.highlight, sway * 1.06));
    grad.addColorStop(0.72, rgbStr(palette.mid, sway * 0.96));
    grad.addColorStop(1.0, rgbStr(palette.deep, sway * 0.8));
    ctx.fillStyle = grad;
    ctx.fillRect(fx, y, foldW + 1, h);
  }

  const vShade = ctx.createLinearGradient(0, y, 0, y + h);
  vShade.addColorStop(0.0, "rgba(0,0,0,0.52)");
  vShade.addColorStop(0.14, "rgba(0,0,0,0.08)");
  vShade.addColorStop(0.78, "rgba(0,0,0,0.06)");
  vShade.addColorStop(1.0, "rgba(0,0,0,0.48)");
  ctx.fillStyle = vShade;
  ctx.fillRect(x, y, w, h);

  const innerEdgeX = side === "left" ? x + w : x;
  const dir = side === "left" ? -1 : 1;
  const edgeShadow = ctx.createLinearGradient(innerEdgeX, 0, innerEdgeX + dir * Math.min(44, w * 0.35), 0);
  edgeShadow.addColorStop(0, "rgba(0,0,0,0.62)");
  edgeShadow.addColorStop(0.35, "rgba(0,0,0,0.22)");
  edgeShadow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = edgeShadow;
  ctx.fillRect(x, y, w, h);

  const trimX = innerEdgeX + dir * 5;
  ctx.globalAlpha = Math.max(0.38, Math.min(0.92, lightFactor));
  ctx.fillStyle = palette.goldDark;
  ctx.fillRect(trimX - 2, y, 4, h);
  ctx.fillStyle = palette.gold;
  ctx.fillRect(trimX - 1, y, 2, h);

  if (w >= 64 && h >= 180) {
    const tieY = y + h * 0.62;
    ctx.strokeStyle = palette.gold;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(innerEdgeX + dir * Math.min(180, w), tieY - 16);
    ctx.quadraticCurveTo(innerEdgeX + dir * 48, tieY + 6, innerEdgeX + dir * 7, tieY);
    ctx.stroke();

    ctx.fillStyle = palette.goldBright;
    ctx.beginPath();
    ctx.arc(innerEdgeX + dir * 9, tieY + 2, 3.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = palette.gold;
    ctx.beginPath();
    ctx.moveTo(innerEdgeX + dir * 9, tieY + 5);
    ctx.lineTo(innerEdgeX + dir * 4, tieY + 24);
    ctx.lineTo(innerEdgeX + dir * 14, tieY + 24);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

function drawWalnutDesk(ctx, x, y, w, h, side, lightFactor) {
  if (w < 4 || h < 4) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  const deskGrad = ctx.createLinearGradient(0, y, 0, y + h);
  deskGrad.addColorStop(0.0, rgbStr([42, 24, 15], lightFactor * 0.92));
  deskGrad.addColorStop(0.14, rgbStr([66, 39, 23], lightFactor * 1.05));
  deskGrad.addColorStop(0.65, rgbStr([52, 30, 18], lightFactor));
  deskGrad.addColorStop(1.0, rgbStr([30, 17, 10], lightFactor * 0.95));
  ctx.fillStyle = deskGrad;
  ctx.fillRect(x, y, w, h);

  const grainCount = Math.max(12, Math.floor(h / 5));
  for (let i = 0; i < grainCount; i++) {
    const gy = y + (i / grainCount) * h;
    const dark = i % 3 === 0;
    ctx.strokeStyle = dark
      ? "rgba(16, 8, 4, " + (0.22 * lightFactor).toFixed(3) + ")"
      : "rgba(130, 82, 46, " + (0.11 * lightFactor).toFixed(3) + ")";
    ctx.lineWidth = dark ? 1.4 : 1.0;
    ctx.beginPath();
    const wave = Math.sin(i * 1.37) * 2.5;
    ctx.moveTo(x, gy);
    ctx.bezierCurveTo(x + w * 0.33, gy + wave, x + w * 0.66, gy - wave, x + w, gy + wave * 0.4);
    ctx.stroke();
  }

  const railGrad = ctx.createLinearGradient(0, y, 0, y + 7);
  railGrad.addColorStop(0, "rgba(0,0,0,0.68)");
  railGrad.addColorStop(0.45, "rgba(176,128,76," + (0.34 * lightFactor).toFixed(3) + ")");
  railGrad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = railGrad;
  ctx.fillRect(x, y, w, 7);

  const innerEdgeX = side === "left" ? x + w : x;
  const dir = side === "left" ? -1 : 1;
  const aoGrad = ctx.createLinearGradient(innerEdgeX, 0, innerEdgeX + dir * Math.min(54, w * 0.35), 0);
  aoGrad.addColorStop(0, "rgba(0,0,0,0.58)");
  aoGrad.addColorStop(0.4, "rgba(0,0,0,0.2)");
  aoGrad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = aoGrad;
  ctx.fillRect(x, y, w, h);

  ctx.restore();
}

class StaticClipWing {
  constructor(side) {
    this.side = side;
    this.box = document.createElement("div");
    this.box.style.position = "absolute";
    this.box.style.top = "0";
    this.box.style.bottom = "0";
    this.box.style[side] = "0";
    this.box.style.width = "0px";
    this.box.style.overflow = "hidden";
    this.box.style.pointerEvents = "none";
    this.box.style.display = "none";

    this.canvas = document.createElement("canvas");
    this.canvas.style.position = "absolute";
    this.canvas.style.top = "0";
    // Anchor canvas to the inner edge touching the central paper so folds never slide
    this.canvas.style[side === "left" ? "right" : "left"] = "0";
    this.canvas.style.display = "block";
    this.box.appendChild(this.canvas);

    this.cacheW = 0;
    this.cacheH = 0;
    this.cacheKey = null;
    this.lastWidth = -1;
  }

  ensureRendered({ minW, height, ratio, deskTopY, palette, paletteId, lightFactor }) {
    const targetW = Math.max(640, Math.ceil(minW / 128) * 128);
    const key = [height, ratio, deskTopY, paletteId, lightFactor.toFixed(3)].join("|");
    if (this.cacheKey === key && this.cacheW >= minW) return;
    this.cacheW = Math.max(this.cacheW, targetW);
    this.cacheH = height;
    this.cacheKey = key;
    const pw = Math.max(1, Math.floor(this.cacheW * ratio));
    const ph = Math.max(1, Math.floor(height * ratio));
    if (this.canvas.width !== pw) this.canvas.width = pw;
    if (this.canvas.height !== ph) this.canvas.height = ph;
    this.canvas.style.width = this.cacheW + "px";
    this.canvas.style.height = height + "px";
    const ctx = this.canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, this.cacheW, height);
    const deskY = Math.max(0, Math.min(height, Math.round(deskTopY)));
    drawVelvetDrapery(ctx, 0, 0, this.cacheW, deskY, this.side, palette, lightFactor);
    drawWalnutDesk(ctx, 0, deskY, this.cacheW, height - deskY, this.side, lightFactor);
  }

  reveal(width, params) {
    const w = Math.max(0, Math.round(width || 0));
    if (w < 2) {
      if (this.box.style.display !== "none") this.box.style.display = "none";
      this.lastWidth = 0;
      return;
    }
    this.ensureRendered({ ...params, minW: w });
    if (this.box.style.display !== "block") this.box.style.display = "block";
    if (this.lastWidth !== w) {
      this.box.style.width = w + "px";
      this.lastWidth = w;
    }
  }

  destroy() {
    this.box.remove();
    this.cacheKey = null;
    this.cacheW = 0;
    this.cacheH = 0;
  }
}

class LeftTheaterWing extends StaticClipWing {
  constructor() {
    super("left");
  }
}

class RightTheaterWing extends StaticClipWing {
  constructor() {
    super("right");
  }
}

class TheaterWingsLayer {
  constructor(hostEl) {
    this.hostEl = hostEl;
    this.leftWing = new LeftTheaterWing();
    this.rightWing = new RightTheaterWing();
    if (this.hostEl) {
      this.hostEl.append(this.leftWing.box, this.rightWing.box);
    }
    this.width = 0;
    this.height = 0;
    this.ratio = 1;
  }

  resize(width, height, ratio) {
    this.width = Math.max(1, Math.round(width));
    this.height = Math.max(1, Math.round(height));
    this.ratio = Math.min(2, ratio || 1);
  }

  sync(state) {
    if (!this.hostEl || this.height < 4) return;
    const leftW = Math.max(0, Math.round(state.leftWing || 0));
    const rightW = Math.max(0, Math.round(state.rightWing || 0));
    const visible = !!(state.enabled && (leftW >= 2 || rightW >= 2));
    if (!visible) {
      if (this.hostEl.style.display !== "none") {
        this.hostEl.style.display = "none";
      }
      return;
    }
    if (this.hostEl.style.display !== "block") {
      this.hostEl.style.display = "block";
    }

    const paletteId = CURTAIN_PALETTES[state.palette] ? state.palette : "burgundy";
    const palette = CURTAIN_PALETTES[paletteId];
    const intensity = Math.max(0, Math.min(1, Number(state.intensity) || 0));
    const lightFactor = state.lighting ? 0.62 + 0.48 * intensity : 0.44;
    const deskTopY = state.isReading
      ? Math.round(this.height * 0.84)
      : Math.max(40, Math.min(this.height - 40, Math.round(state.deskTopY || this.height * 0.72)));

    const params = {
      height: this.height,
      ratio: this.ratio,
      deskTopY,
      palette,
      paletteId,
      lightFactor,
    };
    this.leftWing.reveal(leftW, params);
    this.rightWing.reveal(rightW, params);
  }

  destroy() {
    this.leftWing.destroy();
    this.rightWing.destroy();
    this.hostEl = null;
  }
}

module.exports = { TheaterWingsLayer, LeftTheaterWing, RightTheaterWing, CURTAIN_PALETTES };
