# 预测与交易决策文献核查　｜　第 05–07 章计划附录

建议用同一张次日购电单串起三章。读者先圈出截止时刻能看见的数据，再分别预测用多少电、风光能发多少电、偏差按什么价格结算，最后把同一组预测交给两种申报策略。以下为原文核查与拟议验收，未经本地实证的效果保留为假设。

## 05　先让初学者找到预测的第一小时

沿用[第 05 章](../public/chapters/05-asof-cutoff.md)的教学时点。假设 D−1 日 09:30 冻结，按小时起点标记，电表只收到 00–07 时八个数。从下一格 08 时到午夜还隔 16 格，再接 D 日 24 格。让读者在时间轴上数出 **40 步，保留第 17–40 步**。**版本边界**。以下是审计旧基线时的状态。现行下载包将真实 Chronos-2 与 Chronos-Bolt small 分别实现，已用两个固定版本做同窗对照，见[第 06 章](../public/chapters/06-tsfm-benchmark.md)及[实跑记录](verification.md)。

旧版[预测脚本](../public/downloads/industrial_trading_pipeline/step2_forecast_benchmark.py)可选路径取 32 步的末 24 步，实际覆盖 D−1 日 16 时至 D 日 15 时。验收时用连续小时编号代替模型输出，逐格断言交付日和时刻。历史最后一格应按数据源单独确定，昨日同小时尚未到达时改用上周同小时。

[回连专题](../public/knowledge/04-asof-join.md)应区分写入与可读。以 PostgreSQL 为例，CURRENT_TIMESTAMP 取事务开始时间，跨过截止点才提交的记录可能被误收。[官方时间语义](https://www.postgresql.org/docs/current/functions-datetime.html#FUNCTIONS-DATETIME-CURRENT) 建议保存实际可读批次和版本，测试同秒多版、撤回、全缺失与迟到。无可用版本时显式标缺，避免[天气脚本](../public/downloads/industrial_trading_pipeline/step1_asof_dataset.py)默认零值混入气温。

**把防泄漏测试延伸到申报量。** 按[预测脚本](../public/downloads/industrial_trading_pipeline/step2_forecast_benchmark.py)默认切分，首个测试日编号为 70，校准残差却含第 69 日整天实绩。当日早晨尚无晚间实绩。每次决策前按标签到达时间筛选完整残差块，同时核查实时价差的早间真值是否可用。固定随机种子，篡改截止后才到的标签，快照、模型、情景和首日申报均应不变。

## 06　分任务选基线，再检验时序基础模型

| 任务 | 原始证据 | 拟给读者的第一道实验 |
| --- | --- | --- |
| 用户负荷 | [GEFCom2014 负荷论文](https://www.sciencedirect.com/science/article/pii/S0169207015001491)研究提前一个月的逐时概率负荷 | 从上周同小时起步，逐项加入班次、检修与气温预报。区分刚性用量和交给优化器排程的可调负荷，防止重复相加。另做日前验证。 |
| 风电与光伏 | [风光赛题论文](https://www.sciencedirect.com/science/article/pii/S0169207015001521)对归一化出力做树模型集成和单调校正 | 先将预测出力比例乘可用容量，再乘时段小时数得到 MWh。分别检查风速变化、光伏夜间零值与爬坡，区分可发功率、限发后实发功率。 |
| 日前价、实时价与价差 | [日前电价基准](https://arxiv.org/abs/2008.08004)与[配套 LEAR 源码](https://raw.githubusercontent.com/jeslago/epftoolbox/master/epftoolbox/models/_lear.py)提供可复核对照 | 用同期系统负荷预报减风光预报得到简化净负荷，比较加入前后的价格误差。分别报告负价、尖峰和常态 MAE，价差单独验算。 |

[第 06 章](../public/chapters/06-tsfm-benchmark.md)与下载包需统一命名。标准 LEAR 用[平方误差加 L1 惩罚](https://scikit-learn.org/stable/modules/generated/sklearn.linear_model.Lasso.html)。现有线性规划用绝对残差加 L1，宜标为正则化最小绝对偏差回归。另一个分位数线性规划也应单列，若新增 [LightGBM](https://lightgbm.readthedocs.io/en/stable/Parameters.html)，用 objective=quantile 分别指定各分位的 alpha。

**把架构示意与实际权重分开。** [Chronos-2 论文第 3 节](https://arxiv.org/html/2510.15821v1)按历史非缺失值的均值和标准差缩放，再做 arcsinh。缺失值用零与掩码表示，组注意力在同组同一块位置交换信息。[官方配置](https://huggingface.co/amazon/chronos-2/blob/main/config.json)的块长和步长均为 16，168 点左补 8 点得到 11 块，预测头有 21 个分位。[专题](../public/knowledge/05-tsfm-chronos.md)的 24/12 滑窗得到 13 块可作对照练习。[模型源码](https://raw.githubusercontent.com/amazon-science/chronos-forecasting/main/src/chronos/chronos2/model.py)已逆变换，调用方重复执行 sinh 会破坏单位。[TimesFM 2.5](https://github.com/google-research/timesfm)通过 XReg 支持协变量，[PatchTST](https://arxiv.org/abs/2211.14730)可用于讲通道独立，两者应另画输入输出。

[预测脚本](../public/downloads/industrial_trading_pipeline/step2_forecast_benchmark.py)可选项实际加载 amazon/chronos-bolt-small，只传负荷历史，还以融合结果覆盖基线。后续应逐项保存模型标识、权重版本、目标时刻、输入快照、分位网格和原始预测，独立列出纯历史、同版协变量、零样本、微调和集成结果。未运行的模型标为未运行。记录预训练数据边界，重叠不明时另设权重发布后的测试窗。[预训练泄漏研究](https://arxiv.org/abs/2510.13654)

[电价预印本表 1](https://arxiv.org/html/2607.02623v2)在 GridStatus2025 上用 2022–2024 年训练、2025 年测试。Chronos-2 纯历史、含协变量、CING-LEAR、后两者平均的 MAE 依次为 4.698、4.105、4.202、3.922。保留原表数值，勿改标为元/MWh 或据此承诺本地节费。[负荷预印本第 II-C 节](https://arxiv.org/html/2610.07232v1)用独立高斯扰动，强噪声下 TimesNet 较稳。固定偏热 3℃、连续断流与回退旧版属于新增实验，应与原文分列。

**让读者交一张逐日成绩单。** [当前脚本](../public/downloads/industrial_trading_pipeline/step2_forecast_benchmark.py)在验证段和测试段分别固定训练集，随日期更新滞后输入。建议区分固定模型逐日推断和每天重新拟合。先在训练期内按时间顺序选超参数，另留校准期生成样本外误差，最后冻结方案进入测试期。两组模型按同一个交付日配对，列出日损失差、连续日期分块重采样区间、尖峰样本数与推理耗时。仅凭短测试段均值或一次显著性检验不足以承诺长期收益。

## 07　从一条分位线到一整天的账单

1. **分位数可能有多个最优解。** [分位数评分定理](https://arxiv.org/pdf/0912.0902#page=21)给出 Pinball 最优条件 $F(q^-)\le\tau\le F(q)$。若 100、500 各占一半，中位数取两者之间任意值都最优。固定、非负且和为正的单位欠购与超购代价才可直接套用报童分位比。随机有符号价差须回到账单。
2. **先评逐时分布。** 沿用[第 07 章](../public/chapters/07-quantiles-risk.md)未乘二的 Pinball 定义，$\mathrm{CRPS}=2\int_0^1 L_\tau(y,q_\tau)\,d\tau$。只给三个分位时报告各分位损失、80% 区间覆盖率和宽度，或注明[加权区间评分的近似条件](https://arxiv.org/pdf/2005.12881#page=13)。[情景脚本](../public/downloads/industrial_trading_pipeline/step3_joint_scenarios.py)按区间半宽缩放残差，未执行[保形分位数回归定理 1](https://arxiv.org/pdf/1905.03222#page=5)所需的校准步骤，时序样本的可交换性也须论证，故只报告实测覆盖率。
3. **再评轨迹。** 保留整日负荷与价差残差配对，设置随机打乱配对的对照。按训练窗尺度统一量纲，比较能量评分、[变差函数评分](https://journals.ametsoc.org/doi/10.1175/MWR-D-14-00269.1)及连续两小时高价概率。[风光负荷情景研究](https://arxiv.org/abs/2106.09370)同时考察预测质量和零售商决策价值。现有脚本固定预测日前价，应标明忽略了日前价不确定性，进阶实验再联合抽取负荷、日前价和价差。
4. **最后锁定行动再结算。** [G/J 反例](../public/knowledge/06-joint-scenarios.md)中，J 两条路径价差绝对值均为 400。若日前固定首小时充、次小时放各 1 MWh，忽略损耗，收益为正负 400 元各半，期望为零。补写初始电量、功率和观察价格的时点。用[四组回放](../public/downloads/industrial_trading_pipeline/step4_cvar_flex_milp.py)交叉更换预测与策略，各预测用自身样本外残差，固定情景方法和约束，按日配对比较账单、尾部平均成本与违规率。保留 [330 元反例](../public/downloads/power_market_lab.py)，将按实绩申报称为对账基准，允许相对它的成本差为负。

**结课手算。** 沿用[第 07 章三情景](../public/chapters/07-quantiles-risk.md)，记实际用电为 $Y$，固定申报量为 $q$，价差为 $d$。由期望展开可得

$$
\mathbb E[(Y-q)d]=(\mathbb E[Y]-q)\mathbb E[d]+\operatorname{Cov}(Y,d).
$$

申报 10 MWh 时，$170=(-0.45)(-32.5)+155.375$ 元。固定情景分布、忽略额外考核且只最小化期望账单时，申报量每增加 1 MWh，期望账单增加 32.5 元。协方差改变成本水平，在上述假设下不改变这条直线的斜率。加入尾部风险或可调负荷后再重新求解，比较策略何时发生变化。
