# SmartTrader Setup Guide

## What is SmartTrader?

SmartTrader is an **autonomous trading terminal** that scans the Solana blockchain in real-time and executes trades based on your custom strategy. It:

- **Scans** SOL trending tokens every 1 second
- **Evaluates** each token against your trading conditions (KOL count, smart money activity, volume, price momentum)
- **Signals** when conditions are met
- **Executes** buys in ~0.3s with automatic take-profit and stop-loss
- **Monitors** positions 24/7 with no manual intervention
- **Logs** all trades with P&L analysis

Think of it as having a professional trader watching the market 24/7 and executing your exact strategy automatically.

## Quick Start (5 minutes)

### Step 1: Install Dependencies
```bash
# Install Node.js packages
npm install

# Install GMGN CLI globally (required for market data & trading)
npm install -g gmgn-cli

# Verify installation
gmgn-cli --version
```

### Step 2: Configure Trading Bot
```bash
npm run setup
```

This will prompt you for:
- **GMGN API Key** - Get from [gmgn.ai/ai](https://gmgn.ai/ai) (enable swap capability)
- **Wallet Address** - Your Solana wallet public key
- **Trading Parameters** - KOL count, smart money thresholds, buy amount, profit targets

### Step 3: Start Trading
```bash
npm start
```

The bot will initialize, verify GMGN CLI setup, and begin scanning the market.

## What Happens Next?

Once running, SmartTrader:

1. **Scans trending tokens** from GMGN every 1 second
2. **Evaluates** each token:
   - ✅ Does it have enough KOL holders?
   - ✅ Is smart money buying?
   - ✅ Is price moving up?
   - ✅ Is there sufficient volume?
3. **When all conditions match**:
   - 📤 Shows the signal details
   - 💹 Calculates opportunity score
   - 🛒 Executes buy order
   - 🎯 Sets take-profit automatically
   - 🛡️ Sets stop-loss automatically
4. **Monitors position** continuously:
   - Takes profit when target hit
   - Cuts loss if stop-loss triggered
5. **Logs results** for analysis

## Strategy Parameters Explained

**In `.env` file, customize these:**

### Market Scanning Conditions
```env
KOL_MIN_COUNT=2              # Min KOL holders to buy (Key Opinion Leaders)
SMART_MONEY_MIN_COUNT=2      # Min smart money wallets holding token
PRICE_CHANGE_MIN_PERCENT=5   # Min 5-minute price movement to signal
MIN_VOLUME=1000              # Min $1000 daily volume
```

### Position Sizing
```env
DEFAULT_BUY_AMOUNT=0.1       # Buy 0.1 SOL per signal (adjustable)
```

### Risk Management
```env
TAKE_PROFIT_PERCENT=50       # Sell when token up 50% (adjust per risk)
STOP_LOSS_PERCENT=20         # Cut losses at -20% (prevent big losses)
```

### Execution Settings
```env
SCAN_INTERVAL_MS=1000        # Check for signals every 1 second
POSITION_CHECK_INTERVAL_MS=5000  # Monitor positions every 5 seconds
```

## Strategy Examples

### Conservative (Safer, Slower)
```env
KOL_MIN_COUNT=1
SMART_MONEY_MIN_COUNT=1
PRICE_CHANGE_MIN_PERCENT=3
DEFAULT_BUY_AMOUNT=0.05
TAKE_PROFIT_PERCENT=30
STOP_LOSS_PERCENT=25
```

### Balanced (Default)
```env
KOL_MIN_COUNT=2
SMART_MONEY_MIN_COUNT=2
PRICE_CHANGE_MIN_PERCENT=5
DEFAULT_BUY_AMOUNT=0.1
TAKE_PROFIT_PERCENT=50
STOP_LOSS_PERCENT=20
```

### Aggressive (Higher Risk/Reward)
```env
KOL_MIN_COUNT=3
SMART_MONEY_MIN_COUNT=3
PRICE_CHANGE_MIN_PERCENT=10
DEFAULT_BUY_AMOUNT=0.5
TAKE_PROFIT_PERCENT=100
STOP_LOSS_PERCENT=15
```

## Monitoring Performance

### View Live Dashboard
```bash
npm run dashboard
```

Shows:
- Total P&L (profit/loss)
- Win rate %
- Best and worst trades
- Recent trade history

### Export Trade History
```bash
npm run dashboard:export
```

Creates `trades-export.csv` with all trades for analysis in Excel/Google Sheets.

## Understanding the Output

When running, you'll see:

```
📊 Evaluating CORD:
   KOL: 3/2 ✓ ✅        (3 KOLs, need 2 - PASS)
   Smart Money: 2/2 ✓ ✅  (2 smart money wallets - PASS)
   5m Change: 12.50%/5%  ✅  (12.5% up, need 5% - PASS)
   Volume: $5.2K/$1K     ✅  (volume good)
   Direction: 📈         ✅  (price going up)

🔔 Found 1 potential trade signal(s)
📊 Trading Signal Detected:
   Token: CORD (Ax7...UU)
   KOL Count: 3
   Smart Money Count: 2
   5m Change: 12.50%
   Volume: $5200.00
   Score: 82.5/100
   
🛒 Executing trade: Buy 0.1 SOL of CORD
✅ Buy executed in 0.28s
   Entry Price: $0.12345678
   Tx: 4Qj...
   
📊 Position Details:
   Entry: $0.12345678
   TP: $0.18518517 (+50%)
   SL: $0.09876542 (-20%)
   Tokens: 810.83

✅ Take-profit order set at $0.18518517
✅ Stop-loss order set at $0.09876542
```

## Performance Report (Every 5 Minutes)

```
============================================================
📊 SmartTrader Performance Report
============================================================
⏱️  Uptime: 2h 45m
📈 Total Scans: 16,500
🎯 Signals Found: 47
💹 Trades Executed: 23

📊 Portfolio Summary:
   Open Positions: 3/8
   Total P&L: $342.50
   Open Value: $45.20
   Win Rate: 65.22%
   Wins/Losses: 15/8

📋 Recent Trades:
   ✅ BONK: +87.50% (15m)
   ❌ COPE: -18.22% (3m)
   ✅ SAMO: +45.00% (42m)
============================================================
```

## Important Settings

### Network Selection
```env
NETWORK=mainnet-beta    # Use this for real money
NETWORK=devnet          # Use this for testing (no real $$$)
```

**🚨 Recommendation**: Start on devnet first to test strategy before real money.

### Max Concurrent Trades
```env
MAX_CONCURRENT_TRADES=5     # Max 5 open positions at once
```

This prevents overleveraging. Adjust based on your risk tolerance.

### Update Frequency
```env
SCAN_INTERVAL_MS=1000           # 1 scan per second (balance: speed vs API calls)
POSITION_CHECK_INTERVAL_MS=5000 # Monitor positions every 5 seconds
REPORT_INTERVAL_MS=300000       # Print report every 5 minutes
```

## Troubleshooting

### Issue: "GMGN_API_KEY not set"
**Fix**: Run `npm run setup` and enter your API key from [gmgn.ai/ai](https://gmgn.ai/ai)

### Issue: "WALLET_ADDRESS not set"
**Fix**: Run `npm run setup` and enter your Solana wallet address

### Issue: "No signals found"
**Reasons & fixes**:
- Adjust thresholds: lower `KOL_MIN_COUNT`, `SMART_MONEY_MIN_COUNT`, `PRICE_CHANGE_MIN_PERCENT`
- Run during active market hours (not overnight)
- Check `MIN_VOLUME` isn't too high

### Issue: "Trades not executing"
**Checks**:
- Verify wallet has SOL for gas fees
- Check network setting (mainnet-beta vs devnet)
- Verify slippage is reasonable (1-3%)
- Review `logs/trades.log` for errors

### Issue: "High slippage/failed swaps"
**Fixes**:
- Increase slippage tolerance: `SLIPPAGE_PERCENT=2.0` or `3.0`
- Reduce buy amount per trade
- Increase `PRIORITY_FEE_LAMPORTS` for faster execution

## File Structure

```
smart-trader/
├── src/
│   ├── index.js              # Main bot engine
│   ├── gmgn-client.js        # GMGN API wrapper
│   ├── market-scanner.js     # Trend detection & signal generation
│   └── trading-engine.js     # Trade execution & position management
├── scripts/
│   ├── setup.js              # Initial configuration wizard
│   └── dashboard.js          # Performance analytics
├── config/
│   └── trading-config.json   # Strategy presets
├── logs/
│   └── trades.log            # Trade history (JSON lines)
├── .env                      # Your private configuration
├── .env.example              # Template
├── package.json
└── README.md
```

## Security Tips

1. **Private key safety**: Never share your `.env` file
2. **Start small**: Test with 0.01-0.1 SOL trades first
3. **Monitor actively**: Check dashboard daily during first week
4. **Gradual scale**: Increase buy amounts only after profitable week
5. **Backup logs**: Copy `logs/trades.log` regularly

## GMGN Skills Integration

SmartTrader uses official **GMGN skills** via the `gmgn-cli` for:

### Available Skills

| Skill | Purpose | Usage |
|-------|---------|-------|
| **gmgn-market** | Real-time trending tokens, price charts, new launches | Market scanning, signal detection |
| **gmgn-swap** | Buy/sell tokens, multi-wallet trading, limit orders | Trade execution, position management |
| **gmgn-portfolio** | Wallet holdings, P&L, trading stats, dev tokens | Portfolio tracking, analytics |
| **gmgn-track** | Smart money & KOL activity, whale tracking | Smart money signals, alpha detection |

### How Skills Work

1. **Market Scanning**: Uses `gmgn-market` to fetch trending SOL tokens every 1-second
   - `market trending` - Get top tokens by volume/movement
   - `market kline` - Fetch price history for analysis
   - `market trenches` - Find newly launched tokens
   - `market signal` - Real-time smart money activity

2. **Trade Execution**: Uses `gmgn-swap` to execute buys/sells
   - Auto-slippage calculation
   - Anti-MEV protection
   - Take-profit and stop-loss automation

3. **Position Tracking**: Uses `gmgn-portfolio` to monitor holdings
   - Real-time P&L calculation
   - Trading statistics
   - Win rate and performance metrics

4. **Smart Money Signals**: Uses `gmgn-track` to follow whales
   - Track KOL trading activity
   - Monitor smart money buys/sells
   - Detect cluster signals (multiple wallets same direction)

### Skill Documentation

Full API docs available at:
- [GMGN Skills GitHub](https://github.com/GMGNAI/gmgn-skills)
- [Individual Skill References](https://github.com/GMGNAI/gmgn-skills/tree/main/skills)

### Troubleshooting GMGN CLI

**Issue**: `gmgn-cli: command not found`
```bash
# Install globally
npm install -g gmgn-cli
# Or update if already installed
npm update -g gmgn-cli
```

**Issue**: `GMGN_API_KEY not configured`
```bash
# Create config directory
mkdir -p ~/.config/gmgn

# Add your API key
echo 'GMGN_API_KEY=your_key_here' > ~/.config/gmgn/.env

# Verify
gmgn-cli portfolio info
```

**Issue**: IPv6 network error
```bash
# Check if using IPv6
ifconfig | grep inet6

# Disable IPv6 or switch to IPv4 connection
# (GMGN CLI only works over IPv4)
```

## Next Steps

1. ✅ Run `npm install` - Install dependencies
2. ✅ Run `npm run setup` - Configure your strategy
3. ✅ Run `npm start` - Start the bot
4. ✅ Run `npm run dashboard` - Monitor performance
5. 💰 Earn passive income 24/7

---

**Questions?** Check:
- [GMGN Docs](https://gmgn.ai/docs)
- [Solana Docs](https://docs.solana.com)
- [SPL Token Spec](https://spl.solana.com)

**Good luck trading!** 🚀
