/* DarkAIs-ORB-Lab — Interactive ORB, Prop Firm Monte Carlo & Multi-Strategy App */

let curLang = localStorage.getItem('orb_lang') || 'en';
let orbSeed = 20261224;
let mixSeed = 90911;
let curCodeKind = 'pine';
let orbChart = null;
let propChart = null;
let mixChart = null;

function mulberry32(a) {
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randNorm(rng) {
  let u = 0, v = 0;
  while (u === 0) u = rng();
  while (v === 0) v = rng();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

function switchView(name) {
  document.querySelectorAll('.view').forEach((el) => el.classList.remove('active'));
  document.querySelectorAll('.nav-tab').forEach((el) => el.classList.toggle('active', el.dataset.view === name));
  document.getElementById(`view-${name}`)?.classList.add('active');
  if (name === 'prop') runPropMC();
  if (name === 'mixer') runMixer();
  if (name === 'code') renderCode();
}

function toggleTheme() {
  const isLight = document.body.classList.toggle('light');
  localStorage.setItem('orb_theme', isLight ? 'light' : 'dark');
  document.getElementById('theme-btn').textContent = isLight ? '🌙' : '☀️';
}

function setLang(lang) {
  curLang = lang;
  localStorage.setItem('orb_lang', lang);
  document.body.classList.toggle('el', lang === 'el');
  document.documentElement.lang = lang;
  document.getElementById('btn-en').classList.toggle('active', lang === 'en');
  document.getElementById('btn-el').classList.toggle('active', lang === 'el');
  runORB();
}

function getORBParams() {
  return {
    market: document.getElementById('orb-market').value,
    session: document.getElementById('orb-session').value,
    risk: Number(document.getElementById('orb-risk').value),
    rr: Number(document.getElementById('orb-rr').value),
    wr: Number(document.getElementById('orb-wr').value) / 100.0,
    ks: Number(document.getElementById('orb-ks').value),
    fric: Number(document.getElementById('orb-fric').value),
  };
}

/* ---------- 1. ORB Simulator ---------- */
function reseedORB() {
  orbSeed = Math.floor(Math.random() * 1e9);
  runORB();
}

function runORB() {
  const p = getORBParams();
  document.getElementById('lbl-risk').textContent = `${p.risk.toFixed(2)}%`;
  document.getElementById('lbl-rr').textContent = `${p.rr.toFixed(1)}R`;
  document.getElementById('lbl-wr').textContent = `${Math.round(p.wr * 100)}%`;
  document.getElementById('lbl-ks').textContent = `${p.ks.toFixed(1)}R`;
  document.getElementById('lbl-fric').textContent = `${p.fric.toFixed(2)}R`;

  const rng = mulberry32(orbSeed);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const daysPerMonth = 21;
  let eq = 100000;
  let peak = eq;
  let maxDD = 0;
  let wins = 0, trades = 0, grossWin = 0, grossLoss = 0, sumR = 0;
  const eqCurve = [eq];
  const labels = ['Start'];
  const monthlyRets = [];
  const dailyRets = [];
  const tradeLog = [];

  for (let m = 0; m < 12; m++) {
    const mStart = eq;
    // Regime drift makes some months naturally choppy/negative (realistic!)
    const regimeShift = (rng() - 0.5) * 0.14;
    const effWR = Math.max(0.18, Math.min(0.75, p.wr + regimeShift));
    for (let d = 1; d <= daysPerMonth; d++) {
      // ~75% of days trigger an ORB breakout
      if (rng() > 0.75) {
        dailyRets.push(0);
        continue;
      }
      trades++;
      const isWin = rng() < effWR;
      const dir = rng() < 0.52 ? 'LONG' : 'SHORT';
      let r = isWin ? p.rr - p.fric : -1.0 - p.fric;
      r = Math.max(-p.ks, r);
      sumR += r;
      const pct = r * (p.risk / 100.0);
      const pnl = eq * pct;
      eq += pnl;
      dailyRets.push(pct);
      if (pnl > 0) { wins++; grossWin += pnl; } else { grossLoss += Math.abs(pnl); }
      peak = Math.max(peak, eq);
      maxDD = Math.min(maxDD, (eq / peak - 1.0) * 100.0);
      eqCurve.push(Math.round(eq));
      labels.push(`${months[m]} ${d}`);
      tradeLog.push({ id: trades, day: `${months[m]} ${d}`, dir, exit: isWin ? 'TP' : 'SL', r, pnl, eq });
    }
    monthlyRets.push({ name: months[m], pct: ((eq / mStart) - 1.0) * 100.0 });
  }

  const totalRet = ((eq / 100000) - 1.0) * 100.0;
  const pf = grossLoss > 0 ? grossWin / grossLoss : 0;
  const expR = trades > 0 ? sumR / trades : 0;
  const meanD = dailyRets.reduce((a, b) => a + b, 0) / Math.max(1, dailyRets.length);
  const stdD = Math.sqrt(dailyRets.reduce((a, b) => a + (b - meanD) ** 2, 0) / Math.max(1, dailyRets.length));
  const sharpe = stdD > 0 ? (meanD * 252) / (stdD * Math.sqrt(252)) : 0;

  const isEl = curLang === 'el';
  document.getElementById('orb-kpis').innerHTML = `
    <div class="card"><div class="kpi-label">${isEl ? 'Απόδοση 1 Έτους' : '1Y Net Return'}</div><div class="kpi-val ${totalRet >= 0 ? 'up' : 'dn'}">${totalRet >= 0 ? '+' : ''}${totalRet.toFixed(1)}%</div><div class="kpi-sub">$${Math.round(eq).toLocaleString()}</div></div>
    <div class="card"><div class="kpi-label">Profit Factor</div><div class="kpi-val ${pf >= 1.2 ? 'up' : 'gold'}">${pf.toFixed(2)}</div><div class="kpi-sub">Exp: ${expR >= 0 ? '+' : ''}${expR.toFixed(2)}R · ${trades} trades</div></div>
    <div class="card"><div class="kpi-label">Max Drawdown</div><div class="kpi-val dn">${maxDD.toFixed(1)}%</div><div class="kpi-sub">Win rate: ${trades ? (wins / trades * 100).toFixed(1) : 0}%</div></div>
    <div class="card"><div class="kpi-label">Sharpe Ratio</div><div class="kpi-val">${sharpe.toFixed(2)}</div><div class="kpi-sub">${p.market} · ${p.session}</div></div>
  `;

  const lossCount = monthlyRets.filter((x) => x.pct < 0).length;
  document.getElementById('orb-loss-months').textContent = isEl ? `${lossCount} / 12 ζημιογόνοι μήνες` : `${lossCount} / 12 losing months`;
  document.getElementById('orb-months').innerHTML = monthlyRets.map((m) => {
    const bg = m.pct >= 0
      ? `rgba(16, 185, 129, ${(0.25 + Math.min(0.65, Math.abs(m.pct) / 14)).toFixed(2)})`
      : `rgba(239, 68, 68, ${(0.25 + Math.min(0.65, Math.abs(m.pct) / 12)).toFixed(2)})`;
    return `<div class="m-cell" style="background:${bg};"><small>${m.name}</small><strong>${m.pct >= 0 ? '+' : ''}${m.pct.toFixed(1)}%</strong></div>`;
  }).join('');

  const logEl = document.getElementById('orb-log');
  if (logEl) {
    logEl.innerHTML = tradeLog.slice(-12).reverse().map((t) => `
      <tr>
        <td>#${t.id}</td>
        <td>${t.day}</td>
        <td><strong class="${t.dir === 'LONG' ? 'up' : 'dn'}">${t.dir}</strong></td>
        <td>${t.exit}</td>
        <td><span class="badge-r ${t.r >= 0 ? 'badge-win' : 'badge-loss'}">${t.r >= 0 ? '+' : ''}${t.r.toFixed(2)}R</span></td>
        <td class="${t.pnl >= 0 ? 'up' : 'dn'}">${t.pnl >= 0 ? '+' : ''}$${Math.round(t.pnl).toLocaleString()}</td>
        <td>$${Math.round(t.eq).toLocaleString()}</td>
      </tr>
    `).join('');
  }

  if (orbChart) orbChart.destroy();
  const ctx = document.getElementById('orb-chart').getContext('2d');
  orbChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label: `${p.market} ${p.session} ORB`,
        data: eqCurve,
        borderColor: totalRet >= 0 ? '#10b981' : '#ef4444',
        backgroundColor: totalRet >= 0 ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.12)',
        fill: true, tension: 0.2, pointRadius: 0, borderWidth: 2,
      }],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { ticks: { color: '#94a3b8', maxTicksLimit: 8 }, grid: { display: false } },
        y: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(148,163,184,0.12)' } },
      },
    },
  });

  if (document.getElementById('view-code').classList.contains('active')) renderCode();
}

/* ---------- 2. Prop Firm Monte Carlo (1,000 paths) ---------- */
function applyPropPreset() {
  const v = document.getElementById('prop-preset').value;
  if (v === 'ftmo') { document.getElementById('prop-target').value = 10; document.getElementById('prop-mdd').value = 10; }
  if (v === 'apex') { document.getElementById('prop-target').value = 6; document.getElementById('prop-mdd').value = 6; }
  if (v === 'funded') { document.getElementById('prop-target').value = 8; document.getElementById('prop-mdd').value = 8; }
  runPropMC();
}

function runPropMC() {
  const p = getORBParams();
  const target = Number(document.getElementById('prop-target').value) / 100.0;
  const maxDD = Number(document.getElementById('prop-mdd').value) / 100.0;
  const risk = Number(document.getElementById('prop-risk').value) / 100.0;
  document.getElementById('lbl-pt').textContent = `${Math.round(target * 100)}%`;
  document.getElementById('lbl-mdd').textContent = `${Math.round(maxDD * 100)}%`;
  document.getElementById('lbl-prisk').textContent = `${(risk * 100).toFixed(2)}%`;

  const expR = p.wr * (p.rr - p.fric) - (1 - p.wr) * (1 + p.fric);
  document.getElementById('lbl-pexp').textContent = `${expR >= 0 ? '+' : ''}${expR.toFixed(2)}R / trade`;

  const paths = 1000;
  const maxTrades = 120;
  const rng = mulberry32(Math.floor(Math.random() * 1e9));
  let passed = 0, failed = 0, passDaysSum = 0;
  const sampleDatasets = [];

  for (let s = 0; s < paths; s++) {
    let eq = 100;
    let peak = 100;
    let status = 'timeout';
    const curve = [100];
    for (let t = 1; t <= maxTrades; t++) {
      const r = rng() < p.wr ? p.rr - p.fric : -1.0 - p.fric;
      eq *= 1 + r * risk;
      peak = Math.max(peak, eq);
      if (s < 30) curve.push(Number(eq.toFixed(2)));
      if (eq <= 100 * (1 - maxDD) || (eq / peak - 1) <= -maxDD) {
        status = 'fail';
        failed++;
        break;
      }
      if (eq >= 100 * (1 + target)) {
        status = 'pass';
        passed++;
        passDaysSum += t;
        break;
      }
    }
    if (s < 30) {
      sampleDatasets.push({
        data: curve,
        borderColor: status === 'pass' ? 'rgba(16,185,129,0.55)' : (status === 'fail' ? 'rgba(239,68,68,0.45)' : 'rgba(148,163,184,0.35)'),
        borderWidth: 1.2, pointRadius: 0, fill: false, tension: 0.15,
      });
    }
  }

  const passPct = (passed / paths * 100).toFixed(1);
  const failPct = (failed / paths * 100).toFixed(1);
  const avgTrades = passed ? (passDaysSum / passed).toFixed(1) : '—';
  const isEl = curLang === 'el';

  document.getElementById('prop-kpis').innerHTML = `
    <div class="card"><div class="kpi-label">${isEl ? 'Πιθανότητα Επιτυχίας' : 'Pass Rate'}</div><div class="kpi-val up">${passPct}%</div><div class="kpi-sub">${passed} / 1,000 paths</div></div>
    <div class="card"><div class="kpi-label">${isEl ? 'Πιθανότητα Αποτυχίας' : 'Blow-Up Rate'}</div><div class="kpi-val dn">${failPct}%</div><div class="kpi-sub">${failed} / 1,000 paths</div></div>
    <div class="card"><div class="kpi-label">${isEl ? 'Μέσα Trades για Pass' : 'Avg Trades to Pass'}</div><div class="kpi-val">${avgTrades}</div><div class="kpi-sub">Max window: ${maxTrades}</div></div>
    <div class="card"><div class="kpi-label">${isEl ? 'Εκκρεμή (Timeout)' : 'Timeout (Active)'}</div><div class="kpi-val gold">${((paths - passed - failed) / paths * 100).toFixed(1)}%</div><div class="kpi-sub">Neither target nor DD hit</div></div>
  `;

  if (propChart) propChart.destroy();
  const ctx = document.getElementById('prop-chart').getContext('2d');
  propChart = new Chart(ctx, {
    type: 'line',
    data: { labels: Array.from({ length: maxTrades + 1 }, (_, i) => i), datasets: sampleDatasets },
    options: {
      responsive: true, maintainAspectRatio: false, animation: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { ticks: { color: '#94a3b8', maxTicksLimit: 10 }, grid: { display: false }, title: { display: true, text: 'Trades', color: '#94a3b8' } },
        y: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(148,163,184,0.12)' } },
      },
    },
  });
}

/* ---------- 3. 1 vs 25 Strategies Mixer ---------- */
function reseedMixer() {
  mixSeed = Math.floor(Math.random() * 1e9);
  runMixer();
}

function runMixer() {
  const n = Number(document.getElementById('mix-n').value);
  const corr = Number(document.getElementById('mix-corr').value);
  document.getElementById('lbl-nbots').textContent = n;
  document.getElementById('lbl-corr').textContent = corr.toFixed(2);

  const rng = mulberry32(mixSeed);
  const days = 252;
  const commonWeight = Math.sqrt(corr);
  const idioWeight = Math.sqrt(Math.max(0, 1 - corr));
  const dailyMean = 0.00075;
  const dailyStd = 0.0095;

  let eqSingle = 100, peakS = 100, ddS = 0;
  let eqPort = 100, peakP = 100, ddP = 0;
  const curveS = [100], curveP = [100];
  const retsS = [], retsP = [];

  for (let d = 0; d < days; d++) {
    const zCommon = randNorm(rng);
    let portRet = 0;
    for (let k = 0; k < n; k++) {
      const r = dailyMean + dailyStd * (commonWeight * zCommon + idioWeight * randNorm(rng));
      if (k === 0) {
        retsS.push(r);
        eqSingle *= 1 + r;
        peakS = Math.max(peakS, eqSingle);
        ddS = Math.min(ddS, (eqSingle / peakS - 1) * 100);
      }
      portRet += r / n;
    }
    retsP.push(portRet);
    eqPort *= 1 + portRet;
    peakP = Math.max(peakP, eqPort);
    ddP = Math.min(ddP, (eqPort / peakP - 1) * 100);
    curveS.push(Number(eqSingle.toFixed(2)));
    curveP.push(Number(eqPort.toFixed(2)));
  }

  const sharpeOf = (arr) => {
    const m = arr.reduce((a, b) => a + b, 0) / arr.length;
    const s = Math.sqrt(arr.reduce((a, b) => a + (b - m) ** 2, 0) / arr.length);
    return s > 0 ? (m * 252) / (s * Math.sqrt(252)) : 0;
  };

  document.getElementById('mix-compare').innerHTML = `
    <div class="compare-stat"><span>1 Bot Return / Max DD</span><span><strong>${(eqSingle - 100).toFixed(1)}%</strong> / <strong class="dn">${ddS.toFixed(1)}%</strong></span></div>
    <div class="compare-stat"><span>1 Bot Sharpe</span><strong>${sharpeOf(retsS).toFixed(2)}</strong></div>
    <div class="compare-stat"><span>${n}-Bot Return / Max DD</span><span><strong class="up">${(eqPort - 100).toFixed(1)}%</strong> / <strong class="gold">${ddP.toFixed(1)}%</strong></span></div>
    <div class="compare-stat"><span>${n}-Bot Sharpe</span><strong class="up">${sharpeOf(retsP).toFixed(2)}</strong></div>
  `;

  if (mixChart) mixChart.destroy();
  const ctx = document.getElementById('mix-chart').getContext('2d');
  mixChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels: Array.from({ length: days + 1 }, (_, i) => `D${i}`),
      datasets: [
        { label: `${n}-Strategy Diversified Portfolio`, data: curveP, borderColor: '#10b981', backgroundColor: 'rgba(16,185,129,0.12)', fill: true, pointRadius: 0, borderWidth: 2.3, tension: 0.2 },
        { label: 'Single Strategy (e.g. Gold ORB only)', data: curveS, borderColor: '#fbbf24', borderDash: [5, 4], fill: false, pointRadius: 0, borderWidth: 1.7, tension: 0.2 },
      ],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { labels: { color: '#94a3b8' } } },
      scales: {
        x: { ticks: { color: '#94a3b8', maxTicksLimit: 10 }, grid: { display: false } },
        y: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(148,163,184,0.12)' } },
      },
    },
  });
}

/* ---------- 4. Live Code Exporter ---------- */
function selectCode(kind, btn) {
  curCodeKind = kind;
  document.querySelectorAll('.code-tab').forEach((b) => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  renderCode();
}

function buildCode() {
  const p = getORBParams();
  const sessStr = p.session === 'ASIA' ? '2000-2030' : (p.session === 'LONDON' ? '0300-0330' : '0930-1000');
  const trStr = p.session === 'ASIA' ? '2030-0100' : (p.session === 'LONDON' ? '0330-0830' : '1000-1545');
  const yfSym = p.market === 'XAUUSD' ? 'GC=F' : (p.market === 'MNQ' ? 'QQQ' : 'SPY');

  if (curCodeKind === 'pine') {
    return `//@version=5
// DarkAIs-ORB-Lab — Non-Repainting ORB Strategy (${p.market} / ${p.session})
// Educational & research purposes only — not investment advice.
strategy("DarkAIs ORB (${p.market} ${p.session})", overlay=true, initial_capital=100000,
     commission_type=strategy.commission.percent, commission_value=0.02, slippage=1,
     calc_on_every_tick=false, process_orders_on_close=false)

riskPct       = input.float(${p.risk.toFixed(2)}, "Fixed Risk % (1R)", step=0.05)
rrTarget      = input.float(${p.rr.toFixed(1)},  "Take-Profit (R)", step=0.1)
maxDailyLossR = input.float(${p.ks.toFixed(1)},  "Daily Kill-Switch (R)", step=0.5)

inOR     = not na(time(timeframe.period, "${sessStr}:12345", "America/New_York"))
inTrade  = not na(time(timeframe.period, "${trStr}:12345", "America/New_York"))
newDay   = ta.change(time("D")) != 0

var float orHigh = na
var float orLow = na
var int dayTrades = 0
var float dayStartEq = strategy.equity
if newDay
    dayTrades := 0
    dayStartEq := strategy.equity
if inOR and not inOR[1]
    orHigh := high
    orLow := low
else if inOR
    orHigh := math.max(orHigh, high)
    orLow := math.min(orLow, low)

riskCash = strategy.equity * (riskPct / 100.0)
killHit  = (dayStartEq - strategy.equity) >= (riskCash * maxDailyLossR)
ready    = not inOR and inTrade and not na(orHigh) and orHigh > orLow and strategy.position_size == 0 and dayTrades < 1 and not killHit

if ready and barstate.isconfirmed and close > orHigh and close[1] <= orHigh
    dist = math.max(close - orLow, syminfo.mintick * 5)
    qty  = math.max(1, math.floor(riskCash / (dist * syminfo.pointvalue)))
    strategy.entry("ORB_Long", strategy.long, qty=qty)
    strategy.exit("ORB_Long_X", "ORB_Long", stop=orLow, limit=close + dist * rrTarget)
    dayTrades += 1

if ready and barstate.isconfirmed and close < orLow and close[1] >= orLow
    dist = math.max(orHigh - close, syminfo.mintick * 5)
    qty  = math.max(1, math.floor(riskCash / (dist * syminfo.pointvalue)))
    strategy.entry("ORB_Short", strategy.short, qty=qty)
    strategy.exit("ORB_Short_X", "ORB_Short", stop=orHigh, limit=close - dist * rrTarget)
    dayTrades += 1

if not inTrade and strategy.position_size != 0
    strategy.close_all(comment="Session Flatten")`;
  }

  if (curCodeKind === 'python') {
    return `# Run via: python python/orb_backtester.py --ticker ${yfSym} --risk ${(p.risk / 100).toFixed(4)} --rr ${p.rr.toFixed(1)}
from python.orb_backtester import ORBConfig, fetch_intraday, run_orb_backtest, monte_carlo_prop_firm

cfg = ORBConfig(
    ticker="${yfSym}",
    risk_pct=${(p.risk / 100).toFixed(4)},     # ${p.risk.toFixed(2)}% fixed 1R risk
    rr_target=${p.rr.toFixed(1)},            # ${p.rr.toFixed(1)}R take-profit
    max_daily_loss_r=${p.ks.toFixed(1)},      # ${p.ks.toFixed(1)}R daily kill-switch
)
df = fetch_intraday(cfg.ticker, period="60d", interval="15m")
trades, stats = run_orb_backtest(df, cfg)
print("Backtest:", stats)
print("Prop Firm 1,000-Path MC:", monte_carlo_prop_firm(trades["r_mult"].values, risk_pct=cfg.risk_pct))`;
  }

  return `// NinjaTrader 8 — DarkAIsORBStrategy (${p.market} / ${p.session})
// Full file: ninjascript/DarkAIsORBStrategy.cs
// Set default properties in OnStateChange():
Calculate        = Calculate.OnBarClose;  // Strictly non-repainting
RiskPercent      = ${p.risk.toFixed(2)};                 // Fixed 1R risk %
RewardToRisk     = ${p.rr.toFixed(1)};                  // Take-Profit R multiple
DailyKillSwitchR = ${p.ks.toFixed(1)};                  // Daily loss kill-switch (R)`;
}

function renderCode() {
  document.getElementById('code-view').textContent = buildCode();
}

function copyCode(btn) {
  navigator.clipboard?.writeText(buildCode());
  if (btn) {
    const orig = btn.textContent;
    btn.textContent = '✓ Copied!';
    setTimeout(() => { btn.textContent = orig; }, 1500);
  }
}

function downloadCode() {
  const ext = curCodeKind === 'pine' ? 'pine' : (curCodeKind === 'python' ? 'py' : 'cs');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([buildCode()], { type: 'text/plain' }));
  a.download = `darkais_orb.${ext}`;
  a.click();
}

/* Boot */
if (localStorage.getItem('orb_theme') === 'light') {
  document.body.classList.add('light');
  document.getElementById('theme-btn').textContent = '🌙';
}
document.body.classList.toggle('el', curLang === 'el');
document.getElementById('btn-en').classList.toggle('active', curLang === 'en');
document.getElementById('btn-el').classList.toggle('active', curLang === 'el');
runORB();
