# 致谢与第三方声明

Overseas 的界面、图标与代码由开发者自行设计与实现。它本身不提供搜索、翻译或 AI 能力，这些能力来自下列第三方服务。本页说明：用到了谁的服务、界面上的标识属于谁、以及本项目与这些公司是什么关系。

最后更新：2026-12-26

---

## 一、关于代码

本扩展**不包含任何第三方开源代码**。

- 没有打包任何开源库（无 npm 依赖、无 CDN 引用、无压缩合并的第三方脚本）；
- 全部 JavaScript / CSS / HTML 为手写；设置页「关于 · Browser Info」的浏览器与系统标识、「设置 → 外观」的风格卡标识
  使用现成品牌图形（来源与归属见第三节），其余图标为自绘 SVG 路径；
- 除此之外不涉及 MIT / Apache / BSD / GPL 等许可的署名义务。

如果你在扩展里发现疑似来自开源项目的代码，请通过下方方式告知，会立即核实并补上相应声明。

---

## 二、第三方服务

扩展只把请求**直接**发往你正在使用或自行配置的服务，开发者没有中转服务器。

| 服务 | 提供方 | 在本扩展中的用途 |
|---|---|---|
| Bing 搜索、联想 | Microsoft | 搜索引擎、联想词 |
| DeepSeek / OpenAI 语音识别 | 各自运营方 | 语音输入（需你自备密钥） |
| Microsoft Edge 加载项商店 | Microsoft | 在商店页替换「获取」按钮、读取加载项名称与版本生成直链文件名 |
| 夸克搜索 | 阿里巴巴（夸克） | 搜索引擎、联想词 |
| 元宝搜索 | 腾讯 | 搜索引擎、联想词 |
| 头条搜索 | 字节跳动 | 搜索引擎、联想词 |
| AI抖音 | 字节跳动 | 搜索引擎、联想词 |
| 神马搜索 | 阿里巴巴 | 夸克联想词来源 |
| Index-Translate | 哔哩哔哩 | 多语言搜索的翻译 |
| DeepSeek / OpenAI / AnySearch | 各自运营方 | AI 概览与网页正文抓取（需你自备 Key） |
| LM Studio / Ollama 等本地服务 | 各自项目 | 本机运行的模型接口 |

以上服务的可用性、条款与数据处理方式由各自提供方决定。你在使用这些服务时，同时受它们的服务条款与隐私政策约束。

相关项目（仅作指路，与本项目无从属关系）：
- LM Studio — <https://lmstudio.ai/>
- Ollama — <https://ollama.com/>

---

## 三、界面上的名称与标识

搜索框左侧、类别栏、设置页与「设置 → 外观」会出现下列名称和图形。它们**仅用于标识当前正在使用的服务、浏览器环境，或说明界面风格参考的公开设计体系**，方便你一眼看出请求会发往哪里、界面风格参考了哪套设计语言：

| 标识 | 权利人 |
|---|---|
| Bing 的 "b" 图形、"Microsoft Bing" 名称 | Microsoft Corporation |
| 夸克图标与名称 | 阿里巴巴集团 / 夸克 |
| 元宝图标与名称 | 腾讯 |
| 头条搜索图标与名称 | 字节跳动 |
| AI抖音图标与名称 | 字节跳动 |
| DeepSeek、OpenAI、AnySearch、TypeSafe、StartLux 图标与名称 | 各自权利人 |
| LM Studio、Ollama 图标与名称 | 各自项目 |
| Google、百度图标与名称 | Google LLC / 百度 |
| Chrome、Chromium、ChromeOS 图形 | Google LLC |
| Microsoft Edge、Windows 图形 | Microsoft Corporation |
| Firefox 图形 | Mozilla Foundation |
| Safari、macOS / iOS 图形（Apple 标志） | Apple Inc. |
| Opera 图形 | Opera Software |
| 华为浏览器（华为花瓣）、HarmonyOS 字标 | 华为技术有限公司 |
| Ladybird、LibWeb 标识（官方 logomark） | Ladybird Browser Initiative |
| Linux 企鹅（Tux）图形 | Larry Ewing / Linux 社区 |
| Android 机器人图形 | Google LLC |
| Microsoft 四格徽标、"Microsoft Fluent 2" 名称 | Microsoft Corporation |
| Chrome 圆形徽标、"Material Design 3" 名称 | Google LLC |
| Firefox 徽标、"Firefox Project Nova" 名称 | Mozilla Foundation |
| HarmonyOS 徽标、"HarmonyOS 7 沉浸光感" 名称 | 华为技术有限公司 |

「设置 → 外观」的 Fluent、Chrome、Acorn、Immersive Live 四张风格卡分别参考 Microsoft Fluent 2、
Material Design 3、Firefox Project Nova、HarmonyOS 7 沉浸光感 的公开视觉特征；卡片上的厂商徽标与
设计体系名称仅用于说明风格来源。各风格的界面实现由本项目独立编写，未使用上述公司的软件组件、代码、
字体或官方主题包；卡片上的「依据 <设计体系名>」署名只说明界面参考了对应的公开设计特征，不代表通过了任何官方认证、
兼容性测试或质量认可。

「关于 · Browser Info」的浏览器与系统标识取自现成开源图标集：SVG Logos（`gilbarbara/logos`，CC0-1.0）与
Material Design Icons（Pictogrammers，Apache-2.0），经 Iconify 获取；仅用于标识当前浏览器与操作系统，
未改动图形（仅将单色标识的填充设为 `currentColor` 以跟随深浅色主题）。
Ladybird 的标识取自 Ladybird 官方仓库 `LadybirdBrowser/ladybird`（BSD-2-Clause）的
`Base/res/ladybird/about-pages/logomark-dark.svg`，内联进页面并只把渐变 id 改名避免冲突，图形本身未改动。

设置页与下拉菜单中的服务商、搜索引擎图标同样取自现成公开矢量或各自官网，仅用于标识对应服务：
- Simple Icons（CC0-1.0）：DeepSeek、LM Studio、Ollama、百度；
- Iconify `logos:google-icon`：Google 四色 G；
- 各服务官网公开的 favicon 或内联标识路径：OpenAI、AnySearch、TypeSafe、StartLux、Bing；
- Lucide（ISC License）：`custom.svg`（自定义）与 `server.svg`（导入的 ASR 服务通用图标）；
- 夸克、元宝、头条、AI抖音的图标为既有现成矢量，按原样用于标识对应搜索服务。

这些名称与标识是各自权利人的商标、商业标识或设计体系名称。本项目**未与上述任何公司建立合作、赞助、授权或背书关系**，也不代表或声称获得它们的认可。标识图形取自公开的品牌图标资料，按原样呈现，未作改动；若权利人认为使用方式不当，联系后会立即调整或移除。

其余图形为开发者原创：

- **Prism 标识**（三层菱形）——本扩展的自有标识；
- **类别图标**（网页 / 图片 / 视频 / 地图 / 学术 / 词典 / 音乐 / 用户等）——手绘的通用几何图形。

---

## 四、字体

扩展**不打包、不分发任何字体文件**。

界面使用系统中已有的字体（Windows 上为 Segoe UI Variable / Microsoft YaHei UI，macOS 上为苹方，Linux 上为 Noto Sans CJK 等），通过 CSS 字体栈按平台回退。图标全部是内联 SVG，不依赖图标字体。

---

## 五、AI 与语音功能

Prism（AI 概览）、深度概览与语音输入都需要你自备服务凭据，默认不可用。开启后：

- 模型由**你自己**配置，请求从你的浏览器直接发往你填写的接口；
- 开发者不接触你的 API Key、搜索内容或模型输出；
- 语音识别把你的录音整段发给你选择的 DeepSeek 或 OpenAI 接口，开发者不接收音频；
- 生成结果仅供参考，可能存在错误，请自行核实。

---

## 六、隐私

数据流向、本机保存内容与权限用途的完整说明见《Overseas 隐私政策》。摘要：开发者没有服务器，不接收、不存储、不出售任何用户数据。

---

## 七、联系

如对以上声明有异议（尤其是标识使用），请通过扩展商店页面的支持渠道联系，会在确认后尽快处理。

Overseas · 开发者：Pro Max S Ultra
