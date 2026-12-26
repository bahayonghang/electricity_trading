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

## 4. 非预见性（Non-anticipativity）与安徽超额偏差回收线性化

写多阶段随机规划代码时，最严重的建模事故是给第一阶段日前报单误加了情景下标 $Q_{\text{DA}, t, s}$——这相当于允许交易员在 `D-1 09:30` 偷看明天属于哪条情景后再分别填单（破坏了**非预见性约束** $Q_{\text{DA}, t, 1} = \dots = Q_{\text{DA}, t, S}$）。

同时，在国内各省（如安徽）电力现货实盘中，为了防止市场主体利用日前与实时价差恶意虚报投机，规则通常设有**日前申报偏差超额收益回收机制**：设实际用电为 $y_{t,s}$，免考核容忍带为 $\pm \delta$（如 $\delta = 15\%$），仅当申报量落在 $[(1-\delta)y_{t,s},\, (1+\delta)y_{t,s}]$ 之外且因现货价差产生套利正收益时，超出容忍带部分的套利盈余将被系统全额回收（而亏损由主体自担）：

$$R_{t,s}^{\text{clawback}}(Q_{\text{DA},t}) = \begin{cases} \bigl(Q_{\text{DA},t} - (1+\delta)y_{t,s}\bigr)\max(P_{\text{RT},t,s} - P_{\text{DA},t},\, 0), & Q_{\text{DA},t} > (1+\delta)y_{t,s} \\ \bigl((1-\delta)y_{t,s} - Q_{\text{DA},t}\bigr)\max(P_{\text{DA},t} - P_{\text{RT},t,s},\, 0), & Q_{\text{DA},t} < (1-\delta)y_{t,s} \\ 0, & \text{其他} \end{cases}$$

注意上式关于 $Q_{\text{DA},t}$ 是一个**分段线性凸函数**（两个非负斜率铰链项之和）！在 LP 中只需对每个 $(t,s)$ 引入非负辅助变量 $w_{t,s}^+, w_{t,s}^- \ge 0$，令 $w_{t,s}^+ \ge Q_{\text{DA},t} - (1+\delta)y_{t,s}$、$w_{t,s}^- \ge (1-\delta)y_{t,s} - Q_{\text{DA},t}$，即可保持纯线性凸结构直接送入 `scipy.optimize.linprog`（HiGHS）求解：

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
    print(out)
```

## 5. 全天 24 时段随机购电 LP 的稀疏矩阵规模与求解性能估算

很多刚接触随机规划的同学担心：“一天 24 小时、200 条联合情景，线性规划会不会算得很慢？”我们直接算一笔精确的维度账：

| 规划规模等级 | 情景数 $S$ | 决策与辅助变量总数 | 线性不等式约束行数 | `SciPy HiGHS` 单核 CPU 求解耗时 | 适用业务场景 |
| :--- | ---: | ---: | ---: | ---: | :--- |
| **教学单时段验证** | $3$ | $1 + 1 + 3 = 5$ | $3$ | $< 0.5\text{ ms}$ | 手算对账与双切换点几何验证 |
| **标准日度批发购电（含偏差回收）** | $200$ | $24 + 1 + 200 + 2\times 24\times 200 = 9{,}825$ | $200 + 9{,}600 = 9{,}800$ | **$15 \sim 45\text{ ms}$** | 售电公司每日 `09:00` 早盘滚动扫描 10 组 $\lambda$ 前沿 |
| **高精度千情景压力回放** | $1{,}000$ | $24 + 1 + 1{,}000 + 48{,}000 = 49{,}025$ | $49{,}000$ | **$0.15 \sim 0.40\text{ s}$** | 月度风险委员会极端行情压力测试 |
| **协同粉磨 + 储能二元启停 MILP** | $200$ | $9{,}825$ 连续 + $72$ 二元整数 | $\approx 10{,}000$ | **$0.08 \sim 0.35\text{ s}$** | 园区级“批零+车间排产+储能”一体化联合寻优 |

可以看到，得益于 Rockafellar–Uryasev 线性化消除了所有非光滑排序与二次项，哪怕在普通办公笔记本 CPU 上，跑完一整年 $365$ 天的滚动 200 情景 CVaR + 粉磨储能 MILP 回放也只需要不到 **1 分钟**！这正是工业界把线性化 CVaR 奉为随机电力交易黄金标准的根本工程原因。

## 6. 风险厌恶参数 $(\alpha, \lambda)$ 的业务定标指南

在实盘上线前，如何帮非数学背景的售电公司总经理选定适合本公司的 $(\alpha, \lambda)$ 档位？推荐按公司的资金抗风险等级提供三档标准化配置：

| 风险偏好档位 | 推荐置信度 $\alpha$ | 推荐权重 $\lambda$ 区间 | 适用主体与合同结构特征 | 典型帕累托特征 |
| :--- | :---: | :---: | :--- | :--- |
| **积极进取档** | $0.80$ | $0.02 \sim 0.08$ | 自有资金充裕、中长期底仓已锁定 $95\%$ 以上、仅对极小敞口做微调 | 长期度电均价最低，但偶发极端高温日单日账单波动较大 |
| **稳健均衡档（默认推荐）** | $0.85 \sim 0.90$ | $0.10 \sim 0.25$ | 常规独立售电公司与大型二级工商业代理组合 | 以每度电仅几厘钱的平均保费，砍掉 $40\% \sim 60\%$ 的极端单日爆仓回撤 |
| **严格风控保底档** | $0.95$ | $0.30 \sim 0.60$ | 下游签有较高比例固定价零售套餐、对月度毛利穿仓零容忍的保守账户 | 在高价尖峰时段倾向提前在日前锁满仓位，严防实时千元尖峰穿仓 |

无论选哪一档，都应在每月复盘会上展示该档位在过去 30 天内相对于 $\lambda=0$ 风险中性策略的“实际付出保费”与“成功规避的坏尾损失”，让风控参数始终保持透明可追溯。
