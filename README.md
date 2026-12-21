# dsh-long-chat-lite

> 给 DeepSeek Harness 的长会话减负：把屏幕外内容的样式与布局工作停下，把流畅留给正在看的对话。

[![License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![DSH Desktop](https://img.shields.io/badge/DSH%20Desktop-0.3.0--rc.4%20tested-blue.svg)](https://github.com/Autumnfieldmaple/dsh-long-chat-lite)
[![Version](https://img.shields.io/badge/version-0.1.1-orange.svg)](package.json)
[![CI](https://github.com/Autumnfieldmaple/dsh-long-chat-lite/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Autumnfieldmaple/dsh-long-chat-lite/actions/workflows/ci.yml)

> [!IMPORTANT]
> **AI 生成声明**：初始 `v0.1.0` 及后续修复的代码、文档、测试、Git 提交与 GitHub 发布操作，全部由 **DeepSeek Harness（DSH）会话中的 AI 助手生成并执行**；人类维护者提供需求、目标与发布授权。项目按 MIT “现状”提供，不附带安全性或适用性担保。欢迎人类开发者审查代码、提交 Issue 与 PR；人工贡献以对应提交记录和贡献者说明为准。

`dsh-long-chat-lite` 是一个零运行时依赖、无需构建的 DSH 桌面端插件。它结合实测高度缓存、离屏休眠和受控的 CSS 失效隔离，让长会话在输入、滚动以及模型持续输出时保持响应。**模型正在输出时也能休眠已经滚出视口的实时行**；仍在视口/缓冲区内、正在看的正文保持正常渲染。

- 不接管聊天渲染，不替换公式、工具或思考块。
- 不修改其他插件代码、React 状态或历史消息。
- 默认启用；CSS 隔离可以单独关闭，`enabled: false` 可完全停用插件。

## 亮点

- **行级离屏休眠**：对实测高度、远离视口的旧行使用 `content-visibility: auto`，保留真实高度占位。
- **超长消息块级休眠**：活跃且超过 1200 px 的消息按直接 Markdown 块（段落、公式、标题、列表等）管理；远离视口 300 px 的块以 `content-visibility: hidden` 跳过样式/布局。表格/代码滚动容器等有独立盒模型的 `DIV` 不参与。
- **休眠可叠加**：外层行休眠时保留内层块的实测高度与休眠标记。滚回一条 2 万+ DOM 节点的巨型消息时，只恢复外层与近处少量块，不再把整行一次性重新排版。
- **流式也生效**：最新行的快速高度变化不再无限重置休眠时钟；只要离开行级 800 px 缓冲就休眠，滚回时再唤醒并测量最新高度。贴底自动跟随时实时行保持活跃。
- **受控的 CSS 失效防火墙**：仅临时停用**当前完全不匹配任何 DOM 元素**、且不含交互/动态结构伪类的 `:has()` 规则；指针/快捷键操作前全部恢复，新行/窗口变化时重新评估，卸载时还原。当前界面命中的规则不会被停用。
- **尺寸变化自适应**：字号/字体变量或消息宽度变化时，全部唤醒、重测行与块的真实高度，再只休眠屏幕外的部分。
- **插件隔离**：不抢占 slot、不 patch JavaScript 原型、不改 React/store；使用独立命名空间，卸载时清理自己的属性、变量、样式表与 CSSOM 修改。

## 实测

测试基于真实长课程会话的隔离副本：一条约 9,500 px 的长回复包含 149 个直接块，整个会话约 5.5 万个 DOM 节点、366 个 KaTeX 公式。

- **“边输出边翻页”压力测试**：用 16 ms/帧（60 Hz）向独立的底部实时回复追加文字、新建段落，同时以 16 ms 节奏快速穿越全文；另测贴底自动跟随、慢速阅读、方向反转与定时跳转。
- **窗口矩阵**：`800×600`、`1024×768`、`1366×768`、`1440×900`、`1920×1080`、`2560×1440`，每个尺寸五种输出/翻页组合，共 30 个场景。
- **主线程结果**：最终矩阵的全部 24 个流式场景 **Long Task 为 0**，中位帧间隔 **16.7 ms**；全新无头进程中流式场景通常全程 16.7–16.8 ms。长时间重复压力后个别无头运行偶有单次 33–50 ms 的 vsync 调度失帧（仍无 Long Task），不把它当成主线程工作通过。

| 检查 | 结果 |
| --- | --- |
| 超长消息休眠前后滚高 | 同为 **17,911 px**；外层行与 139 个内层块临时全唤醒、恢复休眠后仍完全相同 |
| 合成流式翻页（默认视口，最终策略） | 3.5 秒 210 帧；p50 16.7、p95 16.7、p99/max 16.8 ms；0 个 >25 ms 帧，0 Long Task |
| 贴底自动跟随（最终策略） | 5 秒 301 帧；p95/p99/max 16.8 ms，0 Long Task |
| 多视口矩阵 | 30 场景；所有流式场景无 Long Task，帧中位 16.7 ms |
| 宽度切换 | 1000→1440 px 自动重测；切换后 18,105 px、恢复后 17,751 px，均与同位置全唤醒状态精确一致 |
| 视觉对比 | 六个尺寸 × 五个位置，共 30 组与“临时全唤醒”的截图像素比较：正文区域一致；仅右下角自身持续动画的小控件存在差异（静止状态下连续两帧也会变） |
| 相对旧版 | 旧策略真实流式翻页曾出现 168–386 ms Long Task；加入块级休眠与失效防火墙后，60 Hz 合成流式翻页从约 12 fps 恢复到 60 fps |

以上为隔离环境中的测量，具体耗时因机器、会话和插件组合而异。最初版在完整桌面插件集下验证；`0.1.1` 的性能调优主要在仅保留 DSH 核心、`dsh-smooth-stream`、`dsh-claude-slider` 与本插件的精简沙盒中完成。

> 适用范围：旧历史/离屏内容仍会参与布局或造成全局重算时收益最大。当前可见回复的 KaTeX 首次排版与平滑插件自身的 JavaScript 解析成本仍存在；防火墙只处理当前不匹配的 `:has()` 规则，不改变当前活动的布局规则。

## 安装

要求 DSH Desktop 基于 Chromium，并具有 `IntersectionObserver`、`ResizeObserver`、`content-visibility`。已在 **DSH Desktop 0.3.0-rc.4** 实际验证。

从 GitHub 安装到 desktop profile：

```sh
dsh plugin --profile desktop add github:Autumnfieldmaple/dsh-long-chat-lite
```

也可以使用 `--profile web`。如需离线安装，在本仓库根目录执行 `npm pack`，把生成的 `dsh-long-chat-lite-0.1.1.tgz` 作为本地包安装即可。安装或更新后需要**完全退出并重新打开 DSH 桌面端**；当前运行的宿主不会热加载新插件。

暂未发布到 npm。安装后默认启用，不需要额外配置。

卸载：

```sh
dsh plugin --profile desktop remove dsh-long-chat-lite
```

重启后生效。插件不改写历史消息，卸载后不需要清理会话或修复数据。

## 配置

插件没有新增设置页或按钮，不占用其他插件的 UI。修改 profile 的 `cordis.patch.yml` 顶层同 id 配置即可：

```yaml
- id: dsh-long-chat-lite
  config:
    enabled: true              # 总开关；false 时完全不启用
    wakeMarginPx: 800          # 行级提前唤醒距离；0..5000（块级最多 300）
    quietMs: 700               # 非当前回合的行尺寸稳定多久才休眠；0..10000
    cssInvalidationGate: true  # 仅停用当前不匹配的 :has() 规则；false = 完全不改 CSSOM
    debug: false               # 仅在控制台输出少量调试日志
```

改变配置后重启 DSH。插件自带的默认值在 [`cordis.patch.yml`](cordis.patch.yml)。若只需要纯 DOM 休眠、不希望涉及任何样式规则，可把 `cssInvalidationGate` 设为 `false`。

## 与其他插件协作

插件只读取 DSH 核心消息行长期存在的标记：`data-chat-flow-key`、`data-chat-turn`、真实滚动容器，以及原生 Markdown 根元素的 CSS Module 末尾类名 `_markdown`。

- **不替换 slot、React 组件或 Markdown/KaTeX 渲染器**。
- **不引用第三方插件类名/状态**：不依赖 `dsh-smooth-stream`、`dsh-claude-slider` 等内部实现。
- **样式隔离是有边界的**：只临时改写当前不匹配 DOM 且不含 `:hover/:focus/:active/:checked` 等动态伪类的 `:has()` 规则；这些规则此刻本来就不应用，因此不改变当前外观。指针操作、快捷键、窗口大小变化、新行挂载与卸载会触发恢复/重评估。`cssInvalidationGate: false` 可完全禁用此层。
- **当前环境已验证**：`0.1.0` 在完整桌面插件集下做过真实流式回归；`0.1.1` 在精简核心 + 平滑/滑块插件环境完成了 30 场景性能矩阵与几何/视觉检查。更多第三方组件组合仍建议先在隔离环境验证。
- **可安全退化**：找不到核心消息行、Markdown 根或所需能力时自动少优化或不生效；DSH 未来若重写插件 API/行标记，需要重新做兼容回归。

## 工作原理

```text
外层消息行（超过 1200 px 且活跃）
  ├─ IntersectionObserver（800 px）→ 离开后 content-visibility:auto + 实测行高
  └─ 内层直接 Markdown 块
       ├─ ResizeObserver 记录真实渲染高度
       ├─ IntersectionObserver（≤300 px）→ 进入缓冲先唤醒
       └─ 远离视口 → content-visibility:hidden + 实测块高

外层行休眠时保留内层块的休眠状态；滚回时只唤醒可见/近处块。
```

CSS 失效防火墙按需扫描 `document.styleSheets` 与 `adoptedStyleSheets` 的 CSSStyleRule（含嵌套规则）：把当前 `querySelector` 零匹配的 `:has()` 选择器暂存并改写到命名空间 sentinel；活动交互前或开始匹配时还原。启动阶段与用户操作会触发重扫，不随每次滚动/每个流式分块扫描，避免引入新的长任务。

几条关键约束：

1. **先测量再休眠**：新行/块先正常布局，经 ResizeObserver 获得真实尺寸后才可休眠。
2. **真实高度占位**：占位值保留微像素精度，不用固定估值伪造稳定滚动条；有独立滚动盒模型的 `DIV` 表格/代码包装器不参与块级包含。
3. **真实滚动容器作 root**：行级 800 px、块级最多 300 px 的 `rootMargin` 才不会被 composer 裁剪。
4. **宽度/字体变化重建**：常驻宽度探针与只识别真实排版变量的签名触发全量唤醒/重测，忽略颜色主题与 `--dcs-*` 等噪声。
5. **失败关闭**：能力缺失或初始化异常不向宿主抛错；CSSOM 修改失败也保持原规则。

## 兼容性与排查

- **平台**：基于 Chromium 的 DSH Desktop/Web；Safari/Firefox 缺少所需能力时自动停用。
- **DSH**：目标内核 `0.3.0-rc.4`。未来若插件加载 API、消息行标记或 Markdown 结构改变，可能停止优化或加载。
- **性能边界**：不减少模型上下文 token，不改变历史分页、服务端处理或模型生成速度；活动可见内容的首次 KaTeX 排版仍由 DSH 决定。
- **如何确认已启用**：重启后在开发者控制台执行：

  ```js
  window.__dshLongChatLite?.getSnapshot()
  ```

  可看到 `active / tracked / dormant / managedBlocks / dormantBlocks / gatedCssRules / widthPx` 等字段；`.refresh()` 请求重新扫描，`version` 应为 `0.1.1`。若对象不存在，确认插件已安装并已重启，再检查 DSH 版本兼容性。

## 开发与测试

```sh
node --test tests/unit.test.mjs
```

10 项单元测试覆盖配置/夹取、宿主和客户端一致性、纯数据启动脚本、微像素高度、排版签名、行/块样式作用域、动态伪类保护、嵌套行跳过，以及零依赖/不 patch 原型/不引用第三方插件内部选择器的约束。

仓库结构：

```text
lib/index.js       宿主入口：验证配置，经 webServer.tapIndex 注入启动配置
lib/client.js      浏览器端独立 bundle（无 import/require）
cordis.patch.yml   bundle 默认条目和默认配置
tests/              Node 内置测试运行器的单元测试
```

真实浏览器回归在隔离 DSH 沙盒完成，覆盖：完整历史加载、行 + 块休眠高度不变量、多尺寸多轨迹性能矩阵、贴底输出、公式旧消息恢复、字号/宽度变化重建、CSS 门控恢复、真实流式（0.1.0）、`enabled: false` 无操作及卸载清理。欢迎在 Issue 中附 DSH 版本、其他插件列表和最小复现。

## 参与贡献

欢迎提交 Issue 和 Pull Request。复现步骤、开发约束与测试要求见 [CONTRIBUTING.md](CONTRIBUTING.md)；安全敏感问题请按 [SECURITY.md](SECURITY.md) 私下报告，不要在公开 Issue 中附带凭据或私密会话内容。版本变化记录在 [CHANGELOG.md](CHANGELOG.md)。

## 许可证

[MIT](LICENSE) © 2026 dsh-long-chat-lite contributors
