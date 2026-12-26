# 江淮水泥 24h 预测 → 联合情景 → CVaR + 粉磨储能 MILP 全栈实战工程包

本工程包对应教程 **《第 12 章：Python 全栈实战工坊》** 第 2 层实战代码，严格遵循现代 Python **`uv`** 环境管理与 **`ruff`** 静态质量规范，仅依赖 `numpy` 与 `scipy`（内置高性能 C++ **HiGHS** 线性/混合整数规划求解器）即可开箱跑通全部四步闭环。

## 快速运行（推荐 `uv`）

```bash
# 1. 一键安装依赖并运行四步端到端流水线 + A/B/C/D 归因与三张验收成绩单
uv run python run_all.py

# 2. 运行 ruff 代码规范与静态检查
uvx ruff check .

# 3. （可选）在具备 PyTorch 环境的机器上启用真实 Chronos-2 零样本适配器
uv add --optional tsfm chronos-forecasting torch
uv run python run_all.py --enable-chronos2
```

## 四步模块结构与章节映射

1. **`step1_asof_dataset.py`（第 05 章 · 四时钟数据合同与变形防泄漏测试）**
   生成江淮水泥连续 90 天（2,160 小时）带双批次 NWP 气象发布、随机网络入库延迟 `available_at`、午间光伏出力、刚性窑负荷与日前/实时电价的只追加日志库。自动执行**双向变形防泄漏断言**：将 `available_at > 09:30` 的晚到气象预报人为篡改 `+999.0 ℃`，验证 `09:30` 决策快照矩阵范数差严格等于 `0.0`。
2. **`step2_forecast_benchmark.py`（第 06 章 · 同快照公平基准擂台）**
   在同一批滚动测试日（最后 20 天 = 480 小时）的严格 `as-of` 快照上同台评测：
   - `G0` 季节朴素基线（Seasonal Naive）；
   - `G1` **L1-LEAR**（使用 `scipy.optimize.linprog` 精确求解带 L1 稀疏正则的分时自回归外生模型）；
   - `G1-Q` **Pinball 分位数线性规划回归**（直接求解 $\tau \in \{0.10, 0.50, 0.90\}$ 非对称弹球损失 LP）；
   - `G3` `predict_chronos2_asof()` 标准张量契约适配器（支持可选挂载 `chronos-forecasting`）。
3. **`step3_joint_scenarios.py`（第 07 章 · 48 维配对残差块联合情景生成）**
   从历史验证期按目标日 `as-of` 气温分型抽取整日 48 维配对残差块（24h 刚性负荷残差 + 24h 实时减日前价差残差），生成 $S = 200$ 条联合情景轨迹，计算精确离散 **CRPS**、80% 经验覆盖率以及晚高峰负荷—价差协方差保真度（对比独立洗牌破坏协方差的反例）。
4. **`step4_cvar_flex_milp.py`（第 08、09、11 章 · HiGHS 随机 CVaR + 粉磨储能联合 MILP 与 A/B/C/D 归因）**
   调用 `scipy.optimize.milp` 一次性联合求解 24h 日前申报量 $\mathbf{Q}_{\text{DA}}$、球磨机二元启停 $\mathbf{x}$/冷启动 $\mathbf{u}$（含 $[0, 160]\text{ t}$ 料仓状态方程与日交货任务）、厂区储能充放电与二元互斥锁，以及 $S = 200$ 条情景的 Rockafellar–Uryasev CVaR 尾部超额变量 $\mathbf{z}$（含 $\pm 15\%$ 超额偏差收益回收铰链惩罚），最终打印 **A/B/C/D 四象限单变量归因表**与**预测/概率/决策三张独立成绩单**。
