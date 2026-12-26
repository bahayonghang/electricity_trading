# Power Trading Learning Web

电力交易与工业时序大模型案例式学习网站。界面设计、暖纸赤陶色调、侧栏滚动保持、动态演示播放器及无进度轻量模式对齐参考项目 `Thesis-learning-web`；内容独立整理自自学手册，覆盖全部 **12 个课程单元、4 组逐模块精读指南、8 个可动画复算实验、16 篇深度导读、13 张图解（5 张概念插画 + 8 张确定性 SVG 结构图）** 以及零依赖 Python 核验脚本。

## 快速启动

需要 **Node.js 24.15+（推荐）、22.22.2+ 或 26+** 与 npm；一键命令需要 [just](https://github.com/casey/just)。

```bash
cd electricity-trading-learning-web
just dev
```

未安装 `just` 时可直接运行：

```bash
npm run setup
npm run dev
```

默认地址为 `http://127.0.0.1:5173/`（端口被占用或被 Windows 系统保留时自动切换）。

## 常用命令

| 目的 | just 命令 | npm 命令 |
| --- | --- | --- |
| 启动开发服务 | `just dev` | `npm run dev` |
| 安装/校验依赖 | `just setup` | `npm run setup` |
| 类型检查 | `just typecheck` | `npm run typecheck` |
| 自动化测试（含 Python 脚本对账） | `just test` | `npm test` |
| 完整验收（测试 + 类型 + 构建） | `just check` | `npm run check` |
| 同步 16 篇导读清单 | `just manifest` | `npm run content:sync` |
| 单独运行第 11 章 Python 脚本 | `just lab-py` | — |
| 构建并预览生产包 | `just preview` | `npm run build && npm run preview` |

## 证据边界说明

- **教学模拟**：江淮水泥虚构工厂、四小时账单（13,710 元）、CVaR、粉磨移峰与储能算例仅用于验证公式与约束，不代表真实账单或可套利结论。
- **规则核对**：全国与安徽 2027 年方案口径核对基线为 `2026-12-17`，实际业务以经营主体、生效日期与当期细则为准。
- **公开观测价格**：第 03 章 NYISO CAPITL（PTID 61757）价格为 `2026-12-15` 官方公布总 LBMP（美元），电量仍为合成值。
- **图片分工**：品牌图标与概念插画由内置 ImageGen 生成，不含精确公式与数字；出清拓扑、现金流、三时钟、张量、联合分布、CVaR 前沿、七层分层与五表关系均由代码 SVG 确定性绘制。

详见 [docs/assets.md](docs/assets.md)、[docs/evidence-boundaries.md](docs/evidence-boundaries.md) 与 [docs/lab-spec.md](docs/lab-spec.md)。
