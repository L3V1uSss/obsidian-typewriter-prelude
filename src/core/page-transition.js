/* tn-patch:transition-no-flash-and-backdrop-clip-v1 */
/* tn-patch:native-zero-flash-switch-v1 */
/* tn-patch:remove-ios-preset-and-fix-standby-wake-v1 */
/* tn-patch:zero-flash-light-borders-and-shield-v1 */
/* tn-patch:page-turn-ios-preset-v1 */
/* tn-patch:arch-phase4-final-convergence-v1 */
"use strict";

const { LifecycleScope } = require("./lifecycle-scope.js");
const { MOTION_TOKENS, isReducedMotion } = require("./motion-tokens.js");

const PT = MOTION_TOKENS.pageTurn;
const EASE_SLOW_FAST_SLOW = PT.ease;
const DURATION_MS = PT.durationMs;
const MIN_WAIT_SAME_TAB_MS = PT.minWaitSameTabMs;
const MIN_WAIT_WARM_TAB_MS = PT.minWaitWarmTabMs;
const MIN_WAIT_COLD_TAB_MS = PT.minWaitColdTabMs;
const IMAGE_WAIT_CAP_MS = PT.imageWaitCapMs;
const COLD_IMAGE_DECODE_CAP_MS = PT.coldImageDecodeCapMs;
const COLD_SETTLE_DELAY_MS = PT.coldSettleDelayMs;
const COLD_QUIET_FRAME_MAX_MS = PT.coldQuietFrameMaxMs;
const COLD_QUIET_FRAMES_REQUIRED = PT.coldQuietFramesRequired;
const COLD_EMPTY_NOTE_FALLBACK_MS = PT.coldEmptyNoteFallbackMs;
const MAX_WAIT_SAME_TAB_MS = PT.maxWaitSameTabMs;
const MAX_WAIT_WARM_TAB_MS = PT.maxWaitWarmTabMs;
const MAX_WAIT_COLD_TAB_MS = PT.maxWaitColdTabMs;
const PARALLAX_RATIO = PT.parallaxRatio;
const MAX_CLONE_NODES = 900;
const MAX_STACK_DEPTH = 8;

function stripFrontmatter(raw) {
  if (typeof raw !== "string") return "";
  let text = raw.replace(/^\uFEFF/, "");
  if (text.startsWith("---\n") || text.startsWith("---\r\n")) {
    const m = text.match(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/);
    if (m) {
      text = text.slice(m[0].length);
    } else {
      const emptyFm = text.match(/^---\r?\n---(?:\r?\n|$)/);
      if (emptyFm) text = text.slice(emptyFm[0].length);
    }
  }
  return text.trim();
}

function sanitizeCloneTree(root) {
  if (!root) return;
  if (typeof root.removeAttribute === "function") {
    root.removeAttribute("contenteditable");
    root.removeAttribute("id");
    root.removeAttribute("tabindex");
  }
  if (typeof root.querySelectorAll !== "function") return;
  root
    .querySelectorAll(".cm-cursorLayer, .cm-selectionLayer, video, iframe, canvas, audio")
    .forEach((n) => n.remove());
  root.querySelectorAll("[contenteditable], [id], [tabindex]").forEach((el) => {
    el.removeAttribute("contenteditable");
    el.removeAttribute("id");
    el.removeAttribute("tabindex");
  });
}

// 以行内 !important 彻底隔离外部主题挂在 .workspace-leaf/.workspace-leaf-content/.view-content 上的底色、毛玻璃与边框
function isolateMirrorShell(el) {
  if (!el || !el.style) return;
  el.style.setProperty("background", "transparent", "important");
  el.style.setProperty("background-color", "transparent", "important");
  el.style.setProperty("background-image", "none", "important");
  el.style.setProperty("backdrop-filter", "none", "important");
  el.style.setProperty("-webkit-backdrop-filter", "none", "important");
  el.style.setProperty("box-shadow", "none", "important");
  el.style.setProperty("border", "none", "important");
  el.style.setProperty("outline", "none", "important");
  el.style.setProperty("margin", "0", "important");
  el.style.setProperty("padding", "0", "important");
  el.style.setProperty("filter", "none", "important");
}

// 向上查找首个实色背景，用于冷启动顶栏冻结壳的透明背景兜底
function resolveOpaqueBackground(el) {
  let cur = el;
  while (cur && cur.nodeType === 1) {
    try {
      const cs = getComputedStyle(cur);
      const bg = cs && cs.backgroundColor;
      if (bg && bg !== "rgba(0, 0, 0, 0)" && bg !== "transparent") {
        const m = bg.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i);
        if (!m || m[4] === undefined || parseFloat(m[4]) >= 0.85) {
          return bg;
        }
      }
    } catch (_) {}
    cur = cur.parentElement;
  }
  return "";
}

// 冻结源滚动与排版容器的实测内边距，并返回滚动条元数据供挂载后按真实差值校准（杜绝双重滚动条补偿晃动）
function freezeComputedPadding(srcEl, cloneEl, { compensateScrollbar = false } = {}) {
  if (!srcEl || !cloneEl || typeof getComputedStyle !== "function") return null;
  try {
    const cs = getComputedStyle(srcEl);
    const rawPadRight = parseFloat(cs.paddingRight) || 0;
    const srcScrollbarW = compensateScrollbar
      ? Math.max(0, (srcEl.offsetWidth || 0) - (srcEl.clientWidth || 0))
      : 0;
    if (cs.boxSizing) {
      cloneEl.style.setProperty("box-sizing", cs.boxSizing, "important");
    }
    if (cs.paddingTop) {
      cloneEl.style.setProperty("padding-top", cs.paddingTop, "important");
    }
    if (cs.paddingBottom) {
      cloneEl.style.setProperty("padding-bottom", cs.paddingBottom, "important");
    }
    if (cs.paddingLeft) {
      cloneEl.style.setProperty("padding-left", cs.paddingLeft, "important");
    }
    cloneEl.style.setProperty("padding-right", rawPadRight + "px", "important");
    return compensateScrollbar
      ? {
          rawPadRight,
          srcScrollbarW,
          boxSizing: cs.boxSizing || "border-box",
        }
      : null;
  } catch (_) {
    return null;
  }
}

function hasNonEmptyAlpha(ctx, w, h) {
  if (!ctx || w < 4 || h < 4) return false;
  const pts = [
    [0.5, 0.5],
    [0.25, 0.25],
    [0.75, 0.25],
    [0.25, 0.75],
    [0.75, 0.75],
  ];
  for (let i = 0; i < pts.length; i++) {
    const x = Math.min(w - 1, Math.max(0, Math.floor(w * pts[i][0])));
    const y = Math.min(h - 1, Math.max(0, Math.floor(h * pts[i][1])));
    try {
      const d = ctx.getImageData(x, y, 1, 1).data;
      if (d && d[3] > 0) return true;
    } catch (_) {
      return false;
    }
  }
  return false;
}

// 复制单张 2D/WebGL 画布当前帧到静态 2D 画布，并按相对锚点精确对齐
function copyCanvasSnapshot(srcCanvas, anchorRect, { className = "", requirePixels = false } = {}) {
  if (!srcCanvas || !srcCanvas.isConnected || !anchorRect) return null;
  if (srcCanvas.width < 2 || srcCanvas.height < 2) return null;
  try {
    const cs = getComputedStyle(srcCanvas);
    if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity) === 0) {
      return null;
    }
    const rect = srcCanvas.getBoundingClientRect();
    if (rect.width < 4 || rect.height < 4) return null;
    const copy = document.createElement("canvas");
    if (className) copy.className = className;
    copy.width = srcCanvas.width;
    copy.height = srcCanvas.height;
    const ctx = copy.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(srcCanvas, 0, 0);
    if (requirePixels && !hasNonEmptyAlpha(ctx, copy.width, copy.height)) {
      return null;
    }
    copy.style.position = "absolute";
    copy.style.left = rect.left - anchorRect.left + "px";
    copy.style.top = rect.top - anchorRect.top + "px";
    copy.style.width = rect.width + "px";
    copy.style.height = rect.height + "px";
    const clipPath =
      (srcCanvas.style && srcCanvas.style.clipPath) ||
      (cs.clipPath && cs.clipPath !== "none" ? cs.clipPath : "");
    if (clipPath) {
      copy.style.clipPath = clipPath;
    }
    const imgRendering =
      (srcCanvas.style && srcCanvas.style.imageRendering) ||
      (cs.imageRendering && cs.imageRendering !== "auto" ? cs.imageRendering : "");
    if (imgRendering) {
      copy.style.imageRendering = imgRendering;
    }
    copy.style.pointerEvents = "none";
    return copy;
  } catch (_) {
    return null;
  }
}

// 编辑页切向阅读页时，3D 机身降下会露出压纸滚筒下方区域；用紧邻滚筒上缘的实绘纸带向下延展，防止露出亮色原底
function extendOverlayBottom(canvas, sheetBottomCssPx, viewportHeightCssPx, paperTopCssPx = 0) {
  if (!canvas || !viewportHeightCssPx || viewportHeightCssPx <= 0) return;
  if (!Number.isFinite(sheetBottomCssPx) || sheetBottomCssPx >= viewportHeightCssPx - 2) return;
  const scaleY = canvas.height / viewportHeightCssPx;
  const cutY = Math.floor(sheetBottomCssPx * scaleY);
  const minSrcY = Math.ceil(Math.max(0, paperTopCssPx) * scaleY) + 4;
  if (cutY < minSrcY + 8 || cutY >= canvas.height - 2) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const srcY = Math.max(minSrcY, cutY - Math.min(28, Math.floor(cutY * 0.25)));
  const srcH = cutY - 2 - srcY;
  if (srcH < 2) return;
  try {
    ctx.save();
    ctx.drawImage(
      canvas,
      0,
      srcY,
      canvas.width,
      srcH,
      0,
      cutY - 2,
      canvas.width,
      canvas.height - (cutY - 2),
    );
    ctx.restore();
  } catch (_) {}
}

// 克隆侧翼层（兼容 canvas 与嵌套 DOM），保证舞台遮蔽期间左右书房侧翼零闪断
function cloneWingsSnapshot(wingsEl, vcRect) {
  if (!wingsEl || !wingsEl.isConnected || !vcRect) return null;
  try {
    const cs = getComputedStyle(wingsEl);
    if (cs.display === "none" || cs.visibility === "hidden") return null;
    const rect = wingsEl.getBoundingClientRect();
    if (rect.width < 4 || rect.height < 4) return null;
    if (wingsEl.tagName === "CANVAS") {
      return copyCanvasSnapshot(wingsEl, vcRect, { className: "tn-stage-wings-snapshot" });
    }
    const clone = wingsEl.cloneNode(true);
    clone.classList.add("tn-stage-wings-snapshot");
    clone.style.position = "absolute";
    clone.style.left = rect.left - vcRect.left + "px";
    clone.style.top = rect.top - vcRect.top + "px";
    clone.style.width = rect.width + "px";
    clone.style.height = rect.height + "px";
    clone.style.pointerEvents = "none";
    const srcCanvases = wingsEl.querySelectorAll("canvas");
    const dstCanvases = clone.querySelectorAll("canvas");
    const count = Math.min(srcCanvases.length, dstCanvases.length);
    for (let i = 0; i < count; i++) {
      const sc = srcCanvases[i];
      const dc = dstCanvases[i];
      if (!sc || !dc || sc.width < 2 || sc.height < 2) continue;
      dc.width = sc.width;
      dc.height = sc.height;
      const dctx = dc.getContext("2d");
      if (dctx) dctx.drawImage(sc, 0, 0);
    }
    return clone;
  } catch (_) {
    return null;
  }
}

// Phase 4 终版：TabGroup 级纯双卡独立舞台换页控制器
// 托管于稳定 .workspace-tabs (z-index: 20)，零侵入活页 DOM，冷/热/同页统一执行实质视口内容与滚动稳定门控
class PageTransitionController {
  constructor(core) {
    this.core = core;
    this.plugin = core.plugin;
    this.motion = core.motion || null;
    this.scope = core.rootScope.child("PageTransition");
    this.animScope = null;
    this.initialized = false;
    this.lastLeaf = null;
    this.lastFilePath = "";
    this.lastTabIndex = -1;
    this.phase = "idle"; // "idle" | "holding" | "animating"
    this.activeLeaf = null;
    this.activeKind = ""; // "same-tab" | "tab"
    this.activeExpectedPath = "";
    this.activeFileOpened = false;
    this.activeFileOpenedAt = 0;
    this.activeStackRollback = null;
    this.activeGroupHost = null;
    this.activeStageEl = null;
    this.activeHeaderFreezeEl = null;
    this.activeMode = "push"; // "push" | "pop"
    this.activeSnapshot = null;
    this.activeAnims = [];
    this.leafStacks = new WeakMap();
    this.installedHooks = [];
    this.hookedObjects = new WeakSet();
    this._pendingHistory = null;
    this._pendingCapture = null;
    this._lastSameTabCapture = null;
    this.needsRecenterAfter = false;

    this.scope.listen(
      document,
      "wheel",
      (e) => {
        if (this.phase === "idle" || !this.activeLeaf) return;
        const container = this.activeGroupHost || this._getHostElement(this.activeLeaf);
        if (container && e && e.target && container.contains(e.target)) {
          this.cancel();
        }
      },
      { passive: true, capture: true },
    );
  }

  _isPluginEnabled() {
    const s = this.plugin && this.plugin.settings;
    return !!(s && s.enabled);
  }

  _isEnabled() {
    const s = this.plugin && this.plugin.settings;
    return !!(
      s &&
      s.enabled &&
      s.displayMode !== "native" &&
      s.pageTurnAnimation !== false &&
      !isReducedMotion(this.plugin)
    );
  }

  // 冷启动 / 长等待自适应时长补偿：等待超过 120ms 时平滑收紧经典滑移时长（460ms -> 390ms），消除“等完一拍再慢推”的二次迟滞
  _resolveAdaptiveDuration(slideMeta = {}) {
    const baseMs = DURATION_MS;
    const coldMs = Number.isFinite(PT.coldDurationMs) ? PT.coldDurationMs : 390;
    const holdMs = Number.isFinite(slideMeta.holdElapsedMs) ? slideMeta.holdElapsedMs : 0;
    const startMs = Number.isFinite(PT.coldCompensateStartMs) ? PT.coldCompensateStartMs : 120;
    const fullMs = Number.isFinite(PT.coldCompensateFullMs) ? PT.coldCompensateFullMs : 360;
    if (holdMs <= startMs || coldMs >= baseMs) return baseMs;
    const span = Math.max(1, fullMs - startMs);
    const t = Math.min(1, Math.max(0, (holdMs - startMs) / span));
    return Math.round(baseMs - (baseMs - coldMs) * t);
  }

  _syncCoordinatorPhase(phase, info = {}) {
    const motion = this.motion || (this.core && this.core.motion);
    if (motion && typeof motion.setPagePhase === "function") {
      motion.setPagePhase(phase, info);
    }
  }

  _getLeafFilePath(leaf) {
    const viewPath = leaf && leaf.view && leaf.view.file && leaf.view.file.path;
    if (viewPath) return viewPath;
    try {
      if (leaf && typeof leaf.getViewState === "function") {
        const st = leaf.getViewState();
        if (st && st.state && typeof st.state.file === "string") {
          return st.state.file;
        }
      }
    } catch (_) {}
    return "";
  }

  _getLeafTabIndex(leaf) {
    try {
      const siblings = leaf && leaf.parent && leaf.parent.children;
      if (Array.isArray(siblings)) return siblings.indexOf(leaf);
    } catch (_) {}
    return -1;
  }

  _getLeafElement(leaf) {
    if (!leaf) return null;
    if (leaf.containerEl instanceof HTMLElement) return leaf.containerEl;
    const viewEl = leaf.view && leaf.view.containerEl;
    if (viewEl && typeof viewEl.closest === "function") {
      return viewEl.closest(".workspace-leaf");
    }
    return null;
  }

  _getHostElement(leaf) {
    const viewEl = leaf && leaf.view && leaf.view.containerEl;
    if (viewEl instanceof HTMLElement) return viewEl;
    const leafEl = this._getLeafElement(leaf);
    return leafEl ? leafEl.querySelector(".workspace-leaf-content") : null;
  }

  _getGroupHost(leaf) {
    if (!leaf) return null;
    const group = leaf.parent;
    if (group && group.containerEl instanceof HTMLElement && group.containerEl.isConnected) {
      return group.containerEl;
    }
    const leafEl = this._getLeafElement(leaf);
    if (leafEl && typeof leafEl.closest === "function") {
      const tabs = leafEl.closest(".workspace-tabs");
      if (tabs && tabs.isConnected) return tabs;
    }
    const viewEl = leaf.view && leaf.view.containerEl;
    if (viewEl instanceof HTMLElement && viewEl.isConnected) {
      return viewEl.closest(".workspace-tabs") || null;
    }
    return null;
  }

  _getCanvasHost(leaf) {
    const stage = this.core.stages.get(leaf);
    if (stage && !stage.destroyed && stage.canvasHost && stage.canvasHost.isConnected) {
      return stage.canvasHost;
    }
    const hostEl = this._getHostElement(leaf);
    if (!hostEl) return null;
    return hostEl.querySelector(".view-content") || hostEl;
  }

  _isMarkdownRootLeaf(leaf) {
    if (!leaf) return false;
    const leafEl = this._getLeafElement(leaf);
    if (!leafEl || !leafEl.isConnected) return false;
    if (typeof leafEl.closest === "function" && !leafEl.closest(".workspace-split.mod-root")) {
      return false;
    }
    try {
      if (typeof leaf.getViewState === "function") {
        const st = leaf.getViewState();
        if (st && st.type === "markdown") return true;
      }
      if (leaf.view && typeof leaf.view.getViewType === "function") {
        if (leaf.view.getViewType() === "markdown") return true;
      }
    } catch (_) {}
    return false;
  }

  _isVisibleMarkdownRootLeaf(leaf) {
    if (!this._isMarkdownRootLeaf(leaf)) return false;
    const leafEl = this._getLeafElement(leaf);
    if (!leafEl || leafEl.style.display === "none") return false;
    const r = leafEl.getBoundingClientRect();
    if (r.width < 40 || r.height < 40) return false;
    const stage = this.core.stages.get(leaf);
    return !!(stage && !stage.destroyed && stage.active && stage.editor && stage.editor.isConnected);
  }

  _isColdLeaf(leaf) {
    if (!leaf || leaf.isDeferred) return true;
    if (!leaf.view || !leaf.view.file) return true;
    const stage = this.core.stages.get(leaf);
    if (!stage || stage.destroyed || !stage.editor || !stage.editor.isConnected) return true;
    if (stage.paperLight && stage.paperLight.state !== "failed" && !stage.paperLight.hasRendered) {
      return true;
    }
    return false;
  }

  // 通过视图真实源码（剥离 YAML Frontmatter 后）判定该笔记是否存在正文，避免把未挂载的虚拟阅读页误当空笔记
  _sourceHasBodyContent(leaf) {
    const view = leaf && leaf.view;
    const file = view && view.file;
    if (!file || !file.path) return null;
    if (file.stat && Number.isFinite(file.stat.size) && file.stat.size === 0) {
      return false;
    }
    try {
      if (typeof view.getViewData === "function") {
        const raw = view.getViewData();
        if (typeof raw === "string") {
          if (raw.length === 0 && file.stat && file.stat.size > 0) {
            return null;
          }
          return stripFrontmatter(raw).length > 0;
        }
      }
    } catch (_) {}
    return true;
  }

  // 冷/热/同页统一视口实质内容就绪检测：根治阅读视图后台虚拟卸载导致的新卡正文空白
  _hasSubstantiveViewportContent(stage, leaf, expectedPath) {
    const view = leaf && leaf.view;
    const file = view && view.file;
    if (!file || !file.path) return false;
    if (expectedPath && file.path !== expectedPath) return false;
    const sourceHasBody = this._sourceHasBodyContent(leaf);
    if (sourceHasBody === null) return false;
    if (!stage || !stage.editor) return false;

    const edRect = stage.editor.getBoundingClientRect();
    if (edRect.width < 40 || edRect.height < 40) return false;

    if (!stage.isReading) {
      const cm =
        this.plugin && typeof this.plugin.getCM === "function"
          ? this.plugin.getCM(view)
          : null;
      if (sourceHasBody && cm && cm.state && cm.state.doc && cm.state.doc.length === 0) {
        return false;
      }
      const cmContent = stage.editor.querySelector(".cm-content");
      if (!cmContent) return false;
      if (!sourceHasBody) return true;
      if ((cmContent.textContent || "").trim().length > 0) return true;
      return !!cmContent.querySelector(
        "img, table, hr, .cm-embed-block, .cm-callout, .metadata-property",
      );
    }

    const sizer = stage.editor.querySelector(".markdown-preview-sizer");
    if (!sizer) return false;
    if (!sourceHasBody) {
      return !!(
        sizer.querySelector(".mod-header, .metadata-container") ||
        sizer.children.length > 0
      );
    }

    let nonHeaderRendered = 0;
    let inViewportRendered = 0;
    let headerEl = null;
    const children = sizer.children;
    for (let i = 0; i < children.length; i++) {
      const child = children[i];
      if (!child || !child.classList) continue;
      if (child.classList.contains("markdown-preview-pusher")) continue;
      if (child.classList.contains("mod-header")) {
        headerEl = child;
        continue;
      }
      if (child.classList.contains("mod-footer")) continue;
      const hasBodyNode =
        (child.textContent || "").trim().length > 0 ||
        !!child.querySelector(
          "img, svg, canvas, table, pre, blockquote, hr, .callout, .internal-embed, .math-block, mjx-container",
        );
      if (!hasBodyNode) continue;
      nonHeaderRendered += 1;
      const cr = child.getBoundingClientRect();
      if (cr.height > 0 && cr.bottom > edRect.top - 180 && cr.top < edRect.bottom + 180) {
        inViewportRendered += 1;
      }
    }

    if (inViewportRendered > 0) return true;
    if (nonHeaderRendered > 0) {
      if (headerEl) {
        const hr = headerEl.getBoundingClientRect();
        if (hr.bottom >= edRect.bottom - 48) return true;
      }
      if (
        stage.editor.scrollTop + stage.editor.clientHeight >=
        (stage.editor.scrollHeight || 0) - 48
      ) {
        return true;
      }
    }
    return false;
  }

  _getOrCreateStack(leaf, seedPath = "") {
    let stack = this.leafStacks.get(leaf);
    if (!stack) {
      stack = [];
      this.leafStacks.set(leaf, stack);
    }
    if (seedPath) {
      if (stack.length === 0) {
        stack.push(seedPath);
      } else if (stack[stack.length - 1] !== seedPath) {
        const idx = stack.indexOf(seedPath);
        if (idx !== -1) {
          stack.length = idx + 1;
        } else {
          stack.push(seedPath);
          while (stack.length > MAX_STACK_DEPTH) stack.shift();
        }
      }
    }
    return stack;
  }

  _resolveSameTabMode(leaf, curPath, nextPath, historyMode) {
    const stack = this._getOrCreateStack(leaf, curPath);
    const rollback = stack.slice();

    if (historyMode === "pop") {
      const idx = stack.indexOf(nextPath);
      if (idx !== -1) {
        stack.length = idx + 1;
      } else {
        stack.length = 0;
        stack.push(nextPath);
      }
      return { mode: "pop", rollback };
    }
    if (historyMode === "push") {
      const idx = stack.indexOf(nextPath);
      if (idx !== -1) stack.splice(idx, 1);
      stack.push(nextPath);
      while (stack.length > MAX_STACK_DEPTH) stack.shift();
      return { mode: "push", rollback };
    }

    const existingIdx = stack.indexOf(nextPath);
    if (existingIdx !== -1 && existingIdx < stack.length - 1) {
      stack.length = existingIdx + 1;
      return { mode: "pop", rollback };
    }
    if (existingIdx === -1) {
      stack.push(nextPath);
      while (stack.length > MAX_STACK_DEPTH) stack.shift();
    }
    return { mode: "push", rollback };
  }

  isHolding(leaf = null) {
    if (this.phase !== "holding" || !this.activeLeaf) return false;
    return leaf ? this.activeLeaf === leaf : true;
  }

  isTransitioning(leaf = null) {
    if (this.phase !== "animating" || !this.activeLeaf) return false;
    return leaf ? this.activeLeaf === leaf : true;
  }

  markRecenterDeferred() {
    if (this.phase === "animating" && this.activeLeaf) {
      this.needsRecenterAfter = true;
    }
  }

  notifyFileOpened(file) {
    if (this.phase !== "holding" || !this.activeLeaf) return;
    const path = (file && file.path) || this._getLeafFilePath(this.activeLeaf);
    if (!this.activeExpectedPath || !path || path === this.activeExpectedPath) {
      this.activeFileOpened = true;
      this.activeFileOpenedAt = performance.now();
    }
  }

  _installMethodHook(obj, key, makeWrapper) {
    if (!obj || typeof obj[key] !== "function") return;
    const original = obj[key];
    if (original && original._tnStackWrapped) return;
    const wrapper = makeWrapper(original);
    wrapper._tnStackWrapped = true;
    obj[key] = wrapper;
    this.installedHooks.push({ obj, key, original, wrapper });
  }

  _uninstallHooks() {
    for (let i = this.installedHooks.length - 1; i >= 0; i--) {
      const h = this.installedHooks[i];
      try {
        if (h.obj && h.obj[h.key] === h.wrapper) {
          h.obj[h.key] = h.original;
        }
      } catch (_) {}
    }
    this.installedHooks = [];
    this.hookedObjects = new WeakSet();
  }

  _ensureHooks(sampleLeaf = null) {
    if (!this._isPluginEnabled()) return;
    const ws = this.plugin && this.plugin.app && this.plugin.app.workspace;
    const self = this;

    if (ws && !this.hookedObjects.has(ws)) {
      this.hookedObjects.add(ws);
      this._installMethodHook(ws, "setActiveLeaf", (orig) => {
        return function tnSetActiveLeaf(targetLeaf) {
          let pending = null;
          try {
            pending = self._prepareTabSwitch(targetLeaf);
          } catch (_) {}
          let result;
          try {
            result = orig.apply(this, arguments);
          } catch (err) {
            try {
              if (pending) self._abortPreparedTabSwitch(pending);
            } catch (_) {}
            throw err;
          }
          if (pending) {
            try {
              self._mountPreparedTabSwitch(pending);
            } catch (_) {
              try {
                self._abortPreparedTabSwitch(pending);
              } catch (_) {}
            }
          }
          return result;
        };
      });
    }

    const leaf = sampleLeaf || (this.plugin && this.plugin.getActiveMarkdownLeaf());
    if (!leaf) return;

    const leafProto = Object.getPrototypeOf(leaf);
    if (leafProto && !this.hookedObjects.has(leafProto)) {
      this.hookedObjects.add(leafProto);
      this._installMethodHook(leafProto, "openFile", (orig) => {
        return function tnOpenFile(file) {
          try {
            if (file && file.path) {
              self._beginSameTabTransition(this, file.path);
            }
          } catch (_) {}
          return orig.apply(this, arguments);
        };
      });
      this._installMethodHook(leafProto, "setViewState", (orig) => {
        return function tnSetViewState(viewState) {
          let isSameFileModeSwitch = false;
          try {
            if (viewState && viewState.type === "markdown" && viewState.state) {
              const nextFile =
                typeof viewState.state.file === "string" ? viewState.state.file : "";
              const curPath = self._getLeafFilePath(this);
              const nextMode = viewState.state.mode;
              const curMode =
                this && this.view && typeof this.view.getMode === "function"
                  ? this.view.getMode()
                  : "";
              if (
                nextMode &&
                curMode &&
                nextMode !== curMode &&
                (!nextFile || !curPath || nextFile === curPath)
              ) {
                isSameFileModeSwitch = true;
              } else if (nextFile) {
                self._beginSameTabTransition(this, nextFile);
              }
            }
          } catch (_) {}
          const result = orig.apply(this, arguments);
          if (isSameFileModeSwitch) {
            try {
              if (self.core && typeof self.core.onSameFileModeSwitch === "function") {
                self.core.onSameFileModeSwitch(this, result);
              }
            } catch (_) {}
          }
          return result;
        };
      });
    }

    if (leaf.parent) {
      const tabsProto = Object.getPrototypeOf(leaf.parent);
      if (tabsProto && !this.hookedObjects.has(tabsProto)) {
        this.hookedObjects.add(tabsProto);
        if (typeof tabsProto.selectTab === "function") {
          this._installMethodHook(tabsProto, "selectTab", (orig) => {
            return function tnSelectTab(targetLeaf) {
              let pending = null;
              try {
                pending = self._prepareTabSwitch(targetLeaf);
              } catch (_) {}
              let result;
              try {
                result = orig.apply(this, arguments);
              } catch (err) {
                try {
                  if (pending) self._abortPreparedTabSwitch(pending);
                } catch (_) {}
                throw err;
              }
              if (pending) {
                try {
                  self._mountPreparedTabSwitch(pending);
                } catch (_) {
                  try {
                    self._abortPreparedTabSwitch(pending);
                  } catch (_) {}
                }
              }
              return result;
            };
          });
        }
        if (typeof tabsProto.selectTabIndex === "function") {
          this._installMethodHook(tabsProto, "selectTabIndex", (orig) => {
            return function tnSelectTabIndex(index) {
              let pending = null;
              try {
                const children = this && this.children;
                const targetLeaf = Array.isArray(children) ? children[index] : null;
                pending = self._prepareTabSwitch(targetLeaf);
              } catch (_) {}
              let result;
              try {
                result = orig.apply(this, arguments);
              } catch (err) {
                try {
                  if (pending) self._abortPreparedTabSwitch(pending);
                } catch (_) {}
                throw err;
              }
              if (pending) {
                try {
                  self._mountPreparedTabSwitch(pending);
                } catch (_) {
                  try {
                    self._abortPreparedTabSwitch(pending);
                  } catch (_) {}
                }
              }
              return result;
            };
          });
        }
      }
    }

    if (leaf.history) {
      const histProto = Object.getPrototypeOf(leaf.history);
      if (histProto && !this.hookedObjects.has(histProto)) {
        this.hookedObjects.add(histProto);
        if (typeof histProto.back === "function") {
          this._installMethodHook(histProto, "back", (orig) => {
            return function tnHistoryBack() {
              self._pendingHistory = {
                mode: "pop",
                leaf: this && this.leaf ? this.leaf : null,
                at: performance.now(),
              };
              return orig.apply(this, arguments);
            };
          });
        }
        if (typeof histProto.forward === "function") {
          this._installMethodHook(histProto, "forward", (orig) => {
            return function tnHistoryForward() {
              self._pendingHistory = {
                mode: "push",
                leaf: this && this.leaf ? this.leaf : null,
                at: performance.now(),
              };
              return orig.apply(this, arguments);
            };
          });
        }
        if (typeof histProto.go === "function") {
          this._installMethodHook(histProto, "go", (orig) => {
            return function tnHistoryGo(delta) {
              if (typeof delta === "number" && delta !== 0) {
                self._pendingHistory = {
                  mode: delta < 0 ? "pop" : "push",
                  leaf: this && this.leaf ? this.leaf : null,
                  at: performance.now(),
                };
              }
              return orig.apply(this, arguments);
            };
          });
        }
      }
    }
  }

  _consumeHistoryMode(leaf) {
    const h = this._pendingHistory;
    if (!h) return null;
    if (performance.now() - h.at > 550) {
      this._pendingHistory = null;
      return null;
    }
    if (h.leaf && h.leaf !== leaf) return null;
    this._pendingHistory = null;
    return h.mode;
  }

  _getContentSignature(leaf) {
    const stage = this.core.stages.get(leaf);
    if (!stage || stage.destroyed || !stage.editor) return "";
    const root = stage.isReading
      ? stage.editor.querySelector(".markdown-preview-sizer") || stage.editor
      : stage.editor.querySelector(".cm-content") || stage.editor;
    if (!root) return "";
    const titleEl = stage.editor.querySelector(".inline-title");
    const title = titleEl ? (titleEl.textContent || "").slice(0, 40) : "";
    const body = (root.textContent || "").trim().slice(0, 80);
    return title + "|" + body;
  }

  _resolveStageBox(leaf) {
    const stage = this.core.stages.get(leaf);
    const groupHost = this._getGroupHost(leaf);
    const canvasHost = this._getCanvasHost(leaf);
    if (!groupHost || !canvasHost) return null;
    const groupRect = groupHost.getBoundingClientRect();
    const vcRect = canvasHost.getBoundingClientRect();
    if (groupRect.width < 40 || groupRect.height < 40 || vcRect.width < 40 || vcRect.height < 40) {
      return null;
    }
    const stageLeft = vcRect.left - groupRect.left;
    const stageTop = vcRect.top - groupRect.top;
    const stageWidth = vcRect.width;
    const stageHeight = vcRect.height;

    if (stage && !stage.destroyed && stage.editor && stage.machineLayout) {
      const edRect = stage.editor.getBoundingClientRect();
      if (edRect.width >= 40 && edRect.height >= 40) {
        const layout = stage.machineLayout;
        const sheet = layout.sheet;
        const ox = edRect.left - vcRect.left;
        const oy = edRect.top - vcRect.top;
        const paperLeft = Math.max(0, sheet.x);
        const paperRight = Math.min(layout.width, sheet.x + sheet.width);
        const mh = stage.machineHost;
        const machineSettledVisible = !!(
          layout.machine &&
          mh &&
          mh.desiredVisible &&
          mh.isReady() &&
          !mh.isSliding() &&
          !mh.isTransitioning()
        );
        const textHeight = machineSettledVisible
          ? Math.min(edRect.height, layout.text.height)
          : edRect.height;
        const viewportLeft = ox + paperLeft;
        const viewportTop = oy;
        const viewportWidth = Math.max(40, paperRight - paperLeft);
        const viewportHeight = Math.max(40, edRect.height);
        return {
          groupHost,
          groupRect,
          vcRect,
          viewportRect: {
            left: vcRect.left + viewportLeft,
            top: vcRect.top + viewportTop,
            width: viewportWidth,
            height: viewportHeight,
          },
          stageLeft,
          stageTop,
          stageWidth,
          stageHeight,
          viewportLeft,
          viewportTop,
          viewportWidth,
          viewportHeight,
          paperLeft,
          edWidth: edRect.width,
          edHeight: edRect.height,
          textHeight: Math.max(40, textHeight),
        };
      }
    }

    const body = typeof document !== "undefined" ? document.body : null;
    const lStr = (body && body.style.getPropertyValue("--tn-global-paper-left")) || "";
    const rStr = (body && body.style.getPropertyValue("--tn-global-paper-right")) || "";
    const lPct = parseFloat(lStr);
    const rPct = parseFloat(rStr);
    const paperLeft = Number.isFinite(lPct) ? (vcRect.width * lPct) / 100 : 0;
    const paperRight = Number.isFinite(rPct) ? (vcRect.width * rPct) / 100 : vcRect.width;
    const viewportWidth = Math.max(40, paperRight - paperLeft);
    return {
      groupHost,
      groupRect,
      vcRect,
      viewportRect: {
        left: vcRect.left + paperLeft,
        top: vcRect.top,
        width: viewportWidth,
        height: vcRect.height,
      },
      stageLeft,
      stageTop,
      stageWidth,
      stageHeight,
      viewportLeft: paperLeft,
      viewportTop: 0,
      viewportWidth,
      viewportHeight: vcRect.height,
      paperLeft,
      edWidth: vcRect.width,
      edHeight: vcRect.height,
      textHeight: vcRect.height,
    };
  }

  _captureHeaderFreeze(leaf, groupRect) {
    const hostEl = this._getHostElement(leaf);
    if (!hostEl || !groupRect) return null;
    const headerEl = hostEl.querySelector(":scope > .view-header") || hostEl.querySelector(".view-header");
    if (!headerEl || !headerEl.isConnected) return null;
    const hRect = headerEl.getBoundingClientRect();
    if (hRect.width < 40 || hRect.height < 12) return null;
    try {
      const wrapper = document.createElement("div");
      wrapper.className = "tn-group-header-freeze";
      wrapper.style.left = hRect.left - groupRect.left + "px";
      wrapper.style.top = hRect.top - groupRect.top + "px";
      wrapper.style.width = hRect.width + "px";
      wrapper.style.height = hRect.height + "px";
      const opaqueBg = resolveOpaqueBackground(headerEl);
      if (opaqueBg) {
        wrapper.style.backgroundColor = opaqueBg;
      }
      const leafMirror = document.createElement("div");
      leafMirror.className = hostEl.className;
      if (hostEl.dataset) {
        for (const [k, v] of Object.entries(hostEl.dataset)) {
          leafMirror.dataset[k] = v;
        }
      }
      leafMirror.style.cssText = "width:100%;height:100%;position:relative;margin:0;padding:0;overflow:hidden;pointer-events:none;background:transparent !important;";
      const headerClone = headerEl.cloneNode(true);
      sanitizeCloneTree(headerClone);
      headerClone.style.width = "100%";
      headerClone.style.height = "100%";
      headerClone.style.pointerEvents = "none";
      leafMirror.appendChild(headerClone);
      wrapper.appendChild(leafMirror);
      return wrapper;
    } catch (_) {
      return null;
    }
  }

  _captureCardSnapshot(leaf, { includeHeader = false, refreshLight = true } = {}) {
    const stage = this.core.stages.get(leaf);
    if (!stage || stage.destroyed || !stage.source || !stage.editor) return null;
    const edRect = stage.editor.getBoundingClientRect();
    if (edRect.width < 40 || edRect.height < 40) return null;
    const box = this._resolveStageBox(leaf);
    if (!box) return null;

    if (refreshLight) {
      try {
        stage.renderLight();
      } catch (_) {}
    }

    const leafEl = this._getLeafElement(leaf);
    const hostEl = this._getHostElement(leaf);
    const canvasHost = this._getCanvasHost(leaf);

    // 构建完整祖先链镜像壳并强制透明隔离，既保留 Obsidian 排版变量又杜绝主题底色覆盖羊皮纸
    const ancestorRoot = document.createElement("div");
    ancestorRoot.className =
      ((leafEl && leafEl.className) || "workspace-leaf mod-active") + " tn-stage-ancestor-root";
    ancestorRoot.style.position = "absolute";
    ancestorRoot.style.top = "0px";
    ancestorRoot.style.left = -box.paperLeft + "px";
    ancestorRoot.style.width = box.edWidth + "px";
    ancestorRoot.style.height = box.textHeight + "px";
    ancestorRoot.style.overflow = "hidden";
    ancestorRoot.style.pointerEvents = "none";
    isolateMirrorShell(ancestorRoot);

    const leafContentMirror = document.createElement("div");
    leafContentMirror.className =
      ((hostEl && hostEl.className) || "workspace-leaf-content tn-view-active") + " tn-stage-ancestor-leaf";
    if (hostEl && hostEl.style && hostEl.style.cssText) {
      leafContentMirror.style.cssText = hostEl.style.cssText;
    }
    if (hostEl && hostEl.dataset) {
      for (const [k, v] of Object.entries(hostEl.dataset)) {
        leafContentMirror.dataset[k] = v;
      }
    }
    if (!leafContentMirror.dataset.type) leafContentMirror.dataset.type = "markdown";
    if (!leafContentMirror.dataset.mode) {
      leafContentMirror.dataset.mode = stage.isReading ? "preview" : "source";
    }
    leafContentMirror.style.position = "relative";
    leafContentMirror.style.width = box.edWidth + "px";
    leafContentMirror.style.height = box.textHeight + "px";
    leafContentMirror.style.overflow = "hidden";
    isolateMirrorShell(leafContentMirror);

    const vcMirror = document.createElement("div");
    vcMirror.className =
      ((canvasHost && canvasHost.className) || "view-content") + " tn-stage-ancestor-vc";
    if (canvasHost && canvasHost.style && canvasHost.style.cssText) {
      vcMirror.style.cssText = canvasHost.style.cssText;
    }
    vcMirror.style.position = "relative";
    vcMirror.style.width = box.edWidth + "px";
    vcMirror.style.height = box.textHeight + "px";
    vcMirror.style.overflow = "hidden";
    isolateMirrorShell(vcMirror);

    const shell = document.createElement("div");
    shell.className = stage.source.className;
    shell.classList.remove(
      "tn-page-turning",
      "tn-stack-push-top",
      "tn-stack-pop-under",
      "tn-machine-sliding",
      "tn-paper-extend-bottom",
    );
    shell.classList.add("tn-stage-clone-root");
    shell.style.cssText = stage.source.style.cssText;
    if (stage.source.dataset) {
      for (const [k, v] of Object.entries(stage.source.dataset)) {
        shell.dataset[k] = v;
      }
    }
    shell.style.position = "absolute";
    shell.style.top = "0px";
    shell.style.left = "0px";
    shell.style.width = box.edWidth + "px";
    shell.style.height = box.textHeight + "px";
    shell.style.overflow = "hidden";
    shell.style.pointerEvents = "none";
    shell.style.clipPath = "none";

    let scrollTarget = null;
    let scrollPaddingMeta = null;
    let savedScrollTop = 0;
    let savedScrollLeft = 0;

    try {
      if (!stage.isReading) {
        const scroller =
          stage.scrollDOM || stage.editor.querySelector(".cm-scroller");
        if (scroller) {
          savedScrollTop = scroller.scrollTop || 0;
          savedScrollLeft = scroller.scrollLeft || 0;
          const editorClone = stage.editor.cloneNode(false);
          editorClone.style.width = box.edWidth + "px";
          editorClone.style.height = box.edHeight + "px";
          freezeComputedPadding(stage.editor, editorClone);
          const scrollerClone = scroller.cloneNode(true);
          scrollerClone.style.setProperty("overflow", "hidden", "important");
          scrollerClone.style.setProperty("scrollbar-gutter", "auto", "important");
          scrollerClone.style.setProperty("scrollbar-width", "none", "important");
          scrollerClone.style.height = box.edHeight + "px";
          scrollPaddingMeta = freezeComputedPadding(scroller, scrollerClone, {
            compensateScrollbar: true,
          });
          const srcCmSizer = scroller.querySelector(".cm-sizer");
          const cloneCmSizer = scrollerClone.querySelector(".cm-sizer");
          if (srcCmSizer && cloneCmSizer) {
            freezeComputedPadding(srcCmSizer, cloneCmSizer);
          }
          sanitizeCloneTree(scrollerClone);
          editorClone.appendChild(scrollerClone);
          shell.appendChild(editorClone);
          scrollTarget = scrollerClone;
        }
      } else {
        const previewView = stage.editor;
        savedScrollTop = previewView.scrollTop || 0;
        savedScrollLeft = previewView.scrollLeft || 0;
        const sizer = previewView.querySelector(".markdown-preview-sizer");
        const totalNodes = sizer ? sizer.getElementsByTagName("*").length : 0;
        if (sizer && totalNodes <= MAX_CLONE_NODES) {
          const viewClone = previewView.cloneNode(true);
          viewClone.style.width = box.edWidth + "px";
          viewClone.style.height = box.edHeight + "px";
          viewClone.style.setProperty("overflow", "hidden", "important");
          viewClone.style.setProperty("scrollbar-gutter", "auto", "important");
          viewClone.style.setProperty("scrollbar-width", "none", "important");
          scrollPaddingMeta = freezeComputedPadding(previewView, viewClone, {
            compensateScrollbar: true,
          });
          const clonePreviewSizer = viewClone.querySelector(".markdown-preview-sizer");
          if (clonePreviewSizer) {
            freezeComputedPadding(sizer, clonePreviewSizer);
          }
          sanitizeCloneTree(viewClone);
          shell.appendChild(viewClone);
          scrollTarget = viewClone;
        } else if (sizer) {
          const viewClone = previewView.cloneNode(false);
          viewClone.style.width = box.edWidth + "px";
          viewClone.style.height = box.edHeight + "px";
          viewClone.style.setProperty("overflow", "hidden", "important");
          viewClone.style.setProperty("scrollbar-gutter", "auto", "important");
          viewClone.style.setProperty("scrollbar-width", "none", "important");
          scrollPaddingMeta = freezeComputedPadding(previewView, viewClone, {
            compensateScrollbar: true,
          });
          const sizerClone = sizer.cloneNode(false);
          freezeComputedPadding(sizer, sizerClone);
          // 锁死总高度，防止超长阅读页精简克隆后 scrollHeight 缩水导致 scrollTop 恢复被截断
          sizerClone.style.minHeight = Math.max(box.edHeight, sizer.scrollHeight || 0) + "px";
          const sizerRect = sizer.getBoundingClientRect();
          const sizerPadTop = parseFloat(getComputedStyle(sizer).paddingTop) || 0;
          let spacerAdded = false;
          const children = sizer.children;
          for (let i = 0; i < children.length; i++) {
            const child = children[i];
            if (child.classList && child.classList.contains("markdown-preview-pusher")) continue;
            const cr = child.getBoundingClientRect();
            if (cr.bottom < edRect.top - 220) continue;
            if (cr.top > edRect.bottom + 220) {
              if (spacerAdded) break;
              continue;
            }
            if (!spacerAdded) {
              const firstMarginTop = parseFloat(getComputedStyle(child).marginTop) || 0;
              const topOffset = Math.max(
                0,
                Math.round(cr.top - sizerRect.top - sizerPadTop - firstMarginTop),
              );
              if (topOffset > 0) {
                const spacer = document.createElement("div");
                spacer.style.height = topOffset + "px";
                spacer.style.pointerEvents = "none";
                sizerClone.appendChild(spacer);
              }
              spacerAdded = true;
            }
            const childClone = child.cloneNode(true);
            sanitizeCloneTree(childClone);
            sizerClone.appendChild(childClone);
          }
          viewClone.appendChild(sizerClone);
          shell.appendChild(viewClone);
          scrollTarget = viewClone;
        }
      }
    } catch (_) {
      return null;
    }

    vcMirror.appendChild(shell);
    leafContentMirror.appendChild(vcMirror);
    ancestorRoot.appendChild(leafContentMirror);

    // 采集纸面纹理（multiply）、灯光光晕（screen）、顶部进纸背景及左右书房侧翼快照
    const paperOverlay = copyCanvasSnapshot(stage.paperCanvas, box.viewportRect, {
      className: "tn-stage-paper-overlay",
      requirePixels: true,
    });
    const lightOverlay = copyCanvasSnapshot(stage.lightCanvas, box.viewportRect, {
      className: "tn-stage-light-overlay",
      requirePixels: false,
    });
    const paperTop =
      !stage.isReading && stage.paperBackdrop && Number.isFinite(stage.paperBackdrop.paperTop)
        ? Math.max(0, stage.paperBackdrop.paperTop)
        : 0;
    const hasBackdrop = !!(
      !stage.isReading &&
      stage.paperBackdrop &&
      stage.paperBackdrop.visible &&
      paperTop > 0.5
    );
    const backdropOverlay = hasBackdrop
      ? copyCanvasSnapshot(stage.backdropCanvas, box.viewportRect, {
          className: "tn-stage-backdrop-overlay",
          requirePixels: false,
        })
      : null;
    const snapLayout = stage.machineLayout;
    const snapMh = stage.machineHost;
    const snapMachineSettled = !!(
      snapLayout &&
      snapLayout.machine &&
      snapMh &&
      snapMh.desiredVisible &&
      snapMh.isReady() &&
      !snapMh.isSliding() &&
      !snapMh.isTransitioning()
    );
    const hasFullBottomPaper = !snapMachineSettled;
    const sheetBottomPx =
      snapLayout && snapLayout.sheet
        ? Math.min(box.viewportHeight, Math.max(0, snapLayout.sheet.y + snapLayout.sheet.height))
        : box.viewportHeight;
    const wingsEl = canvasHost ? canvasHost.querySelector(".tn-wings-layer") : null;
    const wingsSnapshot = cloneWingsSnapshot(wingsEl, box.vcRect);

    let paperBg = "";
    let roomBg = "";
    try {
      const srcCs = getComputedStyle(stage.source);
      const rawPaper = (srcCs.getPropertyValue("--tn-paper") || "").trim();
      const shadedPaper = (srcCs.getPropertyValue("--tn-paper-shaded") || "").trim();
      paperBg = paperOverlay ? rawPaper : shadedPaper || rawPaper;
      // 优先采样活页 .view-content 的真实不透明底色，杜绝浅色主题下切页左右边框闪黑（回退 --tn-room）
      const liveStageBg = resolveOpaqueBackground(canvasHost);
      roomBg = liveStageBg || (srcCs.getPropertyValue("--tn-room") || "").trim();
    } catch (_) {}

    const card = document.createElement("div");
    card.className = "tn-stage-card";
    if (paperBg) card.style.backgroundColor = paperBg;
    card.appendChild(ancestorRoot);
    if (backdropOverlay) {
      card.appendChild(backdropOverlay);
    }

    const headerFreeze = includeHeader ? this._captureHeaderFreeze(leaf, box.groupRect) : null;

    return {
      card,
      ancestorRoot,
      scrollTarget,
      scrollPaddingMeta,
      scrollTop: savedScrollTop,
      scrollLeft: savedScrollLeft,
      paperOverlay,
      lightOverlay,
      wingsSnapshot,
      headerFreeze,
      paperBg,
      roomBg,
      box,
      paperTop,
      hasBackdrop,
      hasFullBottomPaper,
      sheetBottomPx,
    };
  }

  _restoreSnapshotScroll(snapshot) {
    if (!snapshot || !snapshot.scrollTarget) return;
    try {
      const st = snapshot.scrollTarget;
      if (snapshot.scrollPaddingMeta && snapshot.scrollPaddingMeta.boxSizing === "border-box") {
        const { rawPadRight, srcScrollbarW } = snapshot.scrollPaddingMeta;
        const cloneScrollbarW = Math.max(0, (st.offsetWidth || 0) - (st.clientWidth || 0));
        const compensation = Math.max(0, srcScrollbarW - cloneScrollbarW);
        st.style.setProperty("padding-right", rawPadRight + compensation + "px", "important");
      }
      st.scrollTop = snapshot.scrollTop;
      st.scrollLeft = snapshot.scrollLeft;
    } catch (_) {}
  }

  _buildStageContainer(fromSnapshot) {
    const box = fromSnapshot && fromSnapshot.box;
    if (!box || !box.groupHost) return null;

    const stageEl = document.createElement("div");
    stageEl.className = "tn-group-transition-stage";
    stageEl.style.left = box.stageLeft + "px";
    stageEl.style.top = box.stageTop + "px";
    stageEl.style.width = box.stageWidth + "px";
    stageEl.style.height = box.stageHeight + "px";
    if (fromSnapshot.roomBg) {
      stageEl.style.backgroundColor = fromSnapshot.roomBg;
    }

    if (fromSnapshot.wingsSnapshot) {
      stageEl.appendChild(fromSnapshot.wingsSnapshot);
    }

    const viewportEl = document.createElement("div");
    viewportEl.className = "tn-stage-viewport";
    viewportEl.style.left = box.viewportLeft + "px";
    viewportEl.style.top = box.viewportTop + "px";
    viewportEl.style.width = box.viewportWidth + "px";
    viewportEl.style.height = box.viewportHeight + "px";

    fromSnapshot.card.classList.remove("is-isolated");
    fromSnapshot.card.classList.add("is-from");
    viewportEl.appendChild(fromSnapshot.card);

    const veilEl = document.createElement("div");
    veilEl.className = "tn-stage-veil";

    const shadowEl = document.createElement("div");
    shadowEl.className = "tn-stage-edge-shadow";

    viewportEl.append(veilEl, shadowEl);
    // 直接挂载于 .tn-stage-viewport，避免中间定位层创建层叠上下文阻断 multiply/screen 混合模式
    if (fromSnapshot.paperOverlay) {
      viewportEl.appendChild(fromSnapshot.paperOverlay);
    }
    if (fromSnapshot.lightOverlay) {
      viewportEl.appendChild(fromSnapshot.lightOverlay);
    }
    stageEl.appendChild(viewportEl);

    return {
      groupHost: box.groupHost,
      stageEl,
      viewportEl,
      veilEl,
      shadowEl,
      paperOverlay: fromSnapshot.paperOverlay || null,
      lightOverlay: fromSnapshot.lightOverlay || null,
      box,
    };
  }

  _reuseOrCaptureSnapshot(sourceLeaf, { includeHeader = false } = {}) {
    if (this.phase === "holding" && this.activeSnapshot) {
      const reused = this.activeSnapshot;
      if (reused.card && reused.card.parentNode) reused.card.remove();
      if (reused.wingsSnapshot && reused.wingsSnapshot.parentNode) reused.wingsSnapshot.remove();
      if (reused.paperOverlay && reused.paperOverlay.parentNode) reused.paperOverlay.remove();
      if (reused.lightOverlay && reused.lightOverlay.parentNode) reused.lightOverlay.remove();
      if (reused.headerFreeze && reused.headerFreeze.parentNode) reused.headerFreeze.remove();
      this.activeSnapshot = null;
      this._clearActiveVisuals({ triggerDeferredRecenter: false, silentCoordinator: true });
      return reused;
    }
    if (this.phase === "animating") {
      this._clearActiveVisuals({ triggerDeferredRecenter: false, silentCoordinator: true });
      const snap = this._captureCardSnapshot(sourceLeaf, { includeHeader });
      if (!snap) {
        this._syncCoordinatorPhase("idle", { settled: false });
      }
      return snap;
    }
    return this._captureCardSnapshot(sourceLeaf, { includeHeader });
  }

  _abortPreparedTabSwitch(pending) {
    if (pending && this._pendingCapture === pending) {
      this._pendingCapture = null;
    }
    if (this.phase === "idle") {
      this._syncCoordinatorPhase("idle", {
        leaf: pending && pending.toLeaf,
        group: pending && pending.toLeaf && pending.toLeaf.parent,
        settled: false,
      });
    }
  }

  _prepareTabSwitch(targetLeaf) {
    if (!this.initialized || !this._isEnabled()) return null;
    if (!targetLeaf || !this._isMarkdownRootLeaf(targetLeaf)) return null;
    const fromLeaf = this.lastLeaf;
    if (!fromLeaf || targetLeaf === fromLeaf) return null;
    if (!fromLeaf.parent || targetLeaf.parent !== fromLeaf.parent) return null;
    if (this.activeLeaf === targetLeaf && this.phase !== "idle") return null;
    if (
      this._pendingCapture &&
      this._pendingCapture.toLeaf === targetLeaf &&
      performance.now() - this._pendingCapture.at < 120
    ) {
      return null;
    }

    const isColdBefore = this._isColdLeaf(targetLeaf);
    const fromIndex = this._getLeafTabIndex(fromLeaf);
    const toIndex = this._getLeafTabIndex(targetLeaf);
    const mode = fromIndex >= 0 && toIndex >= 0 && toIndex < fromIndex ? "pop" : "push";

    const snapshot = this._reuseOrCaptureSnapshot(fromLeaf, {
      includeHeader: isColdBefore,
    });
    if (!snapshot) return null;

    const pending = {
      fromLeaf,
      toLeaf: targetLeaf,
      mode,
      isCold: isColdBefore,
      snapshot,
      at: performance.now(),
    };
    this._pendingCapture = pending;
    // 在 orig.apply 同步触发 active-leaf-change -> refreshViews() 前即锁定 page-holding
    this._syncCoordinatorPhase("page-holding", {
      leaf: targetLeaf,
      group: targetLeaf && targetLeaf.parent,
      kind: "tab",
      mode,
      expectedPath: this._getLeafFilePath(targetLeaf),
    });
    return pending;
  }

  _mountPreparedTabSwitch(pending) {
    if (!pending || this._pendingCapture !== pending) return;
    this._pendingCapture = null;
    const isCold = !!(pending.isCold || this._isColdLeaf(pending.toLeaf));
    const targetPath = this._getLeafFilePath(pending.toLeaf);
    if (targetPath) this._getOrCreateStack(pending.toLeaf, targetPath);
    const started = this._startHold(pending.toLeaf, pending.mode, pending.snapshot, {
      kind: "tab",
      isCold,
      expectedFilePath: targetPath,
      oldContentSig: "",
    });
    if (!started && this.phase === "idle") {
      this._syncCoordinatorPhase("idle", {
        leaf: pending.toLeaf,
        group: pending.toLeaf && pending.toLeaf.parent,
        settled: false,
      });
    }
  }

  _beginSameTabTransition(leaf, nextPath) {
    if (!this.initialized || !this._isEnabled()) return;
    if (!leaf || !nextPath) return;
    if (!this._isVisibleMarkdownRootLeaf(leaf)) return;

    const curPath =
      this.phase === "holding" && this.activeLeaf === leaf && this.activeExpectedPath
        ? this.activeExpectedPath
        : this._getLeafFilePath(leaf);
    if (!curPath || nextPath === curPath) return;

    const now = performance.now();
    if (
      this._lastSameTabCapture &&
      this._lastSameTabCapture.leaf === leaf &&
      this._lastSameTabCapture.path === nextPath &&
      now - this._lastSameTabCapture.at < 220
    ) {
      return;
    }
    this._lastSameTabCapture = { leaf, path: nextPath, at: now };

    const historyMode = this._consumeHistoryMode(leaf);
    const { mode, rollback } = this._resolveSameTabMode(leaf, curPath, nextPath, historyMode);
    const oldContentSig = this._getContentSignature(leaf);

    const snapshot = this._reuseOrCaptureSnapshot(leaf, { includeHeader: false });
    if (!snapshot) {
      this.leafStacks.set(leaf, rollback);
      return;
    }

    this._startHold(leaf, mode, snapshot, {
      kind: "same-tab",
      isCold: false,
      expectedFilePath: nextPath,
      oldContentSig,
      stackRollback: rollback,
    });
  }

  _areVisibleImagesReady(target) {
    if (!target || typeof target.querySelectorAll !== "function") return true;
    const imgs = target.querySelectorAll("img");
    if (!imgs || imgs.length === 0) return true;
    const vh = (typeof window !== "undefined" && window.innerHeight) || 900;
    const limit = Math.min(imgs.length, 8);
    for (let i = 0; i < limit; i++) {
      const img = imgs[i];
      if (!img) continue;
      const rect = img.getBoundingClientRect();
      if (rect.top > vh + 120) continue;
      if (!img.complete) return false;
    }
    return true;
  }

  _pollColdVisibleImagesDecoded(target, animScope, decodeTracker, now) {
    if (!target || typeof target.querySelectorAll !== "function") return true;
    const imgs = target.querySelectorAll("img");
    if (!imgs || imgs.length === 0) return true;
    const vh = (typeof window !== "undefined" && window.innerHeight) || 900;
    const limit = Math.min(imgs.length, 8);
    let allReady = true;
    for (let i = 0; i < limit; i++) {
      const img = imgs[i];
      if (!img) continue;
      const rect = img.getBoundingClientRect();
      if (rect.top > vh + 180) continue;
      if (decodeTracker.done.has(img)) continue;
      if (img.complete && img.naturalWidth === 0) {
        decodeTracker.done.add(img);
        continue;
      }
      allReady = false;
      if (!decodeTracker.startedAt) decodeTracker.startedAt = now;
      if (!decodeTracker.pending.has(img)) {
        decodeTracker.pending.add(img);
        const markDone = () => {
          decodeTracker.done.add(img);
        };
        if (typeof img.decode === "function") {
          try {
            img.decode().then(markDone, markDone);
          } catch (_) {
            markDone();
          }
        } else if (img.complete) {
          markDone();
        } else {
          animScope.listen(img, "load", markDone, { once: true });
          animScope.listen(img, "error", markDone, { once: true });
        }
      }
    }
    if (allReady) return true;
    return !!(decodeTracker.startedAt && now - decodeTracker.startedAt >= COLD_IMAGE_DECODE_CAP_MS);
  }

  _clearHeaderFreeze() {
    if (this.activeHeaderFreezeEl) {
      this.activeHeaderFreezeEl.remove();
      this.activeHeaderFreezeEl = null;
    }
  }

  _clearActiveVisuals({ triggerDeferredRecenter = false, rollbackStack = false, silentCoordinator = false } = {}) {
    if (this.animScope) {
      this.animScope.dispose();
      this.animScope = null;
    }
    for (const anim of this.activeAnims) {
      try {
        anim.onfinish = null;
        anim.oncancel = null;
        anim.cancel();
      } catch (_) {}
    }
    this.activeAnims = [];
    if (this.activeStageEl) {
      this.activeStageEl.remove();
      this.activeStageEl = null;
    }
    this._clearHeaderFreeze();
    this.activeGroupHost = null;
    const finishedLeaf = this.activeLeaf;
    if (rollbackStack && finishedLeaf && Array.isArray(this.activeStackRollback)) {
      this.leafStacks.set(finishedLeaf, this.activeStackRollback);
    }
    const shouldRecenter = triggerDeferredRecenter && this.needsRecenterAfter;
    this.phase = "idle";
    this.activeLeaf = null;
    this.activeKind = "";
    this.activeExpectedPath = "";
    this.activeFileOpened = false;
    this.activeFileOpenedAt = 0;
    this.activeStackRollback = null;
    this.activeSnapshot = null;
    this.needsRecenterAfter = false;
    if (!silentCoordinator) {
      this._syncCoordinatorPhase("idle", {
        leaf: finishedLeaf,
        group: finishedLeaf && finishedLeaf.parent,
        settled: !!triggerDeferredRecenter,
      });
    }
    if (triggerDeferredRecenter && finishedLeaf) {
      const stage = this.core.stages.get(finishedLeaf);
      if (stage && !stage.destroyed && stage.active) {
        try {
          stage.renderLight();
        } catch (_) {}
      }
    }
    if (shouldRecenter && this.plugin && this.plugin.settings && this.plugin.settings.enabled) {
      this.plugin.scheduleCursorSync(true);
    }
  }

  cancel() {
    const hadPending = !!this._pendingCapture;
    this._pendingCapture = null;
    if (
      !hadPending &&
      this.phase === "idle" &&
      !this.activeStageEl &&
      !this.activeHeaderFreezeEl &&
      !this.activeAnims.length &&
      !this.animScope
    ) {
      return;
    }
    this._clearActiveVisuals({ triggerDeferredRecenter: false });
  }

  reset() {
    this.cancel();
    this._uninstallHooks();
    this._pendingHistory = null;
    this._lastSameTabCapture = null;
    this.leafStacks = new WeakMap();
    if (typeof document !== "undefined") {
      document
        .querySelectorAll(".tn-group-transition-stage, .tn-group-header-freeze")
        .forEach((el) => el.remove());
    }
    this.initialized = false;
    this.lastLeaf = null;
    this.lastFilePath = "";
    this.lastTabIndex = -1;
  }

  _startHold(leaf, mode, snapshot, opts = {}) {
    const isSameTab = opts.kind === "same-tab";
    const isCold = !!opts.isCold;
    const built = this._buildStageContainer(snapshot);
    if (!built || !built.groupHost || !built.groupHost.isConnected) return false;

    this._clearActiveVisuals({ triggerDeferredRecenter: false, silentCoordinator: true });

    const animScope = new LifecycleScope("PageDualStageAnim");
    this.animScope = animScope;
    this.phase = "holding";
    this.activeLeaf = leaf;
    this.activeKind = opts.kind || "tab";
    this.activeExpectedPath = opts.expectedFilePath || "";
    this.activeFileOpened = false;
    this.activeFileOpenedAt = 0;
    this.activeStackRollback = opts.stackRollback || null;
    this.activeMode = mode;
    this.activeGroupHost = built.groupHost;
    this.activeStageEl = built.stageEl;
    this.activeSnapshot = snapshot;
    this._syncCoordinatorPhase("page-holding", {
      leaf,
      group: leaf && leaf.parent,
      kind: this.activeKind,
      mode,
      expectedPath: this.activeExpectedPath,
    });

    try {
      const hostPos = getComputedStyle(built.groupHost).position;
      if (!hostPos || hostPos === "static") built.groupHost.style.position = "relative";
    } catch (_) {}
    built.groupHost.appendChild(built.stageEl);
    if (isCold && snapshot.headerFreeze) {
      built.groupHost.appendChild(snapshot.headerFreeze);
      this.activeHeaderFreezeEl = snapshot.headerFreeze;
    }
    this._restoreSnapshotScroll(snapshot);

    const startedAt = performance.now();
    const minWaitMs = isCold
      ? MIN_WAIT_COLD_TAB_MS
      : isSameTab
        ? MIN_WAIT_SAME_TAB_MS
        : MIN_WAIT_WARM_TAB_MS;
    const maxWaitMs = isCold
      ? MAX_WAIT_COLD_TAB_MS
      : isSameTab
        ? MAX_WAIT_SAME_TAB_MS
        : MAX_WAIT_WARM_TAB_MS;
    const expectedPath = opts.expectedFilePath || "";
    const oldSig = opts.oldContentSig || "";
    let prevHeight = -1;
    let prevScrollTop = -1;
    let stableFrames = 0;
    let prevRafAt = startedAt;
    let coldAllReadyAt = 0;
    let coldQuietFrames = 0;
    let coldFileMountedAt = 0;
    const coldDecodeTracker = {
      done: new WeakSet(),
      pending: new WeakSet(),
      startedAt: 0,
    };

    const finishOrReveal = (timedOut) => {
      if (this.animScope !== animScope || this.phase !== "holding") return;
      if (timedOut && isSameTab && expectedPath) {
        const actualPath = this._getLeafFilePath(leaf);
        if (actualPath && actualPath !== expectedPath) {
          this._clearActiveVisuals({ triggerDeferredRecenter: false, rollbackStack: true });
          return;
        }
      }
      this._startDualCardSlide(animScope, leaf, mode, built, {
        isCold,
        holdElapsedMs: Math.max(0, performance.now() - startedAt),
      });
    };

    const pollReady = () => {
      if (this.animScope !== animScope || this.phase !== "holding") return;
      const now = performance.now();
      const frameDelta = now - prevRafAt;
      prevRafAt = now;
      const elapsed = now - startedAt;
      const stage = this.core.stages.get(leaf);
      const stageReady = !!(
        stage &&
        !stage.destroyed &&
        stage.active &&
        stage.editor &&
        stage.editor.isConnected &&
        stage.canvasHost &&
        stage.canvasHost.isConnected
      );

      let contentReady = false;
      let paperLightReady = true;
      if (stageReady) {
        if (stage.paperLight && stage.paperLight.state !== "failed") {
          if (!stage.paperLight.hasRendered && stage.paperLight.state === "ready") {
            try {
              stage.renderLight();
            } catch (_) {}
          }
          paperLightReady = !!stage.paperLight.hasRendered;
        }

        const measureEl = stage.isReading
          ? stage.editor.querySelector(".markdown-preview-sizer") || stage.editor
          : stage.scrollDOM || stage.editor;
        const scrollEl = stage.isReading
          ? stage.editor
          : stage.scrollDOM || stage.editor;

        if (isCold) {
          const hasRealFile = !!(leaf && leaf.view && leaf.view.file && leaf.view.file.path);
          if (hasRealFile && !coldFileMountedAt) coldFileMountedAt = now;
          const sourceState = this._sourceHasBodyContent(leaf);
          const substantive =
            this._hasSubstantiveViewportContent(stage, leaf, expectedPath) ||
            (sourceState === null &&
              coldFileMountedAt > 0 &&
              now - coldFileMountedAt >= COLD_EMPTY_NOTE_FALLBACK_MS);
          if (substantive && measureEl) {
            const h = measureEl.scrollHeight || 0;
            const st = scrollEl ? scrollEl.scrollTop || 0 : 0;
            if (
              prevHeight >= 0 &&
              Math.abs(h - prevHeight) <= 2 &&
              prevScrollTop >= 0 &&
              Math.abs(st - prevScrollTop) <= 2
            ) {
              stableFrames += 1;
            } else {
              stableFrames = 0;
            }
            prevHeight = h;
            prevScrollTop = st;
            const imagesDecoded = this._pollColdVisibleImagesDecoded(
              measureEl,
              animScope,
              coldDecodeTracker,
              now,
            );
            if (stableFrames >= 1 && imagesDecoded) {
              contentReady = true;
            }
          } else {
            stableFrames = 0;
            prevHeight = -1;
            prevScrollTop = -1;
          }
        } else {
          const actualPath = this._getLeafFilePath(leaf);
          const pathOk = !expectedPath || actualPath === expectedPath;
          const fileSignalReady = isSameTab
            ? this.activeFileOpened ||
              (pathOk && (elapsed >= 110 || (oldSig && this._getContentSignature(leaf) !== oldSig)))
            : pathOk;
          const substantive =
            fileSignalReady &&
            this._hasSubstantiveViewportContent(stage, leaf, expectedPath);
          if (substantive && measureEl) {
            const h = measureEl.scrollHeight || 0;
            const st = scrollEl ? scrollEl.scrollTop || 0 : 0;
            if (
              prevHeight >= 0 &&
              Math.abs(h - prevHeight) <= 2 &&
              prevScrollTop >= 0 &&
              Math.abs(st - prevScrollTop) <= 2
            ) {
              stableFrames += 1;
            } else {
              stableFrames = 0;
            }
            prevHeight = h;
            prevScrollTop = st;
            const sinceSignal = this.activeFileOpenedAt ? now - this.activeFileOpenedAt : elapsed;
            const imagesOk = sinceSignal >= IMAGE_WAIT_CAP_MS || this._areVisibleImagesReady(measureEl);
            const settled =
              isSameTab && this.activeFileOpened
                ? (stableFrames >= 1 || sinceSignal >= 36) && imagesOk
                : stableFrames >= 1 && imagesOk;
            if (settled) {
              contentReady = true;
            }
          } else {
            stableFrames = 0;
            prevHeight = -1;
            prevScrollTop = -1;
          }
        }
      }

      if (elapsed >= maxWaitMs) {
        finishOrReveal(true);
        return;
      }

      if (isCold) {
        if (elapsed >= minWaitMs && stageReady && paperLightReady && contentReady) {
          if (!coldAllReadyAt) {
            coldAllReadyAt = now;
            coldQuietFrames = 0;
          } else if (now - coldAllReadyAt >= COLD_SETTLE_DELAY_MS) {
            if (frameDelta <= COLD_QUIET_FRAME_MAX_MS) {
              coldQuietFrames += 1;
            } else {
              coldQuietFrames = 0;
            }
            if (coldQuietFrames >= COLD_QUIET_FRAMES_REQUIRED) {
              finishOrReveal(false);
              return;
            }
          }
        } else {
          coldAllReadyAt = 0;
          coldQuietFrames = 0;
        }
      } else if (elapsed >= minWaitMs && stageReady && paperLightReady && contentReady) {
        finishOrReveal(false);
        return;
      }

      animScope.raf(pollReady);
    };

    animScope.timeout(() => {
      finishOrReveal(true);
    }, maxWaitMs + 50);

    animScope.raf(pollReady);
    return true;
  }

  _startDualCardSlide(animScope, leaf, mode, built, slideMeta = {}) {
    if (this.animScope !== animScope) return;
    const stage = this.core.stages.get(leaf);
    if (
      !stage ||
      stage.destroyed ||
      !stage.source ||
      !stage.editor ||
      !stage.canvasHost ||
      !stage.canvasHost.isConnected
    ) {
      this._clearActiveVisuals({ triggerDeferredRecenter: false });
      return;
    }

    if (stage.feel && typeof stage.feel.cancelSmoothScroll === "function") {
      stage.feel.cancelSmoothScroll(0);
    }

    // 先切入 page-animating（通知编辑->阅读同步降下共享机身，并允许目标页在 z-index:20 幕后渲染一帧完整光照与纸顶背景）
    this.phase = "animating";
    this._syncCoordinatorPhase("page-animating", {
      leaf,
      group: leaf && leaf.parent,
      kind: this.activeKind,
      mode,
      expectedPath: this.activeExpectedPath,
    });

    try {
      if (typeof stage.syncPaperFeedMetrics === "function") stage.syncPaperFeedMetrics();
      if (typeof stage.ensureMachineResources === "function") {
        stage.ensureMachineResources({ invalidateMetrics: true });
      }
      stage.renderLight();
    } catch (_) {}

    // 从已 100% 落定、零 transform 侵入的目标页抓取静态新卡（toCard）
    const toSnapshot = this._captureCardSnapshot(leaf, {
      includeHeader: false,
      refreshLight: false,
    });
    if (!toSnapshot || !toSnapshot.card) {
      this._clearActiveVisuals({ triggerDeferredRecenter: true });
      return;
    }

    // 顶栏已水合完毕，安全撤除冷启动顶栏冻结层
    this._clearHeaderFreeze();

    const fromSnapshot = this.activeSnapshot;
    const liveBox = toSnapshot.box || built.box;
    built.stageEl.style.left = liveBox.stageLeft + "px";
    built.stageEl.style.top = liveBox.stageTop + "px";
    built.stageEl.style.width = liveBox.stageWidth + "px";
    built.stageEl.style.height = liveBox.stageHeight + "px";
    if (toSnapshot.roomBg) {
      built.stageEl.style.backgroundColor = toSnapshot.roomBg;
    }
    if (!fromSnapshot.wingsSnapshot && toSnapshot.wingsSnapshot) {
      built.stageEl.insertBefore(toSnapshot.wingsSnapshot, built.viewportEl);
    }
    built.viewportEl.style.left = liveBox.viewportLeft + "px";
    built.viewportEl.style.top = liveBox.viewportTop + "px";
    built.viewportEl.style.width = liveBox.viewportWidth + "px";
    built.viewportEl.style.height = liveBox.viewportHeight + "px";

    const fromCard = fromSnapshot.card;
    const toCard = toSnapshot.card;
    toCard.classList.add("is-to");

    const paperW = Math.max(80, Math.round(liveBox.viewportWidth));
    const parallaxPx = Math.round(paperW * PARALLAX_RATIO);
    const durationMs = this._resolveAdaptiveDuration(slideMeta);
    const soundDelayMs = Number.isFinite(PT.soundDelayMs) ? PT.soundDelayMs : 30;

    // 将新卡置入独立舞台并同步恢复目标滚动位置
    built.viewportEl.insertBefore(toCard, built.veilEl);
    this._restoreSnapshotScroll(toSnapshot);

    // 开滑瞬间原位切换目标纸纹/光晕画布，保证灯光静止且无双 multiply 交叉亮度漂移
    const opts = {
      duration: durationMs,
      easing: EASE_SLOW_FAST_SLOW,
      fill: "both",
    };
    const fromPaperTop = Number.isFinite(fromSnapshot.paperTop) ? fromSnapshot.paperTop : 0;
    const toPaperTop = Number.isFinite(toSnapshot.paperTop) ? toSnapshot.paperTop : 0;
    const usePerCardLighting =
      Math.abs(fromPaperTop - toPaperTop) > 1.5 ||
      !!fromSnapshot.hasBackdrop !== !!toSnapshot.hasBackdrop ||
      !!fromSnapshot.hasFullBottomPaper !== !!toSnapshot.hasFullBottomPaper ||
      (fromSnapshot.paperBg && toSnapshot.paperBg && fromSnapshot.paperBg !== toSnapshot.paperBg);

    if (usePerCardLighting) {
      if (built.paperOverlay && built.paperOverlay.parentNode) {
        built.paperOverlay.remove();
      }
      if (built.lightOverlay && built.lightOverlay.parentNode) {
        built.lightOverlay.remove();
      }
      built.paperOverlay = null;
      built.lightOverlay = null;

      fromCard.classList.add("is-isolated");
      toCard.classList.add("is-isolated");

      if (fromSnapshot.paperOverlay) {
        if (!fromSnapshot.hasFullBottomPaper && toSnapshot.hasFullBottomPaper) {
          extendOverlayBottom(
            fromSnapshot.paperOverlay,
            fromSnapshot.sheetBottomPx,
            fromSnapshot.box && fromSnapshot.box.viewportHeight,
            fromPaperTop,
          );
        }
        fromCard.appendChild(fromSnapshot.paperOverlay);
      }
      if (fromSnapshot.lightOverlay) {
        fromCard.appendChild(fromSnapshot.lightOverlay);
      }
      if (toSnapshot.paperOverlay) {
        toCard.appendChild(toSnapshot.paperOverlay);
      }
      if (toSnapshot.lightOverlay) {
        toCard.appendChild(toSnapshot.lightOverlay);
      }
    } else {
      if (toSnapshot.paperOverlay) {
        if (built.paperOverlay && built.paperOverlay.parentNode) {
          built.paperOverlay.remove();
        }
        built.viewportEl.appendChild(toSnapshot.paperOverlay);
        built.paperOverlay = toSnapshot.paperOverlay;
      }
      if (toSnapshot.lightOverlay) {
        if (built.lightOverlay && built.lightOverlay.parentNode) {
          built.lightOverlay.remove();
        }
        built.viewportEl.appendChild(toSnapshot.lightOverlay);
        built.lightOverlay = toSnapshot.lightOverlay;
      }
    }

    let leadAnim = null;

    if (mode === "push") {
      fromCard.style.zIndex = "1";
      built.veilEl.style.zIndex = "2";
      toCard.style.zIndex = "3";
      built.shadowEl.style.zIndex = "4";
      fromCard.classList.remove("is-elevated");
      toCard.classList.add("is-elevated");
      built.veilEl.style.display = "block";
      built.shadowEl.style.display = "block";

      leadAnim = toCard.animate(
        [
          { transform: "translate3d(" + paperW + "px, 0, 0)" },
          { transform: "translate3d(0, 0, 0)" },
        ],
        opts,
      );
      const underCardAnim = fromCard.animate(
        [
          { transform: "translate3d(0, 0, 0)" },
          { transform: "translate3d(" + (-parallaxPx) + "px, 0, 0)" },
        ],
        opts,
      );
      const veilAnim = built.veilEl.animate([{ opacity: 0 }, { opacity: 1 }], opts);
      const shadowAnim = built.shadowEl.animate(
        [
          { transform: "translate3d(" + paperW + "px, 0, 0)", opacity: 0, offset: 0 },
          { transform: "translate3d(" + Math.round(paperW * 0.92) + "px, 0, 0)", opacity: 1, offset: 0.08 },
          { transform: "translate3d(" + Math.round(paperW * 0.08) + "px, 0, 0)", opacity: 1, offset: 0.92 },
          { transform: "translate3d(0, 0, 0)", opacity: 0, offset: 1 },
        ],
        opts,
      );
      this.activeAnims.push(leadAnim, underCardAnim, veilAnim, shadowAnim);
    } else {
      toCard.style.zIndex = "1";
      built.veilEl.style.zIndex = "2";
      fromCard.style.zIndex = "3";
      toCard.classList.remove("is-elevated");
      fromCard.classList.add("is-elevated");
      built.veilEl.style.display = "block";
      built.shadowEl.style.display = "none";

      leadAnim = fromCard.animate(
        [
          { transform: "translate3d(0, 0, 0)" },
          { transform: "translate3d(" + paperW + "px, 0, 0)" },
        ],
        opts,
      );
      const underNewAnim = toCard.animate(
        [
          { transform: "translate3d(" + (-parallaxPx) + "px, 0, 0)" },
          { transform: "translate3d(0, 0, 0)" },
        ],
        opts,
      );
      const veilAnim = built.veilEl.animate([{ opacity: 1 }, { opacity: 0 }], opts);
      this.activeAnims.push(leadAnim, underNewAnim, veilAnim);
    }

    const finish = () => {
      if (this.animScope !== animScope) return;
      this._clearActiveVisuals({ triggerDeferredRecenter: true });
    };
    leadAnim.onfinish = finish;
    leadAnim.oncancel = () => {
      if (this.animScope !== animScope) return;
      this._clearActiveVisuals({ triggerDeferredRecenter: false });
    };
    animScope.timeout(finish, durationMs + 90);

    animScope.timeout(() => {
      if (this.animScope !== animScope || this.phase !== "animating") return;
      if (this.plugin && this.plugin.audio && typeof this.plugin.audio.playPageTurn === "function") {
        this.plugin.audio.playPageTurn("tab", mode === "push" ? 0.16 : -0.16);
      }
    }, soundDelayMs);
  }

  seedInitial() {
    const leaf = this.plugin && this.plugin.getActiveMarkdownLeaf();
    if (leaf) this._ensureHooks(leaf);
    if (this.initialized || !leaf) return;
    const filePath = this._getLeafFilePath(leaf);
    if (filePath) this._getOrCreateStack(leaf, filePath);
    this.initialized = true;
    this.lastLeaf = leaf;
    this.lastFilePath = filePath;
    this.lastTabIndex = this._getLeafTabIndex(leaf);
  }

  handleNavigation() {
    const leaf = this.plugin && this.plugin.getActiveMarkdownLeaf();
    if (!leaf) return;
    if (this._isPluginEnabled()) {
      this._ensureHooks(leaf);
    }
    if (!this._isEnabled()) {
      this.cancel();
    }
    const filePath = this._getLeafFilePath(leaf);
    const tabIndex = this._getLeafTabIndex(leaf);
    if (filePath && this.phase === "idle") {
      this._getOrCreateStack(leaf, filePath);
    }
    this.initialized = true;
    this.lastLeaf = leaf;
    this.lastFilePath = filePath;
    this.lastTabIndex = tabIndex;
  }

  destroy() {
    this.reset();
    if (this.scope) {
      this.scope.dispose();
    }
  }
}

module.exports = { PageTransitionController };
