import type {
  ClearingResult,
  BidStackResult,
  CurveDecompResult,
  SettlementSummary,
  AsOfResult,
  RiskSwitchPoint,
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
    "bid-stack": {
      label: "发电侧分段报价阶梯与边际出清动画",
      hint: "把报价从低到高排成阶梯，看红线（总需求）切在哪一段机组上；试着切到“深谷负电价”预设，观察光伏大发 + 火电最小出力底线如何压出负电价。",
      steps: 4,
    },
    clearing: {
      label: "一度便宜电怎样跨过联络线：两区精确 LP 出清动画",
      hint: "点“播放”或拖动进度条，看便宜电源优先跨区互济、联络线满载阻塞如何劈开两地节点电价（LMP），或无阻塞时如何全网同价。",
      steps: 4,
    },
    "curve-decomp": {
      label: "中长期 24 时段曲线分解与 80%–120% 考核带动画",
      hint: "青色阶梯线是分解到 24 个小时的中长期持仓 H_t，折线是实际用电 Q_{A,t}；两者之间的缺口就是要进现货市场承受价格波动的敞口。",
      steps: 4,
    },
    settlement: {
      label: "把四小时账单拆成三笔钱：正负现金流叠加",
      hint: "看每个小时的中长期合同款、日前差量款、实时差量款怎样往上加或往下抵；柱子向下代表这一笔退钱（负费用）。",
      steps: 4,
    },
    asof: {
      label: "数据能不能用，看入库时间闸门",
      hint: "红色虚线是数据冻结截止时间 decision_at。只有实心圆（入库时间 available_at）落在红线左侧的版本才可用；空心圆只是外部发布时刻。",
      steps: 4,
    },
    pinball: {
      label: "报高和报低，罚分为什么不一样重",
      hint: "拖动上方参数看 V 形罚分线的左右斜率：τ 越大，报低了（实际值超过预测）的代价越重；联合风险对比见下方表格。",
      steps: 4,
    },
    cvar: {
      label: "平均省钱与极端保险的折中包络线：CVaR 权衡与双切换点",
      hint: "多条直线分别是各候选日前申报量的综合目标 E[C] + λ·CVaR；线越低越划算。试着切到 α=0.80 预设，观察双切换点如何让 10 MWh 在中间区间单独夺冠！",
      steps: 4,
    },
    mill: {
      label: "水泥粉磨排产：库存水位与交货红线",
      hint: "直接点击画面里的第 1～4 小时方块（或按键盘 Enter / 空格）切换开机与停机，马上看库存够不够交货、期末能不能清零。",
      steps: 4,
    },
    storage: {
      label: "储能充放一度电还剩多少：效率、衰减与响应核查",
      hint: "跟着电量走一遍：从电网买 1 MWh 电，经过充电和放电两道损耗，最后能放出来多少？再往下看虚拟电厂每小时响应是否连续达标。",
      steps: 4,
    },
    drift: {
      label: "预测区间还罩得住现实吗：滚动覆盖率与分诊",
      hint: "绿点代表实际值落在预测区间内，红点代表落在区间外。看当前窗口里红绿比例偏离目标多少，以及系统给出的第一处置动作。",
      steps: 4,
    },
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

  if (kind === "bid-stack") {
    const b = r.stack as BidStackResult;
    const totalCap = Math.max(1, b.segments.reduce((acc, s) => acc + s.cap, 0), values.demand * 1.05);
    const minBid = Math.min(-60, ...b.segments.map((s) => s.bid), b.clearingPrice) - 20;
    const maxBid = Math.max(520, ...b.segments.map((s) => s.bid), b.clearingPrice) + 40;
    const sx = (mw: number) => 76 + (Math.max(0, Math.min(totalCap, mw)) / totalCap) * 510;
    const sy = (price: number) => 176 - ((price - minBid) / Math.max(1, maxBid - minBid)) * 134;
    const zeroY = sy(0);
    const clearY = sy(b.clearingPrice);
    const demX = sx(values.demand);

    const segColors: Record<string, string> = {
      "must-run": "var(--scene-violet)",
      solar: "var(--scene-teal)",
      "coal-base": "var(--accent)",
      "coal-peak": "var(--scene-red)",
    };

    const rects = b.segments
      .map((s, idx) => {
        const x1 = sx(s.cumStart);
        const x2 = sx(s.cumEnd);
        const yTop = sy(Math.max(0, s.bid));
        const yBot = sy(Math.min(0, s.bid));
        const color = segColors[s.id] ?? "var(--accent)";
        const dispX2 = sx(s.cumStart + s.dispatched);
        const reveal = p >= idx * 0.2;
        return `<g opacity="${reveal ? 1 : 0.2}">
          <rect x="${x1}" y="${Math.min(yTop, zeroY)}" width="${Math.max(2, x2 - x1)}" height="${Math.max(3, Math.abs(zeroY - (s.bid >= 0 ? yTop : yBot)))}" fill="var(--surface-soft)" stroke="${color}" stroke-width="${s.isMarginal ? 2.5 : 1.5}" rx="2"/>
          ${s.dispatched > 0 ? `<rect x="${x1}" y="${Math.min(yTop, zeroY)}" width="${Math.max(2, dispX2 - x1)}" height="${Math.max(3, Math.abs(zeroY - (s.bid >= 0 ? yTop : yBot)))}" fill="${color}" opacity="0.32" rx="2"/>` : ""}
          <line x1="${x1}" x2="${x2}" y1="${sy(s.bid)}" y2="${sy(s.bid)}" stroke="${color}" stroke-width="3.5"/>
          <text x="${(x1 + x2) / 2}" y="${Math.max(22, sy(s.bid) - 6)}" text-anchor="middle" font-size="10.5" font-weight="650" fill="${color}">${s.isMustRun ? "刚性底荷" : `${f(s.bid, 0)}元`}</text>
        </g>`;
      })
      .join("");

    const svg = `<svg viewBox="0 0 640 236" role="img" aria-label="发电侧分段报价阶梯与需求交叉出清图">
      <line x1="76" x2="586" y1="${zeroY}" y2="${zeroY}" stroke="var(--border)" stroke-width="1.5"/>
      <line x1="76" x2="76" y1="30" y2="184" stroke="var(--border)" stroke-width="1.5"/>
      <text x="68" y="${zeroY + 4}" text-anchor="end" font-size="10.5" fill="var(--muted)">0</text>
      <text x="68" y="${sy(260) + 4}" text-anchor="end" font-size="10" fill="var(--muted)">260</text>
      <text x="68" y="${sy(480) + 4}" text-anchor="end" font-size="10" fill="var(--muted)">480</text>
      ${rects}
      ${p >= 0.5 ? `<line x1="${demX}" x2="${demX}" y1="28" y2="184" stroke="var(--scene-red)" stroke-width="2.5" stroke-dasharray="5 4"/><text x="${Math.min(560, Math.max(115, demX))}" y="22" text-anchor="middle" font-size="11" font-weight="700" fill="var(--scene-red)">总需求 ${f(values.demand, 0)} MW</text>` : ""}
      ${p >= 0.75 ? `<line x1="76" x2="${demX}" y1="${clearY}" y2="${clearY}" stroke="${b.negativePrice ? "var(--scene-red)" : "var(--scene-teal)"}" stroke-width="2" stroke-dasharray="3 3"/><circle cx="${demX}" cy="${clearY}" r="6.5" fill="${b.negativePrice ? "var(--scene-red)" : "var(--scene-teal)"}" stroke="var(--surface)" stroke-width="2"/><text x="582" y="${Math.max(36, Math.min(176, clearY - 6))}" text-anchor="end" font-size="11.5" font-weight="700" fill="${b.negativePrice ? "var(--scene-red)" : "var(--scene-teal)"}">统一出清价 ${f(b.clearingPrice, 0)} 元/MWh</text>` : ""}
      <text x="76" y="202" font-size="10.5" fill="var(--muted)">0 MW</text>
      <text x="586" y="202" text-anchor="end" font-size="10.5" fill="var(--muted)">装机累计 ${f(totalCap, 0)} MW</text>
      <text x="330" y="223" text-anchor="middle" font-size="11" fill="var(--muted)">紫=火电最小出力底荷 · 青=新能源 · 橙=基荷煤电 · 红=调峰火电（阴影为中标电量）</text>
    </svg>`;
    const titles = [
      "第 1 步：火电最小技术出力先占底荷，其余可调容量按报价从低到高排成阶梯",
      `第 2 步：新能源报价 ${f(values.solarBid, 0)} 元/MWh 排在最前，扣光伏后净负荷 ${f(b.netLoad, 0)} MW`,
      `第 3 步：竖直红线（总需求 ${f(values.demand, 0)} MW）从左往右切过报价阶梯`,
      `第 4 步：边际机组为“${b.marginalUnit}”，全市场统一出清价 ${f(b.clearingPrice, 0)} 元/MWh`,
    ];
    const details = [
      `火电不停炉至少要发 ${f(Math.min(values.mustRunMw, values.coalBaseCap), 0)} MW；其余机组按报价排队：新能源 ${f(values.solarBid, 0)}、基荷煤电 ${f(values.coalBaseBid, 0)}、调峰机组 ${f(values.coalPeakBid, 0)} 元/MWh。`,
      `新能源可用 ${f(values.solarCap, 0)} MW，实际消纳 ${f(values.solarCap - b.solarCurtailed, 0)} MW${b.solarCurtailed > 0 ? `（弃光 ${f(b.solarCurtailed, 0)} MW！）` : ""}。`,
      `只要需求红线还没越过某一段的右边界，这一段就是决定全网最后一兆瓦电成本的“边际机组”。`,
      b.negativePrice
        ? `触发负电价（${f(b.clearingPrice, 0)} 元/MWh）！原因：火电最小出力占掉 ${f(values.mustRunMw, 0)} MW 后，剩余需求已被报负价的新能源填满且有弃光，新能源自身成了边际机组。`
        : `所有中标电量统一按 ${f(b.clearingPrice, 0)} 元/MWh 结算（总电能量结算额 ${f(b.totalSettlementPay, 0)} 元，低价机组的边际内盈余用来回收固定折旧成本）。`,
    ];
    return { svg, title: titles[stage], detail: details[stage] };
  }

  if (kind === "clearing") {
    const c = r.clearing as ClearingResult;
    const showLine = p >= 0.25;
    const showCongest = p >= 0.55;
    const showPrice = p >= 0.8;
    const ratio = values.lineLimit > 0 ? Math.min(1, Math.abs(c.flowAtoB) / values.lineLimit) : 0;
    const strokeW = 3 + ratio * 6;
    const flowLabel =
      Math.abs(c.flowAtoB) < 1e-6
        ? "0 MW（无跨区潮流）"
        : c.flowAtoB > 0
          ? `A→B ${f(c.flowAtoB, 0)} MW`
          : `B→A ${f(-c.flowAtoB, 0)} MW`;
    const titles = [
      "第 1 步：先看两区各自要用多少电、有多少本地零成本光伏与火电",
      `第 2 步：全网 LP 寻优——便宜电优先发（报价 A=${f(values.bidA, 0)}、B=${f(values.bidB, 0)} 元）`,
      c.congested ? "第 3 步：联络线触及输送上限！跨区便宜电被卡住了" : "第 3 步：联络线未满载，两区自由互济共享同一边际电源",
      `第 4 步：精确微扰节点电价——A 区 ${f(c.lmpA, 0)}、B 区 ${f(c.lmpB, 0)} 元/MWh`,
    ];
    const details = [
      `A 区负荷 ${f(values.loadA, 0)} MW，本地光伏可用 ${f(values.solarA, 0)} MW（实际消纳 ${f(c.solarUsed, 0)} MW${c.solarCurtailed > 0 ? `，弃光 ${f(c.solarCurtailed, 0)} MW` : ""}）；B 区负荷 ${f(values.loadB, 0)} MW。`,
      `最优经济调度：A 区火电发 ${f(c.genA, 0)} MW，B 区火电发 ${f(c.genB, 0)} MW，总发电燃料成本 ${f(c.totalCost, 0)} 元。`,
      `当前联络线潮流：${flowLabel}（双向输送上限 ±${f(values.lineLimit, 0)} MW）。${c.congested ? "通道容量已饱和，低价区无法再替高价区多发哪怕 1 MW。" : "通道仍有余量，无论在 A 区还是 B 区多用 1 MW 电，都会由全网同一台边际电源顶上。"}`,
      `按 ∂C*/∂D 微扰定义：A 区 LMP=${f(c.lmpA, 0)}、B 区 LMP=${f(c.lmpB, 0)} 元/MWh，价差 B−A = ${f(c.spread, 0)} 元/MWh。${c.spread === 0 ? "无阻塞（且无网损）时两区电价严格相等！" : "价差绝对值恰等于联络线扩容 1 MW 能省下的系统总成本（影子价格）。"}`,
    ];
    const lineColor = showCongest && c.congested ? "var(--scene-red)" : "var(--scene-teal)";
    const arrowPoints =
      Math.abs(c.flowAtoB) < 1e-6
        ? ""
        : c.flowAtoB > 0
          ? "416,105 430,115 416,125"
          : "224,105 210,115 224,125";
    const svg = `<svg viewBox="0 0 640 240" role="img" aria-label="两区出清与输电阻塞示意图">
      <rect x="28" y="34" width="188" height="162" rx="12" fill="var(--surface)" stroke="var(--accent)" stroke-width="2"/>
      <text x="46" y="62" font-size="15" font-weight="700" fill="var(--text)">A 区</text>
      <text x="46" y="88" font-size="12" fill="var(--muted)">负荷 ${f(values.loadA, 0)} · 光伏消纳 ${f(c.solarUsed, 0)}/${f(values.solarA, 0)}</text>
      <rect x="46" y="106" width="152" height="22" rx="5" fill="var(--surface-soft)"/>
      <rect x="46" y="106" width="${Math.min(152, Math.max(c.genA > 0 ? 4 : 0, (c.genA / Math.max(1, values.capA)) * 152))}" height="22" rx="5" fill="var(--accent)"/>
      <text x="46" y="146" font-size="12" fill="var(--text)">火电 ${f(c.genA, 0)} / ${f(values.capA, 0)} MW</text>
      ${showPrice ? `<rect x="46" y="158" width="152" height="26" rx="6" fill="var(--accent-soft)"/><text x="122" y="176" text-anchor="middle" font-size="12" font-weight="700" fill="var(--accent)">节点电价 ${f(c.lmpA, 0)} 元/MWh</text>` : ""}
      <line x1="216" y1="115" x2="424" y2="115" stroke="${lineColor}" stroke-width="${showLine ? strokeW : 3}" stroke-dasharray="${showLine ? "0" : "6 6"}"/>
      ${showLine && arrowPoints ? `<polygon points="${arrowPoints}" fill="${lineColor}"/>` : ""}
      <rect x="228" y="72" width="184" height="30" rx="6" fill="${showCongest && c.congested ? "var(--scene-danger-bg)" : "var(--scene-success-bg)"}" stroke="${lineColor}"/>
      <text x="320" y="92" text-anchor="middle" font-size="11.5" font-weight="650" fill="${lineColor}">${showLine ? `${c.congested ? "已阻塞" : "未阻塞"} · ${flowLabel}` : "联络线（上限 ±" + f(values.lineLimit, 0) + " MW）"}</text>
      ${showPrice ? `<text x="320" y="146" text-anchor="middle" font-size="12" font-weight="700" fill="${c.spread !== 0 ? "var(--scene-red)" : "var(--scene-teal)"}">价差 B−A = ${f(c.spread, 0)} 元/MWh</text><text x="320" y="166" text-anchor="middle" font-size="11" fill="var(--muted)">总发电成本 ${f(c.totalCost, 0)} 元</text>` : ""}
      <rect x="424" y="34" width="188" height="162" rx="12" fill="var(--surface)" stroke="var(--scene-teal)" stroke-width="2"/>
      <text x="442" y="62" font-size="15" font-weight="700" fill="var(--text)">B 区</text>
      <text x="442" y="88" font-size="12" fill="var(--muted)">负荷 ${f(values.loadB, 0)} MW · 报价 ${f(values.bidB, 0)}</text>
      <rect x="442" y="106" width="152" height="22" rx="5" fill="var(--surface-soft)"/>
      <rect x="442" y="106" width="${Math.min(152, Math.max(c.genB > 0 ? 4 : 0, (c.genB / Math.max(1, values.capB)) * 152))}" height="22" rx="5" fill="var(--scene-teal)"/>
      <text x="442" y="146" font-size="12" fill="var(--text)">火电 ${f(c.genB, 0)} / ${f(values.capB, 0)} MW</text>
      ${showPrice ? `<rect x="442" y="158" width="152" height="26" rx="6" fill="var(--scene-success-bg)"/><text x="518" y="176" text-anchor="middle" font-size="12" font-weight="700" fill="var(--scene-teal)">节点电价 ${f(c.lmpB, 0)} 元/MWh</text>` : ""}
      <text x="320" y="224" text-anchor="middle" font-size="11" fill="var(--muted)">精确 LP 求解 + 微扰边际定价 LMP = ∂C*/∂D（支持正反向潮流与弃光边界）</text>
    </svg>`;
    return { svg, title: titles[stage], detail: details[stage] };
  }

  if (kind === "curve-decomp") {
    const d = r.decomp as CurveDecompResult;
    const maxVal = Math.max(14, ...d.hourly.flatMap((h) => [h.hContract, h.qActual])) * 1.12;
    const colW = 528 / 24;
    const sx = (h: number) => 66 + h * colW;
    const sy = (val: number) => 176 - (val / maxVal) * 132;
    const shownHours = Math.max(6, Math.ceil(p * 24));

    const bars = d.hourly
      .map((h, i) => {
        const x = sx(i) + 2;
        const w = colW - 4;
        const yH = sy(h.hContract);
        const yQ = sy(h.qActual);
        const dim = i >= shownHours ? 0.22 : 1;
        const gapTop = Math.min(yH, yQ);
        const gapH = Math.abs(yH - yQ);
        const gapColor = h.spotExposure >= 0 ? "var(--scene-red)" : "var(--scene-teal)";
        return `<g opacity="${dim}">
          <rect x="${x}" y="${yH}" width="${w}" height="${Math.max(1, 176 - yH)}" fill="var(--scene-teal)" opacity="0.28" rx="1.5"/>
          ${p >= 0.5 && gapH > 1 ? `<rect x="${x + 2}" y="${gapTop}" width="${Math.max(2, w - 4)}" height="${gapH}" fill="${gapColor}" opacity="0.55" rx="1"/>` : ""}
        </g>`;
      })
      .join("");

    const actualPts = d.hourly.map((h, i) => `${sx(i) + colW / 2},${sy(h.qActual)}`).join(" ");
    const contractPts = d.hourly.map((h, i) => `${sx(i) + colW / 2},${sy(h.hContract)}`).join(" ");

    const svg = `<svg viewBox="0 0 640 238" role="img" aria-label="中长期合同 24 时段分解曲线与现货敞口对比图">
      <line x1="66" x2="594" y1="176" y2="176" stroke="var(--border)" stroke-width="1.5"/>
      <line x1="66" x2="66" y1="34" y2="176" stroke="var(--border)" stroke-width="1.5"/>
      ${bars}
      <polyline points="${contractPts}" fill="none" stroke="var(--scene-teal)" stroke-width="2.5"/>
      <polyline points="${actualPts}" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-dasharray="4 2"/>
      ${[0, 6, 12, 18, 23].map((h) => `<text x="${sx(h) + colW / 2}" y="194" text-anchor="middle" font-size="10" fill="var(--muted)">${String(h).padStart(2, "0")}:00</text>`).join("")}
      <text x="58" y="${sy(maxVal * 0.85) + 4}" text-anchor="end" font-size="10" fill="var(--muted)">${f(maxVal * 0.85, 1)}</text>
      <text x="58" y="${sy(maxVal * 0.45) + 4}" text-anchor="end" font-size="10" fill="var(--muted)">${f(maxVal * 0.45, 1)}</text>
      <text x="58" y="179" text-anchor="end" font-size="10" fill="var(--muted)">0</text>
      <rect x="66" y="16" width="248" height="22" rx="5" fill="${d.passesAnnual50 ? "var(--scene-success-bg)" : "var(--scene-danger-bg)"}"/>
      <text x="190" y="31" text-anchor="middle" font-size="10.5" font-weight="650" fill="${d.passesAnnual50 ? "var(--scene-teal)" : "var(--scene-red)"}">年度签约 ${(d.annualShareOfPrev * 100).toFixed(1)}% ${d.passesAnnual50 ? "≥ 50% 达标" : "< 50% 须增补保函"}</text>
      <rect x="330" y="16" width="264" height="22" rx="5" fill="${d.passesBand80to120 ? "var(--scene-success-bg)" : "var(--scene-danger-bg)"}"/>
      <text x="462" y="31" text-anchor="middle" font-size="10.5" font-weight="650" fill="${d.passesBand80to120 ? "var(--scene-teal)" : "var(--scene-red)"}">净合同占比 ${(d.netContractRatio * 100).toFixed(1)}% ${d.passesBand80to120 ? "∈ [80%,120%] 合规" : "超界触发回收考核"}</text>
      <text x="330" y="220" text-anchor="middle" font-size="11" fill="var(--muted)">青实线 = 中长期分解持仓 H_t · 橙虚线 = 实际负荷 Q_{A,t} · 红/青色块 = 逐时现货补买/退回敞口</text>
    </svg>`;
    return {
      svg,
      title: `中长期总持仓 ${f(d.totalContractMwh, 1)} MWh/日 · 净合同比例 ${(d.netContractRatio * 100).toFixed(1)}%`,
      detail: `年度+月度电量按所选 24 时段曲线拆成每小时的 H_t 后，单小时最大现货敞口为 ${f(d.maxAbsHourlyExposure, 2)} MWh。${d.passesBand80to120 ? "当前全年折算净合同电量稳稳落在 80%～120% 免考核区间内。" : `当前超出 80%～120% 安全带 ${f(d.bandDeviationMwh, 2)} MWh/日，按 115.32 元/MWh 测算日均考核费约 ${f(d.bandPenaltyYuanDaily, 0)} 元！`}`,
    };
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
      <text x="${gateX}" y="18" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--scene-red)">D−1（2027-01-09）冻结截止 decision_at ${fmtClock(a.cutoffMin)}</text>
      <line x1="${scanX}" x2="${scanX}" y1="30" y2="186" stroke="var(--scene-teal)" stroke-width="1.5" opacity="0.6"/>
      ${nodes}
      <line x1="70" x2="570" y1="192" y2="192" stroke="var(--border)" stroke-width="1.5"/>
      ${[420, 480, 540, 570, 600].map((t) => `<text x="${sx(t)}" y="210" text-anchor="middle" font-size="10.5" fill="var(--muted)">${fmtClock(t)}</text>`).join("")}
      <text x="320" y="230" text-anchor="middle" font-size="11" fill="var(--muted)">空心圆 = 外部发布时间 published_at · 实心圆 = 入库时间 available_at（预测目标 D 日 = 2027-01-10）</text>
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
      ${showPoint ? `<circle cx="${curX}" cy="${curY}" r="7" fill="var(--accent)" stroke="var(--surface)" stroke-width="2"/><text x="${curX}" y="${Math.max(24, curY - 12)}" text-anchor="middle" font-size="12" font-weight="700" fill="var(--accent)">L_τ=${f(loss, 2)}</text>` : ""}
      <text x="${sx(q - 4)}" y="196" text-anchor="middle" font-size="11" fill="var(--muted)">y=${f(q - 4, 1)}</text>
      <text x="${sx(q)}" y="196" text-anchor="middle" font-size="11" font-weight="650" fill="var(--text)">q_τ=${f(q, 1)}</text>
      <text x="${sx(q + 4)}" y="196" text-anchor="middle" font-size="11" fill="var(--muted)">y=${f(q + 4, 1)}</text>
      <text x="92" y="50" font-size="11" fill="var(--muted)">左半支：报高了（y &lt; q_τ），斜率 −(1−τ) = −${f(1 - tau, 2)}</text>
      <text x="355" y="50" font-size="11" fill="var(--muted)">右半支：报低了（y ≥ q_τ），斜率 +τ = +${f(tau, 2)}</text>
      <text x="320" y="220" text-anchor="middle" font-size="11" fill="var(--muted)">τ=${f(tau, 2)} · 同样差 1 MWh（1,000 度电），${tau > 0.5 ? "报低了罚得更狠（逼着模型往高报）" : tau < 0.5 ? "报高了罚得更狠（逼着模型往低报）" : "报高报低罚得一样重"}</text>
    </svg>`;
    return {
      svg,
      title: `当前分位点 τ=${f(tau, 2)}：${y >= q ? "预测报低了（实际 y 高于预测 q_τ）" : "预测报高了（实际 y 低于预测 q_τ）"}`,
      detail: `实际 y = ${f(y, 2)} MWh，预测 q_τ = ${f(q, 2)} MWh，误差 y − q_τ = ${f(y - q, 2)} MWh，对应的 Pinball 损失 L_τ 为 ${f(loss, 3)}。下面两张表接着看：为什么单小时打分合格，不代表多小时合起来风险就可控。`,
    };
  }

  if (kind === "cvar") {
    const risk = r.risk as {
      options: { q: number; mean: number; cvar: number; objective: number }[];
      bestObjQ: number;
      switchLambda: number;
      switchPoints: RiskSwitchPoint[];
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
    const palette = ["var(--accent)", "var(--scene-red)", "var(--scene-violet)", "var(--scene-teal)", "var(--muted)"];
    const lines = risk.options
      .map((opt, idx) => {
        const y0 = opt.mean;
        const y1 = opt.mean + maxLam * opt.cvar;
        const curX = sx(values.lambda);
        const curY = sy(opt.objective);
        const active = opt.q === risk.bestObjQ;
        const color = risk.options.length === 3 ? ["var(--scene-red)", "var(--scene-violet)", "var(--scene-teal)"][idx] : palette[idx % palette.length];
        return `<g>
          <line x1="${sx(0)}" y1="${sy(y0)}" x2="${sx(maxLam)}" y2="${sy(y1)}" stroke="${color}" stroke-width="${active ? 3.5 : 1.8}" opacity="${active ? 1 : 0.6}"/>
          <text x="${sx(maxLam) - 4}" y="${Math.max(24, sy(y1) - 5)}" text-anchor="end" font-size="10.5" fill="${color}">Q=${opt.q}</text>
          ${p >= 0.45 ? `<circle cx="${curX}" cy="${curY}" r="${active ? 6.5 : 3.8}" fill="${color}" stroke="var(--surface)" stroke-width="1.5"/>` : ""}
        </g>`;
      })
      .join("");
    const lamX = sx(values.lambda);
    const visibleSwitches = risk.switchPoints.filter((sp) => Number.isFinite(sp.lambda) && sp.lambda <= maxLam);
    const switchMarkers = visibleSwitches
      .map((sp, i) => {
        const x = sx(sp.lambda);
        const labelY = i % 2 === 0 ? 25 : 40;
        return `<g>
          <line x1="${x}" x2="${x}" y1="34" y2="182" stroke="var(--muted)" stroke-dasharray="4 4"/>
          <text x="${x}" y="${labelY}" text-anchor="middle" font-size="10" fill="var(--muted)">${sp.fromQ}→${sp.toQ}: λ*=${f(sp.lambda, 4)}</text>
        </g>`;
      })
      .join("");
    const svg = `<svg viewBox="0 0 640 236" role="img" aria-label="购电方案均值与 CVaR 加权目标包络线">
      <line x1="78" x2="578" y1="182" y2="182" stroke="var(--border)" stroke-width="1.5"/>
      <line x1="78" x2="78" y1="34" y2="182" stroke="var(--border)" stroke-width="1.5"/>
      ${switchMarkers}
      ${p >= 0.45 ? `<line x1="${lamX}" x2="${lamX}" y1="34" y2="182" stroke="var(--accent)" stroke-width="2"/>` : ""}
      ${lines}
      ${yTicks.map((t) => `<text x="70" y="${sy(t) + 4}" text-anchor="end" font-size="10.5" fill="var(--muted)">${Math.round(t)}</text>`).join("")}
      <text x="78" y="201" text-anchor="middle" font-size="10.5" fill="var(--muted)">0</text>
      <text x="${sx(0.08)}" y="201" text-anchor="middle" font-size="10.5" fill="var(--muted)">0.08</text>
      <text x="${sx(0.16)}" y="201" text-anchor="middle" font-size="10.5" fill="var(--muted)">0.16</text>
      <text x="328" y="222" text-anchor="middle" font-size="11" fill="var(--muted)">横轴：风险厌恶权重 λ · 纵轴：综合成本 E[C]+λ·CVaR（越低越好）· 当前最优 ${risk.bestObjQ} MWh</text>
    </svg>`;
    const switchDesc = risk.switchPoints.length === 0
      ? "当前参数下某方案在所有 λ≥0 上同时拥有更低均值和更低尾部风险，无需切换。"
      : risk.switchPoints.length === 1
        ? `当前下包络线只有 1 个切换点：λ* ≈ ${f(risk.switchPoints[0].lambda, 4)}（从 ${risk.switchPoints[0].fromQ} 直接切到 ${risk.switchPoints[0].toQ} MWh）。`
        : `当前出现 ${risk.switchPoints.length} 个切换点（${risk.switchPoints.map((s) => `${s.fromQ}→${s.toQ} 在 λ*≈${f(s.lambda, 4)}`).join("；")}）——在两个切换点之间，中间方案单独成为下包络冠军！`;
    return {
      svg,
      title: `当前 λ=${f(values.lambda, 3)}、α=${f(values.alpha, 2)}：综合目标最低的是日前报 ${risk.bestObjQ} MWh`,
      detail: switchDesc,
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
      detail: `直接点击上面的方块就能切换启停（1 表示开机，0 表示停机）。当前开机 ${mill.schedule.filter(Boolean).length} 个小时、总耗电 ${mill.schedule.filter(Boolean).length * 2} MWh（功率 2 MW），启动 ${mill.startCount} 次（启动费合计 ${f(mill.startCostTotal, 0)} 元），第 4 小时末剩余库存 ${mill.endInventory} t（要求必须是 0 t）。`,
    };
  }

  if (kind === "storage") {
    const st = r.storage as { roundTrip: number; netProfit: number; breakEvenDisPrice: number; profitable: boolean };
    const vpp = r.vpp as { respH1: number; respH2: number; avgMw: number; passesAvgOnly: boolean; passesContinuous: boolean };
    const svg = `<svg viewBox="0 0 640 232" role="img" aria-label="储能往返效率损耗与 VPP 履约检查">
      <rect x="34" y="42" width="136" height="68" rx="10" fill="var(--surface)" stroke="var(--accent)" stroke-width="2"/>
      <text x="102" y="69" text-anchor="middle" font-size="12.5" font-weight="700" fill="var(--text)">电网充电 1.00 MWh</text>
      <text x="102" y="92" text-anchor="middle" font-size="11.5" fill="var(--accent)">付出 ${f(values.pChg, 0)} 元</text>
      <line x1="170" x2="246" y1="76" y2="76" stroke="var(--accent)" stroke-width="${4 + p * 2}"/>
      <rect x="246" y="42" width="148" height="68" rx="10" fill="var(--surface-soft)" stroke="var(--scene-violet)" stroke-width="2"/>
      <text x="320" y="69" text-anchor="middle" font-size="12.5" font-weight="700" fill="var(--text)">η_chg × η_dis</text>
      <text x="320" y="92" text-anchor="middle" font-size="12" fill="var(--scene-violet)">往返效率 ${(st.roundTrip * 100).toFixed(1)}%</text>
      <line x1="394" x2="466" y1="76" y2="76" stroke="var(--scene-teal)" stroke-width="${3 + p * 2}"/>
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
      title: `储能每充 1 MWh 净收益 ${f(st.netProfit, 2)} 元 · VPP ${vpp.passesContinuous ? "连续两小时都达标" : vpp.passesAvgOnly ? "平均达标但第 1 小时掉链子（违约）" : "未达标"}`,
      detail: `储能侧：充 1 MWh（1,000 度电）花 ${f(values.pChg, 0)} 元，经过往返效率 ${(st.roundTrip * 100).toFixed(1)}% 和每 MWh ${f(values.degradation, 0)} 元（即每度电 ${f(values.degradation / 1000, 3)} 元）的电池衰减成本后，净收益是 ${f(st.netProfit, 2)} 元。VPP 侧：基线 10 MW，第 1 小时响应 ${f(vpp.respH1, 1)} MW、第 2 小时响应 ${f(vpp.respH2, 1)} MW，平均响应 ${f(vpp.avgMw, 2)} MW 不能掩盖第 1 小时未履约。`,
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
