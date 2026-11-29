const SVG_NS = 'http://www.w3.org/2000/svg';
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

class ReadingDeskLamp {
  constructor(options) {
    this.host = options.host;
    this.editor = options.editor;
    this.getLampButton = options.getLampButton;
    this.getMemory = options.getMemory;
    this.setMemory = options.setMemory;
    this.onMove = options.onMove;

    this.destroyed = false;
    this.visible = false;
    this.progress = 0;
    this.animFrame = 0;
    this.dragging = false;
    this.dragOffset = { x: 0, y: 0 };

    this.style = 'classic';
    this.lampColor = '#ffd29a';
    this.trimColor = '#c9a35c';
    this.intensity = 0.8;

    this.anchor = { x: 0, y: 0 };
    this.head = null;
    this.uid = 'tn-dl-' + Math.random().toString(36).slice(2, 8);

    this.mount();
  }

  mount() {
    if (!this.host || !this.host.isConnected) return;
    const hostPos = getComputedStyle(this.host).position;
    if (!hostPos || hostPos === 'static') this.host.style.position = 'relative';

    const svg = svgEl('svg', {
      class: 'tn-reading-desk-lamp-svg',
      'aria-hidden': 'true'
    });
    svg.style.position = 'absolute';
    svg.style.inset = '0';
    svg.style.width = '100%';
    svg.style.height = '100%';
    svg.style.overflow = 'hidden';
    svg.style.pointerEvents = 'none';
    svg.style.zIndex = '30';
    svg.style.display = 'none';

    const defs = svgEl('defs');
    const glowGrad = svgEl('radialGradient', { id: this.uid + '-glow', cx: '50%', cy: '15%', r: '80%' });
    this.glowStop0 = svgEl('stop', { offset: '0%', 'stop-color': this.lampColor, 'stop-opacity': '0.55' });
    this.glowStop1 = svgEl('stop', { offset: '60%', 'stop-color': this.lampColor, 'stop-opacity': '0.16' });
    this.glowStop2 = svgEl('stop', { offset: '100%', 'stop-color': this.lampColor, 'stop-opacity': '0' });
    glowGrad.append(this.glowStop0, this.glowStop1, this.glowStop2);
    defs.appendChild(glowGrad);
    svg.appendChild(defs);

    const rootG = svgEl('g');
    this.rootG = rootG;

    // 1. 灯泡下方底座夹具
    this.mountBase = svgEl('rect', { width: 20, height: 8, rx: 3 });
    this.mountStem = svgEl('rect', { width: 8, height: 7, rx: 2 });

    // 2. 上臂双连杆（经典平行四边形结构）
    this.upperShadow = svgEl('line', { 'stroke-linecap': 'round', 'stroke-width': 7.5, stroke: 'rgba(0,0,0,0.28)' });
    this.upperRodA = svgEl('line', { 'stroke-linecap': 'round', 'stroke-width': 2.6 });
    this.upperRodB = svgEl('line', { 'stroke-linecap': 'round', 'stroke-width': 1.8 });
    this.upperSpring = svgEl('line', { 'stroke-linecap': 'round', 'stroke-width': 1.1, 'stroke-dasharray': '2.5 2.5', opacity: '0.75' });

    // 3. 前臂双连杆
    this.lowerShadow = svgEl('line', { 'stroke-linecap': 'round', 'stroke-width': 6.5, stroke: 'rgba(0,0,0,0.26)' });
    this.lowerRodA = svgEl('line', { 'stroke-linecap': 'round', 'stroke-width': 2.4 });
    this.lowerRodB = svgEl('line', { 'stroke-linecap': 'round', 'stroke-width': 1.6 });

    // 4. 三个机械铰链关节
    this.jointAnchor = this.createJoint(5.2);
    this.jointElbow = this.createJoint(6.0);
    this.jointWrist = this.createJoint(4.6);

    // 5. 可拖拽灯罩组（仅该组响应鼠标指针）
    const headG = svgEl('g', { class: 'tn-desk-lamp-head' });
    headG.style.pointerEvents = 'auto';
    headG.style.cursor = 'grab';
    headG.style.touchAction = 'none';

    this.lightCone = svgEl('polygon', {
      points: '-17,9 17,9 46,72 -46,72',
      fill: `url(#${this.uid}-glow)`
    });
    this.lightCone.style.pointerEvents = 'none';

    this.shadeCap = svgEl('rect', { x: -7, y: -15, width: 14, height: 9, rx: 3 });
    this.shadeBody = svgEl('path', { d: 'M -10 -7 L 10 -7 L 22 9 L -22 9 Z' });
    this.shadeRim = svgEl('line', { x1: -22, y1: 9, x2: 22, y2: 9, 'stroke-width': 2, 'stroke-linecap': 'round' });
    this.bulbGlow = svgEl('ellipse', { cx: 0, cy: 9.5, rx: 15, ry: 3.2 });
    this.handleBar = svgEl('path', { d: 'M -5 -15 C -5 -21, 5 -21, 5 -15', fill: 'none', 'stroke-width': 1.8, 'stroke-linecap': 'round' });

    // 透明扩大命中热区，方便抓握
    this.hitArea = svgEl('circle', { cx: 0, cy: 0, r: 30, fill: 'transparent' });

    headG.append(this.lightCone, this.handleBar, this.shadeCap, this.shadeBody, this.shadeRim, this.bulbGlow, this.hitArea);
    this.headG = headG;

    rootG.append(
      this.upperShadow,
      this.lowerShadow,
      this.upperRodA,
      this.upperRodB,
      this.upperSpring,
      this.lowerRodA,
      this.lowerRodB,
      this.mountBase,
      this.mountStem,
      this.jointAnchor.g,
      this.jointElbow.g,
      this.jointWrist.g,
      headG
    );
    svg.appendChild(rootG);
    this.host.appendChild(svg);
    this.svg = svg;

    this._onPointerDown = (e) => this.handlePointerDown(e);
    this._onPointerMove = (e) => this.handlePointerMove(e);
    this._onPointerUp = (e) => this.handlePointerUp(e);
    headG.addEventListener('pointerdown', this._onPointerDown);
    headG.addEventListener('pointermove', this._onPointerMove);
    headG.addEventListener('pointerup', this._onPointerUp);
    headG.addEventListener('pointercancel', this._onPointerUp);
  }

  createJoint(radius) {
    const g = svgEl('g');
    const outer = svgEl('circle', { cx: 0, cy: 0, r: radius, 'stroke-width': 1.4 });
    const inner = svgEl('circle', { cx: 0, cy: 0, r: Math.max(1.8, radius * 0.42) });
    g.append(outer, inner);
    return { g, outer, inner };
  }

  applyTheme() {
    const isBraun = this.style === 'braun';
    const rodMain = isBraun ? '#cfd5dc' : '#262930';
    const rodSub = isBraun ? '#98a1ab' : '#3a3e47';
    const jointFill = isBraun ? '#2b2f35' : '#1b1d22';
    const jointStroke = isBraun ? '#d7dce2' : this.trimColor;
    const rivet = isBraun ? '#e4e8ec' : this.trimColor;
    const shadeFill = isBraun ? '#ecebe4' : '#22252b';
    const shadeStroke = isBraun ? '#7b828c' : this.trimColor;
    const capFill = isBraun ? '#32363d' : '#1b1d22';

    this.mountBase.setAttribute('fill', jointFill);
    this.mountBase.setAttribute('stroke', jointStroke);
    this.mountBase.setAttribute('stroke-width', '1.3');
    this.mountStem.setAttribute('fill', rodMain);

    this.upperRodA.setAttribute('stroke', rodMain);
    this.upperRodB.setAttribute('stroke', rodSub);
    this.upperSpring.setAttribute('stroke', jointStroke);
    this.lowerRodA.setAttribute('stroke', rodMain);
    this.lowerRodB.setAttribute('stroke', rodSub);

    for (const j of [this.jointAnchor, this.jointElbow, this.jointWrist]) {
      j.outer.setAttribute('fill', jointFill);
      j.outer.setAttribute('stroke', jointStroke);
      j.inner.setAttribute('fill', rivet);
    }

    this.shadeCap.setAttribute('fill', capFill);
    this.shadeCap.setAttribute('stroke', shadeStroke);
    this.shadeCap.setAttribute('stroke-width', '1.3');
    this.shadeBody.setAttribute('fill', shadeFill);
    this.shadeBody.setAttribute('stroke', shadeStroke);
    this.shadeBody.setAttribute('stroke-width', '1.5');
    this.shadeRim.setAttribute('stroke', shadeStroke);
    this.handleBar.setAttribute('stroke', jointStroke);

    this.bulbGlow.setAttribute('fill', this.lampColor);
    const glowAlpha = clamp(0.25 + this.intensity * 0.75, 0.2, 1);
    this.bulbGlow.setAttribute('opacity', String(glowAlpha));
    this.glowStop0.setAttribute('stop-color', this.lampColor);
    this.glowStop0.setAttribute('stop-opacity', String((0.48 * glowAlpha).toFixed(3)));
    this.glowStop1.setAttribute('stop-color', this.lampColor);
    this.glowStop1.setAttribute('stop-opacity', String((0.14 * glowAlpha).toFixed(3)));
    this.glowStop2.setAttribute('stop-color', this.lampColor);
  }

  getMetrics() {
    const hostRect = this.host.getBoundingClientRect();
    const w = Math.max(120, hostRect.width);
    const h = Math.max(120, hostRect.height);

    let ax = w - 82;
    let ay = 36;
    const btn = typeof this.getLampButton === 'function' ? this.getLampButton() : null;
    if (btn && btn.isConnected) {
      const bRect = btn.getBoundingClientRect();
      if (bRect.width > 0 && bRect.height > 0) {
        ax = bRect.left + bRect.width * 0.5 - hostRect.left;
        ay = bRect.bottom - hostRect.top;
      }
    }
    ax = clamp(ax, 60, w - 20);
    ay = clamp(ay, 16, Math.min(80, h * 0.25));

    // 两节连杆固定长度（随窗口比例适配，拖动时保持刚性不伸缩）
    const reachSpan = clamp(Math.min(w * 0.62, h * 0.56), 190, 420);
    const L1 = reachSpan * 0.52;
    const L2 = reachSpan * 0.48;
    const minReach = Math.max(46, Math.abs(L1 - L2) + 28);
    const maxReach = L1 + L2 - 10;

    return { hostRect, w, h, ax, ay, L1, L2, minReach, maxReach };
  }

  clampHead(hx, hy, m) {
    const minX = Math.max(46, m.w * 0.14);
    const maxX = Math.min(m.w - 34, m.ax + 12);
    const minY = m.ay + 52;
    const maxY = Math.max(minY + 30, Math.min(m.h - 90, m.h * 0.58));

    let x = clamp(hx, minX, Math.max(minX, maxX));
    let y = clamp(hy, minY, maxY);

    // 约束在二连杆可达环形半径内
    let dx = x - m.ax;
    let dy = y - m.ay;
    let d = Math.hypot(dx, dy) || 1;
    if (d > m.maxReach) {
      x = m.ax + (dx / d) * m.maxReach;
      y = m.ay + (dy / d) * m.maxReach;
    } else if (d < m.minReach) {
      x = m.ax + (dx / d) * m.minReach;
      y = m.ay + (dy / d) * m.minReach;
    }
    return {
      x: clamp(x, minX, Math.max(minX, maxX)),
      y: clamp(y, minY, maxY)
    };
  }

  ensureHeadPosition(m) {
    const mem = typeof this.getMemory === 'function' ? this.getMemory() : null;
    if (!this.head && mem && Number.isFinite(mem.rx) && Number.isFinite(mem.ry)) {
      this.head = this.clampHead(mem.rx * m.w, mem.ry * m.h, m);
    } else if (!this.head) {
      const defX = m.ax - Math.min(148, m.w * 0.18);
      const defY = m.ay + Math.min(132, m.h * 0.2);
      this.head = this.clampHead(defX, defY, m);
    } else {
      this.head = this.clampHead(this.head.x, this.head.y, m);
    }
    return this.head;
  }

  solveIK(ax, ay, wx, wy, L1, L2) {
    const dx = wx - ax;
    const dy = wy - ay;
    const d = clamp(Math.hypot(dx, dy), Math.abs(L1 - L2) + 1, L1 + L2 - 0.5);
    const baseAngle = Math.atan2(dy, dx);
    const cosA = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
    const alpha = Math.acos(cosA);
    // 肘部向内上方（纸面上沿方向）弯折，避免超出右侧窗口边缘
    const elbowAngle = baseAngle + alpha;
    return {
      ex: ax + Math.cos(elbowAngle) * L1,
      ey: ay + Math.sin(elbowAngle) * L1
    };
  }

  renderGeometry() {
    if (this.destroyed || !this.svg || !this.host.isConnected) return;
    const p = clamp(this.progress, 0, 1);
    if (p <= 0.001) {
      this.svg.style.display = 'none';
      return;
    }
    this.svg.style.display = 'block';

    const m = this.getMetrics();
    this.anchor = { x: m.ax, y: m.ay };
    const parked = this.ensureHeadPosition(m);

    // 折叠伸出/收回插值：从灯泡图标正下方收拢位置平滑展开到停放位
    const foldX = m.ax - 12;
    const foldY = m.ay + 24;
    const curX = foldX + (parked.x - foldX) * p;
    const curY = foldY + (parked.y - foldY) * p;
    const curL1 = m.L1 * (0.28 + 0.72 * p);
    const curL2 = m.L2 * (0.28 + 0.72 * p);

    const wristX = curX;
    const wristY = curY - 14;
    const { ex, ey } = this.solveIK(m.ax, m.ay + 6, wristX, wristY, curL1, curL2);

    this.rootG.setAttribute('opacity', String(clamp(p * 1.4, 0, 1).toFixed(3)));

    this.mountBase.setAttribute('x', (m.ax - 10).toFixed(1));
    this.mountBase.setAttribute('y', (m.ay - 2).toFixed(1));
    this.mountStem.setAttribute('x', (m.ax - 4).toFixed(1));
    this.mountStem.setAttribute('y', (m.ay + 4).toFixed(1));

    const setLine = (el, x1, y1, x2, y2) => {
      el.setAttribute('x1', x1.toFixed(1));
      el.setAttribute('y1', y1.toFixed(1));
      el.setAttribute('x2', x2.toFixed(1));
      el.setAttribute('y2', y2.toFixed(1));
    };

    // 上臂双杆与弹簧线
    const uAng = Math.atan2(ey - (m.ay + 6), ex - m.ax);
    const uPx = -Math.sin(uAng) * 3.2;
    const uPy = Math.cos(uAng) * 3.2;
    setLine(this.upperShadow, m.ax, m.ay + 9, ex, ey + 3);
    setLine(this.upperRodA, m.ax + uPx, m.ay + 6 + uPy, ex + uPx, ey + uPy);
    setLine(this.upperRodB, m.ax - uPx, m.ay + 6 - uPy, ex - uPx, ey - uPy);
    setLine(this.upperSpring, m.ax + uPx * 1.4, m.ay + 6 + uPy * 1.4, m.ax + (ex - m.ax) * 0.58 + uPx * 1.4, m.ay + 6 + (ey - (m.ay + 6)) * 0.58 + uPy * 1.4);

    // 前臂双杆
    const lAng = Math.atan2(wristY - ey, wristX - ex);
    const lPx = -Math.sin(lAng) * 2.5;
    const lPy = Math.cos(lAng) * 2.5;
    setLine(this.lowerShadow, ex, ey + 3, wristX, wristY + 3);
    setLine(this.lowerRodA, ex + lPx, ey + lPy, wristX + lPx, wristY + lPy);
    setLine(this.lowerRodB, ex - lPx, ey - lPy, wristX - lPx, wristY - lPy);

    // 关节定位
    this.jointAnchor.g.setAttribute('transform', `translate(${m.ax.toFixed(1)}, ${(m.ay + 6).toFixed(1)})`);
    this.jointElbow.g.setAttribute('transform', `translate(${ex.toFixed(1)}, ${ey.toFixed(1)})`);
    this.jointWrist.g.setAttribute('transform', `translate(${wristX.toFixed(1)}, ${wristY.toFixed(1)})`);

    // 灯罩朝向：顺着页面中央偏下轻微倾斜，与纸面光束方向一致
    const aimX = curX + (m.w * 0.5 - curX) * 0.34;
    const aimY = curY + Math.max(70, m.h * 0.16);
    const tiltRad = Math.atan2(aimY - curY, aimX - curX) - Math.PI / 2;
    const tiltDeg = clamp((tiltRad * 180) / Math.PI, -34, 34);
    const headScale = (0.72 + 0.28 * p).toFixed(3);
    this.headG.setAttribute(
      'transform',
      `translate(${curX.toFixed(1)}, ${curY.toFixed(1)}) rotate(${tiltDeg.toFixed(1)}) scale(${headScale})`
    );
    this.lightCone.setAttribute('opacity', String(clamp((p - 0.35) / 0.65, 0, 1).toFixed(3)));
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
      // 展开用先快后稳减速曲线，收回用略带加速的折叠曲线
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

  sync(state) {
    if (this.destroyed) return;
    const nextVisible = !!state.visible;
    this.style = state.style || 'classic';
    this.lampColor = (state.room && state.room.lamp) || '#ffd29a';
    this.trimColor = (state.room && state.room.trim) || '#c9a35c';
    this.intensity = Number.isFinite(state.intensity) ? state.intensity : 0.8;
    this.applyTheme();

    if (nextVisible !== this.visible) {
      this.visible = nextVisible;
      this.animateTo(nextVisible ? 1 : 0, !!state.reducedMotion);
    } else if (this.visible || this.progress > 0) {
      this.renderGeometry();
    }
  }

  hideImmediate() {
    if (this.animFrame) {
      cancelAnimationFrame(this.animFrame);
      this.animFrame = 0;
    }
    this.visible = false;
    this.progress = 0;
    this.dragging = false;
    if (this.svg) this.svg.style.display = 'none';
  }

  resize() {
    if (this.destroyed || (!this.visible && this.progress <= 0)) return;
    this.renderGeometry();
  }

  handlePointerDown(e) {
    if (e.button !== 0 || !this.visible || this.destroyed) return;
    e.preventDefault();
    e.stopPropagation();
    const m = this.getMetrics();
    const head = this.ensureHeadPosition(m);
    const px = e.clientX - m.hostRect.left;
    const py = e.clientY - m.hostRect.top;
    this.dragging = true;
    this.dragOffset = { x: head.x - px, y: head.y - py };
    this.headG.style.cursor = 'grabbing';
    try { this.headG.setPointerCapture(e.pointerId); } catch (_) {}
  }

  handlePointerMove(e) {
    if (!this.dragging || this.destroyed) return;
    e.preventDefault();
    e.stopPropagation();
    const m = this.getMetrics();
    const rawX = e.clientX - m.hostRect.left + this.dragOffset.x;
    const rawY = e.clientY - m.hostRect.top + this.dragOffset.y;
    this.head = this.clampHead(rawX, rawY, m);
    if (typeof this.setMemory === 'function') {
      this.setMemory({ rx: this.head.x / m.w, ry: this.head.y / m.h });
    }
    this.renderGeometry();
    if (typeof this.onMove === 'function') this.onMove();
  }

  handlePointerUp(e) {
    if (!this.dragging) return;
    this.dragging = false;
    this.headG.style.cursor = 'grab';
    try { this.headG.releasePointerCapture(e.pointerId); } catch (_) {}
  }

  getLightCoords(paperRect) {
    if (this.destroyed || !this.host || !this.editor || !paperRect) return null;
    const m = this.getMetrics();
    const head = this.ensureHeadPosition(m);
    const edRect = this.editor.getBoundingClientRect();
    if (edRect.width < 10 || edRect.height < 10) return null;

    const headInEditorX = m.hostRect.left + head.x - edRect.left;
    const headInEditorY = m.hostRect.top + head.y - edRect.top;
    const nx = clamp((headInEditorX - paperRect.x) / Math.max(1, paperRect.width), -0.1, 1.1);
    const ny = clamp((headInEditorY - paperRect.y) / Math.max(1, paperRect.height), -0.1, 1.0);

    // 落点位于灯头正下方并略微朝纸面中轴收拢，保证拖拽灯头时光斑明显跟随
    const tx = clamp(nx + (0.5 - nx) * 0.25, 0.08, 0.92);
    const ty = clamp(ny + 0.14, 0.12, 0.92);

    return {
      position: { x: nx, y: ny },
      target: { x: tx, y: ty }
    };
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    if (this.animFrame) {
      cancelAnimationFrame(this.animFrame);
      this.animFrame = 0;
    }
    if (this.headG) {
      this.headG.removeEventListener('pointerdown', this._onPointerDown);
      this.headG.removeEventListener('pointermove', this._onPointerMove);
      this.headG.removeEventListener('pointerup', this._onPointerUp);
      this.headG.removeEventListener('pointercancel', this._onPointerUp);
    }
    if (this.svg) {
      this.svg.remove();
      this.svg = null;
    }
  }
}

module.exports = { ReadingDeskLamp };
