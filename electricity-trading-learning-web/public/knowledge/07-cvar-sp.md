---
title: CVaR 线性化、非预见性与切换点
summary: 拆解均值—坏尾随机购电模型、分数权重截断算法及风险偏好 λ 的决策切换边界。
order: 1
section: 策略与上线
chapter: decision-opt
---

## 分数权重 CVaR 定义

将情景按成本从高到低排序，截取最坏 $(1-\alpha)$ 的概率质量求加权平均：

- $\alpha = 0.95$ 时，最坏 10% 情景本身就占满 5% 质量，因此 9 MWh 的 $\text{CVaR}_{95\%} = 5{,}200$ 元。
- $\alpha = 0.80$ 时，最坏 20% 须截取 10% 的 5,200 与 10% 的 3,650，得 $(0.1\times 5200 + 0.1\times 3650)/0.2 = 4{,}425$ 元。

## 推广到随机线性规划

$$\min \; E[C] + \lambda\left[\eta + \frac{1}{1-\alpha}\sum_s p_s z_s\right], \quad z_s \ge C_s - \eta,\; z_s \ge 0$$

两阶段模型必须满足**非预见性（non-anticipativity）**：第一阶段日前量决定时，不能窥探尚未揭晓的场景索引；同一决策节点在不同场景里必须共享同一个动作。
