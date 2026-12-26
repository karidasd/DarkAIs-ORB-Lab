# DarkAIs-ORB-Lab — Open-Source ORB Bot & Prop Firm Monte Carlo Simulator

> **Why Manual Day Trading Fails — Rule-Based Opening Range Breakout (ORB), Fixed 1R Risk, Prop Firm Survival & Multi-Strategy Diversification (100% Free & Open-Source)**  
> **Author:** [Dimitris Karydas (DarkAIs)](https://www.linkedin.com/in/dimitris-karydas-04638362/) • [Portfolio](https://karidasd.github.io/)

[![Live Lab](https://img.shields.io/badge/Live%20Simulator-GitHub%20Pages-10b981?style=flat-square)](https://karidasd.github.io/DarkAIs-ORB-Lab/)
[![Languages](https://img.shields.io/badge/UI-EN%20%26%20%CE%95%CE%9B-38bdf8?style=flat-square)](https://karidasd.github.io/DarkAIs-ORB-Lab/)
[![License](https://img.shields.io/badge/License-MIT-fbbf24?style=flat-square)](LICENSE)
[![YouTube](https://img.shields.io/badge/YouTube-DarkAIs_Labs-FF0000?style=flat-square&logo=youtube&logoColor=white)](https://www.youtube.com/@DarkAIsLabs)
[![X](https://img.shields.io/badge/X-@darkaislabs-000000?style=flat-square&logo=x&logoColor=white)](https://x.com/darkaislabs)
[![Instagram](https://img.shields.io/badge/Instagram-@darkaislabs-E4405F?style=flat-square&logo=instagram&logoColor=white)](https://www.instagram.com/darkaislabs/)

![DarkAIs-ORB-Lab](docs/orb-hero.jpg)

---

## Automated Bot Walkthrough Video (AI Voiceover + Subtitles)

[![Watch Full HD Bot Video with AI Voiceover](docs/demo-preview.gif)](https://karidasd.github.io/DarkAIs-ORB-Lab/video.html)

▶ **[Watch Full HD Video with Sound](https://karidasd.github.io/DarkAIs-ORB-Lab/video.html)** *(Generated 100% automatically via `video/generate_video.py` — Playwright + `edge-tts` + FFmpeg)*

---

## Core Thesis: Manual Day Trading Is Dead — Systematic Trading Lives & Reigns

- **Emotions kill accounts:** Stop blaming the market — your own psychology is blowing your account. FOMO, greed, moving stop-losses, and revenge trading after a `-1R` hit annihilate every manual plan you touch.
- **The 9-to-5 trap:** You cannot beat institutional execution while sneaking glances at charts at work or sleeping through Asia, London, and New York opens. Humans tire and flinch — bots execute **24/5**.
- **1 chart vs. an army of 25 bots:** One person glued to one screen is prey for every choppy regime. An army of **10–25+ uncorrelated bots** strikes across markets, sessions, and timeframes simultaneously — crushing drawdowns when a single strategy bleeds.
- **Zero-BS reality check:** Losing months are inevitable — anyone flexing *"zero red months"* is lying to sell you a course. AI made writing code trivial; the real war is surviving **10 years of brutal market regime shifts** without overfitting.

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
