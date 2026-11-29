'use strict';

// BRAUN_AUDIO_PRECISION_V2
// 德系精密仪器声学引擎（Dieter Rams / Braun 风格）：
// 温润厚实的静音阻尼微动开关 + 伺服电机平滑复位 + 经典电子仪表纯音

function seededRandom(seed) {
  let x = seed >>> 0;
  return () => {
    x += 0x6d2b79f5;
    let t = x;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createNoiseBuffer(ctx, seconds, rand) {
  const sampleRate = ctx.sampleRate || 44100;
  const len = Math.max(1, Math.ceil(seconds * sampleRate));
  const buffer = ctx.createBuffer(1, len, sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = rand() * 2 - 1;
  }
  return buffer;
}

function applyEnvelope(gainParam, at, peak, decay, attack = 0.0012) {
  const safePeak = Math.max(0.0001, peak);
  gainParam.setValueAtTime(0.0001, at);
  gainParam.linearRampToValueAtTime(safePeak, at + attack);
  gainParam.exponentialRampToValueAtTime(0.0001, at + attack + decay);
}

// 精密声学原语：哑光外壳低频阻尼“笃”声
function playDampedThock(ctx, dest, at, startFreq, endFreq, peak, decay) {
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(startFreq, at);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), at + Math.min(0.024, decay * 0.65));

  filter.type = 'lowpass';
  filter.frequency.value = Math.max(420, startFreq * 2.4);
  filter.Q.value = 0.65;

  applyEnvelope(gain.gain, at, peak, decay, 0.0014);

  osc.connect(filter).connect(gain).connect(dest);
  osc.start(at);
  osc.stop(at + decay + 0.03);
}

// 精密声学原语：窄带微动开关短促干脆触点（无高频毛刺）
function playMicroSwitchClick(ctx, dest, rand, at, freq, peak, decay, q = 2.6) {
  const src = ctx.createBufferSource();
  src.buffer = createNoiseBuffer(ctx, decay + 0.015, rand);

  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = freq;
  bp.Q.value = q;

  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 3400; // 严格截断刺耳高频毛刺

  const gain = ctx.createGain();
  applyEnvelope(gain.gain, at, peak, decay, 0.0006);

  src.connect(bp).connect(lp).connect(gain).connect(dest);
  src.start(at);
  src.stop(at + decay + 0.02);
}

// 精密声学原语：纯净柔和正弦/三角波仪表音
function playWarmTone(ctx, dest, at, freq, peak, decay, type = 'sine', attack = 0.004) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  applyEnvelope(gain.gain, at, peak, decay, attack);
  osc.connect(gain).connect(dest);
  osc.start(at);
  osc.stop(at + decay + attack + 0.04);
}

function synthesizeBraunSound(ctx, dest, kind, rand, now = 0, repeat = false) {
  const vel = repeat ? 0.62 : 1.0;
  const jitter = () => 0.95 + rand() * 0.1;

  // 主总线柔和低通：确保所有博朗音色温润耐听、零刺耳毛刺
  const masterTone = ctx.createBiquadFilter();
  masterTone.type = 'lowpass';
  masterTone.frequency.value = 3800;
  masterTone.Q.value = 0.55;
  masterTone.connect(dest);

  if (kind === 'key') {
    // 温润静音阻尼微动按键：厚实壳体低频 + 极短微动触点 + 极轻内部腔体共鸣
    playDampedThock(ctx, masterTone, now, 255 * jitter(), 128 * jitter(), 0.72 * vel, 0.036);
    playMicroSwitchClick(ctx, masterTone, rand, now + 0.0005, 1680 * jitter(), 0.28 * vel, 0.007, 2.8);
    playWarmTone(ctx, masterTone, now + 0.002, 390 * jitter(), 0.09 * vel, 0.015, 'triangle', 0.001);
  } else if (kind === 'space') {
    // 空格键：更低沉饱满的哑光外壳阻尼回弹
    playDampedThock(ctx, masterTone, now, 185 * jitter(), 86 * jitter(), 0.85 * vel, 0.052);
    playMicroSwitchClick(ctx, masterTone, rand, now + 0.001, 1180 * jitter(), 0.22 * vel, 0.009, 2.2);
    playDampedThock(ctx, masterTone, now + 0.022, 145 * jitter(), 95 * jitter(), 0.16 * vel, 0.024);
  } else if (kind === 'backspace') {
    // 退格键：更轻巧利落的反向微动回弹
    playDampedThock(ctx, masterTone, now, 315 * jitter(), 172 * jitter(), 0.52 * vel, 0.026);
    playMicroSwitchClick(ctx, masterTone, rand, now, 2050 * jitter(), 0.24 * vel, 0.006, 3.0);
  } else if (kind === 'commit') {
    // 输入法确认：沉稳两段式确认手感
    playDampedThock(ctx, masterTone, now, 240 * jitter(), 118 * jitter(), 0.76 * vel, 0.042);
    playMicroSwitchClick(ctx, masterTone, rand, now, 1620 * jitter(), 0.26 * vel, 0.007, 2.6);
    playDampedThock(ctx, masterTone, now + 0.062, 210 * jitter(), 135 * jitter(), 0.34 * vel, 0.028);
    playMicroSwitchClick(ctx, masterTone, rand, now + 0.062, 1420 * jitter(), 0.14 * vel, 0.006, 2.4);
  } else if (kind === 'return') {
    // 电动步进伺服电机平滑复位 + 磁吸限位制动“嗒”声
    const motorOsc = ctx.createOscillator();
    const motorSub = ctx.createOscillator();
    const motorFilter = ctx.createBiquadFilter();
    const motorGain = ctx.createGain();

    motorOsc.type = 'triangle';
    motorOsc.frequency.setValueAtTime(140, now + 0.015);
    motorOsc.frequency.linearRampToValueAtTime(225, now + 0.12);
    motorOsc.frequency.exponentialRampToValueAtTime(118, now + 0.27);

    motorSub.type = 'sine';
    motorSub.frequency.setValueAtTime(70, now + 0.015);
    motorSub.frequency.linearRampToValueAtTime(112, now + 0.12);
    motorSub.frequency.exponentialRampToValueAtTime(62, now + 0.27);

    motorFilter.type = 'lowpass';
    motorFilter.frequency.value = 520;
    motorFilter.Q.value = 1.1;

    motorGain.gain.setValueAtTime(0.0001, now + 0.01);
    motorGain.gain.linearRampToValueAtTime(0.22 * vel, now + 0.05);
    motorGain.gain.setValueAtTime(0.19 * vel, now + 0.21);
    motorGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.285);

    motorOsc.connect(motorFilter);
    motorSub.connect(motorFilter);
    motorFilter.connect(motorGain).connect(masterTone);
    motorOsc.start(now + 0.01);
    motorSub.start(now + 0.01);
    motorOsc.stop(now + 0.30);
    motorSub.stop(now + 0.30);

    // 触发按键轻触 + 285ms 磁吸限位精准制动
    playDampedThock(ctx, masterTone, now, 210, 110, 0.45 * vel, 0.032);
    playDampedThock(ctx, masterTone, now + 0.285, 195 * jitter(), 90 * jitter(), 0.78 * vel, 0.048);
    playMicroSwitchClick(ctx, masterTone, rand, now + 0.286, 1520 * jitter(), 0.30 * vel, 0.008, 2.8);
  } else if (kind === 'bell') {
    // 博朗经典电子仪表纯音提示（温润双音谐波，无金属刺耳叮当）
    playWarmTone(ctx, masterTone, now, 1046.5, 0.28 * vel, 0.58, 'sine', 0.008);
    playWarmTone(ctx, masterTone, now + 0.004, 1568.0, 0.07 * vel, 0.42, 'sine', 0.012);
    playWarmTone(ctx, masterTone, now + 0.11, 1318.5, 0.22 * vel, 0.72, 'sine', 0.008);
  } else if (kind === 'tab') {
    // 制表键：短促顺滑步进脉冲 + 轻柔定位停止
    playDampedThock(ctx, masterTone, now, 230 * jitter(), 130, 0.45 * vel, 0.028);
    playWarmTone(ctx, masterTone, now + 0.018, 185, 0.14 * vel, 0.075, 'triangle', 0.008);
    playDampedThock(ctx, masterTone, now + 0.095, 200 * jitter(), 110, 0.52 * vel, 0.032);
    playMicroSwitchClick(ctx, masterTone, rand, now + 0.096, 1650 * jitter(), 0.20 * vel, 0.007, 2.6);
  } else if (kind === 'switch') {
    // 博朗标志性精密翘板/按压开关：两段式干脆阻尼卡扣
    playMicroSwitchClick(ctx, masterTone, rand, now, 2200 * jitter(), 0.20 * vel, 0.005, 3.2);
    playDampedThock(ctx, masterTone, now + 0.028, 260 * jitter(), 135 * jitter(), 0.62 * vel, 0.032);
    playMicroSwitchClick(ctx, masterTone, rand, now + 0.030, 1580 * jitter(), 0.28 * vel, 0.007, 2.8);
  } else if (kind === 'nudge') {
    // 左右微移：极轻盈的精密旋钮刻度滴答
    playMicroSwitchClick(ctx, masterTone, rand, now, 1950 * jitter(), 0.14 * vel, 0.0045, 3.5);
    playDampedThock(ctx, masterTone, now, 340 * jitter(), 220, 0.16 * vel, 0.014);
  } else if (kind === 'history') {
    // 上下翻行：低沉柔和的滚轮步进刻度
    playDampedThock(ctx, masterTone, now, 210 * jitter(), 125, 0.24 * vel, 0.020);
    playMicroSwitchClick(ctx, masterTone, rand, now + 0.001, 1380 * jitter(), 0.12 * vel, 0.005, 2.8);
  } else if (kind === 'select') {
    // 选区轻触提示
    playWarmTone(ctx, masterTone, now, 780 * jitter(), 0.08 * vel, 0.028, 'sine', 0.002);
    playMicroSwitchClick(ctx, masterTone, rand, now, 1800 * jitter(), 0.10 * vel, 0.004, 3.0);
  }
}

function renderBraunOfflineSound(kind, seed, duration = 0.22) {
  const OfflineCtx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!OfflineCtx) {
    return Promise.reject(new Error('OfflineAudioContext is unavailable.'));
  }
  const sampleRate = 44100;
  const totalSec = Math.max(0.12, duration);
  const ctx = new OfflineCtx(1, Math.ceil(totalSec * sampleRate), sampleRate);
  const rand = seededRandom(seed);
  const out = ctx.createGain();
  out.gain.value = 0.92;
  out.connect(ctx.destination);

  synthesizeBraunSound(ctx, out, kind, rand, 0, false);
  return ctx.startRendering();
}

function playBraunLive(ctx, master, pan, kind, repeat, rand) {
  if (!ctx || !master) return;
  const now = ctx.currentTime;
  const panner = ctx.createStereoPanner();
  panner.pan.value = Math.max(-1, Math.min(1, pan || 0));
  panner.connect(master);
  synthesizeBraunSound(ctx, panner, kind, rand || Math.random, now, !!repeat);
}

module.exports = {
  renderBraunOfflineSound,
  playBraunLive
};
