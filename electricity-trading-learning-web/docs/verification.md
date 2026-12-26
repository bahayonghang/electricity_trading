# 验收记录

日期：2026-12-25。目标目录：`electricity-trading-learning-web/`。

## 实际验证结果

| 检查项 | 状态 | 实测依据 |
| --- | --- | --- |
| 导读清单同步（`scripts/sync-manifest.mjs`） | `VERIFIED` | 同步 16 篇导读 `title` 与 `summary` |
| 第 11 章 Python 核验脚本（`public/downloads/power_market_lab.py`） | `VERIFIED` | Python 3.14.7 输出 `13710`、`13360 13660 13330`、`(1200, (1, 0, 1, 0))`、`All checks passed.`，exit 0 |
| 自动化测试套件（`npm test`） | `VERIFIED` | `17/17` 通过（`0` 失败、`0` 跳过），覆盖 8 实验计算、Python 一致性、24 套预设、非法输入清空、`mill` SVG 点击切换、13 图解筛选、16 篇导读与 12 章 KaTeX 解析、模块指南 Tab 与检查题、合并导航与端口回退 |
| 类型检查与生产构建（`tsc --noEmit && vite build`） | `VERIFIED` | 0 TypeScript 错误；产出 `dist/`，含 `math-vendor` 与 `markdown-vendor` 独立分块 |
| 生产包 HTTP 资源完整性（`vite preview` 端口 4173） | `VERIFIED` | `90/90` 个 `dist/` 文件（HTML/JS/CSS/KaTeX 字体/3 品牌 PNG/5 概念 PNG/16 导读/manifest/Python 脚本）全部 HTTP 200 且 SHA-256 字节一致；验收后已终止临时预览进程 |
| 6 组 ImageGen 原始素材人工审图 | `VERIFIED` | 逐张打开确认品牌图标与 5 张概念插画均符合暖纸米白编辑风、无乱码文字/数字/水印；已导出 PNG 并校验尺寸 |
| 真实浏览器整页视觉与 390px 响应式截屏验收 | `NOT_PROVEN` | Chrome 未开启远程调试（缺少 `DevToolsActivePort`），未能由浏览器子代理挂载 `http://127.0.0.1:4173/`；需本地打开 `just dev` 或启用 Chrome 远程调试后复核 |

## 运行与排查说明

- 在 `electricity-trading-learning-web/` 目录执行 `just dev` 或 `npm run dev` 启动本地服务。
- `tests/` 在 Node 26.7.0 下通过 `scripts/css-ignore-hook.mjs`（官方 `node:module` `registerHooks`）忽略测试侧 `.css` 导入；`src/markdown.ts` 支持浏览器单例与 `jsdom` 窗口两种 `DOMPurify` 初始化方式。
- 已在目录内添加 `.gitignore`（忽略 `node_modules/`、`dist/`、`*.tsbuildinfo`、`.pt-deps-fingerprint`）。
