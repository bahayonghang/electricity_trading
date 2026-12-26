---
title: Chronos-2、TimesFM 架构拆解：arcsinh 缩放、组注意力掩码与 Patch 契约
summary: 深入时序基础模型内部机制：拆解电价尖峰与负值下的 sinh 反变换、时间注意力与多变量组注意力掩码矩阵、13-Patch 滑窗对齐及微调防过拟合准则。
order: 8
section: 数据与预测
chapter: tsfm-benchmark
---

早期的第一代时序基础模型（如初代单变量 Chronos-T5 或早期单通道 PatchTST）应用到电力现货市场时，曾面临两大致命短板：**① 纯单变量推理看不见次日气象与风光出力预报（而在第 02 章我们已经证明净负荷直接决定边际出清阶梯！）；② 普通均值标准差归一化遇到现货电价的零值、负电价（$-50\text{ 元/MWh}$）和 $1,000\text{ 元/MWh}$ 尖峰毛刺时极易数值失真**。

以 **Chronos-2**（[arXiv:2510.15821](https://arxiv.org/abs/2510.15821)）和 **TimesFM**（[Google Research](https://github.com/google-research/timesfm)）为代表的新一代基础模型针对多变量协变量交互与重尾分布做了关键架构革新。本篇导读带你拆开黑盒，看清数据流过每一层时的数学运算与工程接入红线。

## 1. 面对负电价与十倍尖峰：鲁棒上下文缩放与 $\text{arcsinh} / \sinh$ 可逆变换

工业负荷一直在正数区间平稳波动，但现货电价既有午间深谷的 $-50\text{ 元/MWh}$，又有晚高峰阻塞时的 $+1,000\text{ 元/MWh}$。
- 为什么**绝对不能对电价直接取对数 $\ln(P_t)$**？因为当 $P_t \le 0$ 时 $\ln(P_t)$ 直接出现 `NaN` 崩溃！
- 为什么**普通 Z-score 在尖峰周会扭曲平段电价**？如果过去 7 天里出现过两次 $1,500\text{ 元/MWh}$ 极端毛刺，标准差 $\sigma$ 会暴涨，导致正常的 $250\sim 380\text{ 元/MWh}$ 波动被压缩成几乎平直的一条线。

Chronos-2 等现代架构采用**仅基于历史上下文窗口 $Y_{\text{hist}}$（长度 $L$）计算的鲁棒位置-尺度归一化 + 反双曲正弦压缩（$\text{arcsinh}$）**：

1. **前向归一化与重尾对数级压缩（进入编码器前）**：
   先在当前样本自己的历史可见窗口 $y_{1:L}$ 上求中位数（或均值）$m_{\text{ctx}}$ 与四分位距/尺度 $s_{\text{ctx}} = \max(\text{IQR}(y_{1:L}), \epsilon)$（**注意：严禁把未来测试期 $y_{L+1:L+H}$ 掺入 $m_{\text{ctx}}, s_{\text{ctx}}$ 的计算！**）：
   $$\tilde{y}_t = \text{arcsinh}\!\left(\frac{y_t - m_{\text{ctx}}}{s_{\text{ctx}}}\right) = \ln\!\left(z_t + \sqrt{z_t^2 + 1}\right), \qquad z_t = \frac{y_t - m_{\text{ctx}}}{s_{\text{ctx}}}$$
   看 $\text{arcsinh}(z)$ 的绝妙数学性质：在 $z \approx 0$ 附近几乎是严格线性的（$\text{arcsinh}(z) \approx z$），**支持任意正数、零和负数平滑穿过原点**；而在 $|z| \gg 1$ 的正负极端尖峰处自动变成对数增长 $\pm \ln(2|z|)$，温柔地驯服十倍电价毛刺！
2. **输出端精确反变换（进入结算公式前必须执行！）**：
   模型输出归一化空间下的第 $\tau$ 分位数预测 $\hat{\tilde{q}}_{\tau, L+h}$ 后，利用单调递增函数做分位数等变映射（Quantile Equivariance：严格单调递增变换 $g$ 满足 $Q_\tau(g(Y)) = g(Q_\tau(Y))$！），精确还原回物理量纲（$\text{MWh}$ 或 $\text{元/MWh}$）：

$$\hat{q}_{\tau, L+h} = m_{\text{ctx}} + s_{\text{ctx}} \cdot \sinh\!\big(\hat{\tilde{q}}_{\tau, L+h}\big)$$

> **警钟**：虽然**分位数 $q_\tau$** 在非线性严格单调变换 $\sinh(\cdot)$ 下保持精确不变（$g(Q_\tau) = Q_\tau(g)$），但**数学期望（均值）不满足詹森不等式等号**（$\sinh(\mathbb{E}[\tilde{Y}]) \neq \mathbb{E}[\sinh(\tilde{Y})]$）！因此若下游需要期望电价，应当从还原回物理单位后的 21 组分位数梯形积分（或采样轨迹求均值）获得，而不要直接把压缩空间均值代进 $\sinh$ 当期望！

## 2. Patch 切块编码与双维注意力（Time Attention + Group Attention）

假设针对某交易主体预测次日 $H = 24\text{ 小时}$ 电价，历史窗口取 $L = 168\text{ 小时}$（7 天），同时配有两路协变量：
- **仅历史已知协变量（Past-only Covariates）** $X_{\text{hist}}$：如过去 168 小时全省实际实时阻塞价差（明天还没发生，未来 24h 没有值）；
- **截止前已知未来协变量（Known Future Covariates as-of）** $X_{\text{future\_asof}}$：如次日星期/节假日日历编码，以及在 $D-1$ `09:30` 前已入库的次日 24h 气温与省调风光出力预报。

### 2.1 Patch 滑窗索引精确核对
设历史滑窗块长 $P = 24$、步长 $S = 12$：
$$N_{\text{patch}} = \left\lfloor \frac{168 - 24}{12} \right\rfloor + 1 = 13\text{ 个历史块}$$
若序列长度 $L$ 不能被步长整除（例如刚并网的新场站只有 $L = 100\text{ 小时}$ 历史），工程实现通常在序列**最左端（最久远端）补零并拼上二进制有效掩码通道 `padding_mask`**，使得最后一个 Patch 的右边界永远精确对齐紧贴 `decision_at` 的最新一个已知小时！

### 2.2 时间注意力 vs 组注意力（Group Attention）掩码矩阵

Chronos-2 之所以能把单变量与任意数量的多变量协变量装进同一套预训练权重，靠的是交替堆叠的两类自注意力层：

| 注意力层维度 | 注意力作用轴（谁和谁交互？） | 掩码（Attention Mask）如何保护因果与缺失？ | 物理直觉（在电力交易里学到了什么？） |
| :--- | :--- | :--- | :--- |
| **1. 时间注意力（Time Attention）** | 固定单个通道 $c$，在该通道的 `历史 Patch 1..N` 与 `未来占位 Patch` 之间做序列注意力 | 屏蔽左端补齐的空洞 `padding_mask`；目标通道的未来块在输入端填入专用的 `[MASK]` 嵌入向量 | 提取日内双峰波形、昨日/上周同小时自回归惯性与趋势 |
| **2. 组注意力（Group Attention）** | 固定同一个时间块位置 $k$，在同一组（Group）内的 **[目标电价块, 历史气温/未来气温预报块, 风光出力预报块]** 通道之间做横向交互 | 若某路仅历史已知协变量在未来块位置无值，组注意力掩码自动将该通道在未来步置为不可见；断流协变量同样按掩码动态屏蔽 | 学出“同一时刻光伏预报冲高 $\to$ 压低电价块分位数”“高温预报 $+38^\circ\text{C} \to$ 拉宽电价上尾 `p90−p50` 开口”！ |

此外，组注意力还支持把**同一供区内多座高度相关的工厂负荷序列**打包进同一个 Group 联合推理（Cross-series Group Sharing），老厂丰富的历史波形可以直接帮刚接入两周的新厂稳定分位数估计。

## 3. 多分位数输出头与“分位数交叉（Quantile Crossing）”修复

Chronos-2 默认一次性输出多达 21 个分位水平（例如 $\mathcal{T} = \{0.01, 0.05, 0.10, \dots, 0.50, \dots, 0.90, 0.95, 0.99\}$），训练损失为所有分位点上的多步平均 Pinball 损失：

$$\mathcal{L}_{\text{total}} = \frac{1}{H \cdot |\mathcal{T}|} \sum_{h=1}^{H} \sum_{\tau \in \mathcal{T}} L_\tau\big(\tilde{y}_{L+h},\; \hat{\tilde{q}}_{\tau, L+h}\big)$$

在自由多头回归（包括独立训练 3 棵 `tau=0.1, 0.5, 0.9` 的 LightGBM 树！）中，偶尔会出现尴尬的**分位数交叉反常（Quantile Crossing）**：比如模型算出某小时 $\hat{q}_{0.90} = 340$ 居然比中位数 $\hat{q}_{0.50} = 345$ 还小！
- **生产必加的确定性单调重排层（Isotonic / Sort Rearrangement）**：Chernozhukov 等人严格证明过，在物理单位还原后对同一时刻的一组分位预测做一次简单的**按 $\tau$ 升序重排（`np.maximum.accumulate` 或 `np.sort`）**，不仅 100% 消除分位数交叉，而且数学上保证**重排后的综合 Pinball 损失只减不增**！

## 4. 零样本（Zero-shot）vs 微调（Fine-tuning）怎么选才不反噬？

很多团队一拿到开源 TSFM 就迫不及待在本地几十天的小样本上全参数微调，结果把预训练好不容易学到的极端尖峰泛化能力全调丢了（灾难性遗忘）。请按以下样本量标尺决策：

1. **本地干净对齐样本 $< 6\text{ 个月}$（约 4,300 小时）**：
   **坚决用零样本推理 + 第 10 章保形残差区间校准 + 与 LEAR 线性强基线做加权集成**！不要动大模型主干参数，把精力花在打磨 `X_future_asof` 的准确性上。
2. **本地多站点累计样本 $\ge 1\sim 2\text{ 年}$ 且规则稳定**：
   可采用低秩适配（LoRA）或冻结底层特征提取块、仅微调顶层分位数输出头，并在**从未参与微调的留出极端高温/寒潮月**上对比零样本原版，只有当尖峰切片 CRPS 和下游 A/B/C/D 模拟账单同时胜出时才准许替换。

## 5. 标准张量契约自检代码（接入任何 TSFM 前必跑断言）

```python
import numpy as np


def validate_tsfm_asof_batch(
    y_hist: np.ndarray,          # [B, L, 1]
    x_hist: np.ndarray,          # [B, L, C_h]
    x_future_asof: np.ndarray,   # [B, H, C_f]
    quantiles_out: np.ndarray,   # [B, H, K] 经 sinh 逆还原后的物理单位分位数
    tau_grid: np.ndarray,        # [K] 严格递增 (0, 1)
) -> np.ndarray:
    """校验 TSFM 输入输出张量形状、NaN 安全性并执行无损单调防交叉重排。"""
    b, l_ctx, one = y_hist.shape
    _, h_pred, _ = x_future_asof.shape
    k_q = len(tau_grid)

    assert one == 1 and l_ctx >= 24, f"上下文窗口过短或目标维错误: {y_hist.shape}"
    assert x_hist.shape[:2] == (b, l_ctx), "历史协变量时间轴未对齐 Y_hist"
    assert quantiles_out.shape == (b, h_pred, k_q), "输出分位数张量维度不匹配"
    assert np.all(np.diff(tau_grid) > 0), "分位点网格 tau_grid 必须严格递增"
    assert np.all(np.isfinite(y_hist)) and np.all(np.isfinite(quantiles_out)), "检测到 NaN/Inf 未拦截！"

    # 单调非递减排序修复潜在的 Quantile Crossing（保证 Pinball 损失不劣化）
    repaired = np.sort(quantiles_out, axis=-1)
    return repaired


if __name__ == "__main__":
    rng = np.random.default_rng(42)
    raw_q = rng.normal(loc=350.0, scale=40.0, size=(4, 24, 3))
    fixed_q = validate_tsfm_asof_batch(
        y_hist=np.ones((4, 168, 1)) * 320.0,
        x_hist=np.zeros((4, 168, 2)),
        x_future_asof=np.zeros((4, 24, 2)),
        quantiles_out=raw_q,
        tau_grid=np.array([0.1, 0.5, 0.9]),
    )
    assert np.all(fixed_q[..., 0] <= fixed_q[..., 1]) and np.all(fixed_q[..., 1] <= fixed_q[..., 2])
    print("TSFM 张量契约与单调分位数校验通过！")
```

## 6. 零样本调用 vs 参数高效微调（LoRA）的选型决策树

在实际电力交易排期中，究竟该直接调用 Chronos-2 / TimesFM 的零样本推理，还是投入 GPU 做微调？可以遵循以下四步量化判据：

| 业务阶段与数据规模 | 推荐方案 | 核心技术考量 | 预期耗时与算力成本 |
| :--- | :--- | :--- | :--- |
| **新站点冷启动（历史 $< 30$ 天）** | **TSFM 零样本（仅历史）+ 季节基线融合** | 样本量不足以拟合 GBDT 或微调权重，强行微调极易在单一天气模态上过拟合 | CPU 或单卡分钟级完成推理 |
| **常规省内电价/园区负荷（$3 \sim 12$ 个月）** | **Chronos-2（带同口径 `as-of` 气象协变量）+ L1-LEAR / LightGBM 线性分位组合** | 基座模型捕捉平滑多尺度周期，表格树模型/LEAR 精准响应节假日编码与极端温度折点 | 单机 CPU 跑树模型 + TSFM 批量推理 |
| **拥有多园区/多母线同构曲线（$> 1$ 年、数十条序列）** | **冻结编码器主干 + 顶层输出头 / LoRA 微调 + 保形残差校准** | 多序列跨组注意力能学到本省午间光伏深谷与晚高峰爬坡的地域共性波形 | 单张 24GB 显卡数小时离线训练 |
| **省内刚发生重大结算/限价规则切换（换版 $< 2$ 周）** | **暂停历史微调权重，切回短期滑窗零样本 + 物理边界截断** | 旧规则下微调出的价格分布已发生概念漂移，零样本上下文自适应反而比僵化的旧微调头更快适应新均值 | 零训练开销，配置秒级切换 |

### 工程上线前的最后一道保险：分位数交叉修复与上下限物理裁剪
任何神经网络（包括 TSFM）输出的分位数向量 $\hat{q}_{\tau_1}, \dots, \hat{q}_{\tau_K}$ 在极端分布外推时都可能偶发轻微交叉（如 $\hat{q}_{0.50} > \hat{q}_{0.55}$）或越过省内出清限价上下界。在写入 `issued_forecasts` 审计表之前，务必先执行 `np.sort` 单调非递减重排（数学上可严格证明单调重排不会增大任何分位点的 Pinball 损失），再按当期生效的省内现货价格上下限（或电表物理装机容量 $[0, P_{\max}]$）做确定性裁剪。

## 7. 常见线上推理工程踩坑 FAQ

- **问：输入序列长度不是 Patch 步长（如 16）的整数倍怎么办？**
  答：在序列左侧（最古老历史端）用有效均值掩码（Attention Mask Padding）补齐，绝不能在右侧（靠近 `decision_at` 的最新观测端）补零，否则最新一格 Patch 的局部能量形态会被硬生生拉扁！
- **问：历史窗口里有一段 3 小时电表通信中断（`NaN`），能直接线性插值连过去吗？**
  答：绝对禁止在训练/回放时拿中断之后的未来真实读数做双向插值！只允许用中断时刻之前的历史值前向保持（Forward Fill）或上周同小时季节值填充，并同步把缺失掩码通道 `missing_mask = 1` 传给下游校准层。
- **问：为什么本地 GPU 测出来 24 步分位数很准，部署到 CPU 容器后偶尔和回放对不上？**
  答：检查采样型基座（如初代自回归采样模式）是否固定了确定性随机种子，或优先选用直接输出确定性分位数网格（Direct Quantile Head，如 Chronos-2）的推理接口，消除蒙特卡洛抽样方差。
