// =============================================================================
// DarkAIs-ORB-Lab — NinjaTrader 8 Opening Range Breakout (ORB) Template
// Author: Dimitris Karydas (DarkAIs) | License: MIT
// Disclaimer: Educational & research purposes only — not investment advice.
// =============================================================================
#region Using declarations
using System;
using System.ComponentModel;
using System.ComponentModel.DataAnnotations;
using NinjaTrader.Cbi;
using NinjaTrader.NinjaScript;
using NinjaTrader.NinjaScript.Strategies;
#endregion

namespace NinjaTrader.NinjaScript.Strategies
{
    public class DarkAIsORBStrategy : Strategy
    {
        private double orHigh;
        private double orLow;
        private bool   orDefined;
        private int    tradesToday;
        private double dayStartEquity;

        [NinjaScriptProperty]
        [Range(0.1, 5.0)]
        [Display(Name = "Risk Per Trade (%)", Order = 1, GroupName = "Risk")]
        public double RiskPercent { get; set; }

        [NinjaScriptProperty]
        [Range(0.5, 5.0)]
        [Display(Name = "Reward-to-Risk (R)", Order = 2, GroupName = "Risk")]
        public double RewardToRisk { get; set; }

        [NinjaScriptProperty]
        [Range(0.5, 10.0)]
        [Display(Name = "Daily Kill-Switch (R)", Order = 3, GroupName = "Risk")]
        public double DailyKillSwitchR { get; set; }

        protected override void OnStateChange()
        {
            if (State == State.SetDefaults)
            {
                Name             = "DarkAIsORBStrategy";
                Calculate        = Calculate.OnBarClose; // Strictly non-repainting
                EntriesPerDirection = 1;
                IsExitOnSessionCloseStrategy = true;
                ExitOnSessionCloseSeconds = 60;
                RiskPercent      = 0.75;
                RewardToRisk     = 1.5;
                DailyKillSwitchR = 2.0;
            }
        }

        protected override void OnBarUpdate()
        {
            if (CurrentBar < 20) return;

            if (Bars.IsFirstBarOfSession)
            {
                orHigh         = double.MinValue;
                orLow          = double.MaxValue;
                orDefined      = false;
                tradesToday    = 0;
                dayStartEquity = Account.Get(AccountItem.CashValue, Currency.UsDollar);
            }

            int t = ToTime(Time[0]);

            // Opening Range Window: 09:30 - 10:00 (chart timezone)
            if (t >= 93000 && t <= 100000)
            {
                orHigh = Math.Max(orHigh, High[0]);
                orLow  = Math.Min(orLow, Low[0]);
                return;
            }
            if (t > 100000 && orHigh > orLow) orDefined = true;

            double eq       = Account.Get(AccountItem.CashValue, Currency.UsDollar);
            double riskCash = eq * (RiskPercent / 100.0);
            if ((dayStartEquity - eq) >= riskCash * DailyKillSwitchR) return; // Kill-Switch

            if (!orDefined || tradesToday >= 1 || Position.MarketPosition != MarketPosition.Flat) return;
            if (t > 153000) return;

            if (Close[0] > orHigh && Close[1] <= orHigh)
            {
                double stopDist = Math.Max(Close[0] - orLow, TickSize * 4);
                int qty = Math.Max(1, (int)Math.Floor(riskCash / (stopDist * Instrument.MasterInstrument.PointValue)));
                SetStopLoss("ORB_Long", CalculationMode.Price, orLow, false);
                SetProfitTarget("ORB_Long", CalculationMode.Price, Close[0] + stopDist * RewardToRisk);
                EnterLong(qty, "ORB_Long");
                tradesToday++;
            }
            else if (Close[0] < orLow && Close[1] >= orLow)
            {
                double stopDist = Math.Max(orHigh - Close[0], TickSize * 4);
                int qty = Math.Max(1, (int)Math.Floor(riskCash / (stopDist * Instrument.MasterInstrument.PointValue)));
                SetStopLoss("ORB_Short", CalculationMode.Price, orHigh, false);
                SetProfitTarget("ORB_Short", CalculationMode.Price, Close[0] - stopDist * RewardToRisk);
                EnterShort(qty, "ORB_Short");
                tradesToday++;
            }
        }
    }
}
