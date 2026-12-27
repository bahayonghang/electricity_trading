# 电力交易自学课

从电表、供需平衡和成本出发，沿着一座虚构工厂的交易日走到预测、申报和复盘。首周无需编程。每个案例先选购电身份，再查可见信息、计量边界和适用合同。

- 入门 00A–C 学会读表、区分电网与资金流。01–04 分开核对直购、批零与电网代理三份账。
- 05–11 用时点数据、公平基准、概率情景、风险规划和设备约束做策略比较。
- 12–14 提供代码、两条学习日程、分步解答与先冻结后揭晓的毕业题。15–16 从行业统计到六项可重跑研究。
- 保留 10 个独立沙盘、23 张图解和 16 篇专题，另有 6 个章内练习。网页启动后由首页进入第一课。

[实验手册](public/downloads/industrial_trading_pipeline/README.md) · [计划与执行记录](docs/tutorial-plan.md) · [旧版推导审计](docs/derivation-audit.md) · [文献](docs/forecast-literature.md) · [验证范围](docs/verification.md)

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
| 同步 16 篇导读与 19 章清单 | `just manifest` | `npm run content:sync` |
| 运行第 12 章双层 Python 实战工坊 + `ruff` 检查 | `just lab-py` | `uv run python public/downloads/power_market_lab.py` |
| 构建并预览生产包 | `just preview` | `npm run build && npm run preview` |

## 维护内容

修改章节或专题后运行 `npm run content:sync`，检查清单和 `src/content.ts` 的路由。更新实验包后运行 `python scripts/package-course.py` 并以 `python scripts/package-course.py --check` 核对，再运行 `npm run check`。Node 测试会用本机 Python 或 uv 解析 NumPy 与 SciPy。不要把虚拟环境、模型权重和下载数据放在 public 目录中。

案例只验证给定假设。规则来源与仍待核对项见[证据范围](docs/evidence-boundaries.md)，数学与交互对应关系见[实验规范](docs/lab-spec.md)。
