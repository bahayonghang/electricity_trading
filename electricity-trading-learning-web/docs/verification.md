# 教程验收记录

本轮在 2026-12-27 的 Windows 工作区执行。以下是本地可复算结果。读者试读和生产账单验证另列。

## 对照计划

|范围|成果|复核入口与结果|
|---|---|---|
|P0.1 推导和规则|主体、合同净额、曲线、月费、分位和风险解|[安徽证据表](../public/knowledge/01-anhui-rules.md)、[共享数据](../public/downloads/industrial_trading_pipeline/examples.json)、[跨例测试](../tests/reconciliation.test.ts)。保留旧算例审计供对比|
|P0.2 时点|选择最高可见版本，分开训练、校准、实测到达和 40 步时距|[Python 反例](../public/downloads/industrial_trading_pipeline/test_replay.py)。篡改未来负荷与价格不影响首日报量，旧版本重送不能覆盖新版本|
|P0.3 费用与约束|申报边界、逐时回收、最短开机、功率和末端状态|单小时枚举与 LP 连续解、独立账单复核、晚启动和超功率反例，强制超时走备用计划|
|P0.4 日回放|日账、分项、随机种子、容差与回退|[20 天 × 4 组及每小时 D 账](../public/downloads/industrial_trading_pipeline/replay-example.json)，解压重跑 80 个日成本最大绝对差为 0|
|P1.1 入门与行业|00A–C、01–04 与 15|[电表](../public/chapters/00A-meter.md)、[电网](../public/chapters/00B-grid.md)、[成本](../public/chapters/00C-economics.md)、[行业统计](../public/chapters/15-industry-outlook.md)|
|P1.2 预测|公开电价与模拟多目标、真实权重推理|[第 06 章](../public/chapters/06-tsfm-benchmark.md)、[逐日记录](../public/downloads/industrial_trading_pipeline/forecast-example.json)。解压包复跑全部预测，除耗时外 JSON 数值一致|
|P1.3 交易|买方、卖方、聚合、改报、审计和回退|[决策表](../public/chapters/08-cvar-procurement.md)与 [market_cases.py](../public/downloads/industrial_trading_pipeline/market_cases.py)。可行备选 1010，拒绝 0011。改排产未改报，成本可从 6600 增至 7400|
|P1.4 集成|19 章、16 专题、原有 10 个沙盘及 6 个章内练习，18 个 ZIP 成员|[浏览器验收](../scripts/verify-reader.py)、[路由与交互检查](../tests/course.test.ts)、[归档检查](../scripts/package-course.py)|
|P2 选修|三节点有损、日内信息、联合生成、区域迁移、决策训练与跨日储能|[第 16 章](../public/chapters/16-research-lab.md)与[六项结果](../public/downloads/industrial_trading_pipeline/research-example.json)，接受模型落败与不同评分排序不一致|

## 对账与误差

金额先用原精度相加再到分。按实绩报量只是参照。四格总账 13,710 元，实绩报量 13,360，A 和 B 分别 13,660 与 13,330。实时价为 300、370、700 时，两方案费用差为 −70、0、330 元。12 月 744 格每格 10 MWh 时，代理购电电度费 4,833,508 元。零售示例以 373.984 元/MWh 封顶，38 MWh 得 14,211.39 元。逐时回收与逐日净额对照为 130 与 0 元。80% 尾均值、权重 0.105 下的整数目标 4020.50、连续目标 4019.20 元。

|合成工厂，元|A|B|C|D|A−D|
|---|---:|---:|---:|---:|---:|
|修正前，历史存证|1729725.99|1722702.69|1731622.44|1696434.14|33291.85|
|修正后，50 情景|1738206.99|1729696.41|1700049.53|1686489.00|51717.99|
|修正后，200 情景|1738206.99|1729696.41|1700664.38|1684953.96|53253.03|

旧版与本版的生成过程、时点、情景构造和费用范围均有变化，不能把两次节省之差归因于单一修复。固定 90 天，种子 2027，回放第 70–89 日。200 情景下，A−B 为 8510.58，A−C 为 37542.61，B+C−A−D 为 7199.85。第 70 日组 D 为 90988.55，交互 −109.56 元。单日不保证正协同。40 次求解的中位时长约 2.42 秒、95 分位约 12.67 秒、最大约 13.57 秒。每次上限 30 秒，相对间隙 1e−7，分项汇总差不超过 1e−6 元。两组情景数基准均无回退或硬约束违规。另以模拟返回状态触发超时，备用计划通过独立检查。

Python 3.11.12，NumPy 2.4.6，SciPy 1.17.1，scikit-learn 1.9.1，LightGBM 4.7.0，chronos-forecasting 3.0.0，PyTorch 2.16.0，CPU。公开数据版本由脚本校验，研究练习不随包再分发原数据。真实权重为 [Chronos-2](https://huggingface.co/amazon/chronos-2/tree/915ec4364a8c2ad819c5cbfaf17fb092943969b0) 与 [Chronos-Bolt small](https://huggingface.co/amazon/chronos-bolt-small/tree/a910a04544e1ca518777f0ebc30f0ca2a0ea08bb)。运行 `--tsfm` 和 `--enable-chronos2` 两个入口。模拟负荷 20 天 × 24 小时，Chronos-2 历史与含温度版本 MAE 分别 0.692、0.529 MWh，同窗 LightGBM 为 0.442。真实比利时电价 2016 年等权 LEAR 与树模型 MAE 6.643 欧元/MWh。两项任务、币种和数据口径不能合并。

## 复现

从站点根目录执行下列命令。Python 选修与完整回放的参数见[下载手册](../public/downloads/industrial_trading_pipeline/README.md)。先将 ZIP 解压到站点之外，避免将环境与缓存发布到 public。

```sh
npm run content:sync
npm run check
python -B public/downloads/power_market_lab.py
python -B scripts/package-course.py --check
ruff check --no-cache public/downloads scripts/package-course.py scripts/verify-reader.py
```

- Node 测试 35 项通过，含原沙盘 30 组预设、公式渲染、旧章节与新增路由、预报乱序、独立对账、Python 和 ZIP 检查。TypeScript 与 Vite 生产构建通过。解压后 `uv run python -m unittest discover` 通过 13 项，`uv run python run_all.py --report verified.json` 完成 20 天全回放。
- 另以 DuckDB 和 Polars 1.32.3 执行专题查询，验证同一目标时刻 2 版 09:28 到、1 版 09:29 重送、3 版 09:31 到，冻结 09:30 得 2 版。运行知识专题独立 Python 示例和建表语句。仅提供函数定义的片段不视为真实业务验收。时序专题的 168 点输入也以真实模型检查，原始输出 1 × 40 × 3，截取 24 个目标小时。
- 浏览器验收使用独立安装 Playwright 及 Chromium 的环境。在运行 `npm run dev` 后执行 `python scripts/verify-reader.py http://127.0.0.1:5173`，端口按启动信息替换。核验 1360 × 864 与 390 × 864、亮暗切换、键盘展开、公式、长行、练习换身份与改价、换预测与限额、迟到版本拒绝及 24 格毕业账。两套毕业参考值为 74723 与 75083 元。原生桌面应用、更多浏览器及无障碍全矩阵未测。
- 对正文、专题和源文件中提取到的 92 个外部地址进行 HTTP 范围 GET，复查均为 2xx。原 302 号文件下载地址返回 405，改链至[政府站代理购电表中对该文件的引用](https://www.ahgc.gov.cn/file_cz/2/202604/20260409e07d3b65b56c4421bd8fb8af250bb90e.pdf#page=1)。访问成功不表示每一条款仍有效，也不能识别全部软错误页面。

## 尚未验证

尚无真实零基础学员的独立试读记录。建议试读记录首个卡点、原话、耗时、是否读过提示和最终算式。实际企业的计量延迟、合同、审批与清算文件未接入。机制电量口径、需量折扣及 6.4 版正式结算原文的边界见[证据说明](evidence-boundaries.md)。选修为可复算的简化模型，没有实盘申报、生产性能承诺或收益保证。
