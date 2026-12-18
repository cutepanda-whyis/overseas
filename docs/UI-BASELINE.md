# Overseas UI 基准：Fluent Design 2 + WinUI 3

> 2026-12-03 由用户更正设定。此前会话中的「WinUI3 风格」等表述统一以本文档为准。
> 所有新界面、新组件、新样式必须遵循本基准；修改现有界面时顺带校准令牌。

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
- **下拉框去掉浏览器原生三角**：`appearance: none` + 12px chevron 背景图，暗色另备一份（描边色换 `#cfcfcf`）。
- **复选框自绘**：20px 方框、圆角 4、2px 勾。不用 `accent-color`——原生勾偏肥，方块比例也不对。
- **侧栏选中态**：accent-soft 填充 + 左侧 3px 指示条（圆角 2），指示条与文字间距 8。
- **开关**：40×20 胶囊 + 12px 圆钮，选中填充 accent。
- **数字输入框宽 96px**（不是 140）：一两位数字配一个半宽的框，看起来像"没做完的输入框"。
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
- 侧栏选中指示条（3×16 / 3×20 与其 -8 / -10 居中偏移）；
- 分段控件内部（padding 3、gap 2、按钮 4px 16px）；
- 底线输入框的微内边距（4px 2px / 6px 2px）与 focus 补边框的 padding 补偿。

**跨页差异是靠这套机制消除的，不是靠人记**：本轮就抓到两处——
面板的成功色 `#0f7b0f` 与设置页 `#107c5a` 不同、深色按钮文字 `#000000` 与 `#0b3a52` 不同，
合并到令牌后自动只剩一份。

**测试**：`样式令牌：所有界面只引用 ui-tokens.css` 检查四件事——
四个界面都引入了令牌、设置类页面不再自带 `:root`、
页面引用的每个 `--ui-*` 都已在令牌文件里定义（拼错会直接失败）、字号与行高不写死。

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
| **关于** | 版本与说明 | — |

规则：

- **AI 是全局能力，不是 Prism 的附属**。以后新增任何用到模型的功能，都只读 `aiConfig`，
  **不许**各自再存一份 provider/endpoint/model，也**不许**把新功能挂到 AI 下面当子项。
- **密钥按「服务商 × 功能」分格存放在 `providerKeys`**，一个功能只读自己那一格：
  语音不读模型的 Key，抓取不读模型的 Key，任何一格为空就是未配置，**不设跨功能回退**。
  新增功能 = 在 `keys.js` 的 `SLOTS` 里加一格，已有服务商的密钥自动按服务商归类，
  不需要为新功能再设计一套 Key 字段。
- **Prism 与 AI 平级**。Prism 只是"第一个使用 AI 的功能"，改 Prism 不牵动 AI 配置，反之亦然。
- **凡是要填端点与凭据的配置块，都提供「测试连接」**：AI 模型、Prism 抓取、语音识别各一个，
  就地验证连通性与凭据，不要求先保存、也不改动配置。按钮放在该卡片的动作行；
  语音卡的测试与导入/删除同一行。只有 Prism 页有生成参数与 Fetch 服务（Fetch 是 Prism 自己的
  第三方依赖，即使它与模型同属 DeepSeek，也归 Prism 管）。
- 弹窗里两个顶级项各占一张卡，卡头即顶级项名字（`AI` / `Prism`）；
  不允许把 Prism 的开关塞进 AI 卡。
- **开关只有一个入口：工具栏面板。** 设置页**不放任何功能开关**，只放该功能的配置项。
  同一个开关出现在两个地方，迟早会不同步，也让人犹豫该点哪个。
- **关掉的功能在设置页直接不出现。** `prismConfig.enabled = false` → 侧栏的 Prism
  项与整个分区一起隐藏，hash 落到 `#ai`；`prismDeepConfig.deepEnabled = false` → 「深度概览」
  与「选源与降级」两张卡隐藏。设置页只呈现「当前开启的功能」的配置。
  新标签页页同样按此执行：`voiceConfig.enabled = false` → 「语音输入」整块不出现；
  `extSearchConfig.hideShortcuts = true` → 「快捷方式」整块不出现。开关在工具栏面板，
  设置页只负责在当前开启时呈现配置。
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
- 回归锁 4 条在 `tests/prism-test.js`（侧栏并列、弹窗两卡、写 aiConfig、后台读三键）。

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
| 未登录也可查看结果。 | 在 AI抖音搜索结果页跳过登录流程，未登录也能直接查看综合、视频、直播等分类结果。 |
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
| 报错 | 下一步动作 | 请使用 HTTPS 地址。 |
| 弹窗/帮助 | 现象 + 操作，最多两句 | 广告拦截器可能拦截登录校验所需的脚本……请在广告拦截器中放行以下规则。 |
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

## 12. 增强功能（v5.16.0）

顶级菜单「扩展搜索」，下辖各搜索引擎的适配项。第一项为「夸克搜索 / 免登录搜索」。

### 12.1 为什么必须跑在页面世界

夸克的受限表现是把 `div.pc-s-grid` **从 DOM 里整个移走**（不是隐藏），所以只能拦 `Element.prototype.remove` /
`removeChild`。content script 默认在隔离世界跑，改原型只改到自己那份，页面照旧删除。

**注入方式用 `<script>` 标签，不用 `content_scripts` 的 `world: "MAIN"`。** 后者在 Chrome 158 上实测
完全没执行（`window` 标记为空、原型仍是原生），而 `<script>` 方案在 chromium 146 上验证通过。

- `extsearch-boot.js`（隔离世界）：读 `extSearchConfig`，把开关写到 `<html data-extsearch-quark="1">`，
  同时用 `chrome.runtime.getURL` 注入 `extsearch-main.js`（靠 `web_accessible_resources` 暴露）。
- `extsearch-main.js`（页面世界）：装 hook，内部**实时读该属性**，不缓存——属性写入是异步的，
  而拦截点发生在加载后数秒。
- 脚本开头写 `window.__extsearchMain` 作诊断标记，页面控制台可确认它到底有没有跑。

### 12.2 不要阻止删除，改成删除后恢复

**早期做法的代价**：拦截 `Element.prototype.remove` / `removeChild` 看似最直接，
但框架卸载组件时走 `removeChild`，拦下来会让它记录「已卸载」而节点仍在，
接着事件委托指向失效的根 —— 搜索框、回车、联想词、分页会**整片点不动**。
CloakBrowser 里测不出来，因为正常流程根本不触发那次删除（`blocked: 0`）。

**现在的做法**：

| 步骤 | 做法 |
|---|---|
| 放行 | 不碰任何内置原型，`Element.prototype.remove` 保持原生 |
| 观察 | MutationObserver 看 `removedNodes`，只认 `.pc-s-grid` 且含 ≥3 个外链的 |
| 判断 | 延迟 400ms：页面出现登录层或「请先登录」才算受限收回 |
| 恢复 | 节点仍持有内容就直接插回 `.results`；被清空则用最近一次 DOM 快照重建 |

`rememberGrids()` 每 900ms 存一份含结果 grid 的 `outerHTML` 作兜底。

**判断为什么能放宽**：正常卸载不会伴随登录层，所以「无登录层 → 不插手」这一条
就把误伤的路径全掐掉了，不必再区分 grid 是哪一个。

实测：受限（掐风控 SDK）下仍保住 21 条、无弹窗；正常分页 28→56→76；
搜索框输入回车跳到「显卡 推荐」；`Element.prototype.remove` 是原生。

### 12.3 只在受限时介入

正常分页时三个 hook 全部放行（实测 `blocked: 0`），加载指示器保留。
只有检测到「请先登录」占位才清理底部转圈与占位块，避免把正常的加载反馈删掉。

### 12.4 一张卡里的三层文字，各说各的事

**先看标题是什么性质，再决定要不要写卡片说明：**

| 标题性质 | 标题下直接放什么 | 例子 |
|---|---|---|
| **对象名**（一个产品、一个站点、一个搜索源） | **直接放选项**，不写说明段 | 「夸克搜索」→ 免登录搜索 |
| **功能名**（一块能力、一个参数组） | 一句说明它是什么，再接选项 | 「基础选项」→ 在 Bing 搜索结果页顶部展示概览卡片… |

对象名的卡片写背景（「未登录访问时，夸克可能撤回已加载的结果」）是错位的：
标题说的是"这是什么"，紧接着却在讲"它有什么毛病"，读者的理解路径被打断。
**这类背景信息交给选项的 `.hint`，长解释交给弹窗。**

三层文字各说各的事：

| 位置 | 只讲 | 反例 |
|---|---|---|
| 选项名 | **做什么** | 名称里塞条件：「免登录搜索（需放行广告规则）」 |
| 选项说明 `.hint` | 效果 + 例外 | 与上一行互为对偶的复述：「开启后保留结果并隐藏提示」接在「夸克会撤回结果」后面 |
| 卡片说明 `.lead` | 仅当标题是功能名时才用 | 对象名下写背景段 |

**判断方法**：把相邻两行连起来读，后一句若只是前一句的反面，就是重复。

### 12.5 Edge 商店

**称谓用 Edge 自己的**：它管浏览器扩展叫「加载项」，页面上所有文案（标题、标签、提示、占位符）
统一写「加载项」，不写「扩展」。

**「无感下载」开关**（`extSearchConfig.edgeStoreInject`）控制商店页面是否被改造：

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
- 无效输入隐藏输出行并置 `aria-invalid`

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

### 12.6 商店页面本身也要改（`edge-store.js`）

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

### 12.6 温馨提示

开启开关时弹出，列出三条广告拦截放行规则并提供一键复制。
这不是可选的说明：夸克把登录校验依赖挂在 `px.effirst.com` / `g.alicdn.com` 上，
被 EasyList China 之类规则拦掉后表现为「能出第一页、翻不动」，用户会误以为是本功能失效。

## 13. 新标签页双引擎（v5.9.1）

侧栏顶级项「新标签页」，不归「扩展搜索」管。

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

AI抖音的 `suffix` 按当前分类追加 `&pd=general|ai_search|video|live|user`；「AI抖音免登录」开关再决定是否追加 `&in_tfs=PC`。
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

语音有两种传输：`multipart`（整段上传，走 `https:`）与 `azure-ws`（WebSocket，走 `wss:`）。
供应商与端点在 `voice.js` 的配置表里，**包内只预置公开服务**；端点由用户导入，文档不记录具体地址。

**`connect-src` 必须显式包含 `wss:`**，否则流式供应商连不上：

```
connect-src 'self' https: http: wss:;
```

`https:` 只匹配 https 协议，**不覆盖 wss**。少了 `wss:` 时，握手在扩展页被 CSP 直接拦下，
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

**两者的底部留白都会和外层 `.sug` 的 `padding: 4px` 叠加**，必须一起压住：

```css
.sug li.tag, .sug li.tr-tag { padding: 7px 16px; }
.sug li.tag:last-child, .sug li.tr-tag:last-child { margin-bottom: -4px; }
.sug li.tr-tag:not(:last-child) { margin-bottom: 5px; border-bottom: 1px solid var(--stroke); border-radius: 6px; }
```

**三条规则对应三种情形**：

| 情形 | 处理 |
|---|---|
| 后面还有联想词 | `margin-bottom: 5px` + 下边框 + 圆角，做成独立小块 |
| 它是最后一项 | `margin-bottom: -4px` 抵掉容器内边距，文字上下各 8px |
| 联想来源行 `li.tag` | 永远在最后，只按第二种处理 |

**5px 的来历**：译文块到下拉上边框的距离是 `4px 内边距 + 1px 边框`，下方要与它对齐，
所以 `margin-bottom` 取 5px。视觉上两块仍然是分开的（靠下边框 + 圆角），不是靠间距。

**为什么光靠间距不够**：译文块和选中态联想词用的是同一个 `--accent-soft` 底色，
白缝在同色块之间几乎看不见。必须加**下边框 + 圆角**让译文块有明确收尾。
`margin` 只作用在译文块自己身上，不影响联想词的内边距。

`li.tr-tag` 原来 `margin-bottom: 6px` + `padding-bottom: 8px`，加容器 4px = **18px**；
顶部只有 `4 + 7 = 11px`。改完实测上 5 / 下 5。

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

## 17. 设置页的显隐依赖「开关状态」

侧栏 Prism 分区按 `prismConfig.enabled` 显隐。这里有两个必须守住的点：

**一、同名函数会互相覆盖。** `prism-options.js` 里曾同时存在：

```js
function pick(src, keys) { ... }          // 字段提取
function pick(v) { return v === 'quark' || v === 'yuanbao' ? v : 'bing'; }  // 引擎白名单
```

后者覆盖前者，于是所有 `pick(legacy, ['enabled','maxPoints'])` 都返回字符串 `'bing'`，
`si.enabled` 恒为 false —— **Prism 开着，侧栏却永远不出现**。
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
| 新标签页 | 语音输入 / 隐藏快捷方式 | `voiceConfig` / `extSearchConfig` |
| 增强功能 | 无感下载 / 免登录搜索 | `extSearchConfig` |

加「打开设置」共 3 类可交互元素。旧的 AI 卡片（只能跳转）已移除。

**默认值**：无感下载 `!== false`（默认开），免登录搜索 `!!`（默认关），
语音输入 `!== false`（默认开）。默认值与设置页保持一致，不要在弹窗里另立一套。

**关掉的功能在界面上不留残影。** `voiceConfig.enabled = false` → 新标签页搜索框右侧
不再出现麦克风，同一个位置换成搜索按钮（提交表单）；设置页的「语音输入」分区一起隐藏。
开关只在这里，设置页不放第二个。

**缩进只给从属项**：`.top-card .row.sub { padding-left: 32px }`。
不能写成 `.top-card .row`——那会把卡片下的主项也缩进一级，
看起来像挂在标题下面的子项（深度概览 是子项，无感下载 / 免登录搜索不是）。

## 19. 无障碍与可访问性基线（v5.19.3）

界面视觉不变，但交互元素必须能被键盘与读屏软件正确识别。以下为硬性要求。

**焦点顺序**

- 设置页侧栏 `nav.side a` 必须有 `href` 才能进入 Tab 序列；点击由脚本接管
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
  （Prism / 深度概览 / 无感下载 / 免登录搜索四个）。
- 联想框用 `role="combobox" aria-autocomplete="list" aria-controls="sug" aria-expanded`，
  下拉 `role="listbox"`，可选项 `role="option"` + `aria-selected`；
  翻译中/失败项写 `aria-disabled="true"`，来源说明行写 `role="presentation"`。
- 键盘选中态通过 `aria-activedescendant` 指向选项 `id`，收起时移除该属性。
- 状态行用 `role="status"`，错误用 `role="alert"`。

**令牌**

- 页面里用到的每个 `var(--x)` 必须在同一页 `:root`（含暗色覆盖）里有定义。
  已出现过 `.edge-result` 引用未定义的 `--surface-subtle` / `--radius-card`，
  实际渲染成透明底 + 直角。新加令牌时先查 §2/§3 是否已有同义项，不要另起名字。
