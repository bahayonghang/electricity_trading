---
id: audit-replay
number: "11"
stage: "四、运维与回放"
title: "可审计端到端回放：五表 Schema、三数分离与 A/B/C/D 单变量归因"
summary: "用五张主外键关联表、建议/批准/成交三数分离、A/B/C/D 四象限对照和五道上线一票否决硬门槛，打造经得起财务与风控逐笔核查的回放系统。"
---

<div class="intuition-card">
<span class="eyebrow">第 1 层 · 3 分钟直觉速通卡</span>
<h3>怎么向财务总监和业务领导证明：你这套新算法是真的帮工厂省了钱，而不是靠运气、靠改单或者靠违规省出了“纸面富贵”？</h3>
<p>不接真实生产下单接口，也能做出令所有人信服的铁证回放，秘诀在于三套工程制度：</p>
<ul>
  <li><strong>五张表锁死血缘 + 三数分离</strong>：把每次决策拆进 5 张互锁的表；策略表必须把<strong>算法建议量（<code>proposed</code>）、风控批准量（<code>approved</code>）、市场成交量（<code>executed</code>）</strong>分三列存储，绝不让预测模型替人工压单或市场未成交背黑锅。</li>
  <li><strong>A/B/C/D 一次只改一个变量</strong>：同时换预测模型又换优化参数是一笔糊涂账；跑齐 $2\times 2$ 四组对照，才能把“大模型预测准省了多少钱”和“CVaR/排产策略优省了多少钱”剥得干干净净。</li>
  <li><strong>五道硬门槛一票否决</strong>：只要回放期里出现 1 次未来数据泄漏或 1 小时粉磨料仓负库存，无论平均省了多少钱，一律亮红牌 <code>INFEASIBLE</code> 打回重改！</li>
</ul>
</div>

<div data-embed-figure="five-table-lineage"></div>

## 11.1 五表全链路审计 Schema 与“三数分离”铁律

很多原型项目把所有数据塞在一张 `daily_results.csv` 大宽表里：覆盖了旧版天气预报、只存了一个最终申报量。三个月后复盘某天巨亏，根本查不出当时系统到底看见了哪版气象、风控有没有手动改过数字。生产级回放与实盘影子系统必须拆成 **5 张只增不改（Append-only）的关联表**，以 `case_id = 'case-20270110-18'`（2027-01-09 09:30 针对次日 18:00 的决策）为例：

| 表序号与表名 | 主键 / 外键血缘 | 核心必存字段 | 这张表防什么坑？ |
| :--- | :--- | :--- | :--- |
| **1. `decision_requests`**<br>（决策请求表） | PK: `case_id` | `target_valid_at` (`2027-01-10 18:00`), `decision_at` (`2027-01-09 09:30`), `entity_id`, `rule_version` (`AH-2027-DOC52-V1`) | 锁死决策截止红线与当天生效的政策版本（防拿新政策硬套旧账单） |
| **2. `feature_snapshots`**<br>（不可变特征快照表） | PK: `feature_snapshot_id`<br>FK: `case_id` | `nwp_version` (`v1`), `nwp_available_at` (`07:10`), `hist_load_hash`, `mlt_hold_mwh` (`8.0`), `payload_sha256` | 每一行特征强制带 `available_at`，用 SHA-256 哈希证明绝无事后重算覆盖 |
| **3. `issued_forecasts`**<br>（签发预测表） | PK: `forecast_id`<br>FK: `case_id, snapshot_id` | `model_name` (`chronos2_lear_ens_v3`), `q10 / q50 / q90`, `scenario_bundle_id`, `scaler_version` | 记录原始物理单位下的分位数与联合情景包编号 |
| **4. `strategy_outputs`**<br>（策略与审批执行表） | PK: `strategy_run_id`<br>FK: `case_id, forecast_id` | **`proposed_qty`** (`11.0`), **`approved_qty`** (`10.5`), **`executed_qty`** (`10.0`), `lambda_risk` (`0.10`), `hard_check_pass` (`true`), `approver_id` | **三数分离核心表**！分开记录算法建议、人工风控改单与市场撮合结果 |
| **5. `actuals_bills`**<br>（计量真值与账单表） | PK: `(case_id, bill_stage)` | `actual_qty` (**`11.0` 关口表真值 $Q_A$**), `p_da_settled` (`400`), `p_rt_settled` (`700`), `bill_stage` (`daily_clear` / `monthly_final`), `label_available_at` | 区分日清参考单与月结正式单；**训练负荷预测模型永远只准读此表的 `actual_qty`！** |

### 三数分离手算追责示范：谁该为多花的 300 元负责？
假设 2027-01-10 18:00 事后揭晓实际用电 $Q_A = 11.0\text{ MWh}$，日前价 $400$、实时价 $700\text{ 元/MWh}$（中长期 $H=8, K=350$）。如果当日总账单为 $4,300\text{ 元}$（比完美账单 $4,000\text{ 元}$ 多花了 $300\text{ 元}$），调出表 4 三列一算：
- 算法原始建议 `proposed_qty = 11.0 MWh` $\implies$ 若按算法原单执行，成本为 **$4,000\text{ 元}$（算法后悔值 = 0 元！）**；
- 值班风控担心报高了，手动压单改成 `approved_qty = 10.5 MWh` $\implies$ 对应成本升至 $4,150\text{ 元}$，**人工审批改单净增成本 = $+150\text{ 元}$**；
- 市场出清或申报通道折减最终成交 `executed_qty = 10.0 MWh` $\implies$ 最终成本升至 $4,300\text{ 元}$，**市场执行差异净增成本 = $+150\text{ 元}$**。

看！如果没有三数分离，月底复盘一看“报了 10、用了 11、亏了 300”，板子全打在算法团队身上；有了三数分离，一眼看清算法报得毫厘不差，该优化的是风控人工压单习惯和报价执行链路！同时切记：**绝不能拿表 4 的成交量 `executed_qty = 10.0` 当作工厂真实用电量去重训负荷预测模型**，否则模型越学越偏离车间真实机器功耗！

## 11.2 A/B/C/D 正交单变量归因矩阵与 MAPE 在现货电价中的陷阱

当你同时升级了预测模型（例如从季节基线换成 `Chronos-2 + LEAR`）又升级了决策器（例如从单点直报换成 `CVaR + 粉磨储能 MILP`），必须固定同一批 `feature_snapshots` 和同一套独立结算器，跑齐 **$2 \times 2$ 四组对照回放**：

| 实验组代号 | 预测源配置 | 决策策略配置 | 与其他组作差的精确归因含义 |
| :---: | :--- | :--- | :--- |
| **组 A（现网基准）** | 旧预测基线 $F_0$ | 旧启发式策略 $\Pi_0$ | 全场成本与风险比较原点 $C_A$ |
| **组 B（纯测新预测）** | **新概率预测 $F_1$** | 旧启发式策略 $\Pi_0$ | **$C_B - C_A$**：固定旧策略不变，**纯粹由预测升级带来的电费变化** |
| **组 C（纯测新策略）** | 旧预测基线 $F_0$ | **新 CVaR+MILP 策略 $\Pi_1$** | **$C_C - C_A$**：哪怕预测一点没变准，**光靠风控与柔性排产带来的电费变化** |
| **组 D（全栈新方案）** | **新概率预测 $F_1$** | **新 CVaR+MILP 策略 $\Pi_1$** | **$C_D - C_A$**：全栈总净收益；$(C_D - C_B - C_C + C_A)$ 为**预测—策略协同增益** |

### 为什么现货电价评估严禁用 MAPE（平均绝对百分比误差）做主指标？
$$\text{MAPE} = \frac{1}{N}\sum_{t=1}^{N} \frac{|y_t - \hat{y}_t|}{|y_t|} \times 100\%$$
在传统负荷预测里大家习惯看 MAPE（因为水泥厂负荷常年在 $8\sim 12\text{ MW}$ 正数区间，分母远离 0）。但**现货电价完全不同**！回忆第 02 章：光伏午间大发时现货电价经常贴近 $0.01\text{ 元/MWh}$ 甚至跌到 **$-50\text{ 元/MWh}$**：
- 当真实电价 $y_t = 0.01\text{ 元/MWh}$、你预测 $\hat{y}_t = 30\text{ 元/MWh}$ 时，实际每 MWh 只差了无足轻重的 $29.99$ 元，但 $|0.01 - 30| / 0.01 = \mathbf{299,900\%}$，仅这一个午谷小时就能把整年的平均 MAPE 炸上天！
- 当 $y_t = 0$ 时分母直接除零崩溃；当 $y_t = -50$ 时百分比含义彻底扭曲。
- **规范替代方案**：电价点预测统一用 **MAE（元/MWh）、RMSE** 及按历史平均绝对电价归一化的 **WAPE / sMAPE 替代项（$\sum |y_t - \hat{y}_t| / \sum |y_t|$）**；概率预测统一用 **Pinball 损失与 CRPS**；最终拍板看**单位电量综合采购成本（元/MWh）与 $\text{CVaR}_{95\%}$**！

## 11.3 三张独立验收成绩单与五道一票否决上线硬门槛

一套算法申请进入实盘影子运行或辅助报单前，必须同时交出**三张成绩单**并通过**五道一票否决硬门槛**：

1. **三张成绩单（缺一不可）**：
   - **成绩单 1（点预测榜）**：全时段 + 晚高峰 + Top 5% 尖峰切片的 MAE、RMSE；
   - **成绩单 2（概率与情景榜）**：`p10/p50/p90` Pinball 损失、CRPS、80% 区间经验覆盖率与平均区间宽度、负荷—价差联合情景协方差还原度；
   - **成绩单 3（经济与风控决策榜）**：A/B/C/D 四组日均总电费、加权度电成本（元/MWh）、最坏 5% 单日成本 $\text{CVaR}_{95\%}$、最大单日回撤以及**物理/合规硬约束违约总次数（必须为 0！）**。
2. **五道上线一票否决硬门槛（Gate 1 ～ Gate 5）**：
   - **Gate 1（零未来泄漏）**：双向变形测试 100% 通过（篡改一切 `available_at > decision_at` 数据，历史签发预测与报单 SHA-256 纹丝不动）；
   - **Gate 2（独立对账分毫不差）**：内置结算器复算至少 3 份真实（或标准基准）日清/月结单，单行误差 $< 0.01\text{ 元}$；
   - **Gate 3（硬约束零违约）**：全回放期内粉磨库存越界、最小开机违约、储能 SOC 越界、中长期 50% / 80%–120% 越界次数 **严格等于 0**；
   - **Gate 4（确定性可复现）**：给定相同 `feature_snapshot_id`、`model_version` 与随机种子，跨机器重跑输出逐位一致；
   - **Gate 5（断流安全降级）**：拔掉外部气象接口或令求解器超时，系统能在 3 秒内平稳回退至季节基线 + 启发式保底申报并触发告警，绝不吐出 `NaN` 或空报单。

## 11.4 可靠开源工具链分工表（100% 公开可达，零 404 依赖）

不要重复造轮子，更不要引用打不开的死链仓库。以下是全部经过实测 HTTP 200 验证的工业级开源组件分工：

| 层次职责 | 推荐公开开源项目 / 标准库 | 实测公开地址 | 我们自己的业务代码写什么？ |
| :--- | :--- | :--- | :--- |
| **统计与季节基线** | **Nixtla `StatsForecast`** | `https://github.com/Nixtla/statsforecast` | 封装 `as-of` 快照喂数适配器 |
| **电价强基线 LEAR** | **`EPF Toolbox` / `SciPy`** | `https://github.com/jeslago/epftoolbox` | 按本省 24/96 点粒度构造价格滞后与净负荷特征 |
| **时序基础模型 TSFM** | **Amazon `Chronos-2` / Google `TimesFM`** | `https://arxiv.org/abs/2510.15821` / `https://github.com/google-research/timesfm` | 严控 `X_future_asof` 可见性与气象加噪压力测试 |
| **LP / MILP 运筹求解** | **`SciPy` (`scipy.optimize.milp` HiGHS)** | Python 科学计算标准栈内置 C++ 高性能 HiGHS 求解器 | 编写中长期分解、CVaR $z_s$ 线性化与车间粉磨/储能硬约束矩阵 |
| **规则结算与五表审计** | **100% 自研确定性模块 + SQLite/DuckDB** | 参考课表 `https://github.com/bahayonghang/learning-docs-web/tree/main/src/power-trading` | **核心护城河**：安徽 52 号文版本化配置、独立结算器与五表血缘留痕 |

<details class="deep-dive">
<summary>第 4 层深潜 · 直接可复制到 SQLite / DuckDB 建库的五表审计 DDL 模板（点击展开）</summary>
<div>

```sql
CREATE TABLE decision_requests (
  case_id TEXT PRIMARY KEY,
  entity_id TEXT NOT NULL,
  target_valid_at TEXT NOT NULL,
  decision_at TEXT NOT NULL,
  rule_version TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE feature_snapshots (
  feature_snapshot_id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL REFERENCES decision_requests(case_id),
  nwp_version INTEGER NOT NULL,
  max_source_available_at TEXT NOT NULL,
  mlt_hold_mwh REAL NOT NULL,
  payload_json TEXT NOT NULL,
  payload_sha256 TEXT NOT NULL,
  CHECK (max_source_available_at <= (SELECT decision_at FROM decision_requests d WHERE d.case_id = feature_snapshots.case_id))
);

CREATE TABLE issued_forecasts (
  forecast_id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL REFERENCES decision_requests(case_id),
  feature_snapshot_id TEXT NOT NULL REFERENCES feature_snapshots(feature_snapshot_id),
  model_version TEXT NOT NULL,
  q10_mwh REAL NOT NULL,
  q50_mwh REAL NOT NULL,
  q90_mwh REAL NOT NULL,
  p_da_hat REAL NOT NULL,
  p_rt_mean_hat REAL NOT NULL
);

CREATE TABLE strategy_outputs (
  strategy_run_id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL REFERENCES decision_requests(case_id),
  forecast_id TEXT NOT NULL REFERENCES issued_forecasts(forecast_id),
  strategy_version TEXT NOT NULL,
  lambda_risk REAL NOT NULL,
  proposed_qty REAL NOT NULL,
  approved_qty REAL NOT NULL,
  executed_qty REAL NOT NULL,
  hard_constraint_violations INTEGER NOT NULL CHECK (hard_constraint_violations = 0),
  approver_note TEXT
);

CREATE TABLE actuals_bills (
  case_id TEXT NOT NULL REFERENCES decision_requests(case_id),
  bill_stage TEXT NOT NULL CHECK (bill_stage IN ('daily_clear', 'monthly_final')),
  actual_qty REAL NOT NULL,
  p_da_settled REAL NOT NULL,
  p_rt_settled REAL NOT NULL,
  settled_total_yuan REAL NOT NULL,
  label_available_at TEXT NOT NULL,
  PRIMARY KEY (case_id, bill_stage)
);
```

完整单变量归因聚合 SQL 查询语句已在配套深度导读《五表审计追踪与 A/B/C/D 归因》中给出。下一章（**第 12 章：Python 全栈实战工坊**），我们直接动手把上面所有数学模型跑出真实终端数字！

</div>
</details>
