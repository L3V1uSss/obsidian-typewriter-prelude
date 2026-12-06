/* tn-patch:native-viewport-and-wake-head-v1 */
/* tn-patch:typing-feel-and-smooth-ime-v1 */
"use strict";

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const VALID_FEEL_MODES = ["native", "damped", "silky"];
const DEFAULT_FEEL_MODE = "silky";

const FEEL_PROFILES = {
  native: {
    cursorSmooth: false,
    cursorAlpha60: 1,
    useSmoothedHeadX: false,
    swayScale: 0,
    swayGain: 0,
    swayMax: 0,
    strikeDecay60: 0.7,
    leverDecay60: 0.74,
    inkDecay60: 0.74,
    scrollSmooth: false,
    scrollAlpha60: 1,
    scrollSnapEps: 0.5,
  },
  damped: {
    cursorSmooth: true,
    cursorAlpha60: 0.24,
    useSmoothedHeadX: true,
    swayScale: 1,
    swayGain: 1 / 72,
    swayMax: 0.13,
    strikeDecay60: 0.81,
    leverDecay60: 0.86,
    inkDecay60: 0.84,
    scrollSmooth: true,
    scrollAlpha60: 0.16,
    scrollSnapEps: 0.5,
  },
  silky: {
    cursorSmooth: true,
    cursorAlpha60: 0.48,
    useSmoothedHeadX: true,
    swayScale: 0.55,
    swayGain: 1 / 95,
    swayMax: 0.08,
    strikeDecay60: 0.74,
    leverDecay60: 0.8,
    inkDecay60: 0.78,
    scrollSmooth: true,
    scrollAlpha60: 0.34,
    scrollSnapEps: 0.4,
  },
};

function normalizeFeelMode(raw) {
  return VALID_FEEL_MODES.includes(raw) ? raw : DEFAULT_FEEL_MODE;
}

class TypingFeelController {
  constructor({
    initialX = 0,
    initialY = 0,
    getMode,
    isReducedMotion,
    isDustActive,
    onRender,
  }) {
    this.getMode = getMode || (() => DEFAULT_FEEL_MODE);
    this.isReducedMotion = isReducedMotion || (() => false);
    this.isDustActive = isDustActive || (() => false);
    this.onRender = onRender || (() => {});

    this.cursor = { x: initialX, y: initialY, lineHeight: 20 };
    this.cursorTarget = null;
    this.hasCursorSample = false;
    this.machineSway = 0;
    this.railPulse = 0;
    this.leverKick = 0;
    this.inkKnobKick = 0;

    this.scrollDOM = null;
    this.scrollTarget = null;
    this._lastAppliedScrollTop = null;
    this._userScrollPauseUntil = 0;

    this.active = true;
    this.destroyed = false;
    this._dirtyLight = false;
    this._dirtyRail = false;
    this._rafId = 0;
    this._lastFrameTs = 0;
    this._lastDustTs = 0;

    this._onUserWheel = () => {
      this.cancelSmoothScroll(180);
    };
    this._onUserPointerDown = () => {
      this.cancelSmoothScroll(0);
    };
    this._boundTick = (now) => this._step(now);
  }

  getProfile() {
    if (this.isReducedMotion()) return FEEL_PROFILES.native;
    return FEEL_PROFILES[normalizeFeelMode(this.getMode())];
  }

  usesSmoothedHeadX() {
    return !!this.getProfile().useSmoothedHeadX;
  }

  isSmoothScrolling() {
    return this.scrollTarget !== null;
  }

  attachScrollDOM(dom) {
    if (this.scrollDOM === dom) return;
    this.detachScrollDOM();
    this.scrollDOM = dom || null;
    if (this.scrollDOM) {
      this.scrollDOM.addEventListener("wheel", this._onUserWheel, { passive: true });
      this.scrollDOM.addEventListener("touchstart", this._onUserWheel, { passive: true });
      this.scrollDOM.addEventListener("pointerdown", this._onUserPointerDown, { passive: true });
    }
  }

  detachScrollDOM() {
    if (!this.scrollDOM) return;
    this.scrollDOM.removeEventListener("wheel", this._onUserWheel);
    this.scrollDOM.removeEventListener("touchstart", this._onUserWheel);
    this.scrollDOM.removeEventListener("pointerdown", this._onUserPointerDown);
    this.scrollDOM = null;
    this.scrollTarget = null;
    this._lastAppliedScrollTop = null;
  }

  cancelSmoothScroll(pauseMs = 0) {
    this.scrollTarget = null;
    this._lastAppliedScrollTop = null;
    if (pauseMs > 0) {
      this._userScrollPauseUntil = Math.max(
        this._userScrollPauseUntil,
        performance.now() + pauseMs,
      );
    }
  }

  clearUserScrollGuard() {
    this._userScrollPauseUntil = 0;
  }

  scrollTo(scrollDOM, targetTop, { instant = false } = {}) {
    if (!scrollDOM || this.destroyed || !this.active) return 0;
    this.attachScrollDOM(scrollDOM);
    if (!instant && performance.now() < this._userScrollPauseUntil) {
      return 0;
    }
    const max = Math.max(0, scrollDOM.scrollHeight - scrollDOM.clientHeight);
    const target = clamp(targetTop, 0, max);
    const cur = scrollDOM.scrollTop;
    if (Math.abs(target - cur) <= 0.75) {
      this.scrollTarget = null;
      this._lastAppliedScrollTop = null;
      return 0;
    }
    const prof = this.getProfile();
    if (instant || !prof.scrollSmooth || this.isReducedMotion()) {
      this.scrollTarget = null;
      this._lastAppliedScrollTop = null;
      scrollDOM.scrollTop = target;
      return scrollDOM.scrollTop - cur;
    }
    this.scrollTarget = target;
    this._lastAppliedScrollTop = cur;
    this._ensureLoop();
    return 0;
  }

  setCursorTarget(x, y, lineHeight, opts = null) {
    if (this.destroyed || !this.active) return;
    this.cursorTarget = { x, y, lineHeight };
    const prof = this.getProfile();
    const instant = !!(opts && opts.instant);
    if (instant || !this.hasCursorSample || !prof.cursorSmooth || this.isReducedMotion()) {
      this.hasCursorSample = true;
      this.cursor.x = x;
      this.cursor.y = y;
      this.cursor.lineHeight = lineHeight;
      this.machineSway = 0;
      this._dirtyLight = false;
      this._dirtyRail = false;
      this.onRender({ light: true, rail: true });
      return;
    }
    this._dirtyLight = true;
    this._dirtyRail = true;
    this._ensureLoop();
  }

  strike(force) {
    if (this.destroyed || !this.active) return;
    this.railPulse = Math.max(this.railPulse || 0, force);
    this._dirtyRail = true;
    this._ensureLoop();
  }

  kickLever() {
    if (this.destroyed || !this.active) return;
    this.leverKick = 1;
    this._dirtyRail = true;
    this._ensureLoop();
  }

  kickInk() {
    if (this.destroyed || !this.active) return;
    this.inkKnobKick = 1;
    this._dirtyRail = true;
    this._ensureLoop();
  }

  requestRender({ light = false, rail = false } = {}) {
    if (this.destroyed || !this.active) return;
    if (light) this._dirtyLight = true;
    if (rail) this._dirtyRail = true;
    if (!this._dirtyLight && !this._dirtyRail) return;
    this._ensureLoop();
  }

  clearDirty({ light = false, rail = false } = {}) {
    if (light) this._dirtyLight = false;
    if (rail) this._dirtyRail = false;
  }

  cancelScheduledRender() {
    this._dirtyLight = false;
    this._dirtyRail = false;
    this._stopLoop();
  }

  snapToTargets() {
    if (this.cursorTarget) {
      this.cursor.x = this.cursorTarget.x;
      this.cursor.y = this.cursorTarget.y;
      this.cursor.lineHeight = this.cursorTarget.lineHeight;
    }
    this.machineSway = 0;
    this.railPulse = 0;
    this.leverKick = 0;
    this.inkKnobKick = 0;
    this.scrollTarget = null;
    this._lastAppliedScrollTop = null;
  }

  syncDust() {
    if (this.destroyed || !this.active) return;
    if (this.isDustActive()) {
      this._ensureLoop();
    }
  }

  setActive(active) {
    this.active = !!active;
    if (!this.active) {
      this.scrollTarget = null;
      this._lastAppliedScrollTop = null;
      this._dirtyLight = false;
      this._dirtyRail = false;
      this._stopLoop();
    } else {
      this.syncDust();
    }
  }

  _ensureLoop() {
    if (this.destroyed || !this.active || this._rafId) return;
    this._rafId = requestAnimationFrame(this._boundTick);
  }

  _stopLoop() {
    if (this._rafId) {
      cancelAnimationFrame(this._rafId);
      this._rafId = 0;
    }
    this._lastFrameTs = 0;
  }

  _step(now) {
    this._rafId = 0;
    if (this.destroyed || !this.active) {
      this._dirtyLight = false;
      this._dirtyRail = false;
      this._lastFrameTs = 0;
      return;
    }

    const dt = this._lastFrameTs
      ? clamp((now - this._lastFrameTs) / 1000, 0.001, 0.05)
      : 1 / 60;
    this._lastFrameTs = now;
    const dt60 = dt * 60;
    const prof = this.getProfile();
    const reduced = this.isReducedMotion();
    let keepRunning = false;

    // 1. 平滑卷纸居中滚动（用户滚动即刻让权）
    if (this.scrollTarget !== null && this.scrollDOM && this.scrollDOM.isConnected) {
      const cur = this.scrollDOM.scrollTop;
      if (
        this._lastAppliedScrollTop !== null &&
        Math.abs(cur - this._lastAppliedScrollTop) > 2.5
      ) {
        this.scrollTarget = null;
        this._lastAppliedScrollTop = null;
      } else {
        const max = Math.max(
          0,
          this.scrollDOM.scrollHeight - this.scrollDOM.clientHeight,
        );
        const target = clamp(this.scrollTarget, 0, max);
        const diff = target - cur;
        if (!prof.scrollSmooth || reduced || Math.abs(diff) <= prof.scrollSnapEps) {
          this.scrollDOM.scrollTop = target;
          this.scrollTarget = null;
          this._lastAppliedScrollTop = null;
          this._dirtyLight = true;
        } else {
          const alpha = 1 - Math.pow(1 - prof.scrollAlpha60, dt60);
          this.scrollDOM.scrollTop = cur + diff * alpha;
          this._lastAppliedScrollTop = this.scrollDOM.scrollTop;
          this._dirtyLight = true;
          keepRunning = true;
        }
      }
    }

    // 2. 光标与打印头阻尼/丝滑跟随
    if (this.cursorTarget) {
      const dx = this.cursorTarget.x - this.cursor.x;
      const dy = this.cursorTarget.y - this.cursor.y;
      if (
        !prof.cursorSmooth ||
        reduced ||
        (Math.abs(dx) <= 0.35 && Math.abs(dy) <= 0.35)
      ) {
        if (dx !== 0 || dy !== 0 || this.machineSway !== 0) {
          this.cursor.x = this.cursorTarget.x;
          this.cursor.y = this.cursorTarget.y;
          this.cursor.lineHeight = this.cursorTarget.lineHeight;
          this.machineSway = 0;
          this._dirtyLight = true;
          this._dirtyRail = true;
        }
      } else {
        const alpha = 1 - Math.pow(1 - prof.cursorAlpha60, dt60);
        this.machineSway =
          prof.swayScale > 0
            ? clamp(dx * prof.swayGain, -prof.swayMax, prof.swayMax) * prof.swayScale
            : 0;
        this.cursor.x += dx * alpha;
        this.cursor.y += dy * alpha;
        this.cursor.lineHeight = this.cursorTarget.lineHeight;
        this._dirtyLight = true;
        this._dirtyRail = true;
        keepRunning = true;
      }
    }

    // 3. 击键脉冲回弹（帧率无关 dt 衰减）
    if (this.railPulse > 0) {
      if (reduced) {
        this.railPulse = 0;
      } else {
        this.railPulse *= Math.pow(prof.strikeDecay60, dt60);
        if (this.railPulse <= 0.015) this.railPulse = 0;
        else keepRunning = true;
      }
      this._dirtyRail = true;
    }

    // 4. 机身灯光拨杆与墨水旋钮弹簧回弹
    if (this.leverKick > 0) {
      if (reduced) {
        this.leverKick = 0;
      } else {
        this.leverKick *= Math.pow(prof.leverDecay60, dt60);
        if (this.leverKick <= 0.015) this.leverKick = 0;
        else keepRunning = true;
      }
      this._dirtyRail = true;
    }
    if (this.inkKnobKick > 0) {
      if (reduced) {
        this.inkKnobKick = 0;
      } else {
        this.inkKnobKick *= Math.pow(prof.inkDecay60, dt60);
        if (this.inkKnobKick <= 0.015) this.inkKnobKick = 0;
        else keepRunning = true;
      }
      this._dirtyRail = true;
    }

    // 5. 浮尘粒子固定 25fps（40ms 节流，144Hz 屏也不爆负载）
    if (this.isDustActive()) {
      if (!this._lastDustTs || now - this._lastDustTs >= 40) {
        this._lastDustTs = now;
        this._dirtyLight = true;
      }
      keepRunning = true;
    }

    // 6. 同帧直接合批绘制（零额外帧延迟）
    const needLight = this._dirtyLight;
    const needRail = this._dirtyRail;
    this._dirtyLight = false;
    this._dirtyRail = false;
    if (needLight || needRail) {
      this.onRender({ light: needLight, rail: needRail });
    }

    if (keepRunning || this._dirtyLight || this._dirtyRail) {
      this._rafId = requestAnimationFrame(this._boundTick);
    } else {
      this._lastFrameTs = 0;
    }
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.active = false;
    this._stopLoop();
    this.detachScrollDOM();
    this.cursorTarget = null;
    this._dirtyLight = false;
    this._dirtyRail = false;
  }
}

module.exports = {
  TypingFeelController,
  FEEL_PROFILES,
  VALID_FEEL_MODES,
  DEFAULT_FEEL_MODE,
  normalizeFeelMode,
};
