---
title: 三时钟数据合同与 as-of join
summary: 区分 valid_at、published_at 与 available_at，避免在历史回放中错选尚未入库的新版本。
order: 1
section: 数据与预测
chapter: asof-cutoff
---

即使线上和线下使用同一段特征代码，只要历史回放没有严格保存数据真正入库可用的时刻，模型仍可能静默偷看未来。

## 三个必须落表的时钟

1. `valid_at`：这条数据描述哪一个目标交割时段（如 `D 日 18:00–19:00`）。
2. `available_at`：对系统而言，哪一刻已经发布、接收、落库并可供读取。
3. `decision_at`：哪一刻锁定输入快照并作出预测/申报决定。

> 特别陷阱：`published_at <= decision_at` **并不安全**！如果天气预报 v2 在 `09:25` 发布、`09:35` 才完成接收落库，在 `09:30` 决策时它仍不可见。

## Python 标准口径

```python
def latest_asof(records, cutoff):
    eligible = [row for row in records if row[0] <= cutoff]
    return max(eligible, key=lambda row: (row[0], row[1])) if eligible else None
```

同秒并发到达两条版本时，还需要显式约定按版本号或接收序列号仲裁，保证回放确定可复现。数据库统一存 UTC 时，须同步保存市场本地时间、时段号与时区以防夏令时和日切错误。
