/* tn-patch:coastal-town-woodcut-v1 */
/* tn-patch:pentiment-manuscript-v1 */
/* tn-patch:starry-night-impasto-oil-v2 */
/* tn-patch:starry-night-backdrop-v1 */
/* tn-patch:cyberpunk-pixel-neon-v1 */
/* tn-patch:elden-golden-fire-palette-v1 */
/* tn-patch:clean-rei-and-elden-webgl-v1 */
"use strict";

const VERT_SRC = [
  "#version 300 es",
  "in vec2 aPos;",
  "void main() {",
  "  gl_Position = vec4(aPos, 0.0, 1.0);",
  "}",
].join("\n");

const ELDEN_RING_FRAG = [
  "#version 300 es",
  "precision highp float;",
  "uniform vec2 uResolution;",
  "uniform vec2 uSize;",
  "uniform vec4 uRing;",
  "uniform float uTime;",
  "uniform float uLight;",
  "out vec4 outColor;",

  "float hash12(vec2 p) {",
  "  vec3 p3 = fract(vec3(p.xyx) * 0.1031);",
  "  p3 += dot(p3, p3.yzx + 33.33);",
  "  return fract((p3.x + p3.y) * p3.z);",
  "}",

  "float noise(vec2 p) {",
  "  vec2 i = floor(p);",
  "  vec2 f = fract(p);",
  "  vec2 u = f * f * (3.0 - 2.0 * f);",
  "  return mix(",
  "    mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x),",
  "    mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),",
  "    u.y",
  "  );",
  "}",

  "float fbm(vec2 p) {",
  "  float v = 0.0;",
  "  float a = 0.5;",
  "  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);",
  "  for (int i = 0; i < 4; i++) {",
  "    v += a * noise(p);",
  "    p = rot * p * 2.03 + vec2(11.7, 6.3);",
  "    a *= 0.5;",
  "  }",
  "  return v;",
  "}",

  "float sdSegment(vec2 p, vec2 a, vec2 b) {",
  "  vec2 pa = p - a;",
  "  vec2 ba = b - a;",
  "  float h = clamp(dot(pa, ba) / max(1e-6, dot(ba, ba)), 0.0, 1.0);",
  "  return length(pa - ba * h);",
  "}",

  "float sdCircle(vec2 p, vec2 c, float r) {",
  "  return abs(length(p - c) - r);",
  "}",

  "float sdBottomArc(vec2 p, vec2 c, float r, float halfSpan) {",
  "  vec2 d = p - c;",
  "  vec2 q = vec2(abs(d.x), d.y);",
  "  float ang = atan(q.x, q.y);",
  "  if (ang <= halfSpan) {",
  "    return abs(length(q) - r);",
  "  }",
  "  vec2 endPt = vec2(sin(halfSpan), cos(halfSpan)) * r;",
  "  return length(q - endPt);",
  "}",

  "float evalTopArc(vec2 p, out float taper) {",
  "  vec2 c = vec2(0.0, -4.46);",
  "  float r = 3.16;",
  "  float halfSpan = 0.305;",
  "  vec2 d = p - c;",
  "  vec2 q = vec2(abs(d.x), d.y);",
  "  float ang = atan(q.x, q.y);",
  "  taper = smoothstep(halfSpan + 0.015, 0.03, ang);",
  "  if (ang <= halfSpan) {",
  "    return abs(length(q) - r);",
  "  }",
  "  vec2 endPt = vec2(sin(halfSpan), cos(halfSpan)) * r;",
  "  return length(q - endPt);",
  "}",

  "void evalRingSdf(vec2 q, out float dCircles, out float dSpear, out float dTopArc, out float topTaper, out float dLattice) {",
  "  float c1 = sdCircle(q, vec2(0.0, -0.35), 0.50);",
  "  float c2 = sdCircle(q, vec2(-0.33, 0.11), 0.51);",
  "  float c3 = sdCircle(q, vec2(0.33, 0.11), 0.51);",
  "  float c4 = sdCircle(q, vec2(0.0, 0.35), 0.49);",
  "  float arcBot = sdBottomArc(q, vec2(0.0, 0.02), 0.92, 1.29);",
  "  dCircles = min(min(min(c1, c2), min(c3, c4)), arcBot);",
  "  dSpear = sdSegment(q, vec2(0.0, -1.29), vec2(0.0, 1.05));",
  "  dTopArc = evalTopArc(q, topTaper);",
  "  float l1 = sdSegment(q, vec2(-0.32, -0.18), vec2(0.32, 0.40));",
  "  float l2 = sdSegment(q, vec2(0.32, -0.18), vec2(-0.32, 0.40));",
  "  float l3 = sdSegment(q, vec2(-0.24, -0.02), vec2(0.24, 0.44));",
  "  float l4 = sdSegment(q, vec2(0.24, -0.02), vec2(-0.24, 0.44));",
  "  dLattice = min(min(l1, l2), min(l3, l4));",
  "}",

  "vec3 firePalette(float e) {",
  "  float s = smoothstep(0.0, 0.22, e);",
  "  vec3 deepGold = vec3(1.00, 0.54, 0.01);",
  "  vec3 richGold = vec3(1.00, 0.75, 0.03);",
  "  vec3 brightGold = vec3(1.00, 0.87, 0.14);",
  "  vec3 whiteGold = vec3(1.00, 0.96, 0.56);",
  "  vec3 c = mix(deepGold, richGold, smoothstep(0.08, 0.56, e));",
  "  c = mix(c, brightGold, smoothstep(0.56, 1.48, e));",
  "  c = mix(c, whiteGold, smoothstep(1.95, 3.35, e));",
  "  return c * (e * (0.48 + 0.52 * s));",
  "}",

  "void main() {",
  "  vec2 uv = vec2(gl_FragCoord.x / uResolution.x, 1.0 - gl_FragCoord.y / uResolution.y);",
  "  vec2 pos = uv * uSize;",
  "  vec2 ringCenter = uRing.xy;",
  "  float ringR = max(12.0, uRing.z);",
  "  float groundY = uRing.w;",
  "  vec2 q = (pos - ringCenter) / ringR;",

  "  // 1. 第一版同款沉静墨绿/深青黑基底 + 柔和低对比暗雾（无脏灰云团，写作不刺眼）",
  "  vec3 skyTop = vec3(0.008, 0.041, 0.049);",
  "  vec3 skyMid = vec3(0.020, 0.088, 0.098);",
  "  vec3 skyLow = vec3(0.034, 0.132, 0.136);",
  "  vec3 skyBot = vec3(0.012, 0.044, 0.048);",
  "  vec3 col = mix(skyTop, skyMid, smoothstep(0.0, 0.42, uv.y));",
  "  col = mix(col, skyLow, smoothstep(0.38, 0.78, uv.y));",
  "  col = mix(col, skyBot, smoothstep(0.76, 1.0, uv.y));",

  "  float aspect = uSize.x / max(1.0, uSize.y);",
  "  vec2 mistP = vec2((uv.x - 0.5) * aspect * 2.1, uv.y * 2.4);",
  "  float mistFlow = fbm(mistP + vec2(uTime * 0.035, -uTime * 0.012));",
  "  float mistDetail = fbm(mistP * 2.1 + vec2(mistFlow * 0.9 - uTime * 0.022, 2.7));",
  "  float mistAmt = smoothstep(0.26, 0.84, mistDetail);",
  "  col += vec3(0.012, 0.046, 0.050) * mistAmt * (0.45 + 0.55 * smoothstep(0.15, 0.85, uv.y));",

  "  // 中下部柔青谷雾微辉（轻轻托起废墟与跪地骑士轮廓）",
  "  float groundUv = groundY / max(1.0, uSize.y);",
  "  float valleyBand = exp(-pow((uv.y - (groundUv - 0.11)) / 0.14, 2.0));",
  "  float valleyCenter = 0.45 + 0.55 * exp(-pow((uv.x - 0.5) * aspect * 0.95, 2.0));",
  "  col += vec3(0.032, 0.078, 0.076) * valleyBand * valleyCenter * (0.55 + 0.45 * mistFlow);",

  "  // 2. 法环背后克制的暖金空气散射（贴合暗青雾层，不漫溢污染边缘）",
  "  float ringDist = length(q * vec2(0.88, 0.82) - vec2(0.0, 0.08));",
  "  float ambientHalo = exp(-ringDist * ringDist * 0.72) * (0.68 + 0.32 * mistDetail);",
  "  col += vec3(0.30, 0.20, 0.015) * ambientHalo * 0.50;",
  "  float crucibleMist = exp(-dot(q - vec2(0.0, 0.82), q - vec2(0.0, 0.82)) * 1.45);",
  "  col += vec3(0.34, 0.22, 0.018) * crucibleMist * 0.32;",

  "  // 3. 原图级燃烧熔金火焰法环（逐像素 SDF + 向上翻卷湍流火舌 + 裂隙微闪）",
  "  float tFlow = uTime * 0.72;",
  "  vec2 fCoord = q * 3.8 + vec2(0.0, tFlow);",
  "  float f1 = fbm(fCoord);",
  "  float f2 = fbm(fCoord * 2.15 + vec2(f1 * 1.35 - 0.6, tFlow * 0.85));",
  "  float f3 = fbm(q * 9.5 + vec2(f2 * 1.1, tFlow * 1.55));",
  "  float ridge = pow(clamp(1.0 - abs(f2 * 2.0 - 1.0), 0.0, 1.0), 1.55);",
  "  float crackle = smoothstep(0.18, 0.86, f3);",

  "  // 芯线微扰采样（保留 100% 锐利经典法环辨识度，又消除死板光滑霓虹感）",
  "  vec2 qCore = q + vec2(f1 - 0.5, f2 - 0.5) * 0.026;",
  "  float dC, dS, dT, tTap, dL;",
  "  evalRingSdf(qCore, dC, dS, dT, tTap, dL);",
  "  float coreMod = 0.60 + 0.68 * crackle;",
  "  float spearTipFade = smoothstep(-1.34, -1.24, q.y) * smoothstep(1.12, 0.86, q.y);",
  "  float coreCircles = exp(-dC * 54.0) * coreMod * 0.96;",
  "  float coreSpear = exp(-dS * 44.0) * (0.72 + 0.58 * crackle) * spearTipFade * 1.15;",
  "  float coreTop = exp(-dT * 58.0) * tTap * (0.58 + 0.62 * crackle) * 0.84;",
  "  float coreLattice = exp(-dL * 68.0) * (0.35 + 0.55 * crackle) * 0.30;",
  "  float coreEnergy = coreCircles + coreSpear + coreTop + coreLattice;",

  "  // 向上翻卷的火焰毛刺与拉丝火舌（向下偏移 SDF 采样 = 火焰向上舔舐）",
  "  vec2 qFlame = q + vec2((f1 - 0.5) * 0.088, 0.052 + (f2 - 0.5) * 0.068);",
  "  float fC, fS, fT, ftTap, fL;",
  "  evalRingSdf(qFlame, fC, fS, fT, ftTap, fL);",
  "  float flameMask = (0.36 + 1.05 * ridge) * (0.42 + 0.88 * crackle);",
  "  float flameCircles = exp(-fC * 17.5) * flameMask * 0.72;",
  "  float flameSpear = exp(-fS * 15.5) * flameMask * spearTipFade * 0.86;",
  "  float flameTop = exp(-fT * 21.0) * ftTap * flameMask * 0.55;",
  "  float flameEnergy = flameCircles + flameSpear + flameTop;",

  "  // 紧贴环缘的细密余火辉光与局部跳跃火花",
  "  float dMin = min(min(dC, dS), dT);",
  "  float tightGlow = exp(-dMin * 8.2) * (0.34 + 0.22 * f1);",
  "  vec2 sparkCell = floor(q * 28.0 + vec2(0.0, uTime * 2.1));",
  "  vec2 sparkFrac = fract(q * 28.0 + vec2(0.0, uTime * 2.1)) - 0.5;",
  "  float spSeed = hash12(sparkCell);",
  "  float spTwinkle = smoothstep(0.84, 0.99, spSeed) * (0.5 + 0.5 * sin(uTime * 5.0 + spSeed * 40.0));",
  "  float spDot = smoothstep(0.28, 0.02, length(sparkFrac)) * spTwinkle * exp(-dMin * 10.5) * 1.15;",

  "  // 4. 关键交汇点白炽燃烧高光节点（随时间极缓呼吸）",
  "  float breath = 0.88 + 0.12 * sin(uTime * 1.65);",
  "  float flares = 0.0;",
  "  flares += exp(-dot(q - vec2(0.0, -1.29), q - vec2(0.0, -1.29)) * 46.0) * 0.78;",
  "  flares += exp(-dot(q - vec2(0.0, -0.85), q - vec2(0.0, -0.85)) * 58.0) * 0.90;",
  "  flares += exp(-dot(q - vec2(0.0, -0.05), q - vec2(0.0, -0.05)) * 38.0) * 0.88;",
  "  flares += exp(-dot(q - vec2(-0.46, -0.14), q - vec2(-0.46, -0.14)) * 52.0) * 0.62;",
  "  flares += exp(-dot(q - vec2(0.46, -0.14), q - vec2(0.46, -0.14)) * 52.0) * 0.62;",
  "  flares += exp(-dot(q - vec2(0.0, 0.88), q - vec2(0.0, 0.88)) * 22.0) * 1.18 * breath;",

  "  float totalFire = coreEnergy + flameEnergy * 0.84 + tightGlow * 0.62 + flares + spDot;",
  "  float vig = smoothstep(0.55, 1.48, length((uv - 0.5) * vec2(1.15, 1.25)));",
  "  float lightAmt = clamp(uLight, 0.0, 1.0);",

  "  // 5. 环境天穹与金黄自发光分离压缩：维持当前克制亮度，杜绝高光发白与关灯发脏",
  "  vec3 bgCol = (1.0 - exp(-col * 1.08)) * (1.0 - vig * 0.24) * mix(0.66, 1.0, lightAmt);",
  "  vec3 fireCol = firePalette(totalFire) * (1.0 - vig * 0.10) * mix(0.88, 1.0, lightAmt);",
  "  float fireLum = max(max(fireCol.r, fireCol.g), fireCol.b);",
  "  vec3 fireMapped = fireLum > 0.0001 ? fireCol * ((1.0 - exp(-fireLum * 1.10)) / fireLum) : vec3(0.0);",
  "  float fireMask = clamp(max(fireMapped.r, fireMapped.g), 0.0, 1.0);",
  "  vec3 finalCol = bgCol * (1.0 - fireMask * 0.62) + fireMapped;",
  "  float dither = (hash12(gl_FragCoord.xy + fract(uTime * 1.7) * 53.0) - 0.5) * (1.8 / 255.0);",
  "  outColor = vec4(clamp(finalCol + dither, 0.0, 1.0), 1.0);",
  "}",
].join("\n");

const CYBER_PIXEL_FRAG = [
  "#version 300 es",
  "precision highp float;",
  "uniform sampler2D uTex;",
  "uniform vec2 uResolution;",
  "uniform vec2 uTexSize;",
  "uniform float uTime;",
  "uniform float uLight;",
  "uniform float uWaterLine;",
  "out vec4 outColor;",

  "float hash12(vec2 p) {",
  "  vec3 p3 = fract(vec3(p.xyx) * 0.1031);",
  "  p3 += dot(p3, p3.yzx + 33.33);",
  "  return fract((p3.x + p3.y) * p3.z);",
  "}",

  "vec3 extractNeon(vec3 c) {",
  "  float mx = max(c.r, max(c.g, c.b));",
  "  float mn = min(c.r, min(c.g, c.b));",
  "  float sat = mx - mn;",
  "  float gate = smoothstep(0.42, 0.94, mx) * (0.28 + 0.92 * smoothstep(0.12, 0.62, sat));",
  "  return c * gate;",
  "}",

  "void main() {",
  "  vec2 uv = vec2(gl_FragCoord.x / uResolution.x, 1.0 - gl_FragCoord.y / uResolution.y);",
  "  vec2 texel = 1.0 / max(vec2(1.0), uTexSize);",

  "  // 桥下深渊/暗水微涟漪倒影扰动，桥上保持绝对锐利像素采样",
  "  vec2 sampleUv = uv;",
  "  float inWater = smoothstep(uWaterLine - 0.008, uWaterLine + 0.015, uv.y);",
  "  if (inWater > 0.001) {",
  "    float wPhase = uv.y * 135.0 + uTime * 2.4;",
  "    float ripple = (sin(wPhase) * 0.65 + cos(wPhase * 1.9 - uTime * 1.7) * 0.35) * texel.x * 0.85 * inWater;",
  "    sampleUv.x = clamp(sampleUv.x + ripple, 0.0, 1.0);",
  "  }",

  "  vec3 base = texture(uTex, sampleUv).rgb;",

  "  // 两环阈值提取霓虹柔光（紧致内光晕 + 柔和夜雾漫射，保留锐利像素边界）",
  "  vec3 bloomInner = vec3(0.0);",
  "  vec3 bloomOuter = vec3(0.0);",
  "  vec2 dirs[8];",
  "  dirs[0] = vec2( 1.0,  0.0); dirs[1] = vec2(-1.0,  0.0);",
  "  dirs[2] = vec2( 0.0,  1.0); dirs[3] = vec2( 0.0, -1.0);",
  "  dirs[4] = vec2( 0.707,  0.707); dirs[5] = vec2(-0.707,  0.707);",
  "  dirs[6] = vec2( 0.707, -0.707); dirs[7] = vec2(-0.707, -0.707);",
  "  for (int i = 0; i < 8; i++) {",
  "    vec2 d = dirs[i] * texel;",
  "    bloomInner += extractNeon(texture(uTex, clamp(sampleUv + d * 1.9, 0.0, 1.0)).rgb);",
  "    bloomOuter += extractNeon(texture(uTex, clamp(sampleUv + d * 5.2, 0.0, 1.0)).rgb);",
  "  }",
  "  bloomInner /= 8.0;",
  "  bloomOuter /= 8.0;",

  "  // 霓虹自发光与建筑暗部环境光分离控制（关灯时压暗墙面，霓虹依旧通透不发脏）",
  "  float lightAmt = clamp(uLight, 0.0, 1.0);",
  "  float mx = max(base.r, max(base.g, base.b));",
  "  float mn = min(base.r, min(base.g, base.b));",
  "  float emissive = smoothstep(0.46, 0.90, mx) * (0.35 + 0.65 * smoothstep(0.10, 0.55, mx - mn));",
  "  float envScale = mix(0.64, 1.0, lightAmt);",
  "  float neonScale = mix(0.90, 1.0, lightAmt);",
  "  vec3 col = base * mix(envScale, neonScale, emissive);",
  "  col += (bloomInner * 0.42 + bloomOuter * 0.34) * neonScale;",

  "  // 极轻微像素微扫描质感与边缘柔暗，强化绯红霓虹对比",
  "  float scan = 1.0 - 0.032 * (0.5 + 0.5 * sin(uv.y * uTexSize.y * 3.14159265 * 2.0));",
  "  col *= mix(1.0, scan, 0.55);",
  "  float vig = smoothstep(0.62, 1.48, length((uv - 0.5) * vec2(1.12, 1.24)));",
  "  col *= 1.0 - vig * 0.20;",
  "  float dither = (hash12(gl_FragCoord.xy + fract(uTime * 1.3) * 41.0) - 0.5) * (1.5 / 255.0);",
  "  outColor = vec4(clamp(col + dither, 0.0, 1.0), 1.0);",
  "}",
].join("\n");
// 梵高《星月夜》静态油画质感后处理：Sobel 笔触厚涂法线浮雕 + 亚麻画布织纹 + 暖金星月柔和光晕 + 环境/自发光分离控光
const STARRY_NIGHT_FRAG = [
  "#version 300 es",
  "precision highp float;",
  "uniform sampler2D uTex;",
  "uniform vec2 uResolution;",
  "uniform vec2 uTexSize;",
  "uniform float uLight;",
  "out vec4 outColor;",

  "float hash12(vec2 p) {",
  "  vec3 p3 = fract(vec3(p.xyx) * 0.1031);",
  "  p3 += dot(p3, p3.yzx + 33.33);",
  "  return fract((p3.x + p3.y) * p3.z);",
  "}",

  "float luma(vec3 c) {",
  "  return dot(c, vec3(0.299, 0.587, 0.114));",
  "}",

  "vec3 extractWarmGlow(vec3 c) {",
  "  float warm = smoothstep(0.60, 0.96, c.r) * smoothstep(0.50, 0.92, c.g);",
  "  float excess = max(0.0, c.r - c.b * 0.85);",
  "  return c * warm * smoothstep(0.06, 0.42, excess);",
  "}",

  "void main() {",
  "  vec2 uv = vec2(gl_FragCoord.x / uResolution.x, 1.0 - gl_FragCoord.y / uResolution.y);",
  "  vec2 texel = 1.0 / max(vec2(1.0), uTexSize);",
  "  vec3 base = texture(uTex, uv).rgb;",

  "  // 1. 基于画作笔触亮暗梯度推导真实厚涂堆漆微浮雕法线（Sobel 3x3）",
  "  float tl = luma(texture(uTex, clamp(uv + vec2(-1.1, -1.1) * texel, 0.0, 1.0)).rgb);",
  "  float tc = luma(texture(uTex, clamp(uv + vec2( 0.0, -1.1) * texel, 0.0, 1.0)).rgb);",
  "  float tr = luma(texture(uTex, clamp(uv + vec2( 1.1, -1.1) * texel, 0.0, 1.0)).rgb);",
  "  float ml = luma(texture(uTex, clamp(uv + vec2(-1.1,  0.0) * texel, 0.0, 1.0)).rgb);",
  "  float mr = luma(texture(uTex, clamp(uv + vec2( 1.1,  0.0) * texel, 0.0, 1.0)).rgb);",
  "  float bl = luma(texture(uTex, clamp(uv + vec2(-1.1,  1.1) * texel, 0.0, 1.0)).rgb);",
  "  float bc = luma(texture(uTex, clamp(uv + vec2( 0.0,  1.1) * texel, 0.0, 1.0)).rgb);",
  "  float br = luma(texture(uTex, clamp(uv + vec2( 1.1,  1.1) * texel, 0.0, 1.0)).rgb);",
  "  float gx = (tr + 2.0 * mr + br) - (tl + 2.0 * ml + bl);",
  "  float gy = (bl + 2.0 * bc + br) - (tl + 2.0 * tc + tr);",

  "  // 2. 亚麻油画布经纬微凹凸与笔触脊线柔和侧光（模拟展馆暖斜光掠过厚涂油彩）",
  "  vec2 px = gl_FragCoord.xy;",
  "  float warp = sin(px.x * 1.65) * 0.5 + 0.5;",
  "  float weft = sin(px.y * 1.65) * 0.5 + 0.5;",
  "  float canvasTooth = (warp * 0.5 + weft * 0.5 - 0.5) * 0.045;",
  "  float microGrain = (hash12(floor(px * 0.85)) - 0.5) * 0.022;",
  "  vec3 N = normalize(vec3(-gx * 2.85 + (warp - 0.5) * 0.12, -gy * 2.85 + (weft - 0.5) * 0.12, 1.0));",
  "  vec3 L = normalize(vec3(-0.42, -0.58, 0.70));",
  "  float ndl = dot(N, L);",
  "  float reliefShade = clamp((ndl - 0.70) * 0.58, -0.14, 0.16);",
  "  float specRidge = pow(max(0.0, dot(reflect(-L, N), vec3(0.0, 0.0, 1.0))), 20.0) * 0.055;",

  "  // 3. 极克制的星月/暖窗微柔光（保持笔触边缘完全清晰，绝不糊成雾团）",
  "  vec3 warmHalo = vec3(0.0);",
  "  warmHalo += extractWarmGlow(texture(uTex, clamp(uv + vec2( 2.8,  0.0) * texel, 0.0, 1.0)).rgb);",
  "  warmHalo += extractWarmGlow(texture(uTex, clamp(uv + vec2(-2.8,  0.0) * texel, 0.0, 1.0)).rgb);",
  "  warmHalo += extractWarmGlow(texture(uTex, clamp(uv + vec2( 0.0,  2.8) * texel, 0.0, 1.0)).rgb);",
  "  warmHalo += extractWarmGlow(texture(uTex, clamp(uv + vec2( 0.0, -2.8) * texel, 0.0, 1.0)).rgb);",
  "  warmHalo += extractWarmGlow(texture(uTex, clamp(uv + vec2( 5.0,  5.0) * texel, 0.0, 1.0)).rgb) * 0.6;",
  "  warmHalo += extractWarmGlow(texture(uTex, clamp(uv + vec2(-5.0,  5.0) * texel, 0.0, 1.0)).rgb) * 0.6;",
  "  warmHalo += extractWarmGlow(texture(uTex, clamp(uv + vec2( 5.0, -5.0) * texel, 0.0, 1.0)).rgb) * 0.6;",
  "  warmHalo += extractWarmGlow(texture(uTex, clamp(uv + vec2(-5.0, -5.0) * texel, 0.0, 1.0)).rgb) * 0.6;",
  "  warmHalo /= 6.4;",

  "  // 4. 古典油画上光油微暖平衡 + 环境/星光分离控光（关灯时深蓝沉静，金月与暖窗依旧通透）",
  "  vec3 col = base * (1.0 + reliefShade + canvasTooth + microGrain) + vec3(0.98, 0.94, 0.84) * specRidge;",
  "  float lightAmt = clamp(uLight, 0.0, 1.0);",
  "  float glowMask = clamp(luma(extractWarmGlow(base)) * 1.45, 0.0, 1.0);",
  "  float envScale = mix(0.62, 1.0, lightAmt);",
  "  float glowScale = mix(0.90, 1.0, lightAmt);",
  "  col = col * mix(envScale, glowScale, glowMask) + warmHalo * 0.16 * glowScale;",

  "  // 极轻边缘收暗，增强画框沉浸感并防止暗部 8-bit 断层",
  "  float vig = smoothstep(0.68, 1.54, length((uv - 0.5) * vec2(1.06, 1.20)));",
  "  col *= 1.0 - vig * 0.16;",
  "  float dither = (hash12(px) - 0.5) * (1.4 / 255.0);",
  "  outColor = vec4(clamp(col + dither, 0.0, 1.0), 1.0);",
  "}",
].join("\n");
// Pentiment 中世纪泥金手抄本后处理：小牛皮羊皮纸肌理 + 矿物水彩渗色颗粒 + 鎏金微反光 + 环境/金箔分离控光
const PENTIMENT_FRAG = [
  "#version 300 es",
  "precision highp float;",
  "uniform sampler2D uTex;",
  "uniform vec2 uResolution;",
  "uniform vec2 uTexSize;",
  "uniform float uLight;",
  "out vec4 outColor;",

  "float hash12(vec2 p) {",
  "  vec3 p3 = fract(vec3(p.xyx) * 0.1031);",
  "  p3 += dot(p3, p3.yzx + 33.33);",
  "  return fract((p3.x + p3.y) * p3.z);",
  "}",

  "float vnoise(vec2 p) {",
  "  vec2 i = floor(p);",
  "  vec2 f = fract(p);",
  "  vec2 u = f * f * (3.0 - 2.0 * f);",
  "  return mix(",
  "    mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x),",
  "    mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),",
  "    u.y",
  "  );",
  "}",

  "float luma(vec3 c) {",
  "  return dot(c, vec3(0.299, 0.587, 0.114));",
  "}",

  "float goldMask(vec3 c) {",
  "  float warm = smoothstep(0.56, 0.90, c.r) * smoothstep(0.42, 0.80, c.g);",
  "  float lowBlue = smoothstep(0.08, 0.42, c.g - c.b);",
  "  return warm * lowBlue;",
  "}",

  "void main() {",
  "  vec2 uv = vec2(gl_FragCoord.x / uResolution.x, 1.0 - gl_FragCoord.y / uResolution.y);",
  "  vec2 texel = 1.0 / max(vec2(1.0), uTexSize);",
  "  vec2 px = gl_FragCoord.xy;",
  "  vec3 base = texture(uTex, uv).rgb;",

  "  // 1. 细腻小牛皮羊皮纸纤维与陈旧斑点肌理（克制哑光，绝不显脏）",
  "  float fiberA = vnoise(px * vec2(0.32, 0.12));",
  "  float fiberB = vnoise(px * vec2(0.11, 0.34) + 17.3);",
  "  float grain = (hash12(floor(px * 0.9)) - 0.5) * 0.032;",
  "  float paperTooth = ((fiberA * 0.55 + fiberB * 0.45) - 0.5) * 0.068 + grain;",
  "  float stain = (vnoise(uv * vec2(7.5, 4.5) + 3.1) - 0.5) * 0.045;",

  "  // 2. 矿物水彩颜料轻度边缘凝聚（Watercolor Pigment Pooling）",
  "  float cL = luma(base);",
  "  float avgL = 0.25 * (",
  "    luma(texture(uTex, clamp(uv + vec2( 1.6, 0.0) * texel, 0.0, 1.0)).rgb) +",
  "    luma(texture(uTex, clamp(uv + vec2(-1.6, 0.0) * texel, 0.0, 1.0)).rgb) +",
  "    luma(texture(uTex, clamp(uv + vec2( 0.0, 1.6) * texel, 0.0, 1.0)).rgb) +",
  "    luma(texture(uTex, clamp(uv + vec2( 0.0,-1.6) * texel, 0.0, 1.0)).rgb)",
  "  );",
  "  float edgePool = clamp((avgL - cL) * 0.55, -0.06, 0.07);",

  "  // 3. 泥金金箔温润颗粒反光（仅作用于金星、金梯、日轮与金框）",
  "  float gM = goldMask(base);",
  "  float leafFleck = smoothstep(0.45, 0.92, vnoise(px * 0.22 + 9.4));",
  "  float diagSheen = 0.5 + 0.5 * sin((uv.x * 2.2 - uv.y * 1.4) * 3.14159);",
  "  vec3 goldLift = vec3(0.16, 0.12, 0.02) * gM * (0.45 + 0.55 * leafFleck) * (0.7 + 0.3 * diagSheen);",

  "  // 4. 古籍暖羊皮纸色调融合 + 环境/金箔分离控光（关灯温和如烛光阅卷）",
  "  vec3 col = base * (1.0 + paperTooth - edgePool) + vec3(0.032, 0.022, 0.006) * stain + goldLift;",
  "  float lightAmt = clamp(uLight, 0.0, 1.0);",
  "  float envScale = mix(0.64, 1.0, lightAmt);",
  "  float goldScale = mix(0.88, 1.0, lightAmt);",
  "  col *= mix(envScale, goldScale, gM * 0.85);",

  "  float vig = smoothstep(0.72, 1.56, length((uv - 0.5) * vec2(1.04, 1.18)));",
  "  col *= 1.0 - vig * 0.14;",
  "  float dither = (hash12(px) - 0.5) * (1.4 / 255.0);",
  "  outColor = vec4(clamp(col + dither, 0.0, 1.0), 1.0);",
  "}",
].join("\n");
// 滨海小城清线版画后处理：哑光绵纸纤维 + 轻微木刻油墨压痕 + 温暖纸本控光
const COASTAL_TOWN_FRAG = [
  "#version 300 es",
  "precision highp float;",
  "uniform sampler2D uTex;",
  "uniform vec2 uResolution;",
  "uniform vec2 uTexSize;",
  "uniform float uLight;",
  "out vec4 outColor;",

  "float hash12(vec2 p) {",
  "  vec3 p3 = fract(vec3(p.xyx) * 0.1031);",
  "  p3 += dot(p3, p3.yzx + 33.33);",
  "  return fract((p3.x + p3.y) * p3.z);",
  "}",

  "float vnoise(vec2 p) {",
  "  vec2 i = floor(p);",
  "  vec2 f = fract(p);",
  "  vec2 u = f * f * (3.0 - 2.0 * f);",
  "  return mix(",
  "    mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x),",
  "    mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),",
  "    u.y",
  "  );",
  "}",

  "float luma(vec3 c) {",
  "  return dot(c, vec3(0.299, 0.587, 0.114));",
  "}",

  "void main() {",
  "  vec2 uv = vec2(gl_FragCoord.x / uResolution.x, 1.0 - gl_FragCoord.y / uResolution.y);",
  "  vec2 texel = 1.0 / max(vec2(1.0), uTexSize);",
  "  vec2 px = gl_FragCoord.xy;",
  "  vec3 base = texture(uTex, uv).rgb;",

  "  // 1. 重磅版画绵纸肌理与极细水粉颜料颗粒（保持线条绝对锐利）",
  "  float fA = vnoise(px * vec2(0.28, 0.14));",
  "  float fB = vnoise(px * vec2(0.13, 0.29) + 19.7);",
  "  float fine = (hash12(floor(px * 0.95)) - 0.5) * 0.028;",
  "  float paperTooth = ((fA * 0.5 + fB * 0.5) - 0.5) * 0.056 + fine;",
  "  float warmWash = (vnoise(uv * vec2(6.5, 4.0) + 5.2) - 0.5) * 0.036;",

  "  // 2. 极轻度版画墨线压印立体边（仅增强细微纸面印痕）",
  "  float cL = luma(base);",
  "  float nL = luma(texture(uTex, clamp(uv + vec2(-1.1, -1.1) * texel, 0.0, 1.0)).rgb);",
  "  float deboss = clamp((nL - cL) * 0.28, -0.04, 0.04);",

  "  // 3. 温暖护眼纸本控光（关灯时柔化为暖暮灯调，红瓦与金旗不变脏）",
  "  vec3 col = base * (1.0 + paperTooth + deboss) + vec3(0.026, 0.020, 0.008) * warmWash;",
  "  float lightAmt = clamp(uLight, 0.0, 1.0);",
  "  vec3 lampTint = mix(vec3(0.72, 0.69, 0.63), vec3(1.0), lightAmt);",
  "  col *= lampTint;",

  "  float vig = smoothstep(0.76, 1.58, length((uv - 0.5) * vec2(1.03, 1.16)));",
  "  col *= 1.0 - vig * 0.10;",
  "  float dither = (hash12(px) - 0.5) * (1.3 / 255.0);",
  "  outColor = vec4(clamp(col + dither, 0.0, 1.0), 1.0);",
  "}",
].join("\n");
const SHADER_SOURCES = {
  "elden-ring": ELDEN_RING_FRAG,
  "cyber-pixel": CYBER_PIXEL_FRAG,
  "starry-night": STARRY_NIGHT_FRAG,
  "pentiment": PENTIMENT_FRAG,
  "coastal-town": COASTAL_TOWN_FRAG,
};

function compileGlProgram(gl, fragSrc) {
  const prog = gl.createProgram();
  if (!prog) return null;
  const vs = gl.createShader(gl.VERTEX_SHADER);
  const fs = gl.createShader(gl.FRAGMENT_SHADER);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    gl.deleteProgram(prog);
    return null;
  }
  gl.shaderSource(vs, VERT_SRC);
  gl.compileShader(vs);
  gl.shaderSource(fs, fragSrc);
  gl.compileShader(fs);
  if (!gl.getShaderParameter(vs, gl.COMPILE_STATUS) || !gl.getShaderParameter(fs, gl.COMPILE_STATUS)) {
    console.warn("BackgroundShader compile failed:", gl.getShaderInfoLog(vs), gl.getShaderInfoLog(fs));
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    gl.deleteProgram(prog);
    return null;
  }
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.bindAttribLocation(prog, 0, "aPos");
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.warn("BackgroundShader link failed:", gl.getProgramInfoLog(prog));
    gl.deleteProgram(prog);
    return null;
  }
  return {
    program: prog,
    uResolution: gl.getUniformLocation(prog, "uResolution"),
    uSize: gl.getUniformLocation(prog, "uSize"),
    uRing: gl.getUniformLocation(prog, "uRing"),
    uTime: gl.getUniformLocation(prog, "uTime"),
    uLight: gl.getUniformLocation(prog, "uLight"),
    uTex: gl.getUniformLocation(prog, "uTex"),
    uTexSize: gl.getUniformLocation(prog, "uTexSize"),
    uWaterLine: gl.getUniformLocation(prog, "uWaterLine"),
  };
}

class BackgroundShaderEngine {
  constructor() {
    this.canvas = null;
    this.gl = null;
    this.vao = null;
    this.vbo = null;
    this.programs = new Map();
    this.failed = false;
    this.contextLost = false;
    this.pixelTex = null;
    this.oilTex = null;
  }

  _ensureGl() {
    if (this.failed || this.contextLost) return null;
    if (this.gl) return this.gl;
    if (typeof document === "undefined") {
      this.failed = true;
      return null;
    }
    try {
      const canvas = document.createElement("canvas");
      const gl = canvas.getContext("webgl2", {
        alpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: "low-power",
      });
      if (!gl) {
        this.failed = true;
        return null;
      }
      canvas.addEventListener("webglcontextlost", (e) => {
        e.preventDefault();
        this.contextLost = true;
        this.programs.clear();
        this.pixelTex = null;
        this.oilTex = null;
      });
      canvas.addEventListener("webglcontextrestored", () => {
        this.contextLost = false;
        this.vao = null;
        this.vbo = null;
        this.programs.clear();
        this.pixelTex = null;
        this.oilTex = null;
        this._initGeometry(gl);
      });
      this.canvas = canvas;
      this.gl = gl;
      this._initGeometry(gl);
      return gl;
    } catch (_) {
      this.failed = true;
      return null;
    }
  }

  _initGeometry(gl) {
    const vao = gl.createVertexArray();
    const vbo = gl.createBuffer();
    if (!vao || !vbo) {
      this.failed = true;
      return;
    }
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    this.vao = vao;
    this.vbo = vbo;
  }

  _getProgram(id) {
    const gl = this._ensureGl();
    if (!gl || !this.vao) return null;
    if (this.programs.has(id)) return this.programs.get(id);
    const src = SHADER_SOURCES[id];
    if (!src) return null;
    const bundle = compileGlProgram(gl, src);
    this.programs.set(id, bundle);
    return bundle;
  }

  renderEldenRing(targetCtx, width, height, ratio, { geo, time = 0, light = 1 } = {}) {
    const bundle = this._getProgram("elden-ring");
    const gl = this.gl;
    if (!bundle || !gl || !this.canvas || gl.isContextLost() || !geo) return false;
    const r = Math.min(1.5, Math.max(1, ratio || 1));
    const pw = Math.max(2, Math.min(2048, Math.round(width * r)));
    const ph = Math.max(2, Math.min(1200, Math.round(height * r)));
    if (this.canvas.width !== pw || this.canvas.height !== ph) {
      this.canvas.width = pw;
      this.canvas.height = ph;
    }
    gl.viewport(0, 0, pw, ph);
    gl.useProgram(bundle.program);
    gl.bindVertexArray(this.vao);
    if (bundle.uResolution) gl.uniform2f(bundle.uResolution, pw, ph);
    if (bundle.uSize) gl.uniform2f(bundle.uSize, width, height);
    if (bundle.uRing) gl.uniform4f(bundle.uRing, geo.cx, geo.cy, geo.r, geo.groundY);
    if (bundle.uTime) gl.uniform1f(bundle.uTime, time % 1000);
    if (bundle.uLight) gl.uniform1f(bundle.uLight, light);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
    targetCtx.drawImage(this.canvas, 0, 0, width, height);
    return true;
  }
  _ensurePixelTexture(gl) {
    if (this.pixelTex) return this.pixelTex;
    const tex = gl.createTexture();
    if (!tex) return null;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindTexture(gl.TEXTURE_2D, null);
    this.pixelTex = tex;
    return tex;
  }

  renderCyberPixel(targetCtx, srcCanvas, width, height, ratio, { time = 0, light = 1, waterLine = 0.88 } = {}) {
    const bundle = this._getProgram("cyber-pixel");
    const gl = this.gl;
    if (!bundle || !gl || !this.canvas || !srcCanvas || gl.isContextLost()) return false;
    const tex = this._ensurePixelTexture(gl);
    if (!tex) return false;
    const r = Math.min(1.5, Math.max(1, ratio || 1));
    const pw = Math.max(2, Math.min(2048, Math.round(width * r)));
    const ph = Math.max(2, Math.min(1200, Math.round(height * r)));
    if (this.canvas.width !== pw || this.canvas.height !== ph) {
      this.canvas.width = pw;
      this.canvas.height = ph;
    }
    gl.viewport(0, 0, pw, ph);
    gl.useProgram(bundle.program);
    gl.bindVertexArray(this.vao);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, srcCanvas);
    if (bundle.uTex) gl.uniform1i(bundle.uTex, 0);
    if (bundle.uResolution) gl.uniform2f(bundle.uResolution, pw, ph);
    if (bundle.uTexSize) gl.uniform2f(bundle.uTexSize, srcCanvas.width, srcCanvas.height);
    if (bundle.uTime) gl.uniform1f(bundle.uTime, time % 1000);
    if (bundle.uLight) gl.uniform1f(bundle.uLight, light);
    if (bundle.uWaterLine) gl.uniform1f(bundle.uWaterLine, waterLine);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindVertexArray(null);
    targetCtx.drawImage(this.canvas, 0, 0, width, height);
    return true;
  }
  _ensureOilTexture(gl) {
    if (this.oilTex) return this.oilTex;
    const tex = gl.createTexture();
    if (!tex) return null;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindTexture(gl.TEXTURE_2D, null);
    this.oilTex = tex;
    return tex;
  }

  renderStarryNight(targetCtx, srcCanvas, width, height, ratio, { light = 1 } = {}) {
    const bundle = this._getProgram("starry-night");
    const gl = this.gl;
    if (!bundle || !gl || !this.canvas || !srcCanvas || gl.isContextLost()) return false;
    const tex = this._ensureOilTexture(gl);
    if (!tex) return false;
    const r = Math.min(1.5, Math.max(1, ratio || 1));
    const pw = Math.max(2, Math.min(2048, Math.round(width * r)));
    const ph = Math.max(2, Math.min(1200, Math.round(height * r)));
    if (this.canvas.width !== pw || this.canvas.height !== ph) {
      this.canvas.width = pw;
      this.canvas.height = ph;
    }
    gl.viewport(0, 0, pw, ph);
    gl.useProgram(bundle.program);
    gl.bindVertexArray(this.vao);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, srcCanvas);
    if (bundle.uTex) gl.uniform1i(bundle.uTex, 0);
    if (bundle.uResolution) gl.uniform2f(bundle.uResolution, pw, ph);
    if (bundle.uTexSize) gl.uniform2f(bundle.uTexSize, srcCanvas.width, srcCanvas.height);
    if (bundle.uLight) gl.uniform1f(bundle.uLight, light);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindVertexArray(null);
    targetCtx.drawImage(this.canvas, 0, 0, width, height);
    return true;
  }
  renderPentiment(targetCtx, srcCanvas, width, height, ratio, { light = 1 } = {}) {
    const bundle = this._getProgram("pentiment");
    const gl = this.gl;
    if (!bundle || !gl || !this.canvas || !srcCanvas || gl.isContextLost()) return false;
    const tex = this._ensureOilTexture(gl);
    if (!tex) return false;
    const r = Math.min(1.5, Math.max(1, ratio || 1));
    const pw = Math.max(2, Math.min(2048, Math.round(width * r)));
    const ph = Math.max(2, Math.min(1200, Math.round(height * r)));
    if (this.canvas.width !== pw || this.canvas.height !== ph) {
      this.canvas.width = pw;
      this.canvas.height = ph;
    }
    gl.viewport(0, 0, pw, ph);
    gl.useProgram(bundle.program);
    gl.bindVertexArray(this.vao);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, srcCanvas);
    if (bundle.uTex) gl.uniform1i(bundle.uTex, 0);
    if (bundle.uResolution) gl.uniform2f(bundle.uResolution, pw, ph);
    if (bundle.uTexSize) gl.uniform2f(bundle.uTexSize, srcCanvas.width, srcCanvas.height);
    if (bundle.uLight) gl.uniform1f(bundle.uLight, light);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindVertexArray(null);
    targetCtx.drawImage(this.canvas, 0, 0, width, height);
    return true;
  }
  renderCoastalTown(targetCtx, srcCanvas, width, height, ratio, { light = 1 } = {}) {
    const bundle = this._getProgram("coastal-town");
    const gl = this.gl;
    if (!bundle || !gl || !this.canvas || !srcCanvas || gl.isContextLost()) return false;
    const tex = this._ensureOilTexture(gl);
    if (!tex) return false;
    const r = Math.min(1.5, Math.max(1, ratio || 1));
    const pw = Math.max(2, Math.min(2048, Math.round(width * r)));
    const ph = Math.max(2, Math.min(1200, Math.round(height * r)));
    if (this.canvas.width !== pw || this.canvas.height !== ph) {
      this.canvas.width = pw;
      this.canvas.height = ph;
    }
    gl.viewport(0, 0, pw, ph);
    gl.useProgram(bundle.program);
    gl.bindVertexArray(this.vao);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, srcCanvas);
    if (bundle.uTex) gl.uniform1i(bundle.uTex, 0);
    if (bundle.uResolution) gl.uniform2f(bundle.uResolution, pw, ph);
    if (bundle.uTexSize) gl.uniform2f(bundle.uTexSize, srcCanvas.width, srcCanvas.height);
    if (bundle.uLight) gl.uniform1f(bundle.uLight, light);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindVertexArray(null);
    targetCtx.drawImage(this.canvas, 0, 0, width, height);
    return true;
  }
}

let sharedEngine = null;

function getBackgroundShader() {
  if (!sharedEngine) {
    sharedEngine = new BackgroundShaderEngine();
  }
  return sharedEngine;
}

module.exports = {
  BackgroundShaderEngine,
  getBackgroundShader,
};
