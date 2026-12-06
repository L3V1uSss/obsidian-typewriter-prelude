/* tn-patch:lamp-off-paper-style-v1 */
/* tn-patch:frame-bg-match-header-v1 */
/* tn-patch:native-viewport-and-wake-head-v1 */
/* tn-patch:kpw2026-display-modes-v1 */
/* tn-patch:lamp-persist-only-v1 */
/* tn-patch:zero-flash-light-borders-and-shield-v1 */
/* tn-patch:arch-phase3-reading-to-edit-rise-fix-v1 */
/* tn-patch:arch-phase3-shared-machine-v1 */
/* tn-patch:arch-phase2-shared-desk-lamp-v1 */
/* tn-patch:arch-phase1-motion-coordinator-v1 */
/* tn-patch:apple-fluid-page-turn-v5 */
/* tn-patch:apple-fluid-page-turn-v1 */
/* tn-patch:cold-start-prepaint-zero-flash-v1 */
/* tn-patch:zero-flicker-paper-init-v1 */
/* tn-patch:core-phase3-engine-final-v1 */
"use strict";

const { LifecycleScope } = require("./lifecycle-scope.js");
const { ConfigRouter } = require("./config-router.js");
const { MotionCoordinator } = require("./motion-coordinator.js");
const { PageTransitionController } = require("./page-transition.js");
const {
  deriveStageCaps,
  applyStageThemeAttrs,
  projectStageLayout,
  clearStageElementState,
  computeAmbientPaperState,
} = require("./stage-state.js");
const PREPAINT_MARGINS_STORAGE_KEY = "tn-prelude-paper-margins-v1";
const { GlowLayer } = require("../glow-layer.js");
const { PaperLight } = require("../paper-light.js");
const { PaperBackdropLayer } = require("../paper-backdrop.js");
const { TheaterWingsLayer } = require("../theater-wings.js");
const { VictorianDeskLamp } = require("../desk-lamp.js");
const { MachineHost } = require("./machine-host.js");
const { PAPERS, ROOMS, resolveActivePaper, resolveActiveRoom } = require("../presets.js");

function safeCleanup(fn, label) {
  try {
    fn();
  } catch (err) {
    console.warn(
      "Typewriter Prelude: core cleanup failed" + (label ? " (" + label + ")" : ""),
      err,
    );
  }
}

// 核心引擎总控：统一管理根作用域、配置路由、页签/画布/舞台注册表与环境装卸
class PreludeCore {
  constructor(plugin, { createStage, machineLayout }) {
    this.plugin = plugin;
    this.createStage = createStage;
    this.machineLayout = machineLayout;
    this.destroyed = false;

    this.rootScope = new LifecycleScope("PreludeCore");
    this.config = new ConfigRouter(this);
    this.motion = new MotionCoordinator(this);
    this.pageTransition = new PageTransitionController(this);

    this.stages = new Map();
    this.stageCache = new Map();
    this.leafSurfaces = new Map();
    this.groupLamps = new Map();
    this.groupMachines = new Map();
    this.groupLastMode = new Map();
    this._pendingGroupAnimateOnReady = false;
    this.lampButtons = new Map();
    this.modeToggleButtons = new Map();
    if (this.motion && typeof this.motion.on === "function") {
      this.rootScope.add(
        this.motion.on("page:slide", (evt) => this.onMotionPageSlide(evt)),
        "groupHardwarePageSlide",
      );
      this.rootScope.add(
        this.motion.on("page:idle", (evt) => this.onMotionPageIdle(evt)),
        "groupHardwarePageIdle",
      );
    }

    this.rememberedLeftSplit = 280;
    this.anchorScreenX = null;
    this.wingsActive = false;
    this.wasLeftCollapsed = false;
    this._cancelWingSettle = null;
    this.lastShadedPaper = null;
    this.lastShadedKey = null;
    this.lastPaperLeftPct = null;
    this.lastPaperRightPct = null;
    this.lastStageBg = null;
    this._marginsRestored = false;
    this._persistedMarginSig = "";
  }

  _buildPrepaintKey(room, paper) {
    const s = (this.plugin && this.plugin.settings) || {};
    return [
      paper && paper.color,
      room && room.room,
      !!s.lighting,
      s.lightIntensity,
      s.filterStyle,
      s.filterStrength,
      s.lampOffPaperStyle,
      s.lampOffPaperBrightness,
      s.displayMode,
      !!s.kindleDarkMode,
      s.kindleLightBrightness,
      s.kindleDarkBrightness,
      s.kindleWarmth,
      s.lightSource,
    ].join("|");
  }

  _parseMarginPct(val) {
    if (typeof val !== "string" || !/^\d+(?:\.\d+)?%$/.test(val)) return null;
    const num = parseFloat(val);
    return Number.isFinite(num) && num >= 0 && num <= 100 ? num : null;
  }

  _restoreCachedMargins() {
    if (this._marginsRestored) return;
    this._marginsRestored = true;
    try {
      if (typeof localStorage === "undefined") return;
      const raw = localStorage.getItem(PREPAINT_MARGINS_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      const l = this._parseMarginPct(parsed && parsed.left);
      const r = this._parseMarginPct(parsed && parsed.right);
      if (l !== null && r !== null && r - l >= 20) {
        this.lastPaperLeftPct = parsed.left;
        this.lastPaperRightPct = parsed.right;
        this._persistedMarginSig = parsed.left + "|" + parsed.right;
      }
    } catch (_) {}
  }

  _persistCachedMargins(left, right) {
    const l = this._parseMarginPct(left);
    const r = this._parseMarginPct(right);
    if (l === null || r === null || r - l < 20) return;
    const sig = left + "|" + right;
    if (this._persistedMarginSig === sig) return;
    this._persistedMarginSig = sig;
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(
          PREPAINT_MARGINS_STORAGE_KEY,
          JSON.stringify({ left, right }),
        );
      }
    } catch (_) {}
  }

  _parseCssColor(str) {
    if (!str || str === "transparent") return null;
    const s = str.trim();
    let m = s.match(
      /^rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i,
    );
    if (m) {
      let a = 1;
      if (m[4] !== undefined) {
        a = m[4].endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
      }
      if (!Number.isFinite(a) || a <= 0.001) return null;
      return {
        r: Math.max(0, Math.min(255, parseFloat(m[1]))),
        g: Math.max(0, Math.min(255, parseFloat(m[2]))),
        b: Math.max(0, Math.min(255, parseFloat(m[3]))),
        a: Math.max(0, Math.min(1, a)),
      };
    }
    m = s.match(
      /^color\(\s*srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+%?))?\s*\)$/i,
    );
    if (m) {
      let a = 1;
      if (m[4] !== undefined) {
        a = m[4].endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
      }
      if (!Number.isFinite(a) || a <= 0.001) return null;
      return {
        r: Math.max(0, Math.min(255, parseFloat(m[1]) * 255)),
        g: Math.max(0, Math.min(255, parseFloat(m[2]) * 255)),
        b: Math.max(0, Math.min(255, parseFloat(m[3]) * 255)),
        a: Math.max(0, Math.min(1, a)),
      };
    }
    return null;
  }

  _resolveOpaqueBg(el) {
    const layers = [];
    let cur = el;
    let foundOpaque = false;
    while (cur && cur.nodeType === 1) {
      try {
        const cs = getComputedStyle(cur);
        const parsed = this._parseCssColor(cs && cs.backgroundColor);
        if (parsed) {
          layers.push(parsed);
          if (parsed.a >= 0.99) {
            foundOpaque = true;
            break;
          }
        }
      } catch (_) {}
      cur = cur.parentElement;
    }
    if (!layers.length) return "";
    if (!foundOpaque && typeof document !== "undefined" && document.body) {
      try {
        const bodyColor = this._parseCssColor(getComputedStyle(document.body).backgroundColor);
        if (bodyColor) layers.push({ r: bodyColor.r, g: bodyColor.g, b: bodyColor.b, a: 1 });
      } catch (_) {}
    }
    let base = layers[layers.length - 1];
    let r = base.r;
    let g = base.g;
    let b = base.b;
    for (let i = layers.length - 2; i >= 0; i--) {
      const fg = layers[i];
      const a = fg.a;
      r = fg.r * a + r * (1 - a);
      g = fg.g * a + g * (1 - a);
      b = fg.b * a + b * (1 - a);
    }
    return "rgb(" + Math.round(r) + ", " + Math.round(g) + ", " + Math.round(b) + ")";
  }

  _sampleHeaderBackground(el) {
    if (!el || !el.isConnected) return "";
    const leafHost =
      el.classList && el.classList.contains("workspace-leaf-content")
        ? el
        : typeof el.closest === "function"
          ? el.closest(".workspace-leaf-content")
          : null;
    if (leafHost && leafHost.isConnected) {
      const header =
        leafHost.querySelector(":scope > .view-header") ||
        leafHost.querySelector(".view-header");
      if (header && header.isConnected) {
        try {
          if (getComputedStyle(header).display !== "none") {
            const hBg = this._resolveOpaqueBg(header);
            if (hBg) return hBg;
          }
        } catch (_) {}
      }
      const hostBg = this._resolveOpaqueBg(leafHost);
      if (hostBg) return hostBg;
    }
    if (el.classList && el.classList.contains("view-content") && el.parentElement) {
      return this._resolveOpaqueBg(el.parentElement);
    }
    return this._resolveOpaqueBg(el);
  }

  _sampleStageBackground(preferredEl = null) {
    if (preferredEl && preferredEl.isConnected) {
      const bg = this._sampleHeaderBackground(preferredEl);
      if (bg) return bg;
    }
    const p = this.plugin;
    const activeLeaf =
      p && typeof p.getActiveMarkdownLeaf === "function" ? p.getActiveMarkdownLeaf() : null;
    const activeHost = activeLeaf && activeLeaf.view && activeLeaf.view.containerEl;
    if (activeHost && activeHost.isConnected) {
      const bg = this._sampleHeaderBackground(activeHost);
      if (bg) return bg;
    }
    for (const st of this.stages.values()) {
      const host = st && !st.destroyed && st.active && st.leaf && st.leaf.view && st.leaf.view.containerEl;
      if (host && host.isConnected) {
        const bg = this._sampleHeaderBackground(host);
        if (bg) return bg;
      }
    }
    if (typeof document !== "undefined" && document.body) {
      return this._resolveOpaqueBg(document.body);
    }
    return "";
  }

  syncFrameBackgrounds({ deferRaf = false } = {}) {
    const p = this.plugin;
    if (this.destroyed || !p || !p.settings || !p.settings.enabled) return;
    const applyNow = () => {
      if (this.destroyed || !p || !p.settings || !p.settings.enabled) return;
      const isNativeViewport = p.settings.displayMode === "native";
      for (const leaf of p.getMarkdownLeaves()) {
        const host = leaf && leaf.view && leaf.view.containerEl;
        if (!host || !host.isConnected) continue;
        if (isNativeViewport) {
          host.style.removeProperty("--tn-frame-bg");
        } else {
          const frameBg = this._sampleHeaderBackground(host);
          if (frameBg) host.style.setProperty("--tn-frame-bg", frameBg);
          else host.style.removeProperty("--tn-frame-bg");
        }
      }
      this.syncGlobalPrepaint();
    };
    applyNow();
    if (deferRaf && this.rootScope && typeof this.rootScope.raf === "function") {
      this.rootScope.raf(() => applyNow());
    }
  }

  syncGlobalPrepaint({ room, paper, shadedPaper, stageHost, paperLeftPct, paperRightPct } = {}) {
    const body = typeof document !== "undefined" ? document.body : null;
    if (!body) return;
    const p = this.plugin;
    if (!p || !p.settings || !p.settings.enabled) {
      this.clearGlobalPrepaint();
      return;
    }
        if (p.settings.displayMode === "native") {
      body.classList.add("tn-env-active");
      body.classList.add("tn-viewport-native-active");
      for (const v of [
        "--tn-global-room",
        "--tn-global-stage-bg",
        "--tn-global-paper",
        "--tn-global-paper-shaded",
        "--tn-global-ink",
        "--tn-global-paper-left",
        "--tn-global-paper-right",
      ]) {
        body.style.removeProperty(v);
      }
      return;
    }
    body.classList.remove("tn-viewport-native-active");
    const effRoom = room || resolveActiveRoom(p.settings);
    const effPaper = paper || resolveActivePaper(p.settings);
    this._restoreCachedMargins();
    body.classList.add("tn-env-active");
    if (effRoom && effRoom.room) {
      body.style.setProperty("--tn-global-room", effRoom.room);
    }
    if (effPaper) {
      if (effPaper.color) body.style.setProperty("--tn-global-paper", effPaper.color);
      if (effPaper.ink) body.style.setProperty("--tn-global-ink", effPaper.ink);
    }
    const key = effRoom && effPaper ? this._buildPrepaintKey(effRoom, effPaper) : this.lastShadedKey;
    let resolvedShaded = shadedPaper || null;
    if (!resolvedShaded) {
      if (this.lastShadedPaper && key && key === this.lastShadedKey) {
        resolvedShaded = this.lastShadedPaper;
      } else if (effPaper && effPaper.color) {
        const src =
          p.lighting && typeof p.lighting.getLightSource === "function"
            ? p.lighting.getLightSource()
            : p.settings.lightSource;
        resolvedShaded = computeAmbientPaperState({
          settings: p.settings,
          room: effRoom,
          paper: effPaper,
          source: src,
        }).shadedPaper;
      }
    }
    if (resolvedShaded) {
      this.lastShadedPaper = resolvedShaded;
      this.lastShadedKey = key;
      body.style.setProperty("--tn-global-paper-shaded", resolvedShaded);
    }
    if (paperLeftPct && paperRightPct) {
      this.lastPaperLeftPct = paperLeftPct;
      this.lastPaperRightPct = paperRightPct;
      this._persistCachedMargins(paperLeftPct, paperRightPct);
    } else {
      if (paperLeftPct) this.lastPaperLeftPct = paperLeftPct;
      if (paperRightPct) this.lastPaperRightPct = paperRightPct;
    }
    if (this.lastPaperLeftPct) {
      body.style.setProperty("--tn-global-paper-left", this.lastPaperLeftPct);
    }
    if (this.lastPaperRightPct) {
      body.style.setProperty("--tn-global-paper-right", this.lastPaperRightPct);
    }
    const sampledStageBg = this._sampleStageBackground(stageHost);
    if (sampledStageBg) {
      this.lastStageBg = sampledStageBg;
      body.style.setProperty("--tn-global-stage-bg", sampledStageBg);
    } else if (this.lastStageBg) {
      body.style.setProperty("--tn-global-stage-bg", this.lastStageBg);
    }
  }

  clearGlobalPrepaint() {
    const body = typeof document !== "undefined" ? document.body : null;
    this.lastShadedPaper = null;
    this.lastShadedKey = null;
    this.lastPaperLeftPct = null;
    this.lastPaperRightPct = null;
    this.lastStageBg = null;
    this._marginsRestored = false;
    if (!body) return;
    body.classList.remove("tn-env-active");
    body.classList.remove("tn-viewport-native-active");
    for (const v of [
      "--tn-global-room",
      "--tn-global-stage-bg",
      "--tn-global-paper",
      "--tn-global-paper-shaded",
      "--tn-global-ink",
      "--tn-global-paper-left",
      "--tn-global-paper-right",
    ]) {
      body.style.removeProperty(v);
    }
  }

  applyConfig(patch = null, channel = "all", opts = {}) {
    return this.config.apply(patch, channel, opts);
  }

  seedPageTransition() {
    if (this.pageTransition) this.pageTransition.seedInitial();
  }

  triggerPageTransition(reason = "leaf") {
    if (this.pageTransition) this.pageTransition.handleNavigation(reason);
  }

  cancelPageTransition() {
    if (this.pageTransition) this.pageTransition.cancel();
  }

  isPageHolding(leaf = null) {
    if (this.motion) return this.motion.isPageHolding(leaf);
    return !!(this.pageTransition && this.pageTransition.isHolding(leaf));
  }

  isPageTransitioning(leaf = null) {
    if (this.motion) return this.motion.isPageAnimating(leaf);
    return !!(this.pageTransition && this.pageTransition.isTransitioning(leaf));
  }

  isPageBusy(leaf = null) {
    if (this.motion) return this.motion.isPageBusy(leaf);
    return this.isPageHolding(leaf) || this.isPageTransitioning(leaf);
  }

  notifyPageFileOpened(file) {
    if (this.pageTransition && typeof this.pageTransition.notifyFileOpened === "function") {
      this.pageTransition.notifyFileOpened(file);
    }
  }

  markPageTransitionRecenterDeferred() {
    if (this.pageTransition) this.pageTransition.markRecenterDeferred();
  }

  // 同文件阅读/编辑模式切换 0ms 同步：在 Obsidian 派发异步 layout-change 前当帧对齐视图、纸面与 3D 机身，消除首次切换的暗闪空窗
  onSameFileModeSwitch(leaf, result) {
    const p = this.plugin;
    if (this.destroyed || !p || !p.settings || !p.settings.enabled || !leaf) return;
    if (this._sameFileModeSyncing) return;
    const run = () => {
      if (this.destroyed || !p || !p.settings || !p.settings.enabled) return;
      if (this._sameFileModeSyncing) return;
      this._sameFileModeSyncing = true;
      try {
        this.refreshViews();
      } catch (_) {
      } finally {
        this._sameFileModeSyncing = false;
      }
    };
    run();
    if (result && typeof result.then === "function") {
      result.then(
        () => run(),
        () => {},
      );
    }
  }

  getActiveStage() {
    const leaf = this.plugin.getActiveMarkdownLeaf();
    return leaf ? this.stages.get(leaf) || null : null;
  }

  markEditStagesAnimateOnReady() {
    this._pendingGroupAnimateOnReady = true;
    for (const entry of this.groupMachines.values()) {
      if (entry && entry.machine && !entry.machine.destroyed) {
        entry.machine.markAnimateOnReady();
      }
    }
  }

  suspendAllMachines(opts = { force: true }) {
    this._pendingGroupAnimateOnReady = false;
    for (const entry of this.groupMachines.values()) {
      if (entry && entry.machine && !entry.machine.destroyed) {
        entry.machine.suspend(opts);
      }
    }
  }

  applyPaperFilter() {
    const style =
      this.plugin.settings.filterStyle === "hokkaido-blue-hour"
        ? "hokkaido-blue-hour"
        : "clean";
    for (const stage of this.stages.values()) {
      if (!stage || stage.destroyed) continue;
      if (stage.source) stage.source.dataset.filterStyle = style;
      stage.renderLight();
    }
  }

  applyBoldInkStyle() {
    document.querySelectorAll(".tn-nocturne-active").forEach((el) => {
      this.plugin.applyBoldInkToElement(el);
    });
  }

  _resolveTabGroupInfo(leaf) {
    if (!leaf) return null;
    const group = leaf.parent || null;
    let host = null;
    // 所有 TabGroup 级共享硬件（台灯、3D 机身）必须挂在稳定的 .workspace-tabs（group.containerEl），避开 .workspace-tab-container 的 setChildrenInPlace 清理
    if (group && group.containerEl instanceof HTMLElement && group.containerEl.isConnected) {
      host = group.containerEl;
    }
    if (!host || !host.isConnected) {
      const viewEl = leaf.view && leaf.view.containerEl;
      if (viewEl instanceof HTMLElement && viewEl.isConnected) {
        host = viewEl.closest(".workspace-tabs") || viewEl;
      }
    }
    if (!host || !host.isConnected) return null;
    const key = group || host;
    return { key, group, host };
  }

  bindStageDeskLamp(stage) {
    if (this.destroyed || !stage || stage.destroyed || !stage.leaf) return null;
    const info = this._resolveTabGroupInfo(stage.leaf);
    if (!info) return null;
    const p = this.plugin;
    const lampHost = info.host;
    const groupRef = info.group;
    const ctx = {
      editor: stage.editor,
      isReading: stage.isReading,
      getLampButton: () => p.lampButtons.get(stage.leaf),
      getPaperBounds: () => {
        if (stage.destroyed || !stage.machineLayout || !stage.editor || !stage.editor.isConnected) {
          return null;
        }
        const edRect = stage.editor.getBoundingClientRect();
        const hostRect = lampHost.getBoundingClientRect();
        if (edRect.width < 40 || edRect.height < 40 || hostRect.width < 40 || hostRect.height < 40) {
          return null;
        }
        const s = stage.machineLayout.sheet;
        const ox = edRect.left - hostRect.left;
        const oy = edRect.top - hostRect.top;
        return {
          left: ox + Math.max(0, s.x),
          right: ox + Math.min(stage.machineLayout.width, s.x + s.width),
          top: oy + Math.max(0, s.y),
          bottom: oy + Math.min(stage.machineLayout.height, s.y + s.height),
        };
      },
      getBottomLimit: () => {
        if (
          stage.destroyed ||
          stage.isReading ||
          stage.isPureEdit() ||
          !stage.machineLayout ||
          !stage.editor ||
          !stage.editor.isConnected
        ) {
          return null;
        }
        const edRect = stage.editor.getBoundingClientRect();
        const hostRect = lampHost.getBoundingClientRect();
        if (edRect.width < 40 || edRect.height < 40 || hostRect.width < 40 || hostRect.height < 40) {
          return null;
        }
        return edRect.top - hostRect.top + stage.machineLayout.bailY;
      },
      getMemory: () => p.deskLampMemory,
      setMemory: (pos) => {
        if (typeof p.setDeskLampMemory === "function") {
          p.setDeskLampMemory(pos);
        } else {
          p.deskLampMemory = pos;
        }
      },
      onMove: () => {
        const curEntry = this.groupLamps.get(info.key);
        const curStage = (curEntry && curEntry.boundStage) || stage;
        if (curStage && !curStage.destroyed && curStage.active) {
          curStage.scheduleRender({ light: true });
        }
      },
      isFrozen: () => !!(this.motion && this.motion.isGroupPageBusy(groupRef)),
    };

    let entry = this.groupLamps.get(info.key);
    if (entry && (entry.lamp.destroyed || entry.host !== lampHost || !entry.host.isConnected)) {
      this.destroyGroupDeskLamp(info.key);
      entry = null;
    }
    if (!entry) {
      const lamp = new VictorianDeskLamp({ host: lampHost, ...ctx });
      entry = { key: info.key, group: groupRef, host: lampHost, lamp, boundStage: stage };
      this.groupLamps.set(info.key, entry);
    } else {
      entry.group = groupRef;
      entry.boundStage = stage;
      entry.lamp.bindContext(ctx);
    }
    stage._lampGroupKey = info.key;
    return entry.lamp;
  }

  unbindStageDeskLamp(stage) {
    if (!stage || !stage._lampGroupKey) return;
    const entry = this.groupLamps.get(stage._lampGroupKey);
    if (entry && entry.boundStage === stage) {
      entry.boundStage = null;
    }
    stage._lampGroupKey = null;
  }

  getDeskLampForStage(stage) {
    if (this.destroyed || !stage || stage.destroyed || !stage.active) return null;
    const key = stage._lampGroupKey;
    if (key) {
      const entry = this.groupLamps.get(key);
      if (entry && entry.lamp && !entry.lamp.destroyed && entry.boundStage === stage) {
        return entry.lamp;
      }
    }
    return null;
  }

  bindStageMachine(stage) {
    if (this.destroyed || !stage || stage.destroyed || stage.isReading || !stage.leaf) return null;
    const info = this._resolveTabGroupInfo(stage.leaf);
    if (!info) return null;
    let entry = this.groupMachines.get(info.key);
    if (
      entry &&
      (!entry.machine || entry.machine.destroyed || entry.host !== info.host || !entry.host.isConnected)
    ) {
      this.destroyGroupMachine(info.key);
      entry = null;
    }
    const isBusy = !!(this.motion && info.group && this.motion.isGroupPageBusy(info.group));
    const caps = stage.getCaps();
    if (!entry) {
      const machine = new MachineHost({
        core: this,
        plugin: this.plugin,
        group: info.group,
        groupHost: info.host,
        groupKey: info.key,
      });
      if (this._pendingGroupAnimateOnReady) {
        machine.markAnimateOnReady();
      }
      const prevGroupMode = this.groupLastMode.get(info.key) || null;
      // 非换页期且前序非阅读态的首次编辑挂载直接置为期望可见；从阅读态切入编辑态由 reconcileGroupMachines 驱动上升动画
      if (!isBusy && caps.canRenderMachine && prevGroupMode !== "reading") {
        machine.desiredVisible = true;
      }
      entry = {
        key: info.key,
        group: info.group,
        host: info.host,
        machine,
        boundStage: stage,
        lastVisibleKind: prevGroupMode,
        latestMode: null,
      };
      this.groupMachines.set(info.key, entry);
      machine.bindStage(stage);
    } else {
      entry.group = info.group;
      entry.boundStage = stage;
      entry.machine.bindStage(stage);
    }
    stage._machineGroupKey = info.key;
    return entry.machine;
  }

  unbindStageMachine(stage) {
    if (!stage || !stage._machineGroupKey) return;
    const entry = this.groupMachines.get(stage._machineGroupKey);
    if (entry) {
      if (entry.boundStage === stage) entry.boundStage = null;
      if (entry.machine && !entry.machine.destroyed) {
        entry.machine.unbindStage(stage);
      }
    }
    stage._machineGroupKey = null;
  }

  getMachineHostForStage(stage) {
    if (this.destroyed || !stage || stage.destroyed || !stage.active || stage.isReading) return null;
    const key = stage._machineGroupKey;
    if (key) {
      const entry = this.groupMachines.get(key);
      if (entry && entry.machine && !entry.machine.destroyed && entry.boundStage === stage) {
        return entry.machine;
      }
    }
    return null;
  }

  reconcileGroupMachines(visibleGroupModes, { allowSlideExit = false } = {}) {
    const s = this.plugin && this.plugin.settings;
    const envOn = !!(s && s.enabled);
    // 即使阅读态启动尚未创建 MachineHost，也准确记录每个标签组的前序模式（供首次阅读->编辑上升动画判断）
    if (visibleGroupModes) {
      for (const [key, modeInfo] of visibleGroupModes.entries()) {
        if (!modeInfo || this.groupMachines.has(key)) continue;
        const groupRef = modeInfo.stage && modeInfo.stage.leaf ? modeInfo.stage.leaf.parent : null;
        const busy = !!(this.motion && groupRef && this.motion.isGroupPageBusy(groupRef));
        if (!busy) {
          this.groupLastMode.set(key, modeInfo.kind);
        }
      }
    }
    for (const [key, entry] of Array.from(this.groupMachines.entries())) {
      if (
        !entry ||
        !entry.machine ||
        entry.machine.destroyed ||
        !entry.host ||
        !entry.host.isConnected
      ) {
        this.destroyGroupMachine(key);
        continue;
      }
      const m = entry.machine;
      const modeInfo = visibleGroupModes ? visibleGroupModes.get(key) : entry.latestMode;
      if (visibleGroupModes) {
        entry.latestMode = modeInfo || null;
      }
      const isHolding = !!(this.motion && entry.group && this.motion.isGroupPageBusy(entry.group) && this.motion.isPageHolding());
      const isAnimating = !!(this.motion && entry.group && this.motion.isGroupPageBusy(entry.group) && this.motion.isPageAnimating());
      const isGroupBusy = !!(this.motion && entry.group && this.motion.isGroupPageBusy(entry.group));

      if (!envOn || (s && (s.pureEditMode || s.renderMachine === false))) {
        m.suspend({ force: true });
        const nextKind = modeInfo ? modeInfo.kind : "none";
        entry.lastVisibleKind = nextKind;
        this.groupLastMode.set(key, nextKind);
        continue;
      }

      if (!modeInfo) {
        // 冷标签页水合期暂未出现在 getMarkdownLeaves 中，保持共享机身静止不闪灭
        if (isGroupBusy) continue;
        m.desiredVisible = false;
        m.hideImmediate({ hideMachine: true, hideRail: true });
        m.setPaused(true);
        if (entry.boundStage) m.unbindStage(entry.boundStage);
        entry.boundStage = null;
        entry.lastVisibleKind = "none";
        this.groupLastMode.set(key, "none");
        continue;
      }

      if (modeInfo.kind === "reading") {
        if (isHolding) continue;
        if (isAnimating && !allowSlideExit) continue;
        const wasVisible = m.desiredVisible;
        entry.lastVisibleKind = "reading";
        this.groupLastMode.set(key, "reading");
        if (wasVisible) {
          m.exit();
        } else if (!m.isTransitioning()) {
          m.desiredVisible = false;
          m.hideImmediate({ hideMachine: true, hideRail: true });
          m.setPaused(true);
        }
        continue;
      }

      // modeInfo.kind === "edit"
      const stage = modeInfo.stage;
      if (!stage || stage.destroyed) continue;
      const caps = stage.getCaps();
      if (caps.machineDisabled || caps.isPureEdit) {
        m.suspend({ force: true });
        entry.lastVisibleKind = "edit";
        this.groupLastMode.set(key, "edit");
        continue;
      }
      if (caps.isDeferred) {
        // 阅读切编辑待机态：压低不显，待用户左键点击编辑区由 cursor-standby 唤醒升起
        if (m.desiredVisible) {
          m.exit();
        } else if (!m.isTransitioning()) {
          m.desiredVisible = false;
          m.hideImmediate({ hideMachine: true, hideRail: true });
          m.setPaused(true);
        }
        entry.lastVisibleKind = "edit-deferred";
        this.groupLastMode.set(key, "edit-deferred");
        continue;
      }

      const prevKind = entry.lastVisibleKind || this.groupLastMode.get(key) || null;
      if (!m.desiredVisible) {
        // 阅读页 -> 编辑页的跨页过渡：严格等待纸页滑完（page:idle）后再让机身平滑升起，杜绝提前露导轨
        if (isGroupBusy) continue;
        entry.lastVisibleKind = "edit";
        this.groupLastMode.set(key, "edit");
        const shouldRise = prevKind === "reading" || prevKind === "edit-deferred" || m.animateOnFirstReady;
        if (shouldRise) {
          m.syncOverlayRect(stage.canvasHost);
          m.cachedMetrics = null;
          m.configure({ skipRender: true });
          if (m.isReady() && !m.hasPendingSwap()) {
            m.animateOnFirstReady = false;
            m.enter();
          } else {
            m.desiredVisible = true;
            m.markAnimateOnReady();
          }
        } else {
          m.desiredVisible = true;
          m.setPaused(false);
          m.configure();
          m.render();
        }
      } else {
        // 编辑页 -> 编辑页（含热切、冷切、同页换文）：100% 物理常驻静止，零进出场、零重建
        entry.lastVisibleKind = "edit";
        this.groupLastMode.set(key, "edit");
        m.ensureMounted();
        m.setPaused(false);
        if (m.isReady() && !m.isTransitioning()) {
          m.render();
        }
      }
    }
    if (this._pendingGroupAnimateOnReady) {
      this._pendingGroupAnimateOnReady = false;
    }
  }

  destroyGroupMachine(key) {
    const entry = this.groupMachines.get(key);
    if (!entry) return;
    this.groupMachines.delete(key);
    entry.boundStage = null;
    if (entry.machine && !entry.machine.destroyed) {
      safeCleanup(() => entry.machine.destroy(), "groupMachine.destroy");
    }
  }

  destroyAllGroupMachines() {
    for (const key of Array.from(this.groupMachines.keys())) {
      this.destroyGroupMachine(key);
    }
    this.groupMachines.clear();
    this.groupLastMode.clear();
  }

  onMotionPageSlide(evt) {
    if (this.destroyed || !this.plugin || !this.plugin.settings || !this.plugin.settings.enabled) return;
    // 从编辑页跨标签切向阅读页时，随纸页开滑同步平滑降下共享 3D 机身
    this.reconcileGroupMachines(null, { allowSlideExit: true });
  }

  onMotionPageIdle(evt) {
    if (this.destroyed || !this.plugin || !this.plugin.settings || !this.plugin.settings.enabled) return;
    const targetGroup = evt && evt.group;
    for (const entry of this.groupLamps.values()) {
      if (!entry || !entry.lamp || entry.lamp.destroyed) continue;
      if (targetGroup && entry.group && entry.group !== targetGroup) continue;
      entry.lamp.onUnfreeze();
      const stage = entry.boundStage;
      if (stage && !stage.destroyed && stage.active) {
        try {
          stage.renderLight();
        } catch (_) {}
      }
    }
    this.reconcileGroupMachines(null, { allowSlideExit: true });
  }

  reconcileGroupDeskLamps(visibleGroupStages) {
    for (const [key, entry] of Array.from(this.groupLamps.entries())) {
      if (!entry || !entry.lamp || entry.lamp.destroyed || !entry.host || !entry.host.isConnected) {
        this.destroyGroupDeskLamp(key);
        continue;
      }
      if (!visibleGroupStages.has(key)) {
        // 冷标签页水合或换页期间，目标叶尚未进入 getMarkdownLeaves，保持共享台灯静止不隐去
        if (this.motion && entry.group && this.motion.isGroupPageBusy(entry.group)) {
          continue;
        }
        entry.lamp.hideImmediate();
        entry.boundStage = null;
      }
    }
  }

  destroyGroupDeskLamp(key) {
    const entry = this.groupLamps.get(key);
    if (!entry) return;
    this.groupLamps.delete(key);
    entry.boundStage = null;
    if (entry.lamp && !entry.lamp.destroyed) {
      safeCleanup(() => entry.lamp.destroy(), "groupLamp.destroy");
    }
  }

  destroyAllGroupDeskLamps() {
    for (const key of Array.from(this.groupLamps.keys())) {
      this.destroyGroupDeskLamp(key);
    }
    this.groupLamps.clear();
  }

  getOrCreateLeafSurface(leaf, host) {
    const canvasHost = host.querySelector(".view-content") || host;
    let surface = this.leafSurfaces.get(leaf);
    if (
      surface &&
      !surface.destroyed &&
      surface.canvasHost === canvasHost &&
      canvasHost.isConnected
    ) {
      return surface;
    }
    if (surface) this.destroyLeafSurface(leaf);
    if (host) host.classList.remove("tn-surface-paper-ready");
    const wingsCanvas = document.createElement("div");
    wingsCanvas.className = "tn-wings-layer";
    const backdropCanvas = document.createElement("canvas");
    backdropCanvas.className = "tn-backdrop-layer";
    const paperCanvas = document.createElement("canvas");
    paperCanvas.className = "tn-paper-layer";
    const lightCanvas = document.createElement("canvas");
    lightCanvas.className = "tn-light-layer";
    canvasHost.append(wingsCanvas, backdropCanvas, paperCanvas, lightCanvas);
    const theaterWings = new TheaterWingsLayer(wingsCanvas);
    const paperBackdrop = new PaperBackdropLayer(backdropCanvas);
    const glowLayer = new GlowLayer(lightCanvas);
    const paperLight = PaperLight.create(paperCanvas, () => {
      const activeStage = this.stages.get(leaf);
      if (activeStage && !activeStage.destroyed && activeStage.active) {
        activeStage.renderLight();
      }
    });
    surface = {
      canvasHost,
      backdropCanvas,
      wingsCanvas,
      theaterWings,
      paperCanvas,
      lightCanvas,
      paperBackdrop,
      paperLight,
      glowLayer,
      paperSurfaceKey: null,
      destroyed: false,
    };
    this.leafSurfaces.set(leaf, surface);
    return surface;
  }

  destroyLeafSurface(leaf) {
    const surface = this.leafSurfaces.get(leaf);
    if (!surface) return;
    this.leafSurfaces.delete(leaf);
    const hostEl = leaf && leaf.view && leaf.view.containerEl;
    if (hostEl) hostEl.classList.remove("tn-surface-paper-ready");
    if (surface.destroyed) return;
    surface.destroyed = true;
    if (surface.paperBackdrop) {
      safeCleanup(() => surface.paperBackdrop.destroy(), "surface.paperBackdrop.destroy");
    }
    if (surface.theaterWings) {
      safeCleanup(() => surface.theaterWings.destroy(), "surface.theaterWings.destroy");
    }
    if (surface.paperLight) {
      safeCleanup(() => surface.paperLight.dispose(), "surface.paperLight.dispose");
    }
    if (surface.glowLayer && typeof surface.glowLayer.destroy === "function") {
      safeCleanup(() => surface.glowLayer.destroy(), "surface.glowLayer.destroy");
    }
    for (const el of [
      surface.wingsCanvas,
      surface.backdropCanvas,
      surface.paperCanvas,
      surface.lightCanvas,
    ]) {
      if (el) el.remove();
    }
  }

  resolveStageBox(totalWidth, editorLeft = null) {
    const p = this.plugin;
    const w = Math.max(160, Math.round(totalWidth || 0));
    const ws = p.app && p.app.workspace;
    const leftSplit = ws && ws.leftSplit;
    const leftCollapsed = !!(leftSplit && leftSplit.collapsed);
    if (
      leftSplit &&
      !leftCollapsed &&
      leftSplit.containerEl &&
      leftSplit.containerEl.offsetWidth > 40
    ) {
      this.rememberedLeftSplit = leftSplit.containerEl.offsetWidth;
    }
    if (
      p.settings &&
      (p.settings.enabled === false || p.settings.renderBackground === false)
    ) {
      return { x: 0, width: w, leftWing: 0, rightWing: 0 };
    }

    if (leftCollapsed) {
      this.wingsActive = true;
      this.wasLeftCollapsed = true;
      if (this._cancelWingSettle) {
        this._cancelWingSettle();
        this._cancelWingSettle = null;
      }
    }

    if (!leftCollapsed && !this.wingsActive) {
      if (Number.isFinite(editorLeft)) this.anchorScreenX = Math.round(editorLeft);
      return { x: 0, width: w, leftWing: 0, rightWing: 0 };
    }

    const allowLeft = leftCollapsed || this.wasLeftCollapsed;
    let rawLeftWing = 0;
    if (allowLeft) {
      if (Number.isFinite(editorLeft) && Number.isFinite(this.anchorScreenX)) {
        rawLeftWing = Math.max(0, Math.round(this.anchorScreenX - editorLeft));
      } else if (leftCollapsed) {
        rawLeftWing = Math.max(0, Math.round(this.rememberedLeftSplit || 280));
      }
    }
    const maxLeftWing = Math.max(0, w - 260);
    const leftWing = Math.min(rawLeftWing, maxLeftWing);
    const stageW = Math.max(160, w - leftWing);

    if (!leftCollapsed && leftWing === 0) {
      this.wingsActive = false;
      this.wasLeftCollapsed = false;
      if (this._cancelWingSettle) {
        this._cancelWingSettle();
        this._cancelWingSettle = null;
      }
      if (Number.isFinite(editorLeft)) this.anchorScreenX = Math.round(editorLeft);
      return { x: 0, width: w, leftWing: 0, rightWing: 0 };
    }

    if (!leftCollapsed && !this._cancelWingSettle) {
      this._cancelWingSettle = this.rootScope.timeout(() => {
        this._cancelWingSettle = null;
        const curWs = p.app && p.app.workspace;
        const lc = !!(curWs && curWs.leftSplit && curWs.leftSplit.collapsed);
        if (!lc) {
          this.wingsActive = false;
          this.wasLeftCollapsed = false;
          for (const st of this.stages.values()) {
            if (st && !st.destroyed) st.resize();
          }
        }
      }, 420);
    }

    return { x: leftWing, width: stageW, leftWing, rightWing: 0 };
  }

  syncSiblingView(host, isReading, activeStage, settings, room, paper) {
    const p = this.plugin;
    const sibling = host.querySelector(
      isReading ? ".markdown-source-view" : ".markdown-reading-view",
    );
    if (!sibling) return;
    const targetIsReading = !isReading;
    const deferTargetEdit =
      !targetIsReading &&
      isReading &&
      !!(p.standby && p.standby.isFeatureEnabled());
    const caps = deriveStageCaps(settings, {
      isReading: targetIsReading,
      isDeferred: deferTargetEdit,
    });
    applyStageThemeAttrs(sibling, {
      settings,
      room,
      paper,
      caps,
      inkColor: p.ink ? p.ink.getCurrent() : "default",
      boldInk: p.resolveBoldInkValue(),
    });
    if (settings.displayMode === "native") {
      sibling.style.removeProperty("--tn-paper-shaded");
      sibling.classList.remove("tn-paper-ready");
    } else {
      const shaded =
        (activeStage &&
          activeStage.source &&
          activeStage.source.style.getPropertyValue("--tn-paper-shaded")) ||
        this.lastShadedPaper;
      if (shaded) sibling.style.setProperty("--tn-paper-shaded", shaded);
      const surfaceReady = !!(
        (activeStage &&
          activeStage.paperLight &&
          activeStage.paperLight.hasRendered) ||
        (host && host.classList.contains("tn-surface-paper-ready"))
      );
      sibling.classList.toggle("tn-paper-ready", surfaceReady);
    }
    const layoutRef = activeStage && activeStage.machineLayout;
    if (!layoutRef || layoutRef.width < 10 || layoutRef.height < 10) return;
    const targetLayout = this.machineLayout(
      layoutRef.width,
      layoutRef.height,
      targetIsReading,
      this.resolveStageBox(
        layoutRef.width,
        host && host.getBoundingClientRect ? host.getBoundingClientRect().left : null,
      ),
      caps.hideMachine,
    );
    projectStageLayout(sibling, {
      layout: targetLayout,
      viewWidth: layoutRef.width,
      viewHeight: layoutRef.height,
      feedViewHeight: layoutRef.height,
      settings,
      caps,
    });
  }

  refreshViews() {
    const p = this.plugin;
    if (this.destroyed || !p || !p.settings) return;
    if (!p.settings.enabled) {
      this.teardownEnvironment();
      p.updateStatus();
      return;
    }
    const leaves = p.getMarkdownLeaves();
    const alive = new Set(leaves);
    if (p.standby) p.standby.prune(alive);
    for (const [leaf, pair] of this.stageCache) {
      if (
        !alive.has(leaf) ||
        !leaf.view ||
        !leaf.view.containerEl.isConnected
      ) {
        if (pair.edit) pair.edit.destroy();
        if (pair.reading) pair.reading.destroy();
        this.stageCache.delete(leaf);
        this.stages.delete(leaf);
        this.destroyLeafSurface(leaf);
      }
    }
    for (const [leaf, btn] of this.modeToggleButtons) {
      if (
        !alive.has(leaf) ||
        !leaf.view ||
        !leaf.view.containerEl.isConnected
      ) {
        btn.remove();
        this.modeToggleButtons.delete(leaf);
      }
    }
    for (const [leaf, btn] of this.lampButtons) {
      if (
        !alive.has(leaf) ||
        !leaf.view ||
        !leaf.view.containerEl.isConnected
      ) {
        btn.remove();
        this.lampButtons.delete(leaf);
      }
    }
    const room = resolveActiveRoom(p.settings);
    const paper = resolveActivePaper(p.settings);
    this.syncGlobalPrepaint({ room, paper });
    const isNativeViewport = p.settings.displayMode === "native";
    if (isNativeViewport && this.pageTransition) this.pageTransition.cancel();
    const visibleGroupStages = new Map();
    const visibleGroupModes = new Map();
    for (const leaf of leaves) {
      if (!leaf.view || !leaf.view.containerEl) continue;
      const isReading =
        typeof leaf.view.getMode === "function" &&
        leaf.view.getMode() === "preview";
      p.syncMachineStyleButton(leaf, isReading);
      p.syncLampButton(leaf);
      const host = leaf.view.containerEl;
      host.classList.toggle("tn-view-active", p.settings.enabled);
      host.classList.toggle("tn-viewport-native", p.settings.enabled && isNativeViewport);
      if (p.settings.enabled && !isNativeViewport) {
        host.style.setProperty("--tn-room", room.room);
        host.style.setProperty("--tn-paper", paper.color);
        host.style.setProperty("--tn-ink", paper.ink);
        const frameBg = this._sampleHeaderBackground(host);
        if (frameBg) host.style.setProperty("--tn-frame-bg", frameBg);
        else host.style.removeProperty("--tn-frame-bg");
        if (this.lastShadedPaper) {
          host.style.setProperty("--tn-paper-shaded", this.lastShadedPaper);
        }
      } else if (isNativeViewport) {
        host.classList.remove("tn-surface-paper-ready");
        host.style.removeProperty("--tn-room");
        host.style.removeProperty("--tn-paper");
        host.style.removeProperty("--tn-paper-shaded");
        host.style.removeProperty("--tn-ink");
        host.style.removeProperty("--tn-frame-bg");
      }
      const modeKey = isReading ? "reading" : "edit";
      const otherKey = isReading ? "edit" : "reading";
      let pair = this.stageCache.get(leaf);
      if (!pair) {
        pair = { edit: null, reading: null };
        this.stageCache.set(leaf, pair);
      }
      const cameFromReading =
        !isReading &&
        !!(pair.reading && !pair.reading.destroyed && pair.reading.active);
      if (cameFromReading && p.standby) {
        p.standby.armLeaf(leaf);
      }
      if (pair[otherKey] && !pair[otherKey].destroyed) {
        const otherStage = pair[otherKey];
        otherStage.setActive(false);
        if (otherStage.source) {
          otherStage.source.classList.toggle("tn-mode-off", !p.settings.enabled);
        }
        if (p.settings.renderMachine === false || p.settings.pureEditMode) {
          otherStage.suspendMachine({ force: true });
        }
      }
      if (isReading && p.standby) {
        p.standby.clearLeaf(leaf);
      }
      const hostRect = host.getBoundingClientRect();
      const isLeafVisible =
        leaf === p.getActiveMarkdownLeaf() ||
        (host.offsetParent !== null && hostRect.width >= 10 && hostRect.height >= 10);
      if (!isLeafVisible) {
        // 3D 机身已按 TabGroup 共享唯一实例，后台隐藏标签页不再持有/误销毁共享 WebGL 上下文
        const bgSurface = this.leafSurfaces.get(leaf);
        if (bgSurface && bgSurface.paperBackdrop) bgSurface.paperBackdrop.pause();
        continue;
      }
      const source = isReading
        ? host.querySelector(".markdown-reading-view")
        : host.querySelector(".markdown-source-view");
      const editor = isReading
        ? source && source.querySelector(".markdown-preview-view")
        : source && source.querySelector(".cm-editor");
      if (!source || !editor) continue;
      const surface = this.getOrCreateLeafSurface(leaf, host);
      let stage = pair[modeKey];
      if (
        !stage ||
        stage.destroyed ||
        stage.source !== source ||
        stage.editor !== editor ||
        stage.surface !== surface
      ) {
        const isColdFromReading = !isReading && !!(pair.reading && !pair.reading.destroyed);
        if (stage) stage.destroy();
        stage = this.createStage(leaf, source, editor, isReading, surface);
        if (
          isColdFromReading &&
          !p.settings.pureEditMode &&
          !(p.standby && p.standby.isLeafInStandby(leaf))
        ) {
          stage.markMachineAnimateOnReady();
        }
        pair[modeKey] = stage;
      } else if (!isReading) {
        stage.syncScrollBinding();
      }
      stage.setActive(true);
      this.stages.set(leaf, stage);
      if (!isNativeViewport) {
        this.bindStageDeskLamp(stage);
      }
      const groupInfo = this._resolveTabGroupInfo(leaf);
      if (!isNativeViewport && stage._lampGroupKey) {
        visibleGroupStages.set(stage._lampGroupKey, stage);
      }
      if (!isReading) {
        this.bindStageMachine(stage);
        if (stage._machineGroupKey) {
          visibleGroupModes.set(stage._machineGroupKey, { kind: "edit", stage });
        }
      } else if (groupInfo) {
        visibleGroupModes.set(groupInfo.key, { kind: "reading", stage });
      }
      stage.update(p.settings);
      this.syncSiblingView(host, isReading, stage, p.settings, room, paper);
      if (p.ink) p.ink.syncView(leaf);
      if (!p.settings.enabled && surface && surface.paperBackdrop) {
        surface.paperBackdrop.pause();
      }
      if (stage.deskLamp && p.settings.enabled) {
        stage.renderLight();
      }
    }
    this.reconcileGroupDeskLamps(visibleGroupStages);
    this.reconcileGroupMachines(visibleGroupModes);
    if (
      p.settings.enabled &&
      p.lighting &&
      typeof p.lighting.ensureRoomCompatibleForEdit === "function"
    ) {
      const activeView = p.getActiveView();
      const curIsReading =
        activeView &&
        typeof activeView.getMode === "function" &&
        activeView.getMode() === "preview";
      if (!curIsReading && p.lighting.ensureRoomCompatibleForEdit()) {
        p.saveData(p.settings).catch(() => {});
        for (const st of this.stages.values()) {
          if (st && !st.destroyed) {
            st.update(p.settings);
            st.renderLight();
            st.renderRail();
          }
        }
      }
      p.lighting.syncUI();
    }
    p.updateStatus();
    this.seedPageTransition();
    if (p.settings.enabled) p.scheduleCursorSync(true);
  }

  teardownEnvironment() {
    const p = this.plugin;
    if (p._resizeRaf) {
      cancelAnimationFrame(p._resizeRaf);
      p._resizeRaf = 0;
    }
    if (this._cancelWingSettle) {
      this._cancelWingSettle();
      this._cancelWingSettle = null;
    }
    this.wingsActive = false;
    this.wasLeftCollapsed = false;
    p.isComposingText = false;
    p.alignmentScheduled = false;
    p.pendingCaretRecenter = false;
    p._relightAfterMachineSwap = false;
    p._relightTargetRoom = null;
    p.resetMarginBellState();
    for (const id of p.frames) cancelAnimationFrame(id);
    p.frames.clear();
    if (p.audio) {
      safeCleanup(() => p.audio.stopTelegraph(), "audio.stopTelegraph");
    }
    for (const pair of this.stageCache.values()) {
      if (pair.edit) safeCleanup(() => pair.edit.destroy(), "stage.edit.destroy");
      if (pair.reading) safeCleanup(() => pair.reading.destroy(), "stage.reading.destroy");
    }
    this.stageCache.clear();
    this.stages.clear();
    this.destroyAllGroupDeskLamps();
    this.destroyAllGroupMachines();
    for (const leaf of Array.from(this.leafSurfaces.keys())) {
      this.destroyLeafSurface(leaf);
    }
    this.leafSurfaces.clear();
    p.destroyLampHoverToolbar();
    if (this.pageTransition) this.pageTransition.reset();
    if (this.motion) this.motion.reset();
    this.clearGlobalPrepaint();
    document.querySelectorAll(".tn-view-active, .tn-surface-paper-ready, .tn-viewport-native").forEach((el) => {
      el.classList.remove("tn-view-active", "tn-surface-paper-ready", "tn-viewport-native");
      el.style.removeProperty("--tn-room");
      el.style.removeProperty("--tn-paper");
      el.style.removeProperty("--tn-paper-shaded");
      el.style.removeProperty("--tn-ink");
      el.style.removeProperty("--tn-frame-bg");
    });
    for (const btn of this.lampButtons.values()) btn.remove();
    for (const btn of this.modeToggleButtons.values()) btn.remove();
    this.modeToggleButtons.clear();
    this.lampButtons.clear();
    if (p.standby) safeCleanup(() => p.standby.destroy(), "standby.destroy");
    if (p.ink && typeof p.ink.suspendEnvironment === "function") {
      safeCleanup(() => p.ink.suspendEnvironment(), "ink.suspendEnvironment");
    }
    document.querySelectorAll(".tn-nocturne-active").forEach((el) => {
      clearStageElementState(el);
    });
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    if (this.pageTransition) {
      safeCleanup(() => this.pageTransition.destroy(), "pageTransition.destroy");
    }
    if (this.motion) {
      safeCleanup(() => this.motion.destroy(), "motion.destroy");
    }
    this.teardownEnvironment();
    if (this.rootScope) {
      this.rootScope.dispose();
    }
  }
}

module.exports = { PreludeCore };
