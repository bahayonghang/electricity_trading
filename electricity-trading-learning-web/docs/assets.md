# 图片来源与视觉资产说明（23 张双主题图解体系）

## 品牌图标（ImageGen 生成 + Pillow 缩放）

`public/images/brand/` 保存极简高压输电塔轮廓与三节点上升预测曲线品牌标识（赤陶底 `#C76C45`、暖象牙白 `#FFF5E8` 与深炭灰 `#302E2B`）：

| 文件 | 尺寸 | 用途 |
| --- | --- | --- |
| `public/images/brand/market-mark.png` | 256×256 PNG (RGB) | 左上角品牌标识（44×44 圆角） |
| `public/images/brand/apple-touch-icon.png` | 180×180 PNG (RGB) | 移动端主屏幕触屏图标 |
| `public/images/brand/favicon-32.png` | 32×32 PNG (RGB) | 浏览器标签页图标 |

## 概念插画（9 张轻量 `.webp`，总计 918 KB，零文字/零伪乱码）

`public/images/concepts/` 下的 **9 张 16:9 暖纸编辑风无文字插画**统一采用暖米白纸底 `#F7F5F0`、赤陶橙与灰青色系淡彩线条，经 WebP 质量优化（较原 6.03 MB PNG 缩减 **84.8%**，单张均 `< 175 KB`），在浅色模式与深色模式（`.is-raster-paper` 柔和边框托盘）下均清晰协调，**仅传达业务场景直觉，绝不承载精确公式与数字**：

| 文件 | 尺寸 / 体积 | 嵌入章节与画廊映射 |
| --- | --- | --- |
| `trading-story.webp` | 1248×832 (`135 KB`) | 首页 Hero 主视觉及图解画廊 |
| `market-chain.webp` | 1344×756 (`147 KB`) | 第 01 章（物理电网与金融合同双轨流动） |
| `bid-stack-clearing.webp` | 1376×768 (`84 KB`) | 第 02 章（新能源、基荷煤电与调峰机组阶梯报价） |
| `mlt-curve-decomp.webp` | 1376×768 (`71 KB`) | 第 03 章（年度底仓、月度调仓砌块与日内现货敞口） |
| `retail-vs-wholesale.webp` | 1376×768 (`91 KB`) | 第 04 章（售电公司连接波动批发侧与平顺零售套餐的缓冲阀） |
| `asof-timeline.webp` | 1344×756 (`92 KB`) | 第 05 章（D−1 09:30 玻璃决策闸门阻隔晚到信号） |
| `flex-dispatch.webp` | 1376×768 (`112 KB`) | 第 09 章（连续运转回转窑、球磨机粉仓缓冲与厂区储能柜协同） |
| `production-boundary.webp` | 1376×768 (`99 KB`) | 第 10 章（预测监控、确定性规则校验与工程师授权执行闭环） |
| `audit-five-cards.webp` | 1376×768 (`87 KB`) | 第 11 章（五张互锁血缘档案卡与四象限单变量归因天平） |

## 确定性 SVG 教学结构图（14 张，100% 语义令牌驱动自适应深浅主题）

以下 **14 张教学结构图**全部由 `src/guide-visuals.ts` 使用语义 CSS 变量（`--gv-paper`, `--surface`, `--text`, `--muted`, `--accent`, `--pt-teal`, `--pt-violet`, `--pt-red`）确定性绘制，零硬编码白底，在亮/暗双主题下全部通过 `tests/theme-contrast.test.ts` 的 **WCAG AA（$\ge 4.5:1$）** 对比度自动核验：

1. `electricity-journey-timeline`：一度电的交易全景时间轴（D−365 年度 → D−30 月度 → D−1 09:30 日前 → D 实时 → M+1 月结）
2. `merit-order-duck`：发电侧阶梯报价曲线、火电最小技术出力底荷与净负荷鸭子曲线/负电价机理
3. `two-zone-congestion`：两区输电阻塞与 250 元边际影子价差精确拓扑
4. `mlt-three-layers`：中长期三层持仓分解与安徽 50% / 80%–120% 双红线校核图
5. `wholesale-retail-bridge`：电网代理购电 6 大块电费单 vs 市场化批零双账本与 1.6% 封顶传导桥
6. `settlement-flow`：四小时三段式教学结算现金流拆解（`10,300 + 1,880 + 1,530 = 13,710 元`）与 CFD 等价
7. `three-clocks`：四时钟（`valid_at / published_at / available_at / decision_at`）对齐与变形不变性测试图
8. `tsfm-tensor-patch`：`Y_hist / X_hist / X_future_asof` 三维张量契约与 13-Patch 滑窗切分
9. `marginal-vs-joint`：模型 G（同向正相关）vs 模型 J（错位负相关）双时段联合分布与 `155.375 元` 协方差图
10. `cvar-frontier`：标准笛卡尔坐标 `(CVaR_α, E[C])` 折中前沿、$\alpha=0.95$ 共线跳变与 $\alpha=0.80$ 双切换点
11. `mill-silo-coupling`：水泥球磨机二元启停、熟料粉仓 `[0, 80] t` 状态轨迹与贪心断货反例耦合图
12. `seven-layer-ops`：生产七层风控架构、规则版本化配置与 LLM 职责隔离边界
13. `five-table-lineage`：五表只追加审计追踪与 `proposed / approved / executed` 三数分离血缘图
14. `python-pipeline-arch`：第 12 章双层 Python 实战工坊（零依赖对账尺 + `SciPy HiGHS` 四步 MILP 流水线）架构图
