---
title: 开源工具链分工与多阶段数据接入路线
summary: 建立 100% 公开可达的电力预测与优化开源工具链架构，并按“合成测规则→公开测时钟→脱敏测业务”三阶段安全接入数据。
order: 5
section: 策略与上线
chapter: audit-replay
---

搭建一套工业级电力交易辅助决策系统，既不应该从零手搓每一个底层统计算子，更不能把整个项目的地基绑在某个未公开、无维护或链接失效的私有黑盒代码库上。优秀的工程架构遵循**“解耦分层、标准接口、全链路公开可验证”**原则：让久经考验的开源科学计算与时序工具各司其职，而把最核心的**省级市场结算细则、`as-of` 四时钟防泄漏合同与工业车间物理约束 MILP** 牢牢掌握在自己团队清晰透明的业务代码层里。

## 1. 经过实测验证的五层开源工具链职责分工（零失效幽灵依赖）

下面这张选型矩阵中的每一个开源仓库与基础工具均经过实测公开可达（HTTP 200）、许可证清晰且拥有活跃的学术或工业社区维护：

| 系统分层 | 推荐开源项目 / 标准库 | 核心承担职责 | **严禁越界塞入该层的逻辑** |
|---|---|---|---|
| **① 电力市场概念与规则对照层** | **[Power Trading Atlas](https://github.com/bahayonghang/learning-docs-web/tree/main/src/power-trading)** + 本仓库 `docs/` | 提供电力现货出清、阻塞定价、中长期覆盖与结算机制的结构化知识图谱（注意核对政策基线日期，安徽 2027 细则以 52 号文为准） | 不直接作为生产结算金额的唯一依据；一切实盘费率须与最新官方红头文件交叉核对 |
| **② 时点数据底座与 `as-of` 回连层** | **DuckDB / Polars / PostgreSQL (`TIMESTAMPTZ`)** | 执行纳秒/毫秒级精度的 `ASOF JOIN`（强制 `available_at <= decision_at`）、只追加特征快照落盘与 Parquet 列式归档 | 严禁在特征查询 SQL 里顺手做跨全表的全局均值/方差归一化（导致未来统计量泄漏） |
| **③ 经典统计与电力专用强基线层** | **[EPF Toolbox](https://github.com/jeslago/epftoolbox)**（Lago 等，LEAR / DNN 电力电价基准）+ **[Nixtla StatsForecast](https://github.com/Nixtla/statsforecast)** | 提供毫秒级可解释的季节基线（MSTL / SeasonalNaive）、分时 Lasso 自回归（LEAR）与 Diebold–Mariano / Giacomini–White 统计显著性检验 | 严禁直接套用默认欧美 24h 无节假日日历；国内市场必须显式注入春节、国庆与调休周末特征 |
| **④ 概率时序基础模型（TSFM）层** | **[Chronos-2](https://arxiv.org/abs/2510.15821)**（Amazon Science）+ **[Google TimesFM](https://github.com/google-research/timesfm)** | 接收与强基线同口径的 `(Y_hist, X_hist, X_future_asof)` 张量，输出多步条件分位数预测，作为非线性组合与冷启动底座 | **电力结算、偏差回收与排产约束绝不塞进预测模型内部**；模型只管输出校准良好的物理单位概率分布 |
| **⑤ 联合情景与随机/混合整数规划层** | **NumPy + SciPy (`scipy.optimize.linprog` / `milp` 内置 HiGHS 求解器)** | 执行整日残差块 / Copula 联合情景采样、Rockafellar–Uryasev 线性化 CVaR 购电 LP 与水泥粉磨/储能二元启停 MILP | 严禁用无数学收敛保证的启发式随机搜索替代原本 10 毫秒就能求得全局精确最优解的凸 LP / 小规模 MILP |

### 为什么强烈要求将“预测流水线”与“电力结算/策略引擎”彻底物理解耦？
很多初学者喜欢把电费计算公式直接硬编码在深度学习训练框架的 `Dataset.__getitem__` 或自定义 `Loss` 回调里。一旦下个月省能源局微调了超额偏差回收比例或分时浮动系数：
- **紧耦合坏架构**：整个预测代码库被迫停机改代码、重跑特征工程、重新训练几十个小时的神经网络；
- **解耦干净架构**：预测层输出的客观物理量分布 $p(\mathbf{y}^{\text{load}}, \mathbf{P}_{\text{DA}}, \mathbf{P}_{\text{RT}} \mid \mathcal{F}_{\text{as-of}})$ 根本不受结算系数微调影响！你只需更新策略层配置表里的 `rule_version_id`，10 秒钟重跑下游 `HiGHS` 线性规划就能吐出适应新规则的最优报单。

## 2. 数据接入“三步走”演进路线：从第一天零真实数据到生产脱敏闭环

无论你是刚入职还在等待内部数据权限审批，还是准备从零启动一个新省份的市场化交易项目，永远不要干坐着“等完美真实数据齐了再写代码”。按下面三个阶段递进，每一阶段都能提前消灭一整类致命工程 Bug：

### 第一阶段（第 1～2 周）：高保真教学/极端合成数据 —— 专测结算公式与优化器边界
不要小看合成数据！真实历史数据里可能半年才遇到一次负电价或料仓濒临断货，如果只拿平淡历史数据测代码，极端边界 Bug 会一直潜伏到实盘爆仓那天。在第一阶段（正如本站 `public/downloads/power_market_lab.py` 与 `industrial_trading_pipeline` 所做的那样），你应该主动构造**单元测试级压力合成集**，逐一轰击以下边界：
1. **符号与方向翻转边界**：日前超买（$Q_{\text{DA}} > H$）与减仓（$Q_{\text{DA}} < H$）、实时欠购（$Q_A > Q_{\text{DA}}$）与多买退费（$Q_A < Q_{\text{DA}}$）、负实时电价（$P_{\text{RT}} = -50\text{ 元/MWh}$）下的账单正负号与差价合约恒等式；
2. **时间穿越陷阱样本**：故意塞入一条 `published_at = 09:25` 但 `available_at = 09:35` 的高诱惑精准气象记录，验证 `09:30` 决策请求是否毫发无损地将其挡在门外；
3. **物理不可行与参数跳变边界**：磨机初期无库存却遭遇第 1 小时提货、储能效率退化跌破盈亏平衡线、CVaR 置信水平从 $\alpha=0.95$ 切向 $\alpha=0.80$ 时的多切换点跳变。

### 第二阶段（第 3～4 周）：国际/国内权威公开观测市场数据 —— 专测时区、夏令时、缺失值与多表拼接
当结算与优化内核在合成集上 100% 跑通后，第二步接入完全公开合法的真实电网运行数据集，锤炼数据工程脏活处理能力：
- **推荐公开数据源**：
  - **[NYISO 公开市场数据门户（MIS）](https://mis.nyiso.com/public/menu.htm)**：包含逐区域（如 `CAPITL` PTID `61757`）日前小时级 LBMP（[2026-12-15 DA 表](https://mis.nyiso.com/public/csv/damlbmp/20261201damlbmp_zone_csv.zip)）、实时 5 分钟/小时级 LBMP（[2026-12-15 RT 表](https://mis.nyiso.com/public/csv/rtlbmp/20261201rtlbmp_zone_csv.zip)）及负荷预测历史存档；
  - **EPF Toolbox 附带公开五市场数年基准集**（NP、PJM、BE、FR、DE）：适合一键复现 LEAR 与 Chronos-2 同快照多年度滚动回测。
- **本阶段必测的三大工程硬骨头**：
  1. **严禁跨区域/跨节点混拼**：电价是哪个 Zone / PTID，负荷与气象就必须严格锁定同一个地理分区，绝不能拿 A 州气象配 B 州节点电价；
  2. **UTC 存储与夏令时 23h / 25h 安全转换**：验证每年 3 月春切少 1 小时、11 月秋切多 1 小时不会引发矩阵 `reshape(-1, 24)` 崩溃或整年错位；
  3. **真实接口缺数与异常尖峰清洗**：区分“电表通信丢包产生的 `NaN` / 孤立伪零值”（需标记并插值回退）与“真实电网阻塞飙出的 $1{,}500\text{ 元/MWh}$ 物理尖峰”（**绝对禁止拿 $3\sigma$ 异常值滤波把最值钱的真实电价尖峰当噪声削平！**）。

### 第三阶段（入职获授权后）：企业内部隔离环境脱敏实盘数据 —— 专测真实账单勾稽与影子运行
进入公司生产研发内网并获得正式数据授权后，严格恪守数据安全与商业保密红线：
1. **公开代码库零敏感信息铁律**：客户真实名称、统一社会信用代码、户号、双边协商私密合同电价、未公开点对点报价策略，**一个字节都不允许出现在个人笔记本、公网 Git 仓库或外部公有云大模型对话框中**；对外教学、开源或技术分享一律使用合成参数（如“江淮水泥”）或脱敏相对比例。
2. **先跑通 30 天《日清月结单》分毫对账，再启动模型训练**：把第一阶段锤炼好的五表 Schema 接到内网 ODS 原始日志表上，核实真实 `available_at` P99 延迟，用真实 `executed_qty` 跑通 Gate 2 对账测试，随后开启至少一个结算周期的**只记账、不自动发单的影子运行（Shadow Mode）**。

## 3. 工程工具链自检脚本（`uv` + `ruff` 现代 Python 规范）

在团队协作中，统一使用 **`uv`**（锁死 `.python-version`、`pyproject.toml` 与确定性依赖解析）与 **`ruff`**（毫秒级代码规范、类型导入与潜在未使用变量静态检查）管理 Python 工程，确保任何同事克隆仓库后只需一条命令即可 100% 复现全部对账结果：

**函数或结构定义 · 需要另传业务输入**

```python
from dataclasses import dataclass


@dataclass(frozen=True)
class DataStageGate:
    stage_name: str
    uses_private_customer_data: bool
    allows_public_repo_commit: bool
    required_invariant: str


STAGE_PIPELINE: tuple[DataStageGate, ...] = (
    DataStageGate("Stage1_Synthetic", False, True, "三段式==差价合约 且 硬约束零违约 且 变形防泄漏不变"),
    DataStageGate("Stage2_PublicISO", False, True, "UTC/本地时区无损映射 且 禁止3-sigma误削真实电价尖峰"),
    DataStageGate("Stage3_AuthorizedInternal", True, False, "30天脱敏日清单对账误差<0.01元 且 影子周期跑满验收"),
)


def check_commit_safety(stage: DataStageGate, target_repo_is_public: bool) -> None:
    if target_repo_is_public and (stage.uses_private_customer_data or not stage.allows_public_repo_commit):
        raise PermissionError(f"安全阻断：{stage.stage_name} 含内部受控数据，严禁提交至公开仓库！")
```

## 4. 标准化项目目录骨架与 `pyproject.toml` 最小可复现模板

当你用 `uv init` 初始化自己的电力交易研究与回放代码库时，推荐直接采用以下职责边界一目了然的五目录结构（本网站第 12 章可下载的 `industrial_trading_pipeline.zip` 即按此理念构建）：

```text
industrial-power-trading-lab/
├── .python-version              # 锁定 Python 版本（如 3.11），保证跨机器字节级一致
├── pyproject.toml               # uv 依赖声明 + ruff 静态检查规范
├── configs/
│   └── rules/                   # 带 effective_from 的各省市场规则 YAML（绝不硬编码进模型）
├── src/
│   ├── contracts/               # 四时钟数据合同、DuckDB/Polars as-of join 与变形防泄漏断言
│   ├── forecasting/             # G0 季节基线、G1 L1-LEAR / 分位数回归、G3 TSFM 统一张量适配器
│   ├── scenarios/               # 整日 48 维残差块抽样、Copula 相关性拼接与 CRPS / 变差评分
│   ├── optimization/            # SciPy HiGHS 24h 线性化 CVaR 购电 LP + 磨机/储能二元启停 MILP
│   └── settlement/              # Decimal 精确三段式 / 差价合约结算器与 A/B/C/D 四象限归因报表
└── tests/
    ├── test_leakage_metamorphic.py   # 篡改晚到数据断言输出不变 + 推迟截止断言敏感
    ├── test_settlement_identities.py # 三段式 == 差价合约 + 负电价与偏差回收边界
    └── test_milp_feasibility.py      # 磨机库容 [0, 80]t、储能互斥与连续履约零违约检查
```

配套的 `pyproject.toml` 保持克制、极速且零黑盒私有包依赖：

```toml
[project]
name = "industrial-power-trading-lab"
version = "0.1.0"
description = "Leakage-free electricity spot trading forecast, joint scenarios, and CVaR/MILP replay pipeline"
requires-python = ">=3.11"
dependencies = [
    "numpy>=1.26",
    "scipy>=1.13",
    "pandas>=2.2",
]

[project.optional-dependencies]
tsfm = ["chronos-forecasting>=2.0", "timesfm>=1.2"]
fastdb = ["duckdb>=1.1", "polars>=1.12"]

[tool.ruff]
line-length = 100
target-version = "py311"

[tool.ruff.lint]
select = ["E", "F", "I", "B", "UP"]
```

坚持这套“底层依靠 `NumPy/SciPy/DuckDB` 坚实公开底座 + 中间用 `as-of` 测试焊死时间边界 + 顶层按 `uv run` 与 `ruff check` 自动化验收”的工程纪律，你的代码仓库无论是用于个人作品集展示，还是在入职后平滑迁入企业内网处理真实交易台账，都能做到零技术债、开箱即跑。
