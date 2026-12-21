# dsh-long-chat-lite

> 给 DeepSeek Harness 的长会话减负：让远离视口的旧消息“休眠”，把流畅留给正在看的对话。

[![License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![DSH Desktop](https://img.shields.io/badge/DSH%20Desktop-0.3.0--rc.4%20tested-blue.svg)](https://github.com/Autumnfieldmaple/dsh-long-chat-lite)
[![Version](https://img.shields.io/badge/version-0.1.0-orange.svg)](package.json)
[![CI](https://github.com/Autumnfieldmaple/dsh-long-chat-lite/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Autumnfieldmaple/dsh-long-chat-lite/actions/workflows/ci.yml)

> [!IMPORTANT]
> **AI 生成声明**：初始 `v0.1.0` 的代码、文档、测试、Git 提交与 GitHub 发布操作，全部由 **DeepSeek Harness（DSH）会话中的 AI 助手生成并执行**；人类维护者提供需求、目标与发布授权。项目按 MIT “现状”提供，不附带安全性或适用性担保。欢迎人类开发者审查代码、提交 Issue 与 PR；后续人工贡献以对应提交记录和贡献者说明为准。

`dsh-long-chat-lite` 是一个零运行时依赖、无需构建的 DSH 桌面端插件。长会话加载了大量历史、公式和工具卡片后，它会暂停**远离视口、已测量高度、且不属于最新两个回合**的旧消息行的浏览器样式与布局工作；可见消息、正在流式生成的回复和刚结束的回合始终按原样渲染。

- 不接管聊天渲染，不替换公式/工具/思考块。
- 不改其他插件，也不依赖其他插件的内部实现。
- 默认启用，但可以在 profile 配置中一键关闭；失败时自动停用优化，不抛错到宿主 UI。

## 亮点

- **离屏休眠**：用 `content-visibility: auto` 让旧消息跳过高成本的样式计算和布局；不是删除历史，也不是裁剪上下文。
- **实测高度缓存**：占位高度来自该消息上一次真实布局，不拍脑袋估值；休眠前后滚动条总高度与滚动位置保持一致。
- **提前唤醒**：以真实滚动容器为观察根，在约 800 px 外先恢复普通 CSS；滚回旧内容前还有浏览器原生可见性保护兜底。
- **保护当前内容**：最新两轮不参与休眠，避免打断当前输出、平滑流式渲染、折叠过程或工具状态。
- **尺寸变化自适应**：字号/字体变量或消息宽度改变时，全部唤醒、重新测量，再只休眠屏幕外的旧行。
- **插件隔离**：不抢占任何 slot、不 patch JavaScript 原型、不改 React/store；使用独立命名空间，卸载时清理自己的全部痕迹。
- **零依赖**：客户端 bundle 不导入 React、第三方库或其他插件；只有宿主侧的一个启动配置桥。

## 效果

在一个真实的长课程会话中完整加载历史后：约 **1,738 个消息行、6.3 万个 DOM 元素、364 个 KaTeX 公式**，滚高约 10 万像素。DSH 内核的 `:has()` 样式规则会让输入一个字符触发整段历史的样式重算。

| 实测项目 | 结果 |
| --- | --- |
| 完整历史首字输入延迟 | 原生约 **477–580 ms** → 启用插件后 **60–63 ms** |
| 休眠前后滚高 | 同为 **99,059 px**；临时唤醒全部行、恢复休眠后都不变 |
| 顶/中/底往返滚动 | 滚高不变，目标滚动位置漂移 **0**，800 px 缓冲内的休眠行 **0** |
| 休眠范围 | 1,738 行中只标记已测顶层旧行中的 **425 行**；嵌套行不重复标记，最新两个回合无标记 |
| 公式旧消息恢复 | 含 26 个 KaTeX、2,814 个 DOM 节点的休眠消息滚入后完整唤醒并正常排版 |
| 字号变化 | 15→19 px 自动重测；恢复字号后滚高回到 99,059 px |
| 宽度变化 | 1,408→1,000 px 自动重建高度缓存；恢复后滚高回到 99,059 px |
| 真实流式生成 | 约 6.9 秒、20 个行内公式；仅第 7 轮及更早休眠，第 8/9 轮未休眠 |

流式生成期间 Chromium rAF 间隔中位 5 ms、p95 5.1 ms、p99 5.5 ms，未记录到 Long Task。以上为隔离 DSH 沙盒中的相对测量，具体耗时因机器和会话内容而异。

> 主要收益是旧历史造成的输入、重算与滚动退化。当前可见回复的 KaTeX 首次排版、`dsh-smooth-stream` 对最新回复的逐帧提交仍保持原样；本插件不靠隐藏正在输出的内容来制造“流畅”。

## 安装

要求 DSH Desktop 基于 Chromium，并具有 `IntersectionObserver`、`ResizeObserver`、`content-visibility`。已在 **DSH Desktop 0.3.0-rc.4** 实际验证。

从 GitHub 安装到 desktop profile：

```sh
dsh plugin --profile desktop add github:Autumnfieldmaple/dsh-long-chat-lite
```

也可以使用 `--profile web`。如需离线安装，在本仓库根目录执行 `npm pack`，把生成的 `dsh-long-chat-lite-0.1.0.tgz` 作为本地包安装即可。安装或更新后需要**完全退出并重新打开 DSH 桌面端**；当前运行的宿主不会热加载新插件。

暂未发布到 npm。安装后默认启用，不需要额外配置；如果刚安装还没重启，先重启一次再说。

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
    enabled: true          # 总开关；false 时完全不启用，不注入任何样式或全局对象
    wakeMarginPx: 800      # 提前唤醒距离；0..5000
    quietMs: 700           # 行尺寸最后变化后，稳定多久才允许休眠；0..10000
    debug: false           # 仅在控制台输出少量调试日志
```

改变配置后重启 DSH。插件自带的默认值在 [`cordis.patch.yml`](cordis.patch.yml)。

## 与其他插件协作

插件只读取 DSH 核心消息行长期存在的标记：`data-chat-flow-key`、`data-chat-turn`，以及真实的滚动容器。

- **不替换 slot、React 组件或 Markdown/KaTeX 渲染器**：不会与助手/工具/公式渲染器或流式插件抢入口。
- **不引用第三方插件类名或状态**：不依赖 `dsh-smooth-stream`、`dsh-claude-slider` 等内部实现；它们更新后无需跟着改选择器。
- **当前环境已验证**：在同时启用 `dsh-smooth-stream`、`dsh-claude-slider`、`dsh-whale-widget` 等现有桌面插件的环境中，完成过长历史滚动、字号/宽度、公式恢复与真实流式回归。
- **可安全退化**：其他插件改了 DOM 体验、或未来 DSH 改了加载方式时，本插件可能少优化甚至不生效，但不会修改其他插件的数据与组件。
- **更新提示**：DSH 小版本升级通常无需改动；若升级重写了插件 API、消息行标记或滚动结构，建议重新验证兼容性。插件代码在 `~/.dsh/profiles/` 中，不在应用安装目录；即使需要重装，删除/安装只涉及插件目录和 profile 清单。

## 工作原理

```text
旧消息行（远离视口、非当前回合）
    │
    ├─ IntersectionObserver ─── 滚到 800 px 缓冲内 → 唤醒，恢复正常 CSS
    │
    ├─ ResizeObserver ───────── 活跃时记录真实高度
    │
    └─ 稳定 quietMs 且仍在缓冲外
           ↓
       content-visibility: auto
       contain-intrinsic-size: auto <上次实测高度>
           ↓
       离线内容跳过样式/布局；DOM 与可访问性保留
```

几条关键约束：

1. **新行先正常测量**，ResizeObserver 得到真实 border-box 高度后，才允许进入休眠。
2. **休眠占位用真实高度**，并处于本插件自己的 `--dsh-long-chat-lite-height` 属性中，不靠固定猜测值维持滚动条。
3. **真实滚动容器作 root**，`rootMargin` 才能越过 composer 的裁剪提供提前唤醒距离。
4. **宽度探针常驻**；`body` 仅对真实排版变量（`--dsh-*` 字号/字体、`font-size` 等）响应，忽略颜色主题和 `--dcs-*` 等无关变量噪声。
5. **失败关闭**：能力缺失、初始化异常或找不到核心消息行时自动停用，不把错误抛到宿主页面。

运行时只新增一个 `<style>`、一个命名空间属性 `data-dsh-long-chat-lite="sleep"`、该行上的高度 CSS 变量，以及一个只读观测对象。释放时全部移除。

## 兼容性与排查

- **平台**：基于 Chromium 的 DSH Desktop/Web；Safari/Firefox 缺少所需能力时自动停用。
- **DSH**：目标内核 `0.3.0-rc.4`。未来若核心消息行标记/插件加载 API 改变，可能停止工作或加载；请以对应版本的 README/Release 说明为准。
- **性能边界**：不减少发给模型的上下文 token，不改变历史分页数量、服务端处理速度或模型输出速度。
- **当前可见消息很卡怎么办**：若当前回复本身含大量公式，可见消息的 KaTeX 首次排版和逐帧提交仍有成本；插件只处理远离视口的旧行。上游 DSH 的 `:has()` 过宽样式失效仍存在，彻底修复需要收窄内核 CSS。
- **如何确认已启用**（仅供排查）：重启后在开发者控制台执行：

  ```js
  window.__dshLongChatLite?.getSnapshot()
  ```

  正常会看到 `active: true`、`enabled: true`、`tracked > 0`、`dormant >= 0` 等字段；`.refresh()` 可请求重新扫描。若对象不存在，先确认插件已安装且已重启，再检查 DSH 版本兼容性。

## 开发与测试

```sh
node --test tests/unit.test.mjs
```

9 项单元测试覆盖默认配置/夹取、宿主和客户端一致性、纯数据启动脚本、高度舍入、只识别真实排版变化、样式作用域、嵌套行跳过，以及零依赖/不 patch 原型/不引用第三方插件内部选择的约束。

仓库结构：

```text
lib/index.js       宿主入口：验证配置，经 webServer.tapIndex 注入启动配置
lib/client.js      浏览器端独立 bundle（无 import/require）
cordis.patch.yml   bundle 默认条目和默认配置
tests/              Node 内置测试运行器的单元测试
```

真实浏览器回归另外在隔离 DSH 沙盒中完成，覆盖：完整历史加载、休眠高度不变量、顶/中/底往返滚动、公式旧消息恢复、字号和宽度变化重建、真实流式生成、`enabled: false` 无操作，以及卸载清理。欢迎在 Issue 中附 DSH 版本、其他插件列表和最小复现。

## 参与贡献

欢迎提交 Issue 和 Pull Request。复现步骤、开发约束与测试要求见 [CONTRIBUTING.md](CONTRIBUTING.md)；安全敏感问题请按 [SECURITY.md](SECURITY.md) 私下报告，不要在公开 Issue 中附带凭据或私密会话内容。版本变化记录在 [CHANGELOG.md](CHANGELOG.md)。

## 许可证

[MIT](LICENSE) © 2026 dsh-long-chat-lite contributors
