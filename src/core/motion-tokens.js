/* tn-patch:remove-ios-preset-and-fix-standby-wake-v1 */
/* tn-patch:page-turn-ios-preset-v1 */
/* tn-patch:arch-phase4-final-convergence-v1 */
/* tn-patch:arch-phase1-motion-coordinator-v1 */
"use strict";

// 全插件统一动效令牌（曲线、时长、缓冲上限与 reducedMotion 判定）
const MOTION_TOKENS = Object.freeze({
  pageTurn: Object.freeze({
    ease: "cubic-bezier(0.45, 0, 0.25, 1)",
    durationMs: 460,
    coldDurationMs: 390,
    parallaxRatio: 0.16,
    soundDelayMs: 30,
    coldCompensateStartMs: 120,
    coldCompensateFullMs: 360,
    minWaitSameTabMs: 24,
    minWaitWarmTabMs: 16,
    minWaitColdTabMs: 50,
    imageWaitCapMs: 130,
    coldImageDecodeCapMs: 320,
    coldSettleDelayMs: 80,
    coldQuietFrameMaxMs: 24,
    coldQuietFramesRequired: 2,
    coldEmptyNoteFallbackMs: 460,
    maxWaitSameTabMs: 420,
    maxWaitWarmTabMs: 480,
    maxWaitColdTabMs: 1800,
  }),
  machine: Object.freeze({
    enterMs: 500,
    exitMs: 420,
    swapExitMs: 400,
    swapEnterMs: 520,
    swapRecoverMs: 320,
    easeEnter: "cubic-bezier(0.18, 0.9, 0.28, 1)",
    easeExit: "cubic-bezier(0.22, 0.61, 0.36, 1)",
  }),
  lamp: Object.freeze({
    toggleMs: 500,
    particleMs: 420,
  }),
});

function isReducedMotion(plugin) {
  return !!(plugin && plugin.settings && plugin.settings.reducedMotion);
}

module.exports = { MOTION_TOKENS, isReducedMotion };
