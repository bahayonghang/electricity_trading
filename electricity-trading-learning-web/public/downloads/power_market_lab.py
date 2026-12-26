from datetime import datetime
from decimal import Decimal
from itertools import product
from math import isclose


def settlement(h, contract_price, q_da, da_price, actual, rt_price):
    """Return contract, DA residual, RT residual and total (teaching model)."""
    c_contract = h * contract_price
    c_da = (q_da - h) * da_price
    c_rt = (actual - q_da) * rt_price
    return c_contract, c_da, c_rt, c_contract + c_da + c_rt


# Each row is H, K, Q_DA, P_DA, Q_A, P_RT, in the chapter's time order.
rows = [
    (8, 350, 9, 300, 8, 260),
    (6, 340, 8, 160, 9, 90),
    (8, 350, 10, 400, 11, 700),
    (7, 380, 8, 460, 10, 500),
]
charges = [settlement(*row) for row in rows]
assert charges == [
    (2800, 300, -260, 2840), (2040, 320, 90, 2450),
    (2800, 800, 700, 4300), (2660, 460, 1000, 4120),
]
assert [sum(col) for col in zip(*charges)] == [10300, 1880, 1530, 13710]


def plan_cost(plan):
    return sum(
        settlement(h, k, q, p_da, y, p_rt)[-1]
        for q, (h, k, _, p_da, y, p_rt) in zip(plan, rows)
    )


actuals = [row[4] for row in rows]
assert plan_cost(actuals) == 13360
assert plan_cost([8, 9, 10, 10]) == 13660
assert plan_cost([8, 8, 11, 9]) == 13330
print("Four-hour settlement:", sum(c[-1] for c in charges))
print("Oracle/forecast A/forecast B:", 13360, 13660, 13330)

# Observed NYISO prices, synthetic electricity quantities (USD).
for da, rt, expected in [("36.95", "38.56", "408.06"),
                         ("47.18", "42.54", "514.34")]:
    da, rt, expected = map(Decimal, (da, rt, expected))
    assert 10 * da + rt == expected


def tail_mean(costs, weights, alpha):
    """Weighted average of the worst (1-alpha) mass; fractional tails included."""
    if not (len(costs) == len(weights) and 0 < alpha < 1
            and all(w >= 0 for w in weights) and isclose(sum(weights), 1.0)):
        raise ValueError("Invalid costs, probabilities or alpha")
    remaining, total = 1 - alpha, 0.0
    for cost, weight in sorted(zip(costs, weights), reverse=True):
        take = min(weight, remaining)
        total += take * cost
        remaining -= take
        if remaining <= 1e-12:
            break
    return total / (1 - alpha)


weights = (0.55, 0.35, 0.10)
states = [(9, 200), (10, 450), (11, 1000)]
risk_results = []
for q in (9, 10, 11):
    costs = [settlement(8, 350, q, 400, y, p)[-1] for y, p in states]
    mean = sum(w * c for w, c in zip(weights, costs))
    tail = tail_mean(costs, weights, 0.95)
    risk_results.append((q, mean, tail))
    print("Risk: Q=%d, mean=%.2f, CVaR95=%.2f" % (q, mean, tail))
for got, expected in zip(risk_results, [(9, 3557.5, 5200),
                                         (10, 3590.0, 4600),
                                         (11, 3622.5, 4000)]):
    assert all(isclose(a, b) for a, b in zip(got, expected))
assert isclose(tail_mean([3200, 3650, 5200], weights, 0.80), 4425)
assert min(risk_results, key=lambda r: r[1])[0] == 9
assert min(risk_results, key=lambda r: r[1] + 0.1 * r[2])[0] == 11


def mill_options(start_cost, min_up=1):
    demand, prices = [0, 40, 0, 40], [360, 480, 160, 230]
    for schedule in product((0, 1), repeat=4):
        inv, prev, starts, feasible = 0, 0, 0, True
        for t, on in enumerate(schedule):
            inv += 40 * on - demand[t]
            if not 0 <= inv <= 80:
                feasible = False
            if on > prev:
                starts += 1
                if t + min_up > 4 or not all(schedule[t:t + min_up]):
                    feasible = False
            prev = on
        if feasible and inv == 0:
            bill = 2 * sum(on * p for on, p in zip(schedule, prices))
            yield bill + starts * start_cost, schedule


assert min(mill_options(80)) == (1200, (1, 0, 1, 0))
assert min(mill_options(80, min_up=2)) == (1360, (0, 1, 1, 0))
assert min(mill_options(250)) == (1530, (0, 1, 1, 0))
assert isclose(0.81 * (450 - 50) - 180, 144)
print("Mill with start cost 80:", min(mill_options(80)))


def latest_asof(records, cutoff):
    # One forecast key, each row = (available_at, version, value).
    eligible = [row for row in records if row[0] <= cutoff]
    return max(eligible, key=lambda row: (row[0], row[1])) if eligible else None


parse = datetime.fromisoformat
cutoff = parse("2027-01-10T09:30:00+08:00")
early = (parse("2027-01-10T07:10:00+08:00"), 1, 32.0)
late = (parse("2027-01-10T09:35:00+08:00"), 2, 36.0)
mutated_late = (late[0], late[1], 99.0)
assert latest_asof([early, late], cutoff) == early
assert latest_asof([early, mutated_late], cutoff) == early
assert latest_asof([late], cutoff) is None
assert latest_asof([early, late], parse("2027-01-10T09:40:00+08:00")) == late
print("All checks passed.")
