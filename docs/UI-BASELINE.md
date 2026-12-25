# Overseas UI 基准：Fluent Design 2 + WinUI 3

> 2026-12-03 由用户更正设定。此前会话中的「WinUI3 风格」等表述统一以本文档为准。
> 所有新界面、新组件、新样式必须遵循本基准；修改现有界面时顺带校准令牌。
> 外观默认 Auto（按浏览器自动匹配到 Fluent / Chrome / Acorn / Immersive Live），也可手动指定 Fluent / Chrome / Acorn / Immersive Live；规则见 §5.6。

## 权威参考

| 资源 | 链接 |
|---|---|
| Fluent 2 设计系统官网 | https://fluent2.microsoft.design |
| Windows 应用设计文档（WinUI） | https://learn.microsoft.com/zh-cn/windows/apps/design/ |
| Fluent UI React v9 Storybook（交互式组件库） | https://storybooks.fluentui.dev |
| Fluent UI GitHub 仓库 | https://github.com/microsoft/fluentui |
| WinUI 3 Gallery（原生控件示例） | https://github.com/microsoft/WinUI-Gallery |

## 1. 字体与排版（Type Ramp，Windows 11 官方值）

字体栈（所有界面统一）：

```css
"Segoe UI Variable Text", "Segoe UI Variable", "Segoe UI",
"Microsoft YaHei UI", "Noto Sans CJK SC", "Source Han Sans SC", sans-serif
```

- 中文回退必须是 **Microsoft YaHei UI**（微软官方指定的简体中文 UI 字体）。
- 字重只用 **常规 400** 与 **半粗体 600**；不使用 Bold/Italic（规范明确排除）。
- 大小写一律句子式（Sentence case），全中文界面即正常书写。
- 最小可读规格：14px 常规 / 12px 辅助说明，低于此值不允许。

| 级别 | 字重 | 字号/行高 | 本项目用途 |
|---|---|---|---|
| Caption | 400 | 12/16 | hint、辅助说明 |
| Body | 400 | 14/20 | 正文、表单 |
| Body Strong | 600 | 14/20 | 卡片小标题、字段 label |
| Body Large | 400 | 18/24 | 重要正文（备用） |
| 面板标题 | 600 | 16/20 | 工具栏面板顶部的品牌名（介于 Body Strong 与 Subtitle 之间） |
| Subtitle | 600 | 20/28 | 页面标题（如设置页 h1） |
| Title | 600 | 28/36 | 大标题（备用） |

**中文行高按 1.5 倍取整（v5.19.36 修订）。** 上表 12/16 是 Windows 英文 Caption 的官方值；
中文 12px 配 16px（1.33 倍）在多行时偏挤，12px 说明文字统一用 **12/18**。
14px 正文 20px、16px 面板标题 20px、20px 标题 28px 不变。

**字号只允许出现上表这些值。** 13px、11px 这类体系外字号是「看着不和谐」最常见的来源：
同一屏里 12/13/14 混用，人眼分辨不出差在哪，只会觉得不齐。

## 2. 色彩令牌（浅色 / 深色）

| 令牌 | 浅色 | 深色 | 说明 |
|---|---|---|---|
| bg（窗口基面） | `#f3f3f3` | `#202020` | WinUI SolidBackgroundFillColorBase |
| surface（卡面） | `#ffffff` | `#2b2b2b` | Layer/卡面 |
| surface-subtle | `#f9f9f9` | `#323232` | 次级面（输入框底） |
| text（主文字） | `#242424` | `#ffffff` | Fluent 2 neutralForeground1 |
| text-2（次级） | `#616161` | `#d6d6d6` | 说明文字 |
| text-3（弱化） | `#787878` | `#a8a8a8` | hint；浅色实测白底 4.4:1，满足 12px 小字的 AA 要求（v5.19.36 修订，原 `#8a8a8a` 仅 3.5:1） |
| accent（强调） | `#0078d4` | `#60cdff` | Windows 11 默认系统强调色；深色主题用亮变体 |
| accent-hover | `#005fb8` | `#8edcff` | 交互态 |
| on-accent | `#ffffff` | `#0b3a52` | 强调色上的文字 |
| stroke | `rgba(0,0,0,.08)` | `rgba(255,255,255,.08)` | ControlStrokeColorDefault |
| stroke-strong | `rgba(0,0,0,.15)` | `rgba(255,255,255,.15)` | 输入框描边 |
| danger（错误） | `#c42b1c` | `#ff99a4` | WinUI 错误色 |
| surface-acrylic（浮层） | `rgba(255,255,255,.90)` | `rgba(43,43,43,.90)` | 语音胶囊等 Acrylic 浮层；**必须半透明**，否则背景模糊没有意义 |
| stroke-acrylic | `rgba(0,0,0,.10)` | `rgba(255,255,255,.14)` | 浮层描边，比 `stroke` 略强，让它从背景上浮起来 |
| fill-neutral | `rgba(0,0,0,.06)` | `rgba(255,255,255,.10)` | 浮层上控件的中性填充（如胶囊里的「打开设置」） |

原则：强调色克制使用——只标示交互态（链接、主按钮、开关选中态）；大面积界面永远是中性色。

## 3. 圆角（WinUI 3 控件几何）

| 令牌 | 值 | 用途 |
|---|---|---|
| radius-control | `4px` | 按钮、输入框、select 等控件 |
| radius-card | `8px` | 卡片、面板、弹出层容器 |
| radius-flyout | `8px` | popup 等浮出层 |

开关（ToggleSwitch）轨道保持全圆角胶囊形，不受上表约束。

## 4. 阴影 / 海拔（Fluent 2 elevation，分层克制）

- 卡片：`0 2px 8px rgba(0,0,0,.06), 0 0 1px rgba(0,0,0,.05)`（浅色），深色加深至 .30/.34
- 浮出层：`0 6px 20px rgba(0,0,0,.12), 0 1px 2px rgba(0,0,0,.08)`，深色相应加深
- 对话框：`0 18px 52px rgba(0,0,0,.22)`
- 优先用描边分层，阴影只给真正浮起的层级。

## 5. 控件与间距（WinUI 3 硬值）

- **控件高度恒为 32px。** 输入框、下拉框、按钮一律 32，**不写 36 或其他中间值**。
- **间距按语义分组，同一组内必须用同一个值**（v5.19.36 修订，取代原「只取 4 的倍数」）。

  | 语义 | 值 | 例 |
  |---|---|---|
  | 块间距 | 20 / 24 | 字段之间、卡片之间 |
  | 贴附距离 | 8 | 标签→控件、控件→说明、标题→副标题 |
  | 极紧贴 | 4 | 标题与其说明 |
  | 图标与文字 | 8 | 输入框前缀图标、复制图标 |

  原规则「只取 4 的倍数」与「hint 要比字段间距更紧」直接冲突（hint 曾用 6）。
  **真正的判据是「同一语义有没有出现第二个值」**，而不是单个数字能否被 4 整除——
  6 / 10 / 14 混进来之所以难受，是因为它们各自只出现一次，打破了节奏。
- **一个界面只有一条左边界。** 页头图标、卡片边缘、行内文字、底部按钮必须落在同一竖线上；
  块级左右内边距**取同一个数**（popup 16、设置页卡片 20）。
  左边界混用 16 / 14 / 12 是最常见的"看着不齐"来源。
- **输入框用 WinUI 的「白底 + 结构线」**：底色接近白（不是灰块），边框 1px `#d6d6d6`，
  **底部 1px 加深到 `#8a8a8a`**。这条底线是 WinUI 输入框的识别特征，缺了会显得漂浮、发灰。
- **下拉框是自定义组件 `ui-select`**（2026-12-22）：原生 `<select>` 由 `ui-select.js` 增强为「触发器 + 弹出 listbox」，不再用 `appearance: none` + 背景图应付；触发器与输入框共用字段令牌，菜单与选项由 `--ui-select-*` 令牌描述，四套主题各自覆写（见 §5.6「自定义下拉」）。
- **复选框自绘**：20px 方框、圆角 4、2px 勾。不用 `accent-color`——原生勾偏肥，方块比例也不对。
- **顶栏导航选中态**：accent-soft 填充 + accent 文字 + 1px `accent-soft-2` 描边，圆角矩形（Fluent：容器 8px、条目 6px、项高 30，与搜索分类条 `.cat-bar` 同形），不加指示条；图标用 16px 描边。
- **开关**：40×20 胶囊 + 12px 圆钮，选中填充 accent。
- **数字输入框宽 96px**（不是 140）：一两位数字配一个半宽的框，看起来像"没做完的输入框"。
  设置行里的数字框用 `.row-ctl > input[type="number"] { align-self: flex-end; }` 靠右对齐到控件列末端，
  右侧与同列其它输入框齐平，不悬在 220–340px 控件列的左端。
- **可枚举的字段用 `select`，不要用 `datalist`。** Chrome 的 `<input list>` 会按输入框现值**过滤**候选——模型名这类长字符串会把列表滤到只剩一条，看起来像"没拉全"；它右侧的箭头由浏览器绘制，改不了，和本页 `select` 的 chevron 不是一套。确需手填时在 `select` 末尾放「自定义…」，选中后显示文本框。
- **输入框 + 次要按钮同一行**（`.field-row`）：`display:flex; gap:8px`，输入框 `flex:1; min-width:0`，按钮 `flex:none` 且高度与输入框同为 32。按钮文字用动词（「获取列表」），不要用「…」之外的符号。

### 5.1 文字层级与行距（v5.2.9 定）

三层，靠**字号 + 颜色**分开，不靠"都是 14/600 只差间距"：

| 层 | 规格 | 用途 |
|---|---|---|
| 卡片标题 | 14/20 **600**，`--text` | 「模型接口」「深度概览」 |
| 字段名 | 12/16 **600**，`--text-2` | 「供应商」「API 地址」 |
| 输入值 / 正文 | 14/20 400，`--text` | 框内文字、开关行标题 |
| 辅助说明 | 12/**18** 400，`--text-3` | hint、说明段落（中文 1.5 倍） |

- **标题到内容，必须比段落之间更远。**（v5.19.39 修订，推翻旧规则「标题与其说明贴紧 4px」）

  | 关系 | 值 | 理由 |
  |---|---|---|
  | 卡片标题 → 首块内容 | **12px** | 标题统领整块，不隶属于第一段 |
  | 段落之间 | **8px** | 同一块内的分组 |
  | 字段之间 | 20px | 不同字段 |
  | 字段名 → 控件 | 8px | 贴附 |
  | 控件 → 其 hint | 8px | 贴附 |

  标题若比段间距还近（旧规则 4px 对 8px），读者会以为标题只属于第一段，
  第二段看起来就"脱离"了——这是最反直觉的一种不和谐，因为它违反了「越亲密越近」的视觉分组原则。
  **任何间距改动都要先确认这个大小关系没被破坏。**

- 说明之下仍用一条 `--stroke` 分割线与字段区隔开。**卡片内每一块（说明区、字段区、机制说明）之间都靠这条线分隔**，
  不要只靠间距——只靠间距时，读者要靠"读一句才知道换了一块"。
- **卡片标题后无论跟什么，都必须补 12px**（`h2 + .lead` 由 `.lead` 自带、`h2 + .note / .kv / .row` 显式声明）。
  不补就是 0，标题会贴死。列表首行还要把 `padding-top` 归零（`.kv:first-of-type`），否则 12 + 10 会叠加成 22。
- **弹窗同一条链**：标题 → 首段 12px、段间 8px、段 → 代码块 12px、代码块 → 按钮 16px。
  不要因为"是逻辑递进"就给段间更大的值——递进关系靠语序和内容表达，不靠额外留白。
- **例外：面板的行标题与单行副标题用 4px**（`.row-title → .row-desc`、`.head-name → .head-sub`）。
  这类组合的第二行是对标题本身的补充（版本号、一句话描述），不构成第二段，
  所以不适用「标题间距 > 段间距」——4px 让两行读成一个条目。**判断依据是「会不会有第三段」**。
- 开关行的标题用 **400**，不要 600：它和卡片标题同重就会糊成一片。

## 5.2 设计令牌（唯一真源，v5.19.40）

`ui-tokens.css` 是所有界面颜色、字号、行高、间距、控件尺寸的唯一来源。
**组件样式里不写死数值**，一律 `var(--ui-*)`——改令牌等于全站同步，不需要再按位置逐个改。

| 类别 | 令牌 | 说明 |
|---|---|---|
| 颜色 | `--ui-bg` `--ui-surface[-hover/-press/-muted/-subtle]` `--ui-text[-2/-3]` `--ui-stroke[-2/-strong]` `--ui-field-*` `--ui-accent*` `--ui-on-accent` `--ui-danger` `--ui-ok` | 浅色 / 深色两套，随系统切换 |
| 浮层 | `--ui-surface-acrylic` `--ui-stroke-acrylic` `--ui-fill-neutral` | Acrylic 面、其描边、其上的控件填充；三者都必须成对提供浅/深 |
| 字号 | `--ui-fs-page/panel/body/large/label/caption` + 同名 `--ui-lh-*` | **成对使用**，不单独引用行高 |
| 间距 | `--ui-gap-title/para/block/attach/tight/inline/section/card` | 语义见 §5.1，不按数值命名 |
| 内边距 | `--ui-pad-card/nested/control/button/row` | 按容器类型 |
| 控件 | `--ui-control-h`、`--ui-icon-sm/md/lg/mark` | |
| 尺寸 | `--ui-w-panel`、`--ui-indent-sub` | |

**新增界面时：**

1. `<link rel="stylesheet" href="ui-tokens.css">`（放在本页 `<style>` 之前）；
2. 只引用令牌，不复制数值；
3. 需要新语义时**先加令牌、再引用**，不要在组件里写一个新数字。

**不入令牌的几何常量**——组件自身尺寸，不参与页面节奏，改了只影响该组件：

- 开关轨道 40×20、滑块 12、轨道圆角 10；
- 头像 56 / 圆角 12 / 内部图标 32；
- 分段控件内部（padding 3、gap 2、按钮 4px 16px）；
- 底线输入框的微内边距（4px 2px / 6px 2px）与 focus 补边框的 padding 补偿。

**跨页差异是靠这套机制消除的，不是靠人记**：本轮就抓到两处——
面板的成功色 `#0f7b0f` 与设置页 `#107c5a` 不同、深色按钮文字 `#000000` 与 `#0b3a52` 不同，
合并到令牌后自动只剩一份。

**测试**：`样式令牌：所有界面只引用 ui-tokens.css` 检查四件事——
四个界面都引入了令牌、设置类页面不再自带 `:root`、
页面引用的每个 `--ui-*` 都已在令牌文件里定义（拼错会直接失败）、字号与行高不写死。

令牌的默认值属于 Fluent 风格。Chrome / Acorn 两种可选风格通过 `themes.css` 在同一组令牌上做
局部覆盖，见 §5.6——组件仍然只引用令牌，不新增按风格分支的组件样式表。

### 5.3 按钮与操作归属（v5.19.41）

- **主按钮与次要按钮同字重（400）**，强调只靠背景色。曾给主按钮 600，结果它在并排时显得"更高"——
  实测两者都是 `--ui-control-h`（32px），但「600 字重 + 实心底色 + 更接近正方形的宽高比」三者叠加，
  人眼会误判高度。Fluent 的 AccentButton 同样用 Normal 字重。

- **操作按作用范围放置**：
  - 只作用于某张卡片的操作（测试连接、获取模型）→ 卡片内底部，与字段同一左边界；
  - 作用于整页的操作（保存）→ 页面底部。

- **状态必须跟着它的按钮。** 卡片级操作的状态在卡片内，页面级操作的状态在页面底部。
  一个元素承担两种反馈时要拆开（`status` / `statusSave`），不要让反馈出现在离按钮很远的另一处。
  切换页面时两者都要清空。

- 卡片内操作行用 `.card-actions`：`display:flex; align-items:center; gap:8px; margin-top:20px`。

### 5.4 可选文字：放不下就整段收起（v5.19.47 重做）

搜索框上方那一行是「类别栏 + 多语言开关」。宽度不够时**先隐藏开关的文字**，让类别栏保持原宽；
再不够才让类别栏滚动（此时由左右箭头提示）。顺序不能反——类别栏是主功能，开关文字是说明。

**做成一条原语，组件不写宽度计算：**

```
容器  .fit-row      行内只有「主内容 + 一个可收起的文字块」
文字  .fit-label    要收起的那个文字块
样式  .fit-row.is-compact .fit-label { display: none }
脚本  fitOptionalText(row)  放在布局同步入口（resize / 字体就绪 / 切换引擎 / 切换开关）
```

- **怎么判断"放不下"**：把每一行子块临时置成 `flex:none; width:max-content`，量出它**想要**多宽，累加 + 行内间距，
  再与行宽比较。这样既不用知道子块内部结构（可滚动的类别条、会展开国旗的开关都一样对待），
  也不会被"类别条内部横向滚动"骗到（`scrollWidth` 在滚动容器上量的是自身宽，见下）。
- **为什么不用纯 CSS**：CSS 没有"我放得下吗"这种查询。能纯 CSS 的只有断点——
  上一版就是容器查询 + 两组像素阈值（400 / 495），标定时 Bing 只有 4 个类别；
  加了「地图」「学术」后类别栏自然宽从 258 涨到 380，两档同时失效。
  **类别数量、字号、文案都是会变的东西，断点不会自己跟着变。** 要么断点（要人跟），要么实测（自己跟）。
- **实测也不能手写公式**：早先版本写的是「类别栏内容宽 + 内边距 + 开关宽」，看起来没问题，
  但那是把当前 DOM 结构写进了判定里；`bar.scrollWidth` 在横向滚动容器上永远等于自身宽，
  写完当天就踩了一次。现在只问每个子块"你想要多宽"，结构改了也不用动。

**其余规则不变：**

- **放不下就整段隐藏，不做缩写。** 曾用 `多语` 顶替（`font-size:0` + `::after`），
  半截文案比不显示更差：读者要多花一步解码，而且 11px 的「多语」和旁边 12px 的类别字对不齐。
- **文字隐藏后必须还有无障碍名称**：开关上加 `aria-label="多语言搜索"`，不能指望 `title` 兜底。
- **过渡结束后要重算**：国旗展开有 240ms 动画，期间量到的宽度是中间值，
  所以开关状态同步（`syncLangUI`）之后要 `setTimeout(syncCatLayout, 260)`，否则类别栏被挤却不出箭头。
- **顺序**：`syncCatLayout()` 里先隐藏箭头 → `fitOptionalText()` → 再量类别溢出。
  反过来的话箭头自身宽度会算进"需要多少"，判定被自己的装饰元素污染。

### 5.5 浮层必须两套，不要拿深色当"高级感"（v5.19.45）

语音胶囊（`.voice-status`）原来写死 `rgba(32,32,32,.90)` + 白字，浅色模式下就是一块黑胶囊——
用户的原话是「像是夜间模式的效果」。**浮层不是例外面**：它浮在页面上，更要跟页面同一套主题。

- **浮层用 `--ui-surface-acrylic` + `--ui-stroke-acrylic`**，两者都由令牌在浅/深之间切换；
  组件里不写 `rgba(255,255,255,…)` 或 `#fff` 这类只在深色下成立的白色。
- **半透明是硬要求**：`backdrop-filter: blur()` 只有在背景半透明时才看得见；改成不透明白底，
  模糊就成了装饰性代码，浮层会变成"贴上去的纸片"。
- **浮层上的控件用 `--ui-fill-neutral`**：浅色胶囊接近白，再用白色填充的按钮会与底色同值、
  只剩一圈描边。填充要由主题决定，不由"深色时这样好看"决定。
- **状态色也走令牌**：权限拦截的描边用 `--ui-danger`（浅 `#c42b1c` / 深 `#ff99a4`），
  不再用 `#ea4335` 这种与体系无关的写死红。
- 波形条本身的颜色（`--c` 内联在 20 个 `<i>` 上）属于品牌动效，两套主题共用同一渐变；
  它在浅色胶囊上仍可辨（青→蓝，2px 宽），不需要为浅色另调一版。

### 5.6 外观风格：Auto / Fluent / Chrome / Acorn / Immersive Live（v1.9.0）

**四种具体风格，名字固定为 `Fluent`、`Chrome`、`Acorn`、`Immersive Live`**（卡片上方是简单特征介绍，下方是 Logo +「依据 … 设计语言」署名）；偏好默认 `Auto`（自动），
按浏览器匹配到具体风格。`Fluent` 即本基准前五节定义的 Fluent Design 2 + WinUI 3；
`Chrome` 对应 Chrome 桌面浏览器的 Chrome Refresh 2023，`Acorn` 对应 Firefox 新版的 Acorn 设计系统，
`Immersive Live`（中文名「沉浸光感」）对应华为鸿蒙 HarmonyOS 7（API 26）的沉浸光感 / Spatial UI。

**Auto 匹配规则**（`theme.js` 的 `AUTO_MATCH`）：

| 浏览器 | 引擎 | 匹配风格 |
|---|---|---|
| 华为鸿蒙浏览器（HarmonyOS / OpenHarmony） | `harmony`（UA 含 `HuaweiBrowser/`、`ArkWeb/`、`HarmonyOS` 或 `OpenHarmony`，或 UA-CH 品牌含 Huawei / Harmony） | Immersive Live |
| Microsoft Edge | `edge`（UA 的 `Edg/` 或 UA-CH 品牌含 Microsoft Edge） | Fluent |
| 其他 Chromium / Blink 浏览器 | `blink`（`Chrome/`、`Chromium/`、UA-CH 有品牌） | Chrome |
| Firefox（Gecko） | `gecko`（`Firefox/` 或 `Gecko/` 且非 Chromium） | Acorn |
| Ladybird（LibWeb） | `ladybird`（UA 含 `Ladybird/`，优先于其兼容串 `AppleWebKit/` + `Chrome/`） | Fluent（同默认回退） |
| 无法识别 | `unknown` | Fluent（`AUTO_FALLBACK`） |

**鸿蒙 PC 浏览器实测 UA**（2026-12 查华为消费者官网与鸿蒙社区样例，UA 带华为标识）：
`Mozilla/5.0 (PC; HarmonyOS 5.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/114.0.0.0 Safari/537.36 ArkWeb/4.1.6.1 HuaweiBrowser/5.1.8.311`，
OpenHarmony 7 的 PC 样例为 `(PC; OpenHarmony 7.0; ...) ... Chrome/144.0.0.0 ... ArkWeb/7.0.0.111 HuaweiBrowser/6.1.9.323`。
它的 UA 同时含 `Chrome/`，所以 `detectEngine()` 把 `harmony` 判在通用 Blink 之前。
旧 Windows 版华为浏览器的 `HBPC/` 不带鸿蒙标识，按普通 Blink 处理。
Ladybird 是独立引擎 LibWeb，UA 为兼容带 `AppleWebKit/537.36 (KHTML, like Gecko) Chrome/<版本> Safari/537.36` 尾巴，
`detectEngine()` 因此在最前面判 `Ladybird/`；浏览器信息按 Ladybird / LibWeb 展示（不标成 Blink/Chrome），
Auto 主题回退 Fluent。

Gecko 的判断与映射已经写好并测试，但当前只发行 Chromium 扩展，界面上不显示这条规则，
属于静默保留；将来发布 Firefox 版无需改主题逻辑。

| 风格 | 取向 | 主要特征 |
|---|---|---|
| **Fluent**（默认） | Windows 11 / Edge | 既有令牌与组件，不做任何覆盖 |
| **Chrome** | Chrome Refresh 2023（Material 3） | 白/浅蓝底、`#1a73e8` 强调色、胶囊形搜索框与分类条、圆形语音按钮与圆形快捷方式图标、胶囊高亮的联想菜单、Google Sans / Roboto 字体栈；深色为 `#202124` 底、`#8ab4f8` 强调色 |
| **Acorn** | Firefox 新版（Project Nova / Acorn） | 暖白底叠烟紫与暖橙光晕、`#7a3fe0` 强调色、18px 大圆角搜索框、胶囊分类与渐变选中态、圆角方形快捷方式图标、保留左侧竖线的联想菜单、Mozilla Text / Inter 字体栈；深色为 `#1b1420` 底、`#c4a1ff` 强调色 |
| **Immersive Live**（Auto 匹配鸿蒙浏览器） | 华为鸿蒙 HarmonyOS 7 沉浸光感（Immersive Light / Spatial UI） | 通透毛玻璃材质 + 边缘高光 + 柔光反馈；宇宙蓝 `#0a59f7` 强调色、冷白蓝底叠青蓝与紫蓝光晕；悬浮胶囊分类条、胶囊搜索框（`backdrop-filter`、蓝光晕、聚焦光环）、渐变蓝选中胶囊、连续圆角玻璃快捷方式图标、玻璃下拉与弹窗、圆角玻璃设置卡片、胶囊按钮；深色为 `#071224` 深空底叠蓝紫光晕、`#5291ff` 强调色；HarmonyOS Sans 字体栈；新标签页背景带 24s 缓慢流光（`prefers-reduced-motion` 停用） |

**Immersive Live 依据**：华为开发者文档《沉浸光感》设计指南与最佳实践（HarmonyOS 7 / API 26）。
核心视觉语言是「背景模糊 + 透光 + 边缘高光」的玻璃材质与光晕/折射/流光反馈，
材质按厚度分 ULTRA_THIN → ULTRA_THICK 五档，交互带按压柔光；设计指南同时给出深色示范渐变
`#06152B → #1A3E8F → #6C93EA → #E8F0FF`、卡片 `borderRadius 16`、悬浮胶囊导航等参考。
落到本扩展：搜索框用薄档玻璃、下拉与菜单更厚、弹窗最厚；不引入大面积常驻粒子动画（功耗），
只保留背景极缓慢的流光与悬停/聚焦柔光。

**范围**：新标签页、设置页、弹窗、麦克风授权页。Bing 结果页的 Prism 卡片
（`prism-content.css`）对齐 Bing 原生卡片，不属于主题范围；Bing 页内的搜索框与结果区同样不改。

**实现契约**

- `theme.js` 在每个界面的 `<head>` 末尾同步加载（在 `themes.css` 之后、`<body>` 之前），
  首帧先按 `localStorage['overseas.theme']` 同步解析并写 `<html data-ui-theme="…">`，再读
  `chrome.storage.local` 的 `appearanceConfig.theme` 校正；监听 `storage.onChanged`，
  让已打开的所有扩展页面即时切换。存储里与缓存里保存的是**偏好**（`auto` / 具体风格 id），
  `<html data-ui-theme>` 上写的永远是具体风格 id（解析后的结果），不会出现 `auto`。
- `themes.css` 只在 `html[data-ui-theme="chrome"]`、`"acorn"` 与 `"immersive"` 下覆盖：
  同一组令牌（新标签页的 `--font-ui` / `--bg` / `--surface*` / `--accent*` / `--radius*` /
  `--tile-*` 与设置页的 `--ui-*`），再加少量组件几何规则。**Fluent 不写覆盖块**，
  默认外观必须保持原样。Immersive Live 的毛玻璃依赖 backdrop-filter，卡片/下拉/弹窗必须
  同时有半透明背景与边缘高光（`inset 0 1px 0`），否则会退化成普通浅色块。
- 每个风格都要提供浅色与深色两套令牌，颜色随 `prefers-color-scheme` 切换。
- **共享样式里的规则要限定作用域**：设置页表单规则用 `.wrap` 前缀，弹窗按钮用 `.foot .btn`，
  不允许出现裸 `input`、裸 `button` 选择器，否则会命中新标签页搜索框等组件。
- **单一元数据来源**：`theme.js` 的 `THEMES` 是风格注册表，每项含 `id`、`name`、`desc`、
  `design`（官方设计体系全名）、`brand`（署名品牌色）、`logo`（内联品牌 SVG）；
  `OPTIONS` / `IDS` / `PREFERENCES` 都由它派生。
  设置页「外观」的卡片（含 Auto）由 `prism-options.js` 的 `renderThemeOptions()` 按 `OPTIONS` 生成，
  HTML 只有一个 `#themeGrid` 容器。
- **卡片结构（v1.9.0 定）**：预览示意 → 风格名 → 一句简单特征介绍（`desc`）→ 署名行。
  署名行复用搜索结果页「Logo + 由 … 提供 … 支持」的模式：左侧 14px 品牌 Logo，右侧
  `依据 <b>官方体系名</b> 设计语言`；层级也对齐搜索页——上方介绍 14px / 20px 正文色（`--ui-text-2`），
  署名 12px / 16px 弱化色（`--ui-text-3`），不能与介绍同字号。品牌名 600 字重，颜色与搜索结果页来源行
  对齐、取注册表 `brand`：Fluent `#0078D4`；Chrome 用 Gemini 时代的 Google 炫彩渐变
  `linear-gradient(90deg, #4285F4, #A142F4, #EA4335, #F9AB00, #34A853)`（`background-clip: text`，
  与搜索页翻译来源的渐变品牌字同一做法）；Acorn 用 Firefox/Acorn Design System 的紫色 `#7844F0`；
  Immersive Live `#CF0A2C`。`brand` 以 `linear-gradient(` 开头时走渐变分支，其余按纯色 `color`。
  **若体系全名本身含「设计 / Design」则去掉「设计语言」后缀**
  （如 `Material Design 3` → `依据 Material Design 3`）。规则集中在 `theme.js` 的 `designSuffix()`，
  不要写死在模板里。Auto 没有署名行。
- **新增风格** = ① `theme.js` 的 `THEMES` 加一项（`id` / `name` / `desc` / `design` / `brand` / `logo`）；
  ② `themes.css` 加 `html[data-ui-theme="<id>"]` 的令牌与组件覆盖块，以及
  `.theme-preview-<id>` 预览样式（预览结构为 `.tp-bar > i × 3` + `.tp-search`）；
  ③ 需要参与自动匹配时在 `AUTO_MATCH` 加引擎映射（并在 `AUTO_FALLBACK` 之外确认有命中）。
  不写页面副本、不改设置页 HTML，也不要在 `prism-options.js` 里另存名称表。
- **入口**：设置页顶级项「外观」（位于「新标签页」之后），五张单选卡片
  （Auto / Fluent / Chrome / Acorn / Immersive Live，三列网格，窄屏两列 / 单列），
  点击即应用并写入 `appearanceConfig`，不需要保存按钮。页面**不设切换状态行**，不要出现「已切换为 …」之类的
  提示；Auto 当前解析到的具体风格写在 **Auto 卡片内部**底行（`#themeAutoMatch`，复用`.theme-base` 的位置与
  12px 字号：10px 品牌色小圆点 + `当前匹配 <b>Chrome</b>`，风格名取 `resolve('auto')` 对应条目的 `name` 与 `brand`）。
  切换保存失败用页面底部浮层 `setUaStatus('保存失败，请重试。', true)` 反馈。工具栏弹窗不放风格选择器
  （弹窗只放能当场拨动的开关）。

**文案**：风格名称只用 `Auto`、`Fluent`、`Chrome`、`Acorn`、`Immersive Live`；Auto 说明固定为
「依据浏览器特征自动匹配。」。四种风格上方介绍只写官方视觉特征、不用冒号：
Fluent `Mica 材质、圆角与强调色。`、Chrome `Material You 配色、圆角与胶囊控件。`、
Acorn `暖光渐变、圆角与烟紫配色。`、Immersive Live `通透材质、光晕与悬浮组件。`。
下方署名行统一为 `依据 {官方设计体系名} 设计语言`：
`Microsoft Fluent 2`、`Material Design 3`（全名含 Design，省略设计语言后缀）、
`Firefox Project Nova`、`HarmonyOS 7 沉浸光感`。只描述当前样子，
不写新增 / 不再 / 旧版之类的改动痕迹。

**标识与声明**：外观页卡片上的厂商 Logo 与设计体系名称只说明风格参考来源。`#themeNotice` 位于卡片网格下方
（距网格 `var(--ui-gap-card)`、左右 `2px`），**随当前选中的风格常驻显示**：载入设置页、用户切换风格、其它页面同步
`appearanceConfig` 时都按当前选中风格刷新（HTML 里预置 `hidden` 空占位，`applyThemeChoice()` 载入后即填文案并去掉
`hidden`，不存在隐藏分支）；文案用当前选中风格的 `design` + `designSuffix()` 变量拼成——「『依据 <design> 设计语言』
仅说明界面参考了对应的公开设计体系；风格名称与标识归各自权利人所有，不代表授权、认证、合作或背书。」
（Auto 取 `resolve()` 后的实际风格；不写省略号）。`THIRD-PARTY-NOTICES.md` 第三节同步列出 Microsoft Fluent 2 / Material Design 3 /
Firefox Project Nova / HarmonyOS 7 沉浸光感 与对应权利人（Microsoft / Google / Mozilla / 华为）。
新增或调整风格卡时不得删掉这行声明；界面上不要写「官方」「认证」「合作」等暗示背书关系的表述。

**测试**：`tests/prism-test.js` 的 5 条外观风格断言——`theme.js` 注册表、浏览器自动匹配
（HarmonyOS / Edge / Blink / Gecko / 未知）与首帧/实时切换、`themes.css` 只覆盖 Chrome / Acorn / Immersive Live
且覆盖完整、四个界面都在首帧前引入、设置页卡片由注册表生成与存储逻辑、
各风格的组件令牌符合上表规格且页面样式只消费令牌。

#### 组件令牌与各体系规格（v1.9.0 补）

设置页与弹窗的几何（开关、按钮、输入框、卡片、设置行、导航）**不写在页面样式里**，而是集中在
`ui-tokens.css` 的「组件令牌」段（Fluent 默认值），`themes.css` 在每个风格里覆写这些令牌；
少数无法用数值表达的语言特征（Chrome 卡片无描边、Acorn 导航下划线、Immersive 玻璃与渐变）再写结构规则。
页面样式只消费令牌——新增风格或调整某套风格的组件尺寸，都不改 `prism-options.html` / `prism-popup.html`。

| 组件 | Fluent（默认，WinUI 3） | Chrome（Chromium `cr_*` 源码） | Acorn（Firefox tokens / `moz-toggle`） | Immersive Live（HarmonyOS 指南） |
|---|---|---|---|---|
| 开关 | 40×20 轨道，12 滑块，圆心距边 9 | 26×16 轨道 1px 边 `#747775`、滑块 8→12；悬停 20px 圆形涟漪，按下滑块放大 10 / 14，选中悬停滑块换 primary-container | 32×16 轨道 1px 边、滑块 12；底色 13% → 悬停 17% → 按下 30%，选中悬停 `accent-hover`、按下 -20% 黑 | 32×22 轨道（圆角 11），滑块 18，圆心距边 11 |
| 按钮 | 高 32 / 圆角 4 / 字重 400；悬停 `surface-muted`，按下 `surface-press` | 高 36 / 最小宽 5.14em / 圆角 100 / 字重 500；次要透明底 + tonal 描边 `#a8c7fa`（深 `#047db7`）+ 主色字，主按钮填充；悬停叠 8% 状态层、按下 12% | 高 32 / 圆角 4 / 字重 600 / 无描边；次要 13% 底 → 悬停 17% → 按下 30%，主按钮纯色（悬停 -10% 黑 / 按下 -20% 黑） | 高 36 / 圆角 18 / 字重 500；玻璃次要 + 渐变主按钮；按下底色加深 / 叠加 |
| 输入 | 高 32 / 圆角 4，1px 边 + 底线加深 | 高 36 / 上圆角 8（cr-input filled）：`#e1e3e1` 填充底 + 1px 底线 `#747775`；悬停叠 8% 状态层；聚焦 2px 主色底线（深色 `#444746` / `#8e918f`） | 高 32 / 圆角 4，1px 边；聚焦 2px 主色实线环 | 高 36 / 圆角 18（文本输入 20vp），玻璃 |
| 卡片 | 圆角 8，无阴影 | 圆角 8 + elevation-2，无描边 | 圆角 8 + 10% 描边 + level-2 阴影，悬浮 level-4 | 圆角 16，玻璃 + 边缘高光 |
| 设置行 | 1px 分隔线，行内边距 12 / 0，行块间隙 0 | 无分隔线，行高 ≥64，内边距 12 / 12，行块间隙 4，悬浮 8% 圆角 8 | 无分隔线，行高 ≥48，内边距 8 / 12，行块间隙 4，悬浮 8% 圆角 4 | 无分隔线，行高 ≥64，内边距 10 / 13，行块间隙 8，悬浮圆角矩形 16（与卡片同层级；浅色主题蓝 8%，深色白 10%） |
| 导航选中 | accent-soft 底 + accent 字 + 1px accent-soft-2 线；容器 8 / 项 6 圆角（与搜索分类条同形） | primary container `#d3e3fd` 底 + `#041e49` 字（深色 `#0842a0` / `#d3e3fd`） | 透明底 + 2px accent 下指示条 + accent 字 | 蓝渐变胶囊 + 白字 + 光晕 |
| 卡片图标 | 32 / 圆角 10 | 40 / 圆角 8 | 32 / 圆角 8 | 32 / 圆角 12 |

**来源**（2026-12-21 复核；2026-12-22 增补交互状态与填充式输入）：
- Chromium WebUI（2026-12-22 读取）：`ui/webui/resources/cr_elements/cr_shared_vars.css`
  （`--cr-disabled-opacity: .38`、`--cr-hover-background-color` 8%、`--cr-active-background-color` 12%、
  `--cr-elevation-2`、`--cr-fallback-color-tonal-outline`、深色 `primary-container` / `on-primary`）、
  `cr_button/cr_button.css`（`min-width: 5.14em`、`height: 36px`、`border-radius: 100px`、`font-weight: 500`、
  悬停 / 按下状态层、焦点 `outline: 2px solid` + `offset: 2px`）、
  `cr_toggle/cr_toggle.css`（bar 26×16、knob 8 / 12、`:active` 10 / 14、hover `20px` 涟漪、
  checked hover `primary-container`）、
  `cr_input/cr_input_style_lit.css`（filled：`surface-variant` 底、`8px 8px 0 0`、1px `outline` 底线、
  悬停 8% 层、聚焦 2px 主色 `#underline`、`.stroked` 变体 8px 圆角）。
- Fluent UI React v9（2026-12-22 读取）：`react-components/react-button/.../useButtonStyles.styles.ts`
  （次要按钮 1px `colorNeutralStroke1`、悬停 / 按下底色令牌、`fontWeightSemibold`、`borderRadiusMedium`、
  内嵌焦点指示）；`react-switch/.../useSwitchStyles.styles.ts`（track 40×20、2px 间隙、thumb 18、
  hover / pressed 令牌）。本项目 Fluent 基线以 WinUI 3 为准（开关 40×20 / 12、按钮字重 400）。
- Mozilla Firefox 设计令牌（2026-12-22 读取 `mozilla/gecko-dev`）：`tokens-platform.css`
  （`--button-background-color` 13% currentColor、hover 17%、active 30%；`--color-accent-primary-hover`
  黑 10%、active 黑 20%；`--border-color-interactive` 15% + `--color-gray-60 #8f8f9d`）、
  `tokens-shared.css`（`--button-border-color: transparent`、`--button-font-weight: 600`（`--font-weight-bold`）、
  `--button-min-height: 32px`、`--button-opacity-disabled: 0.5`、`--focus-outline: 2px solid accent`、
  `offset: 2px`、`--box-shadow-card` level-2、`--box-shadow-card-hover` level-4）、
  `moz-toggle.css`（32×16、未选底 `button-background-color`、hover / active 加深、禁用 0.4）。
- HarmonyOS Design（2026-12-22 检索）：《圆角参数》（开关 10vp、按钮 20 / 14vp、卡片 16vp、文本框 20vp）、
  《列表》（最小高 66 / 76vp、文字 19fp Medium / 15fp Regular、点击叠加 10% `#FFFFFF`、不可用 40%）、
  《按钮》（强调 / 普通 / 文字按钮多态、禁用仅文本 40%）。
- Chrome：Chromium `ui/webui/resources/cr_elements/` —— `cr_shared_vars.css`（`--cr-button-height: 36px`、
  `--cr-section-min-height` 48 / two-line 64 / padding 20 / vertical 12、`--cr-card-border-radius: 8px`、
  `--cr-elevation-*`）、`cr_button.css`（`border-radius: 100px`、`font-weight: 500`、`padding: 8px 16px`）、
  `cr_toggle.css`（bar 26×16、knob 8/12/14、圆心距边 8px、1px 边）、`cr_url_list_item.html`（刷新后行高 48、
  图标容器 40×40 圆角 8）。M3 outlined 输入框圆角 4。
- Acorn：`toolkit/themes/shared/design-system/tokens-shared.css`（`--size-item-large: 32px`、
  `--border-radius-small/medium: 4/8px`、`--button-min-height: 32px`、`--button-border-radius: 4px`、
  `--input-text-min-height: 32px`、`--border-color-card`、`--box-shadow-card` = level-2）、
  `toolkit/content/widgets/moz-toggle/moz-toggle.css`（32×16、1px 边、12 滑块、位移 16px）。
- Immersive Live：华为《开关》（滑块 18vp、宽距 12 / 窄距 2、圆角 11vp；关背景 #FFFFFF 40%）、
  《列表》（开关列表最小高 66vp、双行设置 76vp、胶囊底板 #FFFFFF 15% 全圆角、点击 10% 叠加）、
  《Rounded Corners》（卡片 16、按钮 20/14、文本输入 20、菜单 20）。浅色玻璃上 #FFFFFF 40% 不可见，
  关闭态轨道改用同色系 `rgba(10, 40, 100, 0.20)`，滑块加投影。
- Fluent：`ui-tokens.css` 既有默认值（WinUI 3 ToggleSwitch 40×20 / 12、Button 32 / 4、TextBox 32 / 4、Card 8）。

**交互细节与开源参照（2026-12-22 复核）** —— 状态、字重、禁用以真实组件库为准，不凭印象：

| 维度 | Fluent（WinUI 3 / Fluent UI v9） | Chrome（Chromium WebUI） | Acorn（Firefox 设计令牌） | Immersive Live（HarmonyOS） |
|---|---|---|---|---|
| 标题字重 `--ui-weight-heading` | 600 | 500（M3 Medium） | 600 | 500（HarmonyOS Medium） |
| 按钮字重 `--ui-btn-weight` | 400 | 500 | 600 | 500 |
| 禁用透明度 `--ui-disabled-opacity` | 0.4 | 0.38（`--cr-disabled-opacity`） | 0.5（`--button-opacity-disabled`） | 0.4（不可用元素 40%） |
| 焦点环 | 2px 文本色，外偏 2 | 2px 主色，外偏 2 | 2px 主色实线，外偏 2（输入框也用实线环） | 2px 主色，外偏 2；输入框 3px 柔光环 |
| 卡片悬浮 | 无 | 无（卡片不悬浮） | level-4 阴影（深色用深色档） | 无 |

- **Chrome**：输入框按 `cr-input` **filled** 形态（`cr_input_style_lit.css`）——`surface-variant` 填充底、
  `8px 8px 0 0` 上圆角、1px `outline` 底线、悬停叠加 8% 状态层、聚焦 2px 主色内嵌底线；`--ui-field-focus-ring`
  为 `inset 0 -2px 0 0 var(--ui-accent)`。按钮描边取 `--cr-fallback-color-tonal-outline`（浅 `#a8c7fa` /
  深 `#047db7`），最小宽 `5.14em`，悬停 8% / 按下 12% 状态层（`--cr-hover/active-background-color`）；
  卡片阴影用 `--cr-elevation-2` 原值；导航深色容器用 `primary-container #0842a0 / #d3e3fd`，
  深色主按钮文字用 `on-primary #062e6f`。开关按 `cr_toggle.css`：悬停 20px 圆形涟漪、按下滑块 10 / 14、
  选中悬停滑块换 `primary-container`。自定义下拉的 chevron 换成 M3 填充三角（`.ui-select-chev-fill`）。
- **Acorn**：按钮按 `moz-button` / `tokens-platform.css`——无描边、13% 底 → 悬停 17% → 按下 30%，
  主按钮悬停 -10% 黑 / 按下 -20% 黑，字重 600，焦点 2px 主色实线。开关按 `moz-toggle.css` 补悬停 / 按下态；
  卡片悬浮阴影改为 `--ui-card-shadow-hover` 令牌（light / dark 各一档，修掉深色仍用浅色阴影的问题）；
  自定义下拉菜单用莫兹式细描边 + 4px 选项 + accent-soft 选中。
- **Immersive Live**：标题用 Medium（500），不可用元素 40%，按钮按下叠加 / 加深（浅色次要 `rgba(255,255,255,.78)`、
  深色 `rgba(255,255,255,.12)`，主按钮渐变各深一档），补 2px 主色焦点环；自定义下拉是玻璃浮层 + 胶囊选项 +
  渐变选中胶囊，菜单带 30px 玻璃模糊，深浅色各一档背景与阴影。
- **自定义下拉（`ui-select`）**：所有设置页 `<select>` 改用触发器 + listbox 浮层；触发器复用 `--ui-field-*`
  （主题里与输入框同组），菜单/选项走 `--ui-select-*` 令牌。chevron 由组件 SVG 绘制（Fluent/Acorn/Immersive
  描边、Chrome 填充三角），颜色继承 `--ui-text-2`；主题里不再有原生 `select` 的背景图规则。
- **字重 / 禁用 / 按钮边框** 均收进令牌：`--ui-weight-heading`、`--ui-disabled-opacity`、`--ui-btn-min-w`、
  `--ui-btn-border` / `--ui-btn-border-hover`；页面样式不再写死 600 或 `opacity: .5`。

**触发式浮层（只有操作/满足条件后才出现）也要逐项过主题**（2026-12-22 补）：联想下拉与译文块、快捷菜单、
快捷方式编辑弹窗、语音浮层、录音态麦克风、设置页提示弹窗等。已修过的点：

- **联想行悬停**：Chrome 用 M3 中性 8% 状态层（不再用强调色淡底）；Acorn 用与设置行一致的
  `--ui-row-hover-bg`；Fluent 保留左侧强调竖线 + `accent-soft`；Immersive 保留蓝渐变胶囊。
  不可点的 `.tr-tag` / `.tag` 不响应悬停（`li:not(.tag):not(.tr-tag)`）。
- **快捷菜单**：Chrome / Acorn 菜单项悬停同为中性；「删除」项在所有主题下都保持危险色文字 +
  `color-mix(var(--danger) 12%)` 悬浮底（主题的强调色悬浮规则不能盖掉它，共享规则用
  `html[data-ui-theme]:not([data-ui-theme="fluent"])` 提高特异性）。
- **快捷方式编辑弹窗按钮**：基类消费 `--ui-btn-h / --ui-btn-radius / --ui-btn-pad-x / --ui-btn-weight`；
  Chrome 用 tonal 描边文本按钮（悬停 8% / 按下 12%）+ 填充主按钮，Acorn 用无描边 13% 灰底 4px 圆角 +
  纯色强调主按钮，Immersive 用玻璃胶囊 + 渐变主按钮（悬停 / 按下各深一档，深浅色成对）。
- **录音态**：`.mic-btn.recording` 在各主题下都用 `--danger` 及其淡底，不被主题的常规麦克风底色覆盖。
- **语音浮层**：Acorn 的波形改为紫→橙渐变，其余主题的蓝青渐变与各自强调色一致。
- 旧译文卡片（`.translate-result` / `.tr-copy`）已不再是展示路径，主题里的死规则已删除。

**自定义下拉（`ui-select`，2026-12-22）** —— 设置页 6 个 `<select>`（供应商、模型名称、Prism 抓取服务、搜索引擎、联想来源、识别服务）统一由 `ui-select.js` 渐进增强：

- **原生 select 仍是唯一数据源**：隐藏的原生 select 留在 DOM 中（`.ui-select-native`），业务代码照旧读写 `$('id').value`、`fillSelect()`、监听 `change`；用户选择后组件写回 value 并派发 `change`，选项重建由 `MutationObserver` 与 `UISelect.sync()` 双保险同步。
- **结构**：`.ui-select > (select.ui-select-native, .ui-select-trigger[role=combobox], ul.ui-select-menu[role=listbox] > li.ui-select-option[role=option])`；触发器带 `aria-haspopup` / `aria-expanded` / `aria-controls` / `aria-activedescendant`，关联的 `label` 点击转发到触发器。
- **键盘与关闭**：Enter / Space / ↑↓ 打开，↑↓ / Home / End 移动，Enter / Space 选择，Esc 关闭并归还焦点，Tab 关闭继续；点击外部关闭；菜单空间不足自动向上翻转、右侧溢出右对齐；无选项时显示「暂无可选项」。
- **触发器**：完全复用字段令牌 `--ui-field-h / -radius / -bg / -border / -border-strong / -focus-ring`，与输入框同高、同圆角、同聚焦环；themes.css 里各主题的字段规则同时匹配 `.wrap input` 与 `.wrap .ui-select-trigger`。触发器用 `div[role=combobox]` 而不是 `<button>`，避免命中主题里 `.wrap button` 的次要按钮规则。
- **菜单 / 选项令牌**（`--ui-select-*` 在 ui-tokens.css 默认 Fluent，三主题在令牌块覆写）：

| 令牌 | Fluent | Chrome | Acorn | Immersive |
|---|---|---|---|---|
| 菜单背景 / 描边 | `--ui-surface` / `--ui-stroke-strong` | `--ui-surface` / 透明 | `--ui-surface` / 12% 描边 | 白 80%（深色 `rgba(17,34,68,.78)`）+ 30px 模糊 |
| `--ui-select-menu-radius` | 8px | 12px | 8px | 20px |
| 菜单阴影 | 8/24 浮层 | `--cr-elevation-3` | level-4 浮层 | 蓝色投影 + 内高光 |
| `--ui-select-option-h` | 34px | 36px | 32px | 40px |
| `--ui-select-option-radius` | 4px | 999px（胶囊） | 4px | 999px（胶囊） |
| 悬停底 | `--ui-surface-muted` | 中性 8% | `--ui-row-hover-bg` | 主题蓝 8% / 深色白 10% |
| 选中底 / 文字 | `--ui-surface-muted` / 主文字 600 | `primary-container` / `on-container` | `accent-soft` / accent | 蓝渐变 / 白字 500 |
| 对勾 | accent | on-container | accent | 白 |

- **chevron**：组件 SVG 双 path——描边 chevron 为默认，Chrome 用 `.ui-select-chev-stroke` / `.ui-select-chev-fill` 切换成 M3 填充三角；颜色继承 `--ui-text-2`，深浅自动适配。
- **动效**：菜单打开 0.14s 淡入 + 4px 位移，chevron 旋转 180°；`prefers-reduced-motion` 下停用。
- **测试**：新增 5f 组断言——引入顺序、令牌默认值与三主题覆写、触发器字段令牌、菜单/选项令牌、ARIA、键盘、change 写回、业务脚本同步调用。

**约束**：页面样式禁止再写死开关 / 按钮 / 输入框 / 卡片 / 导航的字面几何；需要新几何时先加组件令牌，
再在风格块里覆写。弹窗与设置页共用同一套令牌（同一份 `.toggle` 实现）。
**浅色里写死的颜色必须在深色块里成对覆盖**：任何风格规则只要用了字面颜色（如沉浸的玻璃白底
`rgba(255,255,255,.66)`），深色块里就必须给出对应深色值；否则深色下会出现浅底浅字。
2026-12-22 补：沉浸深色的次要按钮与输入框、Acorn 深色的卡片阴影都属于这一类。
开关滑块按「圆心到轨道边的距离（`--ui-switch-edge`）」定位，不写 `translateX` 固定位移，
这样不同轨道宽度、不同滑块直径（Chrome 8→12）共用一套定位公式。

**全局统一：卡片 / 行 / 字段体系（2026-12-22 补）** —— 组件令牌必须贯穿所有界面，不能只在设置页生效：

- **卡片**：`.card`（设置页）、`.top-card`（工具栏弹窗）、`.theme-card`（外观选择卡）
  共用 `--ui-card-radius` 与 `--ui-card-shadow`。Chrome 的无描边规则、Acorn 的 10% 描边规则、Immersive 的玻璃规则
  都把这几个选择器列在一起；外观选择卡选中态 `box-shadow: 0 0 0 1px var(--ui-accent), var(--ui-card-shadow)`，
  保留卡片自身投影。嵌套块 `.edge-result` 也用 `--ui-card-radius`，不再比外层卡片更圆。
- **旧的 `--ui-radius-card` / `--ui-radius-control` / `--ui-control-h` 不再用于卡片、按钮、输入框、开关**：
  它们只是新标签页体系与内联小元素（`code`、复制图标按钮）的默认值。Chrome / Acorn / Immersive 的这组旧令牌
  比组件令牌更圆，用错就会在切换主题时留下「上一套风格」的样子。
- **行**：弹窗设置行与设置页同一套 `--ui-row-*`（行高、内边距、分隔线、悬浮底色/圆角、名称字重）。
  新增 `--ui-row-gutter`（Fluent 0px，其余 8px）：卡片左右先留 gutter，行块内边距相应扣减，
  文字起点不变而悬浮底色内嵌在卡片里，圆角才不会被卡片边裁掉。行块之间的节奏由 `--ui-row-gap`
  （Fluent 0px，Chrome / Acorn 4px，Immersive 8px）与统一块间距给出，详见 §5.8。弹窗页头 `.head`、行间分隔线，
  以及子块 `.sub-block`、关于页键值行 `.kv` 统一用 `--ui-row-divider`（`none` 时就是无横线）。
- **授权页**：卡片走卡片令牌；「允许麦克风」是主按钮（`class="primary"`），高度、圆角、字重走 `--ui-btn-*`，
  深浅色不再单独写媒体查询。
- **新标签页**：多语言搜索开关 `.lang-switch` 用 `--ui-switch-*`（与设置页、弹窗同一个规格）；
  快捷方式编辑弹窗的输入框在非 Fluent 风格改用 `--ui-field-*`（字段令牌）并去掉分区线。
- **主按钮文字用 `--ui-on-accent`，不要写死 `#ffffff`**：Acorn 深色强调色是亮紫 `#c4a1ff`，白字对比不足。
  深色块的 `button.primary:hover` 也要写，否则会被 `.card button:hover` 的次要按钮悬浮规则盖掉。

### 5.7 功能预览图（v1.9.0）

外观风格卡里的「微型界面示意」延伸到其它适合的功能卡片，用来一句话说清「开启后会看到什么」。
**是同一设计语言，不是复制模板**：每张预览按功能单独构图，不共用外观卡片的 `.theme-preview`
结构，也不在所有卡片上铺开。

- **放在哪**：作为卡片顶部的**封面**（`.card.has-preview` → `.feature-preview` → `.card-body`），
  与外观风格卡「预览在上、内容在下」的结构一致。目前五处：
  - Prism →「基础选项」：搜索结果页顶部概览卡（搜索条 + 带 Prism 标识的要点卡 + 下方结果行）。
  - 新标签页 →「搜索框」：搜索胶囊 + 联想下拉（引擎标识、麦克风、高亮行）。
  - 新标签页 →「快捷方式」：彩色连续圆角磁贴 + 添加磁贴。
  - 新标签页 →「语音输入」：搜索框 + 波形胶囊（麦克风点 + 声波条）。
  - 增强功能 →「Edge 商店」：商店条目卡片 + 单枚按钮就地由 `获取` 换为 `复制链接`。
  - AI 表单页、关于页不加：没有需要图示的视觉结果，避免装饰压过内容。
- **规格**：占满卡片宽度、固定高 `144px`、圆角 `--ui-preview-radius`（Fluent 10px；Chrome / Acorn 8px；Immersive 14px）、1px `--ui-stroke` 边框；内部示意的宽度上限随构图而定
  （Prism 480px、Edge 商店 420px、搜索框 420px / 联想框 360px、语音 320px），窄卡片里按 100% 收缩；卡片外框只留
  `8px`（`--ui-gap-attach`）内边距，让预览像封面一样贴近卡片边缘；下方 `.card-body` 用
  `4px 12px 12px` 内边距，使内容左右边界与普通卡片一致。底色为极淡的 `--ui-accent-soft`
  径向光 + `--ui-surface-subtle → --ui-surface-muted` 渐变；内部全部用界面令牌
  （`--ui-surface` / `--ui-stroke*` / `--ui-accent*` / `--ui-text*` / `--ui-mk-*`）着色，
  因此会跟随当前外观风格与深浅色切换；字号只用令牌（最小 12px）。固定饱和色只允许出现在
  快捷方式磁贴这类「图标本身有颜色」的示意里。
- **动态状态（2026-12-22 补）**：预览不是死图，跟着对应开关的 `data-on="true|false"` 变；
  开关在卡片内（Edge 商店 / 快捷方式）或工具栏面板（Prism / 语音输入）都算，状态由设置页脚本
  `setPreviewState()` / `setVoicePreview()` 在载入、change、`storage.onChanged` 三处同步：
  - Prism（`#cardPrism`）：关闭时概览卡 `max-height:0` 从搜索结果示意中收起，只剩搜索栏与结果；
    开启时概览卡浮现，带光扫（`fp-sweep`）与要点圆点呼吸（`fp-bullet`）。
  - Edge 商店（`#cardEdge`，默认开）：一张商店条目卡片（`.fp-store-card`）里只有**一枚固定 86px 宽的按钮**。
    关闭时显示中性描边的「获取」；开启时同一枚按钮换成强调色底，「获取」上移淡出、「复制链接」自下方滑入
    （`opacity + translateY`），并带 `fp-sweep` 光扫。不画被划掉的旧按钮、箭头或「获取 → 复制链接」流程，
    避免被误读成先点获取再复制链接的两步操作。
  - 快捷方式（`#cardShortcuts`，默认关）：关闭时磁贴整体灰阶（`opacity .22; grayscale`）并错峰下移缩小，
    开启时彩色磁贴错峰回位、添加磁贴边框呼吸（`fp-add-ring`）。
  - 语音输入（`#cardVoice`，关闭时整卡隐藏）＋搜索框示意：开启时波形条跳动（`fp-wave-bounce`）、
    光标闪烁（`fp-caret-blink`）；语音关闭时 `#pageNewtab[data-voice="off"]` 让搜索框示意里的麦克风淡出。
    搜索框预览的高亮联想行有柔和脉冲（`fp-sug-pulse`）。
  - 循环动画只动 `transform / opacity / background-color / box-shadow / border-color`，不引起预览布局跳动；
    `prefers-reduced-motion: reduce` 下全部停用动画与过渡。状态切换靠 CSS transition，
    不依赖 JS 定时器；所有配色用 `--ui-accent*` / `--ui-text*` 等令牌，四主题深浅色自动一致。
- **约束**：预览容器 `aria-hidden="true"`，内部无 `input/button/select/a` 等交互元素，纯装饰；
  每一处加 `.fp-<功能>` 变体类。新增预览时先问有没有必要——只给「视觉结果本身需要解释」的卡片加。

**测试**：`tests/prism-test.js` 的「设置页功能预览」断言——五处预览存在且 `aria-hidden`、
预览内无交互控件、封面式结构与内边距、各预览结构独立、颜色与字号走令牌。

### 5.8 设置页版式：图标导航 + 卡片 + 设置行（v1.9.0 改版）

设置页从「左侧栏 + 标签在上控件在下的长表单」改为与风格预览卡同一语言的卡片版式：

- **顶部**：`.topbar` 保留品牌标识、`Overseas`（16px semibold）与副标题；其下是吸顶的导航条 `nav.tabs`：
  `width: fit-content` 贴合内容（不铺满整行），每项 = 16px 描边图标 + 名称，当前项 `--ui-accent-soft` 底 +
  `--ui-accent` 字 + 1px `--ui-accent-soft-2` 描边，「关于」前用竖线分隔，窄屏横向滚动。Fluent 的导航条与搜索分类条
  （`.cat-bar`）同形：容器 8px 圆角、条目 6px 圆角、项高 30px（`--ui-nav-*` 令牌）；Chrome 为 8px 容器 + 胶囊项，
  Acorn 为下划线指示，Immersive 为渐变胶囊，由各自令牌块覆盖。脚本仍通过 `#nav a` 管理选中态，不再有 `nav.side`；
  主题覆盖里 Immersive Live 的导航规则挂在 `nav.tabs` 上。
- **分区页头**：每个 `section.page` 开头是 `.page-head` = `.page-title`（20/28 semibold，`h2`）+
  `.page-desc`（12/18 次级色）。不再写与导航重复的小标签。卡片标题一律 `h3`（16/20 semibold）。
- **卡片**（`.card`，`container-type: inline-size`）：`.card-head`（可选 32px `.card-icon` + `.card-head-text`：
  `h3` + `.lead`）→ `.rows`（设置行）→ `.card-actions`（卡片内操作）。带预览的卡片是
  `.card.has-preview`：封面预览 + `.card-body`。
- **设置行**（`.row`）：`.row-main`（`label` 14/20 常规字重主文字色 + `.hint` 12/18 弱化色）与
  `.row-ctl`（控件）两栏，行间 1px `--ui-stroke` 分隔线；首行不画线由 `.rows > .row:first-child` 负责，
  首末行不再做任何留白归零。
  - 行分隔线、行高、内边距、行块间距、悬浮底色与圆角都是组件令牌（`--ui-row-*`），所以 Chrome / Acorn / Immersive
    可以去掉分隔线换成悬浮底色，而不用改页面样式。工具栏弹窗的 `.row` 与设置页共用同一组令牌，
    容器留白由 `--ui-row-gutter`、行块间隙由 `--ui-row-gap` 提供。
  - **纵向节奏（2026-12-22 重做）**：卡片内容的上下间距全部由「统一块间距 + 容器 gap」决定，
    不再用 `:has` 把标题下边距归零、末行负外边距扣回、或 `16px - 行下内边距` 这类成对抵消公式
    （这类公式在改行内边距或换主题时会失衡，悬浮底色会贴住相邻文字）：
    - 标题 → 首个内容块：`--ui-gap-title`（12px，`.card-head` 的 `margin-bottom`）；
    - 行组 `.rows`：`display: flex; flex-direction: column; gap: var(--ui-row-gap)`，行块之间的空隙完全由令牌给出；
      行 `padding: var(--ui-row-pad-y) var(--ui-row-pad-x)` 上下对称，首末行不做特殊处理；
    - 行组 → 后续块（`.card-actions` / `.edge-result` / `.sub-block`）：`--ui-gap-card`（16px）；
    - 行组 / 操作区 → 卡片底：卡片自身 `--ui-pad-card`（预览卡为 `.card-body` 内边距）。
    `--ui-row-gap` 默认 0（Fluent 分隔线风格），Chrome / Acorn 为 4px，Immersive 为 8px。
    改行内边距或换主题只改令牌，悬浮底色与相邻文字的距离自动一致。
  - **行块圆角受容器封顶**：`.row` 用 `border-radius: min(var(--ui-row-hover-radius), var(--ui-card-radius))`，
    嵌套块不能比所在卡片更圆。`--ui-row-hover-radius` 是内容块圆角（Immersive 取 `var(--ui-card-radius)` 16px）；
    `999px` 全圆角只属于固定高度的小控件（导航项、开关、按钮、单行联想项），
    不能套到高度随内容变化的行块上——否则带说明与控件的多行行块会变成两端半圆的大椭圆。
    工具栏弹窗共用同一套：`.top-head` 下边距 `--ui-gap-title`、`.row + .row` 的 `margin-top: var(--ui-row-gap)`、
    `.top-card` 底部留 `--ui-row-gutter`（末行底色不贴卡片底边）。
  - 行左右内边距用负外边距抵消（`margin-left/right: calc(-1 * var(--ui-row-pad-x))`）：
    文字与卡片内容左对齐，悬浮底色则向左右各扩展 `--ui-row-pad-x`。
  - 卡片内宽 ≥520px（容器查询）时名称说明在左、控件在右（`minmax(0, 1fr) minmax(220px, 340px)`，列间距 24px）；
    更窄的卡片自动改为上下堆叠，控件占满宽度。
  - 开关行 `.row.switch` 始终「名称在左、开关在右」，卡片再窄也不堆叠。
  - 不再使用「标签在上、控件在下」的旧式表单行，也不用双列字段网格。
- **操作**：卡片内操作 `.card-actions` 与设置行共用一条分隔线（`--ui-row-divider`，测试连接等次要动作）；
  `.sub-block` 与关于页 `.kv` 的横线也用它，无分隔线风格自动不画；页面级保存用独立的
  `.actions` 保存栏（surface + 描边 + 圆角，状态在左、主按钮 `margin-left: auto` 靠右）。
- **各分区网格**：
  - AI / Prism / 增强功能：单列整宽卡片——配置类内容需要横向空间，行内两栏排布。
  - 新标签页：`.grid-newtab` = `repeat(auto-fit, minmax(300px, 1fr))` + `align-items: stretch`，
    三张带封面预览的卡片等高并排，某张隐藏后自动重排；窄卡片里的设置行自动堆叠。
  - 外观：页头下方直接是 `#themeGrid` 三列风格卡 + 状态提示，不套外层卡片。
  - 关于：`.grid-about` 两列，≤920px 单列；首张 `Browser Info` 超大卡整宽
    （`.grid-about .card-full { grid-column: 1 / -1; }`），下方是「关于」与「说明」两张半宽。
- **测试**：`tests/prism-test.js` 的「设置页版式」断言——图标导航、六处页头、卡片结构与容器查询、
  设置行两栏 / 堆叠 / 开关行、卡片操作与保存栏、各分区网格、主题覆盖跟随。

### 关于页 · Browser Info 与分享报告（2026-12-22）

- **版式：一张 Browser Info 超大卡，内含四个小节，大板块里套小板块**（用户定）。关于页顶部是**一张**整宽大卡
  `#cardBrowser`（`.grid-about .card-full { grid-column: 1 / -1; }`），下方「关于」「说明」两张半宽卡保持原样。
  大卡卡头沿用统一 `card-head`：图标块 + `h3` Browser Info + `lead` 一句说明「当前浏览环境：内核、系统、Web 能力、
  身份字符串与隐私选项，均在本机读取。」，右侧是「分享」按钮（`primary`）。分享 / 复制的反馈不放在卡头，
  而是页面底部居中的浮层 `.bi-toast`（`#uaStatus`，`role="status" aria-live="polite"`）：有文字时加 `.on`
  淡入并从下方 10px 上移到位，3.2 秒后自动收起；出错时加 `.err` 走 `--ui-danger`；不参与文档流。
  卡内 `.bi-subs` 纵向排四个小节（`.bi-sub`，`<div>` 不用 `<section>`），节间 `gap: var(--ui-gap-block)`（20px），
  每节是一张线框面板（`--ui-surface` 白底 + 1px `--ui-stroke` + 圆角 `calc(var(--ui-card-radius) - 2px)` +
  内边距 `--ui-pad-card` 20px），卡头到首节 16px（`#cardBrowser > .card-head`）。头部 `.bi-sub-head` 左侧
  `h4.bi-sub-title`（14px 标题字重）+ `.bi-sub-desc` 一句说明，右侧放计数或按钮，与内容间距 `--ui-gap-card`（16px）。
  **四层层次**：大卡（白底描边）→ 小节面板（白底描边，`.bi-sub`）→ 内容块（`--ui-surface-muted` 淡色底、
  **无边框**、圆角 `calc(var(--ui-card-radius) - 4px)`）→ 文字；最内层一律淡色无边色块，不再用线框，
  前三层靠内边距（20 / 20 / 12–16）与节间 20px 拉开呼吸感。注意小节面板在 Fluent 下与卡片同为白底，
  靠描边与 16px 留白区分；淡色块在 Fluent 浅色是 `#f5f5f5`、Chrome `#f1f3f4`、Acorn `#f4ebf4`、
  Immersive 是主题蓝 8%（深色为白 / 蓝 6–14%），四套主题都看得见且不用描边。
  1. **Quick Info 小节** `#subQuick`（Browser Info 的第一个小节，标题由用户命名）：「内核、操作系统与基础环境。」
     第一排 `.bi-hero` 两张 `.bi-tile.bi-tile-hero` 淡色块主卡（内边距 16px，内里的 `.bi-logo` 是白底小方块）——
     `内核版本`（品牌 / 内核标识 + 引擎主版本 + 浏览器完整版本）与 `操作系统版本`（系统标识 + 系统版本 +
     设备 · 架构）；第二排 `.bi-facts` 六张 `.bi-tile.bi-fact` 淡色块事实卡（2 列 × 3 行，内边距 16px，标签在上、
     值 14px 标题字重在下）：浏览器语言（`Intl.DisplayNames` 本地名 + 代码）、硬件加速（WebGL 渲染器 + 是否
     回退 SwiftShader / llvmpipe 软件光栅；未启用时写「软件渲染」或「WebGL 不可用」）、时区（IANA 名 + UTC 偏移）、
     网络连接（`navigator.connection` 的 effectiveType / downlink / saveData）、**代理状态**（`chrome.proxy.settings.get`
     读取 `mode`：直连 / 跟随系统 / 自动检测（WPAD）/ PAC 脚本 / 固定代理 host:port，标题带协议或 PAC 地址）、
     **浏览器账号**（`chrome.identity.getProfileUserInfo`：先 `accountStatus: 'ANY'` 判是否登录，再用 `'SYNC'`
     判断是否开启同步 → 未登录 / 已登录 · 未开启同步 / 已登录 · 同步已开启；返回的邮箱与账号 ID 只用于判断
     是否为空，不显示、不保存、不上传）。
     读不到的项由 `fillRow()` 直接给对应小卡加 `hidden`，不显示猜测值。
     - 数据渠道不限于 `chrome.privacy`：凡扩展商店规则允许的扩展 / 网页 API 都可用——
       `chrome.proxy`（清单 `proxy` 权限）读代理、`chrome.identity`（`identity` + `identity.email` 权限）读账号、
       `navigator.*` 读 GPC / DNT / 连接类型等。新增的 `proxy` 与 `identity.email` 会在安装/更新时带警告
       （「读取和更改您在所有网站上留存的所有数据」「了解您的邮箱」），更新已有安装会被 Chrome 暂停直到用户重新启用；
       这是换取代理与账号状态必须付的代价，其余仍读不到的项才隐藏。
     标识全部是现成品牌图形，放在 `prism-options.html` 顶部的内联 `<symbol id="bi-logo-*">`（不手绘）：
     - 浏览器 / 内核（8 类 + 兜底）：Chrome、Chromium、Edge、Firefox、Safari、Opera、华为浏览器（华为花瓣）、通用地球、
       Ladybird（官方 logomark：紫蓝渐变六环，取自 Ladybird 官方仓库 `Base/res/ladybird/about-pages/logomark-dark.svg`，
       BSD-2-Clause；内联为 `<symbol id="bi-logo-ladybird" viewBox="-2179 -1774 4358 3548">`，渐变 id 加 `bi-lb-` 前缀，
       属性收进 `<g fill="none" stroke-width="225">` 使 `loadSymbol` 摘出的 innerHTML 自包含；深浅主题共用这一版偏深的官方变体）；
     - 操作系统（7 类 + 兜底）：Windows、macOS / iOS / iPadOS（Apple 标志）、Linux（Tux）、Android、HarmonyOS（官方字标）、
       ChromeOS（笔记本图形）、通用地球；
     来源：SVG Logos（gilbarbara/logos，CC0-1.0；含 `logos` 与 `thesvg-color` 集合）与 Material Design Icons
     （Pictogrammers，Apache-2.0），经 Iconify API 获取（Ladybird 取自其官方仓库，BSD-2-Clause）；Apple、HarmonyOS、ChromeOS 与通用地球用 `currentColor`
     跟随主题文字色，华为花瓣用品牌红 `#e60012`。各图形宽高比不同（如 Apple 256×315、Android 256×150），
     DOM 里按 symbol 自己的 `viewBox` 由 `<use>` 等比放进 26px 方框；画布 `loadSymbol()` 读取 symbol 的
     `viewBox` 并写上等宽高，`drawSymbolTile()` 用 `naturalWidth/naturalHeight` 等比居中绘制，不拉伸。
     按 `browserLogo()` / `osDisplay().logo` 切换 `use[href]`，所有 `parseUA` 分支都有对应标识。
     - 内核主版本：Blink 取 UA 里的 `Chrome/` 主版本（Opera 117 用 Chromium 133 → `Blink 133`，不拿外壳版本），
       Gecko 取 Firefox 主版本，WebKit 取 Safari 主版本，LibWeb 不写版本（不拿 Ladybird 年份充当内核版本）；
       副行优先 Client Hints `fullVersionList` 的品牌完整版本。
     - 系统版本：有 `navigator.userAgentData.getHighEntropyValues` 时用 `platformVersion` 校正
       （Windows ≥13 → 11、否则 10；macOS 取前两段；Linux 取内核主次版本；Android 取主版本），
       否则回退 `parseUA`（Windows NT 10.0 保持 `10 / 11`）。
  2. **先进支持小节** `#subAdv`：右 `n / 24 项可用`。列 24 个 API（2026-12-23 定：宁可多列、由用户挑选删除，不漏项，
     且全部是 API 存在性检测）——Prompt API（`LanguageModel` / `window.ai`）、内置 AI 任务 API（`Translator` /
     `LanguageDetector` / `Summarizer` / `Writer` / `Rewriter` / `Proofreader`）、WebNN（`navigator.ml`）、WebMCP
     （`document.modelContext` / `navigator.modelContext`）、WebGPU、WebAssembly、WebCodecs、WebRTC（`RTCPeerConnection`）、
     屏幕捕捉 API（`getDisplayMedia`）、WebTransport、WebSocketStream、Speculation Rules API（`HTMLScriptElement.supports('speculationrules')`）、
     文件系统访问 API（`showOpenFilePicker`；说明行写 File System Access API）、OPFS（`navigator.storage.getDirectory`）、WebXR Device API（`navigator.xr`）、
     通行密钥（Passkeys / WebAuthn）、FedCM（`IdentityCredential`）、
     Digital Credentials API（`DigitalCredential`）、WebUSB API（`navigator.usb`）、Web Serial API（`navigator.serial`）、
     WebHID API（`navigator.hid`）、Web Bluetooth API（`navigator.bluetooth`）、Web Audio API（`AudioContext`）、
     Web Install API（`navigator.install`）；每项 `.adv-item` 是一块淡色无边色块（内边距 12px，圆底勾 / 横线 + 标题 +
     一句说明），4 列网格、间距 `--ui-gap-card-tight`（12px）（≤860px 两列、≤520px 单列）。
     其中 WebUSB / Web Serial / WebHID / Web Bluetooth / Web Audio 五项**折叠**在 `Connected Devices` 分组下（不是合并，仍各自检测）：
     折叠时网格显示 19 个独立条目 + 1 个 `Connected Devices` 分组磁贴（说明 `连接或输出至设备。`，带 `n / 5` 计数与箭头，= 4 列 × 5 行）；
     点击（或 Enter / Space）在网格下方展开 `.adv-children` 5 列子网格显示全部 5 项，再点收起；
     分组磁贴 `role=button`、`aria-expanded`、`aria-controls="biAdvChildren"`，子网格用 `hidden` 切换。
     二十四项一律平级，不给任何一项挂「最新 / 重要」徽标：挑哪些能力上榜是这份清单的取舍标准，不是要展示给用户的信息，
     UI 里也不出现这类字样（见 §11.6）。
     - **统一检测形式（2026-12-23 用户定）**：本清单只收标准 API，检测一律是「接口是否存在」（`typeof` / 属性存在），
       不做综合推断。原来的「硬件加速」靠 WebGL 渲染器字符串综合判断，不是 API，已从本小节移除；它仍作为环境状态
       留在 Quick Info（`biAccel`），不在两处重复。
     - **蕴含关系复核（2026-12-23）**：24 项之间没有「支持 A 就一定支持 B」的包含关系，均为独立 API 或独立信号，不合并。
       易误判的几对：Prompt API 与内置 AI 任务 API 是两组独立接口（Chrome 138 先有 Translator / LanguageDetector /
       Summarizer，Prompt API 到 148 才稳定；Edge 走 Prompt 试验但没有任务 API）；File System Access API 与 OPFS 共用文件系统规范
       但入口与支持面不同（Firefox / Safari 有 OPFS 而无 `showOpenFilePicker`）；屏幕捕捉 API 返回 `MediaStream`，
       不需要 `RTCPeerConnection`；通行密钥 / FedCM / Digital Credentials API 都挂在 Credential Management（`navigator.credentials`）下，
       但分别依赖 `PublicKeyCredential` / `IdentityCredential` / `DigitalCredential`，一个存在不推出另两个；
       WebTransport 与 WebSocketStream 是不同协议层的两套 API，支持面不同；WebNN 可跑在 CPU / NPU，不以 WebGPU 存在为前提；
       WebXR 可用 WebGL 或 WebGPU 渲染，支持 WebXR 不代表有 WebGPU。
     - **归属与圆点（2026-12-23 用户定）**：每项带 `kind`。`w3c` = W3C 标准轨道（REC / CR / WD）共 12 项：WebNN、WebGPU、
       WebAssembly、WebCodecs、WebRTC、屏幕捕捉 API、WebTransport、WebXR Device API、通行密钥、
       FedCM、Digital Credentials API、Web Audio API——沿用现有圆底勾（启用）/ 圆底横（未启用）样式；`google` = Google 主导 /
       WICG / 社区组草案共 12 项：Prompt API、内置 AI 任务 API、WebMCP、WebSocketStream、Speculation Rules API、文件系统访问 API、
       OPFS、WebUSB API、Web Serial API、WebHID API、Web Bluetooth API、Web Install API——圆点改为
       炫彩渐变圆（`conic-gradient`，启用 = 彩底白勾，未启用 = 55% 透明彩底白横）。小节头部下方加图例
       `.adv-legend`：「W3C 标准」实心主色圆点 /「Google 主导 / 社区草案」炫彩圆点；分享图 `drawMark(..., rainbow)`
       用 Canvas 锥形渐变绘制同一套圆点。
     - **命名纪律（2026-12-23 用户最终定）**：技术性 API 默认用**官方英文原名**（W3C / MDN / Chrome 官方英文名），
       不用冷门中文译名；保留中文的只有四个：通行密钥（Passkeys，Chrome 原生中文）、屏幕捕捉 API（MDN zh-CN 官方标题，
       用户指定用中文）、内置 AI 任务 API（Chrome 中文文档的分类名，概括 Translator / LanguageDetector / Summarizer /
       Writer / Rewriter / Proofreader）、文件系统访问 API（用户指定标题用中文，说明行写
       `File System Access API，读写本地文件与目录。`）。View Transitions API 与 Navigation API 已按用户要求移除。
       最终 24 个标题：
       Prompt API、内置 AI 任务 API、WebNN、WebMCP、WebGPU、WebAssembly、WebCodecs、WebRTC、屏幕捕捉 API、
       WebTransport、WebSocketStream、Speculation Rules API、文件系统访问 API、OPFS、WebXR Device API、
       通行密钥、FedCM、Digital Credentials API、WebUSB API、Web Serial API、WebHID API、Web Bluetooth API、
       Web Audio API、Web Install API。Connected Devices 是折叠分组标题，不是独立 API。
     - 取舍口径（2026-12-23 复核）：覆盖**重要能力**与**最新标准**两类的主干能力（AI、计算 / 图形、媒体、网络、文件、XR、
       交互、身份、外设、安装）；仍然跳过非常细小的改动（CSS 新函数 / 媒体元素伪类 / HTML-in-canvas / 压缩字典传输等）。
       WebNN（W3C 候选推荐、Chrome 146 源试用）、WebMCP（2026 草案、源试用）与 WebTransport（2026-03 Baseline）
       属最新；Prompt API 已于 Chrome 148 稳定；Translator / LanguageDetector / Summarizer 已随 Chrome 138 稳定，
       Writer / Rewriter / Proofreader 属开发者试用，检测只看接口是否存在。
  3. **User-Agent 小节** `#subUA`：右「复制 UA」按钮；原始 UA 收进 `.bi-ua-box` 淡色无边色块
     （内边距 16px，等宽、整段可选中 `user-select: all`）。
  - **全站细节收尾（2026-12-23，第二次）**：设置页与弹窗 html 统一 `scrollbar-width: thin` +
    `scrollbar-color: var(--ui-stroke-strong) transparent`（与建议下拉、下拉菜单一致）；设置页四处状态行
    `#status` / `#statusSave` / `#fetchStatus` / `#voiceImportStatus` 与授权页 `#msg` 声明 `role="status"`；
    麦克风授权页补 `button:focus-visible` 2px 强调色焦点环，`#msg` 默认 `--ui-text-2`、成功 `--ui-ok`、失败
    `--ui-danger`（`data-tone` 由 permission.js 切换，等待中不标语气）；三处「测试连接」文案统一为
    `正在测试…` / `已连接`（AI 页带样本 `已连接：模型已响应`）/ `连接失败：原因`。
    长错误会换行：授权页 `#msg` 与设置页 `.status` 加 `text-wrap: balance`（授权页另加
    `overflow-wrap: anywhere`），避免「许”。」这类末行孤字（2026-12-23 QA 修）。
  - **通用细节收尾（2026-12-23）**：`.adv-desc` / `.pv-desc` 加 `text-wrap: pretty`（避免说明末行孤字，
     如 FedCM 的「录。」）；`.bi-meta` 计数用 `font-variant-numeric: tabular-nums`；折叠磁贴 `.adv-folder`
     补悬停 / 按下反馈（`--ui-fill-neutral` 状态层叠加在 `--ui-surface-muted` 上，悬停时箭头转 `--ui-text-2`）；
     海报两处图例起点右移到标题后 14px（`bIn + 106` / `hx + 106`），先进支持两枚图例间距按 `measureText('W3C 标准')`
     实测宽度 + 16px 计算，不再写死 66px。
  4. **隐私状态小节** `#subPrivacy`：右「N 项需留意」（`warn` 橙；无宽松项时 `ok` 绿）。按用途分四组（头部下方 `.pv-legend` 与先进支持 `.adv-legend` 同一套图例样式：橙点「注意」、绿点「友好」、灰点「默认」，2026-12-23 用户定：图例文案精简为这三个词，不写「开启 / 需留意」这类长句；分享图隐私标题行也画同款细图例），
     （`PRIVACY_GROUPS`：遥测与网络服务 6 项 / 连接与追踪 7 项 / 隐私沙盒广告 3 项 / 浏览器数据与防护 4 项，
     共 20 项；平台不提供的项自动跳过，Linux 实测 19 项）；**每一项自己就是一块淡色无边色块**（`.pv-item`，内边距 12px，圆角
     `calc(var(--ui-card-radius) - 4px)`，`background: var(--ui-surface-muted)`，与先进支持的 `.adv-item`
     同一套），`WebRTC IP 处理策略` 与 `随浏览流量发送“请勿追踪”请求` 这类相邻条目是两块独立色块、不再共享一整块组底色。
     每组以 `.pv-group-title`（12px `--ui-text-3`，下边距 8px）作标题直接领起 3 列色块网格
     （≤860px 两列、≤520px 单列），网格 `gap: var(--ui-gap-card-tight)`（12px），组之间 `--ui-gap-block`
     （20px，`.pv-groups` flex gap）；`.pv-group` 本身没有底色与描边、只做分组容器。色块内与先进支持 `.adv-item` 同一套排版：
     左侧 18px 圆点标记 `.pv-mark` + 右侧 `.pv-text`（名称 + 两端对齐的着色状态文字 + 下方一句说明）。
     `.pv-mark` 与 `.adv-mark` 同几何（18px、margin-top 1px、圆底勾 / 横线），按语气着色：`ok` 绿底白勾（`--ui-ok`）、
     `warn` 橙底白竖线（`--ui-warn`，`--ui-on-accent` 前景，CSS `::after` 1.5×8px 圆角条——就是 `neutral` 灰横线旋转 90°；
     2026-12-23 用户最终定：不用三角，线条比几何图形更好控制）、
     `neutral` 灰框横线（同先进支持未启用态，`::after` 8×1.5px 圆角条）；勾 / 竖线颜色走 `--ui-on-accent`，
     深色主题语气色变亮时自动转深色前景。状态文字仍按语气着色（`warn` 橙 / `ok` 绿 / 中性灰）。分享图 `drawToneMark()`
     按同一套规则绘制（绿勾 / 橙底白竖线，与灰横线同长、旋转 90° / 灰横线）。
     数据源（`chrome.privacy`，清单声明 `privacy` 权限；未提供该项或平台不支持时跳过对应项）：
     - 遥测与网络服务：安全浏览扩展报告 `services.safeBrowsingExtendedReportingEnabled`、改进搜索建议
       `services.searchSuggestEnabled`、增强拼写检查 `services.spellingServiceEnabled`、使用翻译服务
       `services.translationServiceEnabled`、预加载网页 `network.networkPredictionEnabled`、
       使用网络服务协助解决导航错误 `services.alternateErrorPagesEnabled`。
     - 连接与追踪：**WebRTC IP 处理策略**（`network.webRTCIPHandlingPolicy` + 实测合并为一项，2026-12-23 用户确认）：
       用 `webrtcLeak()`（无 STUN 的 RTCPeerConnection + DataChannel + Offer，收集 0.9–1.5 秒 ICE 候选，
       `candidateAddr()` 解析第 5 段——`.local` 记 mDNS 隐藏，IP 字面量记为暴露，不发起外部请求，结束即
       `pc.close()`）拿实际结果，`webrtcDisplay(pol, leak)` 合并：**策略是功能状态，作主值、颜色跟策略**
       （策略文案用浏览器原名：默认策略 / 仅公网 IP / 内网 + 公网 IP / 已禁用），**实际结果是详细信息，直接写进说明**
       （`可见 192.168.x.x 等。` / `已隐藏（mDNS）。` / `未获取到地址。`，不加「实测」等来源前缀），与其余隐私项
       「主值 = 开关状态、说明 = 补充」的读法一致；没有策略读值时退回实际结果作主值（说明写 `未读取到 WebRTC 策略。`）；
       没有实际结果时说明写该策略的作用（`控制 WebRTC 可向网站暴露多少本地地址。`）；策略与实际结果都没读到时整项不显示。
       其余：随浏览流量发送“请勿追踪”请求 `websites.doNotTrackEnabled`（无 API 时回退
       `navigator.doNotTrack`，该属性也不存在时整项不显示）、全球隐私控制（GPC，`navigator.globalPrivacyControl`，
       非 privacy API；仅当属性为布尔值 `true` / `false` 时才显示——Chrome 等未实现浏览器的属性是
       `undefined`，整项省略，不显示为「未开启」）、
       第三方 Cookie `websites.thirdPartyCookiesAllowed`（允许 / 已阻止）、随请求发送“referer”标头
       `websites.referrersEnabled`（已发送 / 不发送）、使用超链接审核 `websites.hyperlinkAuditingEnabled`、
       受保护内容的标识符 `websites.protectedContentEnabled`（仅 Windows / ChromeOS 提供，其他平台自动省略）。
     - 隐私沙盒广告：广告主题 `websites.topicsEnabled`、网站建议的广告 `websites.fledgeEnabled`、
       广告效果衡量 `websites.adMeasurementEnabled`。
     - 浏览器数据与防护：安全浏览 `services.safeBrowsingEnabled`（保护项，语气反向：开启 `ok` 绿、
       关闭 `warn` 橙）、保存并填写地址 `services.autofillAddressEnabled`、保存并填写付款方式
       `services.autofillCreditCardEnabled`、提示保存密码 `services.passwordSavingEnabled`。
     - 不读取：已弃用的 `services.autofillEnabled`（旧总开关，由上面两个分项取代）与隐藏的
       `services.autofillSettings`（Chrome 151+ 站点级屏蔽规则数组，不是开关）。
     - 语气：开启 / 允许 / 默认策略 / 已发送 → `warn`（橙色），关闭 / 已阻止 / 已禁用 / 不发送 → `ok`（绿色），
       未开启 / 未设置 → 中性；安全浏览相反。所有说明文案控制在 20 字上下，保证单行显示。
     - **命名纪律（2026-12-23 用户定）**：每个检测项的名称一律用浏览器设置里的原生中文命名
       （如 `safeBrowsingExtendedReportingEnabled` →「安全浏览扩展报告」、`searchSuggestEnabled` →「改进搜索建议」、
       `translationServiceEnabled` →「使用翻译服务」（原生「使用 Google 翻译」去掉厂商名）、
       `networkPredictionEnabled` →「预加载网页」、`topicsEnabled` →「广告主题」、`fledgeEnabled` →
       「网站建议的广告」、`autofillCreditCardEnabled` →「保存并填写付款方式」、`passwordSavingEnabled` →
       「提示保存密码」、`protectedContentEnabled` →「受保护内容的标识符」），非必要不自创名字、不增删含义；
       描述里不写死厂商名——涉及浏览器自身服务的一律写
       「浏览器提供商」（「拦截页面时把部分系统信息和页面内容发给浏览器提供商。」），不写 Google；描述只陈述该开关做什么，
       不加「多数网站不遵守」之类的主观评价。**`safeBrowsingExtendedReportingEnabled` 不是「增强型保护」**
       （2026-12-23 核实）：该 API 对应 Chrome 原生的 Safe Browsing Extended Reporting（启用安全浏览扩展报告功能），
       即标准保护详情里的「帮助我们为所有人改善网络安全环境」开关，做的是把部分系统信息和页面内容上报给浏览器提供商；
       而「增强型保护」是安全浏览的三个保护级别之一（增强型保护 / 标准保护 / 无保护，由企业策略
       `SafeBrowsingProtectionLevel` 与浏览器内部偏好控制），`chrome.privacy` 不暴露该级别，扩展读不到，
       不能拿本项冒充，否则既失实又像与「安全浏览」重复。两项分工：安全浏览 = 防护总开关，安全浏览扩展报告 = 独立的报告上传开关。
     - **去重与歧义排查（2026-12-23 全面复核）**：20 项标题互不重复，每项各对应一个独立开关或请求信号，没有重复项目：
       安全浏览（防护总开关）与安全浏览扩展报告（拦截时的上报开关）分属两组；随浏览流量发送“请勿追踪”请求（`DNT: 1` 标头，
       `websites.doNotTrackEnabled`）与全球隐私控制（GPC，`Sec-GPC: 1` 与 `navigator.globalPrivacyControl`）是两个独立信号，
       Chrome 自己也分设两个设置，不合并；WebRTC 的策略与实测已合并为一项（策略作主值、实际结果进说明）；
       保存并填写地址 / 保存并填写付款方式 / 提示保存密码是三种不同的自动填充数据；广告主题 / 网站建议的广告 / 广告效果衡量
       是隐私沙盒的三个独立接口。其余命名均对齐 Chrome 当前界面或官方策略名：`network.webRTCIPHandlingPolicy` →「WebRTC IP 处理策略」、
       `network.networkPredictionEnabled` →「预加载网页」、`services.translationServiceEnabled` →「使用翻译服务」
       （原生「使用 Google 翻译」的降厂商写法）、`websites.protectedContentEnabled` →「受保护内容的标识符」、
       GPC 用 Chrome 帮助页的中文称呼「全球隐私控制」。
  - 断点：容器 ≤860px 先进 / 隐私两列；≤720px 内核 / 系统主卡单列；≤520px 事实小卡、先进、隐私全部单列。
- **不展示扩展读不到的数据**（用户确认「读不到就去除」，后续又要求「穷尽一切渠道、只守商店规则」）：
  已通过 `chrome.privacy` + `chrome.proxy` + `chrome.identity` + `navigator` / WebRTC 拿到代理状态、
  浏览器账号状态、WebRTC IP 处理策略与实测；仍读不到的是 DNS 地址、加密 DNS、组策略管理状态、默认浏览器状态、
  浏览器版本更新检查、遥测总开关（`chrome.privacy` 未暴露）——普通商店扩展没有对应 API，`chrome.settingsPrivate`
  等仅限受信任组件扩展，界面与检测脚本都不出现，也不拿近似字段冒充。
- **商店合规（2026-12-23 核查）**：所有新增读取都发生在扩展页面本机内存里，不写入 `chrome.storage`、不发往任何
  服务器（`browser-info.js` 无网络请求）；只读不写（不调用 `proxy.settings.set`、`privacy.*.set`）。
  - `identity.email` 读到邮箱 / 账号 ID，属于商店「用户数据政策」里的个人身份信息：必须在开发者后台的数据使用
    披露里如实勾选并在隐私政策 URL 说明其用途；本项目只用它判断登录 / 同步是否开启，不显示、不保存、不上传。
    （`identity` 无警告；`identity.email` 警告「了解您的邮箱」。）
  - `proxy` 权限带「读取和更改您在所有网站上留存的所有数据」警告：需在后台权限说明里写清仅用于读取代理模式；
    `privacy` 权限带「更改与隐私相关的设置」警告：仅读取。新增权限会让已有安装在更新时被 Chrome 暂停直到重新启用。
  - 不得把读到的任何信息发给第三方或用于未披露用途（Limited Use）；`ua-report.js` 生成的分享图只使用登录状态
    文本，不含邮箱 / 账号 ID，也不自动上传。
- **令牌**：`--ui-warn`（浅 / 深成对：Fluent `#9d5d00` / `#f2c661`，Chrome `#b06000` / `#fdd663`，
  Acorn `#9a5b00` / `#ffd27d`，Immersive `#b25e00` / `#ffc46b`）用于宽松状态圆点 / 文字与「N 项需留意」；
  四层依次用 `--ui-surface`（大卡 / 小节面板）+ `--ui-stroke` 描边、`--ui-surface-muted`（最内层色块，
  无边框）、圆角 `--ui-card-radius` 按层递减（-2px / -4px），间距 `--ui-pad-card` / `--ui-gap-block` /
  `--ui-gap-card` / `--ui-gap-card-tight`；Chrome / Acorn / Immersive 的 `--ui-row-divider` 为 `none`，
  大卡内部不依赖它画分隔线。
- **检测脚本** `browser-info.js`（`window.BrowserInfo`，在 `ua-report.js` 之后、`engines.js` 之前加载）：
  `inspect()` 异步汇总（并行取 Client Hints 800ms 超时 + 隐私项 600ms/项超时），暴露
  `featuresSync()`、`gpuInfo()`、privacyChecks，以及纯函数 `engineDisplay` / `osDisplay` / `webrtcPolicy` /
  `gpuShort` / `langDisplay` 供测试直接跑。
- **解析**（`ua-report.js` 的 `parseUA(ua)` 纯函数，Node 测试直接跑）：
  - 浏览器：Ladybird / Edge / Opera / 华为浏览器 / Firefox / Chromium / Chrome / Safari，套壳优先于内部 `Chrome/`；
    Safari 分支排在 Chrome 之后，避免 Android Chrome 里的 `Version/4.0 … Safari/` 被误判为 Safari；
    Ladybird 分支排在最前（UA 同时带 `AppleWebKit/` 与 `Chrome/` 兼容串，不能落到 Chrome）。
  - 引擎：LibWeb（Ladybird）、Blink（`AppleWebKit/537.36`）、Gecko（`Gecko/20100101`）、WebKit；版本一并带出
    （LibWeb 无独立版本号，主行只写 `LibWeb`，副行写 `Ladybird <版本>`）。
  - 系统：Windows 10/11、macOS、Linux、Android、iOS / iPadOS、ChromeOS、HarmonyOS（OpenHarmony / ArkWeb）。
  - 设备：Android 机型（`Pixel 9 Pro` 等，单字母占位回退手机/平板）、iPhone / iPad、鸿蒙手机、Mac、Chromebook、PC、桌面设备。
  - 架构：x64 / arm64 / arm / x86（含 `Intel Mac` → x64）。
- **分享图**（canvas，**3:2 横版海报**：逻辑 1620×1080，1.5× 导出 2430×1620；不沿用原先的竖版比例，空间
  不再是约束，按版面自由设计）与面板展示同一份数据：
  `collectAsync()` 每次重新调用 `BrowserInfo.inspect()` 挂在 `info.bi` 上（不传 `info` 时自动采集，不读旧字段）；
  `loadAssets()` 把面板内联 `<symbol id="bi-logo-*">` 序列化成 data URL 画进画布（`currentColor` 替换为当前主题文字色），
  与面板第一行使用同一套标识。版式：
  - **背景与装饰**：按主题的光晕（`drawBackdrop`：Fluent / Chrome 用主色淡光，Acorn 紫橙暖光，Immersive 蓝青光）
    + `drawDecor` 在右上 / 左下画 2–3 圈主题色细线圆环（`globalAlpha` 深浅两档），给海报留出设计感而不抢内容。
  - **页头**（y≈48–130）：Prism 图标（48px 圆角裁切）+ `Browser Info` 40px 标题 + 「浏览器环境报告 · 本地生成」；
    右侧「生成于」+ 时间 + 主题胶囊（`主题名 · 浅色/深色`）。
  - **第一排**（y=152，h=388）：左 `身份卡`（w=680）——两行大主卡（58px Logo 方块、33px 内核 / 系统版本、
    14px 副行）与 3 列 × 2 行事实（15.5px 值、宽 190 截断，含语言 / 硬件加速 / 时区 / 网络 / 代理 / 账号），横细线分隔；右 `先进支持`（w=788）——22px 标题 + `n / 24 项可用` +
    **可用度分段条**（24 段 10×5，开启 accent / 未开启 stroke-strong）+ 4 列 × 6 行紧凑卡（高 44、间距 8/6、13px 标题、
    只有标题行、无说明行；超过 24 项时为高 38 / 5 / 12.5px）；≤12 项时回退为 3 列 × 4 行双行卡（高 60、15px 标题、12px 单行说明、16×5 分段条）；
    Google 主导 / 社区草案条目用 Canvas 锥形渐变炫彩圆点，W3C 条目用主题强调色圆点。
  - **第二排**（y=564，h=316）：`隐私状态`通栏——标题 + 「N 项需留意」+ **按项数绘制的状态条**（每项一段按
    warn / ok / 中性着色的小段，实测项数由平台决定）；下方**与先进支持同一套 4 列小卡网格**（2026-12-23 用户定：
    原按组四栏的列表行距 24px 太紧凑）：每项一张 `drawSubCard` 小卡（圆角淡底 + 细描边），4 列、间距 `pGapX` 8 /
    `pGapY` 6，`pRows = ceil(项数 / 4)`、`pTileH = (224 - 6 × (pRows - 1)) / pRows`（20 项 → 4 列 × 5 行、高 40）；
    卡内左侧 10px 语气圆点 `drawToneMark`（`x+18`）+ 13.5px 名称（`x+30`，标题字重）+ 右侧 12.5px 着色状态文字
    （右内边距 14）；项目仍按四组顺序排列（遥测与网络服务 → 连接与追踪 → 隐私沙盒广告 → 浏览器数据与防护），
    组名在设置页面板中呈现；先量状态宽度，名称用剩余宽度，状态不把项目名挤成省略号。
  - **第三排**（y=904，h=92）：`User-Agent` 通栏——左侧标题 + 「原始身份字符串」，右侧等宽代码框（12px，
    优先空格换行，通常单行展示）。
  - **页脚**：细线 → Prism 图标 + Overseas + 版本号，右侧一行数据来源脚注。
  长文本统一走 `fitText` 截断；不再出现面板里没有的屏幕 / 视口 / 像素比 / 处理器等隐藏指标。
- **主题匹配**：颜色、圆角、字体、标题字重取当前主题的 computed token（`--ui-bg` / `--ui-surface` /
  `--ui-surface-subtle` / `--ui-text*` / `--ui-accent` / `--ui-on-accent` / `--ui-stroke*` / `--ui-warn` /
  `--ui-ok` / `--ui-card-radius` / `--ui-font` / `--ui-font-mono` / `--ui-weight-heading`）；主卡片阴影在
  Chrome / Acorn / Immersive 下随海报尺寸放大（18/4、16/4、28/8），细线圆环颜色取当前主题 `accent`；
  形状按主题分支：

| | Fluent | Chrome | Acorn | Immersive Live |
|---|---|---|---|---|
| 背景 | 纯色 | 纯色 | 浅/深暖紫 + 橙光晕 | 浅/深蓝光晕 |
| 卡片 | 白底 + 细描边，无阴影 | 白底无描边 + elevation 阴影 | 10% 描边 + 轻阴影 | 半透明玻璃 + 白描边 + 蓝投影，16px 圆角 |
| 胶囊 | accent-soft 底 + accent 字，4px | `primary-container`（浅 `#d3e3fd` / 深 `#0842a0`），全圆角 | accent-soft + accent 字，4px | 主题蓝渐变 + 白字（浅 `#0a59f7→#3d86ff` / 深 `#317af7→#5291ff`） |
| 能力勾 / 叉 | accent 圆底 + on-accent 勾 | 同左 | 同左 | 同左（深色用深色勾） |

- **分享**：`shareReport()` 生成 PNG 后，若 `navigator.canShare({ files })` 走系统分享（`navigator.share`），
  用户取消按 `AbortError` 处理；否则用 Blob URL 下载 `overseas-browser-info-<theme>-<light|dark>.png`。
  按钮生成期间显示「生成中…」，完成后状态提示「已打开分享」/「已保存 <文件名>」/「已取消分享」。
- **测试**：`tests/prism-test.js` 的「关于 · Browser Info 与分享报告」一组——单张 Browser Info 整宽大卡、
  内含 Quick Info / 先进支持 / User-Agent / 隐私状态四小节、卡头主操作与底部 toast 反馈（`#uaStatus.bi-toast`、自动收起）、
  白底描边小节面板 + 淡色无边色块（Quick Info 卡片 / 先进条目 / UA 代码块 / 隐私分组）、Quick Info 第一行内核 / 系统与 14 个 Logo symbol、只保留可读行且不出现读不到的字段、
  Quick Info 小节内容与顺序（含代理 / 账号两行与 `proxyDisplay` / `accountDisplay` 纯函数）、
  先进支持 24 项（无徽标标签、平铺条目、权威名称、名称互不重复、12 W3C + 12 Google 主导、Connected Devices 折叠 5 项且点击展开、逐项探测为真 / 缺 API 为 false、不含综合判断项）、隐私状态 20 项的数据源 / 四组归属 / WebRTC 合并项
  （`candidateAddr` 解析、`webrtcDisplay` 合并规则）、`privacyChecks` 桩（含跳过不可读项）、
  `privacy` / `proxy` / `identity.email` 权限、`--ui-warn` 四主题覆写、
  分组渲染、3:2 海报版式（1620×1080 / 1.5×、页头、身份卡 + 先进、隐私通栏、UA 通栏、页脚、圆环装饰、分段条）
  与面板同源（`collectAsync` / `info.bi` / 标识复用 / 空格换行）、脚本顺序与面板渲染，以及 vm 里的
  `parseUA` 5 种 UA、`engineDisplay` / `osDisplay` / `webrtcPolicy` / `gpuShort` / `langDisplay` /
  `featuresSync` 断言；并核对 `proxyDisplay` / `accountDisplay` / `candidateAddr` 与不显示邮箱的断言。

## 6. 例外面（不套用本基准）

- **prism-content.css（Bing 搜索页卡片）**：刻意对齐 Bing 原生 `b_ans b_topborder` 卡片视觉（含 Bing 链接色、渐变头），随宿主页面而非本基准。改此文件需以"与原生 Copilot Answer 无违和"为准绳。
  - **优先级（2026-12-04 定）**：AI 概览部分**能照原生 Copilot 就照原生**，照不了（原生形态依赖宽容器、
    与宿主窄列冲突，或原生没有对应状态）才用本基准的 Fluent 2 / WinUI 3 规格补全。
  - 判断依据必须是**实拍证据**（`research/bing-serp/visual/copilot-answer-new.png`、原生 DOM 快照、
    线上截图），不凭印象、不脑补。没有证据就去补证据再改。
  - 照抄时几何/间距/字号按截图量，不按"看起来差不多"；补全时新元素必须与原生元素同一套视觉语言
    （同底色、同圆角、同字号），不能一眼看出是两个体系的拼合。
- **Bing 新标签页复刻区**：跟随 Bing 页面自身样式（`.cat-bar`、类别按钮的 30px 高度等都不套本基准）。

**已并入基准（v5.19.36）：** `permission.html`（麦克风授权页）原为独立配色（`#f4f5f7` 底、16px 圆角、
22px 胶囊按钮、`#0084ff`），与设置页并排时像两个产品。现已改用同一套令牌、字体栈并补深色模式。

## 7. 信息架构：AI 与功能是同级顶级项（v5.2.8 定）

**命名约定（v5.4.0 起）：功能对外叫 Prism，内部标识符一律小写 `prism` 前缀。**
存储键 `prismConfig` / `prismDeepConfig`、消息类型 `prism:*`、CSS 类 `.prism-*`、
变量 `--prism-*`、文件名 `prism-*.js|html|css|svg|png`、卡片 id `prism-card-root`。
**不要再出现 `si` 前缀**——对外名称与内部标识符不一致，后期维护时最容易踩的就是"改了名字但漏了一处"。
旧键 `siConfig` / `siDeepConfig` 由 `prism-background.js` 的 `migrateStorage()` 一次性搬到新键并删除，
读取侧同时保留回退（`res.prismConfig || res.siConfig`），迁移未完成也不会丢配置。


**这是硬约束，不是建议。** 工具栏弹窗与设置页的顶级项必须一一对应：

| 顶级项 | 是什么 | 存哪 |
|---|---|---|
| **AI** | 全局模型接口：供应商、API 地址、模型名称 | `aiConfig` + `providerKeys[服务商].model` |
| **Prism** | 第一个使用 AI 的功能：启用开关、要点数、深度概览、Fetch 服务 | `prismConfig` + `prismDeepConfig` + `providerKeys[服务商].fetch` |
| **增强功能 / 新标签页** | 语音输入与其它增强项 | `voiceConfig` + `voiceCustom` + `providerKeys[服务商].voice` |
| **外观** | 界面风格：Auto / Fluent / Chrome / Acorn / Immersive Live | `appearanceConfig` |
| **关于** | 版本与说明 | — |

规则：

- **AI 是全局能力，不是 Prism 的附属**。以后新增任何用到模型的功能，都只读 `aiConfig`，
  **不许**各自再存一份 provider/endpoint/model，也**不许**把新功能挂到 AI 下面当子项。
- **密钥按「服务商 × 功能」分格存放在 `providerKeys`**，一个功能只读自己那一格：
  语音不读模型的 Key，抓取不读模型的 Key，任何一格为空就是未配置，**不设跨功能回退**。
  新增功能 = 在 `keys.js` 的 `SLOTS` 里加一格，已有服务商的密钥自动按服务商归类，
  不需要为新功能再设计一套 Key 字段。
- **Prism 与 AI 平级**。Prism 只是"第一个使用 AI 的功能"，改 Prism 不牵动 AI 配置，反之亦然。
- **模型 API 地址不限制协议**。LM Studio / Ollama 等本地与自建部署通常不配证书，`http://` 地址
  （环回、局域网 IP、`.local`、短主机名、Docker 主机名）在保存、获取模型列表与测试连接时一律放行，
  带 Key 也不拦截，也没有「请使用 HTTPS 地址」这类报错。前后端用同一套本地判定 `localHost`：
  环回（`localhost` / `*.localhost` / `127.*` / `[::1]` / `0.0.0.0`）、私网 IP（10/8、172.16/12、
  192.168/16）、链路本地 169.254/16、Tailscale 100.64/10、IPv6 ULA `fc00::/7` 与 `fe80::`、
  `.local`、`host.docker.internal` / `gateway.docker.internal`、无点主机名都按本地处理；
  这些地址与 `LM Studio / Ollama` 供应商不强制填 Key（公网地址不填 Key 时仍提示「未填 API Key」）。
  获取模型列表的消息把 `provider` 一并带给后台，后台按同一规则判定免 Key。
- **凡是要填端点与凭据的配置块，都提供「测试连接」**：AI 模型、Prism 抓取、语音识别各一个，
  就地验证连通性与凭据，不要求先保存、也不改动配置。按钮放在该卡片的动作行；
  语音卡的测试与导入/删除同一行。只有 Prism 页有生成参数与 Fetch 服务（Fetch 是 Prism 自己的
  第三方依赖，即使它与模型同属 DeepSeek，也归 Prism 管）。
- 弹窗里两个顶级项各占一张卡，卡头即顶级项名字（`AI` / `Prism`）；
  不允许把 Prism 的开关塞进 AI 卡。
- **开关只有一个入口：工具栏面板。** 设置页**不放任何功能开关**，只放该功能的配置项。
  同一个开关出现在两个地方，迟早会不同步，也让人犹豫该点哪个。
- **关掉的功能在设置页直接不出现。** `prismConfig.enabled = false` → 顶栏导航的 Prism
  项与整个分区一起隐藏，hash 落到 `#ai`；`prismDeepConfig.deepEnabled = false` → 「深度概览」
  与「选源与降级」两张卡隐藏。设置页只呈现「当前开启的功能」的配置。
  新标签页页同样按此执行：`voiceConfig.enabled = false` → 「语音输入」整块不出现。
  快捷方式是例外：开关在设置页「快捷方式」卡片与工具栏面板各有一份（`extSearchConfig.showShortcuts`，
  默认关闭），设置页卡片始终保留以便开启；关闭时新标签页不创建也不读取 `Tab-Bookmark` 目录，
  首次开启才创建该目录并显示快捷方式。
- **新标签页页按界面区域分块，一块只装一件事**：搜索框（搜索引擎、联想来源）、快捷方式、
  语音输入。三块各自独立成卡，不把开关、下拉、说明混进同一张「新标签页」大卡。
- **子功能不与自己平级。** Prism 分区里，Prism 自身的说明与参数归入「基础选项」一张卡
  （说明用卡内 `.lead`，紧跟标题），深度概览 作为子功能独立成卡，它的机制说明
  （来源筛选规则）用卡内 `.sub-block` 收在底部——**三者都不单独占平级卡片**。
  不在卡片外放游离的说明文字：说明永远属于某一张卡。
- **深度概览 的抓取服务按供应商硬编码，不开放自定义端点。** 两家的路径、鉴权、返回结构、超时都不同
  （DeepSeek：`/v1/tools/fetch`、15s、需要自己的 Key；AnySearch：`/v1/extract`、60s、可匿名），
  让用户填 URL 只会填错。设置页只暴露「抓取服务」下拉与各自需要的 Key，切换时行随之显隐。
- **从属项在主功能关闭时禁用**：面板里 Prism 关闭时，「深度概览」开关置灰不可点（不是隐藏——
  要让用户知道开启主功能后它还存在）。
- **主开关放在卡片标题行，不要单独占一行。** 面板里 `Prism`（标题 + 描述 + 右侧开关）
  是一行，它下面的「深度概览」缩进 16（相对卡片内边距，总 32）并加分隔线。
  **不要**用一行「启用」去表达主开关——那样它和子开关看起来平级，层级就塌了。
  卡片内所有内容行用同一条缩进线，标题层与内容层靠缩进分开。
- 设置页的保存**必须先读后合并**：它只写配置字段，开关值从存储里带过来，否则保存会把开关抹掉。
- 旧的扁平结构（模型字段混在 `prismConfig`）由 `prism-background.js` 的 `normalizeConfig` 一次性迁移到
  `aiConfig` 并回写清理；读取侧统一拿到合并视图（`cfg.model` / `cfg.deepEnabled` 等字段名不变）。
- 旧版散落的 `aiConfig.key` / `voiceConfig.key` / `prismDeepConfig.fetchKey|anysearchKey` 由
  `keys.js` 的 `migrate()` 一次性搬进 `providerKeys` 对应格；旧版「留空就复用模型 Key」的组合，
  迁移时**复制一份**到语音/抓取格（保持升级前可用），此后各格独立，改一处不影响另一处。
  `providerKeys` 一旦存在就只认它，旧字段不再参与解析，也不再有「留空借用别处 Key」的规则。
- 回归锁 4 条在 `tests/prism-test.js`（导航并列、弹窗两卡、写 aiConfig、后台读三键）。

## 8. 校准状态（2026-12-03）

- `newtab.html`：字体栈/海拔/三级文本已达标；圆角 8/12/10 → 4/8/8；强调色 `#0067c0` → `#0078d4` 系。
- `prism-options.html`：紫色强调 `#5b5bd6` → Windows 强调色系；圆角 6/10 → 4/8；排版对齐 type ramp。
- `prism-popup.html`：同上。
- `prism-content.css`：保持 Bing 原生适配，不动。

## 9. 品牌标识（Prism 的图形 mark）

- **几何（v5.2.4 定版）**：三层**圆角矩形**（内两层相对外方旋转），每一层的四个圆角**切在上一层四条边上**，
  只留 0.45 单位（边长 1.5%）的发丝缝；层层紧贴、不悬空、不穿插。每层相对上一层顺时针旋转 **33.69°**，
  边长比 **0.755**。
  - 视口 32，中心 (16,16)；外方 1..31（边长 **30**、圆角 **4.6**，15.3%）。
  - 中层：边长 **22.642**、圆角 **3.454**（15.3%）、顺时针 **33.69°**；四角离外框 **0.45**。
  - 内层：边长 **17.089**、圆角 **2.607**（15.3%）、累计顺时针 **67.38°**；四角离中层 **0.34**。
  - 20px 下三层约 20 / 15.1 / 11.4px；内层面积约占外方 32%。
- **圆角必然「吃掉」尖角**（v5.2.1 的教训）：子层角的朝向与父层边法线差 11.31°
  （相对它自己的轴是 33.69°），圆角后该方向的支撑值退为 `(s/2)·1.3867 − 0.3867r`，
  故 **缝 ≈ 0.387r（正圆弧）/ 0.333r（本标识用的 Q 曲线）**。
  v5.2.1 用 s=21.633、r=3.3，缝 **1.10 单位（边长 3.7%，80px 上 2.7px）**——肉眼可见，v5.2.4 已修。
  **结论：边长与圆角必须一起解**；给定目标缝 g 与圆角率 k，`s = (15 − g) / (0.6934 − 0.333k)`（0.333 为 Q 曲线实测值，正圆弧取 0.3867）。
  旧的「3/5 分点 → 0.7211」是**尖角**解，套到圆角上一定会悬空，不要再直接套用。
- **填色**（亮色）：外方一条左上→右下对角 `linearGradient`（`--prism-mk-1 / 2 / 3` =
  `#26418F → #3B5BB8(.55) → #6E8DE8`），中层 `--prism-mk-mid` `#9BB2EC`，内层 `--prism-mk-core` `#DCE5FC`。
  暗色整体提亮（`#3E5FBE→#5B7BD8→#7D96DA` / `#A6BCEE` / `#3B4470`）。
- **边界**：硬边（矢量抗锯齿），没有光晕、模糊、描边或跨接带。
- **动效（加载态专用 · v5.2.5）**：**只在「正在生成概览…」这段加载期**转，出结果/报错立刻停回静态。
  - 方案 **A 等速反转**：中层顺时针、内核逆时针，1:1，`90° / 0.6s`（2.4s 一圈），`linear` 无限循环。
    外框（plate）始终静止。
  - 实现：`li.prism-card.is-loading` 才挂 `animation`；`showStatus(card,'loading')` 加类，
    `renderAnswer()` 与任何非 loading 的 `showStatus()`（出错/重试）摘类。**没有常驻动画**。
  - **必需**：`transform-box: view-box; transform-origin: 16px 16px`。
    少了这一句，`16px` 会按 CSS px 解释，旋转轴跑到 20px 图标的左下角。
  - 静止姿态与定稿**逐像素一致**：动画从 `rotate(0)` 起，烘焙在 path 里的 33.69°/67.38° 原样保留；
    实测 0 相位 computed transform 为 `matrix(1,0,0,1,0,0)`，摘类后为 `none`。
  - 状态行的小圆环在标识转时隐藏（避免两个加载指示），`prefers-reduced-motion: reduce` 时
    标识停转、圆环回来。
  - **不要**把动效加到新标签页大 Logo（保持静态，用户决定）、扩展图标（静态 PNG）或常驻态。
- **红线**：
  1. **边长不许单独改**：动圆角就必须重新解边长（见上，缝 = 0.333r）。反过来，只放大边长
     而不动圆角，角会往边框里挤、甚至被裁平。
  2. 内两层圆角率与外壳一致，约 **15.3%**（3.454/22.642、2.607/17.089）。补缝靠**放大边长**，
     不是靠削圆角——削圆角也能收缝，但会把三层做成几乎直角，丢掉圆角语言。
  3. 不要给任何一层加描边当「缝」：1 单位缝在 20px 只有 0.6px，退化成硬白线。
  4. 不要再引入模糊 / 光晕 / 渐变过渡（这一整条线已被否，详见历史）。
- **引用位置**：`prism-content.js` 的 `MARK_SVG`（卡片头部 20px）、`prism-options.html` 页头 24px、
  `prism-popup.html` 页头 18px、`prism-mark.svg`（独立文件）、
  **新标签页顶部品牌位**（`newtab.html` 的 `.hero-logo`，48–80px）、
  **扩展图标**（`icons/prism-16/32/48.png`，manifest `icons`）、
  **新标签页的标签页图标**（`<link rel="icon" href="icons/prism-32.png">`）。
  预览：`research/bing-serp/logo/sheet-current.py` → `current-mark-2x.png`。
- **扩展图标必须从内联 SVG 导出（v5.19.43 起的硬规则）**：
  `icons/prism-16/32/48/128.png` 是 `MARK_SVG` 的渲染产物，**不得手工编辑、也不要从旧文件复制**。
  导出方式：把同一份 SVG 存成独立文件 → Chrome 按目标尺寸截图并保留透明
  （`--default-background-color=00000000 --window-size=N,N`）。
  **踩过的坑**：这四张 PNG 曾长期把外层渐变渲染成**纯黑**——`fill="url(#…)"` 的引用在导出链路里失效后
  fallback 到黑色，页面里的 mark 却是正常的蓝色渐变，两边不一致且在工具栏小图标上不易察觉。
  **判据：PNG 最外层必须是 `#26418F → #6E8DE8` 的渐变，不是黑色。**
- **引擎图标用 SVG，不用 PNG（v5.19.43）**：`icons/quark.svg`、`icons/yuanbao.svg`、`icons/douyin.svg`
  由 Unlimited-SVG 从原 PNG 重绘，替换掉原来的 `quark-96.png` / `yuanbao-72.png` / `douyin-96.png`。
  三者共约 2.7KB（原 PNG 23KB），在 14–20px 的实际显示尺寸上与原图一致。
  - 重绘后必须**按原图采样修正**：主色（夸克 `#0D53FF`、元宝 `#00CC70`、笔画 `#1C1C1C`）、
    镂空/实心结构（夸克白洞是镂空、元宝白区是实心）、AI抖音的四个渐变色标（`#2D518E → #0F1730 → #3A2A4E → #944993`）。
  - 模型会自带白色画布矩形，**必须删掉**，否则图标在深色背景上是一块白板。
  - **头条搜索的图标不是 AI 重绘的**：它是红底白「头条」二字，字形复杂，模型容易写错笔画。
    改用**位图描迹**（PIL 逐像素走边界 → 道格拉斯-普克简化）：只取红色条带与白色字形两层，
    丢弃站点 favicon 里的白色底板（否则深色模式下是一块白方块），256px 源 → 24 视口，
    笔画误差 <1.5px（在 20px 显示尺寸上不可见）。做法留在 `.workbuddy/toutiao/trace2.py`。
- **历史**：单层「方块套斜方」（5.1.6）→ 三层等比 0.657、角不贴边（5.1.7）→
  过渡/发光/光团等十几种方案（全否，已删）→ 3/5 分点内接、三层尖角（5.2.0）→
  3/5 分点内接 + 内两层圆角 3.3/2.4（5.2.1）→ 应用到新标签页三处（5.2.2）→
  **发现圆角让角悬空 1.10 单位 → 放大补缝（5.2.3）→ 定为 V1：圆角保持 15.3%、缝 0.45（5.2.4）**。
- **不要**再用 emoji、conic-gradient 色块或第三方 logo 充当本功能标识。
- **新标签页的应用边界（2026-12-04 定）**：标识只许出现在 **① 顶部大 Logo**、
  **② 扩展图标**、**③ 标签页图标** 这三处，**最多三处**。
  其余一律保持 Bing 复刻原样——搜索框内的 Bing "b"、占位文案、页脚等都不要动，
  也不要为了「署名」另加页脚或改写文案。

- **图标不得用图标字体（2026-12-09 核实授权后定）**：`Segoe Fluent Icons` / `Segoe MDL2 Assets`
  只能在 Windows 上渲染，且官方 EULA 禁止随包分发（原文见下），而本扩展要跑在
  Windows / Linux / macOS / Edge for Android。**一律用 SVG**，不写 `font-family: "Segoe Fluent Icons"`。

  核实过的四份条款（互相不完全一致，取交集才安全）：

  | 来源 | 原文要点 |
  |---|---|
  | `aka.ms/SegoeFluentIcons` 包内 `EULA.txt`（612 B） | *"solely to design, develop and test your programs that run on a Microsoft Platform"*；*"does not grant you the right to distribute or sublicense all or part of the Software"* |
  | 字体内部 nameID 13 | *"You may use this font to create, display, and print content as permitted by the license terms… of the Microsoft product… in which this font was included"* |
  | 官方文档页 | *"You can download the font for use in design and development, but you may not ship it to another platform."* |
  | Font redistribution FAQ（管系统字体） | *"you may not redistribute the Windows fonts… may not convert them to other formats, including bitmap formats, or modify them"* |

  三条实际后果：**① 不能打包字体**（`all or part` 含单个 glyph）；**② 不能把 glyph 提成 SVG**；
  **③ 非 Windows 上 PUA 码位（U+E700 等）会落到别的字体的任意字形**，不是缺字框那么友好。
  FAQ 另有一条可用：CSS font stack 里写 Windows 字体名是允许的（渲染发生在 Windows 设备上），
  但禁止 self-host 与转 WOFF2——**对我们没用，因为跨平台一致性拿不到**。

- **要 Fluent 观感就从 `microsoft/fluentui-system-icons` 取 SVG**：仓库 LICENSE 是
  `MIT License Copyright (c) 2020 Microsoft Corporation`，官方文档也说 Segoe Fluent Icons 的
  glyphs 与这套 SVG *"follow the same Fluent design language"*，视觉等价。**只取 `.svg`，
  不要取仓库里的 TTF**——字体走的是上面那份 Segoe EULA，不是 MIT。
  另：Office/Fabric 那套 MDL2（`@fluentui/font-icons-mdl2`）是
  **Microsoft Fabric Assets License**（npm 包代码是 MIT，图标与字体不是），只允许用于
  使用 Microsoft API 或连接 Microsoft 服务的应用，**不要引入**。

## 10. 来源区（sources）的「+N more」（v5.2.6）

**基准是原生 Copilot，不是本基准的 WinUI 控件规格。** 证据：`research/bing-serp/visual/copilot-answer-new.png`
（原生 `5 Sources` + 2 张来源卡 + 末尾 `+3 more` 卡片块，一行铺满）。

- **标题写来源总数**（`8 Sources`），不是可见卡数——原生就是「5 Sources 但只铺 2 张卡」。
  深度概览 开启时后缀 `(N in depth)`。
- **收起态铺 2 张卡**（`VISIBLE = 2`），卡片 `flex: 1 1 0` 均分整行，与末尾 88px 的「+N more」
  块一起把一行铺满；卡宽随容器变（原生 1080 下约 400px/张，我们窄列约 210px/张）。
  不要写死 `flex: 0 0 236px`——那样 4 张卡必然溢出，more 被推出可视区。
- **「+N more」是来源条末尾的一张卡片块**：`flex: 0 0 88px`、`background: var(--prism-card-bg)`、
  `border-radius: 10px`、文字居中。**不是**标题行右侧的文字链接（那样偏离原生）。
- 点击 = **原地展开**：其余来源（被引用但没铺出来的排前、未引用的排后）插入到 more **之前**，
  来源条切 grid（`repeat(auto-fill, minmax(200px,1fr))`）一次铺全；按钮变「收起」，退成透明文字。
- **不要**再写成 `href="#b_results"` 的锚点：卡片本身就在 `#b_results` 里，点击只会把页面
  滚到自己的容器顶部，看起来像「页面往下挪一点」，实际什么都没展开（≤ v5.2.5 就是这个假实现）。
- **不要**用 `position: sticky/fixed` 把按钮钉在右边缘：会浮在最后一张来源卡上遮住标题文字（试过，已否）。
- 展开/收起只做 DOM 增删：不发请求、不改缓存；状态挂在来源条 `is-open` 上。
- **深度概览 的状态必须写进来源标题，成功与失败都要写。**
  成功 → `(N in depth)`（`prism-deep-ok`，次要色、常规字重）；
  失败 → `(depth failed)`（`prism-deep-warn`，琥珀色）。
  **不要静默降级**——`deepCount=0` 时标题毫无变化，用户会以为功能从来没触发过（v5.4.1 修的就是这个）。
- 回归锁在 `tests/prism-test.js`（5 条：真展开、标题写总数、88px 卡片块、禁浮动、展开用 grid）。
- 验证页：`research/bing-serp/more-demo/index.html`（`?w=980` `?open=1` `?dark=1` `?narrow=1`）。

## 11. 界面文案规范（v5.5.1 定）

**界面文案是说明书，不是对话。** 用书面语、名词化表述，一句话只讲一件事；不写实现过程，
不用第二人称，不用口语动词。

### 11.1 用词

| 场景 | 用 | 不用 |
|---|---|---|
| 取回内容 | 获取、提取、解析 | 抓、抓取、拿、拉 |
| 从候选中决定 | 筛选、选取、排除 | 挑出、剔除、贪心挑 |
| 开启功能 | 启用 | 打开、开一下 |
| 失败处理 | 回退、降级为 | 退回、退成、兜底 |
| 告知用户去做 | 请填写、请选择 | 你先填、得填、记得 |
| 速度/耗时 | 耗时约 1–3 秒 | 快 1–3 秒、慢一点 |

**禁止第二人称。** 「你的账户」→「费用计入 DeepSeek 账户」；「你填的 Key」→「所填写的 Key」。

**禁止口语与语气词。** 不用「填一次」「填好」「省得」「白费」「看着」「其实」「别」。
不用感叹号。

### 11.2 说明句怎么写

**先理解功能，再写说明。** 不是压缩或改写原句，而是先回答三个问题，再落成一句：

1. **作用面** —— 它介入哪个页面、哪个对象。
2. **变化** —— 用户会看到什么不同。
3. **举例** —— 用一个能代表整体的例子，不穷举子功能。

范例：

> 该功能会介入 Edge 商店页面，将原「获取」按钮替换为可直接操作的功能，例如「复制链接」等。

- 「介入 Edge 商店页面」交代作用面。原文没有，但用户需要知道这个功能管哪儿。
- 「替换为可直接操作的功能」交代变化。点开之后还有弹窗等后续，**不写**。
- 「例如「复制链接」等」用一个例子代表全部，不列清单。

**允许补充，但只补用户决策需要的背景**：作用范围、能力边界、是否可改。**不补实现**：怎么介入、用什么技术、内部流程，一律不写。

其余规则：

- 一个提示讲一件事，最多两句。
- 不写第二人称、语气词、感叹号。
- 非必要不用括号；正文可用逗号分句。
- 数字写「2–10 条，默认 6 条」「1–5 个，默认 3 个」。
- 安全与计费只留结论，不解释原理。

### 11.3 前后对照

| 原（压缩过度，只剩结论） | 改（作用面 + 变化 + 举例） |
|---|---|
| 商店页面的「获取」按钮显示为「复制链接」。 | 该功能会介入 Edge 商店页面，将原「获取」按钮替换为可直接操作的功能，例如「复制链接」等。 |
| 读取网页正文，补充概览信息。 | 在概览之外读取候选网页的正文，用更完整的内容生成要点。 |
| 只隐藏显示，书签仍保留。 | 新标签页不再显示搜索框下方的书签快捷方式，书签本身不受影响。 |
| 2–10 条，默认 6 条。 | 概览卡片显示的要点数量，2–10 条，默认 6 条。 |
| 联想词可与搜索引擎不同。 | 决定输入时的下拉建议来自哪个服务，可以与搜索引擎不同。 |
| 非 Edge 浏览器可生成官方 CRX 直链。 | 在非 Edge 浏览器中，填入加载项 ID 或商店链接即可生成官方 CRX 直链，用于下载或交给下载工具。 |
| Prism 是独立功能。 | Prism 是 Overseas 内置的 AI 概览功能，在 Bing 搜索结果页顶部生成要点摘要。 |

**自检：** 交付前对每条说明问三句：作用面写了吗？变化写了吗？举例够代表吗？
有没有写实现（怎么做到的、内部几步）？有就删掉那一部分，而不是把整句压短。

### 11.4 按场景定详略

| 场景 | 详略 | 例 |
|---|---|---|
| 设置页卡片说明 | 一句完整说明：作用面 + 变化 | 在概览之外读取候选网页的正文，用更完整的内容生成要点。 |
| 设置项提示 | 对象 + 约束/默认值 | 概览卡片显示的要点数量，2–10 条，默认 6 条。 |
| 工具栏面板 | 只写状态或结果，一行 | 商店「获取」替换为「复制链接」 |
| 按钮 | 动词 + 对象 | 复制链接 / 切换为 curl |
| 报错 | 下一步动作 | 请填写 API 地址与模型名称。 |
| 关于页 | 身份 + 能力 | Prism 是 Overseas 内置的 AI 概览功能，在 Bing 搜索结果页顶部生成要点摘要。 |

同一个功能在设置页写完整说明，在工具栏面板只写一行结果。场景越窄句子越短，但都不能只剩结论。

### 11.5 术语与标点（v5.19.59 定）

**同一个概念，全站一个词。** 字段标签、说明句、报错、提示行都算——标签写「API 地址」，
报错就不能写「接口地址」；字段叫「API Key」，说明里就不能改口叫「密钥」。

| 概念 | 用 | 不用 |
|---|---|---|
| 选择模型或抓取服务的厂商 | 供应商 | 服务提供商、服务商、厂家 |
| 密钥字段与提示 | API Key | 密钥、Key、接口密钥 |
| 接口地址 | API 地址 | 接口地址 |
| 下拉里「自己填」的那一项 | 自定义 | 自定义… |

按角色命名的选项保持角色名：搜索引擎、联想来源、识别服务。它们回答的是「这一步由谁来做」，
不是「哪家厂商」，不换成「供应商」。同一个概念在同一个位置只用一个名字。

**下拉选项是值，不是动作。** 选项名只用名词或名词短语，不带省略号、不带括号补充；
省略号只留给进行中的状态（`正在聆听…`、`正在识别…`）。选项选中后需要补填内容时，
输入框在下方原地出现，不用标点预告。

### 11.6 需求侧的取舍标准不进界面（2026-12-22 定）

对方在需求里强调的挑选原则（「只展示重要的和最新的」「突出某个字段」）是**给我看的取舍标准**，
用来决定列出什么、排在哪、给多少篇幅；它不是要展示给用户的信息，**不得变成界面上的徽标、
标签、加粗或副标题**。界面只呈现事实本身：能力名称、检测结果、说明句，各条目同级同权重。
如「先进支持」的 24 项，挑了重要与较新的能力上榜，但不给其中任何一项挂「最新 / 重要」标签；
板块说明也只写它是什么（「浏览器对现代 Web 能力与底层加速的支持情况」），不写挑选口径
（「只保留重要的…」）。自检：把需求原话里的形容词逐个对照界面，凡是被做成标签 / 徽标 / 强调的，删掉。
与「不写改动痕迹」同源：**需求怎样塑造了交付物，本身不属于交付物。**

## 12. 增强功能

顶级菜单「增强功能」只保留 Edge 加载项商店的页面增强与离线 CRX 直链工具。
页面增强仅限 Edge 加载项商店：不在其他网站注入脚本，也不给第三方搜索地址追加绕过登录或风控的参数。

### 12.1 Edge 商店

**称谓用 Edge 自己的**：它管浏览器扩展叫「加载项」，页面上所有文案（标题、标签、提示、占位符）
统一写「加载项」，不写「扩展」。

**「无感下载」开关**（`extSearchConfig.edgeStoreInject`）控制商店页面是否被改造（仅作用于 `microsoftedge.microsoft.com/addons/*`，不在其它站点注入）：

| 状态 | 行为 |
|---|---|
| 开（默认） | 内容脚本启动：接管按钮、划掉不兼容提示、点击复制 |
| 关 | 内容脚本不启动，页面保持原样；只能用下方离线工具 |

关闭时 `stop()` 会移除注入的样式、清掉按钮上的 `data-crx-*` 属性，再 `location.reload()`
——React 的状态只能在重新挂载后还原，就地改回去不干净。

非 Edge 浏览器里，商店的「获取」按钮会被禁用（`shouldDisable()`）。这里绕过 UI，直接拼官方直链：

```
https://edge.microsoft.com/extensionwebstorebase/v1/crx
  ?response=redirect&prodversion={PV}&acceptformat=crx2,crx3
  &x=id%3D{ID}%26installsource%3Dondemand%26uc
```

- `{ID}`：32 位、只含 `a-p`
- `{PV}`：当前内核版本（`navigator.userAgent` 里的数字），只影响商店发的产物版本
- 输入框接受**整条商店链接或裸 ID**，正则 `/[a-p]{32}/` 取第一个命中
- 无效输入隐藏输出行，输入框加红描边（`.edge-input.is-invalid`）并在字段下方显示
  `#edgeErr`（`role="status"`）「未识别到有效的加载项 ID。」；重新输入即清除。只置 `aria-invalid`
  不给可见反馈的话，点「生成」看起来像没反应（2026-12-23 QA 修）。

实测 `odfafepnkmbhccpbejgmiehpchacaeak`（uBlock Origin）返回 200、
`application/x-chrome-extension`、6.1MB，`file` 识别为 CRX3。

**UI 三处**：

0. **生成只认「生成」按钮**（回车也行）。输入过程中不预生成，输入即收起旧结果，
   避免链接在没点之前就冒出来。
1. 输入框左侧一个链接图标。**图标是 flex 子项，不能绝对定位**——输入框内容长时会横向滚动，
   绝对定位的图标会被滚上来的文字盖住，看起来像重叠。
2. 结果用 `.edge-result` 文本卡（`--surface-subtle` 底 + 卡片圆角），而不是再摆一个只读输入框。
   内边距 12px、标题 12/16 semibold（与 `label` 同规格）、复制按钮 26px。
   **`margin-top` 必须是 0**，间距全部由上一行 `.row` 的 `margin-bottom: 20px` 提供，
   两边都留就会变成 34px。
   直链用等宽字体、`word-break: break-all`、`user-select: all`（一次选中整条）。
3. 复制是 28×28 图标按钮，复制成功切 `.is-done`（绿字 + 淡绿底），1.2s 后复原。

输入容器的聚焦态挂在 `.edge-input:focus-within` 上，内部 `<input>` 自身的边框和内边距清零。
各主题的字段规则（`.wrap input[type="text"]` 等）特异性高于基础清零，必须另用
`html[data-ui-theme] .wrap .edge-input input[type="text"]`（含 `:hover` / `:focus`）把内部输入框的
边框、底色与 `box-shadow` 再清一次——否则 Acorn / Immersive 会在容器里多画一层底色与焦点环（重影）。

### 12.2 商店页面本身也要改（`edge-store.js`）

设置页只是离线工具，真正省事的是**直接在商店页面上改**。`edge-store.js` 是内容脚本，
匹配 `https://microsoftedge.microsoft.com/addons/*`，移植自 `edge-addons-crx-fetcher.user.js`：

| 原脚本 | 移植后 |
|---|---|
| `GM_setClipboard` | `navigator.clipboard.writeText` + `execCommand` 兜底 |
| `GM_xmlhttpRequest` 取名称/版本 | `fetch` 同源接口 `getproductdetailsbycrxid` |
| 手动复制弹窗 | 已移植：`#edgecrx-link-modal` |

三件事：

1. **接管按钮**：`button[id^="installButton-"]` 改成「复制链接」，解除 `disabled`，
   样式按原脚本里从商店截图取的规格（`#2669EA` / 4px 圆角 / 600 字重 / min-width 100px）。
2. **划掉不兼容**：`.incompatible` 里含「不兼容」的节点加删除线（红）+ 后面补绿色「通过Overseas取得支持」。
3. **点击复制**：捕获阶段 `preventDefault + stopImmediatePropagation` 抢在 React 前面，
   复制成功按钮转「查看链接」（白底蓝框）。

SPA 重渲染会还原 React 的属性，所以用 `MutationObserver` + 2s 轮询反复接管。
`data-crx-id` / `data-crx-state` 写在按钮上，重渲染清掉正好当作需要重新接管的信号。

**链接详情弹窗**（`#edgecrx-link-modal`）：复制后自动弹出，显示直链；
切换按钮**按系统走**（`isWindows()` 读 UA）：

| 系统 | 按钮 | 命令 |
|---|---|---|
| Windows | 切换 **PowerShell** 命令 | `Invoke-WebRequest -Uri "直链" -OutFile "名称-版本_ID.crx"` |
| 其他 | 切换 curl 命令 | `curl -L -o "名称-版本_ID.crx" "直链"` |

**不能统一给 curl**：PowerShell 里 `curl` 是 `Invoke-WebRequest` 的别名，参数语义完全不同，
`-L -o` 会直接报错。Windows 上必须给原生 cmdlet。

按钮文字同步变成「复制命令」；
右上角 × / 点遮罩 / Esc 三种方式关闭。已经是 `copied` 状态时再点按钮**只弹窗、不重复复制**。

**样式不能硬编码**。商店页不在扩展的样式作用域内，拿不到 `--accent` 这些变量，
所以 `ensureStyle()` 往页面注入一份 `#edgecrx-style`，里面**把深浅两套值都写全**，
用 `@media (prefers-color-scheme: dark)` 切换。取值对齐设置页：

| 项 | 浅色 | 深色 |
|---|---|---|
| 卡片底 | `#ffffff` | `#2b2b2b` |
| 正文 | `rgba(0,0,0,.8956)` | `#ffffff` |
| 说明 | `rgba(0,0,0,.6)` | `rgba(255,255,255,.6)` |
| 强调 | `#0078d4` | `#60cdff` |
| 描边 | `rgba(0,0,0,.12)` | `rgba(255,255,255,.12)` |

标题 20/28 semibold、说明 12/16、输入框 32px 带底部深线、按钮 4px 圆角。
关闭按钮是 SVG 叉号，不是 `×` 字符（字符在不同字体下粗细不一致）。

**实测**：详情页 5 个按钮全部接管、文字为「复制链接」、`disabled: false`、
背景 `rgb(38,105,234)`；点一下变「查看链接」，剪贴板里是完整直链，
弹窗显示「链接详情」；切 curl 得到文件名
`uBlock Origin-1.77.4_odfafepnkmbhccpbejgmiehpchacaeak.crx`；Esc 可关闭。

**收起时要把上方的 margin 归零**，否则底部会凭空多出 20px：

```css
.card .row:has(+ .edge-result[hidden]) { margin-bottom: 0; }
```

实测：收起时说明文字到卡片底 21px（= padding 20 + 边框 1）；
展开时结果块到卡片底 21px、说明文字到结果块 20px。三处节距一致。

## 13. 新标签页双引擎（v5.9.1）

顶栏导航顶级项「新标签页」，不归「扩展搜索」管。

### 13.1 配置集中在 engines.js

`engines.js` 是搜索与联想服务的唯一真源，新标签页和设置页都读它；用户只能在设置里选预置服务，**不提供自定义地址**：

**服务级字段**

| 字段 | 作用 |
|---|---|
| `label` / `name` / `home` | 设置页显示名 / 来源说明用名 / 空搜索框点 Logo 的首页 |
| `vendor` | **界面文案里的服务商全名**（如 `Microsoft Bing`）；占位符只写 `{name}`，由脚本替换 |
| `categories` | 分类表，**键序就是界面顺序** |
| `base` / `placeholder` | 分类没写地址/提示语时的兜底 |
| `suggest` | 联想能力（`build` / `parse`），没有就不进联想下拉 |
| `logo` / `brand` | 搜索框左侧图标、来源说明品牌色 |

**分类是一条自包含记录**（v5.19.47 重构，取代 `order` + `labels` + `bases` + `placeholders` + `categoryIcons` 五张平行表）：

```js
categories: {
  maps:     { label: '地图', icon: 'pin',  base: 'https://cn.bing.com/maps?q=', placeholder: '在 Bing 地图中搜索地点' },
  academic: { label: '学术', icon: 'cap',  base: '…' },
  dict:     { label: '词典', icon: 'book', base: '…', noTranslate: true }
}
```

| 分类字段 | 必填 | 说明 |
|---|---|---|
| `label` | 是 | 按钮文案 |
| `icon` | 是 | **图标名**，取自 `ICONS`；多个服务的同类分类共用一份 |
| `base` | 否 | 省则用服务级 `base` |
| `placeholder` | 否 | 省则用服务级 `placeholder`，再省按「在 <label> 中搜索」生成 |
| `noTranslate` | 否 | 该分类不参与多语言翻译（词典） |

**服务商名字只写一次（`vendor`），文案里引用 `{name}`**（v5.19.49）：

```js
vendor: 'Microsoft Bing',
categories: { maps: { …, placeholder: '在 {name} 地图中搜索地点' } }
```

踩过的坑：Bing 后加的「地图」「学术」写成了「在 Bing 地图中搜索地点」，
而「网页 / 图片 / 视频 / 词典」是「在 Microsoft Bing …」——**同一个产品在同一个输入框里有两个名字**。
这类漂移靠人眼看不住，靠"写的时候记得"也靠不住；只有把名字收成一处才不会再犯。
HTML 里的占位符与 Logo 标题副本也一并删掉，改由脚本在首帧按配置写入。

- 中文名不加空格（`在元宝中搜索`），拉丁名前后各留一个空格（`在 Microsoft Bing 中搜索`）——**空格写在模板里**，不做自动判断。
- 服务商名可能与别的词重合（`微头条` 里含 `头条`），所以测试只校验"占位符必须出现 `{name}`"，不做子串匹配。

`searchIds` 由 `Object.keys(ENGINES)` 派生，`suggestIds` 再由 `filter(e.suggest)` 派生；设置页下拉和分类说明也从这张表生成，不维护第二份白名单。

**加一个分类 = 在 `categories` 里插一条记录**，通常只有 `label` + `icon` 两个字段
（AI抖音那种共用同一入口的服务，地址和提示语都能省）。五张平行表时代的连带改动已经不存在：
图标不再是按分类键索引的第二张表，HTML 里也不再有静态按钮副本。

**新增/删除服务只改 `engines.js`**：加一条服务、补 `categories`；若需要联想再补 `suggest`。只有新联想域名需要同步 `manifest.json` 的主机权限（权限声明不能运行时生成）。

所有搜索提交（回车、联想点击、翻译确认）必须走 `searchWord`，不要在别处拼 `searchBase`；否则会漏掉引擎 `suffix`。

**搜索与联想是两个独立开关**（`newtabEngine` / `newtabSuggest`），可以交叉：
「Bing 搜索 + 夸克联想」是合法组合，实测通过。

### 13.2 两套分类

| | 分类 | 联想 |
|---|---|---|
| Bing | 网页 / 图片 / 视频 / **地图** / **学术** / 词典 | GET osjson |
| 夸克 | 网页 / 图片 / 资讯 / 文档 | GET，JSON `{q, r:[{w}]}` |
| 元宝 | AI 模式 / 全部 / 学术科普 / 公众号 / 视频 / 图片 / 组织机构 / 主流媒体 | **JSONP + GBK** |
| 头条搜索 | 综合 / 视频 / 资讯 / 小视频 / 图片 / 音乐 / 用户 / 微头条 | GET `/2/article/search_sug/`，JSON `data[].keyword` |
| AI抖音 | 综合 / AI搜索 / 视频 / 直播 / 用户 | GET，JSON `sug_list[].content` |

头条搜索的地址是 `https://so.toutiao.com/search?keyword=<词>&pd=<分类>[&dvpf=pc]`：
服务端**默认给移动版**（`<body class="… m-site global-android">`），要桌面版必须显式带 `dvpf=pc`（`global-pc`）。
第一次接的时候漏了它，PC 浏览器打开也是一屏手机样式。

**但 `dvpf=pc` 只该在桌面加。** 反过来传给手机，会拿到一套按桌面宽度排的页面。
所以 `suffix` 里按 UA 判断（`isMobileUA()`），不在配置里写死平台：
桌面 → 带 `dvpf=pc`；Android / iPhone / iPad / HarmonyOS / Windows Phone → 不带，用站点自己的移动版。
这不是假设场景：**Edge for Android 从 2025 年起支持安装扩展**（菜单 → 扩展 → 获取），
用户完全可能在手机上装这个扩展。
分类靠站内自己的 `pd` 参数
（`synthesis` / `video` / `information` / `xiaoshipin` / `atlas` / `music` / `user` / `weitoutiao`），
这八个就是它 PC 页 tab 栏的全部项，顺序照搬。`pd` 用 `suffix` 追加，`base` 保持一份——
八个分类共用同一个入口，只有 `pd` 不同（与 AI抖音同一种写法）。

联想接口不在首屏 HTML 里，藏在搜索框组件 `HeadBar/dist/js/HeadBar.*.js` 的 `fetchAssociateList`：
`GET https://so.toutiao.com/2/article/search_sug/?keyword=<词>&aid=1455&pd=synthesis&ps_type=sug`，
返回 `{"data":[{"info":{…},"keyword":"…"}]}`。`pd` 固定 `synthesis`——联想与当前分类无关，综合召回最全
（实测 `pd=video` 返回空数组）。同一组件里还有两个非关键字接口不要用：
`/api/suggest_words/?business_id=50104` 是输入框空态的热词，`/search/suggest/initial_page/?aid=1455` 是默认推荐。

**这个接口对 UA 敏感**：不带浏览器 UA 的请求返回 200 但空 body，用 curl 验证时要带 UA。**它的首页 `so.toutiao.com/` 会跳到 `www.toutiao.com`**，
所以"空搜索框点 Logo"落到的是头条首页而不是搜索页——与其它引擎的 `home` 语义一致，不需要特别处理。

AI抖音的 `suffix` 按当前分类追加 `&pd=general|ai_search|video|live|user`；不追加任何登录或风控参数。
`darkLogo: true` 标记该图标主体偏暗（深蓝到黑），深色模式下由 `#search-logo.is-dark-mark` 提亮 `brightness(2) saturate(1.15)`。

切换引擎时，`renderCategories()` 按新引擎的 `categories` 重建按钮：键序、文案、图标都从这一条记录取。
**HTML 里没有任何分类按钮**——唯一来源是配置；脚本在 `applyEngine()` 里同步渲染一帧，
不等 `chrome.storage` 回调，避免首屏空条。
切走再切回时，`currentCat` 若不在新引擎里就回落到第一项（`noTranslate` 之类的分类字段也跟着走）。

Bing 的「地图」「学术」地址（v5.19.46 实测 200、无重定向）：
`https://cn.bing.com/maps?q=`、`https://cn.bing.com/academic/search?q=`。
两者都是页面跳转，没有自己的联想源，沿用 Bing 的 `osjson`。

### 13.3 品牌呈现

- **图标分两个位置，各取各的来源**：
  - 搜索框左侧 ← **搜索引擎**（`extCfg.engine`）
  - 联想下拉底部 ← **联想来源**（`extCfg.suggest`）

  Bing 用 DOM 里原有的内联 SVG，**在初始化时（`chrome.storage.local.get` 之前）就把 `src` 存进
  `BING_LOGO_SRC` 常量**。不要写成"切到 Bing 时才记录"——首次加载若是元宝，原图就永远记不下来，
  之后切回 Bing 会把元宝图标当成 Bing 的。
- **来源说明**：联想下拉**底部**那一行 `li.tag`，随引擎切换，**句式完全平行**：

**这行标的是「联想」的来源，不是搜索引擎**——它在联想下拉里。取 `extCfg.suggest`，
不是 `extCfg.engine`。两者分离时要按是否同源分两种写法：

| 组合 | 文本 | 品牌色 |
|---|---|---|
| Bing 搜索 + Bing 联想 | 由 **Bing** 提供联想与搜索支持 | `#1E61DE` |
| 夸克搜索 + 夸克联想 | 由 **Quark** 提供联想与搜索支持 | `#0D53FF` |
| Bing 搜索 + 夸克联想 | 由 **Quark** 提供联想支持 | `#0D53FF` |
| 夸克搜索 + Bing 联想 | 由 **Bing** 提供联想支持 | `#1E61DE` |

同源才写「联想与搜索」；分离时只写「联想」，否则会把搜索的出处标错。

**没有联想词时整行不出现**（`if (list.length)` 才插入）。这行说的是「谁提供联想」，
一条联想词都没有时它没有出处可言。只显示译文项、联想为空的情况同样不显示。

句式与语序一字不动，只换品牌名与颜色。这里的「用英文」指**品牌名保持英文**（Quark 而非「夸克」），
不是把整句改成 `Powered by Quark`。也**不是**在搜索框下方另起一行。

### 13.4 踩过的坑

**`newtab.js` 没有顶层 IIFE**，是全局作用域顺序执行。往里插入大段代码块时，
如果位置落在某个内部 IIFE 之内，会让后续代码跟着那个 IIFE 一起结束——
表现为「文件末尾的初始化不执行，且没有任何报错」。
排查手段：在末尾写 `window.__ntTail = 1`，页面里读不到就是这个原因。

另外 `fetchSug` 与 `setCategory` 是最容易漏改的两处：
前者仍指向 Bing 的 osjson，后者用旧的 `CATS` 判断分类，会导致
「联想走错引擎」「点了资讯但分类没切」。

### 13.5 元宝搜索（so.qq.com）

**名称写「元宝搜索」**，它没有官方英文译名，写 `Yuanbao` 属于自造。
**图标与配色取腾讯元宝**（`yuanbao.tencent.com`）的绿 `#00CC70`，不是 `so.qq.com` 的 favicon——
后者是 `#005EFF`，与夸克 `#0D53FF` 几乎分不出来。

| 项 | 值 |
|---|---|
| 图标 | `static.yuanbao.tencent.com/m/yuanbao-web/brand_dark_new.png`（72×72 绿色圆标） |
| 品牌色 | `#00CC70` |

地址模板来自它自己的设置页：`https://so.qq.com/isearch?query=`。

**AI 模式是第四个分类**（网页 / 图片 / 视频 / AI 模式），与其他分类同机制：
选中它时 `searchBase()` 取 `aimode` 地址，placeholder 换成「在元宝 AI 模式中提问」。
顶栏右侧仍是「多语言搜索」那一个开关，没有额外控件。

**八个分类**，顺序照搬站内：

| 分类 | 地址 |
|---|---|
| AI 模式 | `so.qq.com/iaimode/search?query=` |
| 全部 | `so.qq.com/isearch?query=` |
| 学术科普 | `so.qq.com/isearch?tab=xueshu&query=` |
| 公众号 | `so.qq.com/isearch?tab=weixin_article&query=` |
| 视频 | `so.qq.com/isearch?tab=weixin_video&query=` |
| 图片 | `so.qq.com/ipics?query=` |
| 组织机构 | `so.qq.com/isearch?tab=gov&query=` |
| 主流媒体 | `so.qq.com/isearch?tab=media&query=` |

`tab=xueshu` 是拼音，不是 `academic`——试 `academic` 会静默回落到「全部」。
判断是否生效别看 URL（SPA 可能不改），**看结果域名**：公众号应有 `mp.weixin.qq.com`，
学术应有 `sciencedirect.com` / `dl.acm.org`。

分类数会变（Bing 4、夸克 4、元宝 8），所以按钮是**动态增删 + 事件委托**。
三个坑：

1. **克隆按钮会连 `active` 一起复制**，要逐个 `classList.toggle` 校正。
2. **八个按钮在 1280 宽下会溢出**，最后一个被右侧工具区压住。`.cat` padding 12→8、gap 7→5、
   容器 gap 4→2，总宽降到 565px 才放得下。
3. **每个分类都必须声明 `icon`**。`web` / `images` / `videos` / `dict` 原本是 HTML 里写死的，
   `renderCategories` 用 `innerHTML` 重写后就被抹掉了——显示成"只有文字没有图标"。
   现在图标名写在分类记录里（`icon: 'globe'`），漏写或写错会渲染成无图标按钮；
   配置测试会逐个分类核对图标名是否存在于 `ICONS`。

联想：`GET https://sor.html5.qq.com/api/getsug?type=pc&pid=search_web&pagename=sgresult&key=<词>&m=cb`

**两个坑**：

1. **返回是 GBK**。`r.text()` 会按 UTF-8 解成乱码，必须 `arrayBuffer()` + `TextDecoder('gbk')`。
2. **JSONP 是 `cb([...], -1)`，带第二个参数**。按 `indexOf('(')` / `lastIndexOf(')')` 剥壳会把 `-1` 留下，
   `JSON.parse` 报 `Unexpected non-whitespace character after JSON`。正确做法是只取第一个数组：
   `txt.slice(txt.indexOf('['), txt.lastIndexOf(']') + 1)`。

**接口不需要登录态**：`user_id` 留空同样返回 10 条，因此不必带 cookie。

### 13.6 元宝的语音与图像：都接不了

**语音输入**（输入框旁 `aria="语音输入"`）

排查结论：**没有可调用的接口**。

- 点击后无任何网络请求（`asr` / `voice` / `speech` / `audio` / `record` 全部无命中）
- 页面存在 `SpeechRecognition` / `webkitSpeechRecognition`，但 hook 掉构造函数后点击，
  **一次都没被 new**，说明它不走 Web Speech API
- headless 无麦克风，无法进一步确认是否为 MediaRecorder + 私有 ASR

结论：查不到入口，放弃。要做只能自己用浏览器原生 `SpeechRecognition` 重写一套。

**图像搜索**（`aria="添加图片"`）

接口找到了：

```
POST https://lizhiassistant.search.qq.com/browser_aimode/aimode/media_upload
Content-Type: multipart/form-data
```

但返回：

```json
{"ret_code": 0, "message": "请完成安全验证后重试。", "anti_crawl": {"status": "verify"}}
```

**带反爬验证**，自动化环境过不去；真实浏览器里也可能弹滑块。不适合做进扩展。

## 14. 语音搜索的 CSP 前提

语音有两种传输：`multipart`（整段上传，走 `http:` / `https:`）与 `azure-ws`（WebSocket，走 `ws:` / `wss:`）。
供应商与端点在 `voice.js` 的配置表里，**包内只预置公开服务**；端点由用户导入，文档不记录具体地址。
导入时按传输类型校验协议：`multipart` 只收 `http(s)://`，`azure-ws` 只收 `ws(s)://`；
本地部署的语音服务通常不配证书，可直接填 `http://` / `ws://` 端点（`ws://` 不发 host 权限申请）。

**`connect-src` 必须显式包含 `wss:` 与 `ws:`**，否则流式供应商连不上：

```
connect-src 'self' https: http: wss: ws:;
```

`https:` 只匹配 https 协议，**不覆盖 wss**；`http:` 同理不覆盖 `ws`。少了 `wss:` 时，握手在扩展页被 CSP 直接拦下，
表现就是「语音服务连接失败」，而且控制台只会留一行 `Connecting to 'wss://...'`，看不出是被拦的。

对照实验能一眼分清：

| 发起方 | 结果 |
|---|---|
| `chrome-extension://` 页面 | error |
| `https://cn.bing.com` 页面 | open |

**不要**用 DNR 改 WebSocket 的 `Origin` 来绕过——实测无效，服务端也不校验它。

## 15. 译文卡片与联想菜单的间距

两个弹层都挂在搜索框下方，**距框底统一 6px**：

| 层 | 定位 |
|---|---|
| `.sug`（联想菜单） | `top: calc(100% + 6px)` |
| `.translate-result`（译文卡片） | `top: calc(100% + 6px)` |
| `.shortcuts`（快捷方式） | 仍为 `clamp(24px, 4.5vmin, 39px)`，它不是弹层，是常驻区块 |

**下拉里有两种来源行，别搞混**：

| 类名 | 含义 | 位置 |
|---|---|---|
| `li.tag` | 联想来源（「由 Bing/夸克 提供联想支持」） | 联想词之后 |
| `li.tr-tag` | 译文来源（「由 Index-Translate 提供翻译支持」） | 译文项之后 |

**全部几何走 `--ui-sug-*` 令牌 + `calc` 推导，主题里不写字面几何**（2026-12-22 重做）：
之前把各主题的容器内边距（4/6/8px）、行内边距、来源行间距和末行负外边距分别写死，
换主题或改内边距时“署名”距底就会对不上（Chrome/Acorn/Immersive 末行间距一度被写成 0，
署名离底多出一截）。现在这些值集中在令牌里：

| 令牌 | Fluent | Chrome | Acorn | Immersive | 用途 |
|---|---|---|---|---|---|
| `--ui-sug-pad` | 4px | 8px | 6px | 8px | 容器四周内边距 |
| `--ui-sug-radius` | 8px | 16px | 18px | 24px | 浮层外圆角 |
| `--ui-sug-item-radius` | 6px | 999px | 12px | 999px | 普通联想行圆角 |
| `--ui-sug-item-pad-x` | 16px | 16px | 14px | 16px | 联想行左右内边距；来源行共用，文字左对齐 |
| `--ui-sug-item-pad-y` | 7px | 9px | 8px | 9px | 普通联想行上下内边距 |
| `--ui-sug-tr-radius` | 6px | 12px | 12px | 16px | 译文块圆角（译文项上角 + 来源行下角） |
| `--ui-sug-badge-radius` | 4px | 999px | 999px | 999px | 译文方向徽标圆角 |
| `--ui-sug-tag-pad-y` | 7px | 7px | 7px | 7px | 来源行上下内边距 |

页面只写一次公式，主题只覆写令牌：

```css
.search {
  --search-border: 1px;
  border: var(--search-border) solid var(--stroke-strong);
}
.sug {
  left: calc(-1 * var(--search-border)); right: calc(-1 * var(--search-border));
  top: calc(100% + 6px + var(--search-border));
  padding: var(--ui-sug-pad); border-radius: var(--ui-sug-radius);
}
.sug li { padding: var(--ui-sug-item-pad-y) var(--ui-sug-item-pad-x); border-radius: var(--ui-sug-item-radius); }
.sug li.tr-sug { border-radius: var(--ui-sug-tr-radius) var(--ui-sug-tr-radius) 0 0; }
.sug li.tr-tag {
  margin: 0;
  padding: var(--ui-sug-tag-pad-y) var(--ui-sug-item-pad-x);
  border-radius: 0 0 var(--ui-sug-tr-radius) var(--ui-sug-tr-radius);
}
.sug li.tr-tag:not(:last-child) { margin-bottom: calc(var(--ui-sug-pad) + 1px); }
.sug li.tag { margin-top: var(--ui-sug-pad); padding: var(--ui-sug-tag-pad-y) var(--ui-sug-item-pad-x); }
```

- **外框留白统一归容器内边距**：所有行（联想词、译文项、来源行）都住在容器的 `padding: var(--ui-sug-pad)` 里，
  首行与末行一视同仁，四边留白恒等（Fluent 4 / Chrome·Immersive 8 / Acorn 6）。**不允许给末行写负外边距
  去抵容器内边距**——那会让带译文 / 来源行的下拉底部贴边、上下留白不对称，而纯联想列表四边对称，
  同一种浮层出现两种布局行为（2026-12-23 改回统一规则）。
- **块与块之间的间距只由 `:not(:last-child)` 或下一块的上间距给出**：译文组之后接联想词时
  `tr-tag:not(:last-child)` 给 `margin-bottom: calc(var(--ui-sug-pad) + 1px)` 并补下边框；
  它是最后一行时 `margin-bottom: 0`，底部留白交给容器内边距。联想来源行由 `margin-top: var(--ui-sug-pad)`
  与上方联想词隔开。任何组合（仅译文 / 译文 + 联想 / 联想 + 来源 / 纯联想）四边留白都相等。
- **下拉与搜索框按外缘对齐、距框底恒为 6px**：`.sug` 绝对定位的包含块是 `.search` 的 padding box（不含 1px 边框），
  直接写 `left: 0; right: 0; top: calc(100% + 6px)` 会让下拉左右各缩进 1px、缝少 1px。边框宽度收进
  `--search-border`，`.sug` 左右各外扩一个边框宽度、`top` 加上同一个宽度；主题只改边框颜色（Chrome 为透明边），
  不重写 `.sug` 的 left / right / top。
- **来源行与联想词的左右对齐**：两者共用 `--ui-sug-item-pad-x`（Acorn 14px 也自动一致）。
- **译文块的圆角成组**：译文首项 `li.tr-sug` 只圆上角、来源行 `li.tr-tag` 只圆下角，
  半径同取 `--ui-sug-tr-radius`，衔接处是直角；后面接联想词时补下边框与间距，不接时四边由容器内边距收口。
- **联想来源行 `li.tag`**：只画顶部分隔线 + `margin-top: var(--ui-sug-pad)`，不再写圆角、也不参与贴底。
- **`fitRows()` 自适应**：容器内边距/边框从 `getComputedStyle(sug)` 读，来源行高度由
  `outerH()` 计入上下 margin（只有 `tr-tag:not(:last-child)` 与 `li.tag` 带正 margin），不写死数字。

**下拉滚动条**：`.sug` 自身也会滚动（联想词多或窗口较矮），滚动条同样细且跟随主题描边色
（`scrollbar-width: thin` + `var(--stroke-strong)` 滑块），不能只给 `.tr-sug-text` 写。

**排查教训**：看到「由 xxx 提供翻译支持」时不要想当然去改 `li.tag`——
带「翻译」二字的是 `li.tr-tag`，两个类的规则互不覆盖。

卡片曾是 `clamp(24px, 4.5vmin, 39px)`，比联想菜单远 30px，切换时视觉上会跳一下。

**卡片左右内边距不对称是故意的**：左 39px、右 14px。搜索框文字前有一个 logo（约 25px），
卡片没有；补齐后两块的文字左边缘才对齐（实测 289 / 290）。

## 16. 快捷方式编辑弹窗（v5.14.0）

按通讯软件「账号资料页」的排法重排：**头像 + 标题**在顶部条带里，字段改为
**标签左、输入右**，输入框换成 WinUI 的底线样式。

### 16.1 Fluent / WinUI 对照

| 项 | 规范 | 现状 |
|---|---|---|
| 面板圆角 | 8px（`--radius-card`） | ✓ |
| 标题 | 20/28 semibold | 降为 18/24（顶栏有副标题，不需要那么大） |
| 副标题 | 12/16 `--text-3` | ✓ |
| 输入框 | **底部 1px 线，聚焦变 2px 强调色** | 原来全边框 6px，已改 |
| 按钮 | 4px 圆角（`--radius-control`） | ✓ |
| 字段网格 | 8px 节距 | ✓ |

原来的全边框输入框是 Web 风格，不是 WinUI。WinUI 的 TextBox 只有底线，
聚焦时底线加粗到 2px 并换成强调色——`padding-bottom` 同步减 1px 防止文字跳动。

### 16.2 三处交互

| 位置 | 行为 |
|---|---|
| **头像** | 可点，在原弹窗内展开「图标来源」选择区，不另开窗口 |
| **名称** | 占标题位，`placeholder="点击编辑快捷方式名称"`，聚焦即输入 |
| **说明** | 「名称与地址会存入书签…」移到底部，只作收尾提示 |

图标来源用**分段控件**（Segmented），不用原生 radio：

```
图标来源
┌──────────────────────┐
│ [自动获取] [手动输入] │   选中项白底抬起 + 600 字重
└──────────────────────┘
```

容器 `--surface-muted` 底 + 8px 圆角 + 1px 边框；按钮 3px 内缩、6px 圆角，
选中态换 `--surface` 底加 `0 1px 2px rgba(0,0,0,.10)` 阴影。原生 radio 在小尺寸下
边缘粗糙、与 Fluent 的其他控件不在一个语汇里，最多只能当兜底。

- **自动获取**：按网址现取，候选顺序 `站点/favicon.ico` → `_favicon/` 缓存 → 名称首字
- **手动输入**：展开 URL 输入框，填完即时预览

`autoIconUrls()` 现在把 `origin + '/favicon.ico'` 放在首位，**不依赖用户是否访问过该站**，
这才是「立刻联网拉取」。`_favicon/` 只是本地缓存，作为第二候选。

保存时只有手动模式才写入自定义图标，自动模式存空串（由快捷方式磁贴自己取）。

### 16.3 头像即时预览

`paintAvatar()` 三级回退，与快捷方式磁贴使用同一套优先级：

```
填写的图标地址  →  按网址取 _favicon/ 缓存  →  名称首字
```

三个输入框（名称 / 网址 / 图标）都绑了 `input` 事件，180ms 防抖后重绘。
图片加载失败会沿候选列表往下试，全失败才退回首字。

### 16.4 条目管理菜单

磁贴右上角 `⋮` 打开 `#shortcut-menu`（编辑 / 上移 / 下移 / 删除，删除为危险项）。

- **不能执行的项置灰禁用**：第一条的「上移」、最后一条的「下移」加 `disabled`，
  走 `opacity: var(--ui-disabled-opacity); pointer-events: none`，不响应主题悬停规则。
  让用户点了没反应是最差的反馈（2026-12-23 QA 修）。
- 「上移 / 下移」只交换两条书签的排序值 `o`，不移动书签树位置。
- 保存校验失败（非法网址 / 排序非数字）不关闭弹窗，错误写在 `#sc-tip`（危险色），
  例如「请输入有效的 http(s) 网址」。

## 17. 设置页的显隐依赖「开关状态」

顶栏导航的 Prism 分区按 `prismConfig.enabled` 显隐。这里有两个必须守住的点：

**一、同名函数会互相覆盖。** `prism-options.js` 里曾同时存在：

```js
function pick(src, keys) { ... }          // 字段提取
function pick(v) { return v === 'quark' || v === 'yuanbao' ? v : 'bing'; }  // 引擎白名单
```

后者覆盖前者，于是所有 `pick(legacy, ['enabled','maxPoints'])` 都返回字符串 `'bing'`，
`si.enabled` 恒为 false —— **Prism 开着，顶栏却永远不出现**。
在功能面板里关一次再开一次，走的是 `storage.onChanged` 那条不经过 `pick` 的路径，才显示出来。

引擎白名单已改名 `pickEngine`。**同一个作用域里出现两个同名函数声明，后面的静默覆盖前面的，
不报错、不警告。**

**二、新旧键要按字段合并，不能整体二选一。**

```js
// 错：prismConfig 是空对象时（truthy），siConfig 里的值整个被忽略
var legacy = res.prismConfig || res.siConfig || {};

// 对：新键覆盖旧键，但旧键独有的字段保留
var legacy = Object.assign({}, res.siConfig || {}, res.prismConfig || {});
```

`prism-popup.js` / `prism-options.js` / `prism-content.js` 共 7 处已统一。

## 18. 弹窗只放能当场开关的功能

工具栏面板是速操作用，**不放需要跳转才能配置的东西**。模型接口、API Key 这类
进去也是点一下跳设置，除了占位置没有别的作用——直接删掉，底部留一个「打开设置」够了。

当前弹窗三张卡，全部是能当场拨动的开关：

| 卡 | 开关 | 写入 |
|---|---|---|
| Prism | Prism / 深度概览 | `prismConfig` / `prismDeepConfig` |
| 新标签页 | 语音输入 / 快捷方式 | `voiceConfig` / `extSearchConfig` |
| 增强功能 | 无感下载 | `extSearchConfig` |

加「打开设置」共 3 类可交互元素。旧的 AI 卡片（只能跳转）已移除。

**默认值**：无感下载 `!== false`（默认开），语音输入 `!== false`（默认开），快捷方式 `showShortcuts` `!!`（默认关，首次开启才创建
`Tab-Bookmark` 文件夹）。默认值与设置页保持一致，不要在弹窗里另立一套。

**关掉的功能在界面上不留残影。** `voiceConfig.enabled = false` → 新标签页搜索框右侧
不再出现麦克风，同一个位置换成搜索按钮（提交表单）；设置页的「语音输入」分区一起隐藏。
开关只在这里，设置页不放第二个。

**缩进只给从属项**：`.top-card .row.sub { padding-left: 32px }`。
不能写成 `.top-card .row`——那会把卡片下的主项也缩进一级，
看起来像挂在标题下面的子项（深度概览 是子项，无感下载不是）。

## 19. 无障碍与可访问性基线（v5.19.3）

界面视觉不变，但交互元素必须能被键盘与读屏软件正确识别。以下为硬性要求。

**焦点顺序**

- 设置页顶栏导航 `nav.tabs a` 必须有 `href` 才能进入 Tab 序列；点击由脚本接管
  （`preventDefault` + `history.replaceState`），不要靠 `tabindex` 强行补。
- 当前分区用 `aria-current="page"` 标注，其余项写 `"false"`。视觉选中态仍由 `.on` 控制。

**弹窗**

- 对话框容器写 `role="dialog" aria-modal="true"`，并用 `aria-labelledby` 指向标题元素；
  标题要有稳定 `id`。
- 打开时焦点移到弹窗内第一个合理控件（提示框落在主操作按钮），`Esc` 关闭，
  关闭后把焦点还给触发元素。**不要把记录焦点写在 `closeModal()` 之前**——
  关闭函数会消费并清空该字段，焦点就丢了。

**开关与输入**

- 开关的 `<label>` 若只包住轨道、没有文字，必须给 `input` 补 `aria-label`
  （Prism / 深度概览 / 语音输入 / 快捷方式 / 无感下载）。
- 联想框用 `role="combobox" aria-autocomplete="list" aria-controls="sug" aria-expanded`，
  下拉 `role="listbox"`，可选项 `role="option"` + `aria-selected`；
  翻译中/失败项写 `aria-disabled="true"`，来源说明行写 `role="presentation"`。
- 键盘选中态通过 `aria-activedescendant` 指向选项 `id`，收起时移除该属性。
- 状态行用 `role="status"`，错误用 `role="alert"`。

**令牌**

- 页面里用到的每个 `var(--x)` 必须在同一页 `:root`（含暗色覆盖）里有定义。
  已出现过 `.edge-result` 引用未定义的 `--surface-subtle` / `--radius-card`，
  实际渲染成透明底 + 直角。新加令牌时先查 §2/§3 是否已有同义项，不要另起名字。
