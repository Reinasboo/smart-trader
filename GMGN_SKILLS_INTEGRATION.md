# SmartTrader + GMGN Skills Integration

This document explains how SmartTrader leverages **GMGN official skills** to build a professional-grade autonomous trading terminal.

## Available GMGN Skills

### 1. `gmgn-market` - Market Intelligence
**Purpose**: Discover and analyze trending tokens

**What SmartTrader Uses**:
```
market trending      → Fetch top 50 trending SOL tokens every 1 second
market kline         → Get 5m/1h candlestick data for price analysis
market trenches      → Find newly launched tokens with smart money filters
market signal        → Real-time smart money activity alerts
```

**SmartTrader Integration**:
- Runs `market trending` continuously to scan the market
- Evaluates each token using KOL count, smart money presence, volume, price momentum
- Uses `market signal` to detect smart money buying activity
- Filters for safety using rug_ratio and honeypot detection

**Example Usage**:
```javascript
// In market-scanner.js
const trendingTokens = await gmgnSkills.getTrendingTokens('1h', 50);
const klineData = await gmgnSkills.getTokenKline(tokenMint, '5m');
const smartMoneyActivity = await gmgnSkills.getSmartMoneyActivity(tokenMint);
```

---

### 2. `gmgn-swap` - Trade Execution
**Purpose**: Execute buy/sell orders with advanced options

**What SmartTrader Uses**:
```
swap                 → Execute token buys/sells with slippage protection
order quote          → Get estimated output before committing
order strategy create → Set up take-profit/stop-loss automation
```

**SmartTrader Integration**:
- Executes buys when all strategy conditions are met
- Uses auto-slippage for volatile tokens
- Enables anti-MEV protection to prevent sandwich attacks
- Automatically sets take-profit and stop-loss orders
- Polls order status until confirmation

**Example Usage**:
```javascript
// In trading-engine.js
const quote = await gmgnSkills.getQuote({
  from: walletAddress,
  inputToken: solAddress,
  outputToken: tokenMint,
  amount: 0.1
});

const tradeResult = await gmgnSkills.executeTrade({
  from: walletAddress,
  inputToken: solAddress,
  outputToken: tokenMint,
  amount: 0.1,
  slippage: 0.01,
  takeProfitPercent: 50,
  stopLossPercent: 20
});
```

---

### 3. `gmgn-portfolio` - Position Tracking
**Purpose**: Monitor holdings and performance

**What SmartTrader Uses**:
```
portfolio holdings   → Get current token positions with P&L
portfolio stats      → Calculate win rate, total P&L over periods
portfolio activity   → View complete trading history
```

**SmartTrader Integration**:
- Tracks all open positions and their profit/loss
- Calculates real-time portfolio value
- Monitors when positions hit take-profit/stop-loss levels
- Generates performance reports every 5 minutes
- Calculates win rate and trading statistics

**Example Usage**:
```javascript
// In trading-engine.js (monitoring)
const holdings = await gmgnSkills.getWalletHoldings(walletAddress);
const stats = await gmgnSkills.getWalletStats(walletAddress, '7d');

// holdings shows: cost, current price, unrealized P&L
// stats shows: total P&L, win rate, buy/sell count
```

---

### 4. `gmgn-track` - Smart Money Signals
**Purpose**: Track whale and KOL activity for alpha signals

**What SmartTrader Uses**:
```
track smartmoney    → Get real-time smart money wallet trades
track kol           → Monitor KOL (influencer) buying/selling activity
```

**SmartTrader Integration**:
- Optional: Can track smart money independently (advanced feature)
- Detects when multiple smart money wallets buy the same token (cluster signal)
- Identifies conviction levels (full position opens vs partial adds)
- Uses as confirmation signal alongside market trends

**Example Usage**:
```javascript
// Optional smart money tracking
const smartMoneyTrades = await gmgnSkills.trackSmartMoney(50);
const kolTrades = await gmgnSkills.trackKOLs(50);

// Detect cluster signals
// If 3+ smart money wallets buy TOKEN_X within 30 min → high conviction
```

---

## Integration Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    SmartTrader Main Loop                     │
└────────────┬────────────────────────────────────────────────┘
             │
             ├─ Market Scanning (1s interval)
             │  └─ gmgn-market skill
             │     • trending → Get trending tokens
             │     • kline → Analyze price momentum
             │     • signal → Detect smart money activity
             │
             ├─ Strategy Evaluation
             │  • Evaluate against conditions (KOL, SM, volume, price)
             │  • Calculate opportunity score
             │
             ├─ Trade Execution (on signal)
             │  └─ gmgn-swap skill
             │     • quote → Get estimated output
             │     • swap → Execute buy order
             │     • order strategy → Set TP/SL
             │
             └─ Position Monitoring (5s interval)
                └─ gmgn-portfolio skill
                   • holdings → Track current positions
                   • activity → View trade history
                   • stats → Generate performance reports
```

---

## Configuration Reference

### `.env` Example
```env
GMGN_API_KEY=sk_live_...                    # From gmgn.ai/ai
GMGN_PRIVATE_KEY="-----BEGIN PRIVATE KEY..."  # For swap execution
WALLET_ADDRESS=YourSolanaPublicKey          # Your trading wallet

# Strategy
KOL_MIN_COUNT=2
SMART_MONEY_MIN_COUNT=2
PRICE_CHANGE_MIN_PERCENT=5
MIN_VOLUME=1000

# Execution
DEFAULT_BUY_AMOUNT=0.1
SLIPPAGE_PERCENT=1.0
ANTI_MEV_ENABLED=true

# Monitoring
SCAN_INTERVAL_MS=1000
POSITION_CHECK_INTERVAL_MS=5000
REPORT_INTERVAL_MS=300000
```

---

## Command Reference

### Market Intelligence Commands
```bash
# Get trending tokens
gmgn-cli market trending --chain sol --interval 1h --limit 50

# Get price history
gmgn-cli market kline --chain sol --address <token_mint> --resolution 5m

# Find new tokens with smart money
gmgn-cli market trenches --chain sol --type new_creation --filter-preset smart-money

# Get smart money signals
gmgn-cli market signal --chain sol --signal-type 12 --limit 50
```

### Trade Execution Commands
```bash
# Get swap quote (no execution)
gmgn-cli order quote --chain sol --from <wallet> --input-token <sol> --output-token <token> --amount 100000000

# Execute swap
gmgn-cli swap --chain sol --from <wallet> --input-token <sol> --output-token <token> --amount 100000000 --slippage 0.01 --anti-mev

# Set take-profit order
gmgn-cli order strategy create --chain sol --from <wallet> --base-token <token> --quote-token <sol> --order-type limit_order --sub-order-type take_profit --check-price 0.002 --amount-in 1000000

# Set stop-loss order
gmgn-cli order strategy create --chain sol --from <wallet> --base-token <token> --quote-token <sol> --order-type limit_order --sub-order-type stop_loss --check-price 0.0005 --amount-in-percent 100
```

### Portfolio Tracking Commands
```bash
# Get wallet holdings
gmgn-cli portfolio holdings --chain sol --wallet <wallet_address>

# Get trading stats (7 days)
gmgn-cli portfolio stats --chain sol --wallet <wallet_address> --period 7d

# Get trading history
gmgn-cli portfolio activity --chain sol --wallet <wallet_address> --type buy --type sell
```

### Smart Money Tracking Commands
```bash
# Get smart money trades
gmgn-cli track smartmoney --chain sol --limit 50

# Get KOL trades
gmgn-cli track kol --chain sol --limit 50

# Follow your tracked wallets
gmgn-cli track follow-wallet --chain sol
```

---

## Rate Limits & Performance

### GMGN API Rate Limits (Leaky Bucket)
| Command | Weight | Sustained Rate |
|---------|--------|-----------------|
| market trending | 1 | 10 req/sec |
| market kline | 2 | 5 req/sec |
| market trenches | 3 | 3.3 req/sec |
| market signal | 3 | 3.3 req/sec |
| swap | 5 | 2 req/sec |
| portfolio stats | 3 | 3.3 req/sec |
| track smartmoney | 1 | 10 req/sec |

**SmartTrader handles this automatically** with rate-limiting and request queuing.

---

## Troubleshooting

### Skills Not Working

**Error**: `gmgn-cli: command not found`
```bash
npm install -g gmgn-cli
```

**Error**: `GMGN_API_KEY not configured`
```bash
mkdir -p ~/.config/gmgn
echo 'GMGN_API_KEY=your_key' > ~/.config/gmgn/.env
chmod 600 ~/.config/gmgn/.env
```

**Error**: `429 RATE_LIMIT_EXCEEDED`
- SmartTrader automatically queues requests
- If persistent, reduce `SCAN_INTERVAL_MS` or `--limit` parameters

**Error**: IPv6 network issue
```bash
# Disable IPv6 on your network interface
# GMGN CLI only works over IPv4
```

---

## Advanced Features (Optional)

### 1. Smart Money Clustering
Detect when multiple smart money wallets trade the same token:

```javascript
// Track when 3+ smart money wallets buy TOKEN_X within 30 min
// → High conviction signal → Execute trade with larger position
```

### 2. Multi-Wallet Trading
Execute same trade across multiple wallets simultaneously:

```bash
gmgn-cli multi-swap --chain sol --accounts <addr1>,<addr2> \
  --input-token <sol> --output-token <token> \
  --input-amount '{"<addr1>":"100000000","<addr2>":"200000000"}'
```

### 3. Dev Token Tracking
Monitor when a dev launches new tokens:

```bash
gmgn-cli portfolio created-tokens --chain sol --wallet <dev_wallet>
```

---

## Next Steps

1. ✅ Run `npm install && npm install -g gmgn-cli`
2. ✅ Get GMGN API key from gmgn.ai/ai
3. ✅ Run `npm run setup`
4. ✅ Run `npm start` to begin trading
5. ✅ Monitor with `npm run dashboard`

**Official GMGN Resources**:
- [GMGN Main Site](https://gmgn.ai)
- [Skills GitHub](https://github.com/GMGNAI/gmgn-skills)
- [API Docs](https://gmgn.ai/docs)

**Happy trading!** 🚀
