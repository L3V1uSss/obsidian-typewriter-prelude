/* tn-patch:default-settings-data2-and-cleanup-v1 */
/* tn-patch:native-zero-flash-switch-v1 */
/* tn-patch:frame-bg-match-header-v1 */
/* tn-patch:native-viewport-and-wake-head-v1 */
/* tn-patch:kpw2026-display-modes-v1 */
/* tn-patch:eyecare-hd-preserve-original-v2 */
/* tn-patch:eyecare-hd-lighting-v1 */
/* tn-patch:lamp-persist-only-v1 */
/* tn-patch:desk-lamp-free-base-and-finishes-v1 */
/* tn-patch:remove-ios-preset-and-fix-standby-wake-v1 */
/* tn-patch:zero-flash-light-borders-and-shield-v1 */
/* tn-patch:arch-phase4-dual-card-stage-v1 */
/* tn-patch:arch-phase3-bottom-sheet-and-backdrop-fix-v1 */
/* tn-patch:arch-phase3-reading-to-edit-rise-fix-v1 */
/* tn-patch:arch-phase3-shared-machine-v1 */
/* tn-patch:arch-phase2-shared-desk-lamp-v1 */
/* tn-patch:arch-phase1-motion-coordinator-v1 */
/* tn-patch:apple-fluid-page-turn-v5 */
/* tn-patch:apple-fluid-page-turn-v4 */
/* tn-patch:apple-fluid-page-turn-v3 */
/* tn-patch:apple-fluid-page-turn-v1 */
/* tn-patch:cold-start-prepaint-zero-flash-v1 */
/* tn-patch:zero-flicker-paper-init-v1 */
/* tn-patch:hermes-carriage-gain-080-v1 */
/* tn-patch:hermes-carriage-vcone-restore-v1 */
/* tn-patch:hermes-carriage-dim-fine-v1 */
/* tn-patch:hermes-carriage-uniform-light-v1 */
/* tn-patch:machine-swap-smooth-and-paper-reveal-v1 */
/* tn-patch:core-phase3-engine-final-v1 */
/* tn-patch:core-phase2-machine-host-and-full-off-v1 */
/* tn-patch:core-phase1-foundation-v1 */
/* tn-patch:anim-perf-and-leak-fixes-v1 */
/* tn-patch:margin-bell-precision-ime-v1 */
/* tn-patch:pure-edit-mode-v1 */
/* tn-patch:typing-feel-and-smooth-ime-v1 */
/* tn-patch:stage4-audio-and-glow-v1 */
/* tn-patch:stage3-render-coalesce-and-state-v1 */
/* tn-patch:stage2-modularize-and-css-v1 */
/* tn-patch:p0-p1-audit-fixes-v1 */
/* tn-patch:lamp-off-uniform-bold-ink-v1 */
const {
  Plugin,
  MarkdownView,
  Notice,
  getLanguage,
} = require("obsidian");

function applyTypewriterOutlineIcon(el) {
  if (!el) return;
  el.empty();
  const svgNs = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNs, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", "18");
  svg.setAttribute("height", "18");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.75");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");

  const paper = document.createElementNS(svgNs, "path");
  paper.setAttribute("d", "M7 8V4h10v4");
  const platen = document.createElementNS(svgNs, "path");
  platen.setAttribute("d", "M3 9h18");
  const body = document.createElementNS(svgNs, "rect");
  body.setAttribute("x", "4");
  body.setAttribute("y", "9");
  body.setAttribute("width", "16");
  body.setAttribute("height", "10");
  body.setAttribute("rx", "2");
  const keysTop = document.createElementNS(svgNs, "path");
  keysTop.setAttribute("d", "M7.5 13h1.5M11.25 13h1.5M15 13h1.5");
  const spacebar = document.createElementNS(svgNs, "path");
  spacebar.setAttribute("d", "M8.5 16h7");

  svg.append(paper, platen, body, keysTop, spacebar);
  el.appendChild(svg);
}

function safeCleanup(fn, label) {
  try {
    fn();
  } catch (err) {
    console.warn("Typewriter Prelude: cleanup failed" + (label ? " (" + label + ")" : ""), err);
  }
}

/* tn-patch:hermes-machine-v1 */
/* tn-patch:classic-symmetric-levers-v1 */
/* tn-patch:hermes-swap-levers-v1 */
/* tn-patch:render-machine-full-off-v1 */
const { ambientFloor, buildRig, toUnit } = require("./light-model.js");
const { GlowLayer } = require("./glow-layer.js");
const { PaperLight } = require("./paper-light.js");
const { PaperBackdropLayer } = require("./paper-backdrop.js");
/* tn-patch:theater-wings-v1 */
const { TheaterWingsLayer } = require("./theater-wings.js");
/* tn-patch:typewriter-audio-module-v1 */
/* tn-patch:audio-voices-cleanup-v1 */
const { TypewriterAudio } = require("./typewriter-audio.js");
const { resolveTelegraphChar } = require("./sound-synth.js");
/* tn-patch:dynamic-ink-engine-v1 */
/* tn-patch:ink-machine-guard-only-v1 */
const { TypewriterInkEngine } = require("./ink-engine.js");
const {
  LightingController,
  ReadingFocusTracker,
} = require("./light-controller.js");
/* tn-patch:i18n-beta-settings-v1 */
/* tn-patch:settings-all-collapsible-v1 */
const { t: i18nT, normalizeLang } = require("./i18n.js");
/* tn-patch:reading-to-edit-standby-v1 */
const { ReadingToEditStandbyController } = require("./cursor-standby.js");
const {
  DEFAULT_SETTINGS,
  PAPERS,
  ROOMS,
  CLASSIC_ROOMS,
  resolveRoomGroup,
  resolveDeskLampFinish,
  normalizeDeskLampMemory,
  resolveActivePaper,
  resolveActiveRoom,
  normalizeSettings,
} = require("./presets.js");
const { LampHoverPopover } = require("./lamp-popover.js");
const { TypewriterSettingTab } = require("./settings-tab.js");
const {
  TypingFeelController,
  VALID_FEEL_MODES,
  normalizeFeelMode,
} = require("./typing-feel.js");
const { LifecycleScope } = require("./core/lifecycle-scope.js");
const {
  deriveStageCaps,
  applyStageThemeAttrs,
  projectPaperFeedMetrics,
  projectStageLayout,
  clearStageElementState,
  computeAmbientPaperState,
} = require("./core/stage-state.js");
const { PreludeCore } = require("./core/prelude-core.js");

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
function setPaperFilterStyle(element, style) {
  element.dataset.filterStyle =
    style === "hokkaido-blue-hour" ? "hokkaido-blue-hour" : "clean";
}

function machineLayout(width, height, readingMode = false, stageBox = null, hideMachine = false) {
  const noMachine = readingMode || hideMachine;
  const stageX = stageBox && Number.isFinite(stageBox.x) ? Math.max(0, Math.round(stageBox.x)) : 0;
  const stageW =
    stageBox && Number.isFinite(stageBox.width)
      ? Math.max(160, Math.min(width - stageX, Math.round(stageBox.width)))
      : width;
  const leftWing = stageX;
  const rightWing = Math.max(0, Math.round(width - (stageX + stageW)));
  const machineHeight = noMachine ? 0 : clamp(height * 0.3, 160, 300);
  const margins = stageW < 720 ? 40 : 2 * clamp(stageW * 0.04, 18, 64);
  const narrowest = Math.round(Math.max(160, Math.min(stageW - margins, 1240)));
  const localMargin = Math.round((stageW - narrowest) / 2);
  const margin = stageX + localMargin;
  const reach = Math.min(localMargin * 0.45, 90);
  const platen = { left: margin - reach, right: margin + narrowest + reach };
  const sheetWidth = narrowest + 2 * reach;
  const sheetX = platen.left;
  const machineTop = height - machineHeight;
  const platenRadius = machineHeight * 0.12;
  const platenY = noMachine ? height : machineTop + machineHeight * 0.24;
  const bailY = noMachine ? height : machineTop + machineHeight * 0.08;
  return {
    width,
    height,
    machine: !noMachine,
    stageX,
    stageWidth: stageW,
    leftWing,
    rightWing,
    machineHeight,
    machineTop,
    sheet: {
      x: sheetX,
      y: -12,
      width: sheetWidth,
      height: Math.ceil(platenY + 12),
    },
    margin,
    platen,
    platenY,
    platenRadius,
    bailY,
    headRailY: platenY + platenRadius * 1.35,
    lampY: bailY + 12,
    text: {
      x: sheetX,
      y: 0,
      width: sheetWidth,
      height: noMachine ? height : Math.max(80, Math.round(bailY - 16)),
    },
  };
}
// getLanguage() 自 Obsidian 1.8.7 起提供，旧版本从 localStorage 读取
function detectObsidianLanguage() {
  const code =
    typeof getLanguage === "function"
      ? getLanguage()
      : window.localStorage.getItem("language");
  return String(code || "").startsWith("zh") ? "zh" : "en";
}

class TypewriterNocturnePlugin extends Plugin {
  async onload() {
    const savedSettings = await this.loadData();
    // 首次安装（没有已保存的设置）时跟随 Obsidian 的界面语言
    this.settings = normalizeSettings(
      savedSettings || { uiLanguage: detectObsidianLanguage() },
    );
    this.core = new PreludeCore(this, {
      createStage: (leaf, source, editor, isReading, surface) =>
        new NocturneStage(this, leaf, source, editor, isReading, surface),
      machineLayout,
    });
    this.stages = this.core.stages;
    this.stageCache = this.core.stageCache;
    this.leafSurfaces = this.core.leafSurfaces;
    this._resizeRaf = 0;
    this.lampPopover = new LampHoverPopover(this);
    this.lampButtons = this.core.lampButtons;
    this.deskLampMemory = normalizeDeskLampMemory(this.settings.deskLampMemory);
    this._deskLampSaveTimer = null;
    this._deskLampMemoryDirty = false;
    this.modeToggleButtons = this.core.modeToggleButtons;
    this.frames = new Set();
    this.alignmentScheduled = false;
    this.pendingCaretRecenter = false;
    this.audio = new TypewriterAudio(() => this.settings);
    this.lighting = new LightingController(this);
    this.lighting.normalizeSettings();
    if (this.settings.enabled && this.core) {
      this.core.syncGlobalPrepaint();
    }
    this.standby = new ReadingToEditStandbyController(this);
    this.standby.bindDomEvents();
    this.ink = new TypewriterInkEngine(this);
    const inkExt = this.ink.createEditorExtension();
    if (inkExt && inkExt.length) this.registerEditorExtension(inkExt);
    this.registerMarkdownPostProcessor((el, ctx) => this.ink.applyReadingMarks(el, ctx));
    this.registerEvent(this.app.vault.on("rename", (file, oldPath) => this.ink.onFileRename(file, oldPath)));
    this.registerEvent(this.app.vault.on("delete", (file) => this.ink.onFileDelete(file)));
    await this.ink.loadStore();
    if (Object.prototype.hasOwnProperty.call(this.settings, "inkColor")) {
      delete this.settings.inkColor;
    }
    this.addRibbonIcon("type", this.t("ribbon.toggle"), () =>
      this.toggleMode(),
    );
    this.addCommand({
      id: "toggle-typewriter-nocturne",
      name: this.t("cmd.toggleMode"),
      callback: () => this.toggleMode(),
    });
    this.addCommand({
      id: "toggle-nocturne-pure-edit",
      name: this.t("cmd.togglePureEditMode"),
      callback: () => this.togglePureEditMode(),
    });
    this.addCommand({
      id: "toggle-nocturne-lamp",
      name: this.t("cmd.toggleLamp"),
      callback: () => this.toggleLamp(),
    });
    this.addCommand({
      id: "toggle-nocturne-sound",
      name: this.t("cmd.toggleSound"),
      callback: () => this.toggleSound(),
    });
    this.addCommand({
      id: "toggle-nocturne-background",
      name: this.t("cmd.toggleBackground"),
      callback: () => this.toggleBackground(),
    });
    this.addCommand({
      id: "nocturne-recenter-cursor",
      name: this.t("cmd.recenterCursor"),
      callback: () => this.scheduleCursorSync(true),
    });
    this.addCommand({
      id: "nocturne-repair-ink",
      name: this.t("cmd.repairInk"),
      callback: () => this.repairInkMarks(),
    });
    this.addCommand({
      id: "nocturne-cycle-ink",
      name: this.t("cmd.cycleInk"),
      callback: () => this.cycleInk(),
    });
    this.addCommand({
      id: "nocturne-cycle-typing-feel",
      name: this.t("cmd.cycleTypingFeel"),
      callback: () => this.cycleTypingFeel(),
    });
    this.settingTab = new TypewriterSettingTab(this.app, this);
    this.addSettingTab(this.settingTab);

    this.status = this.addStatusBarItem();
    this.status.addClass("tn-status-clickable");
    this.status.setAttr("aria-label", this.t("cmd.toggleMode"));
    this.status.addEventListener("click", () => this.toggleMode());

    this.registerEvent(
      this.app.workspace.on("active-leaf-change", () => {
        this.resetMarginBellState();
        if (!this.settings.enabled) return;
        this.refreshViews();
        if (this.core) this.core.triggerPageTransition("leaf");
      }),
    );
    this.registerEvent(
      this.app.workspace.on("file-open", (file) => {
        this.resetMarginBellState();
        if (!this.settings.enabled) return;
        if (this.core && typeof this.core.notifyPageFileOpened === "function") {
          this.core.notifyPageFileOpened(file);
        }
        this.refreshViews();
        if (this.core) this.core.triggerPageTransition("file");
      }),
    );
    this.registerEvent(
      this.app.workspace.on("layout-change", () => {
        if (!this.settings.enabled) return;
        this.refreshViews();
      }),
    );
    this.registerEvent(
      this.app.workspace.on("css-change", () => {
        if (!this.settings.enabled || !this.core) return;
        if (typeof this.core.syncFrameBackgrounds === "function") {
          this.core.syncFrameBackgrounds({ deferRaf: true });
        } else if (typeof this.core.syncGlobalPrepaint === "function") {
          this.core.syncGlobalPrepaint();
        }
      }),
    );
    this.registerEvent(
      this.app.workspace.on("editor-change", () => {
        if (!this.settings.enabled) return;
        this.scheduleCursorSync(!this.isComposingText);
      }),
    );

    this.registerDomEvent(document, "keydown", (e) => this.onKeyDown(e), true);
    this.registerDomEvent(
      document,
      "keyup",
      (e) => {
        if (!this.settings.enabled) return;
        if (this.isInsideActiveEditor(e)) {
          const composing = !!(this.isComposingText || (e && e.isComposing));
          this.scheduleCursorSync(!composing);
        }
      },
      true,
    );
    this.registerDomEvent(
      document,
      "pointerdown",
      (e) => {
        if (!this.settings.enabled) return;
        if (this.core && this.isInsideActiveEditor(e)) {
          this.core.cancelPageTransition();
        }
      },
      true,
    );
    this.registerDomEvent(
      document,
      "pointerup",
      (e) => {
        if (!this.settings.enabled) return;
        if (this.isInsideActiveEditor(e)) {
          const cm = this.getCM(this.getActiveView());
          const stage = this.activeStage();
          if (cm && cm.state.selection.ranges.some((r) => !r.empty))
            this.audio.play("select", false, stage ? stage.pan() : 0);
          if (
            cm &&
            (cm.hasFocus ||
              (cm.contentDOM && cm.contentDOM.contains(document.activeElement)))
          )
            this.scheduleCursorSync(true);
        }
      },
      true,
    );
    this.registerDomEvent(
      document,
      "beforeinput",
      (e) => this.onBeforeInput(e),
      true,
    );
    this.registerDomEvent(
      document,
      "compositionstart",
      (e) => {
        if (!this.settings.enabled) return;
        if (this.isInsideActiveEditor(e)) {
          this.isComposingText = true;
          this._compStartMarginSnap = this.isMarginBellEnabled()
            ? this.captureVisualLineSnapshot()
            : null;
        }
      },
      true,
    );
    this.registerDomEvent(
      document,
      "compositionend",
      (e) => {
        if (!this.settings.enabled) {
          this.isComposingText = false;
          this._compStartMarginSnap = null;
          return;
        }
        if (this.isInsideActiveEditor(e)) {
          if (this.ink) this.ink.markUserInput();
          this.isComposingText = false;
          const st = this.activeStage();
          if (st && st.feel) st.feel.clearUserScrollGuard();
          st?.strike(0.45);
          const committed = typeof e.data === "string" ? e.data : "";
          const compSnap = this._compStartMarginSnap;
          this._compStartMarginSnap = null;
          if (committed && !/^\s+$/.test(committed)) {
            this.scheduleMarginBellCheck(st, { snap: compSnap });
          }
          this.scheduleCursorSync(true);
        }
      },
      true,
    );
    this.registerDomEvent(window, "resize", () => {
      if (!this.settings.enabled) return;
      if (this._resizeRaf) return;
      this._resizeRaf = requestAnimationFrame(() => {
        this._resizeRaf = 0;
        if (!this.settings.enabled) return;
        this.refreshViews();
      });
    });
    this.refreshViews();
    this.updateStatus();
  }

  teardownEnvironment() {
    if (this.core) this.core.teardownEnvironment();
  }

  onunload() {
    this.flushDeskLampMemorySave();
    if (this.core) {
      safeCleanup(() => this.core.destroy(), "core.destroy");
    }
    safeCleanup(() => this.audio && this.audio.destroy(), "audio.destroy");
    if (this.lighting && typeof this.lighting.destroy === "function") {
      safeCleanup(() => this.lighting.destroy(), "lighting.destroy");
    }
    if (this.ink) safeCleanup(() => this.ink.destroy(), "ink.destroy");
  }

  cancelDeskLampMemorySaveTimer() {
    if (this._deskLampSaveTimer) {
      clearTimeout(this._deskLampSaveTimer);
      this._deskLampSaveTimer = null;
    }
  }

  setDeskLampMemory(pos) {
    const normalized = normalizeDeskLampMemory(pos);
    this.deskLampMemory = normalized;
    if (this.settings) {
      this.settings.deskLampMemory = normalized;
    }
    this._deskLampMemoryDirty = true;
    this.cancelDeskLampMemorySaveTimer();
    this._deskLampSaveTimer = setTimeout(() => {
      this._deskLampSaveTimer = null;
      this.flushDeskLampMemorySave();
    }, 350);
  }

  flushDeskLampMemorySave() {
    this.cancelDeskLampMemorySaveTimer();
    if (!this._deskLampMemoryDirty || !this.settings) return;
    this._deskLampMemoryDirty = false;
    this.saveData(this.settings).catch((err) => {
      console.warn("Typewriter Prelude: failed to persist desk lamp position.", err);
    });
  }
  async applyConfig(patch = null, channel = "all", opts = {}) {
    if (this.core) return this.core.applyConfig(patch, channel, opts);
    if (patch && typeof patch === "object") Object.assign(this.settings, patch);
    await this.saveData(this.settings);
    this.refreshViews();
    this.updateStatus();
    if (this.lighting) this.lighting.syncUI();
  }

  async saveSettings(channel = "all", opts = {}) {
    return this.applyConfig(null, channel, opts);
  }

  applyPaperFilter() {
    if (this.core) this.core.applyPaperFilter();
  }

  resolveBoldInkValue() {
    const s = this.settings || {};
    if (!s.boldInkOverride) return "";
    return s.boldInkColor === "klein-blue" ? "klein-blue" : "victorian-red";
  }

  applyBoldInkToElement(el) {
    if (!el) return;
    const val = this.resolveBoldInkValue();
    if (val) el.dataset.boldInk = val;
    else delete el.dataset.boldInk;
  }

  applyBoldInkStyle() {
    if (this.core) this.core.applyBoldInkStyle();
  }

  t(key, params = null, fallback = null) {
    const lang = normalizeLang(this.settings && this.settings.uiLanguage);
    return i18nT(lang, key, params, fallback);
  }

  trRoomName(roomId) {
    const cfg = ROOMS[roomId];
    return this.t("opt.room." + roomId, null, (cfg && cfg.name) || roomId);
  }

  onLanguageChanged() {
    this.updateStatus();
    this.destroyLampHoverToolbar();
    if (!this.settings.enabled) return;
    for (const leaf of this.getMarkdownLeaves()) {
      if (!leaf || !leaf.view) continue;
      const isReading =
        typeof leaf.view.getMode === "function" &&
        leaf.view.getMode() === "preview";
      this.syncMachineStyleButton(leaf, isReading);
      this.syncLampButton(leaf);
    }
  }

  isKindleMode() {
    const s = this.settings;
    return !!(s && s.enabled && s.displayMode === "kindle");
  }

  isNativeViewport() {
    const s = this.settings;
    return !!(s && s.enabled && s.displayMode === "native");
  }

  updateStatus() {
    if (!this.status) return;
    const key = !this.settings.enabled
      ? "status.off"
      : this.isKindleMode()
        ? "status.kindle"
        : this.isNativeViewport()
          ? "status.native"
          : "status.on";
    this.status.setText(this.t(key));
    this.status.setAttr("aria-label", this.t("cmd.toggleMode"));
    this.status.toggleClass("is-active", this.settings.enabled);
  }

  async resetSettings() {
    const keepLang = normalizeLang(this.settings && this.settings.uiLanguage);
    this.settings = normalizeSettings({ uiLanguage: keepLang });
    this.cancelDeskLampMemorySaveTimer();
    this._deskLampMemoryDirty = false;
    this.deskLampMemory = normalizeDeskLampMemory(this.settings.deskLampMemory);
    if (this.core && this.core.groupLamps) {
      for (const entry of this.core.groupLamps.values()) {
        if (entry && entry.lamp && !entry.lamp.destroyed) {
          entry.lamp.baseU = null;
          entry.lamp.joints = null;
          entry.lamp.manualAngleDeg = null;
          entry.lamp._lastAppliedRev = 0;
          entry.lamp.invalidateLayoutCache();
        }
      }
    }
    this.audio.stopTelegraph();
    await this.saveSettings();
    if (
      this.settingTab &&
      this.settingTab.containerEl &&
      this.settingTab.containerEl.isConnected
    ) {
      this.settingTab.display();
    }
    new Notice(this.t("notice.reset"));
  }

  isPureEditActive() {
    const s = this.settings;
    return !!(s && s.enabled && s.pureEditMode);
  }

  async togglePureEditMode() {
    this.settings.pureEditMode = !this.settings.pureEditMode;
    if (this.settings.pureEditMode) {
      if (this.standby) this.standby.onSettingChanged(false);
    } else if (this.settings.renderMachine !== false) {
      if (this.core) this.core.markEditStagesAnimateOnReady();
    }
    await this.saveSettings();
    if (
      this.settingTab &&
      this.settingTab.containerEl &&
      this.settingTab.containerEl.isConnected
    ) {
      this.settingTab.display();
    }
    new Notice(
      this.t(
        this.settings.pureEditMode ? "notice.pureEditOn" : "notice.pureEditOff",
      ),
    );
  }

  async toggleMode() {
    const s = this.settings;
    s.enabled = !s.enabled;
    if (!s.enabled) {
      this.audio.stopTelegraph();
    }
    await this.saveSettings();
    new Notice(this.t(this.settings.enabled ? "notice.modeOn" : "notice.modeOff"));
    if (this.settings.enabled && !this.settings.pureEditMode) {
      this.scheduleCursorSync(true);
    }
  }

  getFirstRoomForMachineStyle(style) {
    return resolveRoomGroup(this.settings, style).activeList[0];
  }

  async applyMachineStyleChange(next, { showNotice = false } = {}) {
    const s = this.settings;
    const wasLit = !!s.lighting || !!this._relightAfterMachineSwap;
    const mode = this.lighting
      ? this.lighting.getLightSource()
      : s.lightSource || "carriage";
    const firstRoom = this.getFirstRoomForMachineStyle(next);

    s.machineStyle = next;
    if (this.ink) this.ink.onMachineStyleChange(next);
    s.room = firstRoom;

    if (wasLit && mode === "carriage" && s.renderMachine !== false && !s.pureEditMode) {
      // 文字聚焦开灯状态：先关灯，待旧机下撤、新机升起到位后再开灯并落定配套组首项
      s.lighting = false;
      this._relightAfterMachineSwap = true;
      this._relightTargetRoom = firstRoom;
    } else {
      // 复古台灯 / 窗格日影：不关灯；原本关灯则保持关灯
      this._relightAfterMachineSwap = false;
      this._relightTargetRoom = null;
      s.lighting = wasLit;
    }

    this.syncVoiceForMachineStyle(next);
    await this.saveSettings();

    // 若当前没有活跃的编辑态 3D 换机过渡（例如在阅读视图或未开启打字机），立即收尾防止卡在关灯态
    const activeStage = this.activeStage();
    if (
      this._relightAfterMachineSwap &&
      (!activeStage || activeStage.isReading || !activeStage.hasPendingMachineSwap())
    ) {
      this._relightAfterMachineSwap = false;
      s.room = this._relightTargetRoom || firstRoom;
      this._relightTargetRoom = null;
      s.lighting = true;
      await this.saveSettings();
    }

    if (
      this.settingTab &&
      this.settingTab.containerEl &&
      this.settingTab.containerEl.isConnected
    ) {
      this.settingTab.display();
    }
    if (showNotice) {
      new Notice(this.t("notice.machineSwitched", { name: this.t("opt.machine." + next) }));
    }
  }

  async cycleMachineStyle() {
    const s = this.settings;
    const order = ["classic", "braun", "hermes"];
    const cur = order.includes(s.machineStyle) ? s.machineStyle : "classic";
    const next = order[(order.indexOf(cur) + 1) % order.length];
    await this.applyMachineStyleChange(next, { showNotice: true });
  }

  async toggleLamp() {
    if (this.isNativeViewport()) return;
    this._relightAfterMachineSwap = false;
    this._relightTargetRoom = null;
    if (this.lighting) {
      await this.lighting.setLighting(!this.settings.lighting, { playSound: true });
      return;
    }
    this.settings.lighting = !this.settings.lighting;
    await this.saveSettings();
  }

  syncVoiceForMachineStyle(style) {
    const s = this.settings;
    if (s.voice === "telegraph") return;
    if (style === "braun") {
      s.voice = "braun";
    } else if (style === "hermes") {
      s.voice = "hermes";
    } else if (s.voice === "braun" || s.voice === "hermes") {
      s.voice = "standard";
    }
  }

  getExistingSixPresets() {
    return this.lampPopover ? this.lampPopover.getPresets() : [];
  }

  getActiveLampMode() {
    return this.lighting ? this.lighting.getLightSource() : "desk-lamp";
  }

  refreshLampHoverDockState() {
    if (this.lampPopover) this.lampPopover.refreshState();
  }

  clearLampHoverTimer() {
    if (this.lampPopover) this.lampPopover.clearTimers();
  }

  hideLampHoverToolbarNow() {
    if (this.lampPopover) this.lampPopover.hideNow();
  }

  showLampHoverToolbar(anchorBtn, leaf) {
    if (this.lampPopover) this.lampPopover.scheduleOpen(anchorBtn, leaf);
  }

  syncLampHoverWhenLightStateChanges() {
    if (this.lampPopover) this.lampPopover.syncWhenLightStateChanges();
  }

  scheduleHideLampHoverToolbar() {
    if (this.lampPopover) this.lampPopover.scheduleHide();
  }

  bindLampHoverToolbar(btn, leaf) {
    if (this.lampPopover) this.lampPopover.bindButton(btn, leaf);
  }

  destroyLampHoverToolbar() {
    if (this.lampPopover) this.lampPopover.destroy();
  }

  async toggleSound() {
    this.settings.sound = !this.settings.sound;
    if (this.settings.sound) this.audio.unlock();
    else this.audio.stopTelegraph();
    await this.saveData(this.settings);
    new Notice(this.t(this.settings.sound ? "notice.soundOn" : "notice.soundOff"));
  }

  async toggleBackground() {
    this.settings.renderBackground = false;
    new Notice(this.t("notice.betaBackgroundLocked"));
  }

  async repairInkMarks() {
    const view = this.getActiveView();
    if (!view || !view.file) {
      new Notice(this.t("notice.inkNeedFile"));
      return;
    }
    const cm = this.getCM(view);
    if (!cm) {
      new Notice(this.t("notice.inkNeedEdit"));
      return;
    }
    try {
      const count = await this.ink.repairFile(view.file.path, cm);
      new Notice(
        count > 0
          ? this.t("notice.inkRepaired", { count })
          : this.t("notice.inkNoRecord"),
      );
    } catch (err) {
      console.warn("Typewriter Prelude: ink repair failed.", err);
      new Notice(this.t("notice.inkFailed"));
    }
  }

  async cycleInk() {
    if (!this.ink) return;
    await this.ink.cycle({ showNotice: true });
  }

  async cycleTypingFeel() {
    const cur = normalizeFeelMode(this.settings && this.settings.typingFeel);
    const next = VALID_FEEL_MODES[(VALID_FEEL_MODES.indexOf(cur) + 1) % VALID_FEEL_MODES.length];
    await this.applyConfig({ typingFeel: next }, "feel", { refreshSettingsTab: true });
    new Notice(
      this.t("notice.typingFeel", { name: this.t("opt.typingFeel." + next) }),
    );
  }

  getMarkdownLeaves() {
    return this.app.workspace.getLeavesOfType("markdown");
  }
  getActiveView() {
    return this.app.workspace.getActiveViewOfType(MarkdownView);
  }
  getActiveMarkdownLeaf() {
    const activeView = this.getActiveView();
    if (activeView && activeView.leaf) return activeView.leaf;
    if (typeof this.app.workspace.getMostRecentLeaf === "function") {
      const recent = this.app.workspace.getMostRecentLeaf();
      if (recent && recent.view instanceof MarkdownView) return recent;
    }
    return null;
  }
  getCM(view) {
    try {
      return view && view.editor ? view.editor.cm : null;
    } catch (_) {
      return null;
    }
  }

  isInsideActiveEditor(event) {
    const cm = this.getCM(this.getActiveView());
    const content = cm && cm.contentDOM;
    return !!(
      content &&
      event &&
      event.target &&
      (content === event.target || content.contains(event.target))
    );
  }

  activeStage() {
    const leaf = this.getActiveMarkdownLeaf();
    return leaf ? this.stages.get(leaf) || null : null;
  }

  syncMachineStyleButton(leaf, isReading) {
    if (!leaf || !leaf.view || typeof leaf.view.addAction !== "function")
      return;
    let btn = this.modeToggleButtons.get(leaf);
    if (!btn || !btn.isConnected) {
      btn = leaf.view.addAction("type", this.t("action.switchMachine"), () =>
        this.cycleMachineStyle(),
      );
      btn.addClass("tn-machine-style-action");
      applyTypewriterOutlineIcon(btn);
      this.modeToggleButtons.set(leaf, btn);
    } else if (!btn.querySelector("svg")) {
      applyTypewriterOutlineIcon(btn);
    }
    const show =
      !!this.settings.enabled &&
      !isReading &&
      !this.settings.pureEditMode &&
      this.settings.renderMachine !== false;
    const curStyle = this.settings.machineStyle || "classic";
    btn.style.display = show ? "" : "none";
    btn.toggleClass("is-active", show && curStyle !== "classic");
    const nextLabel =
      curStyle === "classic"
        ? this.t("action.switchToBraun")
        : curStyle === "braun"
          ? this.t("action.switchToHermes")
          : this.t("action.switchToClassic");
    btn.setAttr("aria-label", nextLabel);
  }

  syncLampButton(leaf) {
    if (!leaf || !leaf.view || typeof leaf.view.addAction !== "function")
      return;
    let btn = this.lampButtons.get(leaf);
    if (!btn || !btn.isConnected) {
      btn = leaf.view.addAction("lightbulb", "", () => this.toggleLamp());
      btn.addClass("tn-lamp-action");
      this.lampButtons.set(leaf, btn);
      this.bindLampHoverToolbar(btn, leaf);
    }
    const showLampBtn = this.settings.enabled && !this.isNativeViewport();
    const isOn = showLampBtn && this.settings.lighting;
    btn.toggleClass("is-active", isOn);
    if (isOn) {
      btn.removeAttribute("aria-label");
      btn.removeAttribute("title");
    } else {
      btn.setAttr("aria-label", this.t("action.turnOnLamp"));
    }
    btn.style.display = showLampBtn ? "" : "none";
    if (!showLampBtn) this.hideLampHoverToolbarNow();
  }

  getOrCreateLeafSurface(leaf, host) {
    return this.core ? this.core.getOrCreateLeafSurface(leaf, host) : null;
  }

  destroyLeafSurface(leaf) {
    if (this.core) this.core.destroyLeafSurface(leaf);
  }

  resolveStageBox(totalWidth, editorLeft = null) {
    return this.core
      ? this.core.resolveStageBox(totalWidth, editorLeft)
      : { x: 0, width: Math.max(160, Math.round(totalWidth || 0)), leftWing: 0, rightWing: 0 };
  }

  syncSiblingView(host, isReading, activeStage, settings, room, paper) {
    if (this.core) this.core.syncSiblingView(host, isReading, activeStage, settings, room, paper);
  }

  refreshViews() {
    if (this.core) this.core.refreshViews();
  }

  onKeyDown(event) {
    if (!this.settings.enabled || !this.isInsideActiveEditor(event)) return;
    if (this.core) this.core.cancelPageTransition();
    if (this.ink && !(event.ctrlKey || event.metaKey || event.altKey)) this.ink.markUserInput();
    const stage = this.activeStage();
    if (!stage) return;
    if (this.standby && this.standby.isStageInStandby(stage)) return;
    if (stage.feel) stage.feel.clearUserScrollGuard();
    const modified = event.ctrlKey || event.metaKey || event.altKey;
    const isSpace = event.key === " " || event.code === "Space";
    const isBackspace = event.key === "Backspace" || event.code === "Backspace";
    const isDelete = event.key === "Delete" || event.code === "Delete";
    const isImeTextKey =
      (event.key && event.key.length === 1 && event.key !== " ") ||
      /^(Key[A-Z]|Digit[0-9]|Numpad[0-9]|NumpadAdd|NumpadSubtract|NumpadDivide|NumpadDecimal|Minus|Equal|BracketLeft|BracketRight|Backslash|Semicolon|Quote|Backquote|Comma|Period|Slash|IntlRo|IntlYen)$/.test(
        event.code || "",
      );
    const isComposing =
      event.isComposing ||
      this.isComposingText ||
      (event.key === "Process" &&
        /^(Key[A-Z]|Digit[0-9])$/.test(event.code || ""));
    const char = resolveTelegraphChar(event);
    if (isComposing) {
      if (modified) return;
      if (isSpace) {
        this.audio.play("space", event.repeat, stage.pan());
        stage.strike(0.75);
      } else if (isBackspace || isDelete) {
        this.audio.play("backspace", event.repeat, stage.pan());
        stage.strike(0.55);
      } else if (
        event.key === "Enter" ||
        event.code === "Enter" ||
        event.code === "NumpadEnter"
      ) {
        this.audio.play("commit", event.repeat, stage.pan());
        stage.strike(0.8);
      } else if (
        event.key === "ArrowLeft" ||
        event.key === "ArrowRight" ||
        event.code === "ArrowLeft" ||
        event.code === "ArrowRight"
      ) {
        this.audio.play("nudge", event.repeat, stage.pan());
      } else if (
        event.key === "ArrowUp" ||
        event.key === "ArrowDown" ||
        event.code === "ArrowUp" ||
        event.code === "ArrowDown"
      ) {
        this.audio.play("history", event.repeat, stage.pan());
      } else if (event.key === "Tab" || event.code === "Tab") {
        this.audio.play("tab", event.repeat, stage.pan());
        stage.strike(0.5);
      } else if (isImeTextKey) {
        this.audio.play("key", event.repeat, stage.pan(), char);
        stage.strike(0.8);
      }
      return;
    }
    if (
      event.key === "Enter" ||
      event.code === "Enter" ||
      event.code === "NumpadEnter"
    ) {
      this.audio.play("return", event.repeat, stage.pan());
      stage.carriageReturn();
      this.resetMarginBellState();
    } else if (isBackspace || isDelete) {
      this.audio.play("backspace", event.repeat, stage.pan());
      stage.strike(0.55);
    } else if (
      event.key === "ArrowLeft" ||
      event.key === "ArrowRight" ||
      event.code === "ArrowLeft" ||
      event.code === "ArrowRight"
    ) {
      this.audio.play("nudge", event.repeat, stage.pan());
    } else if (
      event.key === "ArrowUp" ||
      event.key === "ArrowDown" ||
      event.code === "ArrowUp" ||
      event.code === "ArrowDown"
    ) {
      this.audio.play("history", event.repeat, stage.pan());
    } else if (event.key === "Tab" || event.code === "Tab") {
      this.audio.play("tab", event.repeat, stage.pan());
      stage.strike(0.5);
    } else if (isSpace) {
      if (!modified) {
        this.audio.play("space", event.repeat, stage.pan());
        stage.strike(0.75);
      }
    } else if (isImeTextKey && !modified) {
      this.audio.play("key", event.repeat, stage.pan(), char);
      stage.strike(1);
    }
    this.scheduleCursorSync(true);
  }

  isMarginBellEnabled() {
    const s = this.settings;
    return !!(s && s.enabled && s.sound && s.marginBell !== false);
  }

  onBeforeInput(event) {
    if (!this.isMarginBellEnabled() || !this.isInsideActiveEditor(event)) return;
    const stage = this.activeStage();
    if (!stage || stage.isReading) return;
    if (this.standby && this.standby.isStageInStandby(stage)) return;
    const type = event.inputType || "";
    if (type === "insertParagraph" || type === "insertLineBreak") {
      this.resetMarginBellState();
      return;
    }
    if (
      type === "insertFromPaste" ||
      type === "insertFromDrop" ||
      type === "historyUndo" ||
      type === "historyRedo"
    ) {
      this._marginBellPending = null;
      if (this._marginBellRaf) {
        cancelAnimationFrame(this._marginBellRaf);
        this._marginBellRaf = 0;
      }
      return;
    }
    if (
      event.isComposing ||
      this.isComposingText ||
      type === "insertCompositionText"
    ) {
      return;
    }
    if (type.startsWith("delete")) {
      this.scheduleMarginBellCheck(stage, { disarmOnly: true });
      return;
    }
    if (type === "insertText" || type === "insertReplacementText") {
      const data = typeof event.data === "string" ? event.data : "";
      if (!data || /^\s+$/.test(data)) return;
      this.scheduleMarginBellCheck(stage);
    }
  }

  resetMarginBellState() {
    this._lastMarginBellLock = null;
    this._compStartMarginSnap = null;
    this._marginBellPending = null;
    this._marginBellPadCache = null;
    if (this._marginBellRaf) {
      cancelAnimationFrame(this._marginBellRaf);
      this._marginBellRaf = 0;
    }
  }

  _getLineHorizontalPadding(el) {
    if (!el) return { padL: 0, padR: 0 };
    const cls = el.className || "";
    const cache = this._marginBellPadCache;
    if (cache && cache.el === el && cache.cls === cls) {
      return cache;
    }
    const style = getComputedStyle(el);
    const next = {
      el,
      cls,
      padL: parseFloat(style.paddingLeft) || 0,
      padR: parseFloat(style.paddingRight) || 0,
    };
    this._marginBellPadCache = next;
    return next;
  }

  isSameVisualRow(snap, lock) {
    if (!snap || !lock) return false;
    if (snap.filePath !== lock.filePath) return false;
    if (snap.lineNum !== lock.lineNum) return false;
    if (snap.relBasis !== lock.relBasis) return false;
    const tol = Math.max(8, Math.min(snap.lineH, lock.lineH) * 0.45);
    return Math.abs(snap.relTop - lock.relTop) <= tol;
  }

  captureVisualLineSnapshot() {
    const view = this.getActiveView();
    const cm = this.getCM(view);
    if (!cm || !cm.contentDOM || !cm.state || !cm.state.selection) return null;
    if (this.getNestedEditorCaretRect(cm)) return null;
    try {
      const pos = cm.state.selection.main.head;
      const lineNum = cm.state.doc.lineAt(pos).number;
      const rect =
        cm.coordsAtPos(pos, -1) ||
        cm.coordsAtPos(pos, 1) ||
        cm.coordsAtPos(pos);
      if (!rect) return null;
      let lineEl = null;
      try {
        const domPos = cm.domAtPos(pos);
        const rawNode = domPos && domPos.node;
        const el =
          rawNode && rawNode.nodeType === 3 ? rawNode.parentElement : rawNode;
        if (el && typeof el.closest === "function") {
          lineEl = el.closest(".cm-line");
        }
      } catch (_) {}
      const hostEl = lineEl || cm.contentDOM;
      const hostRect = hostEl.getBoundingClientRect();
      if (!hostRect || hostRect.width < 40) return null;
      const pad = this._getLineHorizontalPadding(hostEl);
      const textLeft = hostRect.left + pad.padL;
      const textRight = hostRect.right - pad.padR;
      const textWidth = Math.max(40, textRight - textLeft);
      const lineH = Math.max(12, rect.bottom - rect.top);
      const charW =
        Number.isFinite(cm.defaultCharacterWidth) && cm.defaultCharacterWidth > 0
          ? cm.defaultCharacterWidth
          : Math.max(7, lineH * 0.45);
      const triggerPx = Math.min(clamp(charW * 2.1, 16, 26), textWidth * 0.045);
      const disarmPx = Math.max(triggerPx + charW * 4.5, textWidth * 0.12);
      const remainingPx = textRight - rect.right;
      const filePath = (view && view.file && view.file.path) || "";
      return {
        filePath,
        lineNum,
        relBasis: lineEl ? "line" : "content",
        relTop: rect.top - hostRect.top,
        lineH,
        caretRight: rect.right,
        remainingPx,
        triggerPx,
        disarmPx,
        inBellZone: remainingPx <= triggerPx,
      };
    } catch (_) {
      return null;
    }
  }

  runMarginBellCheck(pending) {
    if (!this.isMarginBellEnabled() || this.isComposingText || !pending) return;
    const { stage, snap, disarmOnly } = pending;
    if (!stage || stage.destroyed || stage.isReading) return;
    const after = this.captureVisualLineSnapshot();
    if (!after) return;
    if (disarmOnly) {
      if (
        after.remainingPx >= after.disarmPx &&
        this.isSameVisualRow(after, this._lastMarginBellLock)
      ) {
        this._lastMarginBellLock = null;
      }
      return;
    }
    const softWrapped =
      !!snap &&
      after.filePath === snap.filePath &&
      after.lineNum === snap.lineNum &&
      after.relBasis === snap.relBasis &&
      after.relTop - snap.relTop > Math.max(8, snap.lineH * 0.52);
    if (softWrapped) {
      if (!this.isSameVisualRow(snap, this._lastMarginBellLock)) {
        this._lastMarginBellLock = after.inBellZone ? after : snap;
        this.audio.play("bell", false, stage.pan());
      }
      return;
    }
    const movedForward =
      !snap ||
      after.lineNum !== snap.lineNum ||
      after.caretRight > snap.caretRight + 0.5;
    if (!movedForward) return;
    if (after.inBellZone) {
      if (!this.isSameVisualRow(after, this._lastMarginBellLock)) {
        this._lastMarginBellLock = after;
        this.audio.play("bell", false, stage.pan());
      }
    } else if (
      after.remainingPx >= after.disarmPx &&
      this.isSameVisualRow(after, this._lastMarginBellLock)
    ) {
      this._lastMarginBellLock = null;
    }
  }

  scheduleMarginBellCheck(stage, opts = {}) {
    if (!this.isMarginBellEnabled() || !stage) return;
    const disarmOnly = !!opts.disarmOnly;
    if (!this._marginBellPending) {
      const snap = disarmOnly
        ? null
        : opts.snap || this.captureVisualLineSnapshot();
      this._marginBellPending = { stage, snap, disarmOnly };
    } else {
      this._marginBellPending.stage = stage;
      if (!disarmOnly) {
        this._marginBellPending.disarmOnly = false;
        if (opts.snap) {
          this._marginBellPending.snap = opts.snap;
        } else if (!this._marginBellPending.snap) {
          this._marginBellPending.snap = this.captureVisualLineSnapshot();
        }
      }
    }
    if (this._marginBellRaf) return;
    this._marginBellRaf = requestAnimationFrame(() => {
      this._marginBellRaf = 0;
      const pending = this._marginBellPending;
      this._marginBellPending = null;
      if (!pending) return;
      this.runMarginBellCheck(pending);
    });
  }

  scheduleCursorSync(recenter) {
    if (!this.settings.enabled || this.isPureEditActive()) return;
    this.pendingCaretRecenter = this.pendingCaretRecenter || recenter;
    if (this.alignmentScheduled) return;
    this.alignmentScheduled = true;
    const add = (fn) => {
      const id = requestAnimationFrame(() => {
        this.frames.delete(id);
        fn();
      });
      this.frames.add(id);
    };
    add(() => {
      const shouldRecenter = this.pendingCaretRecenter;
      this.pendingCaretRecenter = false;
      this.alignmentScheduled = false;
      this.syncCaret(shouldRecenter);
    });
  }

  /* tn-patch:table-editing-v1 */
  getNestedEditorCaretRect(cm) {
    if (!cm || !cm.contentDOM) return null;
    const activeEl = document.activeElement;
    if (!activeEl || activeEl === cm.contentDOM || !cm.contentDOM.contains(activeEl)) {
      return null;
    }
    const nestedEditor = activeEl.closest(".cm-editor");
    if (!nestedEditor || nestedEditor === cm.dom) return null;
    const domSel = window.getSelection();
    if (domSel && domSel.rangeCount > 0) {
      try {
        const range = domSel.getRangeAt(0).cloneRange();
        range.collapse(false);
        const rects = range.getClientRects();
        if (rects && rects.length > 0) {
          const r = rects[rects.length - 1];
          if (r && (r.height > 0 || r.top > 0 || r.left > 0)) return r;
        }
        const br = range.getBoundingClientRect();
        if (br && (br.height > 0 || br.top > 0 || br.left > 0)) return br;
        let node = range.startContainer;
        if (node && node.nodeType === 3) node = node.parentElement;
        if (node && node.nodeType === 1) {
          const lineEl = node.closest(".cm-line") || node;
          const lr = lineEl.getBoundingClientRect();
          if (lr && lr.height > 0) {
            const padL = parseFloat(getComputedStyle(lineEl).paddingLeft) || 0;
            const x = lr.left + padL;
            return { left: x, right: x, top: lr.top, bottom: lr.bottom };
          }
        }
      } catch (_) {}
    }
    const fallbackEl = activeEl.querySelector(".cm-activeLine, .cm-line") || activeEl;
    const fr = fallbackEl.getBoundingClientRect();
    if (fr && fr.height > 0) {
      const padL = parseFloat(getComputedStyle(fallbackEl).paddingLeft) || 0;
      const x = fr.left + padL;
      return { left: x, right: x, top: fr.top, bottom: fr.bottom };
    }
    return null;
  }

  syncCaret(recenter, opts = {}) {
    if (!this.settings.enabled || this.isPureEditActive()) return;
    const preferSmooth = !!(opts && opts.preferSmooth);
    const instantCursor = !!(opts && opts.instantCursor);
    const view = this.getActiveView();
    const cm = this.getCM(view);
    const leaf = (view && view.leaf) || this.getActiveMarkdownLeaf();
    if (!cm || !cm.scrollDOM || !cm.state || !cm.state.selection || !leaf)
      return;
    const source = view.containerEl.querySelector(".markdown-source-view");
    if (!source) return;
    const stage = this.stages.get(leaf);
    if (!stage) return;
    if (this.standby && this.standby.isStageInStandby(stage)) return;
    if (this.core && this.core.isPageTransitioning(leaf)) {
      if (recenter) this.core.markPageTransitionRecenterDeferred();
      return;
    }
    try {
      const sel = cm.state.selection.main;
      const pos = sel.head;
      const assoc = sel.assoc || 1;
      const nestedCaret = this.getNestedEditorCaretRect(cm);
      let initialCaret =
        nestedCaret ||
        cm.coordsAtPos(pos, assoc) ||
        cm.coordsAtPos(pos, -assoc) ||
        cm.coordsAtPos(pos);
      if (!initialCaret && typeof cm.lineBlockAt === "function" && cm.contentDOM) {
        const block = cm.lineBlockAt(pos);
        if (block) {
          const contentRect = cm.contentDOM.getBoundingClientRect();
          const docTop = Number.isFinite(cm.documentTop) ? cm.documentTop : contentRect.top;
          const top = docTop + block.top;
          const bottom = docTop + Math.max(block.bottom, block.top + (cm.defaultLineHeight || 20));
          const xFallback = contentRect.left + Math.min(40, contentRect.width * 0.25);
          initialCaret = { left: xFallback, right: xFallback, top, bottom };
        }
      }
      if (!initialCaret) return;
      const viewport = cm.scrollDOM.getBoundingClientRect();
      const editorRect = cm.dom.getBoundingClientRect();
      const y = (initialCaret.top + initialCaret.bottom) / 2;
      const requestedTarget =
        viewport.top +
        cm.scrollDOM.clientHeight * (this.settings.cursorPosition / 100);
      const paperTarget = stage.machineLayout
        ? editorRect.top +
          stage.machineLayout.text.height -
          (initialCaret.bottom - initialCaret.top) / 2 -
          2
        : requestedTarget;
      const target = Math.min(requestedTarget, paperTarget);
      const delta = y - target;
      let appliedScrollDelta = 0;
      if (recenter && Math.abs(delta) > 1.25) {
        if (stage.feel) {
          const isHoldingPage = !!(
            this.core &&
            typeof this.core.isPageHolding === "function" &&
            this.core.isPageHolding(leaf)
          );
          appliedScrollDelta = stage.feel.scrollTo(
            cm.scrollDOM,
            cm.scrollDOM.scrollTop + delta,
            { instant: (!preferSmooth && !stage.feel.hasCursorSample) || isHoldingPage },
          );
        } else {
          const prevScroll = cm.scrollDOM.scrollTop;
          const max = Math.max(
            0,
            cm.scrollDOM.scrollHeight - cm.scrollDOM.clientHeight,
          );
          cm.scrollDOM.scrollTop = clamp(prevScroll + delta, 0, max);
          appliedScrollDelta = cm.scrollDOM.scrollTop - prevScroll;
        }
      }
      const x = (initialCaret.left + initialCaret.right) * 0.5 - editorRect.left;
      const caretBottom = initialCaret.bottom - appliedScrollDelta - editorRect.top;
      stage.setCursor(
        x,
        caretBottom,
        Math.max(1, initialCaret.bottom - initialCaret.top),
        { instant: instantCursor },
      );
    } catch (_) {
      /* Obsidian/CodeMirror may be between editor transactions. */
    }
  }
}

class NocturneStage {
  constructor(plugin, leaf, source, editor, isReading = false, surface = null) {
    this.plugin = plugin;
    this.leaf = leaf;
    this.source = source;
    this.editor = editor;
    this.isReading = isReading;
    this.surface = surface;
    this.canvasHost = (surface && surface.canvasHost) || this.source;
    this.active = true;
    this.destroyed = false;
    this.lifeScope = new LifecycleScope("NocturneStage");
    this._cancelWebglResize = null;
    this._unbindScroll = null;
    if (surface) {
      this.backdropCanvas = surface.backdropCanvas;
      this.wingsCanvas = surface.wingsCanvas;
      this.theaterWings = surface.theaterWings;
      this.paperCanvas = surface.paperCanvas;
      this.lightCanvas = surface.lightCanvas;
      this.paperBackdrop = surface.paperBackdrop;
      this.paperLight = surface.paperLight;
      this.glowLayer = surface.glowLayer;
    } else {
      this.backdropCanvas = document.createElement("canvas");
      this.backdropCanvas.className = "tn-backdrop-layer";
      this.paperCanvas = document.createElement("canvas");
      this.paperCanvas.className = "tn-paper-layer";
      this.lightCanvas = document.createElement("canvas");
      this.lightCanvas.className = "tn-light-layer";
      this.canvasHost.append(this.backdropCanvas, this.paperCanvas, this.lightCanvas);
      this.paperBackdrop = new PaperBackdropLayer(this.backdropCanvas);
      this.paperLight = PaperLight.create(this.paperCanvas, () => {
        if (!this.destroyed && this.active) this.renderLight();
      });
      this.glowLayer = new GlowLayer(this.lightCanvas);
    }

    this.feel = new TypingFeelController({
      initialX: editor.clientWidth * 0.5,
      initialY: editor.clientHeight * 0.44,
      getMode: () => this.plugin && this.plugin.settings && this.plugin.settings.typingFeel,
      isReducedMotion: () => !!(this.plugin && this.plugin.settings && this.plugin.settings.reducedMotion),
      isDustActive: () => {
        const s = this.plugin && this.plugin.settings;
        return !!(s && s.enabled && s.lighting && s.dust && !s.reducedMotion && s.displayMode !== "native" && s.displayMode !== "kindle");
      },
      onRender: ({ light, rail }) => {
        if (this.destroyed || !this.active) return;
        if (light) this.renderLight();
        if (rail) this.renderRail();
      },
    });
    this.cursor = this.feel.cursor;
    this.lifeScope.add(() => {
      if (this.feel) {
        this.feel.destroy();
        this.feel = null;
      }
    }, "feel");
    // 3D 打字机宿主已由 PreludeCore 按 TabGroup 级共享常驻托管
    this._machineGroupKey = null;
    this._deferredMachineEnsure = false;
    if (!this.isReading && plugin && plugin.core && typeof plugin.core.bindStageMachine === "function") {
      plugin.core.bindStageMachine(this);
    }
    this.lifeScope.add(() => {
      if (this.plugin && this.plugin.core && typeof this.plugin.core.unbindStageMachine === "function") {
        this.plugin.core.unbindStageMachine(this);
      }
    }, "machineHost");
    const coreMotion = this.plugin && this.plugin.core && this.plugin.core.motion;
    if (coreMotion && typeof coreMotion.on === "function") {
      const offPageIdle = coreMotion.on("page:idle", (evt) => {
        if (this.destroyed || !this.active) return;
        if (evt && evt.leaf && evt.leaf !== this.leaf) return;
        if (this.paperBackdrop) {
          this.renderLight();
        }
        if (
          this.machineHost &&
          (this.machineHost.isTransitioning() ||
            this.machineHost.isSliding() ||
            !this.machineHost.desiredVisible)
        ) {
          this._deferredMachineEnsure = false;
          return;
        }
        const needsWake = !!(
          this.machineHost &&
          !this.isReading &&
          this.getCaps().canRenderMachine &&
          !this.machineHost.isReady() &&
          this.machineHost.state !== "compiling" &&
          this.machineHost.state !== "swapping"
        );
        if (this._deferredMachineEnsure || needsWake || (this.machineHost && this.machineHost.isReady())) {
          this.ensureMachineResources({ invalidateMetrics: true });
        }
      });
      this.lifeScope.add(offPageIdle, "motionPageIdle");
    }

    // 复古台灯已由 PreludeCore 按 TabGroup 级共享托管，此处仅绑定当前活跃上下文
    this._lampGroupKey = null;
    if (plugin && plugin.core && typeof plugin.core.bindStageDeskLamp === "function") {
      plugin.core.bindStageDeskLamp(this);
    }
    this.focusTracker = this.isReading
      ? new ReadingFocusTracker({
          sourceEl: this.source,
          isReducedMotion: () =>
            !!(
              this.plugin &&
              this.plugin.settings &&
              this.plugin.settings.reducedMotion
            ),
          onUpdate: () => {
            if (this.destroyed || !this.active) return;
            this.lastDust = performance.now();
            this.scheduleRender({ light: true });
          },
        })
      : null;
    const cm = this.isReading ? null : plugin.getCM(leaf.view);
    this.scrollDOM = cm && cm.scrollDOM;
    this.scrollHandler = () => {
      if (this.isPureEdit()) return;
      if (!this.isReading && this.plugin.settings.enabled) {
        const smoothScrolling = !!(this.feel && this.feel.isSmoothScrolling());
        this.scheduleRender({
          light: true,
          rail: this.isMachineReady() && !smoothScrolling,
        });
        if (!smoothScrolling) {
          plugin.scheduleCursorSync(false);
        }
        return;
      }
      plugin.scheduleCursorSync(false);
    };
    this.lifeScope.add(() => {
      if (this.plugin && this.plugin.core && typeof this.plugin.core.unbindStageDeskLamp === "function") {
        this.plugin.core.unbindStageDeskLamp(this);
      }
    }, "deskLamp");
    this.lifeScope.add(() => {
      if (this.focusTracker) {
        this.focusTracker.destroy();
        this.focusTracker = null;
      }
    }, "focusTracker");
    if (this.scrollDOM) {
      this._unbindScroll = this.lifeScope.listen(
        this.scrollDOM,
        "scroll",
        this.scrollHandler,
        { passive: true },
      );
      this.feel.attachScrollDOM(this.scrollDOM);
    }
    this.resizeObserver = new ResizeObserver(() => {
      if (this.isMachineTransitioning()) return;
      if (this._suppressInitialResize) return;
      this.resize({ fromObserver: true });
    });
    this.resizeObserver.observe(this.editor);
    this.lifeScope.add(() => {
      if (this.resizeObserver) this.resizeObserver.disconnect();
    }, "resizeObserver");
    const initRect = this.editor.getBoundingClientRect();
    if (initRect.width >= 10 && initRect.height >= 10) {
      this._suppressInitialResize = false;
      this.update(plugin.settings);
    } else {
      this._suppressInitialResize = true;
      this.lifeScope.raf(() => {
        if (this.destroyed) return;
        this._suppressInitialResize = false;
        this.resize();
        this.update(plugin.settings);
      });
    }
  }

  get deskLamp() {
    if (this.destroyed || !this.active || !this.plugin || !this.plugin.core) return null;
    return typeof this.plugin.core.getDeskLampForStage === "function"
      ? this.plugin.core.getDeskLampForStage(this)
      : null;
  }

  get machineHost() {
    if (this.destroyed || !this.active || this.isReading || !this.plugin || !this.plugin.core) return null;
    return typeof this.plugin.core.getMachineHostForStage === "function"
      ? this.plugin.core.getMachineHostForStage(this)
      : null;
  }

  cancelScheduledRender() {
    if (this.feel) this.feel.cancelScheduledRender();
  }

  scheduleRender({ light = false, rail = false } = {}) {
    if (this.destroyed || !this.active || !this.feel) return;
    this.feel.requestRender({ light, rail });
  }

  syncScrollBinding() {
    if (this.isReading || this.destroyed) return;
    const cm = this.plugin.getCM(this.leaf.view);
    const latestScrollDOM = cm && cm.scrollDOM;
    if (latestScrollDOM === this.scrollDOM) return;
    if (this._unbindScroll) {
      this._unbindScroll();
      this._unbindScroll = null;
    }
    this.scrollDOM = latestScrollDOM || null;
    if (this.scrollDOM) {
      this._unbindScroll = this.lifeScope.listen(
        this.scrollDOM,
        "scroll",
        this.scrollHandler,
        { passive: true },
      );
    }
    if (this.feel) this.feel.attachScrollDOM(this.scrollDOM);
  }

  getCaps(settings = this.plugin && this.plugin.settings) {
    const isDeferred = !!(
      this.plugin &&
      this.plugin.standby &&
      this.plugin.standby.isMachineDeferred(this)
    );
    return deriveStageCaps(settings, {
      isReading: this.isReading,
      isDeferred,
    });
  }

  isPureEdit() {
    return this.getCaps().isPureEdit;
  }

  get machineReady() {
    return !!(this.machineHost && this.machineHost.isReady());
  }

  isMachineReady() {
    return !!(this.machineHost && this.machineHost.isReady());
  }

  isMachineTransitioning() {
    return !!(this.machineHost && this.machineHost.isTransitioning());
  }

  hasPendingMachineSwap() {
    return !!(this.machineHost && this.machineHost.hasPendingSwap());
  }

  markMachineAnimateOnReady() {
    if (this.machineHost) this.machineHost.markAnimateOnReady();
  }

  suspendMachine(opts = {}) {
    if (this.machineHost) this.machineHost.suspend(opts);
  }

  suspendMachineWebGL(opts = {}) {
    this.suspendMachine(opts);
  }

  animateMachineExit() {
    if (this.machineHost) this.machineHost.exit();
  }

  animateMachineEnter() {
    if (this.machineHost) this.machineHost.enter();
  }

  kickInkControl() {
    if (this.feel) this.feel.kickInk();
  }

  setActive(active) {
    const wasActive = this.active;
    this.active = active;
    // 共享台灯与共享 3D 机身的显隐/升降由 PreludeCore 按 TabGroup 统一裁决，单个舞台切失活不再误撤硬件
    if (active && this.plugin && this.plugin.core) {
      if (typeof this.plugin.core.bindStageDeskLamp === "function") {
        this.plugin.core.bindStageDeskLamp(this);
      }
      if (!this.isReading && typeof this.plugin.core.bindStageMachine === "function") {
        this.plugin.core.bindStageMachine(this);
      }
    }
    if (!active && this.paperBackdrop) this.paperBackdrop.pause();
    if (this.focusTracker) this.focusTracker.setActive(active);
    if (this.feel) this.feel.setActive(active);
    if (active && !wasActive) this._skipNextLampAnim = true;
    if (!active && this._cancelWebglResize) {
      this._cancelWebglResize();
      this._cancelWebglResize = null;
    }
    this._hasMountedOnce = true;
  }

  update(settings) {
    if (this.destroyed) return;
    /* tn-patch:closed-mode-machine-guard-v1 */
    this.source.classList.toggle("tn-mode-off", !settings.enabled);
    const pureEdit = this.isPureEdit();
    this.source.classList.toggle("tn-pure-edit", pureEdit);
    if (!settings.enabled || pureEdit) {
      if (this.machineHost) this.machineHost.suspend({ force: true });
      if (this.feel) {
        this.feel.cancelSmoothScroll(0);
        this.feel.snapToTargets();
      }
    } else if (this.active && this.machineHost && this.machineHost.desiredVisible) {
      this.machineHost.setPaused(false);
    }
    if (settings.reducedMotion && this.feel) {
      this.feel.snapToTargets();
    }
    const room = resolveActiveRoom(settings);
    const paper = resolveActivePaper(settings);
    const caps = this.getCaps(settings);
    applyStageThemeAttrs(this.source, {
      settings,
      room,
      paper,
      caps,
      inkColor: this.plugin && this.plugin.ink ? this.plugin.ink.getCurrent() : "default",
      boldInk: this.plugin && typeof this.plugin.resolveBoldInkValue === "function" ? this.plugin.resolveBoldInkValue() : "",
    });
    this.resize();
    this.syncDustAnimation();
  }

  // 职责拆分 1：纯几何测量与画布/CSS 布局投影（不触发 3D 机型重建）
  syncLayout() {
    if (this.destroyed || !this.active) return null;
    const rect = this.editor.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return null;
    const hostRect = this.canvasHost.getBoundingClientRect();
    const offsetX = rect.left - hostRect.left;
    const offsetY = rect.top - hostRect.top;
    const dpr = window.devicePixelRatio || 1;
    const ratio = Math.min(2, dpr);
    const w = Math.max(1, Math.floor(rect.width * ratio));
    const h = Math.max(1, Math.floor(rect.height * ratio));
    this.renderRatio = ratio;
    const sizedCanvases = [this.paperCanvas, this.lightCanvas];
    for (const canvas of sizedCanvases) {
      if (canvas !== this.paperCanvas || !this.paperLight) {
        if (canvas.width !== w) canvas.width = w;
        if (canvas.height !== h) canvas.height = h;
      }
      canvas.style.left = offsetX + "px";
      canvas.style.top = offsetY + "px";
      canvas.style.right = "auto";
      canvas.style.bottom = "auto";
      canvas.style.width = rect.width + "px";
      canvas.style.height = rect.height + "px";
    }
    const stageBox = this.plugin && typeof this.plugin.resolveStageBox === "function"
      ? this.plugin.resolveStageBox(rect.width, rect.left)
      : null;
    const caps = this.getCaps();
    this.machineLayout = machineLayout(rect.width, rect.height, this.isReading, stageBox, caps.hideMachine);
    if (this.machineHost) {
      this.machineHost.resize(rect, offsetX, offsetY, ratio, this.machineLayout);
    }
    if (this.wingsCanvas && this.theaterWings) {
      this.wingsCanvas.style.left = offsetX + "px";
      this.wingsCanvas.style.top = offsetY + "px";
      this.wingsCanvas.style.right = "auto";
      this.wingsCanvas.style.bottom = "auto";
      this.wingsCanvas.style.width = rect.width + "px";
      this.wingsCanvas.style.height = rect.height + "px";
      this.theaterWings.resize(rect.width, rect.height, ratio);
    }
    const feedViewH =
      (this.scrollDOM && this.scrollDOM.clientHeight) ||
      rect.height ||
      this.machineLayout.height;
    const projected = projectStageLayout(this.source, {
      layout: this.machineLayout,
      viewWidth: rect.width,
      viewHeight: rect.height,
      feedViewHeight: feedViewH,
      settings: this.plugin.settings,
      caps,
    });
    this._paperFeedPadTop = projected.feedPadTop;
    this._paperFeedTopMargin = projected.feedTopMargin;
    const paperLeft = projected.paperLeft;
    const paperRight = projected.paperRight;
    /* tn-patch:backdrop-align-paper-border-v1 */
    if (this.backdropCanvas && this.paperBackdrop) {
      const backdropW = Math.max(1, paperRight - paperLeft);
      this.backdropCanvas.style.left = offsetX + paperLeft + "px";
      this.backdropCanvas.style.top = offsetY + "px";
      this.backdropCanvas.style.right = "auto";
      this.backdropCanvas.style.bottom = "auto";
      this.backdropCanvas.style.width = backdropW + "px";
      this.backdropCanvas.style.height = rect.height + "px";
      try {
        const pz = getComputedStyle(this.paperCanvas).zIndex;
        if (pz && pz !== "auto") this.backdropCanvas.style.zIndex = pz;
      } catch (_) {}
      this.paperBackdrop.resize(backdropW, rect.height, ratio);
    }
    this.glowLayer.resize(rect.width, rect.height, ratio);
    if (this.deskLamp) this.deskLamp.resize();
    if (this.focusTracker)
      this.focusTracker.updateBounds(
        this.editor,
        rect,
        this.machineLayout.sheet,
      );
    const prevW = this._lastResizeW;
    const prevH = this._lastResizeH;
    const dimsChanged =
      Number.isFinite(prevW) &&
      Number.isFinite(prevH) &&
      (Math.abs(rect.width - prevW) > 0.5 || Math.abs(rect.height - prevH) > 0.5);
    this._lastResizeW = rect.width;
    this._lastResizeH = rect.height;
    return { dimsChanged };
  }

  // 职责拆分 2：独立唤醒/刷新 3D 打字机资源，绝不被换页同尺寸早退误杀
  ensureMachineResources({ invalidateMetrics = false, renderLight = false } = {}) {
    if (this.destroyed || !this.active) return;
    this._deferredMachineEnsure = false;
    if (invalidateMetrics && this.machineHost) {
      this.machineHost.cachedMetrics = null;
    }
    if (!this.machineLayout) return;
    this.configureMachine();
    this.renderRail();
    if (renderLight) {
      this.renderLight();
    }
  }

  resize(opts = {}) {
    if (this.destroyed || !this.active) return;
    const core = this.plugin && this.plugin.core;
    const pageHolding = !!(
      core &&
      typeof core.isPageHolding === "function" &&
      core.isPageHolding(this.leaf)
    );
    const pageAnimating = !!(
      core &&
      typeof core.isPageTransitioning === "function" &&
      core.isPageTransitioning(this.leaf)
    );
    if (pageHolding || pageAnimating) {
      const curW = this.editor.offsetWidth || this.editor.clientWidth || 0;
      const curH = this.editor.offsetHeight || this.editor.clientHeight || 0;
      const hasPrevSize =
        Number.isFinite(this._lastResizeW) &&
        Number.isFinite(this._lastResizeH);
      const sameSize =
        hasPrevSize &&
        Math.abs(curW - this._lastResizeW) <= 4 &&
        Math.abs(curH - this._lastResizeH) <= 4;
      if (sameSize) {
        if (pageHolding) {
          // 同尺寸 holding 跳过重复 DOM 投影，但立即唤醒挂起的 3D 打字机模型
          this.ensureMachineResources();
        } else {
          // 滑移中 DOM 带 transform，延后至 page:idle 统一刷新以防坐标偏移
          this._deferredMachineEnsure = true;
        }
        return;
      }
      if (pageAnimating || hasPrevSize) {
        core.cancelPageTransition();
      }
    }
    const layoutResult = this.syncLayout();
    if (!layoutResult) return;
    const deferHeavyWebGL = !!(
      opts &&
      opts.fromObserver &&
      this._hasInitialWebGLBuild &&
      layoutResult.dimsChanged
    );
    if (deferHeavyWebGL) {
      if (this._cancelWebglResize) {
        this._cancelWebglResize();
        this._cancelWebglResize = null;
      }
      this._cancelWebglResize = this.lifeScope.timeout(() => {
        this._cancelWebglResize = null;
        if (this.destroyed || !this.active) return;
        this.ensureMachineResources();
        this.renderPaperSurface();
        this.renderLight();
      }, 120);
      this.renderLight();
      this.renderRail();
    } else {
      if (this._cancelWebglResize) {
        this._cancelWebglResize();
        this._cancelWebglResize = null;
      }
      this._hasInitialWebGLBuild = true;
      this.ensureMachineResources();
      this.renderPaperSurface();
      this.renderLight();
    }
  }
  syncPaperFeedMetrics(editorRect) {
    if (this.destroyed || !this.source) return;
    const settings = this.plugin && this.plugin.settings;
    const caps = this.getCaps(settings);
    const viewH =
      (this.scrollDOM && this.scrollDOM.clientHeight) ||
      (editorRect && editorRect.height) ||
      (this.machineLayout && this.machineLayout.height) ||
      0;
    const feed = projectPaperFeedMetrics(this.source, {
      layout: this.machineLayout,
      viewHeight: viewH,
      settings,
      caps,
    });
    this._paperFeedPadTop = feed.feedPadTop;
    this._paperFeedTopMargin = feed.feedTopMargin;
  }

  configureMachine() {
    if (this.machineHost) this.machineHost.configure();
  }

  refreshMachineRendering() {
    if (this.machineHost) this.machineHost.refreshRendering();
  }

  renderPaperSurface() {
    if (this.destroyed || !this.paperLight || !this.machineLayout) return;
    if (this.plugin && typeof this.plugin.isNativeViewport === "function" && this.plugin.isNativeViewport()) return;
    const width = this.machineLayout.width;
    const height = this.machineLayout.height;
    const sheet = this.machineLayout.sheet;
    const left = clamp(sheet.x, 0, width);
    const top = clamp(sheet.y, 0, height);
    const right = clamp(sheet.x + sheet.width, left, width);
    const bottom = clamp(sheet.y + sheet.height, top, height);
    const rect = { x: left, y: top, width: right - left, height: bottom - top };
    const paper = resolveActivePaper(this.plugin.settings);
    const spec = {
      width,
      height,
      pixelRatio: this.renderRatio || 1,
      paper,
      texture: 0.5,
      rect,
    };
    const key = JSON.stringify([
      this.plugin.settings.displayMode,
      !!this.plugin.settings.kindleDarkMode,
      this.plugin.settings.paper,
      paper.color,
      width,
      height,
      spec.pixelRatio,
      paper.surface,
      rect,
    ]);
    const prevKey = this.surface ? this.surface.paperSurfaceKey : this.paperSurfaceKey;
    if (key === prevKey) return;
    if (this.surface) this.surface.paperSurfaceKey = key;
    this.paperSurfaceKey = key;
    try {
      this.paperLight.build(spec);
    } catch (error) {
      console.error(
        "Typewriter Prelude: paper surface could not be built; using the plain paper colour.",
        error,
      );
    }
  }

  renderLight() {
    if (this.feel) this.feel.clearDirty({ light: true });
    if (this.destroyed || !this.machineLayout) return;
    const settings = this.plugin.settings;
        const isNativeViewport = !!(settings.enabled && settings.displayMode === "native");
    if (isNativeViewport) {
      if (this.deskLamp) this.deskLamp.hideImmediate();
      if (this.focusTracker) this.focusTracker.setEnabled(false);
      if (this.theaterWings) {
        this.theaterWings.sync({ enabled: false, leftWing: 0, rightWing: 0, deskTopY: 0, palette: settings.theaterCurtain || "burgundy", lighting: false, intensity: 0, isReading: !!this.isReading });
      }
      if (this.paperBackdrop) {
        this.paperBackdrop.sync({ mode: "none", visible: false, paperTop: 0, tankHeight: 0, lighting: false, intensity: 0, reducedMotion: true });
      }
      if (this.source) {
        this.source.classList.remove("tn-paper-ready", "tn-paper-extend-bottom");
        this.source.style.removeProperty("--tn-paper-shaded");
      }
      const nativeHostEl = this.leaf && this.leaf.view && this.leaf.view.containerEl;
      if (nativeHostEl) {
        nativeHostEl.classList.remove("tn-surface-paper-ready");
        nativeHostEl.style.removeProperty("--tn-paper-shaded");
      }
      this.glowLayer.render({ lamp: false, rect: { x: 0, y: 0, width: 0, height: 0 } });
      return;
    }
    const isKindle = !!(settings.enabled && settings.displayMode === "kindle");
    const paper = resolveActivePaper(settings);
    const room = resolveActiveRoom(settings);
    const layout = this.machineLayout;
    const width = layout.width;
    const height = layout.height;
    const sheet = layout.sheet;
    const left = clamp(sheet.x, 0, width);
    const top = clamp(sheet.y, 0, height);
    const right = clamp(sheet.x + sheet.width, left, width);
    const bottom = clamp(sheet.y + sheet.height, top, height);
    const rect = { x: left, y: top, width: right - left, height: bottom - top };
    if (rect.width <= 0 || rect.height <= 0) {
      this.glowLayer.render({ lamp: false, rect });
      return;
    }

    const isLit = !!settings.lighting;
    const strength = isLit ? clamp(Number(settings.filterStrength) || 0, 0, 500) : 0;
    const lightQuality = settings.lightQuality === "classic" ? "classic" : "eyecare-hd";
    const isEyeCare = lightQuality === "eyecare-hd";
    const filterAmount =
      isLit && settings.filterStyle === "hokkaido-blue-hour" ? strength / 500 : 0;
    const blueTint = toUnit("#a9c1ed");
    const lampColor = toUnit(room.lamp).map(
      (value, index) =>
        value * (1 - filterAmount) + blueTint[index] * filterAmount,
    );
    let source = this.plugin.lighting
      ? typeof this.plugin.lighting.getEffectiveLightSource === "function"
        ? this.plugin.lighting.getEffectiveLightSource(this.isReading)
        : this.plugin.lighting.getLightSource()
      : settings.lightSource === "carriage" ||
          settings.lightSource === "moonlight"
        ? settings.lightSource
        : "desk-lamp";
    const caps = this.getCaps(settings);
    if (!caps.canUseCarriageLight && source === "carriage") {
      source = "desk-lamp";
    }
    const roomFallbackSource = room.source;
    const roomFallbackPosition = room.position;
    const position =
      source === "desk-lamp"
        ? ROOMS["midnight-study"].position
        : source === "moonlight"
          ? ROOMS["moonlit-poetry"].position
          : ROOMS["paper-and-ink"].position;
    const intensity = settings.lighting
      ? clamp(settings.lightIntensity, 0, 100) / 100
      : 0;
    let effectivePosition = position;
    let effectiveTarget = null;
    const showDeskLamp = !!(
      this.active &&
      settings.enabled &&
      settings.lighting &&
      source === "desk-lamp" &&
      !isKindle
    );
    if (this.deskLamp) {
      const skipAnim = !!this._skipNextLampAnim;
      this._skipNextLampAnim = false;
      this.deskLamp.sync({
        visible: showDeskLamp,
        modelHidden: settings.realisticDeskLamp === false,
        room,
        intensity,
        finish: resolveDeskLampFinish(settings),
        reducedMotion: !!settings.reducedMotion,
        instant: skipAnim,
      });
      if (showDeskLamp) {
        const coords = this.deskLamp.getLightCoords(rect);
        if (coords) {
          effectivePosition = coords.position;
          effectiveTarget = coords.target;
        }
      }
    }
    const pointerFocus = !!(
      this.isReading &&
      this.active &&
      settings.enabled &&
      settings.lighting &&
      source === "carriage" &&
      this.focusTracker &&
      !isKindle
    );
    if (this.focusTracker) this.focusTracker.setEnabled(pointerFocus);
    const focusCoords = pointerFocus
      ? this.focusTracker.getSheetCoords(rect)
      : null;
    const rig = buildRig(
      {
        source: showDeskLamp ? "desk-lamp" : source,
        position: effectivePosition,
        target: effectiveTarget,
        intensity,
        spread: 74,
        softness: 0.65,
        aim: 0,
        reach: 1,
        window: { x: 0.5, y: 0.38, columns: 3, rows: 2, slant: 0 },
      },
      {
        light: { source: roomFallbackSource, position: roomFallbackPosition },
      },
      {
        width: rect.width,
        height: rect.height,
        headX: focusCoords
          ? focusCoords.x
          : clamp(this.cursorX() - rect.x, 0, rect.width),
        railY: focusCoords
          ? focusCoords.y
          : clamp(layout.bailY - sheet.y + 12 - rect.y, 0, rect.height),
        pointerFocus,
        isReading: !!this.isReading,
        typingBottomY: clamp(layout.text.height - rect.y, 0, rect.height),
      },
    );
    const effectiveRig = isKindle
      ? {
          source: "frontlight",
          position: [rect.width * 0.5, rect.height * 0.5, rect.height],
          direction: [0, 0, -1],
          cosOuter: 0,
          cosInner: 1,
          exposure: 1,
          window: { x: rect.width * 0.5, y: rect.height * 0.5, width: rect.width, height: rect.height, columns: 3, rows: 2, softness: 8, skew: 0 },
        }
      : rig;
    const { ambient, ambientTint, shadedPaper } = computeAmbientPaperState({
      settings,
      room,
      paper,
      source: isKindle ? "frontlight" : source,
    });
    if (this.source) {
      this.source.style.setProperty("--tn-paper-shaded", shadedPaper);
    }
    const hostEl = this.leaf && this.leaf.view && this.leaf.view.containerEl;
    if (hostEl) {
      hostEl.style.setProperty("--tn-paper-shaded", shadedPaper);
    }
    if (
      this.active &&
      this.plugin &&
      this.plugin.core &&
      typeof this.plugin.core.syncGlobalPrepaint === "function" &&
      width > 0
    ) {
      this.plugin.core.syncGlobalPrepaint({
        room,
        paper,
        shadedPaper,
        stageHost: this.canvasHost,
        paperLeftPct: width >= 260 ? ((left / width) * 100).toFixed(3) + "%" : undefined,
        paperRightPct: width >= 260 ? ((right / width) * 100).toFixed(3) + "%" : undefined,
      });
    }
    const scrollTop =
      !this.isReading && this.scrollDOM
        ? Math.max(0, this.scrollDOM.scrollTop || 0)
        : 0;
    const usePhysicalFeed = caps.canPhysicalFeed;
    const rawPaperTop = usePhysicalFeed
      ? Math.max(
          0,
          (this._paperFeedPadTop || 0) -
            (this._paperFeedTopMargin || 56) -
            scrollTop,
        )
      : 0;
    const maxPaperTop = Math.max(0, rect.y + rect.height - 24);
    const paperTop = usePhysicalFeed ? clamp(rawPaperTop, 0, maxPaperTop) : 0;
    const mh = this.machineHost;
    const machineSettledVisible = !!(
      mh &&
      mh.desiredVisible &&
      mh.isReady() &&
      !mh.isSliding() &&
      !mh.isTransitioning()
    );
    const revealPaperBottom = !!(layout.machine && !machineSettledVisible);
    if (this.source) {
      this.source.classList.toggle("tn-paper-extend-bottom", revealPaperBottom);
    }
    const isHermesCarriage =
      !this.isReading &&
      !this.isPureEdit() &&
      settings.machineStyle === "hermes" &&
      rig.source === "carriage";
    const frame = {
      rig: effectiveRig,
      lamp: settings.enabled,
      lighting: settings.enabled && isLit,
      tint: isLit ? (isKindle ? [1, 1, 1] : lampColor) : [0, 0, 0],
      ambient,
      ambientTint,
      relief: isKindle ? 0.55 : 1,
      grain: isKindle ? 0.035 : 0.08,
      time: 0,
      soft: false,
      lightGain: isKindle
        ? 1
        : isEyeCare && isLit && !paper.dark
          ? (isHermesCarriage ? 0.9 : 1.14)
          : (isHermesCarriage ? 0.8 : 1),
      paperTop,
      scrollY: usePhysicalFeed ? scrollTop : 0,
      extendPaperToBottom: revealPaperBottom,
    };
    const paperRendered = !!(this.paperLight && this.paperLight.render(frame));
    if (this.source) {
      this.source.classList.toggle("tn-paper-ready", paperRendered);
    }
    if (hostEl) {
      hostEl.classList.toggle("tn-surface-paper-ready", paperRendered);
    }
    const renderWings = settings.renderBackground !== false;
    if (this.theaterWings) {
      this.theaterWings.sync({
        enabled: !!(settings.enabled && renderWings),
        leftWing: layout.leftWing || 0,
        rightWing: layout.rightWing || 0,
        deskTopY: layout.machineTop || height * 0.72,
        palette: settings.theaterCurtain || "burgundy",
        lighting: !!settings.lighting,
        intensity,
        isReading: !!this.isReading,
      });
    }
    if (this.paperBackdrop) {
      const core = this.plugin && this.plugin.core;
      // 仅在 page-holding 期暂停纸顶背景（防止隐叶 scrollTop 瞬时归零误触发）；进入 page-animating 后在 z-index:20 舞台幕后就绪，供新卡同步抓拍实现零弹跳揭幕
      const groupPageHolding = !!(
        core &&
        core.motion &&
        typeof core.motion.isGroupPageBusy === "function" &&
        core.motion.isGroupPageBusy(this.leaf && this.leaf.parent) &&
        typeof core.motion.isPageHolding === "function" &&
        core.motion.isPageHolding()
      );
      const baseTankH = Math.max(
        96,
        Math.round(
          (this._paperFeedPadTop || 0) - (this._paperFeedTopMargin || 56),
        ) + 4,
      );
      this.paperBackdrop.sync({
        mode: settings.paperBackdrop || "aquarium",
        visible: usePhysicalFeed && paperTop > 0.5 && !groupPageHolding,
        paperTop,
        tankHeight: baseTankH,
        lighting: !!settings.lighting,
        intensity,
        reducedMotion: !!settings.reducedMotion,
      });
    }

    const rgb = lampColor.map((value) => Math.round(value * 255));
    const pool = paper.dark
      ? lampColor.map((value, index) =>
          Math.min(255, Math.round(value * toUnit(paper.color)[index] * 600)),
        )
      : rgb;
    const glowRect = revealPaperBottom
      ? { ...rect, height: Math.max(rect.height, height - rect.y) }
      : rect;
    this.glowLayer.render({
      rig: effectiveRig,
      quality: lightQuality,
      lamp: !isKindle && (settings.enabled && settings.lighting),
      rgb: rgb.join(", "),
      poolRgb: pool.join(", "),
      appearance: paper.dark ? "dark" : "light",
      intensity,
      carriageGlareScale: isHermesCarriage ? 0 : 1,
      particles: settings.dust && !settings.reducedMotion ? 0.45 : 0,
      cursorGlow: 0,
      cursor: null,
      time: performance.now() / 1000,
      rect: glowRect,
    });
  }

  resolveRoomForMachine() {
    return resolveRoomGroup(this.plugin.settings);
  }

  renderRail() {
    if (this.feel) this.feel.clearDirty({ rail: true });
    if (this.machineHost) this.machineHost.render();
  }

  syncDustAnimation() {
    if (this.feel) this.feel.syncDust();
  }

  setCursor(x, y, lineHeight, opts = null) {
    if (this.isPureEdit()) return;
    const width = this.machineLayout
      ? this.machineLayout.width
      : this.editor.clientWidth;
    const height = this.machineLayout
      ? this.machineLayout.height
      : this.editor.clientHeight;
    if (this.feel) {
      this.feel.setCursorTarget(clamp(x, 0, width), clamp(y, 0, height), lineHeight, opts);
    }
  }
  cursorX() {
    if (!this.feel) return this.cursor.x;
    return this.feel.usesSmoothedHeadX()
      ? this.feel.cursor.x
      : (this.feel.cursorTarget || this.feel.cursor).x;
  }
  pan() {
    return clamp(
      (this.cursor.x / Math.max(1, this.editor.clientWidth)) * 1.4 - 0.7,
      -0.7,
      0.7,
    );
  }
  strike(force) {
    if (this.isPureEdit()) return;
    if (this.machineHost) this.machineHost.advanceSpool(force);
    if (this.feel) this.feel.strike(force);
  }
  carriageReturn() {
    if (this.isPureEdit()) return;
    if (this.machineHost) this.machineHost.carriageReturn(this.cursor.lineHeight);
    this.strike(0.8);
  }
  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this._cancelWebglResize = null;
    this._unbindScroll = null;
    if (this.lifeScope) {
      this.lifeScope.dispose();
    }
    if (this.source) {
      this.source.classList.remove("tn-paper-extend-bottom");
      this.source.style.transition = "";
      this.source.style.opacity = "";
    }
    if (!this.surface) {
      if (this.paperBackdrop) {
        safeCleanup(() => this.paperBackdrop.destroy(), "stage.paperBackdrop.destroy");
      }
      if (this.paperLight) {
        safeCleanup(() => this.paperLight.dispose(), "stage.paperLight.dispose");
      }
      if (this.glowLayer && typeof this.glowLayer.destroy === "function") {
        safeCleanup(() => this.glowLayer.destroy(), "stage.glowLayer.destroy");
      }
      for (const el of [
        this.backdropCanvas,
        this.paperCanvas,
        this.lightCanvas,
      ]) {
        if (el) el.remove();
      }
    }
    this.paperBackdrop = null;
    clearStageElementState(this.source);
  }
}

module.exports = TypewriterNocturnePlugin;
