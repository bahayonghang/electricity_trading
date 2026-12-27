---
id: python-lab
number: "12"
stage: "五、实战与通关"
title: "用 Python 复算与回放"
summary: "从独立脚本到可下载的模拟工厂，分步运行公开电价、真实模型和日内排产实验。"
---

<div class="intuition-card">
<span class="eyebrow">第 1 层 · 3 分钟直觉速通卡</span>
<h3>从哪一行开始检查代码算出的金额？</h3>
<p>只跑百来行算术加减法不够应付工业落地，但一上来就堆几万行重型框架又会把核心公式淹没。因此本章为你准备了<strong>双层递进式 Python 实战工坊</strong>（全面遵循现代 Python <code>uv</code> 环境管理与 <code>ruff</code> 代码规范）：</p>
<ul>
  <li><strong>第 1 层：零依赖标准库对账尺（<code>power_market_lab.py</code>）</strong>：无需安装任何第三方包，带完整类型注解（Type Hints）与可导入纯函数，1 秒钟自动断言核对全书两区精确 LP、24h 中长期曲线分解、13,710 元账单、NYISO <code>Decimal</code> 精确十进制、CVaR 双切换点、粉磨排产与 <code>as-of</code> 变形测试。</li>
  <li>第 2 层在模拟工厂做时间冻结、负荷预测、情景抽样和 24 小时排产。公开电价、真实预训练模型和研究选修另有独立命令。</li>
</ul>
</div>

<div data-embed-figure="python-pipeline-arch"></div>

## 12.1 从一张小票开始

无需编程时，先在[电表课](#/chapter/meter)核对 4300 元，回到[采购练习](#/chapter/cvar-procurement)切换连续与整数。要核对程序，在本页下载独立脚本和 ZIP。下列命令在各自所在目录执行。安装 Python 3.11 及 uv 后，首次运行会获取所需依赖。

```bash
python power_market_lab.py
python -m zipfile -e industrial_trading_pipeline.zip lab
cd lab/industrial_trading_pipeline
uv run python -m unittest discover
uv run python market_cases.py
uv run python run_all.py --days 1 --report one.json
uv run python run_all.py --report full.json
```

`--days` 仅限制结算回放的交付日数。输入始终生成 90 天，预测报告仍含 20 天，首日不会因随机样本长度改变。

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

点击本页下方第二个下载按钮获取 `industrial_trading_pipeline.zip`，里面是一套结构极度清爽、没有任何黑盒包装的教学四步代码（总计约 420 行纯干货 Python，仅依赖科学计算底座 `numpy` 与 `scipy >= 1.11` 内置的 `HiGHS` 线性/混合整数求解器，并预留 `chronos-forecasting` / `lightgbm` 扩展钩子）：

| 脚本文件 | 对应教程章节 | 核心算法与实现的进阶功能 |
| :--- | :---: | :--- |
|`step1_asof_dataset.py`|05|生成 90 天合成行情，按发布时间、可见时间、版本选择，检查双向变形|
|`step2_forecast_benchmark.py`|06|季节朴素、带 L1 惩罚的 LAD 和分位回归。可选 Chronos-2 保留原始输出|
|`step3_joint_scenarios.py`|07|用 34 个留出日配对抽样负荷和价差，加小扰动。200 条样本仍只有 34 个来源日|
|`step4_cvar_flex_milp.py`|08–11|一次决定全天的申报、开机和储能。逐时回收进入每个情景及独立账单|
|`forecast_lab.py`|06|另跑欧洲公开电价与合成多目标，含标准 LEAR 特征和可选真实权重|
|`market_cases.py`|08–11|核对买卖双方、风险解、回退、五表重放和毕业题|
|`research_lab.py`|16|六个研究问题及可证伪的对照|

### 核心代码切片：看 `step4_cvar_flex_milp.py` 如何把“排产 + 储能 + CVaR 报单”装进同一个 MILP

在 `SciPy HiGHS` 中，我们将所有决策变量拼成一维状态向量 $\mathbf{v}$：
- $\mathbf{Q}_{\text{DA}} \in \mathbb{R}^{24}$：次日 24 小时日前申报电量（第一阶段非预见性连续变量）；
- $\mathbf{x} \in \{0,1\}^{24},\; \mathbf{u} \in \{0,1\}^{24}$：球磨机 24 小时开机状态与冷启动标志（整数约束 `integrality=1`）；
- $\mathbf{p}_{\text{chg}}, \mathbf{p}_{\text{dis}} \in \mathbb{R}_+^{24},\; \mathbf{b}_{\text{chg}} \in \{0,1\}^{24}$：厂区储能充放电功率与防同时充放互斥二元标志；
- $\eta \in \mathbb{R},\; \mathbf{z} \in \mathbb{R}_+^{S}$：Rockafellar–Uryasev CVaR 阈值与 $S$ 个情景的尾部超额损失辅助变量。

这样一来，**“车间改了粉磨与储能计划后，全厂真实负荷曲线跟着同步改变”** 就在每个情景 $s$、每个小时 $t$ 变成了一条干净利落的线性耦合关系：

$$Q_{A,t}^{(s)}(\mathbf{x}, \mathbf{p}_{\text{chg}}, \mathbf{p}_{\text{dis}}) = L_{\text{rigid},t}^{(s)} + 2.0 x_t + p_{\text{chg},t} - p_{\text{dis},t}$$

每天的混合整数线性规划同时选择上述动作。另为每个时段和情景添加非负回收费用变量，约束其覆盖带外获利。均值与 90% 尾部平均成本使用同一组情景账。风险系数 0.25，申报 0–20 MWh，采用课堂逐小时取正，启动和放电折旧作为运营成本。到时限回退到预先验证的固定排产，其他求解错误显式报错。输出的实绩金额不含风险惩罚项。

### 20 天逐笔复核

种子 2027，Python 3.11.12、NumPy 2.4.6、SciPy 1.17.1。第 70 至 89 日，每天固定期末库存和储能状态。A、B 固定排产，C、D 联合优化。A、C 用季节预测，B、D 用 LAD。不能把以下数字当作预训练模型收益。

|情景数|A|B|C|D|A−D|
|---:|---:|---:|---:|---:|---:|
|50|1738206.99|1729696.41|1700049.53|1686489.00|51717.99|
|200|1738206.99|1729696.41|1700664.38|1684953.96|53253.03|

200 条时交互 7199.85 元，负荷 CRPS 0.398 MWh，80% 区间覆盖约 76.2%。两次都无硬约束违规或超时回退。40 次求解用时因设备而异，限时每次 30 秒。不同规模下抽样轨迹会变化，不能据此断定抽样越多越便宜。

下载包内 `replay-example.json` 的 `days[0].hourly_D` 给出 24 条量、价、合同、日前、实时、回收和运营费用。逐格把后五项相加，再逐日相加。对照 `days[0].D`，绝对容差 $10^{-6}$ 元，最后才显示到分。`forecast-example.json` 保存独立预测实验的逐日误差与原始分位。

### 第一日的分栏账单

以下为组 D 第 70 日，金额按元展示四位小数。先按小时用实际结算价算出三段费用，再独立验证运营费用。下面的小计只做复核，不要把其他假设下的 13,710 元加进来。

|合同款|日前差量款|实时差量款|教学逐时回收|运营费用|合计到分|
|---:|---:|---:|---:|---:|---:|
|72652.8000|34543.3032|−18478.1055|1930.5543|340.0000|90988.55|

若两套代码对不上，先看是日计划不同还是同一计划结算不同。前者查种子、约束和超时，后者查负号、单位、舍入和回收顺序。

## 12.4 三道必做上机改参实验（学会“只改预期值、不删 `assert`”）

下载下方 `power_market_lab.py` 后，请亲手在本地做三次代码修改并运行验证（对应第 14 章练习 12）：

1. **上机任务 (a) —— 验证 `18:00` 实时价反转临界点**：将四小时账单第 3 行 `18:00` 的实时电价从 `700` 改为 `300`，手动算出新的原计划账单（`13,310`）、模型 A（`13,260`）与策略 B（`13,330`），**更新脚本中的 `assert` 预期数字使其重新绿灯通过**（不要注释或删掉 `assert`！）。
2. **上机任务 (b) —— 验证高温尖峰概率翻倍**：将三情景概率权重从 `(0.55, 0.35, 0.10)` 改为 `(0.45, 0.35, 0.20)`，重算 `Q=9, 10, 11` 的期望电费与切换临界 $\lambda^*$，看看高温概率翻倍后是不是只需要更小的风险厌恶权重 $\lambda$ 就会果断切向 `11 MWh`！
3. **上机任务 (c) —— 验证早到 6 分钟放行**：将 `late` 预报的 `available_at` 从 `09:35` 改为 `09:29`，验证 `09:30` 的 `latest_asof()` 立刻合法切换到新版 `36.0℃`。

<details class="deep-dive">
<summary>第 4 层深潜 · 如何将本地开源 Chronos-2 权重无缝接入 step2_forecast_benchmark.py？（点击展开）</summary>
<div>

默认不下载权重。选择模型实验时，先单独完成无需权重的公开电价基准，再按需获取指定版本的权重。

```bash
uv run --extra study python forecast_lab.py
uv run --extra study --extra tsfm python forecast_lab.py --tsfm --out models.json
uv run --extra tsfm python run_all.py --enable-chronos2 --days 1 --report comparison.json
```

`chronos2_forecast` 以 336 小时历史向前预测 40 步，截取目标日 24 步。基础回放不替换策略的预测源。`used_chronos2` 为假代表本次未运行，不能以脚本中的其他输出冒充。这组实验只比较预测，不证明真实利润改善。

</div>
</details>
