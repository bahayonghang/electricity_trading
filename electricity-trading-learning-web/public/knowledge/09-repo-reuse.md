---
title: 联动 Power Trading Atlas 与 IndustryTSLib
summary: 如何分工复用已有电力课表与时序库，以及按阶段接入合成、公开和脱敏数据的顺序。
order: 5
section: 策略与上线
chapter: audit-replay
---

## 两个项目的清晰分工

- **[Power Trading Atlas](https://github.com/bahayonghang/learning-docs-web/tree/main/src/power-trading)**：补电力出清、阻塞、采购覆盖与结算基础课表（注意其基线为 2026-11-15，安徽 2027 年方案单独核对）。
- **[IndustryTSLib](https://github.com/bahayonghang/industrytslib)**：负责等口径外生变量、分位数输出与磁盘重载一致性测试；电力结算、策略与账单放在模型流水线之外。

## 数据接入三步走

1. **合成数据先测规则**：覆盖负偏差、价格翻转、晚到数据、边界约束、不可行库存。
2. **公开数据测拼接与时钟**：先选单一分区（如 [ISO-NE](https://www.iso-ne.com/isoexpress/web/reports/load-and-demand/-/tree/zone-info) 或 [NYISO](https://mis.nyiso.com/public/menu.htm)）完整时段，不跨节点混拼。
3. **授权后迁入脱敏样例**：仅在许可环境处理内部合同与客户记录，公开仓库只放合成或公开数据。
