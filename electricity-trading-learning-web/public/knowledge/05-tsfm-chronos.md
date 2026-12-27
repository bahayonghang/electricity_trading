---
title: 次日 24 小时为何要预测 40 步？从电表读数到 Chronos-2 的分位数
summary: 用连续小时编号查出错位，画出 168 小时的掩码和分块，核对 Chronos-2、Chronos-Bolt、TimesFM 2.5 与 PatchTST 各能看到什么。
order: 8
section: 数据与预测
chapter: tsfm-benchmark
---

明天零点，水泥厂要为第一个小时准备多少电？你拿到了一列 24 个预测值，第一格写着 10.2 MWh。先别急着抄到申报单上。**这格对应明天零点，还是今天下午四点？**

本篇继续用[第 05 章的冻结快照](#/chapter/asof-cutoff)。时区固定为 UTC+8，小时按起点标记，目标是每小时的**刚性用电量**，单位 MWh。可由优化器安排的粉磨用电单列。下文日期、负荷、温度和读数延迟均为教学设定。两个离线练习无需权重，最后给出可选模型接口。

## 1　把明天零点标在一把有刻度的尺上

交付日记为 $D$。在 $D-1$ 日 09:30 冻结数据，电表只交来了当天 00 至 07 时八格。最后一个数表示 07:00 至 08:00 的电量。即使墙上时钟已经过了九点，预测的第 1 步仍从 **08:00** 开始。

```text
小时起点     D−1 07  │ 08 … 09 … 23 │ D 00 … 15 │ 16 … 23
模型步号          0  │  1 …  2 … 16 │   17 … 32 │ 33 … 40
业务用途      最后实测 │    补齐间隔   │      次日交付的 24 格
气温输入      历史版本 │ ← 冻结前已可读的预报，逐格对时 →
```

从 08 时起到午夜前有 16 格。加上次日 24 格，共请求 40 步。假如只请求 32 步再截尾 24 步，拿到的是第 9 到 32 步，即 **$D-1$ 日 16 时至 $D$ 日 15 时**。长度检查会通过，次日傍晚八格却全丢了。

设 $t_0$ 为该目标最后可用的小时起点，$d$ 为交付日起点，$\Delta$ 为一小时。对下面这个整点、固定时区且无夏令时的例子，计算

$$
G=\frac{d-(t_0+\Delta)}{\Delta},\qquad H=G+24,\qquad t_h=t_0+h\Delta.
$$

$G$ 是交付前还需走过的小时数，$H$ 是传给模型的跨度。数据库可能给不同数据源不同延迟。换成实时电价时要重新找 $t_0$。跨夏令时市场还要向交易日历索取实际交付时段列表。

### 离线练习一　先让模型只报步号

以下 Python 3.10+ 代码只用标准库。让“预测值”等于步号，按时间戳取交集并检查交付日完整性。第二天若数据延迟加大，答案应该随之变化。

```python
from datetime import datetime, timedelta, timezone

hour = timedelta(hours=1)
day = datetime(2026, 7, 8, tzinfo=timezone(8 * hour))
cutoff = (day - 24 * hour).replace(hour=9, minute=30)
delivery = [day + i * hour for i in range(24)]

def timeline(last):
    first = last + hour
    gap, remainder = divmod(day - first, hour)
    if remainder or gap < 0 or first > cutoff:
        raise ValueError("检查最后一格的整点、区间终点和截止时间")
    return [first + i * hour for i in range(gap + len(delivery))]

def select_day(times, values):
    rows = dict(zip(times, values, strict=True))
    if len(rows) != len(times) or not set(delivery) <= rows.keys():
        raise ValueError("时刻重复或交付日不完整")
    return [rows[t] for t in delivery]

last = day - 17 * hour  # D−1 07:00
future = timeline(last)
for end, first_step in [(last, 17), (last - 2 * hour, 19)]:
    times = timeline(end)
    steps = select_day(times, range(1, len(times) + 1))
    assert steps == list(range(first_step, first_step + 24))
    print(len(times), steps[0], steps[-1])

try:
    select_day(future[:32], range(1, 33))
except ValueError:
    print("拒绝只覆盖到交付日 15 时的结果")
else:
    raise AssertionError("少了八小时却通过了检查")
```

应先打印 `40 17 40`，再打印 `42 19 42`，最后拒绝错窗。把全日 24 个步号都断言一遍，可以查出中间漏一格又重复一格的错误。`timeline` 假定来数已经通过[按可读时间回连](#/knowledge/04-asof-join)的检查。单靠观测区间已结束，不能证明数据当时已经可读。

## 2　同一条历史曲线，四种用法

先画出电表最近一周的 168 个值。上周同小时基线直接去曲线上取点。例如预测 $D$ 日 00 时，就查 $D-7$ 日 00 时。若要预测 $D$ 日 18 时，$D-1$ 日 18 时的读数在冻结点尚不存在，$D-7$ 日 18 时仍可作参照。

监督学习可以把往日许多“历史一周、随后若干小时”的窗口配成训练样本，让模型从预测误差中调整参数。时序基础模型还会先用大量不同来源的序列做**预训练**，希望把反复出现的周期、突变及相关性迁移到新序列。[Chronos-2 论文第 3、4 节](https://arxiv.org/html/2510.15821v1)说明了训练任务和数据构造。

| 实验 | 本地数据做什么 | 如何记录 |
| --- | --- | --- |
| 从头监督训练 | 用截止前已经到齐的标签，从初始参数拟合预测器 | 模型、训练窗口、调参日期 |
| 零样本推理 | 冻结预训练权重，把本次可见历史当作上下文 | 权重版本及实际输入，注明预训练重叠是否已知 |
| 少量样本适配 | 例如用留出的本地残差估计一个偏差修正量 | 原始预测与修正预测分列，注明修正量的拟合期 |
| 微调 | 在本地训练段更新部分或全部模型参数 | 初始权重、更新范围、验证期、停止条件 |

先问“温度预报从哪里进去”，就能读懂下面四条数据流。各行都是本课选定的使用方式。

```text
PatchTST 监督版   每条历史曲线 → 各自切块 → 共享编码器 → 各自预测
Chronos-Bolt     负荷历史     → 预训练模型直接多步预测 → 逐时分位
Chronos-2        负荷、气象、日历 → 时间与组注意力    → 目标分位
TimesFM 2.5      协变量回归拟合 → TimesFM 预测残差   → 加回回归预测
```

- [PatchTST 原论文](https://arxiv.org/abs/2211.14730v2)中的通道独立让不同序列共享嵌入和 Transformer 参数，每个通道独立计算。把天气并排放进输入表，负荷通道也不会自动读取它。论文还有自监督实验，本课把监督版放进纯历史组。
- [amazon/chronos-bolt-small 配置](https://huggingface.co/amazon/chronos-bolt-small/blob/main/config.json)指定 `ChronosBoltPipeline`，原生跨度 64，分位为 0.1 至 0.9 共九个。用[该版接口](https://raw.githubusercontent.com/amazon-science/chronos-forecasting/v2.3.2/src/chronos/chronos_bolt.py)传单变量历史张量，40 步在原生范围内。模型标识应逐字保存，切勿把这条结果登记为 Chronos-2。
- [Chronos-2](https://huggingface.co/amazon/chronos-2/blob/main/config.json)支持在同一任务里区分目标、仅有历史的辅助序列和有未来值的辅助序列。下节拆开这条路径。
- [TimesFM 2.5 的 XReg 实现](https://raw.githubusercontent.com/google-research/timesfm/master/src/timesfm/timesfm_2p5/timesfm_2p5_base.py)在 `forecast_with_covariates` 中提供两种组合。图中选 `xreg + timesfm`。反过来也可先由 TimesFM 预测，再回归残差。该实现要求编译配置开启 `return_backcast`。本例传 168 个负荷历史值，动态协变量每列拼接历史和未来共 208 个值，接口由长度差推断 40 步。若只拼 24 个次日值，它会推断 24 步，无法理解中间跳过的 16 小时。

## 3　把可见信息装进 Chronos-2

### 一行代表一条序列，一列代表一个小时

**协变量**指用来帮助预测的其他量。明天的小时编号可以精确知道。明天的气温只能取得某一版预报。“未来已知”描述的是在冻结时已经拿到这条输入，预报本身仍有误差。

下图用一个厂的四条序列示意。`●` 代表有值，`·` 代表缺失。每一行的左右两段都按同一套小时起点排列。

```text
组 A                过去 168 格   │ 过渡 16 格 │ 交付 24 格
刚性用电量 MWh       ● ● … ●      │ · · … ·   │ · · … ·
历史设备电流 A       ● · … ●      │ · · … ·   │ · · … ·
小时编号             ● ● … ●      │ ● ● … ●   │ ● ● … ●
当时可读的气温预报 ℃  ● ● … ●      │ ● · … ●   │ ● ● … ●
                     ↔ 同一行跨块看变化
                                  ↕ 同一块内跨行找关联
```

业务表可以按 `Y_hist[B,L,1]`、`X_hist[B,L,3]`、`X_future_asof[B,H,2]` 排列。这里 $B$ 是任务数，$L=168$，$H=40$。**这些是本课的表格约定。** 送到 [`chronos-forecasting==2.3.2` 的字典接口](https://raw.githubusercontent.com/amazon-science/chronos-forecasting/v2.3.2/src/chronos/chronos2/pipeline.py)时，每个任务拆成下面三项。

| 字段 | 本例形状 | 要核对的事 |
| --- | --- | --- |
| `target` | 一条长度 168 的数组 | 只有历史目标，保留小时网格与内部缺测 |
| `past_covariates` | 三个键，每个值长 168 | 电流、小时编号、历史各小时当时可见的气温预报 |
| `future_covariates` | 两个键，每个值长 40 | 小时编号、冻结前可读的气温预报，键名须在历史字典里出现 |

同批任务需有相同的目标维数与协变量键。若两个厂最后实测不同，先各算跨度，按相同跨度和字段分批。**时间戳和预报版本另留在快照里**，裸数组无法告诉模型某一列实际来自哪个小时。

### 离线练习二　用迟到预报攻击自己的输入表

接着运行下面的代码，需要 NumPy。假设 08:50 已可读的天气批次中缺了 09 时，10:00 又来了一版。这里用一个读取时间代表整批，给定每个目标时刻的气温。历史曲线也是手工合成的。生产回放还需处理签发、同秒修订、撤回及部分批次。

```python
import numpy as np

history = [last - i * hour for i in reversed(range(168))]
early = cutoff - timedelta(minutes=40)
late = cutoff + timedelta(minutes=30)
v1 = {t: 20.0 + t.hour / 4 for t in future}
del v1[future[1]]
v2 = {t: 30.0 for t in future}

def weather(batches):
    visible = {}
    for available_at, values in sorted(batches, key=lambda b: b[0]):
        if available_at <= cutoff:
            visible.update(values)
    return np.array([visible.get(t, np.nan) for t in future], dtype="float32")

def hours(times):
    return np.array([t.hour for t in times], dtype="float32")

temp = weather([(early, v1), (late, v2)])
assert np.isnan(temp[1]) and temp[0] == 22
np.testing.assert_equal(temp, weather([(early, v1), (late, {day: 99.0})]))
new = weather([(early, v1), (cutoff - timedelta(minutes=1), {day: 27.0})])
assert temp[16] == 20 and new[16] == 27

h = hours(history)
item = {
    "target": 9.0 + 2.0 * ((h >= 8) & (h < 18)).astype("float32"),
    "past_covariates": {
        "amp": 100 + h,
        "hour": h,
        "temp": 20 + h / 4,
    },
    "future_covariates": {"hour": hours(future), "temp": temp},
}
item["past_covariates"]["amp"][1] = np.nan
past, known = item["past_covariates"], item["future_covariates"]
assert known.keys() <= past.keys()
assert item["target"].shape == (168,) and np.isfinite(item["target"]).any()
assert all(v.shape == (168,) for v in past.values())
assert all(v.shape == (len(future),) for v in known.values())
assert all(not np.isinf(v).any() for v in [item["target"], *past.values(), *known.values()])
print(len(future), np.isnan(temp).sum(), int(known["hour"][16]))
```

应打印 `40 1 0`。第二步温度缺报，交付日零点在下标 16。把 10:00 才可读的温度改成 99℃，输入保持原样。若新值在 09:29 已可读，零点预报从 20℃ 变成 27℃。这两项一起测，才能排除“程序根本没读天气”造成的假通过。

真实缺报用 `NaN` 在原位置占一格。删行会让后面的小时全部左移，填 0 则把缺报变成了真实的 0℃。整列断流时可另试截点前的上一版或纯历史模型，必须记录回退来源与覆盖小时。这里的缺失值约定只针对下述 Chronos-2 数值接口。

## 4　从 168 个数到 11 个历史块

**先做纸上练习。** 一个块（patch）把连续几个小时放在一起交给模型。若块长 $P=24$、步长 $S=12$，从历史第 1 格起，不补齐，依次圈出第 1–24 格、第 13–36 格，直到第 145–168 格。相邻两块共用 12 格。

$$
N=\left\lfloor\frac{L-P}{S}\right\rfloor+1
 =\left\lfloor\frac{168-24}{12}\right\rfloor+1=13.
$$

**再核对权重。** [amazon/chronos-2 的配置](https://huggingface.co/amazon/chronos-2/blob/main/config.json)随[版本 95a9710](https://huggingface.co/amazon/chronos-2/commit/95a9710e2596287d08352589f42634fa5abdf0a7)加入。输入块长和步长都是 16，输出块长也是 16。历史和未来分开切块，历史左补、未来右补。

```text
历史 168 → 左补 8 → 176 格 → 11 块 ─┐
                                  ├─ 每行 11 + 1 个 REG + 3 = 15 个位置
未来  40 → 右补 8 →  48 格 →  3 块 ─┘
       第 1 块         第 2 块        第 3 块
       D−1 08…23      D 00…15       D 16…23 + 8 格填充
```

第一个历史块前八格为空，后八格才是最早的八个读数。最后一个历史块刚好结束在 07 时。`REG` 是两段之间的分隔标记。[模型实现](https://raw.githubusercontent.com/amazon-science/chronos-forecasting/v2.3.2/src/chronos/chronos2/model.py)把每块 16 个相对时间、16 个缩放值、16 个可见标记拼成 48 个输入数，再映射到隐藏向量。调用者传 168 和 40 即可，接口内部处理补齐、截回 40 步。交付前的 16 步仍要保留到按时间戳选取时。

### 读懂三个层次的掩码

1. **值是否可见。** 观测格记 1，缺报、补齐、未知的未来目标记 0。模型在缩放后把缺失位置的数值置零。一个真实数恰巧缩放成零，标记仍是 1。
2. **时间注意力。** 固定一行，用其他块的信息更新当前块。全空的历史块不作为可读来源。未来目标的数值全空，仍保留未来块用于生成预测。
3. **组注意力。** 固定一个块位置，让同组内的行交换信息。例如交付日首块的负荷可利用该块的温度预报。默认 `cross_learning=False`，同批另一厂作为另一个任务，组间不交换。

只取甲厂的负荷和温度、乙厂的负荷，按此顺序记组号 $g=(1,1,2)$。在三行对应的块都有效的同一列，允许读取的关系为

$$
M_{ij}=\mathbf{1}\{g_i=g_j\},\qquad
M=\begin{bmatrix}1&1&0\\1&1&0\\0&0&1\end{bmatrix}.
$$

这里的 1 表示**可以读**，实际注意力权重由模型计算。[组掩码实现](https://raw.githubusercontent.com/amazon-science/chronos-forecasting/v2.3.2/src/chronos/chronos2/model.py)还要检查被读取的块是否有效。若把明天真实气温错装成今日预报，组掩码无法发现这条错误。防泄漏依赖输入快照，尤其不要打开跨任务共享后，把不同冻结时刻的任务混成一组。

## 5　负电价如何缩放，输出用什么单位

换一条目标序列做手算。设电价历史只有 $-50$、缺测、$150$ 三格，单位元/MWh。[Chronos-2 论文第 3.1 节](https://arxiv.org/html/2510.15821v1)和[源码中的 InstanceNorm](https://raw.githubusercontent.com/amazon-science/chronos-forecasting/v2.3.2/src/chronos/chronos_bolt.py)都按各行历史非缺失值计算均值和标准差。设这些格子的下标集合为 $I$，有 $n$ 个有效点。

$$
\mu=\frac{1}{n}\sum_{i\in I}x_i,\qquad
\sigma=\sqrt{\frac{1}{n}\sum_{i\in I}(x_i-\mu)^2}.
$$

这里 $\mu=50$、$\sigma=100$。分母用 $n$。按该版默认实现，标准差恰好为零时替换为 $10^{-5}$。整行都缺测时，公式没有定义，即使代码提供数值回退，也应单列为无历史任务。

对非缺失值先标准化，再用反双曲正弦压缩。未来协变量沿用各自历史行的统计量。

$$
z=\frac{x-\mu}{\sigma},\qquad
u=\operatorname{arcsinh}(z)=\ln\!\left(z+\sqrt{1+z^2}\right).
$$

$-50$ 变成 $z=-1$，再变成 $u\approx-0.8814$。若同样尺度下出现 1050 元/MWh 的尖峰，$z=10$，压缩后约为 2.9982。这个变换能处理负值，也能压缩大幅波动。历史尖峰仍会影响均值与标准差。

对固定上下文，逆变换严格递增，所以可以逐分位还原。把 $-0.8814$ 代回下式，结果约为 $-50$。

$$
\hat q_\tau=\mu+\sigma\sinh(\hat u_\tau).
$$

**只还原一次。** [模型的 `forward`](https://raw.githubusercontent.com/amazon-science/chronos-forecasting/v2.3.2/src/chronos/chronos2/model.py)在返回前已调用 `instance_norm.inverse`。若输入是原始 MWh，接口输出就是 MWh。若自己先把 MW 除以容量变成出力比例，接口也只会返回比例，还需按对应可用容量和时长换成 MWh。

期望值需要另算。假设归一化后的 $u$ 以相同概率取 0 和 2。先求均值再取 $\sinh(1)\approx1.175$，逐点变换再平均则是 $\sinh(2)/2\approx1.813$。两者不同。仅有几个分位点也无法唯一确定两端尾部的期望。

## 6　从接口返回值中取出交付日

这个权重的原生分位网格是 0.01、0.05 至 0.95 间隔 0.05 的 19 个点，以及 0.99，共 21 个。只请求 P10、P50、P90 时，[`predict_quantiles`](https://raw.githubusercontent.com/amazon-science/chronos-forecasting/v2.3.2/src/chronos/chronos2/pipeline.py)会选出这三列。

**可选推理示例。** 下面是接续前两段的函数定义，按 `chronos-forecasting==2.3.2` 编写。已有管线可直接调用 `predict_day(pipe)`。如要复现实验，调用 `run_chronos2()` 会按[官方加载方法](https://raw.githubusercontent.com/amazon-science/chronos-forecasting/v2.3.2/src/chronos/chronos2/pipeline.py)读取指定权重，首次运行可能联网下载。旧接口阅读依据为 2.3.2，实际复核使用 chronos-forecasting 3.0.0 和下方固定权重。已对本例真实调用 `predict_day`，原始形状 (1, 40, 3)，筛得 24 个交付小时，未发现分位交叉。下载的 20 天实验只用温度协变量，历史长度为 336 点，结果见[第 06 章](#/chapter/tsfm-benchmark)。不要把前面的连续步号当成模型成绩。

```python
def predict_day(pipe):
    levels = [0.1, 0.5, 0.9]
    q_list, point_list = pipe.predict_quantiles(
        inputs=[item], prediction_length=len(future),
        quantile_levels=levels, cross_learning=False,
    )
    assert len(q_list) == len(point_list) == 1
    q = q_list[0].detach().cpu().numpy()
    point = point_list[0].detach().cpu().numpy()
    assert q.shape == (1, len(future), 3)
    assert point.shape == (1, len(future))
    assert np.isfinite(q).all()
    np.testing.assert_allclose(point, q[:, :, 1])
    day_q = np.stack(select_day(future, q[0]))
    assert day_q.shape == (24, 3)
    crossings = np.flatnonzero((np.diff(day_q, axis=1) < 0).any(axis=1))
    return q.copy(), dict(zip(delivery, day_q, strict=True)), crossings

def run_chronos2():
    from chronos import Chronos2Pipeline
    pipe = Chronos2Pipeline.from_pretrained(
        "amazon/chronos-2",
        revision="915ec4364a8c2ad819c5cbfaf17fb092943969b0", device_map="cpu",
    )
    return predict_day(pipe)
```

这里有两个容易看错的下标。`q_list[0]` 取第一项预测任务，`q[0]` 取该任务的第一个目标。首格 P50 对应 `q[0, 16, 1]`。若换成 [Chronos-Bolt 的同名接口](https://raw.githubusercontent.com/amazon-science/chronos-forecasting/v2.3.2/src/chronos/chronos_bolt.py)，第一个返回值直接是 `[批次,跨度,分位数]` 张量。两套接口在上述库版本中都把 **P50** 作为名为 `mean` 的第二项返回。切换版本后要重新核对。

若某小时 P10、P50、P90 为 9、11、10 MWh，后两列交叉。先保存原值、交叉时刻及幅度。把它们排序为 9、10、11 可以恢复单调性，同时也改变了 P50。若实绩为 11，P50 的绝对误差就从 0 变成 1。应把重排作为一个独立的后处理方案，比较覆盖率、各分位损失与账单。

## 7　交一张能说明原因的成绩单

回到水泥厂的购电单。比较模型前，先让每个模型都交出相同的 24 个交付时间戳。每天保存冻结时刻、快照和预报版本、目标单位、最后实测时刻、跨度、库和权重版本、请求分位、原始输出、耗时、峰值内存及失败原因。将缺依赖或缺权重写作“未运行”，回退基线单独记名。

1. **先固定信息。** 纯历史组比较上周同小时、监督式 PatchTST、Chronos-Bolt 和纯历史 Chronos-2。统一评分时段与目标定义，说明各自训练期及可用历史。
2. **再判断天气的价值。** 保持同一 Chronos-2 权重，依次加入日历、温度预报，逐日计算误差差值。用相同可读特征与标准 LEAR、LightGBM 或 TimesFM 2.5 加 XReg 比较。最后才给简单平均增加一行。
3. **单独考察失效。** 分别试独立高斯噪声、整天偏热 3℃、连续六小时断流和回退旧版。节假日、限价切换日和常态日分开报样本数。[负荷预印本第 II-C 节](https://arxiv.org/html/2610.07232v1)用独立高斯扰动研究预报误差。偏热、断流和回退是新增练习。
4. **留出真正的新时间段。** 用历史训练和验证段选择窗口与微调方式，另留校准段，只用已到齐的标签，最后冻结方案逐日测试。公开序列若无法排除预训练重叠，再报告固定权重发布后才产生的数据。[预训练重叠研究](https://arxiv.org/abs/2510.13654)还提醒检查同期相关序列。
5. **保留每个原始预测。** [美国电价预印本表 1](https://arxiv.org/html/2607.02623v2)在 GridStatus2025 上用 2022–2024 年作训练期、2025 年作测试期。报告的 MAE 依次为纯历史 Chronos-2 的 4.698、加入协变量后的 4.105、CING-LEAR 的 4.202，以及后两者集成的 3.922。这些数值沿用原表口径，不能改标为元/MWh 或填进本厂的实测列。

**收卷前再答两题。** 如果只收到次日 24 格天气预报，能直接贴到未来数组的开头吗？若将每小时的 P90 相加，能得到全日电量的 P90 吗？

第一题，把 24 个预报值按时间戳放在下标 16–39，前 16 格若确实无可读版本则保留缺失。第二题，逐时分位只描述每个小时自身的分布，不能确定各小时是否一起偏高。要计算全天总量分位，需先在每条联合情景中加总，再对总量取分位。下一步可用[公平基准练习](#/knowledge/05-fair-benchmark)记录逐日结果，再把同一份预测交给不同的申报策略。
