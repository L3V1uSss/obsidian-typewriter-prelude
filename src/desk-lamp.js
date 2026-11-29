const SVG_NS = 'http://www.w3.org/2000/svg';
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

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

    this.destroyed = false;
    this.visible = false;
    this.progress = 0;
    this.animFrame = 0;

    this.dragMode = null; // 'head' | 'j1' | 'j2' | 'rotate'
    this.dragOffset = { x: 0, y: 0 };
    this.rotateStartPointerAngle = 0;
    this.rotateStartHeadAngle = 0;

    this.lampColor = '#ffd29a';
    this.intensity = 0.8;

    // 显式关节位置（host 坐标系）：j0(底座), j1(上肘), j2(下肘), j3(腕部/灯罩挂点)
    this.joints = null;
    this.manualAngleDeg = null;
    this.currentAngleDeg = 12;
    this.uid = 'tn-vdl-' + Math.random().toString(36).slice(2, 8);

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
    svg.style.zIndex = '32';
    svg.style.display = 'none';

    const defs = svgEl('defs');

    // 古董黄铜横向金属渐变
    const brassH = svgEl('linearGradient', { id: this.uid + '-brass-h', x1: '0%', y1: '0%', x2: '100%', y2: '0%' });
    brassH.append(
      svgEl('stop', { offset: '0%', 'stop-color': '#523914' }),
      svgEl('stop', { offset: '22%', 'stop-color': '#c79e4e' }),
      svgEl('stop', { offset: '48%', 'stop-color': '#f5e2a8' }),
      svgEl('stop', { offset: '76%', 'stop-color': '#ab7f32' }),
      svgEl('stop', { offset: '100%', 'stop-color': '#452f0f' })
    );

    // 古董黄铜径向高光（用于关节与旋钮）
    const brassRad = svgEl('radialGradient', { id: this.uid + '-brass-r', cx: '34%', cy: '28%', r: '72%' });
    brassRad.append(
      svgEl('stop', { offset: '0%', 'stop-color': '#faecc0' }),
      svgEl('stop', { offset: '45%', 'stop-color': '#c99f4d' }),
      svgEl('stop', { offset: '84%', 'stop-color': '#78551f' }),
      svgEl('stop', { offset: '100%', 'stop-color': '#3f290c' })
    );

    // 银行家槽形祖母绿玻璃纵向渐变（模拟长筒玻璃弧面）
    const emeraldV = svgEl('linearGradient', { id: this.uid + '-emerald-v', x1: '0%', y1: '0%', x2: '0%', y2: '100%' });
    emeraldV.append(
      svgEl('stop', { offset: '0%', 'stop-color': '#093420' }),
      svgEl('stop', { offset: '22%', 'stop-color': '#18804f' }),
      svgEl('stop', { offset: '42%', 'stop-color': '#27ad6d' }),
      svgEl('stop', { offset: '68%', 'stop-color': '#146d43' }),
      svgEl('stop', { offset: '100%', 'stop-color': '#093621' })
    );

    // 玻璃内透暖绿微光（随亮度变化）
    const emeraldGlow = svgEl('linearGradient', { id: this.uid + '-emerald-glow', x1: '0%', y1: '100%', x2: '0%', y2: '0%' });
    this.emeraldGlowStop0 = svgEl('stop', { offset: '0%', 'stop-color': '#93f2b6', 'stop-opacity': '0.42' });
    this.emeraldGlowStop1 = svgEl('stop', { offset: '55%', 'stop-color': '#2aa86b', 'stop-opacity': '0.16' });
    this.emeraldGlowStop2 = svgEl('stop', { offset: '100%', 'stop-color': '#0b3822', 'stop-opacity': '0' });
    emeraldGlow.append(this.emeraldGlowStop0, this.emeraldGlowStop1, this.emeraldGlowStop2);

    // 罩底长条白釉反光口
    const innerLip = svgEl('linearGradient', { id: this.uid + '-lip', x1: '0%', y1: '0%', x2: '100%', y2: '0%' });
    innerLip.append(
      svgEl('stop', { offset: '0%', 'stop-color': '#c99749' }),
      svgEl('stop', { offset: '18%', 'stop-color': '#ffe7b3' }),
      svgEl('stop', { offset: '50%', 'stop-color': '#fffbf0' }),
      svgEl('stop', { offset: '82%', 'stop-color': '#ffe7b3' }),
      svgEl('stop', { offset: '100%', 'stop-color': '#c99749' })
    );

    defs.append(brassH, brassRad, emeraldV, emeraldGlow, innerLip);
    svg.appendChild(defs);

    const rootG = svgEl('g');
    this.rootG = rootG;

    // 1. 顶部黄铜阶梯基座（紧贴纸面顶边与灯泡正下方）
    this.rosetteG = svgEl('g');
    this.rosetteG.append(
      svgEl('rect', { x: -20, y: -3, width: 40, height: 7, rx: 3, fill: `url(#${this.uid}-brass-h)`, stroke: '#452e0e', 'stroke-width': 1.1 }),
      svgEl('rect', { x: -13, y: 3.5, width: 26, height: 5.5, rx: 2, fill: `url(#${this.uid}-brass-h)`, stroke: '#452e0e', 'stroke-width': 0.9 }),
      svgEl('path', { d: 'M -8,9 L -8,16 C -8,19.5 8,19.5 8,16 L 8,9 Z', fill: `url(#${this.uid}-brass-h)`, stroke: '#452e0e', 'stroke-width': 0.9 })
    );

    // 2. 加粗三段实心黄铜机械臂（彻底移除弹簧结构）
    this.seg1 = this.createBrassTube(10.5);
    this.seg2 = this.createBrassTube(9.2);
    this.seg3 = this.createBrassTube(8.0);

    // 中臂雕花黄铜束环（增加维多利亚机械厚重感）
    this.seg2Collar = svgEl('g');
    this.seg2Collar.append(
      svgEl('rect', { x: -7, y: -6.2, width: 14, height: 12.4, rx: 2.5, fill: `url(#${this.uid}-brass-h)`, stroke: '#452e0e', 'stroke-width': 1.0 }),
      svgEl('line', { x1: -2.8, y1: -5.8, x2: -2.8, y2: 5.8, stroke: '#543912', 'stroke-width': 1.0 }),
      svgEl('line', { x1: 2.8, y1: -5.8, x2: 2.8, y2: 5.8, stroke: '#543912', 'stroke-width': 1.0 })
    );

    // 3. 四处加粗滚花黄铜轴承关节（上肘 j1、下肘 j2 可直接拖动调节）
    this.joint0 = this.createVictorianJoint(8.5, false, false);
    this.joint1 = this.createVictorianJoint(9.5, true, true);
    this.joint2 = this.createVictorianJoint(8.8, true, true);
    this.joint3 = this.createVictorianJoint(7.2, false, false);

    // 4. 精简银行家绿玻璃灯罩（顶部短黄铜臂连接腕关节 + 左右底缘严丝合缝黄铜包口）
    const headG = svgEl('g', { class: 'tn-banker-lamp-head' });
    headG.style.pointerEvents = 'auto';
    headG.style.touchAction = 'none';

    // 顶部腕关节 (0, 0) 到灯罩顶面 (0, 12.5) 的短节黄铜机械臂 + 贴合法兰座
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
      fill: `url(#${this.uid}-brass-h)`,
      stroke: '#452e0e',
      'stroke-width': 0.85
    });

    // 祖母绿玻璃灯罩主体（底缘 x: -52 ~ +52, y: 41）
    const shadePath = 'M -43,12 L 43,12 Q 48,12 49.5,17.5 L 52,41 L -52,41 L -49.5,17.5 Q -48,12 -43,12 Z';
    const shadeGlass = svgEl('path', {
      d: shadePath,
      fill: `url(#${this.uid}-emerald-v)`,
      stroke: '#082c1b',
      'stroke-width': 1.05
    });
    const shadeInnerGlow = svgEl('path', {
      d: shadePath,
      fill: `url(#${this.uid}-emerald-glow)`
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

    // 严格贴合灯罩底缘与左右斜角的黄铜包边槽口（消除两侧尖角外露）
    this.glowLip = svgEl('path', {
      d: 'M -52.3,38.4 L -52.6,41.6 Q -52.6,44.4 -49.6,44.4 L 49.6,44.4 Q 52.6,44.4 52.6,41.6 L 52.3,38.4 L 51.4,38.4 L 51.6,40.7 L -51.6,40.7 L -51.4,38.4 Z',
      fill: `url(#${this.uid}-lip)`,
      stroke: '#593c12',
      'stroke-width': 0.9,
      'stroke-linejoin': 'round'
    });
    const rimSeamLine = svgEl('line', {
      x1: -51.8, y1: 40.9, x2: 51.8, y2: 40.9,
      stroke: `url(#${this.uid}-brass-h)`,
      'stroke-width': 1.15,
      'stroke-linecap': 'round'
    });

    // 统一灯罩交互热区：中部 [-28, 28] 调节机械臂，两侧调角，统一白手 grab 光标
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
      // 兜底：基于腕关节坐标与当前灯罩旋转角反算本地 X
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
    this._onShadeHover = (e) => {
      if (this.dragMode || !this.shadeHit) return;
      this.shadeHit.style.cursor = 'grab';
    };
    this._onShadeDblClick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.manualAngleDeg = null;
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
      fill: `url(#${this.uid}-brass-r)`,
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
    if (withWingNut) {
      g.append(svgEl('path', {
        d: `M -${(radius * 1.2).toFixed(1)},0 L -${(radius * 0.65).toFixed(1)},-2.5 L -${(radius * 0.65).toFixed(1)},2.5 Z M ${(radius * 1.2).toFixed(1)},0 L ${(radius * 0.65).toFixed(1)},-2.5 L ${(radius * 0.65).toFixed(1)},2.5 Z`,
        fill: '#d8b05e',
        stroke: '#452e0e',
        'stroke-width': 0.7
      }));
    }
    let hit = null;
    if (draggable) {
      g.style.pointerEvents = 'auto';
      g.style.touchAction = 'none';
      hit = svgEl('circle', { cx: 0, cy: 0, r: radius + 9, fill: 'transparent' });
      hit.style.cursor = 'grab';
      const title = svgEl('title');
      title.textContent = '拖动黄铜关节调节机械臂姿态';
      g.append(hit, title);
    }
    return { g, hit };
  }

  applyLightingAppearance() {
    const a = clamp(0.28 + this.intensity * 0.72, 0.25, 1);
    this.emeraldGlowStop0.setAttribute('stop-opacity', (0.44 * a).toFixed(3));
    this.emeraldGlowStop1.setAttribute('stop-opacity', (0.16 * a).toFixed(3));
    this.glowLip.setAttribute('opacity', (0.62 + 0.38 * a).toFixed(3));
  }

  getMetrics() {
    const hostRect = this.host.getBoundingClientRect();
    const w = Math.max(180, hostRect.width);
    const h = Math.max(180, hostRect.height);

    // 读取纸质页面边框（所有机械臂与关节均严禁超出此边界）
    let paper = { left: 24, right: w - 24, top: 38, bottom: h - 32 };
    if (typeof this.getPaperBounds === 'function') {
      const pb = this.getPaperBounds();
      if (pb && pb.right - pb.left > 140 && pb.bottom - pb.top > 120) {
        paper = {
          left: clamp(pb.left, 0, w - 120),
          right: clamp(pb.right, 120, w),
          top: clamp(pb.top, 0, h - 120),
          bottom: clamp(pb.bottom, 120, h)
        };
      }
    }

    let ax = paper.right - 56;
    let ay = paper.top;
    const btn = typeof this.getLampButton === 'function' ? this.getLampButton() : null;
    if (btn && btn.isConnected) {
      const bRect = btn.getBoundingClientRect();
      if (bRect.width > 0 && bRect.height > 0) {
        ax = bRect.left + bRect.width * 0.5 - hostRect.left;
        ay = Math.max(paper.top, bRect.bottom - hostRect.top);
      }
    }
    // 锚点严守纸面边框内
    ax = clamp(ax, paper.left + 26, paper.right - 26);
    ay = clamp(ay, paper.top, Math.min(paper.top + 48, paper.bottom - 120));

    let maxBottomY = Math.min(paper.bottom - 56, h * 0.72);
    if (!this.isReading && typeof this.getBottomLimit === 'function') {
      const bailLimit = this.getBottomLimit();
      if (Number.isFinite(bailLimit) && bailLimit > ay + 100) {
        maxBottomY = Math.min(maxBottomY, bailLimit - 54);
      }
    }

    const paperW = Math.max(140, paper.right - paper.left);
    const paperH = Math.max(140, maxBottomY - ay);

    // 三段刚性等长比例（适度收敛于纸面宽度的 ~29%，保证在纸内可 180° 完全折叠也可笔直伸展）
    const baseSeg = clamp(Math.min(paperW * 0.28, paperH * 0.42), 76, 175);
    const L1 = baseSeg * 1.04;
    const L2 = baseSeg * 0.98;
    const L3 = baseSeg * 0.90;

    // 关节与灯头在纸面内的安全活动框（绝不越出纸质页面边框）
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

    return {
      hostRect, w, h, paper,
      ax, ay, anchorY: ay + 14,
      L1, L2, L3,
      jointBox, headBox
    };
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
    const prev = typeof this.getMemory === 'function' ? this.getMemory() : null;
    const nextRev = ((prev && prev.rev) || 0) + 1;
    this._lastAppliedRev = nextRev;
    this.setMemory({
      rev: nextRev,
      joints: {
        p1: this.toPaperNorm(this.joints.j1, m),
        p2: this.toPaperNorm(this.joints.j2, m),
        p3: this.toPaperNorm(this.joints.j3, m)
      },
      manualAngleDeg: this.manualAngleDeg
    });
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
    if (this.destroyed || !this.svg || !this.host.isConnected) return;
    const p = clamp(this.progress, 0, 1);
    if (p <= 0.002) {
      this.svg.style.display = 'none';
      return;
    }
    this.svg.style.display = 'block';

    const m = this.getMetrics();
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
    const duration = 500;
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

    addSegmentPts(joints.j0, joints.j1, 6, '#e3be6b', 2.2);
    addSegmentPts(joints.j1, joints.j2, 6, '#d4aa52', 2.1);
    addSegmentPts(joints.j2, joints.j3, 5, '#e8c87a', 2.0);

    // 银行家绿玻璃灯罩轮廓采样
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
      const isEmerald = i % 3 !== 0;
      pts.push({
        x: wx, y: wy,
        dx: Math.cos(ang) * spd,
        dy: Math.sin(ang) * spd - 12,
        r: isEmerald ? (1.8 + Math.random() * 1.6) : (1.6 + Math.random() * 1.4),
        color: isEmerald ? '#34c97e' : '#ffe49e'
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
    const joints = this.ensureJoints(m, true);
    const particles = this.spawnLampParticles(m, joints);
    const startVal = this.particleProgress;
    const delta = target - startVal;
    const duration = 420;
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
    if (nextVisible && this.host && this.host.isConnected) {
      this.ensureJoints(this.getMetrics(), true);
    }
    this.lampColor = (state.room && state.room.lamp) || '#ffd29a';
    this.intensity = Number.isFinite(state.intensity) ? state.intensity : 0.8;
    this.applyLightingAppearance();

    const nextModelHidden = !!state.modelHidden;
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
  }

  hideImmediate() {
    if (this.animFrame) {
      cancelAnimationFrame(this.animFrame);
      this.animFrame = 0;
    }
    this.visible = false;
    this.progress = 0;
    this.dragMode = null;
    if (this.svg) this.svg.style.display = 'none';
  }

  resize() {
    if (this.destroyed || (!this.visible && this.progress <= 0)) return;
    this.renderGeometry();
  }

  handlePointerDown(e, mode) {
    if (e.button !== 0 || !this.visible || this.destroyed) return;
    e.preventDefault();
    e.stopPropagation();
    const m = this.getMetrics();
    const joints = this.ensureJoints(m, true);
    const px = e.clientX - m.hostRect.left;
    const py = e.clientY - m.hostRect.top;

    this.dragMode = mode;
    if (mode === 'head') {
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
    const m = this.getMetrics();
    const px = e.clientX - m.hostRect.left;
    const py = e.clientY - m.hostRect.top;

    if (this.dragMode === 'head') {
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

    this.persistMemory();
    this.renderGeometry();
    if (typeof this.onMove === 'function') this.onMove();
  }

  handlePointerUp() {
    if (!this.dragMode) return;
    this.dragMode = null;
    if (this.shadeHit) this.shadeHit.style.cursor = 'grab';
    if (this.shadeHit) this.shadeHit.style.cursor = 'grab';
    if (this.joint1 && this.joint1.hit) this.joint1.hit.style.cursor = 'grab';
    if (this.joint2 && this.joint2.hit) this.joint2.hit.style.cursor = 'grab';
  }

  getLightCoords(paperRect) {
    if (this.destroyed || !this.host || !this.editor || !paperRect) return null;
    const m = this.getMetrics();
    const joints = this.ensureJoints(m);
    const head = joints.j3;
    const edRect = this.editor.getBoundingClientRect();
    if (edRect.width < 10 || edRect.height < 10) return null;

    const angleDeg = this.computeHeadAngleDeg(head.x, head.y, m);
    const rad = (angleDeg * Math.PI) / 180;

    const openHostX = head.x - Math.sin(rad) * 44;
    const openHostY = head.y + Math.cos(rad) * 44;

    const throwDist = Math.max(130, paperRect.height * 0.36);
    const aimHostX = openHostX - Math.sin(rad) * throwDist;
    const aimHostY = openHostY + Math.cos(rad) * throwDist;

    const openEdX = m.hostRect.left + openHostX - edRect.left;
    const openEdY = m.hostRect.top + openHostY - edRect.top;
    const aimEdX = m.hostRect.left + aimHostX - edRect.left;
    const aimEdY = m.hostRect.top + aimHostY - edRect.top;

    return {
      position: {
        x: clamp((openEdX - paperRect.x) / Math.max(1, paperRect.width), -0.1, 1.1),
        y: clamp((openEdY - paperRect.y) / Math.max(1, paperRect.height), -0.1, 1.05)
      },
      target: {
        x: clamp((aimEdX - paperRect.x) / Math.max(1, paperRect.width), 0.04, 0.96),
        y: clamp((aimEdY - paperRect.y) / Math.max(1, paperRect.height), 0.08, 0.96)
      }
    };
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    if (this.animFrame) {
      cancelAnimationFrame(this.animFrame);
      this.animFrame = 0;
    }
    this.clearParticleAnim();
    if (this.shadeHit) {
      this.shadeHit.removeEventListener('pointerdown', this._onShadeDown);
      this.shadeHit.removeEventListener('pointermove', this._onShadeHover);
      this.shadeHit.removeEventListener('dblclick', this._onShadeDblClick);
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
