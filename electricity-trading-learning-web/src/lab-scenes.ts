import type {
  ClearingResult,
  SettlementSummary,
  AsOfResult,
  MillResult,
} from "./lab-math";

export type LabValues = Record<string, number>;

export interface SceneFrame {
  svg: string;
  title: string;
  detail: string;
}

const esc = (v: unknown) =>
  String(v).replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );

const f = (n: number, d = 1) =>
  Number.isFinite(n)
    ? n.toLocaleString("zh-CN", { maximumFractionDigits: d, minimumFractionDigits: 0, useGrouping: false })
    : "—";

export function labSceneInfo(kind: string): { label: string; hint: string; steps: number } {
  const meta: Record<string, { label: string; hint: string; steps: number }> = {
    clearing: { label: "一度便宜电怎样跨过联络线：两区出清动画", hint: "点“播放”或拖动进度条，看 A 区的低价电先送多少给 B 区、联络线塞满后 B 区怎样被迫启用本地高价机组。", steps: 4 },
    settlement: { label: "把四小时账单拆成三笔钱：正负现金流叠加", hint: "看每个小时的中长期合同款、日前差量款、实时差量款怎样往上加或往下抵；柱子向下代表这一笔退钱（负费用）。", steps: 4 },
    asof: { label: "数据能不能用，看入库时间闸门", hint: "红色虚线是数据冻结截止时间 decision_at。只有实心圆（入库时间 available_at）落在红线左侧的版本才可用；空心圆只是外部发布时刻。", steps: 4 },
    pinball: { label: "报高和报低，罚分为什么不一样重", hint: "拖动上方参数看 V 形罚分线的左右斜率：τ 越大，报低了（实际值超过预测）的代价越重；联合风险对比见下方表格。", steps: 4 },
    cvar: { label: "平均省钱与极端保险的两条线：CVaR 权衡", hint: "三条线分别是日前申报 9、10、11 MWh 的综合成本随风险权重 λ 的变化。线越低越划算，交点处就是选择反转的临界 λ。", steps: 4 },
    mill: { label: "水泥粉磨排产：库存水位与交货红线", hint: "直接点击画面里的第 1～4 小时方块（或按键盘 Enter / 空格）切换开机与停机，马上看库存够不够交货、期末能不能清零。", steps: 4 },
    storage: { label: "储能充放一度电还剩多少：效率、折旧与响应核查", hint: "跟着电量走一遍：从电网买 1 MWh 电，经过充电和放电两道损耗，最后能放出来多少？再往下看虚拟电厂每小时响应是否达标。", steps: 4 },
    drift: { label: "预测区间还罩得住现实吗：滚动覆盖率与分诊", hint: "绿点代表实际值落在预测区间内，红点代表落在区间外。看当前窗口里红绿比例偏离目标多少，以及系统给出的第一处置动作。", steps: 4 },
  };
  return meta[kind] ?? { label: "交互演算动画", hint: "播放或拖动进度查看计算步骤。", steps: 4 };
}

export function renderLabScene(
  kind: string,
  values: LabValues,
  result: unknown,
  progress: number,
): SceneFrame {
  const p = Math.max(0, Math.min(1, progress));
  const stage = Math.min(3, Math.floor(p * 4));
  const r = result as Record<string, unknown>;

  if (kind === "clearing") {
    const c = r.clearing as ClearingResult;
    const showLine = p >= 0.25;
    const showCongest = p >= 0.55;
    const showPrice = p >= 0.8;
    const ratio = values.lineLimit > 0 ? Math.min(1, Math.abs(c.flowAtoB) / values.lineLimit) : 0;
    const strokeW = 3 + ratio * 6;
    const flowLabel = c.flowAtoB >= 0
      ? `A→B ${f(c.flowAtoB, 0)} MW`
      : `B→A ${f(-c.flowAtoB, 0)} MW`;
    const titles = [
      "第 1 步：先看两区各自要用多少电、有多少便宜电源",
      `第 2 步：便宜的电优先发，能送多少看联络线（当前报价 A=${f(values.bidA, 0)}、B=${f(values.bidB, 0)} 元）`,
      c.congested ? "第 3 步：联络线满载！多出来的便宜电送不过去了" : "第 3 步：联络线还没满载，低价电送得过去",
      `第 4 步：出清结果——A 区电价 ${f(c.lmpA, 0)}、B 区电价 ${f(c.lmpB, 0)} 元/MWh`,
    ];
    const details = [
      `A 区要用 ${f(values.loadA, 0)} MW，减去本地光伏 ${f(values.solarA, 0)} MW，还差 ${f(c.netLoadA, 0)} MW 靠火电或外购；B 区要用 ${f(values.loadB, 0)} MW。`,
      `经济调度结果：A 区火电发 ${f(c.genA, 0)} MW（报价 ${f(values.bidA, 0)}），B 区火电发 ${f(c.genB, 0)} MW（报价 ${f(values.bidB, 0)}）。`,
      `当前线路潮流：${flowLabel}（正向 A→B 上限 ${f(values.lineLimit, 0)} MW）。${c.congested ? "联络线已经塞满，A 区便宜电送不到 B 区，B 区只能多用本地高价机组。" : "联络线还有富余能力，低价区的电可以顺利送过去帮高价区省成本。"}`,
      `两区总发电成本 ${f(c.totalCost, 0)} 元；电价差（B 减 A）为 ${f(c.spread, 0)} 元/MWh。${c.spread !== 0 ? "只要价差不为零，说明阻塞把两个地区的市场价格劈开了。" : "两区同价，说明当前没有阻塞或边际机组相同。"}`,
    ];
    const lineColor = showCongest && c.congested ? "var(--scene-red)" : "var(--scene-teal)";
    const arrowPoints = c.flowAtoB >= 0 ? "416,105 430,115 416,125" : "224,105 210,115 224,125";
    const svg = `<svg viewBox="0 0 640 240" role="img" aria-label="两区出清与输电阻塞示意图">
      <rect x="28" y="34" width="188" height="162" rx="12" fill="var(--surface)" stroke="var(--accent)" stroke-width="2"/>
      <text x="46" y="62" font-size="15" font-weight="700" fill="var(--text)">A 区</text>
      <text x="46" y="88" font-size="12" fill="var(--muted)">负荷 ${f(values.loadA, 0)} MW · 光伏 ${f(values.solarA, 0)} MW</text>
      <rect x="46" y="106" width="152" height="22" rx="5" fill="var(--surface-soft)"/>
      <rect x="46" y="106" width="${Math.min(152, Math.max(4, (c.genA / Math.max(1, values.capA)) * 152))}" height="22" rx="5" fill="var(--accent)"/>
      <text x="46" y="146" font-size="12" fill="var(--text)">火电 ${f(c.genA, 0)} / ${f(values.capA, 0)} MW</text>
      ${showPrice ? `<rect x="46" y="158" width="152" height="26" rx="6" fill="var(--accent-soft)"/><text x="122" y="176" text-anchor="middle" font-size="12" font-weight="700" fill="var(--accent)">节点电价 ${f(c.lmpA, 0)} 元/MWh</text>` : ""}
      <line x1="216" y1="115" x2="424" y2="115" stroke="${lineColor}" stroke-width="${showLine ? strokeW : 3}" stroke-dasharray="${showLine ? "0" : "6 6"}"/>
      ${showLine ? `<polygon points="${arrowPoints}" fill="${lineColor}"/>` : ""}
      <rect x="232" y="72" width="176" height="30" rx="6" fill="${showCongest && c.congested ? "var(--scene-danger-bg)" : "var(--scene-success-bg)"}" stroke="${lineColor}"/>
      <text x="320" y="92" text-anchor="middle" font-size="12" font-weight="650" fill="${lineColor}">${showLine ? `${c.congested ? "已阻塞" : "未阻塞"} · ${flowLabel}` : "联络线（上限 " + f(values.lineLimit, 0) + " MW）"}</text>
      ${showPrice ? `<text x="320" y="146" text-anchor="middle" font-size="12" font-weight="700" fill="var(--scene-red)">价差 B−A = ${f(c.spread, 0)} 元/MWh</text><text x="320" y="166" text-anchor="middle" font-size="11" fill="var(--muted)">总发电成本 ${f(c.totalCost, 0)} 元</text>` : ""}
      <rect x="424" y="34" width="188" height="162" rx="12" fill="var(--surface)" stroke="var(--scene-teal)" stroke-width="2"/>
      <text x="442" y="62" font-size="15" font-weight="700" fill="var(--text)">B 区</text>
      <text x="442" y="88" font-size="12" fill="var(--muted)">负荷 ${f(values.loadB, 0)} MW · 报价 ${f(values.bidB, 0)}</text>
      <rect x="442" y="106" width="152" height="22" rx="5" fill="var(--surface-soft)"/>
      <rect x="442" y="106" width="${Math.min(152, Math.max(4, (c.genB / Math.max(1, values.capB)) * 152))}" height="22" rx="5" fill="var(--scene-teal)"/>
      <text x="442" y="146" font-size="12" fill="var(--text)">火电 ${f(c.genB, 0)} / ${f(values.capB, 0)} MW</text>
      ${showPrice ? `<rect x="442" y="158" width="152" height="26" rx="6" fill="var(--scene-success-bg)"/><text x="518" y="176" text-anchor="middle" font-size="12" font-weight="700" fill="var(--scene-teal)">节点电价 ${f(c.lmpB, 0)} 元/MWh</text>` : ""}
      <text x="320" y="224" text-anchor="middle" font-size="11" fill="var(--muted)">教学模拟：忽略网损、机组启停与电压约束；LMP 即节点边际电价</text>
    </svg>`;
    return { svg, title: titles[stage], detail: details[stage] };
  }

  if (kind === "settlement") {
    const s = r.summary as SettlementSummary;
    const currency = String(r.currency ?? "元");
    const maxPosNeg = s.rows.map((row) => {
      const parts = [row.cContract, row.cDa, row.cRt];
      const pos = parts.filter((x) => x > 0).reduce((a, b) => a + b, 0);
      const neg = parts.filter((x) => x < 0).reduce((a, b) => a + Math.abs(b), 0);
      return Math.max(pos, neg);
    });
    const maxAbs = Math.max(1, ...maxPosNeg);
    const visibleCount = Math.max(1, Math.min(s.rows.length, Math.ceil(p * s.rows.length)));
    const baselineY = 122;
    const chartH = 94;
    const colW = 480 / Math.max(1, s.rows.length);
    const bars = s.rows
      .map((row, i) => {
        const x = 86 + i * colW + colW * 0.18;
        const w = Math.min(62, colW * 0.64);
        const dim = i >= visibleCount ? 0.22 : 1;
        let posAcc = 0;
        let negAcc = 0;
        const parts = [
          { val: row.cContract, color: "var(--scene-teal)" },
          { val: row.cDa, color: "var(--accent)" },
          { val: row.cRt, color: row.cRt >= 0 ? "var(--scene-red)" : "var(--scene-violet)" },
        ];
        const rects = parts
          .map((part) => {
            const h = (Math.abs(part.val) / maxAbs) * chartH;
            if (h <= 0.01) return "";
            if (part.val > 0) {
              const y = baselineY - posAcc - h;
              posAcc += h;
              return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${part.color}" rx="2"/>`;
            }
            const y = baselineY + negAcc;
            negAcc += h;
            return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${part.color}" opacity="0.82" rx="2"/>`;
          })
          .join("");
        return `<g opacity="${dim}">
          ${rects}
          <text x="${x + w / 2}" y="${Math.max(18, baselineY - posAcc - 7)}" text-anchor="middle" font-size="11" font-weight="650" fill="var(--text)">合计 ${f(row.total, currency === "美元" ? 2 : 0)}</text>
          <text x="${x + w / 2}" y="240" text-anchor="middle" font-size="11" fill="var(--muted)">${esc(row.label)}</text>
        </g>`;
      })
      .join("");
    const focus = s.rows[visibleCount - 1];
    const svg = `<svg viewBox="0 0 640 280" role="img" aria-label="中长期合同、日前差量与实时差量三段费用正负叠加图">
      <line x1="60" x2="585" y1="${baselineY}" y2="${baselineY}" stroke="var(--border)" stroke-width="1.5"/>
      <text x="58" y="24" font-size="11" fill="var(--muted)">↑ 向上是需要多付的钱 · 单位：${esc(currency)}</text>
      <text x="58" y="142" font-size="10.5" fill="var(--muted)">↓ 向下是少付/退回的钱（负费用）</text>
      ${bars}
      <g font-size="11" fill="var(--muted)">
        <rect x="70" y="258" width="12" height="9" rx="2" fill="var(--scene-teal)"/><text x="88" y="267">中长期合同款 H×K</text>
        <rect x="226" y="258" width="12" height="9" rx="2" fill="var(--accent)"/><text x="244" y="267">日前差量款 (Q_DA−H)×P_DA</text>
        <rect x="446" y="258" width="12" height="9" rx="2" fill="var(--scene-red)"/><text x="464" y="267">实时差量款</text>
      </g>
    </svg>`;
    return {
      svg,
      title: `第 ${visibleCount} / ${s.rows.length} 个时段：${focus.label}`,
      detail: `这一小时：中长期合同款 ${f(focus.cContract, 2)} + 日前差量款 ${f(focus.cDa, 2)} + 实时差量款 ${f(focus.cRt, 2)} = ${f(focus.total, 2)} ${currency}（柱子上方标注的就是这个净合计数）。目前已累加时段的总费用为 ${f(s.rows.slice(0, visibleCount).reduce((a, row) => a + row.total, 0), 2)} ${currency}，全部 ${s.rows.length} 个时段合计 ${f(s.totalCost, 2)} ${currency}。`,
    };
  }

  if (kind === "asof") {
    const a = r.asof as AsOfResult;
    const minT = 400; // 06:40
    const maxT = 620; // 10:20
    const sx = (m: number) => 70 + ((Math.max(minT, Math.min(maxT, m)) - minT) / (maxT - minT)) * 500;
    const fmtClock = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(Math.round(m % 60)).padStart(2, "0")}`;
    const scanT = minT + p * (a.cutoffMin - minT);
    const gateX = sx(a.cutoffMin);
    const scanX = sx(scanT);
    const records = [...a.eligible, ...a.blocked].sort((x, y) => x.version - y.version);
    const laneY = (i: number) => 78 + i * 44;
    const nodes = records
      .map((rec, i) => {
        const y = laneY(i);
        const isSelected = a.selected?.id === rec.id;
        const allowed = rec.availableMin <= a.cutoffMin;
        const pubX = sx(rec.publishedMin);
        const availX = sx(rec.availableMin);
        const color = isSelected ? "var(--scene-teal)" : allowed ? "var(--accent)" : "var(--scene-red)";
        return `<g>
          <text x="16" y="${y + 4}" font-size="11.5" font-weight="600" fill="var(--text)">${esc(rec.label)}</text>
          <line x1="${pubX}" x2="${availX}" y1="${y}" y2="${y}" stroke="${color}" stroke-width="3" stroke-dasharray="${allowed ? "0" : "4 4"}"/>
          <circle cx="${pubX}" cy="${y}" r="5" fill="var(--surface)" stroke="${color}" stroke-width="2"/>
          <circle cx="${availX}" cy="${y}" r="6.5" fill="${color}"/>
          <text x="${availX + 10}" y="${y + 4}" font-size="11" fill="${color}">${f(rec.value, 1)}℃ · ${allowed ? (isSelected ? "已选中" : "可见") : "被拦截"}</text>
        </g>`;
      })
      .join("");
    const svg = `<svg viewBox="0 0 640 236" role="img" aria-label="按入库时间过滤可用数据的截止闸门示意图">
      <rect x="${gateX}" y="30" width="${Math.max(0, 570 - gateX)}" height="156" fill="var(--scene-danger-bg)" opacity="0.55"/>
      <line x1="${gateX}" x2="${gateX}" y1="24" y2="192" stroke="var(--scene-red)" stroke-width="2.5" stroke-dasharray="6 4"/>
      <text x="${gateX}" y="18" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--scene-red)">冻结截止 decision_at ${fmtClock(a.cutoffMin)}</text>
      <line x1="${scanX}" x2="${scanX}" y1="30" y2="186" stroke="var(--scene-teal)" stroke-width="1.5" opacity="0.6"/>
      ${nodes}
      <line x1="70" x2="570" y1="192" y2="192" stroke="var(--border)" stroke-width="1.5"/>
      ${[420, 480, 540, 570, 600].map((t) => `<text x="${sx(t)}" y="210" text-anchor="middle" font-size="10.5" fill="var(--muted)">${fmtClock(t)}</text>`).join("")}
      <text x="320" y="230" text-anchor="middle" font-size="11" fill="var(--muted)">空心圆 = 外部发布时间 published_at · 实心圆 = 入库时间 available_at（判断依据）</text>
    </svg>`;
    const selText = a.selected
      ? `系统在截止前最新收到的可用版本是 ${a.selected.label}（气温 ${f(a.selected.value, 1)}℃）；有 ${a.blocked.length} 条记录因为入库太晚被挡在红线右边，模型看不到它们。`
      : "截至当前时刻，数据库里没有任何一条已经入库的记录！模型必须触发缺失处理或回退策略，绝不能偷偷去用红线右边的未来数据。";
    return {
      svg,
      title: `冻结截止 ${fmtClock(a.cutoffMin)} · ${a.selected ? "有合法可用数据" : "库里暂无可用数据"}`,
      detail: selText,
    };
  }

  if (kind === "pinball") {
    const tau = values.tau;
    const q = values.q;
    const y = values.y;
    const loss = r.loss as number;
    const leftVal = (1 - tau) * 4;
    const rightVal = tau * 4;
    const maxL = Math.max(1, leftVal, rightVal);
    const sx = (val: number) => 90 + ((val - (q - 4)) / 8) * 460;
    const sy = (l: number) => 175 - (l / maxL) * 125;
    const curX = sx(Math.max(q - 4, Math.min(q + 4, y)));
    const curY = sy(Math.min(maxL, loss));
    const showPoint = p >= 0.45;
    const showFill = p >= 0.75;
    const svg = `<svg viewBox="0 0 640 232" role="img" aria-label="Pinball 非对称损失函数曲线">
      <line x1="75" x2="575" y1="175" y2="175" stroke="var(--border)" stroke-width="1.5"/>
      <line x1="${sx(q)}" x2="${sx(q)}" y1="36" y2="175" stroke="var(--muted)" stroke-dasharray="4 4"/>
      ${showFill ? `<polygon points="${sx(q)},175 ${curX},175 ${curX},${curY}" fill="var(--accent-soft)" opacity="0.75"/>` : ""}
      <path d="M ${sx(q - 4)} ${sy(leftVal)} L ${sx(q)} 175 L ${sx(q + 4)} ${sy(rightVal)}" fill="none" stroke="var(--scene-teal)" stroke-width="3"/>
      ${showPoint ? `<circle cx="${curX}" cy="${curY}" r="7" fill="var(--accent)" stroke="var(--surface)" stroke-width="2"/><text x="${curX}" y="${Math.max(24, curY - 12)}" text-anchor="middle" font-size="12" font-weight="700" fill="var(--accent)">L=${f(loss, 2)}</text>` : ""}
      <text x="${sx(q - 4)}" y="196" text-anchor="middle" font-size="11" fill="var(--muted)">y=${f(q - 4, 1)}</text>
      <text x="${sx(q)}" y="196" text-anchor="middle" font-size="11" font-weight="650" fill="var(--text)">q=${f(q, 1)}</text>
      <text x="${sx(q + 4)}" y="196" text-anchor="middle" font-size="11" fill="var(--muted)">y=${f(q + 4, 1)}</text>
      <text x="92" y="50" font-size="11" fill="var(--muted)">左半支：报高了（y &lt; q），斜率 −(1−τ) = −${f(1 - tau, 2)}</text>
      <text x="355" y="50" font-size="11" fill="var(--muted)">右半支：报低了（y ≥ q），斜率 +τ = +${f(tau, 2)}</text>
      <text x="320" y="220" text-anchor="middle" font-size="11" fill="var(--muted)">τ=${f(tau, 2)} · 同样差 1 MWh，${tau > 0.5 ? "报低了罚得更狠（逼着模型往高报）" : tau < 0.5 ? "报高了罚得更狠（逼着模型往低报）" : "报高报低罚得一样重"}</text>
    </svg>`;
    return {
      svg,
      title: `当前分位点 τ=${f(tau, 2)}：${y >= q ? "预测报低了（实际 y 高于预测 q）" : "预测报高了（实际 y 低于预测 q）"}`,
      detail: `实际 y = ${f(y, 2)}，预测 q = ${f(q, 2)}，误差 y − q = ${f(y - q, 2)}，对应的 Pinball 损失为 ${f(loss, 3)}。下面两张表接着看：为什么单小时打分合格，不代表多小时合起来风险就可控。`,
    };
  }

  if (kind === "cvar") {
    const risk = r.risk as {
      options: { q: number; mean: number; cvar: number; objective: number }[];
      bestObjQ: number;
      switchLambda: number;
    };
    const maxLam = 0.16;
    const endpoints = risk.options.flatMap((o) => [o.mean, o.mean + maxLam * o.cvar]);
    const rawMin = Math.min(...endpoints);
    const rawMax = Math.max(...endpoints);
    const span = Math.max(100, rawMax - rawMin);
    const minY = Math.floor((rawMin - span * 0.12) / 50) * 50;
    const maxY = Math.ceil((rawMax + span * 0.12) / 50) * 50;
    const sx = (l: number) => 78 + (Math.min(maxLam, Math.max(0, l)) / maxLam) * 500;
    const sy = (v: number) => 182 - ((v - minY) / (maxY - minY)) * 138;
    const yTicks = [0.2, 0.5, 0.8].map((t) => minY + (maxY - minY) * t);
    const palette = ["var(--scene-red)", "var(--scene-violet)", "var(--scene-teal)"];
    const lines = risk.options
      .map((opt, idx) => {
        const y0 = opt.mean;
        const y1 = opt.mean + maxLam * opt.cvar;
        const curX = sx(values.lambda);
        const curY = sy(opt.objective);
        const active = opt.q === risk.bestObjQ;
        return `<g>
          <line x1="${sx(0)}" y1="${sy(y0)}" x2="${sx(maxLam)}" y2="${sy(y1)}" stroke="${palette[idx]}" stroke-width="${active ? 3.5 : 2}" opacity="${active ? 1 : 0.65}"/>
          <text x="${sx(maxLam) - 4}" y="${Math.max(24, sy(y1) - 6)}" text-anchor="end" font-size="11" fill="${palette[idx]}">Q=${opt.q} MWh</text>
          ${p >= 0.45 ? `<circle cx="${curX}" cy="${curY}" r="${active ? 6.5 : 4}" fill="${palette[idx]}" stroke="var(--surface)" stroke-width="1.5"/>` : ""}
        </g>`;
      })
      .join("");
    const lamX = sx(values.lambda);
    const swX = Number.isFinite(risk.switchLambda) && risk.switchLambda <= maxLam ? sx(risk.switchLambda) : null;
    const svg = `<svg viewBox="0 0 640 236" role="img" aria-label="购电方案均值与 CVaR 加权目标线">
      <line x1="78" x2="578" y1="182" y2="182" stroke="var(--border)" stroke-width="1.5"/>
      <line x1="78" x2="78" y1="34" y2="182" stroke="var(--border)" stroke-width="1.5"/>
      ${swX !== null ? `<line x1="${swX}" x2="${swX}" y1="34" y2="182" stroke="var(--muted)" stroke-dasharray="4 4"/><text x="${swX}" y="26" text-anchor="middle" font-size="10.5" fill="var(--muted)">切换 λ≈${f(risk.switchLambda, 4)}</text>` : ""}
      ${p >= 0.45 ? `<line x1="${lamX}" x2="${lamX}" y1="34" y2="182" stroke="var(--accent)" stroke-width="2"/>` : ""}
      ${lines}
      ${yTicks.map((t) => `<text x="70" y="${sy(t) + 4}" text-anchor="end" font-size="10.5" fill="var(--muted)">${Math.round(t)}</text>`).join("")}
      <text x="78" y="201" text-anchor="middle" font-size="10.5" fill="var(--muted)">0</text>
      <text x="${sx(0.08)}" y="201" text-anchor="middle" font-size="10.5" fill="var(--muted)">0.08</text>
      <text x="${sx(0.16)}" y="201" text-anchor="middle" font-size="10.5" fill="var(--muted)">0.16</text>
      <text x="328" y="222" text-anchor="middle" font-size="11" fill="var(--muted)">横轴：风险厌恶权重 λ · 纵轴：综合成本（元）· 当前最优申报 ${risk.bestObjQ} MWh</text>
    </svg>`;
    return {
      svg,
      title: `当前 λ=${f(values.lambda, 3)}、α=${f(values.alpha, 2)}：最划算的是日前报 ${risk.bestObjQ} MWh`,
      detail: `Q=9 与 Q=10 两条线的交点（切换点）约在 λ = ${Number.isFinite(risk.switchLambda) ? f(risk.switchLambda, 4) : "—"}。λ 比它小时，少报 1 MWh 省下的平均电费比多担的尾部风险值钱，所以选 9；λ 比它大时，企业更怕极端高价账单，宁愿平时多花一点平均电费也要多买保平安，于是转向 10 或 11。`,
    };
  }

  if (kind === "mill") {
    const mill = r.mill as MillResult;
    const activeCount = Math.max(1, Math.min(4, Math.ceil(p * 4)));
    const slots = mill.hourly
      .map((h, i) => {
        const x = 78 + i * 124;
        const barColor = h.invViolation || h.minUpViolation
          ? "var(--scene-red)"
          : h.on
            ? "var(--scene-teal)"
            : "var(--surface-soft)";
        const invClamped = Math.max(0, Math.min(80, h.inventory));
        const invH = (invClamped / 80) * 66;
        const dim = i >= activeCount ? 0.35 : 1;
        return `<g opacity="${dim}" tabindex="0" role="button" aria-pressed="${h.on === 1}" aria-label="第 ${h.hour} 小时${h.on ? "开机" : "停机"}，点击切换" data-mill-slot="${i}">
          <rect x="${x}" y="38" width="102" height="148" rx="10" fill="var(--surface)" stroke="${h.invViolation || h.minUpViolation ? "var(--scene-red)" : h.on ? "var(--scene-teal)" : "var(--border)"}" stroke-width="${h.on || h.invViolation ? 2.5 : 1.5}"/>
          <text x="${x + 51}" y="60" text-anchor="middle" font-size="13" font-weight="700" fill="var(--text)">第 ${h.hour} 小时</text>
          <text x="${x + 51}" y="78" text-anchor="middle" font-size="11" fill="var(--muted)">电价 ${h.price} 元</text>
          <rect x="${x + 16}" y="89" width="70" height="24" rx="5" fill="${barColor}"/>
          <text x="${x + 51}" y="105" text-anchor="middle" font-size="11.5" font-weight="650" fill="${h.on || h.invViolation ? "var(--surface)" : "var(--muted)"}">${h.on ? "开机 2 MW" : "停机"}${h.startsHere ? " ↑" : ""}</text>
          <rect x="${x + 26}" y="122" width="50" height="44" rx="4" fill="var(--surface-soft)"/>
          ${h.inventory > 0 ? `<rect x="${x + 26}" y="${166 - Math.min(44, invH * 0.66)}" width="50" height="${Math.min(44, invH * 0.66)}" rx="3" fill="${h.invViolation ? "var(--scene-red)" : "var(--accent)"}"/>` : ""}
          <text x="${x + 51}" y="179" text-anchor="middle" font-size="10.5" fill="${h.invViolation ? "var(--scene-red)" : "var(--muted)"}">库 ${h.inventory}t · 发 ${h.demand}t</text>
        </g>`;
      })
      .join("");
    const svg = `<svg viewBox="0 0 640 228" role="img" aria-label="水泥粉磨四小时排产与库存水位">
      ${slots}
      <text x="320" y="212" text-anchor="middle" font-size="11.5" font-weight="600" fill="${mill.feasible ? "var(--scene-teal)" : "var(--scene-red)"}">${mill.feasible ? `可行 · 总成本 ${f(mill.totalCost, 0)} 元（电费 ${f(mill.energyCost, 0)} + 启动 ${f(mill.startCostTotal, 0)}）` : `不可行 · ${esc(mill.reasons[0] ?? "存在约束违约")}`}</text>
    </svg>`;
    return {
      svg,
      title: `当前排产 (${mill.schedule.join(", ")}) · ${mill.feasible ? "全部硬约束通过" : "违反约束，不能执行"}`,
      detail: `直接点击上面的方块就能切换启停（1 表示开机，0 表示停机）。当前开机 ${mill.schedule.filter(Boolean).length} 个小时、总耗电 ${mill.schedule.filter(Boolean).length * 2} MWh，启动 ${mill.startCount} 次（启动费合计 ${f(mill.startCostTotal, 0)} 元），第 4 小时末剩余库存 ${mill.endInventory} t（要求必须是 0 t）。`,
    };
  }

  if (kind === "storage") {
    const st = r.storage as { roundTrip: number; netProfit: number; breakEvenDisPrice: number; profitable: boolean };
    const vpp = r.vpp as { respH1: number; respH2: number; avgMw: number; passesAvgOnly: boolean; passesContinuous: boolean };
    const svg = `<svg viewBox="0 0 640 232" role="img" aria-label="储能往返效率损耗与 VPP 履约检查">
      <rect x="34" y="42" width="136" height="68" rx="10" fill="var(--surface)" stroke="var(--accent)" stroke-width="2"/>
      <text x="102" y="69" text-anchor="middle" font-size="12.5" font-weight="700" fill="var(--text)">电网充电 1.00 MWh</text>
      <text x="102" y="92" text-anchor="middle" font-size="11.5" fill="var(--accent)">付出 ${f(values.pChg, 0)} 元</text>
      <line x1="170" x2="246" y1="76" x2="246" y2="76" stroke="var(--accent)" stroke-width="${4 + p * 2}"/>
      <rect x="246" y="42" width="148" height="68" rx="10" fill="var(--surface-soft)" stroke="var(--scene-violet)" stroke-width="2"/>
      <text x="320" y="69" text-anchor="middle" font-size="12.5" font-weight="700" fill="var(--text)">η_chg × η_dis</text>
      <text x="320" y="92" text-anchor="middle" font-size="12" fill="var(--scene-violet)">往返效率 ${(st.roundTrip * 100).toFixed(1)}%</text>
      <line x1="394" x2="466" y1="76" x2="466" y2="76" stroke="var(--scene-teal)" stroke-width="${3 + p * 2}"/>
      <rect x="466" y="42" width="140" height="68" rx="10" fill="${st.profitable ? "var(--scene-success-bg)" : "var(--scene-danger-bg)"}" stroke="${st.profitable ? "var(--scene-teal)" : "var(--scene-red)"}" stroke-width="2"/>
      <text x="536" y="69" text-anchor="middle" font-size="12.5" font-weight="700" fill="var(--text)">可用 ${f(st.roundTrip, 2)} MWh</text>
      <text x="536" y="92" text-anchor="middle" font-size="12" font-weight="700" fill="${st.profitable ? "var(--scene-teal)" : "var(--scene-red)"}">净收益 ${f(st.netProfit, 2)} 元</text>
      <text x="320" y="138" text-anchor="middle" font-size="11.5" fill="var(--muted)">扣掉损耗和衰减后，放电价至少要 ${f(st.breakEvenDisPrice, 2)} 元/MWh 才不亏本</text>
      <line x1="34" x2="606" y1="156" y2="156" stroke="var(--border)"/>
      <text x="34" y="179" font-size="12" font-weight="650" fill="var(--text)">VPP 逐小时履约检查（要求每小时实际少用的电 ≥ ${f(values.vppReq, 1)} MW）：</text>
      <rect x="34" y="189" width="276" height="28" rx="6" fill="${vpp.respH1 >= values.vppReq ? "var(--scene-success-bg)" : "var(--scene-danger-bg)"}" stroke="${vpp.respH1 >= values.vppReq ? "var(--scene-teal)" : "var(--scene-red)"}"/>
      <text x="172" y="207" text-anchor="middle" font-size="11.5" fill="var(--text)">第 1 小时响应 ${f(vpp.respH1, 1)} MW ${vpp.respH1 >= values.vppReq ? "✓" : "✗"}</text>
      <rect x="330" y="189" width="276" height="28" rx="6" fill="${vpp.respH2 >= values.vppReq ? "var(--scene-success-bg)" : "var(--scene-danger-bg)"}" stroke="${vpp.respH2 >= values.vppReq ? "var(--scene-teal)" : "var(--scene-red)"}"/>
      <text x="468" y="207" text-anchor="middle" font-size="11.5" fill="var(--text)">第 2 小时响应 ${f(vpp.respH2, 1)} MW ${vpp.respH2 >= values.vppReq ? "✓" : "✗"}</text>
    </svg>`;
    return {
      svg,
      title: `储能每充 1 MWh 净收益 ${f(st.netProfit, 2)} 元 · VPP ${vpp.passesContinuous ? "连续两小时都达标" : vpp.passesAvgOnly ? "平均达标但某小时掉链子（违约）" : "未达标"}`,
      detail: `储能侧：充 1 MWh 花 ${f(values.pChg, 0)} 元，经过往返效率 ${(st.roundTrip * 100).toFixed(1)}% 和每度 ${f(values.degradation, 0)} 元的电池折旧后，净收益是 ${f(st.netProfit, 2)} 元。VPP 侧：基线 10 MW，第 1 小时实际用 10 MW（只响应了 ${f(vpp.respH1, 1)} MW）、第 2 小时实际用 8 MW（响应了 ${f(vpp.respH2, 1)} MW），平均响应 ${f(vpp.avgMw, 2)} MW 不能掩盖第 1 小时没干活的事实。`,
    };
  }

  // drift
  const d = r.drift as {
    empiricalCoverage: number;
    gap: number;
    alert: boolean;
    firstAction: string;
    avoidAction: string;
  };
  const total = Math.max(1, values.windowN);
  const covered = Math.min(total, Math.max(0, values.coveredK));
  const shown = Math.max(1, Math.round(p * total));
  // 用与 total 互质的步长依次取位置，保证绿点恰好 covered 个且均匀散布，不误导读者以为是“前段全绿、后段全红”。
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  let stride = Math.max(1, Math.floor(total / 2));
  while (gcd(stride, total) !== 1) stride += 1;
  const insideFlags = new Array<boolean>(total).fill(false);
  for (let k = 0; k < covered; k += 1) insideFlags[(k * stride) % total] = true;
  const dots = Array.from({ length: total }, (_, i) => {
    const inside = insideFlags[i];
    const x = 66 + (i / Math.max(1, total - 1)) * 508;
    const y = inside ? 96 + ((i * 19) % 40) - 20 : i % 2 === 0 ? 48 : 146;
    return `<circle cx="${x}" cy="${y}" r="${i < shown ? 6 : 3.5}" fill="${i < shown ? (inside ? "var(--scene-teal)" : "var(--scene-red)") : "var(--border)"}" opacity="${i < shown ? 1 : 0.4}"/>`;
  }).join("");
  const svg = `<svg viewBox="0 0 640 228" role="img" aria-label="滚动窗口预测区间覆盖率监控图">
    <rect x="46" y="64" width="548" height="62" rx="8" fill="var(--scene-success-bg)" opacity="0.65" stroke="var(--scene-teal)" stroke-dasharray="5 5"/>
    <text x="58" y="80" font-size="10.5" fill="var(--scene-teal)">虚线框内 = 预测区间（目标罩住 ${Math.round(values.nominalRate * 100)}% 的实际值）</text>
    ${dots}
    <rect x="46" y="164" width="548" height="48" rx="8" fill="${d.alert ? "var(--scene-danger-bg)" : "var(--surface)"}" stroke="${d.alert ? "var(--scene-red)" : "var(--border)"}"/>
    <text x="64" y="185" font-size="11.5" font-weight="650" fill="${d.alert ? "var(--scene-red)" : "var(--text)"}">建议第一步：${esc(d.firstAction)}</text>
    <text x="64" y="203" font-size="10.5" fill="var(--muted)">圆点位置为示意散布（红绿总数与左侧输入严格一致），不代表真实逐时轨迹</text>
  </svg>`;
  return {
    svg,
    title: `窗口内 ${total} 条数据有 ${covered} 条落在区间里：实际覆盖率 ${(d.empiricalCoverage * 100).toFixed(1)}%（目标 ${(values.nominalRate * 100).toFixed(0)}%）· ${d.alert ? "偏离较大，需要分诊" : "暂未触发偏离告警"}`,
    detail: `偏离名义覆盖率 ${(d.gap * 100).toFixed(1)} 个百分点。特别提醒：不管多着急，这件事千万别做——${d.avoidAction}。`,
  };
}
