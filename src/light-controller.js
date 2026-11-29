'use strict';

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
  }

  getLightSource() {
    const s = this.plugin.settings || {};
    return normalizeLightSource(s.lightSource || s.readingLightSource);
  }

  getIntensity() {
    const s = this.plugin.settings || {};
    return clamp(Math.round(Number(s.lightIntensity ?? 80)), 10, 100);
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
    const allIds = ['paper-and-ink', 'midnight-study', 'moonlit-poetry', 'braun-cobalt', 'braun-mercury', 'braun-amber-orange'];
    if (isReading) return allIds;
    const stage = typeof this.plugin.activeStage === 'function' ? this.plugin.activeStage() : null;
    if (stage && typeof stage.resolveRoomForMachine === 'function') {
      const list = stage.resolveRoomForMachine().activeList;
      if (Array.isArray(list) && list.length) return list.slice();
    }
    const s = this.plugin.settings || {};
    const isBraun = (s.machineStyle || 'classic') === 'braun';
    const mode = s.braunLightSet || 'auto';
    const useBraun = mode === 'braun' || (mode === 'auto' && isBraun);
    return useBraun
      ? ['braun-cobalt', 'braun-mercury', 'braun-amber-orange']
      : ['paper-and-ink', 'midnight-study', 'moonlit-poetry'];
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

  async setLightSource(mode, { toggleRealisticLamp = false, playSound = false } = {}) {
    if (this._syncing) return;
    if (playSound) this.playSwitchSound();
    const next = normalizeLightSource(mode);
    const s = this.plugin.settings;
    const current = this.getLightSource();

    if (toggleRealisticLamp && next === 'desk-lamp' && current === 'desk-lamp') {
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

  async setLighting(enabled) {
    if (this._syncing) return;
    const next = !!enabled;
    const s = this.plugin.settings;
    if (s.lighting === next) return;
    s.lighting = next;
    await this.commit({ fullStageUpdate: false });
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
        stage.renderLight();
        stage.renderRail();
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
      for (const stage of this.plugin.stages.values()) {
        if (!stage || stage.destroyed) continue;
        if (fullStageUpdate) stage.update(this.plugin.settings);
        stage.renderLight();
        stage.renderRail();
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
    } finally {
      this._syncing = prevSyncing;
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
    const tick = () => {
      this.rafId = 0;
      if (this.destroyed || !this.active || !this.enabled) return;

      const reduced = typeof this.isReducedMotion === 'function' && this.isReducedMotion();
      if (reduced) {
        this.currentX = this.targetX;
        this.currentY = this.targetY;
        this.onUpdate && this.onUpdate();
        return;
      }

      const dx = this.targetX - this.currentX;
      const dy = this.targetY - this.currentY;
      if (Math.hypot(dx, dy) <= 0.35) {
        this.currentX = this.targetX;
        this.currentY = this.targetY;
        this.onUpdate && this.onUpdate();
        return;
      }

      this.currentX += dx * 0.24;
      this.currentY += dy * 0.24;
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
