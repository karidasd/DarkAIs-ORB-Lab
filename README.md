# DarkAIs-ORB-Lab — Open-Source ORB Bot & Prop Firm Monte Carlo Simulator

> **Why Manual Day Trading Fails — Rule-Based Opening Range Breakout (ORB), Fixed 1R Risk, Prop Firm Survival & Multi-Strategy Diversification (100% Free & Open-Source)**  
> **Author:** [Dimitris Karydas (DarkAIs)](https://www.linkedin.com/in/dimitris-karydas-04638362/) • [Portfolio](https://karidasd.github.io/)

[![Live Lab](https://img.shields.io/badge/Live%20Simulator-GitHub%20Pages-10b981?style=flat-square)](https://karidasd.github.io/DarkAIs-ORB-Lab/)
[![Languages](https://img.shields.io/badge/UI-EN%20%26%20%CE%95%CE%9B-38bdf8?style=flat-square)](https://karidasd.github.io/DarkAIs-ORB-Lab/)
[![License](https://img.shields.io/badge/License-MIT-fbbf24?style=flat-square)](LICENSE)

![DarkAIs-ORB-Lab](docs/orb-hero.jpg)

---

## Core Thesis: Manual Day Trading Is Dead — Systematic Trading Lives & Reigns

- **Emotions break rules:** FOMO, greed, moving stops, and revenge trading destroy manual accounts.
- **Time & 9-to-5 conflict:** Humans cannot focus on Asia, London, and New York market opens while working or sleeping.
- **Diversification edge:** One person watches 1 strategy; bots run 10–25+ uncorrelated strategies simultaneously, slashing drawdowns during choppy months.
- **Reality check:** Losing months are completely normal (anyone claiming zero losing months is lying). With AI, writing code is easy — **10-year robustness across market regimes without overfitting** is the real challenge.

---

## What Is Included (Zero Paid Bundles)

1. **Interactive Web Simulator (`docs/` — GitHub Pages, €0/month):**
   - **ORB Bot Simulator:** Gold (`XAUUSD`), Nasdaq (`MNQ`), S&P 500 (`MES`) across Asia / London / New York sessions with fixed `1R` risk, `R:R` target, daily kill-switch, slippage, equity curve & **Monthly Returns Heatmap** (showing realistic losing months!).
   - **1,000-Path Prop Firm Monte Carlo:** FTMO / Apex / Funded presets — estimates Pass Rate, Blow-Up Rate & Avg Trades to Pass.
   - **1 vs. 25 Strategies Mixer:** Visualizes why uncorrelated multi-strategy portfolios dramatically reduce Max Drawdown and boost Sharpe compared to a single strategy.
   - **Live Code Exporter:** Generates synced **TradingView Pine Script v5**, **Python**, and **NinjaTrader 8 (C#)** code with 1 click.
2. **Standalone Code Templates:**
   - [`pine/darkais_orb_v5.pine`](pine/darkais_orb_v5.pine) — Non-repainting (`barstate.isconfirmed`) TradingView Pine Script v5 strategy with session windows, fixed `1R` sizing & daily kill-switch.
   - [`python/orb_backtester.py`](python/orb_backtester.py) — Leak-free Python intraday ORB backtester (`yfinance` + slippage/friction + 1,000-path Prop Firm Monte Carlo).
   - [`python/multi_strategy_portfolio.py`](python/multi_strategy_portfolio.py) — Single strategy vs. 10-strategy diversification demo.
   - [`ninjascript/DarkAIsORBStrategy.cs`](ninjascript/DarkAIsORBStrategy.cs) — Clean NinjaTrader 8 C# template (`Calculate.OnBarClose`).

---

## Quickstart (Python)

```bash
pip install -r requirements.txt
python python/orb_backtester.py --ticker QQQ --risk 0.0075 --rr 1.5
python python/multi_strategy_portfolio.py
```

## Disclaimer
**Educational & research purposes only.** Nothing in this repository constitutes investment, financial, or trading advice. Past performance or simulated results do not guarantee future returns.
