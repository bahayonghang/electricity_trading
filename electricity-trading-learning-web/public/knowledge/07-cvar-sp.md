---
title: CVaR 线性化、非预见性与切换点
summary: 从离散分数权重截断到 Rockafellar–Uryasev 线性规划推导，算清 α=0.95 共线跳变、α=0.80 双切换点与超额偏差回收护栏。
order: 1
section: 策略与上线
chapter: cvar-procurement
---

在第 07 章拿到了 $S$ 条保留了跨时段与跨变量相关性的联合情景轨迹之后，第 08 章的核心任务是把“不确定性预测”翻译成“唯一一份明天早上 `09:30` 要提交给交易平台的 24 小时日前购电申报单 $\mathbf{Q}_{\text{DA}}$”。如果只最小化期望电费 $\mathbb{E}[C]$，线性目标函数一定会把你推向边界极端解；而引入**条件风险价值（Conditional Value-at-Risk, CVaR）**，就能在不破坏线性规划（LP）高速可解性的前提下，精准给最坏 $(1-\alpha)$ 尾部爆仓风险装上刹车片。

## 1. 为什么工程上首选 CVaR 而不是 VaR（在险价值）？

在金融与电力风控会议上，常有人问：“为什么不直接约束 $95\%$ 分位损失 $\operatorname{VaR}_{95\%} \le 4{,}500\text{ 元}$？”原因有两条硬伤：
1. **VaR 对门槛之外的极端灾难完全失明**：不管最坏 $5\%$ 情景里是亏 $4{,}501\text{ 元}$ 还是现货飙到上限亏 $50{,}000\text{ 元}$，$\operatorname{VaR}_{95\%}$ 纹丝不动；而 $\operatorname{CVaR}_{\alpha}$ 衡量的是**一旦冲破 $\alpha$ 分位门槛后，最坏 $(1-\alpha)$ 概率质量内的条件平均成本**，每一分尾部恶化都会被如实计入。
2. **离散情景下 VaR 非凸且需引入整数变量（MILP），而 CVaR 是严格凸函数且可纯线性化（LP）**：根据 Artzner 一致性风险度量公理，CVaR 满足次可加性（分散化组合不会反而增大风险度量），且无论你有 $200$ 条还是 $5{,}000$ 条情景，都能用单纯形法或内点法在毫秒级求得全局最优解。

## 2. 离散情景下的分数权重截断算法与排序翻转陷阱

给定离散情景成本 $\{C_1, \dots, C_S\}$ 及归一化概率 $\{p_1, \dots, p_S\}$（$\sum_{s=1}^S p_s = 1$），置信水平 $\alpha \in (0, 1)$ 对应的尾部概率预算为 $\beta = 1 - \alpha$。精确计算离散 $\operatorname{CVaR}_\alpha$ 永远分三步：
1. **按成本从高到低降序排列**（注意：成本越高代表亏损越痛，必须从最贵排到最便宜！）：$C_{(1)} \ge C_{(2)} \ge \dots \ge C_{(S)}$，对应概率记为 $p_{(1)}, p_{(2)}, \dots, p_{(S)}$。
2. **从最贵情景向下逐项扣减概率预算 $\beta$**：找到首个累计概率跨过 $\beta$ 的截断位置 $k^*$（满足 $\sum_{j=1}^{k^*-1} p_{(j)} < \beta \le \sum_{j=1}^{k^*} p_{(j)}$）。
3. **对临界情景取分数权重求加权均值**：
   $$\operatorname{CVaR}_\alpha(C) = \frac{1}{1-\alpha}\left[ \sum_{j=1}^{k^*-1} p_{(j)} C_{(j)} + \left((1-\alpha) - \sum_{j=1}^{k^*-1} p_{(j)}\right) C_{(k^*)} \right]$$

用江淮水泥 `18:00` 三情景（温和 $0.55$、平常 $0.35$、高温 $0.10$）检验 $\alpha = 0.80$（即截取最坏 $\beta = 0.20$ 质量）：
- 当 $Q = 9\text{ MWh}$：三情景费用为 $(3200, 3650, 5200)$，降序为 $5200\,(0.10) > 3650\,(0.35) > 3200\,(0.55)$，取满 $0.10$ 的 $5200$ 后再从 $3650$ 中切出 $0.10$，得 $(520 + 365)/0.20 = \mathbf{4{,}425\text{ 元}}$；
- 当 $Q = 10\text{ MWh}$：三情景费用为 $(3400, 3600, 4600)$，降序为 $4600\,(0.10) > 3600\,(0.35) > 3400\,(0.55)$，得 $(460 + 360)/0.20 = \mathbf{4{,}100\text{ 元}}$；
- 当 $Q = 11\text{ MWh}$：三情景费用为 $(3600, 3550, 4000)$——**千万睁大眼睛！** 因为多买的 $1\text{ MWh}$ 在温和情景（实时 $200$）要倒亏 $200\text{ 元}$，导致温和情景总电费（$3{,}600$）反超了平常情景（$3{,}550$）！降序变成 $4000\,(0.10) > \mathbf{3600\,(0.55)} > 3550\,(0.35)$，次坏情景换人了！因此 $\operatorname{CVaR}_{80\%}(11) = (0.10 \times 4000 + 0.10 \times 3600)/0.20 = \mathbf{3{,}800\text{ 元}}$（若未重排误代 $3550$ 就会算成错误的 $3{,}775\text{ 元}$）。

## 3. Rockafellar–Uryasev 线性化定理与切换边界几何学

为什么在连续决策优化里不需要一边调 $Q_{\text{DA}}$ 一边重新 `sort`？Rockafellar 与 Uryasev（2000）证明了如下变分等价恒等式：

$$\operatorname{CVaR}_\alpha\bigl(C(\mathbf{Q}_{\text{DA}})\bigr) = \min_{\eta \in \mathbb{R}} \left\{ \eta + \frac{1}{1-\alpha} \sum_{s=1}^{S} p_s \max\bigl(C_s(\mathbf{Q}_{\text{DA}}) - \eta,\; 0\bigr) \right\}$$

将 $\max(C_s - \eta, 0)$ 松弛为非负辅助变量 $z_s \ge 0$（全站统一符号），均值—CVaR 折中目标 $J_\lambda(\mathbf{Q}_{\text{DA}}) = \mathbb{E}[C] + \lambda \operatorname{CVaR}_\alpha(C)$ 就化为标准线性规划：

$$\min_{\mathbf{Q}_{\text{DA}},\, \eta,\, \mathbf{z}} \; \sum_{s=1}^{S} p_s C_s(\mathbf{Q}_{\text{DA}}) + \lambda \left( \eta + \frac{1}{1-\alpha}\sum_{s=1}^{S} p_s z_s \right)$$

$$\text{s.t.} \quad z_s \ge C_s(\mathbf{Q}_{\text{DA}}) - \eta, \quad z_s \ge 0 \quad (\forall s = 1,\dots,S), \qquad \underline{\mathbf{Q}} \le \mathbf{Q}_{\text{DA}} \le \overline{\mathbf{Q}}$$

在最优解处，自由标量 $\eta^*$ 自动停在经验 $\operatorname{VaR}_\alpha$ 分位点上，而每个超额变量 $z_s^* = \max(C_s - \eta^*, 0)$ 恰好度量了第 $s$ 个坏尾情景高出 $\operatorname{VaR}_\alpha$ 门槛的超额亏损！

### 为什么 $\alpha = 0.95$ 直接从 9 跳 11，而 $\alpha = 0.80$ 存在 $Q=10$ 独赢窗口？
观察候选动作在 $(\operatorname{CVaR}_\alpha, \mathbb{E}[C])$ 平面上的凸包下包络线（Lower Envelope）：
- **当 $\alpha = 0.95$ 时**：最坏 $5\%$ 完全落在高温情景（概率 $0.10 \ge 0.05$）内，每多报 $1\text{ MWh}$，期望成本固定增加 $+32.5\text{ 元}$，而 $\operatorname{CVaR}_{95\%}$ 固定减少 $-600\text{ 元}$！三点 $(5200, 3557.5)$、$(4600, 3590.0)$、$(4000, 3622.5)$ **严格共线**（斜率恒为 $-32.5/600$）。因此三条目标直线 $J_\lambda(Q) = \mathbb{E}[C] + \lambda \operatorname{CVaR}_{95\%}$ 在唯一临界点 $\lambda^* = \frac{32.5}{600} = \frac{13}{240} \approx \mathbf{0.05417}$（此时三者目标值均为 $3{,}839.17\text{ 元}$）**三线共交**！$\lambda < \lambda^*$ 时 $Q=9$ 最优，$\lambda > \lambda^*$ 时直接跳过 $10$ 一步切到 $Q=11$。
- **当 $\alpha = 0.80$ 时**：从 $9 \to 10$ 可削减 $\operatorname{CVaR}_{80\%}$ 达 $4425 - 4100 = \mathbf{325\text{ 元}}$，而从 $10 \to 11$ 受温和情景反超拖累，只能削减 $4100 - 3800 = \mathbf{300\text{ 元}}$（边际防尾效率递减，三点呈现**严格凸折线**！）。于是单一交点裂变为两个严格分离的切换点：
  $$\lambda_1^* = \frac{3590 - 3557.5}{4425 - 4100} = \frac{32.5}{325} = \mathbf{0.1000}, \qquad \lambda_2^* = \frac{3622.5 - 3590}{4100 - 3800} = \frac{32.5}{300} \approx \mathbf{0.10833}$$
  在开区间 $\lambda \in (0.1000,\, 0.10833)$ 内（例如取 $\lambda = 0.105$），$J_{0.105}(10) = \mathbf{4{,}020.50\text{ 元}}$ 严格优于 $Q=9$（$4{,}022.125\text{ 元}$）和 $Q=11$（$4{,}021.50\text{ 元}$），折中仓位 $10\text{ MWh}$ 正式成为唯一全局最优解！

上面的两个切换点只针对 9、10、11 三个候选。连续申报下要加上成本线交点 10.8，详见[连续解和离散解](#/chapter/cvar-procurement)。

## 4. 非预见性与教学逐小时回收

写多阶段随机规划代码时，最严重的建模事故是给第一阶段日前报单误加了情景下标 $Q_{\text{DA}, t, s}$——这相当于允许交易员在 `D-1 09:30` 偷看明天属于哪条情景后再分别填单（破坏了**非预见性约束** $Q_{\text{DA}, t, 1} = \dots = Q_{\text{DA}, t, S}$）。

以下按每小时截正，容忍带参数取 15%。实际若先日内合计再回收，必须保留带符号的带外量价款，见[安徽规则专题](#/knowledge/01-anhui-rules)。

$$R_{t,s}^{\text{clawback}}(Q_{\text{DA},t}) = \begin{cases} \bigl(Q_{\text{DA},t} - (1+\delta)y_{t,s}\bigr)\max(P_{\text{RT},t,s} - P_{\text{DA},t},\, 0), & Q_{\text{DA},t} > (1+\delta)y_{t,s} \\ \bigl((1-\delta)y_{t,s} - Q_{\text{DA},t}\bigr)\max(P_{\text{DA},t} - P_{\text{RT},t,s},\, 0), & Q_{\text{DA},t} < (1-\delta)y_{t,s} \\ 0, & \text{其他} \end{cases}$$

注意上式关于 $Q_{\text{DA},t}$ 是一个**分段线性凸函数**（两个非负系数的铰链项之和，左侧导数可为负）！在 LP 中只需对每个 $(t,s)$ 引入非负辅助变量 $w_{t,s}^+, w_{t,s}^- \ge 0$，令 $w_{t,s}^+ \ge Q_{\text{DA},t} - (1+\delta)y_{t,s}$、$w_{t,s}^- \ge (1-\delta)y_{t,s} - Q_{\text{DA},t}$，即可保持纯线性凸结构直接送入 `scipy.optimize.linprog`（HiGHS）求解：

**可独立运行 · 先安装片段中导入的第三方库**

```python
import numpy as np
from scipy.optimize import linprog


def solve_single_hour_cvar_lp(
    probs: np.ndarray,
    loads: np.ndarray,
    rt_prices: np.ndarray,
    p_da: float = 400.0,
    h_contract: float = 8.0,
    k_contract: float = 350.0,
    alpha: float = 0.80,
    lam: float = 0.105,
    q_bounds: tuple[float, float] = (9.0, 11.0),
) -> dict[str, float]:
    """用 SciPy HiGHS 求解 Rockafellar-Uryasev 线性化均值-CVaR 日前最优申报量。"""
    p = np.asarray(probs, dtype=float)
    loads = np.asarray(loads, dtype=float)
    rt_prices = np.asarray(rt_prices, dtype=float)
    if (p.ndim != 1 or loads.shape != p.shape or rt_prices.shape != p.shape
            or not np.isfinite([p, loads, rt_prices]).all()
            or (p < 0).any() or p.sum() <= 0 or not 0 < alpha < 1 or lam < 0):
        raise ValueError("检查维数、权重及风险参数")
    p = p / p.sum()
    s_cnt = len(p)
    # 决策向量 x = [Q_DA, eta, z_1, ..., z_S]
    # C_s(Q_DA) = const_s + (P_DA - P_RT,s) * Q_DA
    const_s = h_contract * (k_contract - p_da) + loads * rt_prices
    slope_s = p_da - rt_prices

    c_obj = np.zeros(2 + s_cnt)
    c_obj[0] = float(np.sum(p * slope_s))
    c_obj[1] = lam
    c_obj[2:] = lam * p / (1.0 - alpha)

    # 约束: z_s >= const_s + slope_s * Q_DA - eta  <=>  slope_s * Q_DA - eta - z_s <= -const_s
    a_ub = np.zeros((s_cnt, 2 + s_cnt))
    a_ub[:, 0] = slope_s
    a_ub[:, 1] = -1.0
    a_ub[:, 2:] = -np.eye(s_cnt)
    b_ub = -const_s

    bounds = [q_bounds, (None, None)] + [(0.0, None)] * s_cnt
    res = linprog(c_obj, A_ub=a_ub, b_ub=b_ub, bounds=bounds, method="highs")
    assert res.success, res.message
    q_star = float(res.x[0])
    const_mean = float(np.sum(p * const_s))
    return {"q_star": q_star, "objective": float(res.fun + const_mean), "eta_var": float(res.x[1])}


if __name__ == "__main__":
    out = solve_single_hour_cvar_lp([0.55, 0.35, 0.10], [9.0, 10.0, 11.0], [200.0, 450.0, 1000.0])
    assert np.isclose(out["q_star"], 10.8)
    assert np.isclose(out["objective"], 4019.2)
    print(out)
```

## 5. 从教学线性规划到全天混合整数规划

上方线性规划片段演示不带回收的单时段问题。若放宽申报范围，不能再将它与固定三选一的结果直接比较。

对每个给定价差，两个铰链中只有一侧可能产生正收益，因此下载的 MILP 只需每格每情景一个非负变量。总变量数为 $145+S+24S$，其中前 145 个是六组逐时变量与一个尾部门槛。200 个情景对应 5145 个变量。实际求解时间受场景和整数分支影响，不从变量数推断实时性。到达限时要记录回退并检查备用方案。


### 在两种风险表述之间复核

若最坏 20% 的平均成本要控制在 4100 元以内，直接对尾均值加上限再最小化均值。设 $p_s$ 为概率，$\eta$ 为阈值，$z_s$ 为超过阈值的非负部分。预算约束写成

$$\eta+5\sum_s p_sz_s\le4100,\qquad z_s\ge C_s-\eta,\quad z_s\ge0.$$

先用三个整数检验。9 的尾均值 4425 超标，10 为 4100，11 为 3800。可行者中 10 的平均成本较低。若把上限降到 3700，三个方案全部被拒绝。使用惩罚权重时总能从这三个可行动作里挑出一个，但不能保证选出的动作满足任意给定的预算。

将[连续解](#/chapter/cvar-procurement)带回原始三行成本复核，均值 3616，最坏 20% 为 3840。两条非尖峰路径的成本相等，均为 3560。尾部只需分配 10% 的概率给它们，分给哪一条都不会改变尾均值。
