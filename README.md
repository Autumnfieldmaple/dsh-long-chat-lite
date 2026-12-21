# dsh-long-chat-lite

给 **DeepSeek Harness（DSH）桌面端**用的保守型长会话减负插件。它只让**已经真实测量过高度、远离视口且不在最新两个回合**的旧消息行暂停浏览器的样式/布局工作；可见内容、当前回合和刚结束的回合始终按原样渲染。

零运行时依赖，不需要构建。已在 DSH Desktop `0.3.0-rc.4`、同时启用 `dsh-smooth-stream` 等现有桌面插件的环境中验证。

## 为什么需要它

在一个实际的长课程会话里，完整加载历史后约有 1,738 个消息行、6.3 万个 DOM 元素、364 个 KaTeX 公式，滚高约 10 万像素。DSH 设置页的一条原生 `:has()` CSS 规则会让输入一个字符时整段历史一起重算样式；实测原生首字输入有 477–580 ms 的卡顿。KaTeX 又把 DOM 放大约一倍，`dsh-smooth-stream` 的逐帧提交会反复触发这类工作。

本插件不尝试替换内核设置页，也不改 KaTeX/Markdown 渲染器。它缩小每次样式重算的工作集。

## 开启后的实测

以下为隔离的 DSH Web 内核 + Chrome Trace/Performance 测量；数字是相对证据，不是所有机器的绝对耗时。

| 检查 | 结果 |
| --- | --- |
| 完整历史休眠前后高度 | 开启休眠 **99,059 px**；同任务临时唤醒全部行 **99,059 px**；恢复后不变 |
| 滚到顶、中间、底部、回顶部 | 每次滚高保持 99,059 px，目标滚动位置漂移 0；所有休眠行都在滚动容器 800 px 缓冲外 |
| 完整历史首字输入 | 原生基线约 477–580 ms；插件开启后 60–63 ms（3 次测量） |
| 休眠行分布 | 1,738 个总行中，插件只标记 425 个已测顶层旧行；嵌套过程行不重复标记，最新两个回合为 0 标记 |
| 公式行恢复 | 最大休眠公式行（26 个 KaTeX、2,814 个元素）滚入缓冲后自动唤醒，公式显示完整；见回归结果 |
| 字号 15 → 19 px | 自动唤醒所有已跟踪行重测，滚高 119,334 px；临时唤醒比较为 119,335 px（1 px 总高舍入差）；恢复 15 px 后回到 99,059 px |
| 视口宽 1,408 → 1,000 px | 休眠缓存自动重建；休眠时滚高 100,460 px，与同任务唤醒比较一致；恢复后 99,059 px |
| 真实流式生成 | 约 6.9 秒、20 个行内公式；仅第 7 轮及更早休眠，第 8/9 轮未休眠。rAF 间隔中位 5 ms、p95 5.1 ms、p99 5.5 ms、最长 105 ms；无 Long Task 上报 |
| `enabled: false` | 不插入样式、不创建全局 API、没有任何休眠属性；输入框和 111 条历史行保持正常 |

注意：这主要解决**旧历史导致的交互/样式重算退化**。当前可见回复的 KaTeX 首次排版、`dsh-smooth-stream` 自己对最新回复的逐帧提交仍然存在；插件不会改它们，也不会暂停正在输出的内容来伪造流畅度。

## 隔离与安全设计

- **不替换任何 slot 或 React 组件。** 不接管助手/工具/公式渲染，不抢 `conversation.chat.*`，因此不会被 `dsh-smooth-stream` 的 takeover 顶掉，也不会顶掉它。
- **不依赖第三方插件。** 不引用 `dsh-smooth-stream`、`dsh-claude-slider` 等的类名、内部状态或导出。只读 DSH 核心消息行长期存在的 `data-chat-flow-key`、`data-chat-turn` 以及真实滚动容器。
- **不 patch 原型、不注入/触发事件、不改 WebSocket/React/store。** 只使用一个独立样式表、一个 IntersectionObserver、一个 ResizeObserver 和两个轻量 DOM 观察器。
- **只改远离视口的顶层旧行。** 给它加 `data-dsh-long-chat-lite="sleep"` 和本插件自己的 CSS 变量 `--dsh-long-chat-lite-height:<实测 px>`；嵌套行随外层休眠，不单独标记。
- **高度不是猜的。** 新行先正常参与布局，ResizeObserver 测得真实 border-box 高度；稳定 `quietMs` 后，只有仍在视口缓冲外且不属于最新两个回合的行才休眠。占位值始终是上一次真实高度。
- **提前唤醒。** IntersectionObserver 以真实滚动容器为 root，向外扩 `wakeMarginPx`，回到缓冲区的行先恢复普通 CSS；浏览器自身对 `content-visibility:auto` 的处理还提供第二层可见性保护。
- **尺寸/字体失配时重建缓存。** 宽度变化由常驻宽度探针发现；DSH 的真实字号/字体变量变化由 `body` 样式比较发现。只响应 `--dsh-*` 字号/字体、`font-size` 等声明，忽略其他插件的无关变量（例如 `--dcs-*`）和颜色主题噪声。随后全部唤醒、测一次自然高度、再只休眠远离视口的行。
- **失败关闭。** 浏览器缺少 `content-visibility`、`IntersectionObserver`、`ResizeObserver` 时不启用；初始化/回调异常不会抛到 DSH；没有核心标记时自然成为 no-op。关闭配置时不注入任何东西。
- **可完整卸载。** 插件释放时会断开所有 observer/listener/timer，移除自己设置的所有属性、变量和样式；不留下全局 API。

## 配置

宿主读取 profile 条目的 `config`，验证后以纯数据注入客户端：

```yaml
- id: dsh-long-chat-lite
  config:
    enabled: true          # 总开关；false 完全不启用
    wakeMarginPx: 800      # 提前唤醒距离；0..5000，默认 800
    quietMs: 700           # 尺寸最后变化后等待多久才允许休眠；0..10000，默认 700
    debug: false           # 只在控制台输出少数调试信息
```

默认值在插件自己的 `cordis.patch.yml`。要关闭可在 `~/.dsh/profiles/<profile>/cordis.patch.yml` 顶层追加同 id 的 config 覆盖，然后重载/重启 DSH。该插件没有新增设置页/按钮，因此不会占用其他插件的 UI 槽位。

## 安装与卸载

从 GitHub 安装到桌面端 profile：

```sh
dsh plugin --profile desktop add github:Autumnfieldmaple/dsh-long-chat-lite
```

也可以改用 `web` profile，或从 GitHub Release 下载 `dsh-long-chat-lite-0.1.0.tgz` 后安装本地包。安装/更新后需要重启 DSH 桌面端或对应的宿主进程。

卸载：`dsh plugin --profile desktop remove dsh-long-chat-lite`，重启即可。所有运行时效果都随客户端 plugin 卸载消失，不需要清理历史数据。

诊断（仅供测试/排查）：控制台执行 `window.__dshLongChatLite.getSnapshot()` 可看到 `tracked / measured / dormant / paused / maxTurn / widthPx`；`.refresh()` 请求一次重扫。该对象为只读观测接口，不控制其他插件。

## 测试

```sh
node --test tests/unit.test.mjs
```

单元测试覆盖配置夹取/默认值、宿主与客户端配置一致性、纯数据启动脚本、px 舍入、字体签名只识别真实排版变化、CSS 只作用于自己的休眠标记、嵌套行不重复跟踪、零依赖/不 patch 原型/不引用第三方插件类名。真实浏览器回归另外在隔离 DSH 沙盒中验证了完整历史、滚动、公式恢复、字号/宽度变更、真实流式生成和关闭开关。

## 边界

- 主要目标是基于 Chromium 的 DSH Desktop/Web；Safari/Firefox 缺所需 CSS 或行为不同时自动停用。
- 不改变服务端上下文占用、历史页加载数量或模型输出速度。
- 不替换原生 CSS，因此 DSH 内核 `:has()` 的过宽失效仍然存在，只是可见/活动节点显著减少；彻底修复仍需上游收窄该规则。
- 当前回合的 KaTeX 最终化和第三方平滑插件的逐帧提交保持原样；如果可见的当前消息本身已经达到数百毫秒开销，需要内核/对应插件自己优化，不应靠隐藏正在输出的内容掩盖。
