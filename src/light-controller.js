/* tn-patch:kpw2026-display-modes-v1 */
/* tn-patch:eyecare-hd-lighting-v1 */
/* tn-patch:pure-edit-mode-v1 */
/* tn-patch:typing-feel-and-smooth-ime-v1 */
/* tn-patch:stage3-render-coalesce-and-state-v1 */
'use strict';

const { ROOMS, ALL_ROOMS, resolveRoomGroup, resolveActivePaper, resolveActiveRoom } = require('./presets.js');
const VALID_LIGHT_SOURCES = ['carriage', 'desk-lamp', 'moonlight'];
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function normalizeLightSource(raw) {
  return VALID_LIGHT_SOURCES.includes(raw) ? raw : 'desk-lamp';
}

class LightingController {
  constructor(plugin) {
    this.plugin = plugin;
    this._syncing = false;
    this._saveTimer = null;
  }

  normalizeSettings() {
    const s = this.plugin.settings;
    if (!s) return;
    const unified = normalizeLightSource(s.lightSource || s.readingLightSource);
    s.lightSource = unified;
    s.readingLightSource = unified;
    s.lightIntensity = clamp(Math.round(Number(s.lightIntensity ?? 80)), 10, 100);
    s.lightQuality = s.lightQuality === 'classic' ? 'classic' : 'eyecare-hd';
  }

  getLightSource() {
    const s = this.plugin.settings || {};
    return normalizeLightSource(s.lightSource || s.readingLightSource);
  }

  getEffectiveLightSource(isReading = false) {
    const mode = this.getLightSource();
    if (
      !isReading &&
      mode === 'carriage' &&
      this.plugin &&
      typeof this.plugin.isPureEditActive === 'function' &&
      this.plugin.isPureEditActive()
    ) {
      return 'desk-lamp';
    }
    return mode;
  }

  getIntensity() {
    const s = this.plugin.settings || {};
    return clamp(Math.round(Number(s.lightIntensity ?? 80)), 10, 100);
  }

  getLightQuality() {
    const s = this.plugin.settings || {};
    return s.lightQuality === 'classic' ? 'classic' : 'eyecare-hd';
  }

  playSwitchSound() {
    const plugin = this.plugin;
    if (!plugin || !plugin.audio || typeof plugin.audio.play !== 'function') return;
    const pan = typeof plugin.activeStage === 'function' && plugin.activeStage()
      ? plugin.activeStage().pan()
      : 0;
    try { plugin.audio.play('switch', false, pan); } catch (_) {}
  }

  /**
   * 获取指定视图下允许显示的灯效 ID 列表：
   * - 阅读视图：全部 6 种灯效
   * - 编辑视图：仅当前打字机配套灯效组（3 种）
   */
  getAllowedRoomIds(isReading = false) {
    if (
      isReading ||
      (this.plugin &&
        typeof this.plugin.isPureEditActive === 'function' &&
        this.plugin.isPureEditActive())
    ) {
      return ALL_ROOMS.slice();
    }
    return resolveRoomGroup(this.plugin.settings).activeList.slice();
  }

  /**
   * 切入编辑视图或切换机型/灯效组时，若当前灯效不在编辑配套列表内则自动对齐首项
   */
  ensureRoomCompatibleForEdit() {
    const s = this.plugin.settings;
    if (!s) return false;
    const allowed = this.getAllowedRoomIds(false);
    if (!allowed.length) return false;
    if (!allowed.includes(s.room)) {
      s.room = allowed[0];
      return true;
    }
    return false;
  }

  async setLightSource(mode, { toggleRealisticLamp = false, playSound = false, isReading = null } = {}) {
    if (this._syncing) return;
    const next = normalizeLightSource(mode);
    const s = this.plugin.settings;
    const resolvedReading =
      typeof isReading === 'boolean'
        ? isReading
        : (() => {
            const view = this.plugin.getActiveView && this.plugin.getActiveView();
            return !!(view && typeof view.getMode === 'function' && view.getMode() === 'preview');
          })();
    const pureEdit =
      !resolvedReading &&
      !!(
        this.plugin &&
        typeof this.plugin.isPureEditActive === 'function' &&
        this.plugin.isPureEditActive()
      );
    if (pureEdit && next === 'carriage') return;
    if (playSound) this.playSwitchSound();
    const effectiveCurrent = this.getEffectiveLightSource(resolvedReading);

    if (toggleRealisticLamp && next === 'desk-lamp' && effectiveCurrent === 'desk-lamp') {
      s.realisticDeskLamp = s.realisticDeskLamp === false ? true : false;
    } else {
      const changed = s.lightSource !== next || s.readingLightSource !== next || (next === 'desk-lamp' && s.realisticDeskLamp === false);
      if (!changed) return;
      s.lightSource = next;
      s.readingLightSource = next;
      if (next === 'desk-lamp') s.realisticDeskLamp = true;
    }

    await this.commit({ fullStageUpdate: false });
  }

  async setRoom(roomId, { playSound = false } = {}) {
    if (this._syncing) return;
    if (playSound) this.playSwitchSound();
    const s = this.plugin.settings;
    if (!roomId || s.room === roomId) return;
    s.room = roomId;
    await this.commit({ fullStageUpdate: true });
  }

  async setLighting(enabled, { playSound = false } = {}) {
    if (this._syncing) return;
    if (playSound) this.playSwitchSound();
    const next = !!enabled;
    const s = this.plugin.settings;
    if (s.lighting === next) return;
    s.lighting = next;
    await this.commit({ fullStageUpdate: false });
  }

  async setLightQuality(quality, { playSound = false } = {}) {
    if (this._syncing) return;
    const next = quality === 'classic' ? 'classic' : 'eyecare-hd';
    const s = this.plugin.settings;
    if (!s || s.lightQuality === next) return;
    if (playSound) this.playSwitchSound();
    s.lightQuality = next;
    await this.commit({ fullStageUpdate: false });
  }

  getKindleBrightness() {
    const s = this.plugin.settings || {};
    const raw = s.kindleDarkMode ? s.kindleDarkBrightness : s.kindleLightBrightness;
    const fallback = s.kindleDarkMode ? 10 : 14;
    const n = Number(raw);
    return Number.isFinite(n) ? clamp(Math.round(n), 0, 24) : fallback;
  }

  getKindleWarmth() {
    const s = this.plugin.settings || {};
    const n = Number(s.kindleWarmth);
    return Number.isFinite(n) ? clamp(Math.round(n), 0, 24) : 8;
  }

  async setKindleDarkMode(dark, { playSound = false } = {}) {
    if (this._syncing) return;
    const s = this.plugin.settings;
    const next = !!dark;
    if (!s || s.kindleDarkMode === next) return;
    if (playSound) this.playSwitchSound();
    s.kindleDarkMode = next;
    await this.commit({ fullStageUpdate: true });
  }

  async setKindleBrightness(value) {
    if (this._syncing) return;
    const next = clamp(Math.round(Number(value)), 0, 24);
    const s = this.plugin.settings;
    if (!s || !Number.isFinite(next)) return;
    const key = s.kindleDarkMode ? "kindleDarkBrightness" : "kindleLightBrightness";
    if (s[key] === next) return;
    this._syncing = true;
    try {
      s[key] = next;
      for (const stage of this.plugin.stages.values()) {
        if (!stage || stage.destroyed) continue;
        if (typeof stage.scheduleRender === "function") {
          stage.scheduleRender({ light: true, rail: true });
        } else {
          stage.renderLight();
          stage.renderRail();
        }
      }
      this.syncUI();
      this._scheduleSave();
    } finally {
      this._syncing = false;
    }
  }

  async setKindleWarmth(value) {
    if (this._syncing) return;
    const next = clamp(Math.round(Number(value)), 0, 24);
    const s = this.plugin.settings;
    if (!s || !Number.isFinite(next) || s.kindleWarmth === next) return;
    this._syncing = true;
    try {
      s.kindleWarmth = next;
      for (const stage of this.plugin.stages.values()) {
        if (!stage || stage.destroyed) continue;
        if (typeof stage.scheduleRender === "function") {
          stage.scheduleRender({ light: true, rail: true });
        } else {
          stage.renderLight();
          stage.renderRail();
        }
      }
      this.syncUI();
      this._scheduleSave();
    } finally {
      this._syncing = false;
    }
  }

  async applyLightingState({ lighting, room, playSound = false } = {}) {
    if (this._syncing) return;
    if (playSound) this.playSwitchSound();
    const s = this.plugin.settings;
    let changed = false;
    let roomChanged = false;
    if (room && Object.prototype.hasOwnProperty.call(ROOMS, room) && s.room !== room) {
      s.room = room;
      changed = true;
      roomChanged = true;
    }
    if (typeof lighting === "boolean" && s.lighting !== lighting) {
      s.lighting = lighting;
      changed = true;
    }
    if (!changed) {
      this.syncUI();
      return;
    }
    await this.commit({ fullStageUpdate: roomChanged });
  }

  async setBraunLightSet(setMode) {
    if (this._syncing) return;
    const s = this.plugin.settings;
    const valid = setMode === "braun" || setMode === "classic" ? setMode : "auto";
    s.braunLightSet = valid;
    const grp = resolveRoomGroup(s);
    if (grp.useBraunSet && !grp.braunRooms.includes(s.room)) {
      s.room = grp.braunRooms[2];
    } else if (!grp.useBraunSet && !grp.classicRooms.includes(s.room)) {
      s.room = grp.classicRooms[0];
    }
    await this.commit({ fullStageUpdate: true });
  }

  async setIntensity(value) {
    if (this._syncing) return;
    const next = clamp(Math.round(Number(value)), 10, 100);
    const s = this.plugin.settings;
    if (!Number.isFinite(next) || s.lightIntensity === next) return;

    this._syncing = true;
    try {
      s.lightIntensity = next;
      for (const stage of this.plugin.stages.values()) {
        if (!stage || stage.destroyed) continue;
        if (typeof stage.scheduleRender === "function") {
          stage.scheduleRender({ light: true, rail: true });
        } else {
          stage.renderLight();
          stage.renderRail();
        }
      }
      this.syncUI();
      this._scheduleSave();
    } finally {
      this._syncing = false;
    }
  }

  _scheduleSave() {
    if (this._saveTimer) clearTimeout(this._saveTimer);
    this._saveTimer = setTimeout(() => {
      this._saveTimer = null;
      this.plugin.saveData(this.plugin.settings).catch(() => {});
    }, 150);
  }

  async commit({ fullStageUpdate = false } = {}) {
    this._syncing = true;
    try {
      if (this._saveTimer) {
        clearTimeout(this._saveTimer);
        this._saveTimer = null;
      }
      await this.plugin.saveData(this.plugin.settings);
      if (fullStageUpdate && this.plugin.settings.enabled) {
        const roomCfg = resolveActiveRoom(this.plugin.settings);
        const paperCfg = resolveActivePaper(this.plugin.settings);
        for (const leaf of this.plugin.getMarkdownLeaves()) {
          if (leaf && leaf.view && leaf.view.containerEl) {
            leaf.view.containerEl.style.setProperty('--tn-room', roomCfg.room);
            leaf.view.containerEl.style.setProperty('--tn-paper', paperCfg.color);
            leaf.view.containerEl.style.setProperty('--tn-ink', paperCfg.ink);
          }
        }
      }
      for (const stage of this.plugin.stages.values()) {
        if (!stage || stage.destroyed) continue;
        if (fullStageUpdate) {
          stage.update(this.plugin.settings);
        } else {
          stage.renderLight();
          stage.renderRail();
        }
      }
      this.plugin.updateStatus();
      for (const leaf of this.plugin.getMarkdownLeaves()) {
        this.plugin.syncLampButton(leaf);
      }
      this.syncUI();
    } finally {
      this._syncing = false;
    }
  }

  syncUI() {
    const plugin = this.plugin;
    const s = plugin.settings || {};

    if (typeof plugin.refreshLampHoverDockState === 'function') {
      plugin.refreshLampHoverDockState();
    }
    if (typeof plugin.syncLampHoverWhenLightStateChanges === 'function' && (!s.enabled || !s.lighting)) {
      plugin.hideLampHoverToolbarNow && plugin.hideLampHoverToolbarNow();
    }

    const tab = plugin.settingTab;
    if (!tab || !tab.containerEl || !tab.containerEl.isConnected) return;

    const prevSyncing = this._syncing;
    this._syncing = true;
    try {
      if (tab.lightingToggle) tab.lightingToggle.setValue(!!s.lighting);
      if (tab.lightSourceDropdown) tab.lightSourceDropdown.setValue(this.getLightSource());
      if (tab.roomDropdown && s.room) tab.roomDropdown.setValue(s.room);
      if (tab.lightIntensitySlider) tab.lightIntensitySlider.setValue(this.getIntensity());
      if (tab.lightQualityDropdown) tab.lightQualityDropdown.setValue(this.getLightQuality());
      if (tab.kindleDarkToggle) tab.kindleDarkToggle.setValue(!!s.kindleDarkMode);
      if (tab.kindleBrightnessSlider) tab.kindleBrightnessSlider.setValue(this.getKindleBrightness());
      if (tab.kindleWarmthSlider) tab.kindleWarmthSlider.setValue(this.getKindleWarmth());
    } finally {
      this._syncing = prevSyncing;
    }
  }

  destroy() {
    if (this._saveTimer) {
      clearTimeout(this._saveTimer);
      this._saveTimer = null;
    }
  }
}

class ReadingFocusTracker {
  constructor({ sourceEl, isReducedMotion, onUpdate }) {
    this.sourceEl = sourceEl;
    this.isReducedMotion = isReducedMotion;
    this.onUpdate = onUpdate;

    this.active = true;
    this.enabled = false;
    this.destroyed = false;
    this.listening = false;

    this.hasPointer = false;
    this.targetX = 0;
    this.targetY = 0;
    this.currentX = 0;
    this.currentY = 0;
    this.rafId = 0;
    this._lastTickTs = 0;

    this.editorRect = null;
    this.sheetBounds = null;

    this._onPointerEnter = () => {
      if (this.editorEl && this.editorEl.isConnected) {
        this.editorRect = this.editorEl.getBoundingClientRect();
      }
    };

    this._onPointerMove = (e) => {
      if (!this.enabled || !this.active || this.destroyed) return;
      if (!this.editorRect && this.editorEl && this.editorEl.isConnected) {
        this.editorRect = this.editorEl.getBoundingClientRect();
      }
      if (!this.editorRect) return;

      const x = clamp(e.clientX - this.editorRect.left, 0, this.editorRect.width);
      const y = clamp(e.clientY - this.editorRect.top, 0, this.editorRect.height);

      if (!this.hasPointer) {
        this.hasPointer = true;
        this.currentX = x;
        this.currentY = y;
      }
      this.targetX = x;
      this.targetY = y;
      this._schedule();
    };
  }

  updateBounds(editorEl, editorRect, sheetBounds) {
    this.editorEl = editorEl;
    this.editorRect = editorRect;
    this.sheetBounds = sheetBounds;
    if (!this.hasPointer && editorRect) {
      this.targetX = editorRect.width * 0.5;
      this.targetY = editorRect.height * 0.42;
      this.currentX = this.targetX;
      this.currentY = this.targetY;
    }
  }

  setActive(active) {
    this.active = !!active;
    if (!this.active) this._stopRaf();
    this._syncListener();
  }

  setEnabled(enabled) {
    const next = !!enabled;
    if (this.enabled === next) return;
    this.enabled = next;
    if (!this.enabled) this._stopRaf();
    this._syncListener();
  }

  getSheetCoords(rect) {
    if (!this.hasPointer) {
      return { x: rect.width * 0.5, y: rect.height * 0.42 };
    }
    return {
      x: clamp(this.currentX - rect.x, 0, rect.width),
      y: clamp(this.currentY - rect.y, 0, rect.height)
    };
  }

  _syncListener() {
    if (!this.sourceEl) return;
    const shouldListen = !this.destroyed && this.active && this.enabled;
    if (shouldListen && !this.listening) {
      this.sourceEl.addEventListener('pointerenter', this._onPointerEnter, { passive: true });
      this.sourceEl.addEventListener('pointermove', this._onPointerMove, { passive: true });
      this.listening = true;
    } else if (!shouldListen && this.listening) {
      this.sourceEl.removeEventListener('pointerenter', this._onPointerEnter);
      this.sourceEl.removeEventListener('pointermove', this._onPointerMove);
      this.listening = false;
    }
  }

  _schedule() {
    if (this.rafId || this.destroyed || !this.active || !this.enabled) return;
    const tick = (now) => {
      this.rafId = 0;
      if (this.destroyed || !this.active || !this.enabled) return;

      const dt = this._lastTickTs ? clamp((now - this._lastTickTs) / 1000, 0.001, 0.05) : 1 / 60;
      this._lastTickTs = now;

      const reduced = typeof this.isReducedMotion === 'function' && this.isReducedMotion();
      if (reduced) {
        this.currentX = this.targetX;
        this.currentY = this.targetY;
        this._lastTickTs = 0;
        this.onUpdate && this.onUpdate();
        return;
      }

      const dx = this.targetX - this.currentX;
      const dy = this.targetY - this.currentY;
      if (Math.hypot(dx, dy) <= 0.35) {
        this.currentX = this.targetX;
        this.currentY = this.targetY;
        this._lastTickTs = 0;
        this.onUpdate && this.onUpdate();
        return;
      }

      const alpha = 1 - Math.pow(1 - 0.24, dt * 60);
      this.currentX += dx * alpha;
      this.currentY += dy * alpha;
      this.onUpdate && this.onUpdate();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  _stopRaf() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    this._lastTickTs = 0;
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.enabled = false;
    this.active = false;
    this._stopRaf();
    this._syncListener();
    this.sourceEl = null;
    this.editorEl = null;
  }
}

module.exports = {
  LightingController,
  ReadingFocusTracker,
  normalizeLightSource
};
