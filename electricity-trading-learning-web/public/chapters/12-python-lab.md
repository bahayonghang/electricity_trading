---
id: python-lab
number: "12"
stage: "五、实战与通关"
title: "Python 全栈实战工坊：从零依赖对账尺到 24h 预测+MILP 流水线"
summary: "提供两级可运行 Python 工程代码：第 1 层零依赖标准库对账尺复算全书核心算例；第 2 层用 uv + ruff + SciPy HiGHS 跑通 90 天 as-of 预测、200 条联合情景与 24h CVaR+粉磨储能联合 MILP！"
---

<div class="intuition-card">
<span class="eyebrow">第 1 层 · 3 分钟直觉速通卡</span>
<h3>纸上公式全看懂了，真打开编辑器写工业级电力交易代码，第一步该建什么模块、用什么求解器？</h3>
<p>只跑百来行算术加减法不够应付工业落地，但一上来就堆几万行重型框架又会把核心公式淹没。因此本章为你准备了<strong>双层递进式 Python 实战工坊</strong>（全面遵循现代 Python <code>uv</code> 环境管理与 <code>ruff</code> 代码规范）：</p>
<ul>
  <li><strong>第 1 层：零依赖标准库对账尺（<code>power_market_lab.py</code>）</strong>：无需安装任何第三方包，带完整类型注解（Type Hints）与可导入纯函数，1 秒钟自动断言核对全书两区精确 LP、24h 中长期曲线分解、13,710 元账单、NYISO <code>Decimal</code> 精确十进制、CVaR 双切换点、粉磨排产与 <code>as-of</code> 变形测试。</li>
  <li><strong>第 2 层：工业级 24h 预测→联合情景→MILP 工程包（<code>industrial_trading_pipeline.zip</code>）</strong>：自带 <code>pyproject.toml</code>，一条 <code>uv run python run_all.py</code> 命令顺序跑通 90 天带入库延迟快照构造、Seasonal/LEAR/分位数回归预测、$S=200$ 条配对残差块联合情景生成，并调用 <strong><code>scipy.optimize.milp</code>（内置 C++ HiGHS 求解器）</strong> 联合解出 24h 日前申报量、水泥粉磨启停与储能充放电计划，最后直接打印 A/B/C/D 归因与三张成绩单！</li>
</ul>
</div>

<div data-embed-figure="python-pipeline-arch"></div>

## 12.1 环境与工具链规范：用 `uv` 与 `ruff` 跑通双层实验

推荐使用现代极速 Python 工具链 **`uv`**（零手动建虚拟环境烦恼，严格锁版本）与 **`ruff`**（毫秒级代码静态检查与格式化）：

```bash
# 1. 运行第 1 层零依赖标准库对账尺（支持 uv / python3 / Windows py -3）
uv run python power_market_lab.py

# 2. 解压并一键运行第 2 层工业级 24h 预测+MILP 全栈流水线
unzip industrial_trading_pipeline.zip -d industrial_trading_pipeline
cd industrial_trading_pipeline
uv run python run_all.py

# 3. 运行 ruff 静态规范与质量门禁检查
uvx ruff check .
```

## 12.2 第 1 层解剖：`power_market_lab.py` 八大核验模块与预期终端输出

运行 `power_market_lab.py` 后，终端会输出以下 **9 行精确对账结果**（自动化测试套件也会在每次构建时跨平台调用它，确保前端 TypeScript 与后端 Python 误差 $< 10^{-9}$）：

```text
Two-zone LP clearing (congested / reverse uncongested): (32000.0, 200.0, 450.0) (12000.0, 200.0, 200.0)
MLT 24h decomposition (total / ratio / penalty): 216.0 0.90 0.00
Four-hour settlement: 13710
Oracle/forecast A/forecast B: 13360 13660 13330
Risk: Q=9, mean=3557.50, CVaR95=5200.00, CVaR80=4425.00
Risk: Q=10, mean=3590.00, CVaR95=4600.00, CVaR80=4100.00
Risk: Q=11, mean=3622.50, CVaR95=4000.00, CVaR80=3800.00
Mill with start cost 80: (1200, (1, 0, 1, 0))
All checks passed.
```

### 源码阅读的四个工程细节亮点
1. **财务金额为什么在 NYISO 校验里用 `Decimal("36.95")` 而不是 `float`？**
   二进制浮点数里 `0.1 + 0.2 == 0.30000000000000004`。对账单逐分核对时，使用 `decimal.Decimal` 字符串初始化做十进制精确定点运算，能彻底杜绝“一亿度电累加出几分钱舍入尾差导致财务退单”的尴尬。
2. **两区出清为什么直接复用一维凸折线解析 LP + 右微扰导数？**
   `two_zone_lp_clearing()` 与前端 `src/lab-math.ts` 采用完全同构的精确数学核，既验证了默认正向阻塞 `(32000, 200, 450)`，又在断言中锁死了反向无阻塞 `B→A` 全网同价 `(12000, 200, 200)` 与 A 区弃光阻塞 `(18000, 0, 450)`。
3. **验证 $\alpha=0.80$ 下 `Q=10 MWh` 单独夺冠**：
   断言直接验证了在 `alpha=0.80, lambda=0.105` 时，`Q=10` 的目标值 `4020.50` 严格小于 `Q=9`（`4022.125`）和 `Q=11`（`4021.50`）。
4. **模块化可导入设计**：
   所有计算均封装为带完整类型注解的顶层纯函数，自测断言统一收拢在 `run_verification()` 与 `if __name__ == "__main__":` 入口下，方便你在自己的 Notebook 或回放工程里直接 `from power_market_lab import settlement, tail_mean, two_zone_lp_clearing`。

## 12.3 第 2 层解剖：`industrial_trading_pipeline` 四步全栈流水线（`SciPy HiGHS` 实战）

点击本页下方第二个下载按钮获取 `industrial_trading_pipeline.zip`，里面是一套结构极度清爽、没有任何黑盒包装的工业级四步代码（总计约 420 行纯干货 Python，仅依赖科学计算底座 `numpy` 与 `scipy >= 1.11` 内置的 `HiGHS` 线性/混合整数求解器，并预留 `chronos-forecasting` / `lightgbm` 扩展钩子）：

| 脚本文件 | 对应教程章节 | 核心算法与实现的硬核功能 |
| :--- | :---: | :--- |
| **`step1_asof_dataset.py`** | 第 05 章 | 生成江淮水泥 90 天（2,160 小时）带多版本发布与随机入库延迟的 `NWP 气象 + 光伏 + 负荷 + 日前/实时电价` 追加日志表；实现严格 `asof_snapshot(decision_at)`，并自动运行**双向变形防泄漏断言（篡改晚到预报 +999℃ 特征矩阵范数差严格为 0.0）** |
| **`step2_forecast_benchmark.py`** | 第 06 章 | 在完全相同的滚动 `as-of` 快照上同台评测：① **Seasonal Naive**；② **LEAR（基于 `scipy.optimize.linprog` 实现精确 L1 正则自回归）**；③ **Pinball 分位数线性规划回归（输出 `q10 / q50 / q90`）**；并附带 `Chronos-2` 零样本接入接口函数 |
| **`step3_joint_scenarios.py`** | 第 07 章 | 利用历史验证期**同气象分型 24h 配对残差块（Paired 24h Residual Blocks）**，围绕明日点预测生成 $S = 200$ 条保留日内自相关与“高温→高负荷+高实时电价”正协方差的 24h 联合轨迹，输出精确 CRPS、80% 覆盖率与协方差矩阵 |
| **`step4_cvar_flex_milp.py`** | 第 08、09、11 章 | **全书皇冠模块**！将 24h 中长期分解持仓 $H_t$、$S=200$ 条联合情景的 CVaR 辅助变量 $z_s$、水泥球磨机 24h 二元启停 $x_t$/启动 $u_t$/料仓 $[0, 160]\text{ t}$ 状态约束、储能双向效率 $\eta=0.9$ 与防同时充放二元互斥约束装入同一个 `scipy.optimize.milp` 矩阵，毫秒级求得全局最优解，并在终端输出 **A/B/C/D 四组单变量归因表与三张验收成绩单**！ |

### 核心代码切片：看 `step4_cvar_flex_milp.py` 如何把“排产 + 储能 + CVaR 报单”装进同一个 MILP

在 `SciPy HiGHS` 中，我们将所有决策变量拼成一维状态向量 $\mathbf{v}$：
- $\mathbf{Q}_{\text{DA}} \in \mathbb{R}^{24}$：次日 24 小时日前申报电量（第一阶段非预见性连续变量）；
- $\mathbf{x} \in \{0,1\}^{24},\; \mathbf{u} \in \{0,1\}^{24}$：球磨机 24 小时开机状态与冷启动标志（整数约束 `integrality=1`）；
- $\mathbf{p}_{\text{chg}}, \mathbf{p}_{\text{dis}} \in \mathbb{R}_+^{24},\; \mathbf{b}_{\text{chg}} \in \{0,1\}^{24}$：厂区储能充放电功率与防同时充放互斥二元标志；
- $\eta \in \mathbb{R},\; \mathbf{z} \in \mathbb{R}_+^{S}$：Rockafellar–Uryasev CVaR 阈值与 $S$ 个情景的尾部超额损失辅助变量。

这样一来，**“车间改了粉磨与储能计划后，全厂真实负荷曲线跟着同步改变”** 就在每个情景 $s$、每个小时 $t$ 变成了一条干净利落的线性耦合关系：

$$Q_{A,t}^{(s)}(\mathbf{x}, \mathbf{p}_{\text{chg}}, \mathbf{p}_{\text{dis}}) = L_{\text{rigid},t}^{(s)} + 2.0 x_t + p_{\text{chg},t} - p_{\text{dis},t}$$

把它直接代入情景总成本 $C_s \le \eta + z_s$ 的线性不等式行里，HiGHS 求解器在 **不到 50 毫秒**内就能同时算出最优排产 $\mathbf{x}^*$、最优储能充放 $(\mathbf{p}_{\text{chg}}^*, \mathbf{p}_{\text{dis}}^*)$ 和完全匹配的日前申报曲线 $\mathbf{Q}_{\text{DA}}^*$！

## 12.4 三道必做上机改参实验（学会“只改预期值、不删 `assert`”）

下载下方 `power_market_lab.py` 后，请亲手在本地做三次代码修改并运行验证（对应第 14 章练习 12）：

1. **上机任务 (a) —— 验证 `18:00` 实时价反转临界点**：将四小时账单第 3 行 `18:00` 的实时电价从 `700` 改为 `300`，手动算出新的原计划账单（`13,310`）、模型 A（`13,260`）与策略 B（`13,330`），**更新脚本中的 `assert` 预期数字使其重新绿灯通过**（严禁偷懒注释或删掉 `assert`！）。
2. **上机任务 (b) —— 验证高温尖峰概率翻倍**：将三情景概率权重从 `(0.55, 0.35, 0.10)` 改为 `(0.45, 0.35, 0.20)`，重算 `Q=9, 10, 11` 的期望电费与切换临界 $\lambda^*$，看看高温概率翻倍后是不是只需要更小的风险厌恶权重 $\lambda$ 就会果断切向 `11 MWh`！
3. **上机任务 (c) —— 验证早到 6 分钟放行**：将 `late` 预报的 `available_at` 从 `09:35` 改为 `09:29`，验证 `09:30` 的 `latest_asof()` 立刻合法切换到新版 `36.0℃`。

<details class="deep-dive">
<summary>第 4 层深潜 · 如何将本地开源 Chronos-2 权重无缝接入 step2_forecast_benchmark.py？（点击展开）</summary>
<div>

默认情况下 `industrial_trading_pipeline` 仅使用 `numpy + scipy` 即可离线跑通全部 4 步；当你在具备 PyTorch（CPU 或 GPU）的工作站上想接入真实的 **Chronos-2** 预训练模型时，只需在工程目录执行：

```bash
uv add chronos-forecasting torch
uv run python run_all.py --enable-chronos2
```

`step2_forecast_benchmark.py` 内置的 `predict_chronos2_asof()` 适配器会自动把 `step1` 产出的严格 `as-of` 历史窗口 `Y_hist` 与合法未来预报 `X_future_asof` 组装为 Chronos-2 Pipeline 所需的上下文与 `future_covariates` 字典，提取 `[0.1, 0.5, 0.9]` 分位数后直接接入 `step3` 情景生成与 `step4` A/B/C/D 归因成绩单！

</div>
</details>
