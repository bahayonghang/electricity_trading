# 电力交易实验手册

用 Python 3.11 和 [uv](https://docs.astral.sh/uv/) 在解压后的项目目录运行。首次运行需要网络安装依赖。只学手算时，网站另附单文件 `power_market_lab.py`。这里的路径均相对于本目录。

## 先确认计算正确

```sh
uv run python -m unittest discover
uv run python market_cases.py
uv run python run_all.py --days 1 --report one.json
uv run python run_all.py --report full.json
uv run python run_all.py --scenarios 50 --report fewer.json
```

输入为 90 天合成量价。用 D−1 09:30 的教学快照，小时标签在时段结束后 60 分钟可用。拟合 7–33 日，留出 35–68 日配对残差，用 7–68 日重拟合，测试 70–89 日。固定参数，逐日更新合法输入。`--days` 只缩短末端结算。S 为情景数，默认 200，并非独立历史日数。

- A、B 固定排产，C、D 做一次性全天风险规划。A、C 用周前值，B、D 用 L1 正则绝对偏差回归。负荷与价差按同日采样，假设日前价取预测值。电量 MWh，价格元/MWh。
- 先比较 `replay-example.json` 中的 `days`。按日将 `hourly_D` 的 contract、da、rt、recovery、ops 五列相加等于 D。启动和电池磨损分列于电费之外。容差 1e−6 元，最后到分。HiGHS 相对间隙 1e−7，每次限 30 秒，超时回退固定排产，记录 fallback。机器、求解器版本、并列最优解和超时都可能影响实绩。
- 申报等于成交，价格外生，逐时回收、15% 容忍带、0–20 MWh 和日末边界为课堂假设。`clawback(..., daily=True)` 另示按日净额，优化器采用逐时取正。实际市场须复核主体、价格版本和聚合顺序。
- `market_cases.py` 单独对照离散和连续解、发电报价、改报、五表审计和毕业题。单小时风险取 80% 和 0.105，全天实验取 90% 和 0.25。

## 公开数据和可选真实模型

```sh
uv run --extra study python forecast_lab.py --data data --out scores.json
uv run --extra study --extra tsfm python forecast_lab.py --data data --tsfm --out models.json
uv run --extra tsfm python run_all.py --enable-chronos2 --days 1 --report compare.json
uv run --extra study python research_lab.py --data data --out research.json
```

`forecast_lab.py` 从 [Zenodo 4624805](https://zenodo.org/records/4624805) 获取 BE.csv，研究实验另取 FR.csv，记录为 `other-open`。原始文件不随包再分发。可手工置于 data/course-BE.csv 与 data/course-FR.csv，脚本校验 SHA-256。采用数据文件已整理的本地日历小时，2011-01-09 至 2016-12-31，价格欧元/MWh，不能从文件还原真实历史发布时间。不得将欧洲价格与工厂模拟成本相加。

`forecast-example.json` 为一次实际运行记录。public.dates 与每个模型的 daily 按位置对应，by_hour 给出各交付小时 MAE，interval 为分位和覆盖，delta_ci 是相对季节基线的配对日区块经验区间。synthetic 中 raw 保存 D 日的 24 × 3 原始分位，未由其他预测覆盖。`--tsfm` 使用 CPU，另需 PyTorch、模型下载和内存。可将 COURSE_CHRONOS2 和 COURSE_BOLT 指向对应版本离线目录。默认不运行权重，明确请求后缺失将报错。Chronos-2 在 `run_all.py` 中只作同窗对照，未进入策略，不能把组 D 收益归于它。

预训练权重按[Chronos-2](https://huggingface.co/amazon/chronos-2)和[Chronos-Bolt small](https://huggingface.co/amazon/chronos-bolt-small)各自模型卡授权。版本见源码与样例。PatchTST 是单变量小型教学实现。网络、发布许可和模型身份应在更换版本时复核。`research-example.json` 为六项研究练习的可重跑输出。
