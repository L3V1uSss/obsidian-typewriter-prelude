/* tn-patch:native-viewport-and-wake-head-v1 */
/* tn-patch:arch-phase3-reading-to-edit-rise-fix-v1 */
/* tn-patch:arch-phase3-shared-machine-v1 */
"use strict";

const { Notice } = require("obsidian");
const {
  createMachine,
  createBraunMachine,
  createHermesMachine,
} = require("../../machine-bundle.js");
const {
  PAPERS,
  ROOMS,
  CLASSIC_ROOMS,
  resolveActivePaper,
  resolveRoomGroup,
} = require("../presets.js");
const { MOTION_TOKENS, isReducedMotion } = require("./motion-tokens.js");

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function safeCleanup(fn, label) {
  try {
    fn();
  } catch (err) {
    console.warn(
      "Typewriter Prelude: machineHost cleanup failed" + (label ? " (" + label + ")" : ""),
      err,
    );
  }
}

// TabGroup 级共享 3D/2D 打字机宿主状态机
// 挂载于 .workspace-tabs 稳定裁剪层 .tn-group-machine-overlay，跨编辑页物理常驻零重建
// state: "idle" | "compiling" | "ready" | "swapping" | "suspended"
class MachineHost {
  constructor({ core, plugin, group = null, groupHost, groupKey = null }) {
    this.core = core;
    this.plugin = plugin;
    this.group = group;
    this.groupHost = groupHost;
    this.groupKey = groupKey || group || groupHost;
    this.stage = null;
    this.destroyed = false;
    this.scope = core.rootScope.child("groupMachine");
    this.modeAnimScope = null;
    this.swapAnimScope = null;

    this.state = "idle";
    this.desiredVisible = false;
    this.buildToken = 0;
    this.renderer = null;
    this.styleKey = null;
    this.specKey = null;
    this.specLayout = null;
    this.displayedBox = null;
    this.grid = null;
    this.lastDims = null;
    this.pendingDims = null;
    this.cachedMetrics = null;
    this.lastStageHeadX = null;
    this.lastOffsetX = 0;
    this.lastOffsetY = 0;
    this.lastRectHeight = 0;
    this.lastMachineHeight = 220;
    this.lastCanvasRatio = 1;
    this.spool = 0;
    this.platenTurn = 0;
    this.attempted = false;
    this.failedAt = 0;
    this.pendingSwap = null;
    this.pendingSpecBuild = null;
    this.transitioning = false;
    this.sliding = false;
    this.animateOnFirstReady = false;
    this.hovering = false;

    this.overlayEl = document.createElement("div");
    this.overlayEl.className = "tn-group-machine-overlay";
    this.railCanvas = document.createElement("canvas");
    this.railCanvas.className = "tn-rail-layer";
    this.railCanvas.style.visibility = "hidden";
    this.machineCanvas = document.createElement("canvas");
    this.machineCanvas.className = "tn-machine-layer";
    this.machineCanvas.style.visibility = "hidden";
    this.overlayEl.append(this.railCanvas, this.machineCanvas);
    this.ensureMounted();

    this._onPointerDown = (e) => this.onPointerDown(e);
    this._onPointerMove = (e) => this.onPointerMove(e);
    this._onMouseDownBlock = (e) => {
      if (e.button !== 0 || !this._isEventInActiveStage(e)) return;
      if (
        this.isInInteractionZone(e.clientX, e.clientY) ||
        this.hitTest(e.clientX, e.clientY)
      ) {
        e.preventDefault();
        e.stopPropagation();
        if (typeof e.stopImmediatePropagation === "function") {
          e.stopImmediatePropagation();
        }
      }
    };
    if (this.groupHost) {
      this.scope.listen(this.groupHost, "pointerdown", this._onPointerDown, true);
      this.scope.listen(this.groupHost, "mousedown", this._onMouseDownBlock, true);
      this.scope.listen(this.groupHost, "pointermove", this._onPointerMove, {
        passive: true,
      });
    }
    this.scope.add(() => {
      if (this.stage && this.stage.source) this.stage.source.style.cursor = "";
    }, "cursorReset");
  }

  ensureMounted() {
    if (this.destroyed || !this.overlayEl || !this.groupHost || !this.groupHost.isConnected) {
      return false;
    }
    if (!this.overlayEl.isConnected || this.overlayEl.parentNode !== this.groupHost) {
      try {
        const pos = getComputedStyle(this.groupHost).position;
        if (!pos || pos === "static") this.groupHost.style.position = "relative";
      } catch (_) {}
      this.groupHost.appendChild(this.overlayEl);
    }
    return true;
  }

  syncOverlayRect(canvasHost = null) {
    if (!this.ensureMounted()) return false;
    const targetHost = canvasHost || (this.stage && this.stage.canvasHost);
    if (!targetHost || !targetHost.isConnected) return false;
    const gRect = this.groupHost.getBoundingClientRect();
    const cRect = targetHost.getBoundingClientRect();
    if (gRect.width < 40 || gRect.height < 40 || cRect.width < 40 || cRect.height < 40) {
      return false;
    }
    const left = Math.round(cRect.left - gRect.left);
    const top = Math.round(cRect.top - gRect.top);
    const width = Math.round(cRect.width);
    const height = Math.round(cRect.height);
    if (this.overlayEl.style.left !== left + "px") this.overlayEl.style.left = left + "px";
    if (this.overlayEl.style.top !== top + "px") this.overlayEl.style.top = top + "px";
    if (this.overlayEl.style.width !== width + "px") this.overlayEl.style.width = width + "px";
    if (this.overlayEl.style.height !== height + "px") this.overlayEl.style.height = height + "px";
    return true;
  }

  bindStage(stage) {
    if (this.destroyed || !stage || stage.destroyed || stage.isReading) return;
    const prev = this.stage;
    if (prev && prev !== stage && prev.source) {
      prev.source.classList.remove("tn-machine-sliding");
      if (this.hovering) {
        prev.source.style.cursor = "";
        this.hovering = false;
      }
    }
    this.stage = stage;
    if (prev !== stage) {
      this.cachedMetrics = null;
    }
    if (this.sliding && stage.source) {
      stage.source.classList.add("tn-machine-sliding");
    }
    this.syncOverlayRect(stage.canvasHost);
  }

  unbindStage(stage) {
    if (!stage || this.stage !== stage) return;
    if (stage.source) {
      stage.source.classList.remove("tn-machine-sliding");
      if (this.hovering) {
        stage.source.style.cursor = "";
        this.hovering = false;
      }
    }
    this.stage = null;
    this.cachedMetrics = null;
  }

  _isEventInActiveStage(e) {
    if (!this.desiredVisible || !this.stage || this.stage.destroyed || !this.stage.active || this.stage.isReading) {
      return false;
    }
    const src = this.stage.source;
    return !!(src && e && e.target && (src === e.target || src.contains(e.target)));
  }

  _isPageAnimating() {
    const motion = this.core && this.core.motion;
    if (!motion) return false;
    if (this.stage && this.stage.leaf && motion.isPageAnimating(this.stage.leaf)) return true;
    return false;
  }

  isReady() {
    return this.state === "ready" && !!this.renderer;
  }

  isTransitioning() {
    return !!this.transitioning;
  }

  isSliding() {
    return !!this.sliding;
  }

  setSliding(active) {
    const next = !!active;
    if (this.sliding === next) return;
    this.sliding = next;
    const motion = this.core && this.core.motion;
    if (motion && this.groupKey) {
      if (next) {
        motion.setMachinePhase(
          this.groupKey,
          this.state === "swapping" ? "swapping" : "sliding",
        );
      } else {
        motion.clearMachinePhase(this.groupKey);
      }
    }
    if (this.stage && this.stage.source) {
      this.stage.source.classList.toggle("tn-machine-sliding", next);
    }
    if (this.stage && !this.stage.destroyed && this.stage.active) {
      this.stage.renderLight();
    }
  }

  hasPendingSwap() {
    return !!(this.pendingSwap || this.state === "swapping");
  }

  markAnimateOnReady() {
    this.animateOnFirstReady = true;
  }

  resolveFactory(style) {
    if (style === "braun" && typeof createBraunMachine === "function") {
      return createBraunMachine;
    }
    if (style === "hermes" && typeof createHermesMachine === "function") {
      return createHermesMachine;
    }
    return createMachine;
  }

  clearSwapAnimTimers() {
    if (this.swapAnimScope) {
      this.swapAnimScope.dispose();
      this.swapAnimScope = null;
    }
  }

  clearModeAnimTimers() {
    this.clearSwapAnimTimers();
    if (this.modeAnimScope) {
      this.modeAnimScope.dispose();
      this.modeAnimScope = null;
    }
  }

  restoreCanvasHost() {
    const canvas = this.machineCanvas;
    if (!canvas) return;
    canvas.style.transition = "";
    canvas.style.transform = "";
    canvas.style.willChange = "";
  }

  clearRailCanvas() {
    if (!this.railCanvas) return;
    const rctx = this.railCanvas.getContext("2d");
    if (rctx) rctx.clearRect(0, 0, this.railCanvas.width, this.railCanvas.height);
    this.railCanvas.style.visibility = "hidden";
  }

  hideImmediate({ hideMachine = true, hideRail = true } = {}) {
    this.clearModeAnimTimers();
    this.transitioning = false;
    this.setSliding(false);
    this.restoreCanvasHost();
    if (hideMachine && this.machineCanvas) {
      this.machineCanvas.style.visibility = "hidden";
    }
    if (hideRail && this.railCanvas) {
      this.railCanvas.style.visibility = "hidden";
    }
  }

  setPaused(paused) {
    if (this.renderer && typeof this.renderer.setPaused === "function") {
      this.renderer.setPaused(!!paused);
    }
  }

  _syncRendererPauseState() {
    if (!this.renderer || typeof this.renderer.setPaused !== "function") return;
    const shouldPause =
      !this.desiredVisible ||
      !this.stage ||
      this.stage.destroyed ||
      !this.stage.active ||
      !this.stage.getCaps().canRenderMachine;
    this.renderer.setPaused(shouldPause);
  }

  _disposePendingSwap() {
    if (!this.pendingSwap) return;
    const pending = this.pendingSwap;
    this.pendingSwap = null;
    this.clearSwapAnimTimers();
    safeCleanup(() => pending.renderer && pending.renderer.dispose(), "pendingSwap.dispose");
    if (pending.canvas) pending.canvas.remove();
  }

  _disposePendingSpecBuild() {
    if (!this.pendingSpecBuild) return;
    const job = this.pendingSpecBuild;
    this.pendingSpecBuild = null;
    safeCleanup(() => job.renderer && job.renderer.dispose(), "pendingSpecBuild.dispose");
    if (job.canvas) job.canvas.remove();
  }

  suspend(opts = {}) {
    if (this.destroyed) return;
    if (this.transitioning) {
      if (!opts.force) return;
      this.clearModeAnimTimers();
      this.transitioning = false;
      this.restoreCanvasHost();
      if (this.machineCanvas) this.machineCanvas.style.visibility = "hidden";
    }
    this.desiredVisible = false;
    this.setSliding(false);
    this.buildToken += 1;
    this._disposePendingSwap();
    this._disposePendingSpecBuild();
    this.attempted = false;
    this.failedAt = 0;
    this.cachedMetrics = null;
    this.pendingDims = null;
    if (this.renderer) {
      safeCleanup(() => this.renderer.dispose(), "renderer.dispose");
      this.renderer = null;
      this.specKey = null;
      this.lastDims = null;
      if (this.machineCanvas) {
        const freshCanvas = document.createElement("canvas");
        freshCanvas.className = "tn-machine-layer";
        freshCanvas.style.cssText = this.machineCanvas.style.cssText;
        freshCanvas.style.visibility = "hidden";
        this.machineCanvas.replaceWith(freshCanvas);
        this.machineCanvas = freshCanvas;
      }
    }
    if (this.machineCanvas) this.machineCanvas.style.visibility = "hidden";
    if (this.railCanvas) this.railCanvas.style.visibility = "hidden";
    this.state = "suspended";
  }

  _resolveDropDistance(canvas) {
    const layout = this.stage && this.stage.machineLayout;
    if (layout && Number.isFinite(layout.machineHeight) && layout.machineHeight > 0) {
      return Math.round(layout.machineHeight + 32);
    }
    if (Number.isFinite(this.lastMachineHeight) && this.lastMachineHeight > 0) {
      return Math.round(this.lastMachineHeight + 32);
    }
    const rectH =
      canvas && typeof canvas.getBoundingClientRect === "function"
        ? canvas.getBoundingClientRect().height
        : 0;
    return Math.round((rectH > 40 ? Math.min(rectH * 0.32, 300) : 220) + 32);
  }

  exit() {
    if (this.destroyed) return;
    this.desiredVisible = false;
    const s = this.plugin && this.plugin.settings;
    const canAnimate = !!(
      s &&
      s.enabled &&
      !s.pureEditMode &&
      s.renderMachine !== false &&
      !isReducedMotion(this.plugin)
    );
    if (!canAnimate || !this.machineCanvas || !this.isReady() || this.machineCanvas.style.visibility === "hidden") {
      this.hideImmediate({ hideMachine: true, hideRail: true });
      this.setPaused(true);
      return;
    }
    const canvas = this.machineCanvas;
    const dropDistance = this._resolveDropDistance(canvas);
    const exitMs = MOTION_TOKENS.machine.exitMs;
    this.clearModeAnimTimers();
    const scope = this.scope.child("modeAnim");
    this.modeAnimScope = scope;
    this.transitioning = true;
    this.setPaused(true);
    this.clearRailCanvas();
    this.setSliding(true);
    canvas.style.visibility = "visible";
    canvas.style.willChange = "transform";
    canvas.style.transition = "none";
    canvas.style.transform = "translate3d(0, 0, 0)";
    try {
      if (this.stage && !this.stage.destroyed) this.render3D();
    } catch (_) {}
    scope.raf(() => {
      if (this.destroyed || this.desiredVisible || this.machineCanvas !== canvas) return;
      void canvas.offsetHeight;
      canvas.style.transition =
        "transform " + exitMs + "ms " + MOTION_TOKENS.machine.easeExit;
      canvas.style.transform = "translate3d(0, " + dropDistance + "px, 0)";
    });
    scope.timeout(() => {
      this.transitioning = false;
      this.setSliding(false);
      if (this.destroyed || this.desiredVisible || this.machineCanvas !== canvas) return;
      canvas.style.visibility = "hidden";
      this.restoreCanvasHost();
    }, exitMs + 50);
  }

  enter() {
    if (this.destroyed || !this.stage || this.stage.destroyed) return;
    const caps = this.stage.getCaps();
    if (!caps.canAnimateMachine || !this.machineCanvas) {
      this.desiredVisible = false;
      this.hideImmediate({ hideMachine: true, hideRail: true });
      return;
    }
    this.desiredVisible = true;
    this.ensureMounted();
    this.syncOverlayRect(this.stage.canvasHost);
    this.clearModeAnimTimers();
    this.restoreCanvasHost();
    const canvas = this.machineCanvas;
    if (isReducedMotion(this.plugin)) {
      this.setSliding(false);
      if (this.isReady()) {
        this.cachedMetrics = null;
        this.setPaused(false);
        try {
          this.render3D();
        } catch (_) {}
        canvas.style.visibility = "visible";
      }
      this._syncRendererPauseState();
      return;
    }
    const dropDistance = this._resolveDropDistance(canvas);
    const enterMs = MOTION_TOKENS.machine.enterMs;
    const scope = this.scope.child("modeAnim");
    this.modeAnimScope = scope;
    this.transitioning = true;
    this.setPaused(true);
    this.clearRailCanvas();
    this.setSliding(true);
    canvas.style.willChange = "transform";
    canvas.style.transition = "none";
    canvas.style.transform = "translate3d(0, " + dropDistance + "px, 0)";
    if (this.isReady()) {
      this.cachedMetrics = null;
      this.setPaused(false);
      try {
        this.render3D();
      } catch (_) {}
      this.setPaused(true);
      canvas.style.visibility = "visible";
    }
    scope.raf(() => {
      if (this.destroyed || !this.desiredVisible || this.machineCanvas !== canvas) return;
      void canvas.offsetHeight;
      canvas.style.transition =
        "transform " + enterMs + "ms " + MOTION_TOKENS.machine.easeEnter;
      canvas.style.transform = "translate3d(0, 0, 0)";
      scope.timeout(() => {
        this.transitioning = false;
        this.setSliding(false);
        if (this.destroyed || this.machineCanvas !== canvas) return;
        this.restoreCanvasHost();
        this._syncRendererPauseState();
        this.cachedMetrics = null;
        if (this.desiredVisible && this.stage && !this.stage.destroyed) {
          this.render();
          if (this.plugin && typeof this.plugin.scheduleCursorSync === "function") {
            this.plugin.scheduleCursorSync(false);
          }
          try {
            this.plugin.audio && this.plugin.audio.play("switch", false, this.stage.pan());
          } catch (_) {}
        }
      }, enterMs + 30);
    });
  }

  buildSpecLayout(layout = this.stage && this.stage.machineLayout, styleOverride = null) {
    const style =
      styleOverride ||
      (this.plugin && this.plugin.settings && this.plugin.settings.machineStyle) ||
      "classic";
    const tnIsHermes = style === "hermes";
    if (!layout) {
      return {
        mLayout: null,
        padX: tnIsHermes ? 180 : 0,
        specW: 0,
        stageX: 0,
        stageW: 0,
        tnIsHermes,
        style,
      };
    }
    const stageX = layout.stageX || 0;
    const stageW = layout.stageWidth || layout.width;
    const padX = tnIsHermes ? 180 : 0;
    const specW = stageW + padX * 2;
    const mLayout =
      !tnIsHermes && stageX === 0 && stageW === layout.width
        ? layout
        : {
            ...layout,
            width: specW,
            stageX: 0,
            stageWidth: stageW,
            leftWing: 0,
            rightWing: 0,
            margin: layout.margin - stageX + padX,
            platen: {
              left: layout.platen.left - stageX + padX,
              right: layout.platen.right - stageX + padX,
            },
            sheet: {
              ...layout.sheet,
              x: layout.sheet.x - stageX + padX,
            },
            text: {
              ...layout.text,
              x: layout.text.x - stageX + padX,
            },
          };
    return { mLayout, padX, specW, stageX, stageW, tnIsHermes, style };
  }

  _applyCanvasBoxStyles(canvas, styleOverride = null) {
    const layout = this.stage && this.stage.machineLayout;
    if (!canvas || !layout) return;
    const box = this.buildSpecLayout(layout, styleOverride);
    const offsetX = Number.isFinite(this.lastOffsetX) ? this.lastOffsetX : 0;
    const offsetY = Number.isFinite(this.lastOffsetY) ? this.lastOffsetY : 0;
    const height = this.lastRectHeight || layout.height;
    this.displayedBox = { padX: box.padX, specW: box.specW, style: box.style };
    canvas.style.left = offsetX + box.stageX - box.padX + "px";
    canvas.style.top = offsetY + "px";
    canvas.style.right = "auto";
    canvas.style.bottom = "auto";
    canvas.style.width = box.specW + "px";
    canvas.style.height = height + "px";
  }

  syncCanvasCss(styleOverride = null) {
    const layout = this.stage && this.stage.machineLayout;
    if (!this.machineCanvas || !layout) return;
    if (this.state === "swapping" && this.pendingSwap && this.pendingSwap.phase === "exiting") {
      return;
    }
    const effectiveStyle = styleOverride || this.styleKey || null;
    const box = this.buildSpecLayout(layout, effectiveStyle);
    const offsetX = Number.isFinite(this.lastOffsetX) ? this.lastOffsetX : 0;
    const dpr = this.lastCanvasRatio || Math.min(window.devicePixelRatio || 1, 2);
    const cw = this.machineCanvas.width || 0;
    const matchesTarget =
      cw <= 0 ||
      Math.abs(cw - Math.round(box.specW * dpr)) <= 8 ||
      Math.abs(cw - Math.round(box.specW)) <= 8;
    if (
      !this.displayedBox ||
      this.displayedBox.padX === box.padX ||
      matchesTarget
    ) {
      this.displayedBox = { padX: box.padX, specW: box.specW, style: box.style };
    }
    const cur = this.displayedBox;
    const nextLeft = offsetX + box.stageX - cur.padX + "px";
    const nextWidth = cur.specW + "px";
    if (this.machineCanvas.style.left !== nextLeft) {
      this.machineCanvas.style.left = nextLeft;
      this.cachedMetrics = null;
    }
    if (this.machineCanvas.style.width !== nextWidth) {
      this.machineCanvas.style.width = nextWidth;
      this.cachedMetrics = null;
    }
  }

  resize(rect, offsetX, offsetY, ratio, layout) {
    if (this.destroyed || !this.stage || this.stage.destroyed) return;
    this.syncOverlayRect(this.stage.canvasHost);
    const h = Math.max(1, Math.floor(rect.height * ratio));
    this.lastOffsetX = offsetX;
    this.lastOffsetY = offsetY;
    this.lastRectHeight = rect.height;
    this.lastCanvasRatio = ratio;
    if (layout && Number.isFinite(layout.machineHeight) && layout.machineHeight > 0) {
      this.lastMachineHeight = layout.machineHeight;
    }
    const isExitingSwap =
      this.state === "swapping" && this.pendingSwap && this.pendingSwap.phase === "exiting";
    const boxStyle = isExitingSwap ? this.styleKey : null;
    const box = this.buildSpecLayout(layout, boxStyle);
    this.specLayout = box.mLayout;
    if (this.machineCanvas && !isExitingSwap) {
      this.machineCanvas.style.top = offsetY + "px";
      this.machineCanvas.style.right = "auto";
      this.machineCanvas.style.bottom = "auto";
      this.machineCanvas.style.height = rect.height + "px";
    }
    const stagePxW = Math.max(1, Math.floor(box.stageW * ratio));
    if (this.railCanvas) {
      if (this.railCanvas.width !== stagePxW) this.railCanvas.width = stagePxW;
      if (this.railCanvas.height !== h) this.railCanvas.height = h;
      this.railCanvas.style.left = offsetX + box.stageX + "px";
      this.railCanvas.style.top = offsetY + "px";
      this.railCanvas.style.right = "auto";
      this.railCanvas.style.bottom = "auto";
      this.railCanvas.style.width = box.stageW + "px";
      this.railCanvas.style.height = rect.height + "px";
    }
    if (!isExitingSwap) {
      this.syncCanvasCss(this.styleKey || null);
    }
    this.cachedMetrics = null;
  }

  configure({ skipRender = false } = {}) {
    if (this.destroyed || !this.stage || this.stage.destroyed || !this.stage.machineLayout) return;
    this.syncOverlayRect(this.stage.canvasHost);
    const caps = this.stage.getCaps();
    if (caps.isReading || !caps.enabled) return;
    if (caps.machineDisabled || caps.isPureEdit) {
      this.suspend({ force: true });
      this.render();
      return;
    }
    if (caps.isDeferred) {
      this.desiredVisible = false;
      this.hideImmediate({ hideMachine: true, hideRail: true });
      this.setPaused(true);
      return;
    }
    const hostEl = this.stage.leaf && this.stage.leaf.view && this.stage.leaf.view.containerEl;
    if (
      hostEl &&
      hostEl.offsetParent === null &&
      this.stage.leaf !== this.plugin.getActiveMarkdownLeaf()
    ) {
      return;
    }

    const settings = this.plugin.settings;
    const desiredStyle = settings.machineStyle || "classic";
    const paper = resolveActivePaper(settings);
    const cm = this.plugin.getCM(this.stage.leaf.view);
    const rect = this.stage.editor.getBoundingClientRect();
    const box = this.buildSpecLayout();
    this.specLayout = box.mLayout;
    const mLayout = box.mLayout || this.stage.machineLayout;
    const stageX = box.stageX;
    const padX = box.padX;
    const pageAnimating = this._isPageAnimating();

    let cellWidth = 9;
    let gridLeft = this.grid ? this.grid.left : mLayout.margin;
    let gridRight = this.grid ? this.grid.right : mLayout.sheet.x + mLayout.sheet.width - 12;
    if (cm) {
      if (Number.isFinite(cm.defaultCharacterWidth) && cm.defaultCharacterWidth > 0) {
        cellWidth = cm.defaultCharacterWidth;
      }
      if (!pageAnimating && cm.contentDOM) {
        try {
          const cRect = cm.contentDOM.getBoundingClientRect();
          const cStyle = getComputedStyle(cm.contentDOM);
          const padL = parseFloat(cStyle.paddingLeft) || 0;
          const padR = parseFloat(cStyle.paddingRight) || 0;
          const innerL = cRect.left + padL - rect.left - stageX + padX;
          const innerR = cRect.right - padR - rect.left - stageX + padX;
          if (innerR - innerL > cellWidth * 4) {
            gridLeft = innerL;
            gridRight = innerR;
          }
        } catch (_) {}
      }
    }
    gridLeft = clamp(
      gridLeft,
      mLayout.sheet.x + 8,
      mLayout.sheet.x + mLayout.sheet.width - cellWidth * 2,
    );
    gridRight = clamp(
      gridRight,
      gridLeft + cellWidth * 2,
      mLayout.sheet.x + mLayout.sheet.width - 8,
    );
    gridLeft = Math.round(gridLeft);
    gridRight = Math.round(gridRight);
    cellWidth = Math.round(cellWidth * 10) / 10;
    const columns = Math.max(1, Math.floor((gridRight - gridLeft) / cellWidth));
    this.grid = { left: gridLeft, right: gridRight };

    const layoutW = Math.round(mLayout.width);
    const layoutH = Math.round(mLayout.height);
    const curRatio = this.stage.renderRatio || 1;
    if (
      this.isReady() &&
      this.styleKey === desiredStyle &&
      !this.pendingSwap &&
      this.lastDims &&
      this.lastDims.w === layoutW &&
      this.lastDims.h === layoutH &&
      this.lastDims.paper === settings.paper &&
      this.lastDims.ratio === curRatio &&
      Math.abs(this.lastDims.left - gridLeft) <= 2 &&
      Math.abs(this.lastDims.right - gridRight) <= 2
    ) {
      this._syncRendererPauseState();
      if (!skipRender) this.render();
      return;
    }

    this.pendingDims = {
      w: layoutW,
      h: layoutH,
      paper: settings.paper,
      ratio: curRatio,
      left: gridLeft,
      right: gridRight,
    };
    let serif = "serif";
    try {
      serif = getComputedStyle(this.stage.editor).fontFamily || serif;
    } catch (_) {}

    const isBraun = desiredStyle === "braun";
    const isHermes = desiredStyle === "hermes";
    const spec = {
      layout: mLayout,
      pixelRatio: curRatio,
      quality: "high",
      grid: { left: gridLeft, right: gridRight, cols: columns, cellWidth },
      theme: {
        room: isBraun ? "#1a1c20" : isHermes ? "#1d231f" : "#0b0907",
        light: "#ffd29a",
        source: "carriage",
        trim: isBraun ? "#d5d9de" : isHermes ? "#9ab09e" : "#c9a35c",
        environment: 0.55,
        exposure: 1,
      },
      paper: { color: paper.color, appearance: paper.dark ? "dark" : "light" },
      serif,
    };
    const machineKey = JSON.stringify(spec);

    const finishRelightIfNeeded = (styleForRoom) => {
      if (!this.plugin || !this.plugin._relightAfterMachineSwap) return;
      this.plugin._relightAfterMachineSwap = false;
      const targetRoom =
        this.plugin._relightTargetRoom ||
        this.plugin.getFirstRoomForMachineStyle(styleForRoom);
      this.plugin._relightTargetRoom = null;
      this.plugin.settings.room = targetRoom;
      this.plugin.settings.lighting = true;
      if (this.plugin.lighting && typeof this.plugin.lighting.commit === "function") {
        this.plugin.lighting.commit({ fullStageUpdate: true }).catch(() => {});
      } else {
        this.plugin.saveSettings().catch(() => {});
      }
    };

    const runOffscreenBuildForSwap = (pending) => {
      if (this.destroyed || this.pendingSwap !== pending || pending.token !== this.buildToken) {
        return;
      }
      pending.phase = "building";
      this.clearSwapAnimTimers();

      if (this.renderer) {
        const oldRenderer = this.renderer;
        this.renderer = null;
        safeCleanup(() => oldRenderer.dispose(), "swap.oldRenderer.dispose");
      }

      const freshCanvas = document.createElement("canvas");
      freshCanvas.className = "tn-machine-layer";
      this._applyCanvasBoxStyles(freshCanvas, pending.style);
      freshCanvas.style.visibility = "hidden";
      if (this.machineCanvas && this.machineCanvas.parentNode) {
        this.machineCanvas.replaceWith(freshCanvas);
      } else {
        this.ensureMounted();
        this.overlayEl.append(freshCanvas);
      }
      this.machineCanvas = freshCanvas;
      pending.canvas = freshCanvas;
      if (this.stage && this.stage.machineLayout) {
        this.specLayout = this.buildSpecLayout(this.stage.machineLayout, pending.style).mLayout;
      }
      this.cachedMetrics = null;

      const factory = this.resolveFactory(pending.style);
      const reduced = isReducedMotion(this.plugin);
      const enterMs = reduced ? 0 : MOTION_TOKENS.machine.swapEnterMs;

      try {
        const nextRenderer = factory(freshCanvas, () => {
          if (
            this.destroyed ||
            this.pendingSwap !== pending ||
            pending.token !== this.buildToken
          ) {
            safeCleanup(() => nextRenderer && nextRenderer.dispose(), "staleSwap.dispose");
            return;
          }
          this.renderer = nextRenderer;
          this.styleKey = pending.style;
          this.specKey = pending.specKey;
          this.state = "ready";
          this.failedAt = 0;
          this.cachedMetrics = null;
          if (pending.dims) this.lastDims = pending.dims;
          this.pendingSwap = null;
          this._applyCanvasBoxStyles(freshCanvas, this.styleKey);
          this.clearRailCanvas();
          this.setPaused(true);

          if (!this.desiredVisible) {
            this.transitioning = false;
            this.setSliding(false);
            freshCanvas.style.visibility = "hidden";
            this.restoreCanvasHost();
            finishRelightIfNeeded(this.styleKey);
            return;
          }

          const dropDistance = this._resolveDropDistance(freshCanvas);
          if (enterMs > 0) {
            freshCanvas.style.willChange = "transform";
            freshCanvas.style.transition = "none";
            freshCanvas.style.transform = "translate3d(0, " + dropDistance + "px, 0)";
          }
          try {
            this.render3D();
          } catch (_) {}
          freshCanvas.style.visibility = "visible";

          if (enterMs > 0) {
            this.clearSwapAnimTimers();
            const enterScope = this.scope.child("swapAnim");
            this.swapAnimScope = enterScope;
            enterScope.raf(() => {
              if (this.destroyed || this.machineCanvas !== freshCanvas) return;
              void freshCanvas.offsetHeight;
              freshCanvas.style.transition =
                "transform " + enterMs + "ms " + MOTION_TOKENS.machine.easeEnter;
              freshCanvas.style.transform = "translate3d(0, 0, 0)";
              enterScope.timeout(() => {
                this.transitioning = false;
                this.setSliding(false);
                if (this.destroyed || this.machineCanvas !== freshCanvas) return;
                this.restoreCanvasHost();
                this._syncRendererPauseState();
                if (this.stage && !this.stage.destroyed) {
                  this.cachedMetrics = null;
                  this.render();
                  try {
                    this.plugin.audio && this.plugin.audio.play("switch", false, this.stage.pan());
                  } catch (_) {}
                }
                finishRelightIfNeeded(this.styleKey);
              }, enterMs + 25);
            });
          } else {
            this.transitioning = false;
            this.setSliding(false);
            this.restoreCanvasHost();
            this._syncRendererPauseState();
            finishRelightIfNeeded(this.styleKey);
          }
        });
        pending.renderer = nextRenderer;
        if (nextRenderer) {
          nextRenderer.build(pending.spec);
        } else {
          this.pendingSwap = null;
          this.transitioning = false;
          this.setSliding(false);
          this.state = "idle";
          this.failedAt = Date.now();
          this.render();
          finishRelightIfNeeded(pending.style);
        }
      } catch (error) {
        console.error("Typewriter Prelude: 3D machine swap failed.", error);
        safeCleanup(() => pending.renderer && pending.renderer.dispose(), "swapFail.dispose");
        this.pendingSwap = null;
        this.transitioning = false;
        this.setSliding(false);
        this.state = "idle";
        this.failedAt = Date.now();
        this.render();
        finishRelightIfNeeded(pending.style);
      }
    };

    if (this.state === "swapping" && this.pendingSwap) {
      const curPending = this.pendingSwap;
      if (curPending.phase === "exiting") {
        if (desiredStyle === this.styleKey && this.renderer) {
          this.buildToken += 1;
          this.pendingSwap = null;
          this.clearSwapAnimTimers();
          this.state = "ready";
          const canvas = this.machineCanvas;
          if (canvas) {
            const recoverScope = this.scope.child("swapAnim");
            this.swapAnimScope = recoverScope;
            recoverScope.raf(() => {
              if (this.destroyed || this.machineCanvas !== canvas) return;
              canvas.style.transition = "transform " + MOTION_TOKENS.machine.swapRecoverMs + "ms " + MOTION_TOKENS.machine.easeEnter;
              canvas.style.transform = "translate3d(0, 0, 0)";
              recoverScope.timeout(() => {
                this.transitioning = false;
                this.setSliding(false);
                if (this.destroyed || this.machineCanvas !== canvas) return;
                this.restoreCanvasHost();
                this._syncRendererPauseState();
                finishRelightIfNeeded(this.styleKey);
              }, 340);
            });
          } else {
            this.transitioning = false;
            this.setSliding(false);
          }
          return;
        }
        curPending.style = desiredStyle;
        curPending.spec = spec;
        curPending.specKey = machineKey;
        curPending.dims = this.pendingDims;
        return;
      }
      if (curPending.phase === "building") {
        if (curPending.style === desiredStyle && curPending.specKey === machineKey) {
          return;
        }
        const nextToken = ++this.buildToken;
        if (curPending.renderer) {
          safeCleanup(() => curPending.renderer.dispose(), "swapRetarget.dispose");
          curPending.renderer = null;
        }
        curPending.token = nextToken;
        curPending.style = desiredStyle;
        curPending.spec = spec;
        curPending.specKey = machineKey;
        curPending.dims = this.pendingDims;
        runOffscreenBuildForSwap(curPending);
        return;
      }
    }

    if (this.styleKey && this.styleKey !== desiredStyle && this.isReady()) {
      this._disposePendingSpecBuild();
      this.clearModeAnimTimers();
      const token = ++this.buildToken;
      const reduced = isReducedMotion(this.plugin);
      const exitMs = reduced || !this.desiredVisible ? 0 : MOTION_TOKENS.machine.swapExitMs;
      const dropDistance = this._resolveDropDistance(this.machineCanvas);

      const pending = {
        token,
        style: desiredStyle,
        spec,
        specKey: machineKey,
        dims: this.pendingDims,
        phase: "exiting",
        canvas: null,
        renderer: null,
      };
      this.pendingSwap = pending;
      this.state = "swapping";
      this.transitioning = true;
      this.setPaused(true);
      this.clearRailCanvas();
      this.setSliding(this.desiredVisible);

      if (exitMs > 0 && this.machineCanvas) {
        const departing = this.machineCanvas;
        departing.style.visibility = "visible";
        departing.style.willChange = "transform";
        departing.style.transition = "none";
        departing.style.transform = "translate3d(0, 0, 0)";
        const exitScope = this.scope.child("swapAnim");
        this.swapAnimScope = exitScope;
        exitScope.raf(() => {
          if (this.destroyed || this.pendingSwap !== pending || token !== this.buildToken) return;
          void departing.offsetHeight;
          departing.style.transition =
            "transform " + exitMs + "ms " + MOTION_TOKENS.machine.easeExit;
          departing.style.transform = "translate3d(0, " + dropDistance + "px, 0)";
        });
        exitScope.timeout(() => {
          runOffscreenBuildForSwap(pending);
        }, exitMs + 20);
      } else {
        runOffscreenBuildForSwap(pending);
      }
      return;
    }

    if (this.styleKey && this.styleKey !== desiredStyle) {
      this.buildToken += 1;
      if (this.renderer) {
        safeCleanup(() => this.renderer.dispose(), "renderer.styleSwitch.dispose");
        this.renderer = null;
      }
      const freshCanvas = document.createElement("canvas");
      freshCanvas.className = "tn-machine-layer";
      freshCanvas.style.cssText = this.machineCanvas.style.cssText;
      freshCanvas.style.visibility = "hidden";
      this.machineCanvas.replaceWith(freshCanvas);
      this.machineCanvas = freshCanvas;
      this.attempted = false;
      this.failedAt = 0;
      this.state = "idle";
      this.specKey = null;
      this.cachedMetrics = null;
    }

    if (this.pendingSpecBuild) {
      if (this.pendingSpecBuild.specKey === machineKey) return;
      this._disposePendingSpecBuild();
    }

    if (this.isReady()) {
      if (this.specKey === machineKey) return;
      const token = ++this.buildToken;
      const factory = this.resolveFactory(desiredStyle);
      const stagingCanvas = document.createElement("canvas");
      stagingCanvas.className = "tn-machine-layer";
      stagingCanvas.style.cssText = this.machineCanvas.style.cssText;
      stagingCanvas.style.visibility = "hidden";
      this.machineCanvas.after(stagingCanvas);

      const job = { token, specKey: machineKey, canvas: stagingCanvas, renderer: null };
      this.pendingSpecBuild = job;
      try {
        job.renderer = factory(stagingCanvas, () => {
          if (this.destroyed || this.pendingSpecBuild !== job || token !== this.buildToken) {
            safeCleanup(() => job.renderer && job.renderer.dispose(), "staleSpec.dispose");
            stagingCanvas.remove();
            return;
          }
          const oldRenderer = this.renderer;
          const oldCanvas = this.machineCanvas;
          stagingCanvas.style.cssText = oldCanvas.style.cssText;
          stagingCanvas.style.visibility = this.desiredVisible ? "visible" : "hidden";
          this.renderer = job.renderer;
          this.machineCanvas = stagingCanvas;
          this.specKey = machineKey;
          this.state = "ready";
          this.cachedMetrics = null;
          this.pendingSpecBuild = null;
          if (this.pendingDims) this.lastDims = this.pendingDims;
          this._syncRendererPauseState();
          this.render();
          safeCleanup(() => oldRenderer && oldRenderer.dispose(), "spec.oldRenderer.dispose");
          if (oldCanvas && oldCanvas !== stagingCanvas) oldCanvas.remove();
        });
        if (job.renderer) {
          job.renderer.build(spec);
        } else {
          stagingCanvas.remove();
          this.pendingSpecBuild = null;
        }
      } catch (error) {
        console.error("Typewriter Prelude: 3D machine rebuild failed.", error);
        this._disposePendingSpecBuild();
      }
      return;
    }

    if (this.state === "compiling" && this.styleKey === desiredStyle && this.specKey === machineKey) {
      return;
    }

    if (this.renderer && !this.isReady()) {
      this.buildToken += 1;
      safeCleanup(() => this.renderer.dispose(), "renderer.unready.dispose");
      this.renderer = null;
      this.attempted = false;
    }

    const token = ++this.buildToken;
    this.ensureRenderer(token);
    if (!this.renderer) return;
    this.specKey = machineKey;
    this.machineCanvas.style.visibility = "hidden";
    this.state = "compiling";
    try {
      this.renderer.build(spec);
    } catch (error) {
      console.error(
        "Typewriter Prelude: 3D machine build failed; using the 2D rail.",
        error,
      );
      safeCleanup(() => this.renderer && this.renderer.dispose(), "renderer.buildFail.dispose");
      this.renderer = null;
      this.state = "idle";
      this.failedAt = Date.now();
    }
  }

  refreshRendering() {
    if (this.destroyed || !this.stage || this.stage.destroyed) return;
    const keepVisible = this.desiredVisible || this.stage.getCaps().canRenderMachine;
    this.suspend({ force: true });
    if (this.plugin.settings.renderMachine !== false && keepVisible) {
      this.desiredVisible = true;
      this.animateOnFirstReady = true;
    }
    if (this.machineCanvas) {
      this.machineCanvas.style.visibility = "hidden";
      this.restoreCanvasHost();
    }
    this.configure();
    this.render();
  }

  ensureRenderer(token) {
    if (!this.stage || this.stage.destroyed || !this.stage.getCaps().canRenderMachine) return;
    if (this.renderer) return;
    if (this.attempted) {
      if (!this.failedAt || Date.now() - this.failedAt < 3000) {
        return;
      }
    }
    this.attempted = true;
    this.failedAt = 0;
    const style = this.plugin.settings.machineStyle || "classic";
    this.styleKey = style;
    const factory = this.resolveFactory(style);
    try {
      const created = factory(this.machineCanvas, () => {
        if (this.destroyed || token !== this.buildToken || this.renderer !== created) {
          return;
        }
        this.state = "ready";
        this.failedAt = 0;
        if (this.pendingDims) this.lastDims = this.pendingDims;
        this._syncRendererPauseState();
        if (
          !this.desiredVisible &&
          this.animateOnFirstReady &&
          this.stage &&
          !this.stage.destroyed &&
          this.stage.active &&
          !this.stage.isReading &&
          this.stage.getCaps().canRenderMachine &&
          !(this.core && this.core.motion && this.group && this.core.motion.isGroupPageBusy(this.group))
        ) {
          this.desiredVisible = true;
        }
        if (this.desiredVisible) {
          if (this.animateOnFirstReady && this.stage && this.stage.active && !this.stage.isReading) {
            this.animateOnFirstReady = false;
            this.enter();
          } else {
            this.render();
          }
        } else if (this.machineCanvas) {
          this.machineCanvas.style.visibility = "hidden";
        }
      });
      this.renderer = created;
      if (!this.renderer) {
        this.failedAt = Date.now();
      }
    } catch (error) {
      console.error(
        "Typewriter Prelude: 3D machine initialization failed; using the 2D rail.",
        error,
      );
      this.renderer = null;
      this.failedAt = Date.now();
    }
  }

  resolveRoomGroup() {
    return resolveRoomGroup(this.plugin.settings);
  }

  render3D() {
    if (!this.isReady() || !this.stage || this.stage.destroyed || !this.stage.machineLayout) return false;
    const settings = this.plugin.settings;
    const room = ROOMS[settings.room] || ROOMS["paper-and-ink"];
    const source = this.plugin.lighting
      ? this.plugin.lighting.getLightSource()
      : settings.lightSource === "carriage" || settings.lightSource === "moonlight"
        ? settings.lightSource
        : "desk-lamp";
    this.syncCanvasCss();
    const curBox = this.displayedBox || this.buildSpecLayout();
    const mLayout = this.specLayout || this.stage.machineLayout;
    const stageX = this.stage.machineLayout.stageX || 0;
    const padX = curBox.padX || 0;
    const grid = this.grid || {
      left: mLayout.platen.left,
      right: mLayout.platen.right,
    };
    const cm = this.plugin.getCM(this.stage.leaf.view);
    const pageAnimating = this._isPageAnimating();
    let metrics = this.cachedMetrics;
    if (
      !metrics ||
      metrics.canvas !== this.machineCanvas ||
      metrics.stageX !== stageX ||
      metrics.padX !== padX
    ) {
      let measuredLeft = grid.left;
      let measuredRight = grid.right;
      const edRect = this.stage.editor.getBoundingClientRect();
      const mCanvasRect = this.machineCanvas ? this.machineCanvas.getBoundingClientRect() : null;
      const measuredCanvasLeft =
        mCanvasRect && mCanvasRect.width > 0
          ? mCanvasRect.left
          : edRect.left + stageX - padX;
      if (!pageAnimating && cm && cm.contentDOM) {
        try {
          const cRect = cm.contentDOM.getBoundingClientRect();
          const cStyle = getComputedStyle(cm.contentDOM);
          const innerL = cRect.left + (parseFloat(cStyle.paddingLeft) || 0) - measuredCanvasLeft;
          const innerR = cRect.right - (parseFloat(cStyle.paddingRight) || 0) - measuredCanvasLeft;
          if (innerR - innerL > 40) {
            measuredLeft = innerL;
            measuredRight = innerR;
          }
        } catch (_) {}
      }
      metrics = {
        canvas: this.machineCanvas,
        stageX,
        padX,
        mCanvasLeft: measuredCanvasLeft,
        editorLeftOffset: edRect.left - measuredCanvasLeft,
        textLeft: measuredLeft,
        textRight: measuredRight,
      };
      if (!pageAnimating) {
        this.cachedMetrics = metrics;
      }
    }
    const mCanvasLeft = metrics.mCanvasLeft;
    const textLeft = metrics.textLeft;
    const textRight = metrics.textRight;
    let liveLocalHeadX = null;
    if (this.stage.feel && this.stage.feel.hasCursorSample) {
      liveLocalHeadX = this.stage.cursorX() + metrics.editorLeftOffset;
    } else if (!pageAnimating && cm && cm.state && cm.state.selection) {
      try {
        const pos = cm.state.selection.main.head;
        const coords = cm.coordsAtPos(pos);
        if (coords && Number.isFinite(coords.left)) {
          liveLocalHeadX = coords.left - mCanvasLeft;
        }
      } catch (_) {}
    }
    if (liveLocalHeadX === null && Number.isFinite(this.lastStageHeadX)) {
      liveLocalHeadX = this.lastStageHeadX + padX;
    }
    if (liveLocalHeadX === null) {
      liveLocalHeadX = this.stage.cursorX() + metrics.editorLeftOffset;
    }
    const headX = clamp(liveLocalHeadX, textLeft, textRight);
    this.lastStageHeadX = headX - padX;
    const motionScale = clamp(Number(settings.headMotionIntensity ?? 35), 0, 100) / 100;
    const feel = this.stage.feel;
    const feelSway = feel ? feel.machineSway : 0;
    const feelPulse = feel ? feel.railPulse : 0;
    const feelLeverKick = feel ? feel.leverKick : 0;
    const feelInkKick = feel ? feel.inkKnobKick : 0;
    const activeList = this.resolveRoomGroup().activeList || CLASSIC_ROOMS;
    return this.renderer.render({
      headX,
      textLeft,
      textRight,
      sway: feelSway * motionScale,
      strike: feelPulse * motionScale,
      vibrator: Math.min(1, feelPulse * motionScale),
      spool: this.spool,
      platenTurn: this.platenTurn,
      lamp: settings.enabled && settings.lighting && source === "carriage" && settings.displayMode !== "native" && settings.displayMode !== "kindle",
      lighting: settings.enabled && settings.lighting,
      intensity: settings.lighting ? settings.lightIntensity / 100 : 0,
      activeRoom: settings.room,
      activeKeySlot: activeList.indexOf(settings.room),
      roomColor: room.room,
      lightColor: room.lamp,
      trimColor: room.trim,
      lightSource: source,
      leverKick: feelLeverKick,
      inkColor: this.plugin && this.plugin.ink ? this.plugin.ink.getCurrent() : "default",
      inkKnobKick: feelInkKick,
      ledBreathSpeed: settings.reducedMotion ? 0 : (settings.braunLedBreath ?? 30),
      printheadStyle: settings.printheadStyle || "precision-needle",
      leverStep: (() => {
        if (!settings.lighting) return 3;
        const idx = activeList.indexOf(settings.room);
        return idx >= 0 ? idx : 0;
      })(),
    });
  }

  render() {
    if (this.destroyed || !this.railCanvas || !this.machineCanvas) return;
    if (!this.ensureMounted()) return;
    if (this.state === "swapping" || this.transitioning || this.sliding) {
      this.clearRailCanvas();
      if (
        this.state !== "swapping" &&
        this.desiredVisible &&
        this.isReady() &&
        this.stage &&
        !this.stage.destroyed &&
        this.stage.active
      ) {
        this.setPaused(false);
        try {
          this.render3D();
        } catch (_) {}
        this.setPaused(true);
      }
      return;
    }
    if (!this.desiredVisible && !this.transitioning) {
      this.machineCanvas.style.visibility = "hidden";
      this.railCanvas.style.visibility = "hidden";
      return;
    }
    if (!this.stage || this.stage.destroyed) {
      if (!this.transitioning) {
        this.machineCanvas.style.visibility = "hidden";
        this.railCanvas.style.visibility = "hidden";
      }
      return;
    }
    const ctx = this.railCanvas.getContext("2d");
    if (!ctx) return;
    const mLayout = this.specLayout || this.stage.machineLayout;
    const stageX = (this.stage.machineLayout && this.stage.machineLayout.stageX) || 0;
    const width = mLayout ? mLayout.width : this.stage.editor.clientWidth;
    const height = mLayout ? mLayout.height : this.stage.editor.clientHeight;
    const ratio = this.stage.renderRatio || 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.railCanvas.width, this.railCanvas.height);
    if (!this.stage.getCaps().canRenderMachine || width < 80 || height < 40) {
      this.machineCanvas.style.visibility = "hidden";
      this.railCanvas.style.visibility = "hidden";
      return;
    }
    this.railCanvas.style.visibility = "visible";
    if (this.isReady()) {
      const rendered = this.render3D();
      if (rendered !== false) {
        this.machineCanvas.style.visibility = "visible";
        return;
      }
      if (this.machineCanvas.style.visibility === "visible") {
        return;
      }
    } else {
      this.machineCanvas.style.visibility = "hidden";
      if (!this.failedAt && (this.state === "compiling" || this.animateOnFirstReady)) {
        this.railCanvas.style.visibility = "hidden";
        return;
      }
    }
    this._renderFallbackRail(ctx, width, height, ratio, stageX);
  }

  _renderFallbackRail(ctx, width, height, ratio, stageX) {
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const railWidth = Math.max(48, width - 24);
    const left = (width - railWidth) / 2;
    const right = left + railWidth;
    const y = clamp(
      this.stage.machineLayout ? this.stage.machineLayout.headRailY : height - 48,
      20,
      height - 36,
    );
    const carriageX = clamp(this.stage.cursorX() - stageX, left + 34, right - 34);
    const pulse = (this.stage.feel && this.stage.feel.railPulse) || 0;
    const metal = ctx.createLinearGradient(0, y - 5, 0, y + 5);
    metal.addColorStop(0, "#f6f7f5");
    metal.addColorStop(0.18, "#778087");
    metal.addColorStop(0.42, "#e5e8e5");
    metal.addColorStop(0.68, "#90979a");
    metal.addColorStop(1, "#292d30");
    const lowerMetal = ctx.createLinearGradient(0, y + 12, 0, y + 26);
    lowerMetal.addColorStop(0, "#111417");
    lowerMetal.addColorStop(0.24, "#798087");
    lowerMetal.addColorStop(0.5, "#272b2e");
    lowerMetal.addColorStop(0.78, "#9ba0a0");
    lowerMetal.addColorStop(1, "#111315");
    const railSettings = this.plugin.settings;
    const room = ROOMS[railSettings.room] || ROOMS["paper-and-ink"];
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.shadowColor = "rgba(4,6,8,.68)";
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 6;
    ctx.strokeStyle = "#090b0d";
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(left, y + 10);
    ctx.lineTo(right, y + 10);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.strokeStyle = "#1b1f22";
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.moveTo(left, y + 12);
    ctx.lineTo(right, y + 12);
    ctx.stroke();
    ctx.strokeStyle = lowerMetal;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(left + 2, y + 22);
    ctx.lineTo(right - 2, y + 22);
    ctx.stroke();
    ctx.strokeStyle = "rgba(228,232,231,.7)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(left + 4, y + 19);
    ctx.lineTo(right - 4, y + 19);
    ctx.stroke();

    const ribbonY = y + 18;
    ctx.strokeStyle = "#100f10";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(left + 8, ribbonY + 7);
    ctx.quadraticCurveTo((left + carriageX) / 2, ribbonY + 10, carriageX, ribbonY);
    ctx.quadraticCurveTo((carriageX + right) / 2, ribbonY + 10, right - 8, ribbonY + 7);
    ctx.stroke();
    ctx.strokeStyle = "#8a2924";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(left + 8, ribbonY + 6);
    ctx.quadraticCurveTo((left + carriageX) / 2, ribbonY + 8, carriageX, ribbonY - 1);
    ctx.quadraticCurveTo((carriageX + right) / 2, ribbonY + 8, right - 8, ribbonY + 6);
    ctx.stroke();

    ctx.shadowColor = "rgba(0,0,0,.62)";
    ctx.shadowBlur = 7;
    ctx.shadowOffsetY = 2;
    ctx.strokeStyle = "#080a0c";
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(right, y);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.strokeStyle = metal;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(right, y);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,.82)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(left + 4, y - 1.6);
    ctx.lineTo(right - 4, y - 1.6);
    ctx.stroke();
    ctx.strokeStyle = "rgba(24,28,31,.85)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(left + 4, y + 2.2);
    ctx.lineTo(right - 4, y + 2.2);
    ctx.stroke();

    const cm = this.plugin.getCM(this.stage.leaf.view);
    const toothPitch = clamp(
      cm && cm.defaultCharacterWidth ? cm.defaultCharacterWidth : width / 100,
      5,
      14,
    );
    ctx.strokeStyle = "rgba(205,211,211,.88)";
    ctx.lineWidth = 1;
    for (let tx = left + 4; tx < right - 3; tx += toothPitch) {
      ctx.beginPath();
      ctx.moveTo(tx, y + 16);
      ctx.lineTo(tx, y + 21);
      ctx.stroke();
    }
    ctx.fillStyle = "#101315";
    ctx.strokeStyle = "#777f82";
    ctx.lineWidth = 1;
    for (const endX of [left + 2, right - 12]) {
      ctx.beginPath();
      ctx.roundRect(endX, y - 7, 10, 31, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#d9ddda";
      ctx.beginPath();
      ctx.arc(endX + 5, y - 3, 1.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#101315";
    }

    ctx.strokeStyle = "rgba(255,218,158," + (0.38 + pulse * 0.48) + ")";
    ctx.lineWidth = 1.4;
    const bulbY = clamp(
      this.stage.machineLayout ? this.stage.machineLayout.lampY : y - 72,
      12,
      y - 18,
    );
    ctx.beginPath();
    ctx.moveTo(carriageX, y - 13);
    ctx.lineTo(carriageX, bulbY + 8);
    ctx.stroke();
    const block = ctx.createLinearGradient(
      carriageX - 28,
      y - 15,
      carriageX + 28,
      y + 25,
    );
    block.addColorStop(0, "#181b1e");
    block.addColorStop(0.16, "#d7dcda");
    block.addColorStop(0.32, "#676e71");
    block.addColorStop(0.5, "#f0f1ed");
    block.addColorStop(0.72, "#70777a");
    block.addColorStop(0.9, "#bbc1bf");
    block.addColorStop(1, "#202427");
    ctx.shadowColor = railSettings.lighting
      ? room.lamp + Math.floor(80 + pulse * 110).toString(16)
      : "transparent";
    ctx.shadowBlur = 8 + pulse * 12;
    ctx.fillStyle = block;
    ctx.strokeStyle = "#181b1d";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(carriageX - 27, y - 13, 54, 18, 3);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#252a2d";
    ctx.beginPath();
    ctx.roundRect(carriageX - 18, y + 2, 36, 19, 2);
    ctx.fill();
    ctx.strokeStyle = "#b8bfbd";
    ctx.stroke();
    for (const side of [-1, 1]) {
      ctx.fillStyle = "#d4d9d6";
      ctx.beginPath();
      ctx.ellipse(carriageX + side * 19, y - 3, 5, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#31373a";
      ctx.beginPath();
      ctx.arc(carriageX + side * 19, y - 3, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#8a2924";
    ctx.fillRect(carriageX - 11, y + 8, 22, 3);
    if (railSettings.lighting) {
      const bulb = ctx.createRadialGradient(
        carriageX,
        bulbY,
        0,
        carriageX,
        bulbY,
        11 + pulse * 5,
      );
      bulb.addColorStop(0, "rgba(255,246,211,.95)");
      bulb.addColorStop(0.22, room.lamp + "d9");
      bulb.addColorStop(1, room.lamp + "00");
      ctx.fillStyle = bulb;
      ctx.fillRect(carriageX - 16, bulbY - 16, 32, 32);
      ctx.fillStyle = "#fff4d0";
      ctx.beginPath();
      ctx.arc(carriageX, bulbY, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  hitTest(clientX, clientY) {
    if (
      this.destroyed ||
      !this.desiredVisible ||
      !this.stage ||
      this.stage.destroyed ||
      !this.stage.getCaps().canInteractMachine ||
      !this.isReady() ||
      typeof this.renderer.hitTest !== "function" ||
      !this.stage.machineLayout ||
      !this.machineCanvas
    ) {
      return null;
    }
    const rect = this.machineCanvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const layout = this.stage.machineLayout;
    const minHitY = Math.max(
      0,
      layout.machineTop - (layout.platenRadius || 24) * 3.6,
    );
    if (x < 0 || x > rect.width || y < minHitY || y > rect.height) return null;
    return this.renderer.hitTest(x, y);
  }

  isInInteractionZone(clientX, clientY) {
    if (
      this.destroyed ||
      !this.desiredVisible ||
      !this.stage ||
      this.stage.destroyed ||
      !this.stage.getCaps().canInteractMachine ||
      !this.stage.machineLayout ||
      !this.machineCanvas
    ) {
      return false;
    }
    const rect = this.machineCanvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const layout = this.stage.machineLayout;
    const boundaryY = Math.max(0, (layout.bailY || layout.machineTop || 0) - 2);
    return x >= 0 && x <= rect.width && y >= boundaryY && y <= rect.height;
  }

  onPointerMove(e) {
    if (!this._isEventInActiveStage(e)) {
      if (this.hovering && this.stage && this.stage.source) {
        this.stage.source.style.cursor = "";
        this.hovering = false;
      }
      return;
    }
    const hit = this.hitTest(e.clientX, e.clientY);
    if (hit) {
      this.stage.source.style.cursor = "pointer";
      this.hovering = true;
      return;
    }
    if (!this.isInInteractionZone(e.clientX, e.clientY)) {
      if (this.hovering) {
        this.stage.source.style.cursor = "";
        this.hovering = false;
      }
      return;
    }
    this.stage.source.style.cursor = "default";
    this.hovering = true;
  }

  onPointerDown(e) {
    if (e.button !== 0 || !this._isEventInActiveStage(e)) return;
    const hit = this.hitTest(e.clientX, e.clientY);
    if (!hit) {
      if (this.isInInteractionZone(e.clientX, e.clientY)) {
        e.preventDefault();
        e.stopPropagation();
        if (typeof e.stopImmediatePropagation === "function") {
          e.stopImmediatePropagation();
        }
      }
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    if (typeof e.stopImmediatePropagation === "function") {
      e.stopImmediatePropagation();
    }
    const s = this.plugin.settings;
    try {
      this.plugin.audio.play("switch", false, this.stage.pan());
    } catch (_) {}
    if (hit === "classic-light-lever") {
      const list = this.resolveRoomGroup().activeList || CLASSIC_ROOMS;
      const curIdx = list.indexOf(s.room);
      let nextRoom = s.room;
      let nextLighting = s.lighting;
      if (!s.lighting || curIdx === -1) {
        nextRoom = list[0] || "paper-and-ink";
        nextLighting = true;
        new Notice(
          this.plugin.t("notice.lightSwitchOn", {
            name: this.plugin.trRoomName(nextRoom),
          }),
        );
      } else if (curIdx < list.length - 1) {
        nextRoom = list[curIdx + 1];
        new Notice(
          this.plugin.t("notice.lightSwitch", {
            name: this.plugin.trRoomName(nextRoom),
          }),
        );
      } else {
        nextLighting = false;
        new Notice(this.plugin.t("notice.lightOff"));
      }
      if (this.stage.feel) this.stage.feel.kickLever();
      if (this.plugin.lighting) {
        this.plugin.lighting.applyLightingState({
          room: nextRoom,
          lighting: nextLighting,
        });
      } else {
        s.room = nextRoom;
        s.lighting = nextLighting;
        this.plugin.saveSettings();
      }
    } else if (
      hit === "hermes-ink-knob" ||
      hit === "braun-ink-dial" ||
      hit === "classic-ink-lever"
    ) {
      if (this.plugin.ink) {
        this.plugin.ink.cycle({ showNotice: true });
      }
      this.stage.kickInkControl();
    } else if (hit.startsWith("braun-key:")) {
      const slot = Number(hit.slice(10));
      const targetRoom = this.resolveRoomGroup().activeList[slot];
      if (targetRoom && ROOMS[targetRoom]) {
        const turningOff = s.room === targetRoom && s.lighting;
        if (turningOff) {
          new Notice(this.plugin.t("notice.lightOff"));
        } else {
          new Notice(
            this.plugin.t("notice.lightSwitchOn", {
              name: this.plugin.trRoomName(targetRoom),
            }),
          );
        }
        if (this.plugin.lighting) {
          this.plugin.lighting.applyLightingState({
            room: targetRoom,
            lighting: !turningOff,
          });
        } else {
          s.room = targetRoom;
          s.lighting = !turningOff;
          this.plugin.saveSettings();
        }
      }
    } else if (hit.startsWith("room:")) {
      const roomKey = hit.slice(5);
      if (ROOMS[roomKey] && s.room !== roomKey) {
        new Notice(
          this.plugin.t("notice.lightTheme", {
            name: this.plugin.trRoomName(roomKey),
          }),
        );
        if (this.plugin.lighting) {
          this.plugin.lighting.setRoom(roomKey);
        } else {
          s.room = roomKey;
          this.plugin.saveSettings();
        }
      }
    }
  }

  advanceSpool(force) {
    this.spool += 0.045 * force;
  }

  carriageReturn(lineHeight) {
    const layout = this.stage && this.stage.machineLayout;
    if (layout) {
      const circumference = 2 * Math.PI * layout.platenRadius;
      this.platenTurn += clamp(
        (lineHeight || 20) / Math.max(1, circumference),
        0.02,
        0.16,
      );
    }
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.buildToken += 1;
    this.desiredVisible = false;
    this.transitioning = false;
    this.sliding = false;
    const motion = this.core && this.core.motion;
    if (motion && this.groupKey) {
      motion.clearMachinePhase(this.groupKey);
    }
    if (this.stage && this.stage.source) {
      this.stage.source.classList.remove("tn-machine-sliding");
      this.stage.source.style.cursor = "";
    }
    this.stage = null;
    this.modeAnimScope = null;
    this.swapAnimScope = null;
    if (this.scope) {
      this.scope.dispose();
      this.scope = null;
    }
    this._disposePendingSwap();
    this._disposePendingSpecBuild();
    if (this.renderer) {
      safeCleanup(() => this.renderer.dispose(), "renderer.destroy.dispose");
      this.renderer = null;
    }
    this.restoreCanvasHost();
    this.cachedMetrics = null;
    if (this.railCanvas) {
      this.railCanvas.remove();
      this.railCanvas = null;
    }
    if (this.machineCanvas) {
      this.machineCanvas.remove();
      this.machineCanvas = null;
    }
    if (this.overlayEl) {
      this.overlayEl.remove();
      this.overlayEl = null;
    }
    this.state = "suspended";
  }
}

module.exports = { MachineHost };
