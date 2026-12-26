# 图片来源与资产说明

## 品牌图标（ImageGen 生成 + Pillow 缩放）

`public/images/brand/` 保存由内置 ImageGen 生成的品牌标识（极简高压输电塔轮廓与三节点上升预测曲线，不透明赤陶橙底 `#C76C45`、暖象牙白 `#FFF5E8` 与深炭灰 `#302E2B` 细节），经 Python Pillow 13.0.0 缩放导出三种尺寸：

| 文件 | 尺寸 | 用途 |
| --- | --- | --- |
| `public/images/brand/market-mark.png` | 256×256 PNG (RGB) | 左上角品牌图（CSS 按 44×44 圆角裁切） |
| `public/images/brand/apple-touch-icon.png` | 180×180 PNG (RGB) | 主屏幕触屏图标 |
| `public/images/brand/favicon-32.png` | 32×32 PNG (RGB) | 浏览器标签页图标 |

## 概念插画（ImageGen 生成）

5 张暖纸编辑风无文字插画均置于 `public/images/concepts/`，统一采用暖米白底 `#F7F5F0` 与赤陶橙/灰蓝/砂岩灰淡彩手绘线条，仅用于建立场景直觉，**不承载精确公式、数字或拓扑**：

| 文件 | 尺寸 | 嵌入位置 |
| --- | --- | --- |
| `trading-story.png` | 1248×832 PNG | 首页 Hero 主视觉（浅色模式启用 `mix-blend-mode: multiply`）及图解画廊 |
| `market-chain.png` | 1344×756 PNG | 第 01 章、精读指南 `rule-contract` 及图解画廊 |
| `asof-timeline.png` | 1344×756 PNG | 第 04 章、精读指南 `three-clock-filter` 及图解画廊 |
| `flex-dispatch.png` | 1344×756 PNG | 第 07 章精读指南 `mill-milp` / `storage-vpp` 及图解画廊 |
| `production-boundary.png` | 1344×756 PNG | 第 08 章、精读指南 `five-faults` 及图解画廊 |

## 确定性 SVG 教学结构图（8 张）

以下 8 张图均由 `src/guide-visuals.ts` 内代码直接生成，可随浅/深色主题自动适配且无损缩放，承担精确数字与模块关系说明：

1. `two-zone-congestion`：两区输电阻塞与 250 元价差拓扑
2. `settlement-flow`：三段式教学结算现金流拆解（10,300 + 1,880 + 1,530 = 13,710 元）
3. `three-clocks`：`valid_at / published / available_at / decision_at` 对齐图
4. `tsfm-tensor-patch`：`Y_hist / X_hist / X_future_asof` 张量切片与 13 个 Patch 切分
5. `marginal-vs-joint`：模型 G vs J 双小时轨迹分布对比
6. `cvar-frontier`：均值—CVaR₉₅% 折中前沿与 λ≈0.0542 切换点
7. `seven-layer-ops`：生产七层分层与 LLM 职责边界
8. `five-table-lineage`：五表全链路审计追踪关系图
