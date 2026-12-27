"""Small, independent settlement examples. All currency values are synthetic CNY."""

import json
import sqlite3
from pathlib import Path

import numpy as np
from scipy.optimize import linprog


def bill(q):
    return np.array(
        [8 * 350 + (q - 8) * 400 + (y - q) * r for y, r in [(9, 200), (10, 450), (11, 1000)]]
    )


def tail(c, p, alpha=0.8):
    remaining = 1 - alpha
    value = 0.0
    for x, w in sorted(zip(c, p, strict=True), reverse=True):
        take = min(remaining, w)
        value += x * take
        remaining -= take
    return value / (1 - alpha)


def buyer(p, continuous, lam=0.105):
    # LP variables: q, threshold, 3 excess terms.
    p = np.asarray(p, float)
    if p.shape != (3,) or (p < 0).any() or not np.isclose(p.sum(), 1):
        raise ValueError("probabilities")
    slope = bill(1) - bill(0)

    def value(q):
        c = bill(q)
        return float(c @ p + lam * tail(c, p))

    grid = np.linspace(9, 11, 201) if continuous else [9, 10, 11]
    q = min(grid, key=value)
    if continuous:
        res = linprog(
            np.r_[slope @ p, lam, lam * p / 0.2],
            np.column_stack([slope, -np.ones(3), -np.eye(3)]),
            -bill(0),
            bounds=[(9, 11), (None, None)] + [(0, None)] * 3,
        )
        assert res.success and abs(value(q) - (res.fun + bill(0) @ p)) < 1e-6
        q = float(res.x[0])
    return dict(
        q=q,
        cost=bill(q).tolist(),
        mean=float(p @ bill(q)),
        tail=float(tail(bill(q), p)),
        objective=value(q),
    )


def seller(start):
    # Uniform price 420; the low bid clears its full 6 MW in the evening.
    return dict(
        quantity=6, price=420, revenue=2520, variable=1560, start=start, net=2520 - 1560 - start
    )


def dispatch_case(suggested):
    def feasible(x):
        stock = 0
        for on, d in zip(x, [0, 40, 0, 40], strict=True):
            stock += 40 * on - d
            if on not in [0, 1] or not 0 <= stock <= 80:
                return False
        return stock == 0

    valid = feasible(suggested)
    used = suggested if valid else [1, 0, 1, 0]
    assert feasible(used)
    starts = sum(a > b for a, b in zip(used, [0, *used[:-1]], strict=True))
    return dict(
        status="approved" if valid else "fallback",
        plan=used,
        cost=2 * sum(x * y for x, y in zip(used, [360, 480, 160, 230], strict=True)) + starts * 80,
    )


def two_hour():
    # H=8 at 350 each hour. Fixed output; 2 MWh shift from evening to noon.
    def cost(y, q, rt):
        return sum(
            2800 + (v - 8) * a + (u - v) * b
            for u, v, a, b in zip(y, q, [300, 500], rt, strict=True)
        )

    old = [8, 10]
    new = [10, 8]
    return {
        str(rt): [cost(old, old, rt), cost(new, old, rt), cost(new, new, rt)]
        for rt in ([250, 700], [600, 200])
    }


def exam(slot):
    if slot not in (12, 18):
        raise ValueError("slot")
    total = 80.0
    for h in range(24):
        base = (7 if h < 7 else 9 if h < 17 else 10) + 2 * (h == slot)
        q = base + 0.2 * max(0, h % 6 - 2)
        y = base + (h % 3 - 1) * 0.5
        a = 220 if h < 7 else 320 if h < 17 else 500
        b = a + (250 if h == 18 else 30 if h % 2 else -40)
        contract = 6 if h < 7 else 8
        assert q <= 13
        total += contract * 350 + (q - contract) * a + (y - q) * b
    return total


def audit():
    # Synthetic timestamps are integer minutes in the local business clock.
    db = sqlite3.connect(":memory:")
    db.executescript("""
 CREATE TABLE request(id PRIMARY KEY,gate,rule);
 CREATE TABLE snapshot(id PRIMARY KEY,version,available);
 CREATE TABLE forecast(id PRIMARY KEY,model,load);
 CREATE TABLE strategy(id PRIMARY KEY,proposed,approved,submitted,cleared,reason);
 CREATE TABLE actual(id,revision,available,y,rt,PRIMARY KEY(id,revision));
 INSERT INTO request VALUES(1,570,'demo-v1');
 INSERT INTO snapshot VALUES(1,1,430);
 INSERT INTO forecast VALUES(1,'seasonal',11);
 INSERT INTO strategy VALUES(1,11,10,10,9,'approval then partial clearing');
 INSERT INTO actual VALUES(1,1,3500,10,700),(1,2,4200,11,700);
 """)

    def replay(asof):
        return db.execute(
            """
  SELECT snapshot.version,model,load,proposed,approved,submitted,cleared,actual.revision,
         2800+(cleared-8)*400+(y-cleared)*rt
  FROM request JOIN snapshot USING(id) JOIN forecast USING(id)
  JOIN strategy USING(id) JOIN actual USING(id)
  WHERE snapshot.available<=gate AND actual.available<=?
  ORDER BY actual.revision DESC LIMIT 1""",
            (asof,),
        ).fetchone()

    values = [replay(3600), replay(4300)]
    db.close()
    assert [v[-1] for v in values] == [3900, 4600]
    return values


if __name__ == "__main__":
    x = json.loads(Path(__file__).with_name("examples.json").read_text())["risk"]
    for mode in (False, True):
        result = buyer(x["prob"], mode)
        assert abs(result["objective"] - x["continuous" if mode else "discrete"]) < 1e-7
        print(result)
    print("neutral", buyer(x["prob"], False, 0))
    print("seller", seller(1200), "dispatch", dispatch_case([0, 0, 1, 1]))
    print("two hours", two_hour(), "replay", audit(), "exam", [exam(i) for i in (12, 18)])
