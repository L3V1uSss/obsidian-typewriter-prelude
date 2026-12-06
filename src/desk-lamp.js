/* tn-patch:desk-lamp-free-base-and-finishes-v1 */
/* tn-patch:arch-phase3-shared-machine-v1 */
/* tn-patch:arch-phase2-shared-desk-lamp-v1 */
/* tn-patch:anim-perf-and-leak-fixes-v1 */
const { MOTION_TOKENS } = require('./core/motion-tokens.js');
const SVG_NS = 'http://www.w3.org/2000/svg';
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const LAMP_FINISHES = {
  brass: {
    metalH: ['#523914', '#c79e4e', '#f5e2a8', '#ab7f32', '#452f0f'],
    metalRad: ['#faecc0', '#c99f4d', '#78551f', '#3f290c'],
    shadeV: ['#093420', '#18804f', '#27ad6d', '#146d43', '#093621'],
    shadeGlow: ['#93f2b6', '#2aa86b', '#0b3822'],
    glowOp0: 0.44,
    glowOp1: 0.16,
    lip: ['#c99749', '#ffe7b3', '#fffbf0', '#ffe7b3', '#c99749'],
    metalStroke: '#452e0e',
    collarLine: '#543912',
    tubeBorder: '#4a3110',
    tubeBody: '#c69b49',
    tubeHi: '#f8e9b8',
    tubeLow: '#78541d',
    jointRing: '#f7e6b0',
    jointCenterFill: '#5a3d14',
    jointCenterStroke: '#e5c372',
    wingFill: '#d8b05e',
    shadeStroke: '#082c1b',
    glassHiTop: 'rgba(235, 255, 245, 0.36)',
    glassHiSub: 'rgba(205, 255, 228, 0.14)',
    lipStroke: '#593c12',
    particleArm: ['#e3be6b', '#d4aa52', '#e8c87a'],
    particleShadeA: '#34c97e',
    particleShadeB: '#ffe49e',
  },
  'matte-black': {
    metalH: ['#111316', '#2a2d32', '#444850', '#23262b', '#0e1013'],
    metalRad: ['#565b64', '#2c2f35', '#191b1f', '#0d0e11'],
    shadeV: ['#111316', '#24272c', '#353941', '#1d2025', '#101215'],
    shadeGlow: ['#ffe0b2', '#8a7358', '#15171a'],
    glowOp0: 0.24,
    glowOp1: 0.08,
    lip: ['#2c2f35', '#f6e7cb', '#fffcf5', '#f6e7cb', '#2c2f35'],
    metalStroke: '#0c0d0f',
    collarLine: '#141619',
    tubeBorder: '#0d0e11',
    tubeBody: '#272a30',
    tubeHi: '#5a606b',
    tubeLow: '#16181c',
    jointRing: '#6d737f',
    jointCenterFill: '#14161a',
    jointCenterStroke: '#8d94a0',
    wingFill: '#3a3e46',
    shadeStroke: '#0b0c0e',
    glassHiTop: 'rgba(255, 255, 255, 0.16)',
    glassHiSub: 'rgba(255, 255, 255, 0.07)',
    lipStroke: '#17191d',
    particleArm: ['#484d57', '#353942', '#5b616e'],
    particleShadeA: '#32363e',
    particleShadeB: '#f3e0be',
  },
  'braun-white': {
    metalH: ['#8f949b', '#cfd3d8', '#eef0f2', '#b9bec4', '#7e838a'],
    metalRad: ['#f5f6f7', '#cfd3d8', '#8d9299', '#5a5f66'],
    shadeV: ['#cac8be', '#ebeae2', '#f7f6f0', '#e1dfd6', '#c2bfb5'],
    shadeGlow: ['#fff4dc', '#ece2cc', '#d4d1c7'],
    glowOp0: 0.32,
    glowOp1: 0.12,
    lip: ['#9ea3aa', '#fff1d4', '#ffffff', '#fff1d4', '#9ea3aa'],
    metalStroke: '#656a72',
    collarLine: '#7d838b',
    tubeBorder: '#686d75',
    tubeBody: '#d2d6db',
    tubeHi: '#f8f9fa',
    tubeLow: '#9ea3ab',
    jointRing: '#f5f6f8',
    jointCenterFill: '#2c3036',
    jointCenterStroke: '#cfd4da',
    wingFill: '#c9ced4',
    shadeStroke: '#8c8a82',
    glassHiTop: 'rgba(255, 255, 255, 0.62)',
    glassHiSub: 'rgba(255, 255, 255, 0.28)',
    lipStroke: '#7d8289',
    particleArm: ['#d8dce0', '#c2c7ce', '#ebedf0'],
    particleShadeA: '#ecebe4',
    particleShadeB: '#ffecc4',
  },
  'hermes-seafoam': {
    metalH: ['#6c7671', '#c8d0cc', '#eef3f0', '#aeb8b3', '#5c6661'],
    metalRad: ['#f5f9f7', '#c8d0cc', '#7f8c85', '#49544e'],
    shadeV: ['#5d7262', '#89a18e', '#adc2b1', '#7c9381', '#5a6e5f'],
    shadeGlow: ['#d2f2cb', '#9ab09e', '#55695a'],
    glowOp0: 0.34,
    glowOp1: 0.14,
    lip: ['#7f8c85', '#f5ebd1', '#fffdf6', '#f5ebd1', '#7f8c85'],
    metalStroke: '#434d47',
    collarLine: '#5a6660',
    tubeBorder: '#4a554f',
    tubeBody: '#c4cdc8',
    tubeHi: '#f4f8f6',
    tubeLow: '#87928c',
    jointRing: '#eef4f1',
    jointCenterFill: '#bde0b4',
    jointCenterStroke: '#4f6353',
    wingFill: '#9ab09e',
    shadeStroke: '#445749',
    glassHiTop: 'rgba(244, 255, 246, 0.54)',
    glassHiSub: 'rgba(210, 240, 218, 0.24)',
    lipStroke: '#4c5851',
    particleArm: ['#d9e2dd', '#b6c4bc', '#eef3f0'],
    particleShadeA: '#9ab09e',
    particleShadeB: '#bde0b4',
  },
};

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

// 将点沿以 (cx, cy) 为圆心、r 为半径的圆投影到矩形 box 内部，严格保持杆长且绝不越界
function projectOnCircleInBox(cx, cy, r, px, py, box) {
  let dx = px - cx;
  let dy = py - cy;
  let dist = Math.hypot(dx, dy);
  if (dist < 1e-4) { dx = -1; dy = 0; dist = 1; }
  const rawX = cx + (dx / dist) * r;
  const rawY = cy + (dy / dist) * r;

  if (rawX >= box.left && rawX <= box.right && rawY >= box.top && rawY <= box.bottom) {
    return { x: rawX, y: rawY };
  }

  const candidates = [];
  const tryX = (x) => {
    const rem = r * r - (x - cx) * (x - cx);
    if (rem < 0) return;
    const s = Math.sqrt(rem);
    for (const y of [cy - s, cy + s]) {
      if (y >= box.top - 0.5 && y <= box.bottom + 0.5) {
        candidates.push({ x, y: clamp(y, box.top, box.bottom) });
      }
    }
  };
  const tryY = (y) => {
    const rem = r * r - (y - cy) * (y - cy);
    if (rem < 0) return;
    const s = Math.sqrt(rem);
    for (const x of [cx - s, cx + s]) {
      if (x >= box.left - 0.5 && x <= box.right + 0.5) {
        candidates.push({ x: clamp(x, box.left, box.right), y });
      }
    }
  };

  tryX(box.left);
  tryX(box.right);
  tryY(box.top);
  tryY(box.bottom);

  if (candidates.length) {
    let best = candidates[0];
    let bestD2 = Infinity;
    for (const c of candidates) {
      const d2 = (c.x - px) * (c.x - px) + (c.y - py) * (c.y - py);
      if (d2 < bestD2) { bestD2 = d2; best = c; }
    }
    return best;
  }

  return {
    x: clamp(rawX, box.left, box.right),
    y: clamp(rawY, box.top, box.bottom)
  };
}

class VictorianDeskLamp {
  constructor(options) {
    this.host = options.host;
    this.editor = options.editor;
    this.isReading = !!options.isReading;
    this.getLampButton = options.getLampButton;
    this.getPaperBounds = options.getPaperBounds;
    this.getBottomLimit = options.getBottomLimit;
    this.getMemory = options.getMemory;
    this.setMemory = options.setMemory;
    this.onMove = options.onMove;
    this.isFrozen = options.isFrozen || null;

    this.destroyed = false;
    this.visible = false;
    this.progress = 0;
    this.animFrame = 0;

    this.dragMode = null; // 'base' | 'head' | 'j1' | 'j2' | 'rotate'
    this.dragOffset = { x: 0, y: 0 };
    this.rotateStartPointerAngle = 0;
    this.rotateStartHeadAngle = 0;

    this.lampColor = '#ffd29a';
    this.intensity = 0.8;
    this.finish = 'brass';
    this.baseU = null;

    // 显式关节位置（host 坐标系）：j0(底座), j1(上肘), j2(下肘), j3(腕部/灯罩挂点)
    this.joints = null;
    this.manualAngleDeg = null;
    this.currentAngleDeg = 12;
    this.uid = 'tn-vdl-' + Math.random().toString(36).slice(2, 8);
    this._metricsCache = null;
    this._lightCoordsCache = null;
    this._lastSyncSig = '';
    this._dragRaf = 0;
    this._pendingDragPos = null;
    this._pendingUnfreezeSync = false;

    this.mount();
  }

  mount() {
    if (!this.host || !this.host.isConnected) return;
    const hostPos = getComputedStyle(this.host).position;
    if (!hostPos || hostPos === 'static') this.host.style.position = 'relative';

    const svg = svgEl('svg', {
      class: 'tn-victorian-desk-lamp-svg',
      'aria-hidden': 'true'
    });
    svg.style.position = 'absolute';
    svg.style.inset = '0';
    svg.style.width = '100%';
    svg.style.height = '100%';
    svg.style.overflow = 'hidden';
    svg.style.pointerEvents = 'none';
    svg.style.zIndex = '26';
    svg.style.display = 'none';

    const defs = svgEl('defs');

    // 横向金属渐变
    const brassH = svgEl('linearGradient', { id: this.uid + '-brass-h', x1: '0%', y1: '0%', x2: '100%', y2: '0%' });
    const metalHStops = [
      svgEl('stop', { offset: '0%', 'stop-color': '#523914' }),
      svgEl('stop', { offset: '22%', 'stop-color': '#c79e4e' }),
      svgEl('stop', { offset: '48%', 'stop-color': '#f5e2a8' }),
      svgEl('stop', { offset: '76%', 'stop-color': '#ab7f32' }),
      svgEl('stop', { offset: '100%', 'stop-color': '#452f0f' })
    ];
    brassH.append(...metalHStops);

    // 径向高光（用于关节与旋钮）
    const brassRad = svgEl('radialGradient', { id: this.uid + '-brass-r', cx: '34%', cy: '28%', r: '72%' });
    const metalRadStops = [
      svgEl('stop', { offset: '0%', 'stop-color': '#faecc0' }),
      svgEl('stop', { offset: '45%', 'stop-color': '#c99f4d' }),
      svgEl('stop', { offset: '84%', 'stop-color': '#78551f' }),
      svgEl('stop', { offset: '100%', 'stop-color': '#3f290c' })
    ];
    brassRad.append(...metalRadStops);

    // 槽形灯罩纵向渐变
    const emeraldV = svgEl('linearGradient', { id: this.uid + '-emerald-v', x1: '0%', y1: '0%', x2: '0%', y2: '100%' });
    const shadeVStops = [
      svgEl('stop', { offset: '0%', 'stop-color': '#093420' }),
      svgEl('stop', { offset: '22%', 'stop-color': '#18804f' }),
      svgEl('stop', { offset: '42%', 'stop-color': '#27ad6d' }),
      svgEl('stop', { offset: '68%', 'stop-color': '#146d43' }),
      svgEl('stop', { offset: '100%', 'stop-color': '#093621' })
    ];
    emeraldV.append(...shadeVStops);

    // 灯罩内透微光（随亮度变化）
    const emeraldGlow = svgEl('linearGradient', { id: this.uid + '-emerald-glow', x1: '0%', y1: '100%', x2: '0%', y2: '0%' });
    this.emeraldGlowStop0 = svgEl('stop', { offset: '0%', 'stop-color': '#93f2b6', 'stop-opacity': '0.42' });
    this.emeraldGlowStop1 = svgEl('stop', { offset: '55%', 'stop-color': '#2aa86b', 'stop-opacity': '0.16' });
    this.emeraldGlowStop2 = svgEl('stop', { offset: '100%', 'stop-color': '#0b3822', 'stop-opacity': '0' });
    emeraldGlow.append(this.emeraldGlowStop0, this.emeraldGlowStop1, this.emeraldGlowStop2);

    // 罩底长条反光口
    const innerLip = svgEl('linearGradient', { id: this.uid + '-lip', x1: '0%', y1: '0%', x2: '100%', y2: '0%' });
    const lipStops = [
      svgEl('stop', { offset: '0%', 'stop-color': '#c99749' }),
      svgEl('stop', { offset: '18%', 'stop-color': '#ffe7b3' }),
      svgEl('stop', { offset: '50%', 'stop-color': '#fffbf0' }),
      svgEl('stop', { offset: '82%', 'stop-color': '#ffe7b3' }),
      svgEl('stop', { offset: '100%', 'stop-color': '#c99749' })
    ];
    innerLip.append(...lipStops);

    defs.append(brassH, brassRad, emeraldV, emeraldGlow, innerLip);
    svg.appendChild(defs);

    const rootG = svgEl('g');
    this.rootG = rootG;

    const urlBrassH = 'url(#' + this.uid + '-brass-h)';
    const urlEmeraldV = 'url(#' + this.uid + '-emerald-v)';
    const urlEmeraldGlow = 'url(#' + this.uid + '-emerald-glow)';
    const urlLip = 'url(#' + this.uid + '-lip)';

    // 1. 顶部阶梯滑轨基座（沿纸面顶边自由左右滑移，不再绑定灯泡图标）
    this.rosetteG = svgEl('g', { class: 'tn-desk-lamp-base' });
    this.rosetteG.style.pointerEvents = 'auto';
    this.rosetteG.style.touchAction = 'none';
    const rosetteTop = svgEl('rect', { x: -20, y: -3, width: 40, height: 7, rx: 3, fill: urlBrassH, stroke: '#452e0e', 'stroke-width': 1.1 });
    const rosetteMid = svgEl('rect', { x: -13, y: 3.5, width: 26, height: 5.5, rx: 2, fill: urlBrassH, stroke: '#452e0e', 'stroke-width': 0.9 });
    const rosetteStem = svgEl('path', { d: 'M -8,9 L -8,16 C -8,19.5 8,19.5 8,16 L 8,9 Z', fill: urlBrassH, stroke: '#452e0e', 'stroke-width': 0.9 });
    this.baseHit = svgEl('rect', { x: -26, y: -6, width: 52, height: 32, rx: 6, fill: 'transparent' });
    this.baseHit.style.cursor = 'ew-resize';
    const baseTitle = svgEl('title');
    baseTitle.textContent = '沿顶部边缘左右拖动台灯底座（双击复位）';
    this.rosetteG.append(rosetteTop, rosetteMid, rosetteStem, this.baseHit, baseTitle);

    // 2. 加粗三段实心机械臂
    this.seg1 = this.createBrassTube(10.5);
    this.seg2 = this.createBrassTube(9.2);
    this.seg3 = this.createBrassTube(8.0);

    // 中臂雕花束环
    this.seg2Collar = svgEl('g');
    const collarBody = svgEl('rect', { x: -7, y: -6.2, width: 14, height: 12.4, rx: 2.5, fill: urlBrassH, stroke: '#452e0e', 'stroke-width': 1.0 });
    const collarLineL = svgEl('line', { x1: -2.8, y1: -5.8, x2: -2.8, y2: 5.8, stroke: '#543912', 'stroke-width': 1.0 });
    const collarLineR = svgEl('line', { x1: 2.8, y1: -5.8, x2: 2.8, y2: 5.8, stroke: '#543912', 'stroke-width': 1.0 });
    this.seg2Collar.append(collarBody, collarLineL, collarLineR);

    // 3. 四处轴承关节（上肘 j1、下肘 j2 可直接拖动调节）
    this.joint0 = this.createVictorianJoint(8.5, false, false);
    this.joint1 = this.createVictorianJoint(9.5, true, true);
    this.joint2 = this.createVictorianJoint(8.8, true, true);
    this.joint3 = this.createVictorianJoint(7.2, false, false);

    // 4. 银行家槽形灯罩
    const headG = svgEl('g', { class: 'tn-banker-lamp-head' });
    headG.style.pointerEvents = 'auto';
    headG.style.touchAction = 'none';

    const neckShadow = svgEl('line', {
      x1: 0, y1: 1, x2: 0, y2: 14,
      stroke: 'rgba(16, 10, 4, 0.24)',
      'stroke-width': 9.5,
      'stroke-linecap': 'round'
    });
    const neckBorder = svgEl('line', {
      x1: 0, y1: 0, x2: 0, y2: 12.5,
      stroke: '#4a3110',
      'stroke-width': 7.6,
      'stroke-linecap': 'round'
    });
    const neckBody = svgEl('line', {
      x1: 0, y1: 0, x2: 0, y2: 12.5,
      stroke: '#c69b49',
      'stroke-width': 5.4,
      'stroke-linecap': 'round'
    });
    const neckHi = svgEl('line', {
      x1: -1.4, y1: 0.5, x2: -1.4, y2: 12,
      stroke: '#f8e9b8',
      'stroke-width': 1.5,
      'stroke-linecap': 'round',
      opacity: '0.86'
    });
    const neckCollar = svgEl('rect', {
      x: -7.5, y: 9.2, width: 15, height: 3.6, rx: 1.6,
      fill: urlBrassH,
      stroke: '#452e0e',
      'stroke-width': 0.85
    });

    const shadePath = 'M -43,12 L 43,12 Q 48,12 49.5,17.5 L 52,41 L -52,41 L -49.5,17.5 Q -48,12 -43,12 Z';
    const shadeGlass = svgEl('path', {
      d: shadePath,
      fill: urlEmeraldV,
      stroke: '#082c1b',
      'stroke-width': 1.05
    });
    const shadeInnerGlow = svgEl('path', {
      d: shadePath,
      fill: urlEmeraldGlow
    });
    shadeInnerGlow.style.pointerEvents = 'none';

    const glassHiTop = svgEl('line', {
      x1: -41, y1: 18.5, x2: 41, y2: 18.5,
      stroke: 'rgba(235, 255, 245, 0.36)',
      'stroke-width': 3.0,
      'stroke-linecap': 'round'
    });
    const glassHiSub = svgEl('line', {
      x1: -44, y1: 24.5, x2: 44, y2: 24.5,
      stroke: 'rgba(205, 255, 228, 0.14)',
      'stroke-width': 1.5,
      'stroke-linecap': 'round'
    });

    this.glowLip = svgEl('path', {
      d: 'M -52.3,38.4 L -52.6,41.6 Q -52.6,44.4 -49.6,44.4 L 49.6,44.4 Q 52.6,44.4 52.6,41.6 L 52.3,38.4 L 51.4,38.4 L 51.6,40.7 L -51.6,40.7 L -51.4,38.4 Z',
      fill: urlLip,
      stroke: '#593c12',
      'stroke-width': 0.9,
      'stroke-linejoin': 'round'
    });
    const rimSeamLine = svgEl('line', {
      x1: -51.8, y1: 40.9, x2: 51.8, y2: 40.9,
      stroke: urlBrassH,
      'stroke-width': 1.15,
      'stroke-linecap': 'round'
    });

    this.shadeHit = svgEl('rect', {
      x: -54, y: 0, width: 108, height: 47, rx: 6,
      fill: 'transparent'
    });
    this.shadeHit.style.cursor = 'grab';
    const shadeTitle = svgEl('title');
    shadeTitle.textContent = '拖动中部调节机械臂，拖动两侧调节灯罩角度（双击恢复水平）';

    headG.append(
      neckShadow,
      neckBorder,
      neckBody,
      neckHi,
      neckCollar,
      shadeGlass,
      shadeInnerGlow,
      glassHiTop,
      glassHiSub,
      this.glowLip,
      rimSeamLine,
      this.shadeHit,
      shadeTitle
    );
    this.headG = headG;

    this._finishRefs = {
      metalHStops,
      metalRadStops,
      shadeVStops,
      lipStops,
      metalStrokeEls: [rosetteTop, rosetteMid, rosetteStem, collarBody, neckCollar],
      collarLines: [collarLineL, collarLineR],
      neckBorder,
      neckBody,
      neckHi,
      shadeGlass,
      glassHiTop,
      glassHiSub,
    };

    rootG.append(
      this.seg1.shadow,
      this.seg2.shadow,
      this.seg3.shadow,
      this.seg1.g,
      this.seg2.g,
      this.seg2Collar,
      this.seg3.g,
      this.rosetteG,
      this.joint0.g,
      this.joint1.g,
      this.joint2.g,
      headG,
      this.joint3.g
    );
    this.particleG = svgEl('g', { class: 'tn-desk-lamp-particles' });
    this.particleG.style.pointerEvents = 'none';
    this.particleProgress = 1;
    this.particleFrame = 0;
    this.modelHidden = false;
    svg.append(rootG, this.particleG);
    this.host.appendChild(svg);
    this.svg = svg;
    this.applyFinish(this.finish);

    this.getShadeZoneMode = (clientX, clientY) => {
      if (this.headG && this.svg && typeof this.headG.getScreenCTM === 'function') {
        const ctm = this.headG.getScreenCTM();
        if (ctm) {
          const pt = this.svg.createSVGPoint();
          pt.x = clientX;
          pt.y = clientY;
          const localPt = pt.matrixTransform(ctm.inverse());
          return Math.abs(localPt.x) > 28 ? 'rotate' : 'head';
        }
      }
      if (this.host && this.joints && this.joints.j3) {
        const hostRect = this.host.getBoundingClientRect();
        const dx = (clientX - hostRect.left) - this.joints.j3.x;
        const dy = (clientY - hostRect.top) - this.joints.j3.y;
        const rad = -((this.currentAngleDeg || 0) * Math.PI) / 180;
        const localX = dx * Math.cos(rad) - dy * Math.sin(rad);
        return Math.abs(localX) > 28 ? 'rotate' : 'head';
      }
      return 'head';
    };

    this._onShadeDown = (e) => {
      const mode = this.getShadeZoneMode(e.clientX, e.clientY);
      this.handlePointerDown(e, mode);
    };
    this._onShadeHover = () => {
      if (this.dragMode || !this.shadeHit) return;
      this.shadeHit.style.cursor = 'grab';
    };
    this._onShadeDblClick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.manualAngleDeg = null;
      this._lightCoordsCache = null;
      this.persistMemory();
      this.renderGeometry();
      if (typeof this.onMove === 'function') this.onMove();
    };
    this._onBaseDown = (e) => this.handlePointerDown(e, 'base');
    this._onBaseDblClick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      this._metricsCache = null;
      const m = this.getMetrics(true);
      if (!m) return;
      this.solveForBaseTarget(m.defaultAx, m);
      this.baseU = null;
      this._metricsCache = null;
      this._lightCoordsCache = null;
      this.persistMemory();
      this.renderGeometry();
      if (typeof this.onMove === 'function') this.onMove();
    };
    this._onJ1Down = (e) => this.handlePointerDown(e, 'j1');
    this._onJ2Down = (e) => this.handlePointerDown(e, 'j2');
    this._onWindowMove = (e) => this.handlePointerMove(e);
    this._onWindowUp = () => this.handlePointerUp();

    this.shadeHit.addEventListener('pointerdown', this._onShadeDown);
    this.shadeHit.addEventListener('pointermove', this._onShadeHover);
    this.shadeHit.addEventListener('dblclick', this._onShadeDblClick);
    this.baseHit.addEventListener('pointerdown', this._onBaseDown);
    this.baseHit.addEventListener('dblclick', this._onBaseDblClick);
    this.joint1.hit.addEventListener('pointerdown', this._onJ1Down);
    this.joint2.hit.addEventListener('pointerdown', this._onJ2Down);
    window.addEventListener('pointermove', this._onWindowMove, { passive: false });
    window.addEventListener('pointerup', this._onWindowUp, true);
    window.addEventListener('pointercancel', this._onWindowUp, true);
  }

  createBrassTube(width) {
    const shadow = svgEl('line', {
      'stroke-linecap': 'round',
      'stroke-width': width + 3.5,
      stroke: 'rgba(16, 10, 4, 0.24)'
    });
    const g = svgEl('g');
    const border = svgEl('line', {
      'stroke-linecap': 'round',
      'stroke-width': width,
      stroke: '#4a3110'
    });
    const body = svgEl('line', {
      'stroke-linecap': 'round',
      'stroke-width': Math.max(3, width - 2.2),
      stroke: '#c69b49'
    });
    const hi = svgEl('line', {
      'stroke-linecap': 'round',
      'stroke-width': Math.max(1.4, width * 0.24),
      stroke: '#f8e9b8',
      opacity: '0.86'
    });
    const low = svgEl('line', {
      'stroke-linecap': 'round',
      'stroke-width': Math.max(1.2, width * 0.2),
      stroke: '#78541d',
      opacity: '0.75'
    });
    g.append(border, body, low, hi);
    return { shadow, g, border, body, hi, low, width };
  }

  setTubeCoords(tube, x1, y1, x2, y2) {
    const a = Math.atan2(y2 - y1, x2 - x1);
    const nx = -Math.sin(a) * (tube.width * 0.2);
    const ny = Math.cos(a) * (tube.width * 0.2);
    const setL = (el, ax, ay, bx, by) => {
      el.setAttribute('x1', ax.toFixed(1));
      el.setAttribute('y1', ay.toFixed(1));
      el.setAttribute('x2', bx.toFixed(1));
      el.setAttribute('y2', by.toFixed(1));
    };
    setL(tube.shadow, x1, y1 + 4.5, x2, y2 + 4.5);
    setL(tube.border, x1, y1, x2, y2);
    setL(tube.body, x1, y1, x2, y2);
    setL(tube.hi, x1 + nx, y1 + ny, x2 + nx, y2 + ny);
    setL(tube.low, x1 - nx, y1 - ny, x2 - nx, y2 - ny);
  }

  createVictorianJoint(radius, withWingNut, draggable) {
    const g = svgEl('g');
    const outer = svgEl('circle', {
      cx: 0, cy: 0, r: radius,
      fill: 'url(#' + this.uid + '-brass-r)',
      stroke: '#452e0e',
      'stroke-width': 1.2
    });
    const ring = svgEl('circle', {
      cx: 0, cy: 0, r: radius * 0.64,
      fill: 'none',
      stroke: '#f7e6b0',
      'stroke-width': 0.9,
      opacity: '0.82'
    });
    const center = svgEl('circle', {
      cx: 0, cy: 0, r: Math.max(2.4, radius * 0.34),
      fill: '#5a3d14',
      stroke: '#e5c372',
      'stroke-width': 0.8
    });
    g.append(outer, ring, center);
    let wing = null;
    if (withWingNut) {
      const dWing = 'M -' + (radius * 1.2).toFixed(1) + ',0 L -' + (radius * 0.65).toFixed(1) + ',-2.5 L -' + (radius * 0.65).toFixed(1) + ',2.5 Z M ' + (radius * 1.2).toFixed(1) + ',0 L ' + (radius * 0.65).toFixed(1) + ',-2.5 L ' + (radius * 0.65).toFixed(1) + ',2.5 Z';
      wing = svgEl('path', {
        d: dWing,
        fill: '#d8b05e',
        stroke: '#452e0e',
        'stroke-width': 0.7
      });
      g.append(wing);
    }
    let hit = null;
    if (draggable) {
      g.style.pointerEvents = 'auto';
      g.style.touchAction = 'none';
      hit = svgEl('circle', { cx: 0, cy: 0, r: radius + 9, fill: 'transparent' });
      hit.style.cursor = 'grab';
      const title = svgEl('title');
      title.textContent = '拖动关节调节机械臂姿态';
      g.append(hit, title);
    }
    return { g, hit, outer, ring, center, wing };
  }

  applyFinish(finishId) {
    const id = Object.prototype.hasOwnProperty.call(LAMP_FINISHES, finishId)
      ? finishId
      : 'brass';
    this.finish = id;
    const p = LAMP_FINISHES[id];
    const refs = this._finishRefs;
    if (!refs) return;
    refs.metalHStops.forEach((el, idx) => el.setAttribute('stop-color', p.metalH[idx]));
    refs.metalRadStops.forEach((el, idx) => el.setAttribute('stop-color', p.metalRad[idx]));
    refs.shadeVStops.forEach((el, idx) => el.setAttribute('stop-color', p.shadeV[idx]));
    refs.lipStops.forEach((el, idx) => el.setAttribute('stop-color', p.lip[idx]));
    if (this.emeraldGlowStop0) this.emeraldGlowStop0.setAttribute('stop-color', p.shadeGlow[0]);
    if (this.emeraldGlowStop1) this.emeraldGlowStop1.setAttribute('stop-color', p.shadeGlow[1]);
    if (this.emeraldGlowStop2) this.emeraldGlowStop2.setAttribute('stop-color', p.shadeGlow[2]);
    refs.metalStrokeEls.forEach((el) => el.setAttribute('stroke', p.metalStroke));
    refs.collarLines.forEach((el) => el.setAttribute('stroke', p.collarLine));
    for (const seg of [this.seg1, this.seg2, this.seg3]) {
      if (!seg) continue;
      seg.border.setAttribute('stroke', p.tubeBorder);
      seg.body.setAttribute('stroke', p.tubeBody);
      seg.hi.setAttribute('stroke', p.tubeHi);
      seg.low.setAttribute('stroke', p.tubeLow);
    }
    for (const j of [this.joint0, this.joint1, this.joint2, this.joint3]) {
      if (!j) continue;
      j.outer.setAttribute('stroke', p.metalStroke);
      j.ring.setAttribute('stroke', p.jointRing);
      j.center.setAttribute('fill', p.jointCenterFill);
      j.center.setAttribute('stroke', p.jointCenterStroke);
      if (j.wing) {
        j.wing.setAttribute('fill', p.wingFill);
        j.wing.setAttribute('stroke', p.metalStroke);
      }
    }
    refs.neckBorder.setAttribute('stroke', p.tubeBorder);
    refs.neckBody.setAttribute('stroke', p.tubeBody);
    refs.neckHi.setAttribute('stroke', p.tubeHi);
    refs.shadeGlass.setAttribute('stroke', p.shadeStroke);
    refs.glassHiTop.setAttribute('stroke', p.glassHiTop);
    refs.glassHiSub.setAttribute('stroke', p.glassHiSub);
    if (this.glowLip) this.glowLip.setAttribute('stroke', p.lipStroke);
    this.applyLightingAppearance();
  }

  applyLightingAppearance() {
    const p = LAMP_FINISHES[this.finish] || LAMP_FINISHES.brass;
    const a = clamp(0.28 + this.intensity * 0.72, 0.25, 1);
    this.emeraldGlowStop0.setAttribute('stop-opacity', (p.glowOp0 * a).toFixed(3));
    this.emeraldGlowStop1.setAttribute('stop-opacity', (p.glowOp1 * a).toFixed(3));
    this.glowLip.setAttribute('opacity', (0.62 + 0.38 * a).toFixed(3));
  }

  _isFrozen() {
    return !!(typeof this.isFrozen === 'function' && this.isFrozen());
  }

  // 共享台灯动态切换当前活跃舞台上下文（不重建 SVG，不重置关节姿态）
  bindContext(ctx = {}) {
    if (this.destroyed) return;
    const prevEditor = this.editor;
    const prevIsReading = this.isReading;
    if (ctx.editor !== undefined) this.editor = ctx.editor;
    if (ctx.isReading !== undefined) this.isReading = !!ctx.isReading;
    if (ctx.getLampButton !== undefined) this.getLampButton = ctx.getLampButton;
    if (ctx.getPaperBounds !== undefined) this.getPaperBounds = ctx.getPaperBounds;
    if (ctx.getBottomLimit !== undefined) this.getBottomLimit = ctx.getBottomLimit;
    if (ctx.getMemory !== undefined) this.getMemory = ctx.getMemory;
    if (ctx.setMemory !== undefined) this.setMemory = ctx.setMemory;
    if (ctx.onMove !== undefined) this.onMove = ctx.onMove;
    if (ctx.isFrozen !== undefined) this.isFrozen = ctx.isFrozen;
    if (prevEditor !== this.editor || prevIsReading !== this.isReading) {
      if (this._isFrozen()) {
        this._pendingUnfreezeSync = true;
      } else {
        this._metricsCache = null;
        this._lightCoordsCache = null;
      }
    }
  }

  onUnfreeze() {
    if (this.destroyed) return;
    const hadPending = this._pendingUnfreezeSync;
    this._pendingUnfreezeSync = false;
    this._metricsCache = null;
    this._lightCoordsCache = null;
    if (hadPending && (this.visible || this.progress > 0)) {
      this.renderGeometry();
    }
  }

  ensureMounted() {
    if (this.destroyed || !this.svg || !this.host || !this.host.isConnected) return false;
    if (!this.svg.isConnected || this.svg.parentNode !== this.host) {
      const hostPos = getComputedStyle(this.host).position;
      if (!hostPos || hostPos === 'static') this.host.style.position = 'relative';
      this.host.appendChild(this.svg);
    }
    return true;
  }

  invalidateLayoutCache() {
    this._metricsCache = null;
    this._lightCoordsCache = null;
    this._lastSyncSig = '';
  }

  getMetrics(forceRefresh = false) {
    if (this._isFrozen() && this._metricsCache) return this._metricsCache;
    if (!forceRefresh && this._metricsCache) return this._metricsCache;
    const hostRect = this.host && this.host.isConnected ? this.host.getBoundingClientRect() : null;
    if (!hostRect || hostRect.width < 40 || hostRect.height < 40) {
      return this._metricsCache || null;
    }
    const w = Math.max(180, hostRect.width);
    const h = Math.max(180, hostRect.height);

    let paper = { left: 24, right: w - 24, top: 38, bottom: h - 32 };
    let hasValidPaper = false;
    if (typeof this.getPaperBounds === 'function') {
      const pb = this.getPaperBounds();
      if (pb && pb.right - pb.left > 140 && pb.bottom - pb.top > 120) {
        hasValidPaper = true;
        paper = {
          left: clamp(pb.left, 0, w - 120),
          right: clamp(pb.right, 120, w),
          top: clamp(pb.top, 0, h - 120),
          bottom: clamp(pb.bottom, 120, h)
        };
      }
    }
    if (!hasValidPaper) {
      if (
        this._metricsCache &&
        Math.abs(this._metricsCache.w - w) <= 4 &&
        Math.abs(this._metricsCache.h - h) <= 4
      ) {
        return this._metricsCache;
      }
      if (this.editor && this.editor.isConnected) {
        const edRect = this.editor.getBoundingClientRect();
        if (edRect.width < 40 || edRect.height < 40) {
          return this._metricsCache || null;
        }
      }
    }

    // 解除与右上角灯泡图标的强绑定：底座沿纸张顶部边缘自由水平滑移
    const mem = typeof this.getMemory === 'function' ? this.getMemory() : null;
    if (mem && (!this._lastAppliedRev || mem.rev !== this._lastAppliedRev)) {
      if (mem.baseU === null) this.baseU = null;
      else if (Number.isFinite(mem.baseU)) this.baseU = clamp(mem.baseU, 0, 1);
    }
    const baseMinX = paper.left + 26;
    const baseMaxX = Math.max(baseMinX, paper.right - 26);
    const defaultAx = clamp(paper.right - 56, baseMinX, baseMaxX);
    const ax = Number.isFinite(this.baseU)
      ? baseMinX + clamp(this.baseU, 0, 1) * (baseMaxX - baseMinX)
      : defaultAx;
    const ay = clamp(paper.top, 0, Math.max(0, paper.bottom - 120));

    let maxBottomY = Math.min(paper.bottom - 56, h * 0.72);
    if (!this.isReading && typeof this.getBottomLimit === 'function') {
      const bailLimit = this.getBottomLimit();
      if (Number.isFinite(bailLimit) && bailLimit > ay + 100) {
        maxBottomY = Math.min(maxBottomY, bailLimit - 54);
      }
    }

    const paperW = Math.max(140, paper.right - paper.left);
    const paperH = Math.max(140, maxBottomY - ay);

    const baseSeg = clamp(Math.min(paperW * 0.28, paperH * 0.42), 76, 175);
    const L1 = baseSeg * 1.04;
    const L2 = baseSeg * 0.98;
    const L3 = baseSeg * 0.90;

    const jointBox = {
      left: paper.left + 12,
      right: paper.right - 12,
      top: ay + 12,
      bottom: Math.max(ay + 40, maxBottomY)
    };
    const headBox = {
      left: Math.min(paper.right - 58, paper.left + 58),
      right: Math.max(paper.left + 58, paper.right - 58),
      top: ay + 12,
      bottom: Math.max(ay + 40, maxBottomY)
    };

    const metrics = {
      hostRect, w, h, paper,
      baseMinX, baseMaxX, defaultAx,
      ax, ay, anchorY: ay + 14,
      L1, L2, L3,
      jointBox, headBox
    };
    if (hostRect.width >= 10 && hostRect.height >= 10) {
      this._metricsCache = metrics;
    }
    return metrics;
  }

  buildDefaultJoints(m) {
    const j0 = { x: m.ax, y: m.anchorY };
    const j1 = projectOnCircleInBox(j0.x, j0.y, m.L1, j0.x - m.L1 * 0.96, j0.y + m.L1 * 0.28, m.jointBox);
    const j2 = projectOnCircleInBox(j1.x, j1.y, m.L2, j1.x + m.L2 * 0.62, j1.y + m.L2 * 0.78, m.jointBox);
    const j3 = projectOnCircleInBox(j2.x, j2.y, m.L3, j2.x - m.L3 * 0.72, j2.y + m.L3 * 0.68, m.headBox);
    return { j0, j1, j2, j3 };
  }

  toPaperNorm(pt, m) {
    const pw = Math.max(1, m.paper.right - m.paper.left);
    const ph = Math.max(1, m.paper.bottom - m.paper.top);
    return { u: (pt.x - m.paper.left) / pw, v: (pt.y - m.paper.top) / ph };
  }

  fromPaperNorm(norm, m) {
    const pw = Math.max(1, m.paper.right - m.paper.left);
    const ph = Math.max(1, m.paper.bottom - m.paper.top);
    return { x: m.paper.left + norm.u * pw, y: m.paper.top + norm.v * ph };
  }

  ensureJoints(m, forceFromShared = false) {
    const mem = typeof this.getMemory === 'function' ? this.getMemory() : null;
    const hasShared = !!(mem && mem.joints && mem.joints.p1 && mem.joints.p2 && mem.joints.p3);
    const isNewerShared = hasShared && (!this._lastAppliedRev || mem.rev !== this._lastAppliedRev);
    const j0 = { x: m.ax, y: m.anchorY };

    if ((forceFromShared || isNewerShared || !this.joints) && hasShared) {
      const { p1, p2, p3 } = mem.joints;
      const raw1 = Number.isFinite(p1.u) ? this.fromPaperNorm(p1, m) : { x: p1.rx * m.w, y: p1.ry * m.h };
      const raw2 = Number.isFinite(p2.u) ? this.fromPaperNorm(p2, m) : { x: p2.rx * m.w, y: p2.ry * m.h };
      const raw3 = Number.isFinite(p3.u) ? this.fromPaperNorm(p3, m) : { x: p3.rx * m.w, y: p3.ry * m.h };
      const j1 = projectOnCircleInBox(j0.x, j0.y, m.L1, raw1.x, raw1.y, m.jointBox);
      const j2 = projectOnCircleInBox(j1.x, j1.y, m.L2, raw2.x, raw2.y, m.jointBox);
      const j3 = projectOnCircleInBox(j2.x, j2.y, m.L3, raw3.x, raw3.y, m.headBox);
      this.joints = { j0, j1, j2, j3 };
      this.manualAngleDeg = mem.manualAngleDeg !== undefined ? mem.manualAngleDeg : null;
      this._lastAppliedRev = mem.rev || 1;
      this._lightCoordsCache = null;
      return this.joints;
    }

    if (!this.joints) {
      this.joints = this.buildDefaultJoints(m);
    } else {
      const j1 = projectOnCircleInBox(j0.x, j0.y, m.L1, this.joints.j1.x, this.joints.j1.y, m.jointBox);
      const j2 = projectOnCircleInBox(j1.x, j1.y, m.L2, this.joints.j2.x, this.joints.j2.y, m.jointBox);
      const j3 = projectOnCircleInBox(j2.x, j2.y, m.L3, this.joints.j3.x, this.joints.j3.y, m.headBox);
      this.joints = { j0, j1, j2, j3 };
    }
    return this.joints;
  }

  persistMemory() {
    if (!this.joints || typeof this.setMemory !== 'function') return;
    const m = this.getMetrics();
    if (!m) return;
    const prev = typeof this.getMemory === 'function' ? this.getMemory() : null;
    const nextRev = ((prev && prev.rev) || 0) + 1;
    this._lastAppliedRev = nextRev;
    this.setMemory({
      rev: nextRev,
      baseU: Number.isFinite(this.baseU) ? clamp(this.baseU, 0, 1) : null,
      joints: {
        p1: this.toPaperNorm(this.joints.j1, m),
        p2: this.toPaperNorm(this.joints.j2, m),
        p3: this.toPaperNorm(this.joints.j3, m)
      },
      manualAngleDeg: this.manualAngleDeg
    });
  }

  // 方案 A：拖动顶部底座时整灯同步水平平移，顶到纸边时自然折弯避让并严格保持杆长
  solveForBaseTarget(targetAx, m) {
    const cur = this.ensureJoints(m);
    const nextAx = clamp(targetAx, m.baseMinX, m.baseMaxX);
    const dx = nextAx - cur.j0.x;
    const span = Math.max(1, m.baseMaxX - m.baseMinX);
    this.baseU = clamp((nextAx - m.baseMinX) / span, 0, 1);
    m.ax = nextAx;

    const j0 = { x: nextAx, y: m.anchorY };
    const j1 = projectOnCircleInBox(j0.x, j0.y, m.L1, cur.j1.x + dx, cur.j1.y, m.jointBox);
    const j2 = projectOnCircleInBox(j1.x, j1.y, m.L2, cur.j2.x + dx, cur.j2.y, m.jointBox);
    const j3 = projectOnCircleInBox(j2.x, j2.y, m.L3, cur.j3.x + dx, cur.j3.y, m.headBox);
    this.joints = { j0, j1, j2, j3 };
  }

  // 拖动灯罩：带纸面边框钳制的 FABRIK（支持完全伸直与 180° 完全折叠）
  solveForHeadTarget(tx, ty, m) {
    const cur = this.ensureJoints(m);
    const j0 = { x: m.ax, y: m.anchorY };
    let p1 = { ...cur.j1 };
    let p2 = { ...cur.j2 };
    let p3 = {
      x: clamp(tx, m.headBox.left, m.headBox.right),
      y: clamp(ty, m.headBox.top, m.headBox.bottom)
    };

    const target = { ...p3 };

    for (let iter = 0; iter < 10; iter++) {
      // Backward
      p3 = { ...target };
      p2 = projectOnCircleInBox(p3.x, p3.y, m.L3, p2.x, p2.y, m.jointBox);
      p1 = projectOnCircleInBox(p2.x, p2.y, m.L2, p1.x, p1.y, m.jointBox);
      // Forward（从固定底座出发，严格保长并守住纸边）
      p1 = projectOnCircleInBox(j0.x, j0.y, m.L1, p1.x, p1.y, m.jointBox);
      p2 = projectOnCircleInBox(p1.x, p1.y, m.L2, p2.x, p2.y, m.jointBox);
      p3 = projectOnCircleInBox(p2.x, p2.y, m.L3, p3.x, p3.y, m.headBox);
    }

    this.joints = { j0, j1: p1, j2: p2, j3: p3 };
  }

  // 拖动上肘 j1：绕底座定长旋转，尽量稳住灯头，超出臂长时自然牵引
  solveForJ1Target(tx, ty, m) {
    const cur = this.ensureJoints(m);
    const j0 = { x: m.ax, y: m.anchorY };
    const p1 = projectOnCircleInBox(j0.x, j0.y, m.L1, tx, ty, m.jointBox);

    let p2 = { ...cur.j2 };
    let p3 = { ...cur.j3 };
    const oldHead = { ...cur.j3 };

    for (let iter = 0; iter < 6; iter++) {
      p3 = { ...oldHead };
      p2 = projectOnCircleInBox(p3.x, p3.y, m.L3, p2.x, p2.y, m.jointBox);
      p2 = projectOnCircleInBox(p1.x, p1.y, m.L2, p2.x, p2.y, m.jointBox);
      p3 = projectOnCircleInBox(p2.x, p2.y, m.L3, p3.x, p3.y, m.headBox);
    }

    this.joints = { j0, j1: p1, j2: p2, j3: p3 };
  }

  // 拖动下肘 j2：先解算底座到 j2 的两段臂，再自然保持或牵引灯头
  solveForJ2Target(tx, ty, m) {
    const cur = this.ensureJoints(m);
    const j0 = { x: m.ax, y: m.anchorY };
    let p1 = { ...cur.j1 };
    let p2 = {
      x: clamp(tx, m.jointBox.left, m.jointBox.right),
      y: clamp(ty, m.jointBox.top, m.jointBox.bottom)
    };
    const target2 = { ...p2 };

    for (let iter = 0; iter < 8; iter++) {
      p2 = { ...target2 };
      p1 = projectOnCircleInBox(p2.x, p2.y, m.L2, p1.x, p1.y, m.jointBox);
      p1 = projectOnCircleInBox(j0.x, j0.y, m.L1, p1.x, p1.y, m.jointBox);
      p2 = projectOnCircleInBox(p1.x, p1.y, m.L2, p2.x, p2.y, m.jointBox);
    }

    const p3 = projectOnCircleInBox(p2.x, p2.y, m.L3, cur.j3.x, cur.j3.y, m.headBox);
    this.joints = { j0, j1: p1, j2: p2, j3: p3 };
  }

  // 计算关灯时的 180° 完全叠合姿态（三段水平紧贴纸面顶边重叠）
  getFoldedAngles(m) {
    const dir = (m.ax - m.paper.left) >= m.L1 + 16 ? Math.PI : 0;
    const rev = dir === Math.PI ? 0 : Math.PI;
    return [dir, rev, dir];
  }

  computeHeadAngleDeg() {
    return Number.isFinite(this.manualAngleDeg) ? clamp(this.manualAngleDeg, -65, 65) : 0;
  }

  renderGeometry() {
    if (!this.ensureMounted()) return;
    const p = clamp(this.progress, 0, 1);
    if (p <= 0.002) {
      this.svg.style.display = 'none';
      return;
    }
    this.svg.style.display = 'block';

    const m = this.getMetrics();
    if (!m) return;
    const parked = this.ensureJoints(m);

    let j0 = parked.j0;
    let j1 = parked.j1;
    let j2 = parked.j2;
    let j3 = parked.j3;

    // 展开/收回动画：按三段真实关节角从 180° 完全叠合态平滑插值到停放态（保持刚性定长）
    if (p < 0.999) {
      const targetA1 = Math.atan2(parked.j1.y - j0.y, parked.j1.x - j0.x);
      const targetA2 = Math.atan2(parked.j2.y - parked.j1.y, parked.j2.x - parked.j1.x);
      const targetA3 = Math.atan2(parked.j3.y - parked.j2.y, parked.j3.x - parked.j2.x);
      const [foldA1, foldA2, foldA3] = this.getFoldedAngles(m);

      const lerpAngle = (a, b, t) => {
        let d = b - a;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        return a + d * t;
      };

      const a1 = lerpAngle(foldA1, targetA1, p);
      const a2 = lerpAngle(foldA2, targetA2, p);
      const a3 = lerpAngle(foldA3, targetA3, p);

      j1 = projectOnCircleInBox(j0.x, j0.y, m.L1, j0.x + Math.cos(a1) * m.L1, j0.y + Math.sin(a1) * m.L1, m.jointBox);
      j2 = projectOnCircleInBox(j1.x, j1.y, m.L2, j1.x + Math.cos(a2) * m.L2, j1.y + Math.sin(a2) * m.L2, m.jointBox);
      j3 = projectOnCircleInBox(j2.x, j2.y, m.L3, j2.x + Math.cos(a3) * m.L3, j2.y + Math.sin(a3) * m.L3, m.headBox);
    }

    const alpha = clamp(p / 0.25, 0, 1);
    this.rootG.setAttribute('opacity', alpha.toFixed(3));

    this.rosetteG.setAttribute('transform', `translate(${m.ax.toFixed(1)}, ${m.ay.toFixed(1)})`);

    // 绘制三段加粗黄铜臂
    this.setTubeCoords(this.seg1, j0.x, j0.y, j1.x, j1.y);
    this.setTubeCoords(this.seg2, j1.x, j1.y, j2.x, j2.y);
    this.setTubeCoords(this.seg3, j2.x, j2.y, j3.x, j3.y);

    const mid2x = (j1.x + j2.x) * 0.5;
    const mid2y = (j1.y + j2.y) * 0.5;
    const deg2 = (Math.atan2(j2.y - j1.y, j2.x - j1.x) * 180) / Math.PI;
    this.seg2Collar.setAttribute('transform', `translate(${mid2x.toFixed(1)}, ${mid2y.toFixed(1)}) rotate(${deg2.toFixed(1)})`);

    // 四处滚花轴承关节定位
    this.joint0.g.setAttribute('transform', `translate(${j0.x.toFixed(1)}, ${j0.y.toFixed(1)})`);
    this.joint1.g.setAttribute('transform', `translate(${j1.x.toFixed(1)}, ${j1.y.toFixed(1)})`);
    this.joint2.g.setAttribute('transform', `translate(${j2.x.toFixed(1)}, ${j2.y.toFixed(1)})`);
    this.joint3.g.setAttribute('transform', `translate(${j3.x.toFixed(1)}, ${j3.y.toFixed(1)})`);

    // 银行家槽形灯罩定位与旋转
    const targetDeg = this.computeHeadAngleDeg(j3.x, j3.y, m);
    this.currentAngleDeg = targetDeg * p;
    const headScale = 0.7 + 0.3 * p;
    this.headG.setAttribute(
      'transform',
      `translate(${j3.x.toFixed(1)}, ${j3.y.toFixed(1)}) rotate(${this.currentAngleDeg.toFixed(1)}) scale(${headScale.toFixed(3)})`
    );
  }

  animateTo(target, reducedMotion) {
    if (this.animFrame) {
      cancelAnimationFrame(this.animFrame);
      this.animFrame = 0;
    }
    if (reducedMotion || Math.abs(this.progress - target) < 0.005) {
      this.progress = target;
      this.renderGeometry();
      return;
    }
    const startVal = this.progress;
    const delta = target - startVal;
    const duration = MOTION_TOKENS.lamp.toggleMs;
    const startTime = performance.now();
    const opening = delta > 0;

    const tick = (now) => {
      if (this.destroyed) return;
      const t = clamp((now - startTime) / duration, 0, 1);
      const eased = opening
        ? 1 - Math.pow(1 - t, 3)
        : t * t * (2.2 - 1.2 * t);
      this.progress = clamp(startVal + delta * eased, 0, 1);
      this.renderGeometry();
      if (t < 1) {
        this.animFrame = requestAnimationFrame(tick);
      } else {
        this.animFrame = 0;
        this.progress = target;
        this.renderGeometry();
      }
    };
    this.animFrame = requestAnimationFrame(tick);
  }

  clearParticleAnim() {
    if (this.particleFrame) {
      cancelAnimationFrame(this.particleFrame);
      this.particleFrame = 0;
    }
    if (this.particleG) {
      while (this.particleG.firstChild) this.particleG.removeChild(this.particleG.firstChild);
    }
  }

  spawnLampParticles(m, joints) {
    const pal = LAMP_FINISHES[this.finish] || LAMP_FINISHES.brass;
    const pts = [];
    const addSegmentPts = (a, b, count, color, rBase) => {
      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) / count;
        const x = a.x + (b.x - a.x) * t + (Math.random() - 0.5) * 6;
        const y = a.y + (b.y - a.y) * t + (Math.random() - 0.5) * 6;
        const ang = Math.random() * Math.PI * 2;
        const spd = 14 + Math.random() * 24;
        pts.push({
          x, y,
          dx: Math.cos(ang) * spd,
          dy: Math.sin(ang) * spd - 10,
          r: rBase * (0.7 + Math.random() * 0.7),
          color
        });
      }
    };

    addSegmentPts(joints.j0, joints.j1, 6, pal.particleArm[0], 2.2);
    addSegmentPts(joints.j1, joints.j2, 6, pal.particleArm[1], 2.1);
    addSegmentPts(joints.j2, joints.j3, 5, pal.particleArm[2], 2.0);

    const rad = ((this.currentAngleDeg || 0) * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    for (let i = 0; i < 18; i++) {
      const lx = -46 + (92 * i) / 17 + (Math.random() - 0.5) * 4;
      const ly = 16 + Math.random() * 26;
      const wx = joints.j3.x + lx * cos - ly * sin;
      const wy = joints.j3.y + lx * sin + ly * cos;
      const ang = Math.random() * Math.PI * 2;
      const spd = 16 + Math.random() * 28;
      const isPrimary = i % 3 !== 0;
      pts.push({
        x: wx, y: wy,
        dx: Math.cos(ang) * spd,
        dy: Math.sin(ang) * spd - 12,
        r: isPrimary ? (1.8 + Math.random() * 1.6) : (1.6 + Math.random() * 1.4),
        color: isPrimary ? pal.particleShadeA : pal.particleShadeB
      });
    }

    const nodes = pts.map((pt) => {
      const c = svgEl('circle', {
        cx: pt.x.toFixed(1),
        cy: pt.y.toFixed(1),
        r: pt.r.toFixed(2),
        fill: pt.color,
        opacity: '0'
      });
      this.particleG.appendChild(c);
      return { el: c, ...pt };
    });
    return nodes;
  }

  animateParticleModel(showModel, instant) {
    this.clearParticleAnim();
    const target = showModel ? 1 : 0;
    if (instant || Math.abs(this.particleProgress - target) < 0.005 || !this.svg || this.svg.style.display === 'none') {
      this.particleProgress = target;
      this.applyParticleVisual(target, []);
      return;
    }

    const m = this.getMetrics();
    if (!m) {
      this.particleProgress = target;
      this.applyParticleVisual(target, []);
      return;
    }
    const joints = this.ensureJoints(m, true);
    const particles = this.spawnLampParticles(m, joints);
    const startVal = this.particleProgress;
    const delta = target - startVal;
    const duration = MOTION_TOKENS.lamp.particleMs;
    const startTime = performance.now();

    const tick = (now) => {
      if (this.destroyed) return;
      const t = clamp((now - startTime) / duration, 0, 1);
      const eased = 1 - Math.pow(1 - t, 2.4);
      this.particleProgress = clamp(startVal + delta * eased, 0, 1);
      this.applyParticleVisual(this.particleProgress, particles);
      if (t < 1) {
        this.particleFrame = requestAnimationFrame(tick);
      } else {
        this.particleFrame = 0;
        this.particleProgress = target;
        this.clearParticleAnim();
        this.applyParticleVisual(target, []);
      }
    };
    this.particleFrame = requestAnimationFrame(tick);
  }

  applyParticleVisual(vis, particles) {
    if (!this.rootG) return;
    if (vis <= 0.002) {
      this.rootG.style.display = 'none';
      this.rootG.style.pointerEvents = 'none';
      return;
    }
    this.rootG.style.display = '';
    this.rootG.style.pointerEvents = vis > 0.85 ? '' : 'none';
    this.rootG.setAttribute('opacity', vis.toFixed(3));
    const dissolve = 1 - vis;
    this.rootG.setAttribute('transform', `translate(0, ${(-6 * dissolve).toFixed(2)})`);

    if (particles && particles.length) {
      const burstAlpha = Math.sin(Math.PI * clamp(dissolve, 0, 1)) * 0.95;
      for (const p of particles) {
        const px = p.x + p.dx * dissolve;
        const py = p.y + p.dy * dissolve;
        const pr = Math.max(0.2, p.r * (1 - 0.55 * dissolve));
        p.el.setAttribute('cx', px.toFixed(1));
        p.el.setAttribute('cy', py.toFixed(1));
        p.el.setAttribute('r', pr.toFixed(2));
        p.el.setAttribute('opacity', burstAlpha.toFixed(3));
      }
    }
  }

  sync(state) {
    if (this.destroyed) return;
    const nextVisible = !!state.visible;
    const nextModelHidden = !!state.modelHidden;
    const nextLampColor = (state.room && state.room.lamp) || '#ffd29a';
    const nextIntensity = Number.isFinite(state.intensity) ? state.intensity : 0.8;
    const nextFinish = Object.prototype.hasOwnProperty.call(LAMP_FINISHES, state.finish)
      ? state.finish
      : 'brass';
    if (!nextVisible && !this.visible && this.progress <= 0) {
      this.modelHidden = nextModelHidden;
      this.lampColor = nextLampColor;
      this.intensity = nextIntensity;
      if (nextFinish !== this.finish) this.applyFinish(nextFinish);
      this._lastSyncSig = 'hidden';
      return;
    }
    const mem = typeof this.getMemory === 'function' ? this.getMemory() : null;
    const memRev = (mem && mem.rev) || 0;
    const syncSig =
      (nextVisible ? 1 : 0) +
      '|' +
      (nextModelHidden ? 1 : 0) +
      '|' +
      nextLampColor +
      '|' +
      Math.round(nextIntensity * 1000) +
      '|' +
      nextFinish +
      '|' +
      memRev;
    if (nextVisible && this.svg && !this.svg.isConnected) {
      this.ensureMounted();
    } else if (nextVisible === this.visible && syncSig === this._lastSyncSig) {
      return;
    }
    const frozen = this._isFrozen();
    if (frozen && nextVisible === this.visible) {
      const intensityChanged = Math.abs(this.intensity - nextIntensity) > 0.001;
      this.lampColor = nextLampColor;
      this.intensity = nextIntensity;
      if (nextFinish !== this.finish) {
        this.applyFinish(nextFinish);
      } else if (intensityChanged || !this._lastSyncSig) {
        this.applyLightingAppearance();
      }
      if (nextModelHidden !== this.modelHidden) {
        this.modelHidden = nextModelHidden;
        this.animateParticleModel(!nextModelHidden, !!(state.reducedMotion || state.instant));
      }
      this._pendingUnfreezeSync = true;
      return;
    }
    if ((nextVisible !== this.visible || memRev !== this._lastAppliedRev) && !frozen) {
      this._metricsCache = null;
      this._lightCoordsCache = null;
    }
    if (nextVisible && this.host && this.host.isConnected) {
      const m = this.getMetrics();
      if (!m) {
        return;
      }
      this.ensureJoints(m, true);
    }
    const intensityChanged = Math.abs(this.intensity - nextIntensity) > 0.001;
    this.lampColor = nextLampColor;
    this.intensity = nextIntensity;
    if (nextFinish !== this.finish) {
      this.applyFinish(nextFinish);
    } else if (intensityChanged || nextVisible !== this.visible || !this._lastSyncSig) {
      this.applyLightingAppearance();
    }

    if (nextVisible !== this.visible) {
      this.visible = nextVisible;
      this.modelHidden = nextModelHidden;
      this.animateTo(nextVisible ? 1 : 0, !!(state.reducedMotion || state.instant));
      this.animateParticleModel(!nextModelHidden, true);
    } else {
      if (this.visible || this.progress > 0) {
        this.renderGeometry();
      }
      if (nextModelHidden !== this.modelHidden) {
        this.modelHidden = nextModelHidden;
        this.animateParticleModel(!nextModelHidden, !!(state.reducedMotion || state.instant));
      }
    }
    this._lastSyncSig = syncSig;
  }

  hideImmediate() {
    if (this.animFrame) {
      cancelAnimationFrame(this.animFrame);
      this.animFrame = 0;
    }
    if (this._dragRaf) {
      cancelAnimationFrame(this._dragRaf);
      this._dragRaf = 0;
    }
    this._pendingDragPos = null;
    this.clearParticleAnim();
    this.visible = false;
    this.progress = 0;
    this.handlePointerUp();
    this.invalidateLayoutCache();
    if (this.svg) this.svg.style.display = 'none';
  }

  resize() {
    if (this.destroyed) return;
    if (this._isFrozen()) {
      this._pendingUnfreezeSync = true;
      return;
    }
    this.invalidateLayoutCache();
    if (!this.visible && this.progress <= 0) return;
    this.renderGeometry();
  }

  handlePointerDown(e, mode) {
    if (e.button !== 0 || !this.visible || this.destroyed) return;
    e.preventDefault();
    e.stopPropagation();
    this._metricsCache = null;
    this._lightCoordsCache = null;
    const m = this.getMetrics(true);
    if (!m) return;
    const joints = this.ensureJoints(m, true);
    const px = e.clientX - m.hostRect.left;
    const py = e.clientY - m.hostRect.top;

    this.dragMode = mode;
    if (mode === 'base') {
      this.dragOffset = { x: m.ax - px, y: 0 };
      if (this.baseHit) this.baseHit.style.cursor = 'grabbing';
    } else if (mode === 'head') {
      this.manualAngleDeg = this.computeHeadAngleDeg();
      this.dragOffset = { x: joints.j3.x - px, y: joints.j3.y - py };
      this.shadeHit.style.cursor = 'grabbing';
    } else if (mode === 'j1') {
      this.dragOffset = { x: joints.j1.x - px, y: joints.j1.y - py };
      this.joint1.hit.style.cursor = 'grabbing';
    } else if (mode === 'j2') {
      this.dragOffset = { x: joints.j2.x - px, y: joints.j2.y - py };
      this.joint2.hit.style.cursor = 'grabbing';
    } else if (mode === 'rotate') {
      this.rotateStartPointerAngle = (Math.atan2(py - joints.j3.y, px - joints.j3.x) * 180) / Math.PI;
      this.rotateStartHeadAngle = this.computeHeadAngleDeg(joints.j3.x, joints.j3.y, m);
      if (this.shadeHit) this.shadeHit.style.cursor = 'grabbing';
    }
  }

  handlePointerMove(e) {
    if (!this.dragMode || this.destroyed) return;
    e.preventDefault();
    e.stopPropagation();
    this._pendingDragPos = { clientX: e.clientX, clientY: e.clientY };
    if (this._dragRaf) return;
    this._dragRaf = requestAnimationFrame(() => {
      this._dragRaf = 0;
      const pos = this._pendingDragPos;
      this._pendingDragPos = null;
      if (!pos || !this.dragMode || this.destroyed) return;
      const m = this.getMetrics();
      if (!m) return;
      const px = pos.clientX - m.hostRect.left;
      const py = pos.clientY - m.hostRect.top;

      if (this.dragMode === 'base') {
        this.solveForBaseTarget(px + this.dragOffset.x, m);
      } else if (this.dragMode === 'head') {
        this.solveForHeadTarget(px + this.dragOffset.x, py + this.dragOffset.y, m);
      } else if (this.dragMode === 'j1') {
        this.solveForJ1Target(px + this.dragOffset.x, py + this.dragOffset.y, m);
      } else if (this.dragMode === 'j2') {
        this.solveForJ2Target(px + this.dragOffset.x, py + this.dragOffset.y, m);
      } else if (this.dragMode === 'rotate' && this.joints) {
        const curPointerAngle = (Math.atan2(py - this.joints.j3.y, px - this.joints.j3.x) * 180) / Math.PI;
        let delta = curPointerAngle - this.rotateStartPointerAngle;
        while (delta > 180) delta -= 360;
        while (delta < -180) delta += 360;
        this.manualAngleDeg = clamp(this.rotateStartHeadAngle + delta, -65, 65);
      }

      this._lightCoordsCache = null;
      this.persistMemory();
      this.renderGeometry();
      if (typeof this.onMove === 'function') this.onMove();
    });
  }

  handlePointerUp() {
    if (this._dragRaf) {
      cancelAnimationFrame(this._dragRaf);
      this._dragRaf = 0;
    }
    this._pendingDragPos = null;
    if (!this.dragMode) return;
    this.dragMode = null;
    if (this.baseHit) this.baseHit.style.cursor = 'ew-resize';
    if (this.shadeHit) this.shadeHit.style.cursor = 'grab';
    if (this.joint1 && this.joint1.hit) this.joint1.hit.style.cursor = 'grab';
    if (this.joint2 && this.joint2.hit) this.joint2.hit.style.cursor = 'grab';
  }

  getLightCoords(paperRect) {
    if (this.destroyed || !this.host || !paperRect) return null;
    const m = this.getMetrics();
    if (!m) return this._lightCoordsCache ? this._lightCoordsCache.value : null;
    const joints = this.ensureJoints(m);
    const head = joints.j3;
    const angleDeg = this.computeHeadAngleDeg(head.x, head.y, m);
    const frozen = this._isFrozen();
    const cacheKey =
      (frozen ? 1 : 0) +
      '|' +
      Math.round(paperRect.x) +
      '|' +
      Math.round(paperRect.y) +
      '|' +
      Math.round(paperRect.width) +
      '|' +
      Math.round(paperRect.height) +
      '|' +
      Math.round(head.x * 10) +
      '|' +
      Math.round(head.y * 10) +
      '|' +
      Math.round(angleDeg * 10);
    if (this._lightCoordsCache && this._lightCoordsCache.key === cacheKey) {
      return this._lightCoordsCache.value;
    }

    const rad = (angleDeg * Math.PI) / 180;
    const openHostX = head.x - Math.sin(rad) * 44;
    const openHostY = head.y + Math.cos(rad) * 44;

    const throwDist = Math.max(130, paperRect.height * 0.36);
    const aimHostX = openHostX - Math.sin(rad) * throwDist;
    const aimHostY = openHostY + Math.cos(rad) * throwDist;

    const edRect = !frozen && this.editor && this.editor.isConnected
      ? this.editor.getBoundingClientRect()
      : null;
    let result;
    if (edRect && edRect.width >= 10 && edRect.height >= 10) {
      const openEdX = m.hostRect.left + openHostX - edRect.left;
      const openEdY = m.hostRect.top + openHostY - edRect.top;
      const aimEdX = m.hostRect.left + aimHostX - edRect.left;
      const aimEdY = m.hostRect.top + aimHostY - edRect.top;
      result = {
        position: {
          x: clamp((openEdX - paperRect.x) / Math.max(1, paperRect.width), -0.1, 1.1),
          y: clamp((openEdY - paperRect.y) / Math.max(1, paperRect.height), -0.1, 1.05)
        },
        target: {
          x: clamp((aimEdX - paperRect.x) / Math.max(1, paperRect.width), 0.04, 0.96),
          y: clamp((aimEdY - paperRect.y) / Math.max(1, paperRect.height), 0.08, 0.96)
        }
      };
    } else {
      // 换页滑移或编辑器暂时不可测时，直接按稳定纸面框投射光锥，免疫 translate3d 位移污染
      const pw = Math.max(1, m.paper.right - m.paper.left);
      const ph = Math.max(1, m.paper.bottom - m.paper.top);
      result = {
        position: {
          x: clamp((openHostX - m.paper.left) / pw, -0.1, 1.1),
          y: clamp((openHostY - m.paper.top) / ph, -0.1, 1.05)
        },
        target: {
          x: clamp((aimHostX - m.paper.left) / pw, 0.04, 0.96),
          y: clamp((aimHostY - m.paper.top) / ph, 0.08, 0.96)
        }
      };
    }
    this._lightCoordsCache = { key: cacheKey, value: result };
    return result;
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    if (this.animFrame) {
      cancelAnimationFrame(this.animFrame);
      this.animFrame = 0;
    }
    if (this._dragRaf) {
      cancelAnimationFrame(this._dragRaf);
      this._dragRaf = 0;
    }
    this._pendingDragPos = null;
    this._metricsCache = null;
    this._lightCoordsCache = null;
    this.clearParticleAnim();
    if (this.shadeHit) {
      this.shadeHit.removeEventListener('pointerdown', this._onShadeDown);
      this.shadeHit.removeEventListener('pointermove', this._onShadeHover);
      this.shadeHit.removeEventListener('dblclick', this._onShadeDblClick);
    }
    if (this.baseHit) {
      this.baseHit.removeEventListener('pointerdown', this._onBaseDown);
      this.baseHit.removeEventListener('dblclick', this._onBaseDblClick);
    }
    if (this.joint1 && this.joint1.hit) this.joint1.hit.removeEventListener('pointerdown', this._onJ1Down);
    if (this.joint2 && this.joint2.hit) this.joint2.hit.removeEventListener('pointerdown', this._onJ2Down);
    window.removeEventListener('pointermove', this._onWindowMove);
    window.removeEventListener('pointerup', this._onWindowUp, true);
    window.removeEventListener('pointercancel', this._onWindowUp, true);
    if (this.svg) {
      this.svg.remove();
      this.svg = null;
    }
  }
}

module.exports = { VictorianDeskLamp };
