/* tn-patch:reading-to-edit-standby-v1 */
"use strict";

// Reading-to-Edit Standby Controller
// 从阅读视图切换至编辑视图后进入静默待机：不拉回旧光标、不播放入场动画、不响应键盘唤醒；
// 仅当用户用鼠标左键重新在编辑区落定光标时正式唤醒打字机并平滑对齐新光标。
class ReadingToEditStandbyController {
  constructor(plugin) {
    this.plugin = plugin;
    this.standbyLeaves = new Map();
    this.pendingPointerDown = null;
    this.ARM_GUARD_MS = 220;
    this.MAX_BLANK_CLICK_DRAG_PX = 8;
    this.eventsBound = false;
  }

  isFeatureEnabled() {
    const s = this.plugin && this.plugin.settings;
    return !!(s && s.enabled && s.deferEditWakeUntilClick !== false);
  }

  isLeafInStandby(leaf) {
    if (!leaf || !this.isFeatureEnabled()) return false;
    return this.standbyLeaves.has(leaf);
  }

  isStageInStandby(stage) {
    if (!stage || stage.isReading) return false;
    return this.isLeafInStandby(stage.leaf);
  }

  isMachineDeferred(stage) {
    return this.isStageInStandby(stage);
  }

  armLeaf(leaf, now = Date.now()) {
    if (!leaf || !this.isFeatureEnabled()) return false;
    this.standbyLeaves.set(leaf, { armedAt: now });
    return true;
  }

  clearLeaf(leaf) {
    if (!leaf) return false;
    if (this.pendingPointerDown && this.pendingPointerDown.leaf === leaf) {
      this.pendingPointerDown = null;
    }
    return this.standbyLeaves.delete(leaf);
  }

  prune(aliveLeaves) {
    if (!aliveLeaves) return;
    for (const leaf of Array.from(this.standbyLeaves.keys())) {
      if (!aliveLeaves.has(leaf)) this.clearLeaf(leaf);
    }
  }

  bindDomEvents() {
    if (this.eventsBound || !this.plugin || typeof this.plugin.registerDomEvent !== "function") {
      return;
    }
    this.eventsBound = true;
    this.plugin.registerDomEvent(
      document,
      "pointerdown",
      (e) => this.onDocumentPointerDown(e),
      true,
    );
    this.plugin.registerDomEvent(
      document,
      "pointerup",
      (e) => this.onDocumentPointerUp(e),
      true,
    );
  }

  resolveEditorClickContext(target, clientX) {
    if (!target || !this.standbyLeaves.size) return null;
    for (const leaf of this.standbyLeaves.keys()) {
      if (!leaf || !leaf.view) continue;
      const cm = this.plugin.getCM(leaf.view);
      if (!cm || !cm.scrollDOM) continue;
      if (!cm.scrollDOM.contains(target)) continue;
      if (typeof target.closest === "function" && target.closest(".cm-gutters")) {
        return null;
      }
      // 排除点击在垂直滚动条轨道上的拖拽滚动操作
      const scrollRect = cm.scrollDOM.getBoundingClientRect();
      if (Number.isFinite(clientX) && clientX >= scrollRect.left + cm.scrollDOM.clientWidth) {
        return null;
      }
      const inContent = !!(cm.contentDOM && (cm.contentDOM === target || cm.contentDOM.contains(target)));
      return { leaf, cm, inContent };
    }
    return null;
  }

  onDocumentPointerDown(event) {
    if (!event || event.button !== 0 || !this.standbyLeaves.size || !this.isFeatureEnabled()) {
      this.pendingPointerDown = null;
      return;
    }
    const ctx = this.resolveEditorClickContext(event.target, event.clientX);
    if (!ctx) {
      this.pendingPointerDown = null;
      return;
    }
    this.pendingPointerDown = {
      leaf: ctx.leaf,
      x: event.clientX,
      y: event.clientY,
      inContent: ctx.inContent,
    };
  }

  onDocumentPointerUp(event) {
    const down = this.pendingPointerDown;
    this.pendingPointerDown = null;
    if (!event || event.button !== 0 || !this.standbyLeaves.size || !this.isFeatureEnabled()) {
      return;
    }
    const ctx = this.resolveEditorClickContext(event.target, event.clientX);
    if (!ctx) return;
    if (down && down.leaf !== ctx.leaf) return;

    const info = this.standbyLeaves.get(ctx.leaf);
    if (!info) return;
    if (Date.now() - info.armedAt < this.ARM_GUARD_MS) return;

    // 若起点与落点均不在正文内容区且位移较大，视为非落光标操作
    if (!ctx.inContent && !(down && down.inContent) && down) {
      const moved = Math.hypot(event.clientX - down.x, event.clientY - down.y);
      if (moved > this.MAX_BLANK_CLICK_DRAG_PX) return;
    }

    this.wakeLeaf(ctx.leaf);
  }

  wakeLeaf(leaf) {
    if (!leaf || !this.standbyLeaves.has(leaf)) return false;
    this.standbyLeaves.delete(leaf);
    const stage = this.plugin.stages && this.plugin.stages.get(leaf);
    if (!stage || stage.destroyed || stage.isReading || !stage.active) return false;
    this.applyWakeToStage(stage);
    return true;
  }

  onSettingChanged(enabled) {
    if (enabled) return;
    const leaves = Array.from(this.standbyLeaves.keys());
    this.standbyLeaves.clear();
    this.pendingPointerDown = null;
    for (const leaf of leaves) {
      const stage = this.plugin.stages && this.plugin.stages.get(leaf);
      if (stage && !stage.destroyed && !stage.isReading && stage.active) {
        this.applyWakeToStage(stage);
      }
    }
  }

  applyWakeToStage(stage) {
    if (!stage || stage.destroyed || stage.isReading) return;
    const s = this.plugin && this.plugin.settings;
    const shouldShowMachine = !!(s && s.enabled && s.renderMachine !== false);
    if (shouldShowMachine && !stage.machineReady) {
      stage._animateOnFirstReady = true;
    }
    stage.resize();
    if (shouldShowMachine && stage.machineReady && stage.active) {
      stage.animateMachineEnter();
    }
    if (this.plugin && typeof this.plugin.syncCaret === "function") {
      this.plugin.syncCaret(true);
    }
    if (this.plugin && typeof this.plugin.scheduleCursorSync === "function") {
      this.plugin.scheduleCursorSync(true);
    }
  }

  destroy() {
    this.standbyLeaves.clear();
    this.pendingPointerDown = null;
  }
}

module.exports = { ReadingToEditStandbyController };
