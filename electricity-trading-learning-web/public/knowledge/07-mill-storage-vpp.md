---
title: 粉磨 MILP、储能效率与 VPP 基线
summary: 把工业柔性物理约束写进混合整数线性规划：料仓状态方程、二元启动松弛、最小连续开机、往返效率损耗与 VPP 连续履约红线。
order: 2
section: 策略与上线
chapter: industrial-flex
---

在电力现货与需求响应业务中，最让车间主任反感的汇报莫过于：“算法算出来明天下午最便宜，建议把全厂设备都挪到下午开！”——如果不把工业现场的**设备不可中断基荷、中间料仓缓冲边界、启停机械损耗和电池往返折旧**先写成死硬的数学不等式约束，优化器算出的“省钱方案”在现场就是一张废纸。这篇导读把江淮水泥车间与储能/VPP 的全套混合整数线性规划（MILP）建模细节与全部 $16$ 组状态枚举底牌一次性摊开。

## 1. 水泥粉磨移峰 MILP 的完整数学模型与 16 状态全景表

江淮水泥有两大核心耗电工段：**熟料烧成回转窑**（$1{,}450\,^\circ\text{C}$ 连续热工过程，停窑会导致耐火砖炸裂与巨大燃料损失，视为**绝对刚性基荷**）和**水泥粉磨球磨机**（常温物理破碎，前后接熟料库与成品水泥粉仓，天然是一座“固体蓄水池”）。

### 1.1 标准 MILP 变量与四大线性不等式组
对规划窗口 $t \in \{1, \dots, T\}$（教学基准 $T=4$ 小时，电价 $p = [360, 480, 160, 230]\text{ 元/MWh}$，发货需求 $d = [0, 40, 0, 40]\text{ t}$），定义开机二元变量 $x_t \in \{0, 1\}$（开机功率 $P_{\text{mill}} = 2\text{ MW}$，单小时耗电 $2\text{ MWh}$、产水泥 $r = 40\text{ t}$）、启动指示变量 $u_t \ge 0$ 与期末库存变量 $I_t \in \mathbb{R}$：

$$\min_{\mathbf{x},\, \mathbf{u},\, \mathbf{I}} \; \sum_{t=1}^{T} \bigl( P_{\text{mill}} p_t x_t + c_{\text{start}} u_t \bigr)$$

1. **物料守恒状态方程（约定先生产入仓、后提货出库）**：
   $$I_t = I_{t-1} + r x_t - d_t \quad (\forall t = 1,\dots,T), \qquad I_0 = 0,\quad I_T = 0$$
2. **料仓物理安全边界（防断货违约与防爆仓冒顶）**：
   $$0 \le I_t \le I_{\max} = 80\text{ t} \quad (\forall t = 1,\dots,T)$$
3. **冷态启动计数紧线性化（无需把 $u_t$ 声明为整数！）**：
   $$u_t \ge x_t - x_{t-1}, \quad u_t \ge 0 \quad (\forall t = 1,\dots,T,\; \text{设初始停机 } x_0 = 0)$$
   因为目标函数中启动成本系数 $c_{\text{start}} > 0$，最小化会自动把 $u_t$ 压紧到 $\max(x_t - x_{t-1}, 0) \in \{0, 1\}$，减少一半整数分支变量！
4. **最小连续开机时长约束（`min_up` $= L_{\text{up}}$，保护高压电机轴瓦与粉磨级配稳定）**：
   $$\sum_{\tau = t}^{\min(t + L_{\text{up}} - 1,\, T)} x_\tau \ge \min(L_{\text{up}},\, T - t + 1) \cdot u_t \quad (\forall t = 1,\dots,T)$$

若不得跨日，最后不足最小运行时长的时刻禁止启动。程序还限制启动不超过本期运行状态和上期停机状态，即使启动费为零也能精确识别启动。

### 1.2 4 小时全部可行解与典型违约反例对账表
由于总发货需求 $\sum d_t = 80\text{ t}$ 且要求期末清空 $I_4 = 0$，任何可行方案都必须恰好开机 **2 个小时**（**总耗电量恒为 $2\text{ MW} \times 2\text{ h} = 4\text{ MWh}$——移峰省的是电费单价差，绝不是少用了电！**）。在 $\binom{4}{2} = 6$ 种开两小时的组合中：

| 开机序列 $(x_1,x_2,x_3,x_4)$ | 期末库存轨迹 $(I_1,I_2,I_3,I_4)$（t） | 库容可行性 | 启动次数 | 纯电费（元） | 总成本（$c_{\text{start}}=80$, `min_up=1`） | 总成本（`min_up=2`, $c_{\text{start}}=80$） | 总成本（$c_{\text{start}}=250$, `min_up=1`） |
|---|---|---|---:|---:|---:|---:|---:|
| **`(1, 0, 1, 0)`** | `(40, 0, 40, 0)` | **可行** | 2 次 | `720 + 320 = 1,040` | **`1,200`（全局最优）** | 违反连续 2h 开机 | `1,540`（次优） |
| **`(0, 1, 1, 0)`** | `(0, 0, 40, 0)` | **可行** | 1 次 | `960 + 320 = 1,280` | `1,360` | **`1,360`（全局最优）** | **`1,530`（全局最优）** |
| `(1, 0, 0, 1)` | `(40, 0, 0, 0)` | **可行** | 2 次 | `720 + 460 = 1,180` | `1,340` | 违反连续 2h 开机 | `1,680` |
| `(0, 1, 0, 1)` | `(0, 0, 0, 0)` | **可行** | 2 次 | `960 + 460 = 1,420` | `1,580` | 违反连续 2h 开机 | `1,920` |
| `(1, 1, 0, 0)` | `(40, 40, 40, 0)` | **可行** | 1 次 | `720 + 960 = 1,680` | `1,760` | `1,760` | `1,930` |
| **`(0, 0, 1, 1)`（贪心陷阱）** | `(0, -40, 0, 0)` | **断货违约！** | 1 次 | `320 + 460 = 780` | 账面 `860`（淘汰！） | 淘汰！ | 淘汰！ |

看最后一行：只挑便宜电价排序的贪心算法一定会选 `(0, 0, 1, 1)`（账面仅 $860$ 元），结果第 2 小时末客户罐车来拉货时料仓欠货 $-40\text{ t}$，现场直接停工索赔！

## 2. 工商业储能充放套利：往返效率、循环折旧与禁止同时充放

工商业储能（如厂区 $2\text{ MW} / 4\text{ MWh}$ 磷酸铁锂电柜）绝不是无损理想电容。以“从电网充入 $1\text{ MWh}$ 电量”为核算基准，设充电效率为 $\eta_{\text{chg}}$、放电效率为 $\eta_{\text{dis}}$（往返效率 $\eta_{\text{rt}} = \eta_{\text{chg}}\eta_{\text{dis}}$），单位放电循环折旧成本为 $c_{\text{deg}}$（单位：元/MWh，如 $50\text{ 元/MWh} = 0.05\text{ 元/kWh}$）：
- 充入 $1\text{ MWh}$ 支付充电电费 $P_{\text{chg}}$，存入电芯电量为 $\eta_{\text{chg}}\text{ MWh}$；
- 放电时真正送到厂区母线抵扣高价电的净电量仅为 $\eta_{\text{rt}} = \eta_{\text{chg}}\eta_{\text{dis}}\text{ MWh}$，每放出 $1\text{ MWh}$ 产生抵扣价值 $P_{\text{dis}}$ 同时扣除折旧 $c_{\text{deg}}$；
- 因此单次充入 $1\text{ MWh}$ 的**真实净收益公式**与**保本临界放电价 $P_{\text{dis}}^*$** 为：

$$\pi_{\text{net}} = \eta_{\text{chg}}\eta_{\text{dis}}\bigl(P_{\text{dis}} - c_{\text{deg}}\bigr) - P_{\text{chg}}, \qquad P_{\text{dis}}^* = \frac{P_{\text{chg}}}{\eta_{\text{chg}}\eta_{\text{dis}}} + c_{\text{deg}}$$

牢记三组锚点数字（固定 $P_{\text{chg}} = 180\text{ 元/MWh}, c_{\text{deg}} = 50\text{ 元/MWh}$）：
1. **健康电池（$\eta_{\text{chg}}=\eta_{\text{dis}}=0.90 \implies \eta_{\text{rt}}=0.81$）**：保本放电价 $P_{\text{dis}}^* = 180/0.81 + 50 = 222.22 + 50 = \mathbf{272.22\text{ 元/MWh}}$！当晚高峰 $P_{\text{dis}}=450$ 时净赚 **$+144.00\text{ 元}$**；而当午后小高峰 $P_{\text{dis}}=260$ 时，虽然表面毛价差有 $260 - 180 = +80\text{ 元}$，实盘却净亏 **$-9.90\text{ 元}$**！
2. **老化/高倍率退化电池（$\eta_{\text{chg}}=\eta_{\text{dis}}=0.80 \implies \eta_{\text{rt}}=0.64$）**：保本放电价陡升至 $180/0.64 + 50 = \mathbf{331.25\text{ 元/MWh}}$；在 $P_{\text{dis}}=400$ 时净收益仅为 **$+44.00\text{ 元}$**。
3. **MILP 防同时充放互斥约束**：当电价可能出现负值（$P_t < 0$）时，若不加二元互斥锁 $b_t^{\text{chg}} \in \{0, 1\}$（令 $0 \le P_t^{\text{chg}} \le \bar{P} b_t^{\text{chg}}$ 且 $0 \le P_t^{\text{dis}} \le \bar{P}(1 - b_t^{\text{chg}})$），普通 LP 会利用 $(1 - \eta_{\text{rt}}) > 0$ 的损耗在负电价时段“一边充电一边放电白烧电骗补贴”，这在物理变流器（PCS）上完全不可执行！

## 3. 虚拟电厂（VPP）聚合红线与“排产—报单”批零联动闭环

根据《发改能源〔2025〕357 号》及安徽 2027 年实施细则，将水泥磨机与园区储能聚合成虚拟电厂参与现货或辅助服务时，必须写死三条工程铁律：
1. **电气拓扑边界**。现货资源原则上同一出清节点，跨节点例外须核当地条件和许可。供电电压等级不能单独作为许可。
2. **逐时段连续达标（严禁拿均值糊弄）**：基线 $10\text{ MW}$，连续两小时实测负荷 $(10, 8)\text{ MW}$，逐时削减量为 $(0, 2)\text{ MW}$。虽然两小时平均削减了 $1.0\text{ MW}$，但第 1 小时响应为 $0 < 1\text{ MW}$，直接判定**连续响应失败**！同时严禁为抬高次日基准线而在前几日故意空转磨机“注水造基线”，各省细则均设有反基线操纵审计条款。
3. **最容易漏掉的批零联动一步**：当车间采纳了算法建议，把明天 `10:00` 的球磨机挪到 `13:00` 开机后，工厂全天的真实用电曲线已经改变了 `[-2 MWh @ 10:00, +2 MWh @ 13:00]`！**必须立刻触发事件回调，同步刷新售电公司明天提交给交易平台的日前申报曲线 $\mathbf{Q}_{\text{DA}}$**——否则车间拼命移峰省下的钱，转头就会在批发侧变成未同步报单导致的实时偏差亏损！

**函数或结构定义 · 需要另传业务输入**

```python
import numpy as np
from scipy.optimize import Bounds, LinearConstraint, milp


def solve_cement_mill_milp(
    prices: list[float],
    demands: list[float],
    power_mw: float = 2.0,
    rate_tph: float = 40.0,
    silo_max: float = 80.0,
    startup_cost: float = 80.0,
    min_up: int = 1,
) -> tuple[float, tuple[int, ...]]:
    """用 SciPy HiGHS 精确求解带库容边界、启动费与最小连续开机的粉磨排产 MILP。"""
    t_len = len(prices)
    # 变量排列: [x_0..x_{T-1} (binary), u_0..u_{T-1} (continuous >=0)]
    c = np.array([power_mw * p for p in prices] + [startup_cost] * t_len, dtype=float)
    integrality = np.array([1] * t_len + [0] * t_len)
    lb = np.zeros(2 * t_len)
    ub = np.array([1.0] * t_len + [1.0] * t_len)

    rows, lhs, rhs = [], [], []
    cum_d = np.cumsum(demands)
    # 1. 库容约束: 0 <= sum_{k<=t} rate*x_k - cum_d[t] <= silo_max, 且期末 I_{T-1} == 0
    for t in range(t_len):
        row = np.zeros(2 * t_len)
        row[: t + 1] = rate_tph
        rows.append(row)
        lhs.append(float(cum_d[t]))
        rhs.append(float(cum_d[t]) if t == t_len - 1 else float(cum_d[t] + silo_max))
    # 2. 启动指示: x_t - x_{t-1} - u_t <= 0
    for t in range(t_len):
        row = np.zeros(2 * t_len)
        row[t] = 1.0
        if t > 0:
            row[t - 1] = -1.0
        row[t_len + t] = -1.0
        rows.append(row)
        lhs.append(-np.inf)
        rhs.append(0.0)
    # 3. 最小连续开机: sum_{tau=t..end} x_tau - L_eff * u_t >= 0
    for t in range(t_len):
        end = min(t + min_up, t_len)
        l_eff = end - t
        row = np.zeros(2 * t_len)
        row[t:end] = 1.0
        row[t_len + t] = -float(l_eff)
        rows.append(row)
        lhs.append(0.0)
        rhs.append(np.inf)

    res = milp(c=c, integrality=integrality, bounds=Bounds(lb, ub), constraints=LinearConstraint(np.array(rows), lhs, rhs))
    assert res.success, res.message
    sched = tuple(int(round(v)) for v in res.x[:t_len])
    return float(round(res.fun, 4)), sched
```

## 4. 工业车间柔性接入前的“现场五问”安全勘查表

在把上述 `solve_cement_mill_milp` 部署到任何一家真实水泥、化工或冷链工厂之前，算法工程师必须和驻厂电气/工艺工程师逐条签字确认以下 5 项现场物理边界：

1. **上下游耦合死锁检查**：球磨机停机 4 小时期间，上游熟料库会不会憋满冒顶？下游散装水泥发运罐车在早高峰 `08:00–10:00` 的瞬时最大提货速率是多少吨/小时？
2. **避峰让电与变压器最大需量联动**：厂区两部制电价若是按“当月 15 分钟最大需量（40.8 元/kW·月）”计费，多台磨机与储能充电**绝对不能在同一个低谷小时扎堆满功率齐开**！一旦某 15 分钟总功率冲破当月需量天花板 $1{,}000\text{ kW}$，省下的几百块谷电费瞬间就会赔进去 $40{,}800\text{ 元}$ 的整月需量基本电费！
3. **高压开关柜机械寿命与日启停上限**：高压大功率球磨机频繁直接启停会引起绕组温升与电网电压暂降，现场通常规定**单台磨机 24 小时内累计启动次数 $\sum_{t=1}^{24} u_t \le 2\text{ 次}$**，且停机后须满足最小冷却间隔 `min_down` $\ge 2\text{ 小时}$。
4. **厂用电自发光伏消纳优先级**：若厂房屋顶铺有自发自用分布式光伏，午间 `11:00–14:00` 开磨机优先吃掉的是边际成本近乎为 $0$（免输配电费与系统运行费！）的厂内余电，经济优先级往往高于单纯看批发侧现货电价。
5. **DCS 手动急停优先权**：优化系统下发的永远是“排班建议时刻表”，车间中控室 DCS 必须保留无条件本地手动超驰（Local Override）权限；一旦现场主机轴承温度高报跳闸，状态信号须在 5 分钟内回传交易台以评估日内偏差敞口。
