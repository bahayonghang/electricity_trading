---
title: 五表审计追踪与 A/B/C/D 归因
summary: 设计从决策请求到财务账单的五表可复跑 SQL Schema，执行三数分离、A/B/C/D 单变量归因与五道上线一票否决门禁。
order: 4
section: 策略与上线
chapter: audit-replay
---

在量化电力交易团队里，判断一套系统是“学生玩具脚本”还是“生产级金融交易基础设施”，只需要问一个问题：**“如果半年后财务部抽查 2027 年 1 月 10 日晚高峰 18:00 那笔多掏了 700 元的现货偏差账单，你能在 30 秒内用当时的精确可见特征快照、模型版本和规则版本，一分不差地重算出当天早上 `09:20` 系统生成的建议报单吗？”**

如果你的特征直接覆盖在同一张每日刷新的宽表里、或者把“算法建议量”和“交易员手改后的成交量”混在同一列，事后复盘就会沦为算法组与交易台互相甩锅的罗生门。这篇导读给出可直接建表落地的**五表血缘审计 Schema**与 **A/B/C/D 四象限归因法则**。

## 1. 五表可复跑审计 Schema（完整主键、外键与不可变约束）

整套审计底座由五张只追加（Append-Only，严禁 `UPDATE` 覆盖历史快照！）的关系表或 Parquet 分区表组成：

### 表 1：`decision_requests`（决策请求头表 —— 锁死“站在哪一秒算哪一单”）
- **主键**：`request_id`（UUID 或确定性哈希 `sha256(market, entity_id, delivery_date, decision_type)`）
- **核心字段**：`market`（如 `AH_SPOT`）、`entity_id`、`role`（`RETAILER_WHOLESALE` / `DIRECT_USER` / `VPP`）、`delivery_date`（`2027-01-10`）、`decision_at`（`TIMESTAMPTZ`，如 `2027-01-09T09:20:00+08:00`）、`cutoff_at`（`09:30:00+08:00`）、`rule_version_id`（外键关联政策参数配置表，如 `AH_2026_DOC52_V1`）。

### 表 2：`feature_snapshots`（特征可见快照表 —— 锁死“当时合法能看见什么”）
- **主键**：`(snapshot_id, feature_name, valid_at)`；外键关联 `request_id`
- **核心字段**：`valid_at`（物理目标时刻）、`published_at`（上游生成时刻）、`available_at`（本库实际入库可见时刻）、`source_version`（如 `ECMWF_00Z_BATCH1`）、`value`、`unit`、`missing_flag`（`0=正常, 1=迟到回退上一版, 2=断流季节填充`）。
- **数据库级硬约束（Check Constraint）**：**`CHECK (available_at <= request_decision_at)`**——从数据库内核层面物理阻断任何穿越回填数据混入历史快照！

### 表 3：`issued_forecasts`（发行预测归档表 —— 锁死“模型当时预测了什么分布”）
- **主键**：`(forecast_id, target_name, valid_at, quantile_or_scen_id)`
- **核心字段**：`request_id`、`snapshot_id`、`model_name`、`model_version`（Git Commit SHA + 权重 SHA256）、`issued_at`、`target_name`（`load_mwh` / `p_da` / `p_rt`）、`kind`（`QUANTILE` 或 `JOINT_SCENARIO`）、`prob_weight`、`pred_value`、`unit`。

### 表 4：`policy_decisions`（策略与审批执行表 —— 必须坚持“三数分离”！）
- **主键**：`(decision_id, valid_at)`
- **核心字段**：`request_id`、`forecast_id`、`policy_version`、`risk_alpha`、`risk_lambda`、`constraints_digest`、`solver_status`（`OPTIMAL` / `FALLBACK_BASELINE`），以及**绝对不允许合并的三列电量**：
  1. **`proposed_qty_mwh`（算法原始建议量）**：求解器在硬约束内吐出的纯算法最优解；
  2. **`approved_qty_mwh`（交易员审批提交量）**：人工复核确认或手动微调后真正发往省交易中心的值（同时记录 `override_reason_code`）；
  3. **`executed_qty_mwh`（市场最终出清确认量）**：经交易中心安全校核、限额削减或撮合成交后的最终生效合同/日前量。
  > **为什么三数必须分离？** 评估算法纯技术水平看 `proposed`；评估“人机协同究竟是交易员帮算法躲过了突发停窑、还是人工乱改把算法赚的钱改亏了”看 `approved - proposed`；财务真实对账看 `executed`！

### 表 5：`realized_settlements`（实际计量与分项账单表 —— 锁死“财务最终收付了多少钱”）
- **主键**：`(settlement_id, valid_at, component_id, settlement_stage)`
- **核心字段**：`delivery_date`、`settlement_stage`（`DAILY_PRELIM` 日清临时版 vs `MONTHLY_FINAL` 月结正式版）、`realized_qty_mwh`、`disclosed_price`（公开披露出清价）、`settled_price`（二级限价折算后实际结算价）、`component_id`（`MLT_CONTRACT` / `DA_DEV` / `RT_DEV` / `CLAWBACK_PENALTY` / `MECH_136_DIFF`）、`amount_cny`（`DECIMAL(14, 2)` 定点金额，严禁用二进制单精度浮点存账单！）。

## 2. A/B/C/D 四象限单变量归因对照矩阵

很多团队升级系统时一口气同时换了“新气象源 + Chronos-2 大模型 + CVaR 随机规划”，月底一看省了 8 万块钱，领导问“这 8 万块到底是大模型的功劳还是 CVaR 优化器的功劳？值不值得续费显卡和气象接口？”——全组哑口无言！

用下面这张 **$2 \times 2$ 正交单变量归因矩阵**（锁死同一批测试日、同一份 `feature_snapshots` 与同一个独立结算器），就能像外科手术刀一样把每一分钱的来源剥离得干干净净：

| 实验组代号 | 预测层配置（Forecast） | 决策优化层配置（Policy） | 回答的核心归因问题与边际净贡献公式 |
|---|---|---|---|
| **组 A（现网基准锚点）** | `F0`：现网季节基线 / 历史人工规则 | `P0`：确定性点预测等额平铺申报（$\lambda = 0$） | 确立真实的业务现状总成本 $C_A$ 与坏尾风险 $\text{CVaR}_A$ |
| **组 B（纯预测升级对照）** | `F1`：强基线 LEAR / LightGBM（或 `F2`：TSFM 集成） | `P0`：**保持原确定性申报策略不变！** | **纯预测升级价值** $\Delta_{\text{forecast}} = C_A - C_B$（检验在不改策略时，仅把预测算准能省多少钱；进一步拆 `F2` vs `F1` 单独测大模型边际增益） |
| **组 C（纯策略升级对照）** | `F0`：**保持原基线残差构造的朴素情景分布！** | `P1`：**升级为联合情景 + CVaR 随机规划 + 粉磨 MILP** | **纯风险优化与柔性排产价值** $\Delta_{\text{policy}} = C_A - C_C$（检验就算预测模型没换，光靠管住协方差坏尾和磨机移峰能省多少钱） |
| **组 D（全栈协同升级）** | `F1 / F2`：新概率联合情景预测 | `P1`：联合情景 + CVaR 随机规划 + 粉磨 MILP | **全栈总收益** $\Delta_{\text{total}} = C_A - C_D$，且可精确算出**预测与优化非线性协同交互增益** $\Delta_{\text{synergy}} = (C_A - C_D) - \Delta_{\text{forecast}} - \Delta_{\text{policy}}$！ |

### 为什么现货回放报告绝对禁止把 MAPE 当主验收指标？
回顾平均绝对百分比误差 $\operatorname{MAPE} = \frac{1}{N}\sum \frac{|y_t - \hat{y}_t|}{|y_t|}$：当午间光伏大发导致实时电价跌到 $y_t = 2\text{ 元/MWh}$ 甚至 $0\text{ 元/MWh}$、$-50\text{ 元/MWh}$ 时，分母 $|y_t|$ 趋近于 $0$，哪怕只偏了 $10\text{ 元/MWh}$ 也会炸出 $500\%$ 乃至无穷大的荒谬百分比，逼着模型拼命去迎合毫无经济杀伤力的零电价时段，反而放任 $1{,}000\text{ 元/MWh}$ 的晚高峰漏报！**生产验收永远以 WAPE（总绝对误差除以总电量/总均价）、CRPS、度电综合采购成本（元/MWh）及 $\text{CVaR}_{90\%}$ 为准绳。**

## 3. 上线前“一票否决”的五道工程硬门槛（Five Go-Live Gates）

任何候选策略进入实盘前，必须在自动化回放流水线中一次性全绿通过以下五道门禁（任一亮红灯即一票否决）：
1. **Gate 1 · 零时间穿越（Zero Leakage）**：全套特征构建与推理代码通过双向 `as-of` 变形不变性单元测试（篡改 `available_at > decision_at` 的记录后输出哈希 100% 不变）。
2. **Gate 2 · 独立结算器分毫不差（Exact Reconciliation）**：回放结算模块用历史真实已成交量复算过去 30 天日清账单，与交易中心官方结算单误差 $< 0.01\text{ 元}$。
3. **Gate 3 · 物理与合规硬约束零违约（Zero Constraint Violation）**：回放期内所有 `proposed_qty` 100% 满足变压器容量、磨机料仓 $[0, 80]\text{ t}$、最小开机时长与中长期 $80\% \sim 120\%$ 合规边界（任何含硬约束违约的方案直接取消排名资格！）。
4. **Gate 4 · 同快照确定性可复现（Deterministic Reproducibility）**：给定相同的 `request_id` 与随机种子，半年后重跑容器输出的 `proposed_qty` 最大浮点偏差 $< 10^{-6}\text{ MWh}$。
5. **Gate 5 · 断数混沌注入安全降级（Graceful Fallback）**：人为拔掉气象协变量或令求解器超时，`09:20` 之前系统能在 3 秒内平稳自动降级至 `G0/G1` 保底安全报单并向值班群发出明确告警。

**函数或结构定义 · 需要另传业务输入**

```python
from decimal import Decimal


def attribute_abcd_matrix(c_a: Decimal, c_b: Decimal, c_c: Decimal, c_d: Decimal) -> dict[str, Decimal]:
    """精确分解 A/B/C/D 四象限单变量净节省与预测-策略协同增益（正数代表相比现网 A 省钱）。"""
    g_forecast = c_a - c_b
    g_policy = c_a - c_c
    g_total = c_a - c_d
    g_synergy = g_total - g_forecast - g_policy
    assert g_forecast + g_policy + g_synergy == g_total
    return {
        "forecast_gain": g_forecast,
        "policy_gain": g_policy,
        "synergy_gain": g_synergy,
        "total_gain": g_total,
    }
```

## 4. 可直接在 DuckDB / PostgreSQL 落地的五表建表 DDL 核心模板

把下面这段精简严谨的 SQL DDL 放进你的回放仓库 `schema/001_audit_tables.sql`，从项目第一天起就用数据库外键和 `CHECK` 约束守住零穿越与三数分离底线：

**可执行 DDL · DuckDB**

```sql
CREATE TABLE decision_requests (
    request_id        TEXT PRIMARY KEY,
    market            TEXT NOT NULL,
    entity_id         TEXT NOT NULL,
    role              TEXT NOT NULL,
    delivery_date     DATE NOT NULL,
    decision_at       TIMESTAMPTZ NOT NULL,
    cutoff_at         TIMESTAMPTZ NOT NULL,
    rule_version_id   TEXT NOT NULL,
    UNIQUE (request_id, decision_at),
    CHECK (decision_at <= cutoff_at)
);

CREATE TABLE feature_snapshots (
    snapshot_id       TEXT NOT NULL,
    request_id        TEXT NOT NULL REFERENCES decision_requests(request_id),
    feature_name      TEXT NOT NULL,
    valid_at          TIMESTAMPTZ NOT NULL,
    published_at      TIMESTAMPTZ NOT NULL,
    available_at      TIMESTAMPTZ NOT NULL,
    request_decision_at TIMESTAMPTZ NOT NULL,
    source_version    INTEGER NOT NULL,
    val               DOUBLE PRECISION,
    unit              TEXT NOT NULL,
    missing_flag      SMALLINT NOT NULL DEFAULT 0,
    PRIMARY KEY (snapshot_id, feature_name, valid_at),
    -- 内核级防穿越铁闸：入库可见时刻严禁晚于本次请求截止时刻！
    FOREIGN KEY (request_id, request_decision_at) REFERENCES decision_requests(request_id, decision_at),
    CHECK (published_at <= available_at AND available_at <= request_decision_at)
);

CREATE TABLE issued_forecasts (
    forecast_id       TEXT NOT NULL,
    request_id        TEXT NOT NULL REFERENCES decision_requests(request_id),
    snapshot_id       TEXT NOT NULL,
    model_name        TEXT NOT NULL,
    model_commit_sha  TEXT NOT NULL,
    issued_at         TIMESTAMPTZ NOT NULL,
    target_name       TEXT NOT NULL,
    valid_at          TIMESTAMPTZ NOT NULL,
    scen_or_tau_key   TEXT NOT NULL,
    prob_weight       DOUBLE PRECISION NOT NULL,
    pred_value        DOUBLE PRECISION NOT NULL,
    unit              TEXT NOT NULL,
    PRIMARY KEY (forecast_id, target_name, valid_at, scen_or_tau_key)
);

CREATE TABLE policy_decisions (
    decision_id          TEXT NOT NULL,
    request_id           TEXT NOT NULL REFERENCES decision_requests(request_id),
    forecast_id          TEXT NOT NULL,
    policy_version       TEXT NOT NULL,
    risk_alpha           NUMERIC(5, 4) NOT NULL,
    risk_lambda          NUMERIC(8, 4) NOT NULL,
    valid_at             TIMESTAMPTZ NOT NULL,
    proposed_qty_mwh     NUMERIC(12, 4) NOT NULL, -- 1. 算法原始建议量
    approved_qty_mwh     NUMERIC(12, 4),          -- 2. 交易员审批提交量
    submitted_qty_mwh    NUMERIC(12, 4),          -- 提交回执
    executed_qty_mwh     NUMERIC(12, 4),          -- 3. 市场出清最终确认量
    override_reason_code TEXT,
    solver_status        TEXT NOT NULL,
    PRIMARY KEY (decision_id, valid_at)
);

CREATE TABLE realized_settlements (
    settlement_id     TEXT NOT NULL,
    request_id        TEXT NOT NULL REFERENCES decision_requests(request_id),
    revision          INTEGER NOT NULL,
    label_available_at TIMESTAMPTZ NOT NULL,
    delivery_date     DATE NOT NULL,
    settlement_stage  TEXT NOT NULL,              -- 'DAILY_PRELIM' | 'MONTHLY_FINAL'
    valid_at          TIMESTAMPTZ NOT NULL,
    component_id      TEXT NOT NULL,
    realized_qty_mwh  NUMERIC(12, 4) NOT NULL,
    disclosed_price   NUMERIC(12, 4),
    settled_price     NUMERIC(12, 4) NOT NULL,
    amount_cny        NUMERIC(14, 2) NOT NULL,
    PRIMARY KEY (settlement_id, valid_at, component_id, settlement_stage, revision)
);
```

**防止连接后金额被乘倍**。先按请求、时段、费用科目和结算阶段筛出在复盘时点已可见的最新修订，再按需要汇总。预测表每小时有多个分位或场景，不能直接同结算表多对多相乘。示例 DDL 保证请求与快照的时点关系，快照批次和预测批次之间的完整引用还需在写入事务中校验。可运行的单时段重放见[第 11 章](#/chapter/audit-replay)和下载包 `market_cases.py`。
