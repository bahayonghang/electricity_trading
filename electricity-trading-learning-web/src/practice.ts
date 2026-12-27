import {
  recoveryTotal,
  decemberBill,
  retailCap,
  evaluateProcurementRisk,
  settlementLine,
} from "./lab-math";
import "./practice.css";

const money = (x: number) =>
  x.toLocaleString("zh-CN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
const table = (head: string[], rows: (string | number)[][]) =>
  `<div class="practice-table" tabindex="0"><table><thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
const select = (name: string, title: string, options: string[][]) =>
  `<label>${title}<select name="${name}">${options.map(([v, n]) => `<option value="${v}">${n}</option>`).join("")}</select></label>`;
const range = (
  name: string,
  title: string,
  max: number,
  value: number,
  min = 0,
) =>
  `<label>${title}<input type="range" name="${name}" min="${min}" max="${max}" value="${value}"></label>`;
const figure = (label: string, v: number, detail: string) =>
  `<small>${label}</small><strong>${money(v)} 元</strong><p>${detail}</p>`;
function renderPractice(el: HTMLElement) {
  const setup = (
    title: string,
    controls: string,
    render: (value: (key: string) => string) => string,
  ) => {
    el.innerHTML = `<h3>${title}</h3><div class="practice-controls">${controls}</div><output aria-live="polite"></output>`;
    const update = () => {
      el.querySelector("output")!.innerHTML = render(
        (key) => el.querySelector<HTMLInputElement>(`[name="${key}"]`)!.value,
      );
    };
    el.oninput = update;
    update();
  };
  switch (el.dataset.practice) {
    case "meter":
      setup(
        "电表走了几度",
        range("kw", "平均功率 · MW", 8, 2) +
          range("minutes", "时长 · 分钟", 60, 15, 1),
        (get) => {
          const p = +get("kw"),
            m = +get("minutes"),
            q = (p * m) / 60;
          return `<small>${p} MW × ${m} 分钟 ÷ 60</small><strong>${money(1000 * q)} 度</strong><div class="power-area"><span style="height:${p * 12.5}%;width:${(100 * m) / 60}%"></span></div><p>横向表示一小时，纵向最高 8 MW。色块面积是 ${q.toFixed(4)} MWh，按 400 元/MWh 计 ${money(q * 400)} 元。</p>`;
        },
      );
      break;
    case "ticket":
      setup(
        "同一座工厂，三条购电路径",
        select("role", "合同身份", [
          ["direct", "一级直购"],
          ["retail", "二级零售"],
          ["agent", "电网代理购电"],
        ]) +
          select("rt", "实时价 · 元/MWh", [
            ["700", "700 · 晚峰"],
            ["300", "300 · 回落"],
            ["400", "400 · 持平"],
          ]),
        (get) => {
          const role = get("role"),
            rt = +get("rt"),
            bill = settlementLine(8, 350, 10, 400, 11, rt);
          el.querySelector<HTMLSelectElement>('[name="rt"]')!.disabled =
            role === "agent";
          if (role === "agent")
            return figure(
              "代理购电 · 12 月 18 时示例电度费",
              11 * 1027.8,
              "工厂不自行报批发量。11,000 度 × 高峰到户电度价 1.0278 元/度，另核基本电费、力调等。与仅含电能量的金额不可直接比价。",
            );
          if (role === "retail")
            return figure(
              "零售客户 · 假设合同结算单价 380 元/MWh",
              11 * 380,
              `由售电公司管理批发申报。假设零售单价已经确定，11 × 380 不随这格实时价变化。若只服务这一户，售电公司批发采购 ${money(bill.total)} 元，未扣其他费用的价差 ${money(4180 - bill.total)} 元。`,
            );
          return (
            figure(
              "直购 · 工厂承担批发价差",
              bill.total,
              `工厂按适用规则自行申报。与事后按 11 MWh 报量的 4,000 元对照，${rt === 400 ? "成本相同" : (rt > 400 ? "多花" : "少花") + Math.abs(rt - 400) + " 元"}。`,
            ) +
            table(
              ["合约", "日前差量", "实时差量"],
              [["8 × 350", "2 × 400", "1 × " + rt]],
            )
          );
        },
      );
      break;
    case "grid":
      setup(
        "同一个晚上，午间光照不同",
        select("sun", "光伏可用率", [
          ["1", "晴天 · 100%"],
          ["0.35", "多云 · 35%"],
        ]),
        (get) => {
          const data = Array.from({ length: 24 }, (_, h) => {
            const load = [
              47, 44, 42, 40, 41, 43, 48, 54, 62, 67, 71, 70, 68, 67, 70, 72,
              75, 82, 90, 92, 87, 76, 64, 52,
            ][h];
            const solar = Math.round(
              +get("sun") * Math.max(0, 36 - 6 * Math.abs(h - 12)),
            );
            return [h, load, 8, solar, load - 8 - solar];
          });
          const delta = data.slice(1).map((r, i) => r[4] - data[i][4]),
            mx = Math.max(...delta);
          return `<small>最大逐时上升 · ${delta.indexOf(mx)} 到 ${delta.indexOf(mx) + 1} 时</small><strong>+${mx} MW</strong><div class="net-chart" aria-hidden="true">${data.map((d) => `<div style="height:${d[1]}%"><i style="height:${(100 * d[4]) / d[1]}%"></i></div>`).join("")}</div><div class="axis"><span>00</span><span>06</span><span>12</span><span>18</span><span>23 时</span></div><p>合成数据。深色为净负荷，上层浅色为风光，合计为总负荷。</p><details><summary>展开 24 小时数据表 · MW</summary>${table(["时", "总负荷", "风电", "光伏", "净负荷"], data)}</details>`;
        },
      );
      break;
    case "accounts":
      setup(
        "按明细分别复算两份账",
        range("base", "代理购电 · 恒定功率 MW", 20, 10, 1) +
          range("fee", "零售 · 允许费用 元/MWh", 10, 5),
        (get) => {
          const b = decemberBill(Array(744).fill(+get("base"))),
            fee = +get("fee"),
            cap = retailCap([[38, 360.79, 372]], fee, 372);
          return (
            figure(
              `12 月 · ${get("base")} MW 的代理购电电度费`,
              b.yuan,
              "尖峰、高峰、平、谷依次为 " + b.energy.join("、") + " MWh。",
            ) +
            figure(
              "另一份合同 · 38 MWh 零售收入",
              38 * Math.min(380.1, cap),
              `费用单价 ${fee} 元，封顶 ${cap.toFixed(3)} 元/MWh。与原套餐 380.10 取低。`,
            )
          );
        },
      );
      break;
    case "choice":
      setup(
        "用同一把尺子比较申报方案",
        select("method", "情景概率预测", [
          ["base", "常态 · 55 / 35 / 10%"],
          ["stress", "高温 · 45 / 35 / 20%"],
        ]) +
          select("limit", "可申报量", [
            ["integer", "只允许 9、10、11"],
            ["continuous", "连续 9 至 11"],
            ["tight", "上限 10，整数"],
          ]) +
          select("criterion", "选择规则", [
            ["risk", "均值 + 0.105 × 尾均值"],
            ["mean", "只看均值"],
            ["direct", "固定报 10"],
          ]),
        (get) => {
          const l = get("limit"),
            policy = get("criterion");
          const result = evaluateProcurementRisk(
            get("method") === "base" ? [0.55, 0.35, 0.1] : [0.45, 0.35, 0.2],
            0.8,
            policy === "mean" ? 0 : 0.105,
            undefined,
            8,
            350,
            400,
            {
              candidateQs:
                l === "continuous"
                  ? [9, 10, 10.8, 11]
                  : l === "tight"
                    ? [9, 10]
                    : [9, 10, 11],
            },
          );
          const chosen = result.options.find(
            (o) => o.q === (policy === "direct" ? 10 : result.bestObjQ),
          )!;
          return (
            figure(
              `直购申报 ${chosen.q} MWh · 比较目标`,
              chosen.objective,
              "最坏 20% 取分数权重。此处无额外回收，价格外生，申报即成交。连续时只需核两端及成本线交点，另列整数 10 对照。",
            ) +
            table(
              ["MWh", "均值", "尾均值", "比较目标"],
              result.options.map((o) => [
                o.q,
                ...[o.mean, o.cvar, o.objective].map(money),
              ]),
            ) +
            `<p>所选量的温和、普通、尖峰成本为 ${chosen.costs.map(money).join("、")} 元。比较目标含风险权重，实际只发生一行成本。</p><details><summary>独立对照 · 两小时的回收顺序</summary>
<p>两小时均申报 7、实用 9，价差 −200 和 +200。带外量 0.65 MWh。逐小时截正收 ${money(
              recoveryTotal(
                [
                  { q: 7, y: 9, spread: -200 },
                  { q: 7, y: 9, spread: 200 },
                ],
                false,
              ),
            )} 元，先按日抵消收 ${money(
              recoveryTotal(
                [
                  { q: 7, y: 9, spread: -200 },
                  { q: 7, y: 9, spread: 200 },
                ],
                true,
              ),
            )} 元。上表未计这笔对照费用。</p></details>`
          );
        },
      );
      break;
    case "exam": {
      const hour = Array.from({ length: 24 }, (_, i) => i);
      const prep = hour.map((h) => [
        h,
        h < 7 ? 7 : h < 17 ? 9 : 10,
        25 + (h % 6),
        29 + (h % 6),
        h < 7 ? 6 : 8,
      ]);
      el.innerHTML = `<h3>毕业日 · D−1 09:30 冻结</h3><p>直购用户。v1 在 09:10 到达，v2 在 09:34 到达。刚性预测为周前量加 0.2 × max(可见温度 − 27, 0)。合同单价 350。磨机初始关闭、库存为零，开一小时耗 2 MWh 产 40 吨，恰好 40 吨须在 18 时结束前交付。启动费 80 元，无储能。仅选一格开机，申报上限 13，按预测加开机电量申报。无其他回收。</p>
 <details><summary>查看 24 小时输入 · MWh 与 ℃</summary>${table(["时", "周前量", "v1", "v2", "合同量"], prep)}</details>
 <div class="practice-controls">${select("slot", "选择生产时段", [
   ["12", "12 时"],
   ["18", "18 时"],
 ])}${select("version", "气象版本", [
   ["1", "v1"],
   ["2", "v2"],
 ])}<button type="button" class="primary-button">冻结方案并揭晓</button></div><output aria-live="polite"></output>`;
      const out = el.querySelector("output")!;
      el.querySelector("button")!.onclick = () => {
        const [slot, version] = Array.from(
          el.querySelectorAll("select"),
          (x) => +x.value,
        );
        if (version !== 1) {
          out.textContent = "未通过。v2 晚于决策时点，请重新选择。";
          return;
        }
        const rows = prep.map(([h, p, t, , H]) => {
          const m = h === slot ? 2 : 0,
            q = p + 0.2 * Math.max(t - 27, 0) + m,
            y = p + m + ((h % 3) - 1) * 0.5;
          const a = h < 7 ? 220 : h < 17 ? 320 : 500,
            b = a + (h === 18 ? 250 : h % 2 ? 30 : -40);
          return [
            h,
            q,
            y,
            a,
            b,
            H * 350,
            (q - H) * a,
            (y - q) * b,
            h === slot ? 80 : 0,
          ];
        });
        const cost = rows.reduce(
          (s, row) => s + row.slice(5).reduce((a, b) => a + b, 0),
          0,
        );
        out.innerHTML =
          figure(
            `已冻结 v1 · ${slot} 时开机 · 实际总成本`,
            cost,
            "电能量款加启动费。库存不为负、最迟 18 时发货、未超申报上限。换成零售合同后，批发节省先归售电公司，还需查分时单价与分成。",
          ) +
          table(
            [
              "时",
              "报量",
              "实用",
              "日前价",
              "实时价",
              "合同",
              "日前款",
              "实时款",
              "启动",
            ],
            rows.map((r) => r.map((x, i) => (i ? money(x) : x))),
          ) +
          '<button type="button" class="secondary-button">新建一次复盘</button>';
        el.querySelectorAll("select,button.primary-button").forEach((x) =>
          x.setAttribute("disabled", ""),
        );
        out.querySelector("button")!.onclick = () => renderPractice(el);
      };
    }
  }
}
export function mountPractice(root: ParentNode) {
  root.querySelectorAll<HTMLElement>("[data-practice]").forEach(renderPractice);
}
