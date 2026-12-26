---
title: 五表审计追踪与 A/B/C/D 归因
summary: 设计从决策请求到实际账单的可复跑 Schema，以及单变量归因对照实验矩阵。
order: 4
section: 策略与上线
chapter: audit-replay
---

## 五表核心追踪键

- **决策请求**：`case_id, market, role, delivery_slot, decision_at, cutoff_rule_id`
- **特征快照**：`feature_name, valid_at, available_at, source_version, value, unit, missing_flag`
- **发行预测**：`target, horizon, quantiles/scenario_id, model_version, issued_at, feature_snapshot_id`
- **策略结果**：`policy_version, rule_version, proposed_qty, constraints, approve_state, executed_qty`
- **实际与账单**：`realized_qty, actual_price_source, final_version, component_id, amount, currency`

## 四组单变量归因对照

| 对照组 | 固定 | 仅改变 | 检验的问题 |
|---|---|---|---|
| A | 结算器与测试日期 | 历史规则/季节基线 | 是否优于业务现状 |
| B | 风险权重与动作边界 | 换成强基线预测 | 数据 + 强基线能做到哪 |
| C | 约束、场景与动作边界 | 仅换为 TSFM 预测 | 大模型有无边际增益 |
| D | 预测、场景与样本 | 仅改风险目标与 λ | 风险优化是否稳降坏尾 |

建议将“建议量、批准量、实际成交量”分开落表，且硬约束违约方案不得进入可部署排名。
