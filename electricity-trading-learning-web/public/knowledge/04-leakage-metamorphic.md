---
title: 从水泥窑 f-CaO 软测量迁移的双向变形防泄漏测试体系
summary: 将工业过程离线化验纯滞后保护形式化为因果不变性算子，给出可拦截全局归一化、居中滤波、后向填充与发布时间错用的完整 Pytest 测试夹具。
order: 7
section: 数据与预测
chapter: asof-cutoff
---

在水泥熟料煅烧过程控制中，回转窑窑尾游离氧化钙（`f-CaO`）的离线化验通常存在 45～90 分钟的取样研磨滴定滞后。老练的过程控制工程师都知道：验证一个软测量（Soft Sensor）模型有没有作弊，不用一行行翻它几千行的特征提取代码，只需要**把当前时刻之后才出化验单的那几行 `f-CaO` 改成 `999%` 再重跑一遍**——如果当前时刻的软测量输出晃动了哪怕一丝一毫，代码里必定藏着非因果泄漏！

在软件工程中，这种“不需要知道复杂黑盒函数的精确真值标签，而是通过对输入施加特定变换、检验输出是否严格满足某种代数不变关系”的方法，称为**变形测试（Metamorphic Testing）**。本篇导读将这套方法系统化为电力交易算法仓库的 **CI 必过防泄漏测试套件**。

## 1. 四类最隐蔽的“无心之失”泄漏（肉眼 Code Review 极易漏网）

在电力交易代码审查中，直接写 `feature = tomorrow_actual_price` 的低级错误很少见；真正毁掉实盘的往往是以下四种**藏在预处理工具函数里的隐性泄漏**：

| 隐性泄漏类型 | 典型问题代码写法 | 为什么离线肉眼极难发现？ | 变形篡改测试如何一秒抓获？ |
| :--- | :--- | :--- | :--- |
| **1. 全表统计量泄漏（Scaler / Imputer Leakage）** | 在时间切分前执行 `scaler.fit(full_df)` 或按全表均值填补缺失 `df.fillna(df.mean())` | 只是均值方差微调，曲线形状不变，但在寒潮尖峰月提前知道了未来极值方差 | 把未来某天电价改成 `10^8`，全表均值方差剧变，历史第一天的归一化输入与预测立刻发生漂移！ |
| **2. 非因果平滑与居中窗口（Centered Window / Savitzky-Golay）** | `s.rolling(5, center=True).mean()` 或双向零相位滤波 `scipy.signal.filtfilt` | 工业信号去噪常用 `filtfilt` 消除相位滞后，但它从右往左扫了一遍未来序列！ | 篡改 `t+1` 或 `t+2` 的负荷，当前 `t` 时刻的滤波特征立刻跟着跳变 |
| **3. 后向填充与插值越界（`bfill` / `interpolate`）** | 对整张历史宽表调 `df.interpolate("linear")` 补电表断流空洞 | 历史中间缺口被首尾两端线性连线补得严丝合缝，实盘最新末端却根本没有右端点 | 篡改断流区间右侧恢复点的值为 `-999`，断流点左侧预测输出随之改变 |
| **4. 时间戳列选错（`published_at` 冒充 `available_at`）** | `WHERE published_at <= decision_at` | 大多数正常日子里 `07:00` 发布的预报 `07:10` 就入库了，两者在 `09:30` 结果一样；唯独临界点 `09:25` 发布、`09:35` 入库那天露馅 | 专门构造 `published_at < decision_at < available_at` 的临界夹心记录并篡改为 `999℃`，一击必中！ |

## 2. 双向变形测试的数学形式化定义

设完整数据库状态为 $\mathcal{D}$，整个“特征快照构造 + 缩放变换 + 模型推理 + 优化求解”端到端黑盒算子为 $\mathcal{M}(\mathcal{D}, t_{\text{dec}})$，输出为日前 24 小时建议申报向量 $\hat{\mathbf{Q}}_{\text{DA}} \in \mathbb{R}^{24}$。

我们将数据库 $\mathcal{D}$ 相对于决策截止时刻 $t_{\text{dec}}$ 划分为两个互不相交的子集：
- **过去合法可见集**：$\mathcal{D}_{\le}(t_{\text{dec}}) = \{ r \in \mathcal{D} \mid t_{\text{avail}}(r) \le t_{\text{dec}} \}$；
- **未来不可见隔离集**：$\mathcal{D}_{>}(t_{\text{dec}}) = \{ r \in \mathcal{D} \mid t_{\text{avail}}(r) > t_{\text{dec}} \}$（包含晚到预报、未来实测电表以及 `label_available_at > t_dec` 的延后账单）。

一个合格的生产级交易管道 $\mathcal{M}$ 必须同时通过以下**双向变形关系（Bidirectional Metamorphic Relations）**：

1. **MR-1 未来盲区绝对不变性（Causal Invariance，防泄漏）**：
   对任意作用在不可见集 $\mathcal{D}_{>}(t_{\text{dec}})$ 上的极端扰动算子 $\Phi_{\text{corrupt}}$（包括将数值改为 $\pm 10^6$、随机打乱、甚至将整个 $\mathcal{D}_{>}$ 子集物理删除）：
   $$\mathcal{M}\big(\mathcal{D}_{\le}(t_{\text{dec}}) \cup \Phi_{\text{corrupt}}(\mathcal{D}_{>}(t_{\text{dec}})),\; t_{\text{dec}}\big) \equiv \mathcal{M}\big(\mathcal{D},\; t_{\text{dec}}\big) \quad \text{（浮点数逐位相等，容差 }0.0\text{！）}$$
2. **MR-2 解锁时刻有效敏感性（Unlock Sensitivity，防误杀/防死锁）**：
   取一条有效业务新记录 $r^* \in \mathcal{D}_{>}(t_{\text{dec}})$（其入库时刻为 $t^* = t_{\text{avail}}(r^*) > t_{\text{dec}}$），当决策时钟推进至 $t'_{\text{dec}} \ge t^*$ 且无更新版本覆盖 $r^*$ 时，对 $r^*$ 施加实质业务扰动 $\delta \neq 0$ 必须能够传导至特征快照（以及依赖该特征的模型输出）：
   $$\text{Snapshot}\big(\mathcal{D}^{(r^* + \delta)},\; t'_{\text{dec}}\big) \neq \text{Snapshot}\big(\mathcal{D},\; t'_{\text{dec}}\big)$$

### 为什么只有 MR-1 不够，必须配上 MR-2？
试想一个滑稽的极端情况：某程序员为了100%通过防泄漏检查，把特征查询写成了 `WHERE 1 = 0`（永远返回空表，永远退回常数 `10.0 MWh`）！这个废掉的系统在 MR-1 下确实怎么篡改未来都纹丝不动，但 MR-2 会在下一秒揭穿它根本没有把已经合法入库的新鲜预报吸纳进来！**一反一正两道锁合在一起，才叫既不越界偷看、也不闭目塞听。**

## 3. 可直接放入仓库 `tests/` 的 Pytest 完整测试夹具模板

下面这套零私有依赖代码可以直接拷进你的 Python 算法仓库（配合公开基准库如 [EPF Toolbox](https://github.com/jeslago/epftoolbox) 或 [Nixtla StatsForecast](https://github.com/Nixtla/statsforecast) 使用），在每次 `git push` 时自动守护整条特征与推理流水线：

**可独立运行 · 先安装片段中导入的第三方库**

```python
from copy import deepcopy
from dataclasses import dataclass
from datetime import datetime
from typing import Callable


@dataclass
class AppendRecord:
    key: str
    valid_at: datetime
    published_at: datetime
    available_at: datetime
    version: int
    value: float


def reference_pipeline(records: list[AppendRecord], decision_at: datetime) -> dict[str, float]:
    """示范端到端特征+预测函数：严格只使用 available_at <= decision_at 的记录。"""
    visible = [r for r in records if r.available_at <= decision_at]
    if not visible:
        return {"selected_temp": 20.0, "bid_mwh": 8.0}  # 断流保底降级

    # 仅在可见集内部计算历史统计量（严禁在过滤前对 records 求均值！）
    latest_by_key: dict[str, AppendRecord] = {}
    for r in visible:
        prev = latest_by_key.get(r.key)
        if prev is None or (r.version, r.available_at) > (prev.version, prev.available_at):
            latest_by_key[r.key] = r

    temp = latest_by_key["nwp_d_18h"].value
    # 简化负荷响应模型：超过 30℃ 每升高 1℃ 多报 0.35 MWh
    bid_mwh = 8.0 + max(0.0, temp - 30.0) * 0.35
    return {"selected_temp": temp, "bid_mwh": round(bid_mwh, 6)}


def assert_bidirectional_no_leakage(
    pipeline_fn: Callable[[list[AppendRecord], datetime], dict[str, float]],
) -> None:
    """通用双向变形防泄漏测试器：可包裹任意自定义预测/优化 Pipeline。"""
    parse = datetime.fromisoformat
    t_dec = parse("2027-01-09T09:30:00+08:00")
    t_unlock = parse("2027-01-09T09:40:00+08:00")

    base_db = [
        AppendRecord(
            key="nwp_d_18h",
            valid_at=parse("2027-01-10T18:00:00+08:00"),
            published_at=parse("2027-01-09T07:00:00+08:00"),
            available_at=parse("2027-01-09T07:10:00+08:00"),
            version=1,
            value=32.0,
        ),
        # 夹心陷阱记录：09:25 已外部发布，但 09:35 才入库！
        AppendRecord(
            key="nwp_d_18h",
            valid_at=parse("2027-01-10T18:00:00+08:00"),
            published_at=parse("2027-01-09T09:25:00+08:00"),
            available_at=parse("2027-01-09T09:35:00+08:00"),
            version=2,
            value=36.0,
        ),
    ]

    # 基准运行（09:30）
    out_clean = pipeline_fn(base_db, t_dec)

    # MR-1a: 极端数值污染所有晚到记录（36℃ -> +99999.0℃）
    mutated_db = deepcopy(base_db)
    for r in mutated_db:
        if r.available_at > t_dec:
            r.value = 99999.0
    out_mutated = pipeline_fn(mutated_db, t_dec)
    assert out_mutated == out_clean, f"触发未来数值泄漏！原输出 {out_clean} != 篡改后 {out_mutated}"

    # MR-1b: 物理删空所有晚到记录（验证无行数统计或全表聚合泄漏）
    truncated_db = [deepcopy(r) for r in base_db if r.available_at <= t_dec]
    out_truncated = pipeline_fn(truncated_db, t_dec)
    assert out_truncated == out_clean, f"触发未来行数/存在性泄漏！{out_truncated} != {out_clean}"

    # MR-2: 推进决策时刻至 09:40（晚于 09:35），必须正常吸纳 v2 并反映其变化
    out_unlocked_36 = pipeline_fn(base_db, t_unlock)
    out_unlocked_99 = pipeline_fn(mutated_db, t_unlock)
    assert out_unlocked_36["selected_temp"] == 36.0, "解锁时刻未能读取合法新版本 v2！"
    assert out_unlocked_99["bid_mwh"] > out_unlocked_36["bid_mwh"], "模型对已解锁特征丧失敏感性！"


if __name__ == "__main__":
    assert_bidirectional_no_leakage(reference_pipeline)
    print("双向变形防泄漏测试（MR-1a + MR-1b + MR-2）全部通过！")
```

## 4. 把变形测试推广到滚动回测循环的三条工程守则

1. **不仅篡改数值，还要测试“删掉未来行（`MR-1b`）”**：有些代码虽然没读未来行的温度值，但写了 `len(df)` 或按版本号最大值做分母——删空 `available_at > decision_at` 的行断言输出不变，能连这种元数据泄漏一起抓出来。
2. **禁止在 Pytest 断言里放宽浮点容差掩盖微弱泄漏**：同一台机器、固定随机种子下，未来数据的任何改动对当前输出的合理影响必须是**精确的 `0.0`**（不是 `1e-3`！一旦出现 `1e-4` 的差异，往往就是全表 `StandardScaler` 或全表缺失率统计漏进来了）。
3. **每次新增特征表必须先注册夹心测试行**：只要往模型里新加一路特征（如水电蓄能披露、检修计划、省间联络线计划），必须在单元测试夹具里给该特征放一条 `published_at = 09:20, available_at = 09:35` 的夹心毒丸记录，绿灯通过后方可合并主干分支。
