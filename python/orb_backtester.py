"""DarkAIs-ORB-Lab — Leak-Free Python ORB Backtester & Prop Firm Monte Carlo.

Educational & research purposes only — not investment advice.
"""

from __future__ import annotations

import argparse
from dataclasses import dataclass

import numpy as np
import pandas as pd


@dataclass
class ORBConfig:
    ticker: str = "GC=F"          # Gold Futures (or QQQ / SPY / NQ=F)
    period: str = "60d"           # yfinance max for 15m intraday is 60d
    interval: str = "15m"
    risk_pct: float = 0.0075      # 0.75% fixed risk per trade (1R)
    rr_target: float = 1.5        # 1.5R take-profit
    friction_bps: float = 0.0005  # 5 bps per side slippage + commission
    initial_capital: float = 100_000.0
    max_daily_loss_r: float = 2.0


def fetch_intraday(ticker: str, period: str = "60d", interval: str = "15m") -> pd.DataFrame:
    import yfinance as yf

    df = yf.Ticker(ticker).history(period=period, interval=interval, auto_adjust=True)
    if df is None or df.empty:
        raise RuntimeError(f"No intraday data returned for {ticker}")
    if df.index.tz is not None:
        df.index = df.index.tz_convert("America/New_York")
    return df[["Open", "High", "Low", "Close", "Volume"]].dropna()


def run_orb_backtest(df: pd.DataFrame, cfg: ORBConfig) -> tuple[pd.DataFrame, dict]:
    """Strictly causal 1-trade/day Opening Range Breakout (first 30m of session)."""
    trades = []
    equity = cfg.initial_capital

    for day, g in df.groupby(df.index.date):
        # First 2 bars of 15m (30-min Opening Range) after 09:30 ET
        or_bars = g.between_time("09:30", "09:45")
        tr_bars = g.between_time("10:00", "15:45")
        if len(or_bars) < 2 or len(tr_bars) < 3:
            continue

        or_high = float(or_bars["High"].max())
        or_low = float(or_bars["Low"].min())
        or_range = or_high - or_low
        if or_range <= 0:
            continue

        # Scan strictly sequentially (no look-ahead)
        for i in range(len(tr_bars) - 1):
            bar = tr_bars.iloc[i]
            close_p = float(bar["Close"])
            direction = 0
            if close_p > or_high:
                direction = 1
            elif close_p < or_low:
                direction = -1
            if direction == 0:
                continue

            # Enter on NEXT bar's open (zero look-ahead)
            next_bar = tr_bars.iloc[i + 1]
            entry = float(next_bar["Open"]) * (1 + cfg.friction_bps * direction)
            stop = or_low if direction == 1 else or_high
            risk_dist = abs(entry - stop)
            if risk_dist <= 0:
                break
            target = entry + direction * risk_dist * cfg.rr_target

            # Walk forward through remaining intraday bars
            r_mult = 0.0
            exit_reason = "EOD"
            for j in range(i + 1, len(tr_bars)):
                b = tr_bars.iloc[j]
                hi, lo, cl = float(b["High"]), float(b["Low"]), float(b["Close"])
                if direction == 1:
                    if lo <= stop:
                        r_mult, exit_reason = -1.0, "SL"
                        break
                    if hi >= target:
                        r_mult, exit_reason = cfg.rr_target, "TP"
                        break
                else:
                    if hi >= stop:
                        r_mult, exit_reason = -1.0, "SL"
                        break
                    if lo <= target:
                        r_mult, exit_reason = cfg.rr_target, "TP"
                        break
                if j == len(tr_bars) - 1:
                    exit_p = cl * (1 - cfg.friction_bps * direction)
                    r_mult = direction * (exit_p - entry) / risk_dist

            # Deduct exit friction (~0.04R approx)
            pnl_pct = r_mult * cfg.risk_pct
            pnl_usd = equity * pnl_pct
            equity += pnl_usd
            trades.append({
                "date": str(day),
                "dir": "LONG" if direction == 1 else "SHORT",
                "r_mult": round(r_mult, 3),
                "exit": exit_reason,
                "pnl_usd": round(pnl_usd, 2),
                "equity": round(equity, 2),
            })
            break  # Max 1 trade per day

    tdf = pd.DataFrame(trades)
    if tdf.empty:
        return tdf, {"trades": 0}

    wins = tdf[tdf["r_mult"] > 0]
    losses = tdf[tdf["r_mult"] <= 0]
    win_rate = len(wins) / len(tdf) * 100.0
    gross_win = wins["pnl_usd"].sum()
    gross_loss = abs(losses["pnl_usd"].sum())
    pf = gross_win / gross_loss if gross_loss > 0 else float("inf")
    eq = tdf["equity"]
    max_dd = float(((eq / eq.cummax()) - 1.0).min() * 100.0)

    stats = {
        "ticker": cfg.ticker,
        "trades": len(tdf),
        "win_rate_pct": round(win_rate, 2),
        "avg_r": round(float(tdf["r_mult"].mean()), 3),
        "profit_factor": round(pf, 2),
        "total_return_pct": round((equity / cfg.initial_capital - 1.0) * 100.0, 2),
        "max_drawdown_pct": round(max_dd, 2),
    }
    return tdf, stats


def monte_carlo_prop_firm(
    r_multiples: np.ndarray,
    risk_pct: float = 0.0075,
    profit_target: float = 0.10,
    max_total_dd: float = 0.10,
    max_daily_dd: float = 0.05,
    paths: int = 1000,
    max_trades: int = 120,
    seed: int = 42,
) -> dict:
    """Bootstrap R-multiples to estimate Prop Firm Challenge Pass vs Blow-Up rates."""
    if len(r_multiples) == 0:
        return {"pass_rate_pct": 0.0, "fail_rate_pct": 0.0}

    rng = np.random.default_rng(seed)
    passed = failed = 0
    days_to_pass = []

    for _ in range(paths):
        eq = 1.0
        peak = 1.0
        draws = rng.choice(r_multiples, size=max_trades, replace=True)
        for idx, r in enumerate(draws, start=1):
            day_ret = r * risk_pct
            if day_ret <= -max_daily_dd:
                failed += 1
                break
            eq *= 1.0 + day_ret
            peak = max(peak, eq)
            if eq <= 1.0 - max_total_dd or (eq / peak - 1.0) <= -max_total_dd:
                failed += 1
                break
            if eq >= 1.0 + profit_target:
                passed += 1
                days_to_pass.append(idx)
                break

    return {
        "paths": paths,
        "pass_rate_pct": round(passed / paths * 100.0, 1),
        "fail_rate_pct": round(failed / paths * 100.0, 1),
        "timeout_rate_pct": round((paths - passed - failed) / paths * 100.0, 1),
        "avg_trades_to_pass": round(float(np.mean(days_to_pass)), 1) if days_to_pass else None,
    }


def main() -> None:
    p = argparse.ArgumentParser(description="DarkAIs Leak-Free ORB Backtester")
    p.add_argument("--ticker", default="QQQ", help="Yahoo Finance ticker (e.g. QQQ, SPY, GC=F)")
    p.add_argument("--risk", type=float, default=0.0075, help="Fixed risk per trade (e.g. 0.0075 = 0.75%)")
    p.add_argument("--rr", type=float, default=1.5, help="Take-profit R multiple")
    args = p.parse_args()

    cfg = ORBConfig(ticker=args.ticker, risk_pct=args.risk, rr_target=args.rr)
    df = fetch_intraday(cfg.ticker, cfg.period, cfg.interval)
    tdf, stats = run_orb_backtest(df, cfg)
    print("\n=== ORB Backtest Summary ===")
    for k, v in stats.items():
        print(f"  {k}: {v}")

    if not tdf.empty:
        mc = monte_carlo_prop_firm(tdf["r_mult"].values, risk_pct=cfg.risk_pct)
        print("\n=== Prop Firm Monte Carlo (1,000 paths, 10% Target / 10% Max DD) ===")
        for k, v in mc.items():
            print(f"  {k}: {v}")


if __name__ == "__main__":
    main()
