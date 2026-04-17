# Smart Trader - On-Chain Trading Terminal

An autonomous trading terminal that scans the Solana blockchain using GMGN API and executes trades based on your custom strategy.

## Features

- **Real-time Market Scanning**: Auto-scans chain based on conditions (smart money count, KOL count, price change, market cap, volume)
- **Lightning-Fast Execution**: Buys in ~0.3s, takes profit automatically
- **Customizable Strategy**: Define your own conditions (KOL count, smart money activity, volume, price movement)
- **No Manual Intervention**: Runs 24/7 with automatic signal detection and trade execution
- **Configurable Risk Management**: Stop-loss, take-profit, trailing take-profit

## Quick Start

### 1. Prerequisites

- Node.js 18+
- Git
- A Solana wallet with SOL (for testing on devnet first)
- A GMGN API key

### 2. Installation

```bash
npm install
cp .env.example .env
```

### 3. Get GMGN API Key

1. Visit [gmgn.ai/ai](https://gmgn.ai/ai)
2. Sign up or log in
3. Create an API key
4. Add it to `.env`:

```bash
echo GMGN_API_KEY=your_key_here >> .env
```

### 4. Configure Your Strategy

Edit `.env` with your trading parameters:

```env
# Smart Money + KOL Tracking Strategy
KOL_MIN_COUNT=2
SMART_MONEY_MIN_COUNT=2
PRICE_CHANGE_MIN_PERCENT=5
MIN_VOLUME=1000

# Position Sizing
DEFAULT_BUY_AMOUNT=0.1

# Risk Management
TAKE_PROFIT_PERCENT=50
STOP_LOSS_PERCENT=20
```

### 5. Install GMGN Skills (Optional - for extended features)

```bash
npm install -g gmgn-cli
npx skills add GMGNAI/gmgn-skills
```

### 6. Run the Terminal

```bash
npm start
```

## Project Structure

```
smart-trader/
├── src/
│   ├── index.js              # Main entry point
│   ├── gmgn-client.js        # GMGN API integration
│   ├── trading-engine.js     # Trade execution logic
│   ├── market-scanner.js     # Real-time market scanning
│   └── strategy-executor.js  # Strategy evaluation & execution
├── config/
│   └── trading-config.json   # Strategy configuration
├── logs/
│   └── trades.log            # Trade execution history
└── package.json
```

## How It Works

1. **Market Scanning** (1s intervals):
   - Scans SOL trending tokens from GMGN
   - Evaluates each token against your conditions
   - Filters by: KOL count, smart money count, price change, volume

2. **Signal Detection**:
   - Scans trending tokens from GMGN
   - Evaluates each token against your conditions
   - Filters by: KOL count, smart money count, price change, volume

3. **Trade Execution**:
   - Executes buy at optimal moment (0.3s execution)
   - Sets take-profit orders automatically
   - Monitors stop-loss continuously
   - Applies trailing take-profit if enabled

4. **Risk Management**:
   - Monitors position automatically
   - Takes profit at target
   - Cuts losses if stop-loss hit
   - No manual intervention needed

## Trading Strategy Examples

### Aggressive Growth
```
KOL_MIN_COUNT=3
SMART_MONEY_MIN_COUNT=3
PRICE_CHANGE_MIN_PERCENT=10
DEFAULT_BUY_AMOUNT=0.5
TAKE_PROFIT_PERCENT=100
STOP_LOSS_PERCENT=15
```

### Conservative Income
```
KOL_MIN_COUNT=1
SMART_MONEY_MIN_COUNT=1
PRICE_CHANGE_MIN_PERCENT=3
DEFAULT_BUY_AMOUNT=0.05
TAKE_PROFIT_PERCENT=30
STOP_LOSS_PERCENT=25
```

### Smart Money Tracking
```
KOL_MIN_COUNT=0
SMART_MONEY_MIN_COUNT=5
MIN_VOLUME=5000
DEFAULT_BUY_AMOUNT=0.2
TAKE_PROFIT_PERCENT=50
STOP_LOSS_PERCENT=20
```

## Warning ⚠️

- **Start with devnet**: Test your strategy on devnet before mainnet
- **Small amounts**: Start with small trade sizes while optimizing
- **Monitor logs**: Always monitor `logs/trades.log` for execution details
- **Risk capital only**: Only use capital you can afford to lose
- **Rate limiting**: Respect GMGN API rate limits (included in client)

## API Documentation

### GMGN API

- **GET /market/trending**: Get trending SOL tokens
- **GET /market/token/{mint}**: Get token details
- **POST /trading/buy**: Execute buy order
- **POST /trading/sell**: Execute sell order

See [GMGN Docs](https://gmgn.ai/api) for full API reference.

## Troubleshooting

**Issue: GMGN API Key not working**
- Verify key format from gmgn.ai/ai
- Check rate limit not exceeded (10 req/sec)

**Issue: Trades not executing**
- Verify wallet has SOL
- Check network setting (mainnet-beta vs devnet)
- Review logs for detailed errors

**Issue: Slow execution**
- Increase PRIORITY_FEE_LAMPORTS
- Reduce SCAN_INTERVAL_MS (but watch rate limits)

## Optimization Tips

1. **Fine-tune thresholds**: Start conservative, adjust based on results
2. **Monitor correlation**: Track which conditions lead to winners
3. **Adjust buy sizes**: Let position sizing compound wins
4. **Use trailing TP**: Capture extra gains in trending markets
5. **Set realistic targets**: 30-50% TP often better than 100%+

## License

MIT

## Support

- GitHub Issues: Report bugs and request features
- GMGN Support: [gmgn.ai/support](https://gmgn.ai/support)
- Solana Docs: [docs.solana.com](https://docs.solana.com)

---

**Status**: Ready to setup. Follow Quick Start steps above.
