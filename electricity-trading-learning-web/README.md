# Power Trading Learning Web（电力交易与工业时序优化渐进式学习平台）

面向工业过程控制、时序机器学习与电力市场工程落地的**全栈互动式自学平台**。界面延续暖纸赤陶编辑风格（同时原生通过亮/暗双主题 **WCAG AA $\ge 5.2:1$** 无障碍对比度验收），全站以虚构主角**「江淮水泥（110 kV 二级工商业用户）」及其代理售电公司**一以贯之，包含：

- **五大阶段 · 14 章四层渐进式主干教程**（`public/chapters/01-*.md` ～ `14-*.md`）：每章按“3 分钟直觉速通卡 → 过程控制 ↔ 电力交易同构锚点 → 互动沙盘推演 → 可折叠硬核数学深潜”组织，侧边栏 14 章平铺直达零隐藏。
- **5 组逐模块精读指南**（覆盖第 02、04、05、08/09、10 章，带交互框架图切换与闭环检查题）。
- **10 个动态 SVG + KaTeX 交互实验沙盘**：单区报价阶梯（`bid-stack`）、两区精确 LP 阻塞出清（`clearing`）、中长期 24h 曲线分解与 50%/80%–120% 双红线（`curve-decomp`）、三段式结算与差价合约等价（`settlement`）、四时钟 `as-of` 防泄漏（`asof`）、Pinball 与协方差拆解（`pinball`）、CVaR 双切换点与超额偏差回收（`cvar`）、水泥粉磨排产 MILP（`mill`）、储能效率与 VPP 连续履约（`storage`）、二项覆盖预警与统一 PSI 分诊（`drift`）。
- **16 篇深度专题导读**（`public/knowledge/*.md`，每篇均含完整数学推导、工程踩坑清单与可运行代码片段）。
- **23 张双主题图解资产**：9 张轻量 `.webp` 暖纸概念插画（总计 `918 KB`，较旧 PNG 减重 `84.8%`）+ 14 张纯 CSS 变量驱动的确定性代码 SVG 教学结构图。
- **双层可运行 Python 实战工坊**（严格遵循 `uv` 与 `ruff` 规范）：
  1. 零依赖标准库对账尺 `public/downloads/power_market_lab.py`；
  2. 基于 **`SciPy HiGHS`** 的 90 天四步工业级预测 → 200 条联合情景 → 24h 随机 CVaR + 粉磨储能 MILP 工程包 `public/downloads/industrial_trading_pipeline/`（及打包下载件 `industrial_trading_pipeline.zip`）。

## 快速启动

需要 **Node.js 24.15+（推荐）、22.22.2+ 或 26+** 与 npm；Python 核验推荐安装 **[uv](https://docs.astral.sh/uv/)** 与 **[ruff](https://docs.astral.sh/ruff/)**；一键命令支持 [just](https://github.com/casey/just)。

```bash
cd electricity-trading-learning-web
just dev
```

未安装 `just` 时可直接运行：

```bash
npm run setup
npm run dev
```

默认开发地址为 `http://127.0.0.1:5173/`（端口占用时自动顺延）。

## 常用命令

| 目的 | just 命令 | npm / uv 命令 |
| --- | --- | --- |
| 启动开发服务 | `just dev` | `npm run dev` |
| 安装/校验前端依赖 | `just setup` | `npm run setup` |
| 静态类型检查 | `just typecheck` | `npm run typecheck` |
| 全量自动化门禁测试（含 200 组 LP 对偶、WCAG 对比度、内容完整性与双层 Python） | `just test` | `npm test` |
| 完整工程验收（测试 + 类型 + 生产构建） | `just check` | `npm run check` |
| 同步 16 篇导读与 14 章清单 | `just manifest` | `npm run content:sync` |
| 运行第 12 章双层 Python 实战工坊 + `ruff` 检查 | `just lab-py` | `uv run python public/downloads/power_market_lab.py` |
| 构建并预览生产包 | `just preview` | `npm run build && npm run preview` |

## 证据边界说明

- **教学模拟**：江淮水泥虚构工厂、中长期 216 MWh 分解、四小时账单（13,710 元）、CVaR、粉磨移峰与储能算例仅用于验证公式与约束闭环，不代表真实客户账单或可套利承诺。
- **规则核对**：全国政策（20 号令、136 号文、357 号文、1656 号文等）与安徽 2027 年实施方案（皖能源电力〔2026〕52 号）及 2026 年 12 月官方 110 kV 代理购电表均附已核验原文出处，实盘落地须按生效日期读取版本化配置。
- **公开观测价格**：第 04 章 NYISO CAPITL（PTID 61757）价格为 `2026-12-15` 美东标准时间（EST, UTC−5）官方公布日前/实时 LBMP（美元/MWh），电量仍为教学合成值。
- **图片分工**：9 张 `.webp` 概念插画由 ImageGen 生成，仅传达业务场景直觉，不含精确公式与数字；14 张精确拓扑、曲线分解、三段现金流、四时钟、张量切分、联合分布、笛卡尔 CVaR 前沿、双耦合排产、七层风控、五表血缘与 Python 架构图均由代码 SVG 确定性绘制。

详见 [docs/optimization-plan.md](docs/optimization-plan.md)、[docs/assets.md](docs/assets.md)、[docs/evidence-boundaries.md](docs/evidence-boundaries.md)、[docs/lab-spec.md](docs/lab-spec.md) 与 [docs/verification.md](docs/verification.md)。
