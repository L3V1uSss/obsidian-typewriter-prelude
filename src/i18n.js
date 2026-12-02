/* tn-patch:i18n-beta-settings-v1 */
/* tn-patch:reading-to-edit-standby-v1 */
/* tn-patch:settings-all-collapsible-v1 */
"use strict";

const DICT = {
  zh: {
    "brand.tagline": "“我在灯下写字，光在纸上呼吸。”",
    "badge.beta": "Beta",

    "section.paper": "纸张、墨水与滤镜",
    "section.paperHint": "纸张材质、墨水颜色与纸面滤镜",
    "section.machine": "打字机模型与排版",
    "section.machineHint": "机型风格、模型渲染、光标与出纸",
    "section.lighting": "灯光与氛围",
    "section.lightingHint": "台灯光源、亮度、灯效组与浮尘",
    "section.audio": "机械音效与电报",
    "section.audioHint": "机械音色、音量、边铃与电报码速",
    "section.motion": "动效与微调",
    "section.motionHint": "字架晃动、指示灯呼吸与减少动画",
    "section.beta": "实验性功能",
    "section.betaHint": "剧院幕布与胡桃木桌面（暂未开放）",
    "section.commands": "交互命令与快捷键",
    "section.commandsHint": "查看可在快捷键中绑定的插件命令",

    "setting.enabled.name": "启用打字机环境",
    "setting.enabled.desc": "开启纸张背景、光标下方的机械滑轨和动态灯光。",
    "setting.uiLanguage.name": "界面语言",
    "setting.uiLanguage.desc": "切换设置面板、状态栏与提示信息的显示语言。",

    "setting.paper.name": "纸张材质",
    "setting.paper.desc": "羊皮纸为默认暖色纸面；其他材质保留各自的颗粒、纤维、条纹与织纹。",
    "setting.ink.name": "墨水颜色",
    "setting.ink.desc": "切换后仅对新输入的文字动态着色（不改写旧字，且光标同步变色）。赫尔墨斯 3000 点右肩拨杆、博朗旋转正面旋钮、经典机型点右侧拨杆均可切换；也可在设置或命令面板中切换。",
    "setting.filterStyle.name": "纸面滤镜",
    "setting.filterStyle.desc": "纯净保留中性暖纸色；北海道蓝调为纸面加入冷蓝暮色。滤镜只作用于纸面，不压暗打字机模型。",
    "setting.filterStrength.name": "滤镜强度",
    "setting.filterStrength.desc": "调整开灯模式（及同步开启时）所选纸面滤镜的明暗与色调幅度，可边拖动边预览。",
    "setting.syncFilterWithLamp.name": "开关灯同步滤镜",
    "setting.syncFilterWithLamp.desc": "开启后，关灯模式沿用上方“滤镜强度”；关闭后，关灯模式的阴影滤镜由下方滑动条独立调控。",
    "setting.lampOffFilterStrength.name": "关灯阴影滤镜强度",
    "setting.lampOffFilterStrength.desc": "仅在关闭“开关灯同步滤镜”时生效，独立调节关灯模式下的纸面阴影与滤镜幅度。",

    "setting.machineStyle.name": "打字机样式",
    "setting.machineStyle.desc": "切换底部 3D 打字机模型造型与材质风格。",
    "setting.renderMachine.name": "打字机模型与导轨渲染",
    "setting.renderMachine.desc": "开启时渲染底部 3D 打字机模型与机械滑轨；关闭后全部隐藏并释放显存，纸张直接延展至底部。",
    "setting.printheadStyle.name": "打字针头零件",
    "setting.printheadStyle.desc": "切换博朗打字机的 3D 击打针头零件，支持实时热插拔更换。",
    "setting.cursorPosition.name": "光标固定高度",
    "setting.cursorPosition.desc": "调节光标高度；默认贴近纸面打字线，且不会进入机器遮挡区。",
    "setting.physicalPaperFeed.name": "物理出纸模式",
    "setting.physicalPaperFeed.desc": "编辑视图下模拟打字机从滚筒向上出纸，纸张顶边与纸面纹理随滚动同步上移，并自动补齐底部防遮挡留白。",
    "setting.deferEditWakeUntilClick.name": "阅读切编辑延迟唤醒",
    "setting.deferEditWakeUntilClick.desc": "从阅读视图切回编辑视图时，暂不定位旧光标且不播放打字机入场动画，等待鼠标点击编辑区重新插入光标后再响应。",
    "setting.paperBackdrop.name": "顶部留白背景",
    "setting.paperBackdrop.desc": "物理出纸模式下，纸张顶边上方露出的动态场景背景（纸张上升时自然遮挡，满屏自动休眠）；与剧院幕布/桌面相互独立。",

    "setting.lighting.name": "复古台灯与纸面光照",
    "setting.lighting.desc": "开启随光标或鼠标移动的聚光束、纸面渐晕及滑轨局部高光。",
    "setting.lightSource.name": "灯光模式",
    "setting.lightSource.desc": "编辑与阅读视图统一调控（阅读视图下文字聚焦自动绑定鼠标指针），与灯泡弹窗实时同步。",
    "setting.lightIntensity.name": "灯光亮度",
    "setting.lightIntensity.desc": "全局统一调控编辑与阅读视图下所有灯光模式的亮度，与灯泡弹窗实时同步。",
    "setting.braunLightSet.name": "配套灯效组",
    "setting.braunLightSet.desc": "选择三色按键与灯光效果配套的灯效组（自动模式：原版默认经典灯组，博朗默认博朗灯组）。",
    "setting.room.name": "灯光效果",
    "setting.room.desc": "决定纸面光色和金属滑轨色调，与灯泡弹窗实时同步。",
    "setting.dust.name": "浮尘粒子",
    "setting.dust.desc": "在光束中显示轻微漂浮的尘埃。",

    "setting.sound.name": "机械打字音效",
    "setting.sound.desc": "离线合成键杆敲击、滚筒回车、擒纵机构、边铃和灯光开关声。",
    "setting.voice.name": "打字机音色",
    "setting.voice.desc": "选择机械、博朗、赫尔墨斯或莫尔斯电报音色。",
    "setting.volume.name": "音量",
    "setting.volume.desc": "调节打字机音效的主输出音量。",
    "setting.marginBell.name": "行末/换行振铃",
    "setting.marginBell.desc": "接近行末或自动换行时播放边铃；关闭后不影响键击、回车等其他音效。",
    "setting.telegraphWpm.name": "电报码速（WPM）",
    "setting.telegraphWpm.desc": "仅在“打字机音色”选择“电报机”时生效（12–40 WPM）。",
    "setting.telegraphInterrupt.name": "连续输入打断电报音",
    "setting.telegraphInterrupt.desc": "开启后，按下新按键会立即中止尚未播完的莫尔斯电码并播报当前按键；关闭则按顺序严格排队播放。",

    "setting.headMotionIntensity.name": "打字针动画强度",
    "setting.headMotionIntensity.desc": "调节打字时字架的晃动与敲击回弹幅度（0 为完全平稳无晃动，100 为原始最大幅度）。",
    "setting.braunLedBreath.name": "指示灯呼吸频率",
    "setting.braunLedBreath.desc": "调节博朗机身指示灯的呼吸节奏（0 为常亮不呼吸，数值越大呼吸越快）。",
    "setting.reducedMotion.name": "减少动画",
    "setting.reducedMotion.desc": "关闭滑块脉冲和浮尘动画，保留静态滑轨与声音。",

    "setting.renderBackground.name": "渲染背景",
    "setting.renderBackground.desc": "实验性 Beta 功能（当前已锁定关闭，暂不支持开启）：侧边栏折叠后展开的剧院幕布与胡桃木桌面，与顶部留白背景相互独立。",
    "setting.theaterCurtain.name": "剧院幕布配色",
    "setting.theaterCurtain.desc": "依赖“渲染背景”Beta 功能，当前已锁定不可调整。",

    "setting.reset.name": "还原默认配置",
    "setting.reset.desc": "将纸张、滤镜、灯光、音效与光标高度等全部设置恢复为初始默认值。",
    "setting.reset.btn": "一键还原",
    "commands.footnote": "可以在 Obsidian → 设置 → 快捷键中为上述命令分配快捷键。",

    "opt.paper.onionskin": "葱皮纸",
    "opt.paper.cotton": "棉纸",
    "opt.paper.laid": "条纹纸",
    "opt.paper.linen": "亚麻纸",
    "opt.paper.parchment": "羊皮纸",
    "opt.paper.night": "夜间纸",

    "opt.ink.default": "经典碳墨",
    "opt.ink.victorian-red": "维多利亚红墨水",
    "opt.ink.klein-blue": "克莱因蓝墨水",

    "opt.filter.clean": "纯净滤镜",
    "opt.filter.hokkaido-blue-hour": "北海道蓝调",

    "opt.machine.classic": "复古机械",
    "opt.machine.braun": "博朗电器",
    "opt.machine.hermes": "赫尔墨斯 3000",

    "opt.printhead.precision-needle": "精密撞针",
    "opt.printhead.standard-block": "标准仪器",

    "opt.lightSet.auto": "自动跟随机型",
    "opt.lightSet.braun": "博朗工业灯组",
    "opt.lightSet.classic": "经典复古灯组",

    "opt.room.paper-and-ink": "纸与墨水",
    "opt.room.midnight-study": "午夜书房",
    "opt.room.moonlit-poetry": "月下诗笺",
    "opt.room.braun-cobalt": "钴蓝光晕",
    "opt.room.braun-mercury": "水银电气",
    "opt.room.braun-amber-orange": "琥珀橘黄",

    "opt.backdrop.aquarium": "夜晚的潜水艇",
    "opt.backdrop.cyberpunk": "赛博朋克 2077",
    "opt.backdrop.none": "关闭（纯色留白）",

    "opt.curtain.burgundy": "勃艮第酒红丝绒",
    "opt.curtain.emerald": "孔雀墨绿丝绒",
    "opt.curtain.peacock": "孔雀墨绿丝绒",

    "opt.lightSource.carriage": "文字聚焦",
    "opt.lightSource.desk-lamp": "复古台灯",
    "opt.lightSource.moonlight": "窗格日影",

    "opt.voice.standard": "标准机械",
    "opt.voice.braun": "博朗机器",
    "opt.voice.hermes": "赫尔墨斯 3000",
    "opt.voice.telegraph": "电报机",

    "ribbon.toggle": "切换 Typewriter Prelude",
    "status.on": "✦ 打字机：开启",
    "status.off": "打字机：关闭",

    "cmd.toggleMode": "切换打字机写作模式",
    "cmd.toggleLamp": "切换滑轨动态灯光",
    "cmd.toggleSound": "切换机械打字音效",
    "cmd.toggleBackground": "切换渲染背景（Beta · 已锁定）",
    "cmd.recenterCursor": "将光标移回打字机位置",
    "cmd.repairInk": "修复当前笔记的墨水颜色",
    "cmd.cycleInk": "切换墨水颜色",

    "action.switchMachine": "切换打字机样式",
    "action.switchToClassic": "切换为复古机械打字机",
    "action.switchToBraun": "切换为博朗电器打字机",
    "action.switchToHermes": "切换为赫尔墨斯 3000 打字机",
    "action.turnOnLamp": "开启灯光",

    "lamp.brightness": "灯光亮度",
    "lamp.deskLampHidden": "复古台灯（当前拟真复古台灯已隐藏，点击恢复显示）",
    "lamp.deskLampVisible": "复古台灯（点击隐藏拟真复古台灯，保留灯光）",
    "lamp.switchToDeskLamp": "切换到复古台灯模式",

    "notice.reset": "Typewriter Prelude 已还原默认配置",
    "notice.modeOn": "Typewriter Prelude 已开启",
    "notice.modeOff": "Typewriter Prelude 已关闭",
    "notice.machineSwitched": "已切换打字机：{name}",
    "notice.soundOn": "机械打字音效已开启",
    "notice.soundOff": "机械打字音效已关闭",
    "notice.betaBackgroundLocked": "渲染背景为 Beta 实验功能，当前已禁止开启",
    "notice.inkNeedFile": "墨水修复：请先打开一篇笔记",
    "notice.inkNeedEdit": "墨水修复：请在编辑视图下使用",
    "notice.inkRepaired": "墨水修复：已恢复 {count} 段",
    "notice.inkNoRecord": "墨水修复：没有可恢复的记录",
    "notice.inkFailed": "墨水修复：执行失败，请查看控制台",
    "notice.lightSwitchOn": "灯光切换：{name}（已开启）",
    "notice.lightSwitch": "灯光切换：{name}",
    "notice.lightOff": "打字机灯光：已关闭",
    "notice.lightTheme": "灯光主题：{name}"
  },
  en: {
    "brand.tagline": "\"Writing by lamplight, while light breathes on paper.\"",
    "badge.beta": "Beta",

    "section.paper": "Paper, Ink & Filter",
    "section.paperHint": "Paper stock, ink color, and paper filters",
    "section.machine": "Typewriter & Layout",
    "section.machineHint": "Model style, rendering, cursor, and paper feed",
    "section.lighting": "Lighting & Ambience",
    "section.lightingHint": "Light mode, intensity, presets, and dust",
    "section.audio": "Audio & Telegraph",
    "section.audioHint": "Voices, volume, margin bell, and telegraph",
    "section.motion": "Motion & Fine-Tuning",
    "section.motionHint": "Carriage sway, LED breathing, and reduced motion",
    "section.beta": "Experimental",
    "section.betaHint": "Theater curtains & walnut desk (locked)",
    "section.commands": "Commands & Hotkeys",
    "section.commandsHint": "View commands available for hotkey binding",

    "setting.enabled.name": "Enable Typewriter Environment",
    "setting.enabled.desc": "Enable paper backdrop, mechanical carriage rail below cursor, and dynamic lighting.",
    "setting.uiLanguage.name": "Interface Language",
    "setting.uiLanguage.desc": "Choose the display language for settings, status bar, and notices.",

    "setting.paper.name": "Paper Stock",
    "setting.paper.desc": "Parchment is the default warm sheet; other stocks preserve their grain, fibers, laid lines, or weave.",
    "setting.ink.name": "Ink Color",
    "setting.ink.desc": "Only newly typed text takes the selected ink (existing text is untouched; the caret matches too). Cycle it via the right shoulder lever on Hermes 3000, the front dial on Braun, or the right lever on Classic; Settings and the command palette work too.",
    "setting.filterStyle.name": "Paper Filter",
    "setting.filterStyle.desc": "Clean keeps a neutral warm tone; Hokkaido Blue Hour adds a cool twilight tint to paper without darkening the 3D machine.",
    "setting.filterStrength.name": "Filter Strength",
    "setting.filterStrength.desc": "Adjust luminance and tint range for the selected paper filter in lit mode (or when synced). Drag to preview live.",
    "setting.syncFilterWithLamp.name": "Sync Filter With Lamp",
    "setting.syncFilterWithLamp.desc": "When enabled, lamp-off mode follows Filter Strength above; when disabled, shadow intensity is controlled separately below.",
    "setting.lampOffFilterStrength.name": "Lamp-Off Shadow Strength",
    "setting.lampOffFilterStrength.desc": "Active only when Sync Filter With Lamp is off, controlling paper shading and filter depth in lamp-off mode.",

    "setting.machineStyle.name": "Typewriter Style",
    "setting.machineStyle.desc": "Switch the 3D typewriter model silhouette and material finish at the bottom.",
    "setting.renderMachine.name": "Render Typewriter & Rail",
    "setting.renderMachine.desc": "Render the bottom 3D typewriter and mechanical rail; when off, hide both to free GPU/memory and extend the paper to the bottom.",
    "setting.printheadStyle.name": "Printhead Assembly",
    "setting.printheadStyle.desc": "Hot-swap the 3D striking printhead component on the Braun typewriter.",
    "setting.cursorPosition.name": "Fixed Cursor Position",
    "setting.cursorPosition.desc": "Adjust vertical cursor line height; defaults near the typing line while staying clear of the machine.",
    "setting.physicalPaperFeed.name": "Physical Paper Feed",
    "setting.physicalPaperFeed.desc": "Feed paper upward from the platen in edit mode with synchronized top-edge and texture scroll plus bottom clearance.",
    "setting.deferEditWakeUntilClick.name": "Defer Wake on Reading-to-Edit",
    "setting.deferEditWakeUntilClick.desc": "When switching from Reading to Editing view, hold cursor recentering and typewriter entrance animation until you click in the editor to place a new cursor.",
    "setting.paperBackdrop.name": "Top Margin Backdrop",
    "setting.paperBackdrop.desc": "Animated scene revealed above the top sheet edge during physical paper feed (pauses automatically when full-screen); independent of the theater curtains/walnut desk.",

    "setting.lighting.name": "Desk Lamp & Paper Lighting",
    "setting.lighting.desc": "Enable spotlight beam tracking cursor/pointer, paper vignette, and rail highlights.",
    "setting.lightSource.name": "Light Source Mode",
    "setting.lightSource.desc": "Unified across edit and reading views (pointer-tracked in reading mode) and synced with the lamp popover.",
    "setting.lightIntensity.name": "Light Intensity",
    "setting.lightIntensity.desc": "Global brightness across all light modes in edit and reading views, synced with the lamp popover.",
    "setting.braunLightSet.name": "Lighting Preset Group",
    "setting.braunLightSet.desc": "Choose the lighting preset group for keys and light effects (Auto: Classic for classic machine, Braun for Braun machine).",
    "setting.room.name": "Lighting Theme",
    "setting.room.desc": "Controls paper light tint and metal rail tone in sync with the lamp popover.",
    "setting.dust.name": "Dust Motes",
    "setting.dust.desc": "Show subtle floating dust particles within the light beam.",

    "setting.sound.name": "Mechanical Typewriter Sound",
    "setting.sound.desc": "Offline-synthesized keystrokes, carriage return, escapement, margin bell, and lamp switch sounds.",
    "setting.voice.name": "Sound Voice",
    "setting.voice.desc": "Select Mechanical, Braun, Hermes 3000, or Morse Telegraph audio voice.",
    "setting.volume.name": "Volume",
    "setting.volume.desc": "Adjust master volume for typewriter sound effects.",
    "setting.marginBell.name": "Margin Bell",
    "setting.marginBell.desc": "Play the margin bell near the line end or on soft wrap; keystroke and carriage-return sounds are unaffected.",
    "setting.telegraphWpm.name": "Telegraph Speed (WPM)",
    "setting.telegraphWpm.desc": "Applies only when Sound Voice is set to Telegraph (12–40 WPM).",
    "setting.telegraphInterrupt.name": "Interrupt Telegraph on Keypress",
    "setting.telegraphInterrupt.desc": "When enabled, new keypresses immediately cut off ongoing Morse code; when disabled, characters queue in order.",

    "setting.headMotionIntensity.name": "Printhead Motion Intensity",
    "setting.headMotionIntensity.desc": "Adjust carriage sway and strike recoil amplitude (0 = steady/no sway, 100 = full motion).",
    "setting.braunLedBreath.name": "LED Breathing Rate",
    "setting.braunLedBreath.desc": "Adjust Braun indicator LED pulse speed (0 = steady on, higher = faster).",
    "setting.reducedMotion.name": "Reduce Motion",
    "setting.reducedMotion.desc": "Disable carriage pulse and dust animations while keeping static rail and audio.",

    "setting.renderBackground.name": "Render Backgrounds",
    "setting.renderBackground.desc": "Experimental Beta feature (currently locked off and unavailable): Victorian theater curtains and walnut desk revealed on collapsed sidebar sides, independent of the top margin backdrop.",
    "setting.theaterCurtain.name": "Theater Curtain Palette",
    "setting.theaterCurtain.desc": "Depends on the Render Backgrounds Beta feature and is currently locked.",

    "setting.reset.name": "Reset to Defaults",
    "setting.reset.desc": "Restore paper, filter, lighting, sound, and cursor settings back to initial defaults.",
    "setting.reset.btn": "Reset All",
    "commands.footnote": "Assign keyboard shortcuts to these commands in Obsidian -> Settings -> Hotkeys.",

    "opt.paper.onionskin": "Onionskin",
    "opt.paper.cotton": "Cotton",
    "opt.paper.laid": "Laid",
    "opt.paper.linen": "Linen",
    "opt.paper.parchment": "Parchment",
    "opt.paper.night": "Night",

    "opt.ink.default": "Classic Carbon",
    "opt.ink.victorian-red": "Victorian Crimson",
    "opt.ink.klein-blue": "International Klein Blue",

    "opt.filter.clean": "Clean Filter",
    "opt.filter.hokkaido-blue-hour": "Hokkaido Blue Hour",

    "opt.machine.classic": "Classic Mechanical",
    "opt.machine.braun": "Braun Industrial",
    "opt.machine.hermes": "Hermes 3000",

    "opt.printhead.precision-needle": "Precision Needle",
    "opt.printhead.standard-block": "Standard Block",

    "opt.lightSet.auto": "Auto (Match Machine)",
    "opt.lightSet.braun": "Braun Light Set",
    "opt.lightSet.classic": "Classic Light Set",

    "opt.room.paper-and-ink": "Paper & Ink",
    "opt.room.midnight-study": "Midnight Study",
    "opt.room.moonlit-poetry": "Moonlit Poetry",
    "opt.room.braun-cobalt": "Cobalt Glow",
    "opt.room.braun-mercury": "Mercury Electric",
    "opt.room.braun-amber-orange": "Amber Orange",

    "opt.backdrop.aquarium": "Submarine at Night",
    "opt.backdrop.cyberpunk": "Cyberpunk 2077",
    "opt.backdrop.none": "Off (Solid Margin)",

    "opt.curtain.burgundy": "Victorian Burgundy Velvet",
    "opt.curtain.emerald": "Peacock Emerald Velvet",
    "opt.curtain.peacock": "Peacock Emerald Velvet",

    "opt.lightSource.carriage": "Carriage Focus",
    "opt.lightSource.desk-lamp": "Desk Lamp",
    "opt.lightSource.moonlight": "Moonlight / Window",

    "opt.voice.standard": "Standard",
    "opt.voice.braun": "Braun",
    "opt.voice.hermes": "Hermes 3000",
    "opt.voice.telegraph": "Telegraph",

    "ribbon.toggle": "Toggle Typewriter Prelude",
    "status.on": "✦ Typewriter: On",
    "status.off": "Typewriter: Off",

    "cmd.toggleMode": "Toggle Typewriter Mode",
    "cmd.toggleLamp": "Toggle Dynamic Lighting",
    "cmd.toggleSound": "Toggle Typewriter Sound",
    "cmd.toggleBackground": "Toggle Rendered Backgrounds (Beta · Locked)",
    "cmd.recenterCursor": "Recenter Cursor to Machine",
    "cmd.repairInk": "Repair Ink Marks in Current Note",
    "cmd.cycleInk": "Cycle Ink Color",

    "action.switchMachine": "Switch Typewriter Style",
    "action.switchToClassic": "Switch to Classic Mechanical",
    "action.switchToBraun": "Switch to Braun Industrial",
    "action.switchToHermes": "Switch to Hermes 3000",
    "action.turnOnLamp": "Turn On Lighting",

    "lamp.brightness": "Light Intensity",
    "lamp.deskLampHidden": "Desk Lamp (3D lamp hidden, click to restore)",
    "lamp.deskLampVisible": "Desk Lamp (click to hide 3D lamp while keeping light)",
    "lamp.switchToDeskLamp": "Switch to Desk Lamp mode",

    "notice.reset": "Typewriter Prelude settings restored to defaults",
    "notice.modeOn": "Typewriter Prelude enabled",
    "notice.modeOff": "Typewriter Prelude disabled",
    "notice.machineSwitched": "Switched typewriter: {name}",
    "notice.soundOn": "Mechanical typewriter sound enabled",
    "notice.soundOff": "Mechanical typewriter sound disabled",
    "notice.betaBackgroundLocked": "Render Backgrounds is an experimental Beta feature and is currently disabled.",
    "notice.inkNeedFile": "Ink Repair: Please open a note first",
    "notice.inkNeedEdit": "Ink Repair: Please use in editing view",
    "notice.inkRepaired": "Ink Repair: Restored {count} span(s)",
    "notice.inkNoRecord": "Ink Repair: No recoverable records found",
    "notice.inkFailed": "Ink Repair: Failed, please check the console",
    "notice.lightSwitchOn": "Lighting: {name} (On)",
    "notice.lightSwitch": "Lighting: {name}",
    "notice.lightOff": "Typewriter lighting: Off",
    "notice.lightTheme": "Lighting theme: {name}"
  }
};

function normalizeLang(lang) {
  return lang === "en" ? "en" : "zh";
}

function hasKey(lang, key) {
  const l = normalizeLang(lang);
  return !!(
    (DICT[l] && Object.prototype.hasOwnProperty.call(DICT[l], key)) ||
    Object.prototype.hasOwnProperty.call(DICT.zh, key)
  );
}

function t(lang, key, params = null, fallback = null) {
  const l = normalizeLang(lang);
  let text;
  if (DICT[l] && Object.prototype.hasOwnProperty.call(DICT[l], key)) {
    text = DICT[l][key];
  } else if (Object.prototype.hasOwnProperty.call(DICT.zh, key)) {
    text = DICT.zh[key];
  } else {
    text = fallback !== null ? fallback : key;
  }
  if (params && typeof text === "string") {
    for (const [k, v] of Object.entries(params)) {
      text = text.split("{" + k + "}").join(String(v));
    }
  }
  return text;
}

module.exports = { DICT, normalizeLang, hasKey, t };
