# SmartTrader: Advanced Setup Checklist

## Pre-Launch Checklist (15 minutes)

### Step 1: Get API Key (2 min)
- [ ] Visit https://gmgn.ai/ai
- [ ] Sign up or log in
- [ ] Create API key
- [ ] Copy key (save somewhere safe)

### Step 2: Get Wallet Address (1 min)
- [ ] Open your Solana wallet (Phantom, Solflare, etc)
- [ ] Copy public address
- [ ] Have small amount of SOL ready (0.1-0.5 to start)

### Step 3: Install & Setup (5 min)
```bash
# Navigate to project
cd "c:\Users\Admin\smart trader"

# Install dependencies
npm install

# Run setup wizard
npm run setup
```

### Step 4: Choose Your Strategy (2 min)
When prompted, select:
- **Option 1**: Small Portfolio Scalper (RECOMMENDED for < 1 SOL)
- **Option 2**: Small Portfolio Aggressive (for experienced traders)
- **Option 3**: Small Portfolio Conservative (if risk-averse)
- **Option 4**: Smart Money Follower (for high-conviction only)
- **Option 5**: Custom (advanced)

### Step 5: Verify Configuration (3 min)
```bash
# View your .env file
cat .env

# Check for:
# ✅ GMGN_API_KEY is set
# ✅ WALLET_ADDRESS is set
# ✅ STRATEGY matches your choice
# ✅ Network is correct (mainnet-beta for real, devnet for testing)
```

### Step 6: Start Trading (1 min)
```bash
# Launch the bot
npm start

# You should see:
# 🚀 SmartTrader Enhanced - Initializing...
# ✅ Configuration validated
# 📋 Strategy Configuration:
# 🎯 Starting advanced market scanner...
```

---

## First Day Checklist

### During First Hour
- [ ] Let bot run for 10 minutes
- [ ] Check console for any errors
- [ ] Verify signals are appearing
- [ ] Check if any trades executed

### During First Day
- [ ] Check performance dashboard
```bash
npm run dashboard
```
- [ ] Verify portfolio summary shows correct totals
- [ ] Note any issues in trading

### Before Sleep
- [ ] Bot will keep running 24/7
- [ ] Check `logs/trades.log` file exists
- [ ] All good? Let it run overnight

---

## Monitoring Checklist (Daily)

### Morning
```bash
# Check overnight performance
npm run dashboard

# Note:
# - [ ] Total P&L (should be positive trend)
# - [ ] Win rate (should be 50%+)
# - [ ] Any big losses?
```

### Midday
- [ ] Quick visual check: Console still running?
- [ ] Any errors appearing?
- [ ] Trading seems normal?

### Evening
- [ ] Review trades from day
- [ ] Any patterns in winners/losers?
- [ ] Anything need tweaking?

---

## Weekly Optimization

### After Day 3
- [ ] Analyze trading stats
```bash
npm run dashboard:export
# Opens trades-export.csv
```
- [ ] Check which tier wins most (scalp/swing/position)
- [ ] Check worst performing token types

### After Day 7
- [ ] Calculate actual win rate
- [ ] Compare to expected (60%+ for Scalper)
- [ ] If underperforming:
  - Increase entry thresholds
  - Reduce position sizes 20%
  - Switch to Conservative strategy
- [ ] If outperforming:
  - Increase position sizes 20%
  - Lower entry thresholds slightly
  - Consider adding more capital

### After Week 2
- [ ] Enough data to adjust parameters
- [ ] Update KOL/SmartMoney minimums if needed
- [ ] Consider switching tiers if one consistently loses
- [ ] Document what's working

---

## Troubleshooting

### "No signals found"
- [ ] Lower PRICE_CHANGE_MIN_PERCENT (3 → 2)
- [ ] Lower MIN_VOLUME (500 → 250)
- [ ] Run during active market hours (not dead time)
- [ ] Check API key is valid

### "Trades failing"
- [ ] Check wallet has enough SOL
- [ ] Verify slippage is reasonable (1.5-2.5%)
- [ ] Check network is correct
- [ ] Increase PRIORITY_FEE_LAMPORTS

### "Low win rate"
- [ ] Increase KOL_MIN_COUNT
- [ ] Increase SMART_MONEY_MIN_COUNT
- [ ] Increase MIN_VOLUME
- [ ] Switch to Conservative strategy

### "Losing more than expected"
- [ ] Stop-loss too low? Increase it
- [ ] Entry conditions too loose? Tighten them
- [ ] Market conditions bad? Reduce trade size
- [ ] Pause trading temporarily if drawdown > 20%

---

## Performance Targets (Adjust Expectations)

### Week 1: Learning Phase
- Expected P&L: ±5% (may lose money)
- Win Rate: 40-50% (finding strategy rhythm)
- Goal: Understand your strategy, identify issues

### Week 2-4: Optimization Phase
- Expected P&L: +10-20% (month 1)
- Win Rate: 55-65% (normal operating)
- Goal: Refine parameters, increase confidence

### Month 2+: Scaling Phase
- Expected P&L: +20-50% (monthly)
- Win Rate: 60%+ (consistent)
- Goal: Scale capital, higher position sizes

*(Note: These are optimistic; many traders see 10% monthly)*

---

## Safety Checks

### Security
- [ ] API key is in .env (NOT committed to git)
- [ ] .env file is NOT shared with anyone
- [ ] Private key NOT in .env (using public wallet only)
- [ ] Backup .env file somewhere safe

### Risk Management
- [ ] Starting with small amounts (<1 SOL)
- [ ] Max drawdown limit set (-25% in config)
- [ ] Emergency stop at -50%
- [ ] Not trading with rent money

### Operational
- [ ] Terminal window stays open
- [ ] Bot runs 24/7 without manual intervention
- [ ] Logs are saved for audit trail
- [ ] Dashboard checked daily

---

## When to Pause Trading

Stop and review if:
- [ ] Drawdown > 25% of starting capital
- [ ] Win rate < 40% for 100+ trades
- [ ] Same error repeating
- [ ] Feeling anxious about the bot
- [ ] Market conditions extremely volatile

**Action when paused:**
```bash
# Stop the bot (Ctrl+C)
# Review trades
npm run dashboard

# Analyze issues:
# - Entry conditions too loose?
# - Stop-loss too low?
# - Market conditions bad?
# - Need strategy switch?

# Make changes and restart
npm run setup      # Optional: change strategy
npm start
```

---

## Commands Reference

```bash
# Setup & Start
npm run setup              # Configure bot
npm start                  # Launch enhanced bot
npm start-legacy           # Launch original bot (backup)

# Monitor & Analyze
npm run dashboard          # View performance summary
npm run dashboard:export   # Export all trades to CSV
npm run help               # Show help

# Development
npm run dev                # Run with debug output
```

---

## Support Resources

- **Strategy Guide**: `SMALL_PORTFOLIO_STRATEGY.md`
- **Strategy Selection**: `STRATEGY_SELECTION.md`
- **General Setup**: `SETUP_GUIDE.md`
- **Main Readme**: `README.md`
- **Trade Logs**: `logs/trades.log` (JSON lines format)
- **Configuration**: `.env` (your settings)

---

## Next Steps

1. ✅ **Complete pre-launch checklist above**
2. ✅ **Run setup wizard**: `npm run setup`
3. ✅ **Start bot**: `npm start`
4. ✅ **Monitor first day**: Check console
5. ✅ **Review after 3 days**: `npm run dashboard`
6. ✅ **Optimize after 1 week**: Adjust parameters
7. ✅ **Scale month 2+**: Increase capital slowly

---

## Quick Command to Get Running

```bash
# All-in-one (assumes you have GMGN key ready)
cd "c:\Users\Admin\smart trader"
npm install
npm run setup
npm start
```

**Then just wait.** The bot will trade 24/7. ✅

---

**Good luck! 🚀**

For real-time help: Check `logs/trades.log` for all execution details.
