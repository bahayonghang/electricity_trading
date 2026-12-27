---
title: 四时钟双时态数据合同与 DuckDB / Polars as-of join 实战
summary: 用双时态数据库（Bitemporal Modeling）彻底理顺 valid_at、published_at、available_at 与 label_available_at，提供可直接复用的 DuckDB、Polars 与 Pandas 代码模板。
order: 6
section: 数据与预测
chapter: asof-cutoff
---

在第 05 章主干教程中，我们确立了电力交易特征工程的第一铁律：**外部发布时间（`published_at`）不等于你的数据库可读时间（`available_at`），一切历史特征回放必须严格满足 `available_at <= decision_at`**。

但在真实工业互联网数仓里，数据量动辄上亿行（几百家工商业用户 $\times$ 96 点分表计量 $\times$ 每日 4 轮数值天气预报滚动覆盖 $\times$ 365 天）。如果每构造一天的训练样本都写嵌套 Python `for` 循环去过滤时间，跑一次 90 天回测就要花几个小时。这篇导读直接给你**毫秒级向量化的双时态（Bitemporal）建表规范与 `DuckDB` / `Polars` / `Pandas` 三套生产级 `as-of join` 代码模板**。

## 1. 为什么普通时序表一做回测就泄漏？—— 单时态 vs 双时态建模

绝大多数初级数仓把天气预报表设计成**单时态覆盖表（Single-temporal Overwrite Table）**：
- 主键设为 `(grid_id, valid_at)`；
- 早上 `07:10` 收到 `v1 (32℃)` 执行 `INSERT`；
- 早上 `09:35` 收到 `v2 (36℃)` 直接执行 `UPSERT / ON CONFLICT DO UPDATE SET temp_c = 36`；
- 第二天出了气象站实测值 `35.4℃`，甚至有脚本直接拿实测值把预报列覆盖了！

一旦底层表采用了原地 `UPDATE`，**`2027-01-09 09:30` 那一秒数据库里真实存在过的 `32℃` 就从宇宙中永久湮灭了**——半年后算法团队不管怎么写防泄漏代码，查出来的全都是事后覆盖版！

### 工业级只增不改（Append-Only Bitemporal Log）表结构标准

任何可能发生多版本滚动修订或延迟补招的表，必须把**版本号或入库时间纳入联合主键**，永远只追加（Append）、不覆盖（No In-place Update）：

| 字段名 | 类型示例 | 语义说明 | 约束铁律 |
| :--- | :--- | :--- | :--- |
| `entity_id` | `VARCHAR` | 站点网格、关口表号或出清节点 ID | 联合分区键第 1 列 |
| `valid_at` | `TIMESTAMPTZ` | 物理事件发生或预测指向的目标时刻 | 如 `2027-01-10 18:00+08:00` |
| `published_at` | `TIMESTAMPTZ` | 上游数据源报文自报的生成/发布时刻 | 仅用于监控采集链路延迟 $\Delta_{\text{lag}} = t_{\text{avail}} - t_{\text{pub}}$ |
| **`available_at`** | `TIMESTAMPTZ` | **本系统事务成功提交落库的服务器时钟** | **由本方入库网关盖戳（`DEFAULT CURRENT_TIMESTAMP`），严禁信任上游报文自填！** |
| `source_version` | `INTEGER` | 同一 `(entity_id, valid_at)` 的递增修订序号 | 同秒批量落库时的确定性决胜键（Tie-breaker） |
| `payload_value` | `DOUBLE` | 气温、辐照度、负荷或结算电价数值 | 允许为 `NULL`（显式记录上游撤回或断流事件） |

## 2. 三大高性能引擎 `as-of join` 生产代码模板

设我们有一张**决策任务主表 `decisions`**（每行包含 `case_id`、`entity_id`、目标预测时刻 `target_valid_at`、以及冻结截止时刻 `decision_at`），要从追加日志表 `nwp_log` 中为每个任务精准匹配**针对该 `target_valid_at` 且在 `decision_at` 之前最新入库的一条气温预报**。

### 模板 A · DuckDB 版本优先的点时间查询

前提是两个表都使用相同时区的时间戳，源版本是有顺序的整数，日志入库前已校验发布时间不晚于可见时间。同源、同版本、同到达时刻的冲突记录须隔离。决策记录唯一。对每条决策，从当时可见的来源中先取最高版本，再取该版本最后到达的记录。

**查询示例 · 依赖上文两张输入表**

```sql
SELECT d.case_id, d.entity_id, d.target_valid_at, d.decision_at,
       w.temp_c AS nwp_temp_asof, w.source_version AS nwp_ver,
       w.available_at AS nwp_avail_at,
       date_diff('minute', w.available_at, d.decision_at) AS staleness_minutes
FROM decisions d
LEFT JOIN LATERAL (
  SELECT * FROM nwp_log n
  WHERE n.entity_id = d.entity_id AND n.valid_at = d.target_valid_at
    AND n.available_at <= d.decision_at
  ORDER BY n.source_version DESC, n.available_at DESC
  LIMIT 1
) w ON true
ORDER BY d.case_id;
```

若 2 版于 09:28 到达，1 版于 09:29 重送，普通按时间向后连接会错误地选 1 版。先保证版本随入库时间单调不减，才可以只按时间就近连接。

### 模板 B：`Polars` Rust 向量化 `join_asof`（Python 内存流水线首选）

在 Python 特征工程管道中，`Polars` 的 `join_asof(strategy="backward")` 比传统 Pandas 快 5～20 倍且内存占用极低。注意调用前**左右两表必须先按回连时间键升序排列**：

**函数示例 · Polars 1.32.3，调用需要上文两张表**

```python
import polars as pl


def build_asof_features_polars(decisions: pl.DataFrame, nwp_log: pl.DataFrame) -> pl.DataFrame:
    """
    decisions 列: [case_id, entity_id, target_valid_at, decision_at]
    nwp_log   列: [entity_id, valid_at, available_at, source_version, temp_c]
    """
    # 1. 若同一 (entity_id, valid_at, available_at) 存在多版本，先保留最高 source_version
    clean_nwp = (
        nwp_log.sort(["entity_id", "valid_at", "available_at", "source_version"])
        .unique(subset=["entity_id", "valid_at", "available_at"], keep="last", maintain_order=True)
        .filter(pl.col("source_version") == pl.col("source_version").cum_max().over(["entity_id", "valid_at"]))
        .sort("available_at")
    )
    sorted_dec = decisions.sort("decision_at")

    # 2. strategy="backward" 严格保证 available_at <= decision_at，绝不向右偷看未来！
    joined = sorted_dec.join_asof(
        clean_nwp,
        left_on="decision_at",
        right_on="available_at",
        by_left=["entity_id", "target_valid_at"],
        by_right=["entity_id", "valid_at"],
        strategy="backward",
    )
    # 3. 显式生成缺失与陈旧度告警特征（当 staleness > 360 分钟时提示降级）
    return joined.with_columns(
        pl.col("temp_c").is_null().alias("is_nwp_missing"),
        ((pl.col("decision_at") - pl.col("available_at")).dt.total_minutes()).alias("staleness_min"),
    ).sort("case_id")
```

### 模板 C：`Pandas` 标准 `merge_asof` 注意事项

对 `pandas.merge_asof`，同样先按键和到达时间排序，按每组累计最高版本排除迟到旧版，再按时间列全局排序。
- 必须显式传入 `direction="backward"`（默认虽为 `backward`，但显式写出可防他人误改成 `nearest`！**一旦有人手滑改成 `direction="nearest"`，`09:30` 的查询就会自动吸附到离它只有 5 分钟的未来记录 `09:35` 上，瞬间酿成极难排查的泄漏事故！**）；
- `allow_exact_matches=True` 对应 `available_at <= decision_at` 中的等号。

## 3. 最容易被遗漏的右半边门禁：训练标签 `label_available_at`

很多团队把输入特征 $X$ 的 `available_at` 管得滴水不漏，却在**每天凌晨定时在线重训模型（Daily Online Retraining）**时栽在了标签 $y$ 上！

看一条真实的安徽现货时间线：
- 今天是 **`2027-01-09`（周六）早上 `08:45`**，定时任务准备用最新数据微调/校准电价预测模型，然后在 `09:30` 申报明天 `2027-01-10` 的日前电量。
- 请问：**昨天 `2027-01-08` 全天 24 个小时的正式实时结算电价（标签 $y$），在今天早上 `08:45` 已经全部入库了吗？**
  - 未必！交易平台往往在 $D+1$ 中午 `12:00` 甚至 $D+2$ 才正式发布经校核的实时清分结算价（`label_available_at = '2027-01-09 12:00'`）。
  - 如果你的离线回测脚本写的是“站在 1 月 9 日早上训练时，把 `valid_at < '2027-01-09 00:00'` 的所有历史行（含 1 月 8 日全天）都放进训练集”，那你的离线模型每天都比实盘模型**多看了最近 24 小时最滚烫的真实残差**！
  - 在电价连日冲高的寒潮周，多看昨天一天残差足以让自回归项（Lag-24）产生虚假的超高精度，而线上 `08:45` 训练时昨天标签全是 `NULL`，被迫退化用 Lag-48！

### 滚动训练双门禁过滤准则

设模型重训触发时刻为 $t_{\text{train}}$（且 $t_{\text{train}} \le t_{\text{dec}}$），一条历史样本 $i$ 允许进入本次训练集（或保形残差校准集）必须**同时通过两道时间门禁**：

$$\underbrace{t_{\text{avail}}(X_i) \le t_{\text{dec}, i}}_{\text{① 该样本自身的特征快照合法}} \quad \land \quad \underbrace{t_{\text{label\_avail}}(y_i) \le t_{\text{train}}}_{\text{② 该样本的真实结果标签在重训此刻已落库！}}$$

## 4. 线上数据迟到（Late Arrival）时的三级优雅降级状态机

把时间门禁焊死之后，实盘必然会遇到“今天早上光纤抖动，本该 `07:10` 入库的 `v1` 气象预报到 `09:25` 还没来”的突发情况。绝不能让查询返回 `NULL` 后直接抛异常崩溃，生产管道按 `staleness_min` 执行三级确定性回退：

1. **正常态（`staleness_min <= 360`，即 6 小时内新鲜预报已入库）**：正常调用主模型（如 `Chronos-2 + LEAR` 集成）生成联合情景与 CVaR 申报单；
2. **陈旧预警态（`360 < staleness_min <= 1440`，最新一轮迟到，自动匹配到昨晚入库的上一轮预报）**：`as-of join` 天然无缝回退拿到昨晚预报版本！系统同时自动将预测区间不确定性裕度乘安全放大系数（或在 CVaR 中上调保守权重 $\lambda$），并发出黄色数据延迟工单；
3. **断流兜底态（无任何可用未来气象预报，或厂内电表连续缺失 $> 4$ 小时）**：自动熔断外生协变量分支，切换至纯历史日历季节基线 + 中长期持仓对齐保守申报（$Q_{\text{DA},t} = \text{clip}(\hat{Q}_{\text{seasonal},t}, 0.9 H_t, 1.1 H_t)$），确保在任何极端基础设施故障下都能按时产出一张合规、安全的保底申报单。
