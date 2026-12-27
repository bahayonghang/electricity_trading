---
title: 从边际分位数到联合情景轨迹
summary: 推导非对称 Pinball 损失与离散 CRPS，用 G/J 双轨迹反例与 155.375 元双恒等式协方差证明联合依赖为何决定购电与储能成败。
order: 5
section: 数据与预测
chapter: quantiles-risk
---

在工业过程控制中，如果你只知道反应器温度在未来两小时每小时各有 $10\%$ 概率超温，却不知道超温是“偶发一闪即逝”还是“连续两小时居高不下”，你根本无法评估催化剂烧结风险。电力现货市场完全同构：**单步边际分位数（Marginal Quantiles）只能告诉你每一小时孤立的高矮胖瘦，而只有保留了跨时段自相关与“负荷—电价”交叉相关性的联合情景轨迹（Joint Scenario Trajectories），才能喂给下游的 CVaR 随机规划与储能/磨机排产求解器。**

## 1. 为什么非对称 Pinball 损失的最优解恰好是真实分位数？

在日常沟通中，业务同事常把 $p_{90}$ 误读成“预测最高价”或“有 90% 把握发生的价格”。在严格概率定义下，随机变量 $Y$（设累积分布函数为 $F_Y$）的 $\tau$ 分位数 $q_\tau$ 是指**实际值落在它下方的概率恰好等于 $\tau$** 的门槛值：$P(Y \le q_\tau) = \tau$。

我们为什么用弹球损失（Pinball Loss）$L_\tau(y, q)$ 来训练和考核分位数预测？写出它的分段定义（设残差 $e = y - q$）：

$$L_\tau(y, q) = \max\bigl(\tau(y - q),\; (\tau - 1)(y - q)\bigr) = \begin{cases} \tau (y - q), & y \ge q \quad (\text{报低了 / 低估}) \\ (1 - \tau)(q - y), & y < q \quad (\text{报高了 / 高估}) \end{cases}$$

现在我们对任意候选报数 $q$ 求期望损失 $\mathbb{E}_Y[L_\tau(Y, q)]$ 并对 $q$ 求一阶导数（设密度为 $f_Y$）：

$$\frac{\partial}{\partial q} \mathbb{E}\bigl[L_\tau(Y, q)\bigr] = -\tau \int_{q}^{\infty} f_Y(y)\,\mathrm{d}y + (1 - \tau) \int_{-\infty}^{q} f_Y(y)\,\mathrm{d}y = -\tau\bigl(1 - F_Y(q)\bigr) + (1 - \tau)F_Y(q) = F_Y(q) - \tau$$

令一阶导数为 $0$，立刻得到唯一最优解：**$F_Y(q^*) = \tau \implies q^* = F_Y^{-1}(\tau)$**！
这个推导把统计损失和电力经济直觉直接焊在了一起：
- 假设你在日前按 $400\text{ 元/MWh}$ 买电，少买 $1\text{ MWh}$ 到实时尖峰要赔 $c_{\text{under}} = 450\text{ 元}$，多买 $1\text{ MWh}$ 到实时低谷只亏 $c_{\text{over}} = 50\text{ 元}$（欠购惩罚是超购的 $9$ 倍）；
- 这正是一个经典的**报童问题（Newsvendor Problem）**，最优申报分位点恰为临界分位比 $\tau^* = \frac{c_{\text{under}}}{c_{\text{under}} + c_{\text{over}}} = \frac{450}{450 + 50} = \mathbf{0.90}$！

## 2. 识破“拉宽区间刷覆盖率”：PICP、PINAW 与离散 CRPS

只看区间覆盖率（如 $[q_{0.10}, q_{0.90}]$ 是否框住 $80\%$ 的真实点）有一个致命漏洞：一个完全不懂电力市场的笨模型只要无脑输出 $[-500, 2000]\text{ 元/MWh}$，覆盖率立刻 $100\%$，但对交易员毫无决策指导价值！因此概率评估必须三项联看：

1. **经验覆盖率（PICP）**：实测落入 $[\hat{q}_{\alpha/2}, \hat{q}_{1-\alpha/2}]$ 的比例应贴近名义置信度 $1-\alpha$（过低说明过度自信漏报尾部，过高说明过于保守）。
2. **平均区间宽度（Sharpness / MPIW）**：在覆盖率达标的前提下，区间越窄（越锐利）信息量越高。
3. **连续分级概率评分（CRPS，严格恰当评分规则 Strictly Proper Scoring Rule）**：对全部分位点积分，既惩罚中心偏离，也惩罚区间虚胖。当模型输出 $M$ 条等权情景样本 $\{x_1, \dots, x_M\}$、真实观测为 $y$ 时，离散 CRPS 有极其优雅的闭式计算式：

$$\operatorname{CRPS}\bigl(\{x_m\}_{m=1}^M, y\bigr) = \underbrace{\frac{1}{M}\sum_{m=1}^{M} |x_m - y|}_{\text{样本到真值的平均距离（准确度）}} - \underbrace{\frac{1}{2M^2}\sum_{m=1}^{M}\sum_{k=1}^{M} |x_m - x_k|}_{\frac{1}{2} \times \text{情景内部两两平均间距（离散距离扣减项）}}$$

利用排序后样本 $x_{(1)} \le \dots \le x_{(M)}$ 的线性时间公式 $\sum_{m,k}|x_m - x_k| = 2\sum_{i=1}^M (2i - M - 1)x_{(i)}$，即使 $M = 1{,}000$ 条轨迹也能在微秒级算完，复杂度从 $\mathcal{O}(M^2)$ 直降到 $\mathcal{O}(M \log M)$。

## 3. 边际分位数的两大盲区：跨时段耦合（G vs J）与跨变量协方差（155.375 元）

为什么拥有了完美的 24 小时逐时 $q_{0.10}, q_{0.50}, q_{0.90}$，依然不能直接做多时段优化？看两个铁证：

### 盲区一：同样边际分布下的跨时段相关性翻转（模型 G vs 模型 J）
考察连续两个小时 $(t_1, t_2)$ 的电价分布：
- **模型 G（强正自相关 / 持续高价）**：$50\%$ 概率走轨迹 `(100, 100)`，$50\%$ 概率走轨迹 `(500, 500)`；
- **模型 J（强负自相关 / 锯齿交替）**：$50\%$ 概率走轨迹 `(100, 500)`，$50\%$ 概率走轨迹 `(500, 100)`。

你单独检查 $t_1$ 或 $t_2$ 的任何边际分位数、均值（$300$）、方差、单步 Pinball 损失乃至单步 CRPS——**模型 G 和模型 J 的得分 100% 一模一样！**
但放进真实业务里结果天差地别：
- **先固定动作**。空电池在第一格充 1 MWh、第二格放 1 MWh，忽略损耗。J 两条路径分别赚 400 和亏 400，平均为 0。G 也是 0。
- **再允许观察后行动**。若首格价格已知且允许当格成交，J 中只在首格 100 时充电，第二格 500 时卖出，其余时候不动，期望收益 200。满电抵负荷是另一个问题，见[第 07 章](#/chapter/quantiles-risk)。
- **对连续两小时响应的 VPP / 最小开机 2h 的磨机**：两小时**同时遭遇 500 高价**的概率在 G 中是 **$50\%$**，在 J 中是 **$0\%$**；而**至少有一小时撞上 500 高价**的概率在 G 中是 **$50\%$**，在 J 中高达 **$100\%$**！

### 盲区二：负荷缺口与实时价差的正协方差（155.375 元占风险敞口 91.4%！）
回到江淮水泥 `18:00` 三情景基准（$H=8, K=350, P_{\text{DA}}=400, Q_{\text{DA}}=10\text{ MWh}$）：
- 温和（$p_1=0.55$）：实际负荷 $y_1=9$（缺口 $g_1 = -1$），实时价 $P_{\text{RT},1}=200$（价差 $d_1 = -200$）；
- 平常（$p_2=0.35$）：实际负荷 $y_2=10$（缺口 $g_2 = 0$），实时价 $P_{\text{RT},2}=450$（价差 $d_2 = +50$）；
- 高温（$p_3=0.10$）：实际负荷 $y_3=11$（缺口 $g_3 = +1$），实时价 $P_{\text{RT},3}=1000$（价差 $d_3 = +600$）。

为什么高温天最致命？因为**“工厂冷却负荷超预期多用电（$g>0$）”与“全网空调满负荷导致实时电价暴涨（$d>0$）”是同源高温驱动的强正相关事件**，而温和天“少用电（$g<0$）”又偏偏撞上“实时白菜价退钱少（$d<0$）”，两头都在往“多掏钱”的方向使劲！用概率期望恒等式 $\mathbb{E}[gd] = \mathbb{E}[g]\mathbb{E}[d] + \operatorname{Cov}(g, d)$ 精确拆账：

$$\mathbb{E}[g] = -0.45\text{ MWh}, \quad \mathbb{E}[d] = -32.5\text{ 元/MWh} \implies \mathbb{E}[g]\mathbb{E}[d] = \mathbf{14.625\text{ 元}}$$

$$\mathbb{E}[g \cdot d] = 0.55(-1)(-200) + 0.35(0)(50) + 0.10(+1)(600) = 110 + 0 + 60 = \mathbf{170.000\text{ 元}}$$

$$\operatorname{Cov}(g, d) = 170.000 - 14.625 = \mathbf{155.375\text{ 元}}$$

如果你让负荷组独立采样 100 条负荷轨迹、电价组独立采样 100 条电价轨迹，然后随机配对塞进优化器，你相当于强行令 $\operatorname{Cov}(g, d) = 0$，直接把 **$170\text{ 元}$ 真实偏差风险敞口里的 $155.375\text{ 元}$（高达 $91.4\%$！）凭空抹掉了**！而且无论按“固定日前支出 $3{,}600 + (-180 + 170) = 3{,}590\text{ 元}$”还是按“事后完美日前锚点 $3{,}420 + 170 = 3{,}590\text{ 元}$”核算，这 $155.375\text{ 元}$ 协方差都是真金白银记在账单上的期望成本。

## 4. 工程落地三步走：从边际分位数构造联合情景轨迹

在实盘研发中，按复杂度由浅入深有三条成熟的联合情景生成路线：

1. **路线 A（首月即可上线 · 强烈推荐入门标配）：历史相似日整日残差块自助采样（Day-Block Residual Bootstrap）**
   - 对过去 $N$ 个已完成结算的历史交易日 $i$，收集当时 `as-of` 点预测与实测值构成的 **48 维联合残差整日向量**：
     $$\mathbf{e}_i = \bigl(e_{i,1}^{\text{load}}, \dots, e_{i,24}^{\text{load}},\; e_{i,1}^{\text{spread}}, \dots, e_{i,24}^{\text{spread}}\bigr) \in \mathbb{R}^{48}$$
   - 预测明天时，根据明天 `as-of` 最高气温与日类型从历史库按高斯核权重抽样整日残差向量 $\mathbf{e}_{i_s}$ 叠加到明天点预测上。**一行复杂分布假设都不用写，天然 100% 保留了 24 小时跨时段波形连续性与同日负荷—价差正相关性！**
2. **路线 B（进阶统计标配）：经验分位数映射 + 高斯/藤 Copula（Gaussian / Schaake Shuffle Copula）**
   - 用 TSFM 或分位数 LightGBM 提供每一小时精细的异方差边际分位数函数 $\hat{F}_{t}^{-1}(u)$（准确捕捉明天大风或高温带来的方差膨胀），再用历史秩相关矩阵（Spearman / Schaake Shuffle）把标准正态联合样本映射为相关均匀分布 $(U_{s,1},\dots,U_{s,48})$，最后通过 $\hat{F}_t^{-1}(U_{s,t})$ 逆变换得到既满足最新边际宽度、又保留历史相关结构的联合轨迹。
3. **路线 C（前沿深度生成）：条件扩散模型 / 流匹配（Conditional Diffusion / Flow Matching）**
   - 以 `as-of` 气象预报、日历与近期历史窗口为条件 $c$，直接在 $\mathbb{R}^{24 \times 2}$ 联合轨迹空间学习条件分布 $p(\mathbf{y}^{\text{load}}, \mathbf{y}^{\text{price}} \mid c)$，适合拥有两年以上高频多节点数据的深度研究阶段，并应使用能量评分（Energy Score）或变差评分（Variogram Score）评估多维相关性保真度。

**函数或结构定义 · 需要另传业务输入**

```python
import numpy as np


def fast_ensemble_crps(scenarios: np.ndarray, y_true: float) -> float:
    """O(M log M) 精确计算单点离散样本集 CRPS。"""
    xs = np.sort(np.asarray(scenarios, dtype=float))
    m = len(xs)
    mae_term = float(np.mean(np.abs(xs - y_true)))
    idx = np.arange(1, m + 1, dtype=float)
    spread_term = float(np.sum((2.0 * idx - m - 1.0) * xs)) / (m * m)
    return mae_term - spread_term


def day_block_joint_bootstrap(
    point_load_24h: np.ndarray,      # [24] 明日负荷点预测
    point_spread_24h: np.ndarray,    # [24] 明日(实时-日前)价差点预测
    hist_load_resid: np.ndarray,     # [N_days, 24] 历史整日负荷残差库
    hist_spread_resid: np.ndarray,   # [N_days, 24] 历史整日价差残差库
    n_scenarios: int = 200,
    seed: int = 42,
) -> tuple[np.ndarray, np.ndarray]:
    """整日同步抽样历史 48 维联合残差块，天然锁住跨时段自相关与负荷-价差协方差。"""
    assert hist_load_resid.shape == hist_spread_resid.shape
    rng = np.random.default_rng(seed)
    chosen_days = rng.integers(0, len(hist_load_resid), size=n_scenarios)
    scen_load = np.clip(point_load_24h[None, :] + hist_load_resid[chosen_days], 0.0, None)
    scen_spread = point_spread_24h[None, :] + hist_spread_resid[chosen_days]
    return scen_load, scen_spread
```

## 5. 多维联合情景质量的三大定量诊断指标

当你用路线 A（整日残差块）或路线 B（Copula）生成了 $S = 200$ 条 48 维联合轨迹 $\mathbf{x}^{(1)}, \dots, \mathbf{x}^{(S)} \in \mathbb{R}^{48}$ 后，怎么定量证明它确实比“独立边际拼凑”更好？在测试集上同时检查以下三把尺子：

1. **能量评分（Energy Score，多维版严格恰当评分 CRPS）**：
   $$\operatorname{ES}(P, \mathbf{y}) = \frac{1}{S}\sum_{s=1}^{S} \|\mathbf{x}^{(s)} - \mathbf{y}\|_2 - \frac{1}{2S^2}\sum_{s=1}^{S}\sum_{k=1}^{S} \|\mathbf{x}^{(s)} - \mathbf{x}^{(k)}\|_2$$
   注意在拼接负荷（MWh）与电价（元/MWh）计算欧氏范数前，必须先按各自历史标准差做无量纲标准化，否则数值大 40 倍的电价维会彻底淹没负荷维！
2. **变差评分（Variogram Score，专门揪出模型 G vs 模型 J 这类跨时段相关性失真）**：
   $$\operatorname{VS}_p(P, \mathbf{y}) = \sum_{i=1}^{48}\sum_{j=1}^{48} w_{ij} \left( |y_i - y_j|^p - \frac{1}{S}\sum_{s=1}^{S} \bigl|x_i^{(s)} - x_j^{(s)}\bigr|^p \right)^2 \quad (\text{常取 } p = 0.5)$$
   如果某个生成模型把连续两小时高价的持续性打碎成了高频白噪声抖动，单步 CRPS 看不出破绽，但变差评分 $\operatorname{VS}_{0.5}$ 会立刻亮红灯报警！
3. **负荷—价差经验协方差保真比**：
   直接对比生成情景集在晚高峰（`17:00–21:00`）的样本协方差 $\widehat{\operatorname{Cov}}_{\text{scen}}(g_t, d_t)$ 与测试集真实经验协方差 $\widehat{\operatorname{Cov}}_{\text{real}}(g_t, d_t)$：合格的联合生成器保真比应落在 $[0.75, 1.25]$ 区间内，而独立边际采样该比值恒在 $0$ 附近徘徊。

## 6. 联合情景生成器投产前的五步自检清单

- **边际校准不退化**：对每一小时 $t=1,\dots,24$，从联合情景集提取的经验 $10\% \sim 90\%$ 区间覆盖率应落在名义值 $\pm 5\%$ 以内；
- **日内阶跃变差匹配**：生成轨迹的相邻小时一阶差分标准差 $\operatorname{std}(x_{t+1} - x_t)$ 与真实历史爬坡率分布一致，无虚假锯齿毛刺；
- **跨变量同步尖峰保留**：在气温排名前 $10\%$ 的高温测试日，生成轨迹的“负荷超均值且实时溢价为正”联合发生频率与历史实况吻合；
- **物理边界无越界**：所有情景的负荷值满足 $0 \le y_{t,s} \le P_{\text{transformer}}$，电价满足当期省内出清上下限约束；
- **随机种子确定性复现**：给定相同的 `snapshot_id` 与固定种子 `seed`，重跑生成的 $S \times 48$ 情景矩阵哈希值 100% 一致。
