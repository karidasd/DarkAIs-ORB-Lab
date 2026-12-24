"""Demonstrate why a diversified multi-strategy portfolio cuts drawdowns vs 1 strategy."""

from __future__ import annotations

import numpy as np
import pandas as pd


def simulate_portfolio_diversification(n_days: int = 252, seed: int = 2026) -> pd.DataFrame:
    """Compare 1 Gold ORB strategy vs a 10-strategy uncorrelated portfolio."""
    rng = np.random.default_rng(seed)
    # 10 synthetic strategy daily return streams with low pairwise correlation (~0.10)
    common = rng.normal(0.0002, 0.003, size=n_days)
    strats = {}
    for i in range(1, 11):
        idio = rng.normal(0.00045, 0.0095, size=n_days)
        strats[f"Strategy_{i:02d}"] = 0.25 * common + idio

    df = pd.DataFrame(strats)
    single = df["Strategy_01"]
    portfolio = df.mean(axis=1)

    def metrics(s: pd.Series) -> dict:
        eq = (1.0 + s).cumprod()
        dd = float(((eq / eq.cummax()) - 1.0).min() * 100.0)
        ann_ret = float(((1.0 + s.mean()) ** 252 - 1.0) * 100.0)
        ann_vol = float(s.std() * np.sqrt(252) * 100.0)
        sharpe = (ann_ret / 100.0) / (ann_vol / 100.0) if ann_vol > 0 else 0.0
        return {"ann_ret_pct": round(ann_ret, 2), "ann_vol_pct": round(ann_vol, 2), "sharpe": round(sharpe, 2), "max_dd_pct": round(dd, 2)}

    print("Single Strategy (e.g. Gold ORB only):", metrics(single))
    print("10-Strategy Diversified Portfolio:   ", metrics(portfolio))
    return df


if __name__ == "__main__":
    simulate_portfolio_diversification()
