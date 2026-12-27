---
title: 单位换算、SCUC/SCED 对偶推导与输电拥塞影子价格
summary: 从 5 分钟/15 分钟/小时量纲微积分出发，完整推导两节点与三节点环网 DC-OPF 的拉格朗日对偶问题、PTDF 阻塞分量、SCUC 整数补偿与 SciPy 验算代码。
order: 4
section: 规则与电价
chapter: nodal-pricing
---

在第 02 章主干教程里，我们通过直观的“微扰 $1\text{ MW}$ 负荷看全系统总成本增加多少”求出了两区节点边际电价（LMP）与 $250\text{ 元/MWh}$ 的阻塞价差。但在真实的省级现货出清引擎（以及工业互联网发电/售电报价辅助系统）中，全网有上千个母线节点、几百条 220 kV / 500 kV 输电断面和上百台火电与新能源机组。

这篇深度导读为你彻底打通底层数学与代码实现：**① 多时间粒度功率—电量积分对齐；② 线性规划原问题（Primal）与拉格朗日对偶（Dual）严格导出 LMP 三分量；③ 为什么环网（Loop Flow）中阻塞电价甚至会突破最贵机组的报价；④ SCUC 整数启停与电能量上抬费用（Make-whole Uplift）的来源。**

## 1. 功率、电量与多粒度（5min / 96 点 / 24 点）聚合算子

在连续物理世界里，瞬时有功功率 $p(t)$（单位：$\text{MW}$）在时段 $[t_0, t_1]$ 内积分才是电量 $E$（单位：$\text{MWh}$）：

$$E_{[t_0, t_1]} = \int_{t_0}^{t_1} p(t)\,\mathrm{d}t = \bar{P}_{[t_0, t_1]} \cdot \Delta t$$

国内省级电力现货与计量系统同时并行着三套离散网格，写数据清洗管道时必须把**“功率平均”**与**“电量求和”**严格分开：

| 离散网格名称 | 单格时长 $\Delta t$ | 每日点数 | 物理量转换关系（设第 $h$ 小时含 4 个 15 分钟格 $k=1..4$，每格含 3 个 5 分钟点 $m=1..3$） |
| :--- | :---: | :---: | :--- |
| **实时 SCED 出清网格** | $\frac{5}{60} = \frac{1}{12}\text{ h}$ | $288\text{ 点}$ | 单格电量 $e_{h,k,m} = P_{h,k,m} / 12$；5 分钟节点出清价记为 $\pi_{h,k,m}$（$\text{元/MWh}$） |
| **发电侧关口计量网格** | $\frac{15}{60} = 0.25\text{ h}$ | **$96\text{ 点}$** | 15 分钟电量 $E_{h,k} = \sum_{m=1}^3 e_{h,k,m} = 0.25 \bar{P}_{h,k}$；15 分钟结算价常取 $\bar{\pi}_{h,k} = \frac{1}{3}\sum_{m=1}^3 \pi_{h,k,m}$（或按电量加权，依省细则） |
| **安徽用户侧结算网格** | $1.0\text{ h}$ | **$24\text{ 点}$** | **小时电量必须相加**：$E_h = \sum_{k=1}^4 E_{h,k} = 0.25 \sum_{k=1}^4 \bar{P}_{h,k}$；**小时功率必须平均**：$\bar{P}_h = \frac{1}{4}\sum_{k=1}^4 \bar{P}_{h,k}$！ |

### 最常见的两类代码级量纲灾难
1. **把 96 点功率列直接 `df.groupby("hour")["mw"].sum()` 当作小时电量 MWh**：忘了乘 $0.25\text{ h}$，算出来的小时电量与全天电费整整虚高 **4 倍**！
2. **算全天平均购电单价时写 `df["price"].mean()`**：算术平均电价忽略了“工厂在电价贵的时段用电多、电价便宜的时段用电少”的负荷相关性。财务唯一认可的度电均价永远是**电量加权均价（VWAP）**：

$$\bar{P}_{\text{VWAP}} = \frac{\sum_{t=1}^{24} C_t}{\sum_{t=1}^{24} Q_{A,t}} \quad \text{（如第 04 章 } \frac{13,710\text{ 元}}{38\text{ MWh}} \approx 360.79\text{ 元/MWh，绝非四行单价算术均值！）}$$

## 2. 两区经济调度 LP 原问题与拉格朗日对偶（Shadow Price）完整推导

将第 02 章两区算例（A 区负荷 $D_A=30$、容量 $\bar{G}_A=100$、报价 $b_A=200$、零成本光伏可用 $\bar{S}_A$；B 区负荷 $D_B=80$、容量 $\bar{G}_B=70$、报价 $b_B=450$；联络线双向极限 $F_{\max}=40$）写成标准线性规划原问题（Primal LP）：

$$\min_{g_A, g_B, s_A, f} \; J = b_A g_A + b_B g_B + 0 \cdot s_A$$

受限于以下线性等式与不等式约束（括号内为对应的拉格朗日对偶乘子）：

$$\begin{aligned}
\text{A 区节点功率平衡}\; (\lambda_A \in \mathbb{R}): &\quad D_A + f - g_A - s_A = 0 \\
\text{B 区节点功率平衡}\; (\lambda_B \in \mathbb{R}): &\quad D_B - f - g_B = 0 \\
\text{联络线正向热稳上限}\; (\mu_+ \ge 0): &\quad f - F_{\max} \le 0 \\
\text{联络线反向热稳上限}\; (\mu_- \ge 0): &\quad -f - F_{\max} \le 0 \\
\text{机组与光伏上下限}\; (\underline{\nu}_i, \overline{\nu}_i \ge 0): &\quad 0 \le g_A \le \bar{G}_A,\;\; 0 \le g_B \le \bar{G}_B,\;\; 0 \le s_A \le \bar{S}_A
\end{aligned}$$

### 构造拉格朗日函数并写出 KKT 一阶最优性条件

$$\mathcal{L} = b_A g_A + b_B g_B + \lambda_A(D_A + f - g_A - s_A) + \lambda_B(D_B - f - g_B) + \mu_+(f - F_{\max}) + \mu_-(-f - F_{\max}) + \text{边界项}$$

根据线性规划强对偶定理与包络定理（Envelope Theorem），最优目标值函数 $C^*(D_A, D_B, F_{\max})$ 对右端常数项的偏导数恰好等于对应的最优对偶乘子：

$$\text{LMP}_A = \frac{\partial C^*}{\partial D_A} = \lambda_A^*, \qquad \text{LMP}_B = \frac{\partial C^*}{\partial D_B} = \lambda_B^*, \qquad -\frac{\partial C^*}{\partial F_{\max}} = \mu_+^* + \mu_-^*$$

分别对决策变量 $g_A, g_B, s_A, f$ 求偏导令其为 $0$：

1. **对潮流 $f$ 求导（全网空间电价耦合核心方程！）**：
   $$\frac{\partial \mathcal{L}}{\partial f} = \lambda_A^* - \lambda_B^* + \mu_+^* - \mu_-^* = 0 \implies \mathbf{\text{LMP}_B - \text{LMP}_A = \mu_+^* - \mu_-^*}$$
   - **推论 1（无阻塞必同价）**：只要 $|f^*| < F_{\max}$，由互补松弛性 $\mu_+^*(f^* - F_{\max}) = 0$ 及 $\mu_-^*(-f^* - F_{\max}) = 0$ 知 $\mu_+^* = \mu_-^* = 0$，立刻得到 $\text{LMP}_B = \text{LMP}_A$！无论潮流是从 A 流向 B 还是反向从 B 流向 A，只要没撞上线限，无网损电网绝不可能出现价差。
   - **推论 2（正向阻塞影子价格）**：在默认算例（$\bar{S}_A=0$）中，$f^* = +40 = F_{\max}$，$g_A^* = 70 \in (0, 100)$，$g_B^* = 40 \in (0, 70)$。因为两台火电均未顶到上下限，各自容量乘子全为 $0$，对 $g_A, g_B$ 求导直接给出 $\lambda_A^* = b_A = 200$，$\lambda_B^* = b_B = 450$，从而正向阻塞影子价格 $\mu_+^* = 450 - 200 = \mathbf{250\text{ 元/MWh}}$！
2. **对光伏 $s_A$ 求导（解释为什么“A 区弃光 + 阻塞”时 $\text{LMP}_A = 0$）**：
   当 $\bar{S}_A = 80\text{ MW}$ 时，A 区本地用 $30$、外送顶满 $40$，实际消纳 $s_A^* = 70 \in (0, 80)$（内点，发生 $10\text{ MW}$ 弃光！），A 区火电被完全挤停 $g_A^* = 0$。由于 $s_A^*$ 严格位于 $(0, \bar{S}_A)$ 内部，其上下界乘子均为 $0$，故 $\frac{\partial \mathcal{L}}{\partial s_A} = 0 - \lambda_A^* = 0 \implies \mathbf{\text{LMP}_A = 0\text{ 元/MWh}}$，而 B 区仍由本地火电内点补足 $\text{LMP}_B = 450\text{ 元/MWh}$，阻塞影子价格拉大到 $\mu_+^* = 450 - 0 = \mathbf{450\text{ 元/MWh}}$！

## 3. 进阶视野：三节点三角形环网与 PTDF（为什么会出现超越最高报价的 LMP？）

在两节点辐射状链条网里，节点电价总夹在最便宜和最贵机组报价之间。但在真实的**交流环网（直流潮流近似 DC-OPF）**中，电流按电抗反比自动分流（基尔霍夫电压定律），会出现令新手震惊的现象！

考虑一个三节点等电抗正三角形环网（母线 1、2、3 两两之间电抗相等）：
- 根据线性电路叠加原理，从母线 1 注入 $1\text{ MW}$ 并在母线 3 取出 $1\text{ MW}$ 时，**并不会 100% 走直连线 $1\to 3$**，而是有 **$2/3\text{ MW}$ 走直连线 $1\to 3$**，另有 **$1/3\text{ MW}$ 绕道 $1\to 2\to 3$**！这个系数矩阵 $H_{\ell, i}$ 就叫 **PTDF（功率传输分布因子，Power Transfer Distribution Factor）**。
- 一般多节点无损 DC-OPF 的节点电价分解公式为（选母线ref为参考平衡节点，能量分量为 $\lambda_{\text{ref}}$）：

$$\text{LMP}_i = \underbrace{\lambda_{\text{ref}}}_{\text{系统能量分量}} - \underbrace{\sum_{\ell=1}^{L} \text{PTDF}_{\ell, i} \cdot (\mu_{\ell,+}^* - \mu_{\ell,-}^*)}_{\text{全网阻塞分量叠加}}$$

**反直觉结论**：如果在环网某节点 $i$ 多用 $1\text{ MW}$ 电，因环网分流迫使某条已阻塞走廊为了腾出 $1/3\text{ MW}$ 通道而不得不让远端昂贵机组多发 $2\text{ MW}$、便宜机组少发 $1\text{ MW}$，那么节点 $i$ 的 $\text{LMP}_i = 2 b_{\text{贵}} - 1 b_{\text{便宜}}$ **完全可能合法超过全网最贵机组的报价，或者在没有负报价机组时跌成负电价**！这就是为什么生产级出清必须调用严格 LP 对偶求解器，绝不能手写 `if-else` 猜电价。

## 4. SCUC（机组组合）与 SCED（经济调度）的两步衔接及上抬费用

真实日前市场出清分两阶段顺序求解：

1. **第一阶段 SCUC（混合整数线性规划 MILP）**：
   决策未来 96 个时段的机组二元启停状态 $u_{g,t} \in \{0,1\}$，目标函数同时包含**空载固定煤耗成本、冷/温/热态启动成本**与分段出力边际燃料成本，满足电网备用、最小连续开停机时长（Min-up / Min-down）与爬坡速率（Ramp Rate）约束。
2. **第二阶段定价运行 SCED（连续线性规划 LP）**：
   因为带整数变量的 MILP 没有连续光滑的拉格朗日对偶乘子，调度系统会把 SCUC 求出的最优整数启停状态 $u_{g,t}^*$ **固定为已知常数**，再解一遍纯连续变量的 SCED 线性规划，取此 LP 的节点功率平衡对偶变量作为官方公布的全网 **LMP**！
3. **必发补偿 / 上抬费用（Make-Whole Uplift）从哪来？**
   因为 LMP 只反映了**已开机机组的边际燃料斜率**，没有把火电机组高昂的“一次性点火启动费”和“空载固定损耗”摊进边际价格里。如果某台高成本调峰煤电为了保晚高峰两小时电网安全被 SCUC 点名开机，仅按这两小时的 LMP 结算电能量收入还不够覆盖它的启动费，市场结算规则就会给它补齐差额（**机组启动/必发成本补偿**），然后把这笔钱装进**市场运营费用**向市场主体按规则分摊——这就完美衔接上了第 04 章你在结算单里看到的“市场运营费用”科目！

## 5. 可直接运行的 `SciPy HiGHS` 原对偶 LMP 求解核验模板

**可独立运行 · 先安装片段中导入的第三方库**

```python
import numpy as np
from scipy.optimize import linprog


def solve_two_zone_with_duals(
    load_a: float = 30.0,
    load_b: float = 80.0,
    cap_a: float = 100.0,
    bid_a: float = 200.0,
    cap_b: float = 70.0,
    bid_b: float = 450.0,
    solar_a: float = 0.0,
    line_limit: float = 40.0,
) -> dict[str, float]:
    """用 SciPy HiGHS 求解两区 SCED 并直接从 LP 对偶乘子读取精确 LMP 与阻塞影子价格。"""
    # 变量顺序 x = [g_A, g_B, s_A, f]
    c = np.array([bid_a, bid_b, 0.0, 0.0], dtype=float)

    # 等式约束 A_eq @ x = b_eq:
    # 1) g_A + s_A - f = load_a
    # 2) g_B + f       = load_b
    a_eq = np.array(
        [
            [1.0, 0.0, 1.0, -1.0],
            [0.0, 1.0, 0.0, 1.0],
        ]
    )
    b_eq = np.array([load_a, load_b], dtype=float)

    # 不等式约束 A_ub @ x <= b_ub: f <= F_max, -f <= F_max
    a_ub = np.array([[0.0, 0.0, 0.0, 1.0], [0.0, 0.0, 0.0, -1.0]])
    b_ub = np.array([line_limit, line_limit], dtype=float)

    bounds = [(0.0, cap_a), (0.0, cap_b), (0.0, solar_a), (None, None)]
    res = linprog(c, A_ub=a_ub, b_ub=b_ub, A_eq=a_eq, b_eq=b_eq, bounds=bounds, method="highs")
    if not res.success:
        raise RuntimeError(f"SCED 不可行: {res.message}")

    # HiGHS 的 eqlin.marginals 即 d(obj)/d(b_eq) = [LMP_A, LMP_B]！
    lmp_a, lmp_b = float(res.eqlin.marginals[0]), float(res.eqlin.marginals[1])
    # ineqlin.marginals 为 <= 约束边际值（非正），取负即为非负影子价格 mu_+ 与 mu_-
    mu_pos, mu_neg = -float(res.ineqlin.marginals[0]), -float(res.ineqlin.marginals[1])
    return {
        "total_cost": float(res.fun),
        "gen_a": float(res.x[0]),
        "gen_b": float(res.x[1]),
        "solar_used": float(res.x[2]),
        "flow_a_to_b": float(res.x[3]),
        "lmp_a": lmp_a,
        "lmp_b": lmp_b,
        "shadow_mu_line": mu_pos - mu_neg,
    }


if __name__ == "__main__":
    out = solve_two_zone_with_duals()
    assert out["total_cost"] == 32000.0
    assert (out["lmp_a"], out["lmp_b"], out["shadow_mu_line"]) == (200.0, 450.0, 250.0)
    print("HiGHS Dual Verification Passed:", out)
```

把上面这段脚本跑一遍，你会亲眼看到 `res.eqlin.marginals` 吐出的 `(200.0, 450.0)` 与 `-res.ineqlin.marginals` 吐出的 `250.0` 和我们的手算微扰一分一毫都不差！
