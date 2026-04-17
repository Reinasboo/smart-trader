import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { MarketScanner } from './market-scanner.js';
import { TradingEngine } from './trading-engine.js';
import { GMGNClient } from './gmgn-client.js';

// Load environment variables
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '..', '.env') });

class SmartTrader {
  constructor() {
    this.gmgnClient = new GMGNClient(process.env.GMGN_API_KEY);
    this.marketScanner = new MarketScanner(this.gmgnClient);
    this.tradingEngine = new TradingEngine(this.gmgnClient);
    this.isRunning = false;
    this.stats = {
      scans: 0,
      signals: 0,
      trades: 0,
      startTime: null,
    };
  }

  async initialize() {
    console.log('🚀 SmartTrader Initializing...');
    
    // Verify configuration
    if (!process.env.GMGN_API_KEY) {
      throw new Error('GMGN_API_KEY not set in .env file');
    }

    if (!process.env.WALLET_ADDRESS) {
      throw new Error('WALLET_ADDRESS not set in .env file');
    }

    console.log('✅ Configuration loaded');
    console.log(`📊 Trading on: ${process.env.NETWORK || 'mainnet-beta'}`);
    console.log(`💰 Wallet: ${process.env.WALLET_ADDRESS.substring(0, 10)}...`);
    
    // Load strategy configuration
    this.strategy = {
      kolMinCount: parseInt(process.env.KOL_MIN_COUNT || '2'),
      smartMoneyMinCount: parseInt(process.env.SMART_MONEY_MIN_COUNT || '2'),
      priceChangeMinPercent: parseFloat(process.env.PRICE_CHANGE_MIN_PERCENT || '5'),
      minVolume: parseFloat(process.env.MIN_VOLUME || '1000'),
      defaultBuyAmount: parseFloat(process.env.DEFAULT_BUY_AMOUNT || '0.1'),
      takeProfitPercent: parseFloat(process.env.TAKE_PROFIT_PERCENT || '50'),
      stopLossPercent: parseFloat(process.env.STOP_LOSS_PERCENT || '20'),
      trailingTakeProfitPercent: parseFloat(process.env.TRAILING_TAKE_PROFIT_PERCENT || '10'),
    };

    console.log('📋 Trading Strategy:');
    console.log(`   KOL Min Count: ${this.strategy.kolMinCount}`);
    console.log(`   Smart Money Min: ${this.strategy.smartMoneyMinCount}`);
    console.log(`   Min Price Change: ${this.strategy.priceChangeMinPercent}%`);
    console.log(`   Buy Amount: ${this.strategy.defaultBuyAmount} SOL`);
    console.log(`   TP: ${this.strategy.takeProfitPercent}% | SL: ${this.strategy.stopLossPercent}%`);
  }

  async run() {
    await this.initialize();
    
    this.isRunning = true;
    this.stats.startTime = Date.now();
    const scanInterval = parseInt(process.env.SCAN_INTERVAL_MS || '1000');
    const positionCheckInterval = parseInt(process.env.POSITION_CHECK_INTERVAL_MS || '5000');
    const reportInterval = parseInt(process.env.REPORT_INTERVAL_MS || '300000'); // 5 minutes
    
    console.log('\n🎯 Starting market scanner (1-second updates)...\n');

    // Start position monitoring in background
    this.startPositionMonitoring(positionCheckInterval);
    
    // Start periodic reporting
    this.startReporting(reportInterval);

    while (this.isRunning) {
      try {
        // Scan market for signals
        this.stats.scans++;
        const signals = await this.marketScanner.scan(this.strategy);
        
        if (signals.length > 0) {
          this.stats.signals += signals.length;
          console.log(`\n🔔 Found ${signals.length} potential trade signal(s)`);
          
          // Sort by score and process best signals first
          signals.sort((a, b) => b.score - a.score);
          
          for (const signal of signals) {
            await this.processTradingSignal(signal);
          }
        }
        
        // Wait before next scan
        await new Promise(resolve => setTimeout(resolve, scanInterval));
        
      } catch (error) {
        console.error('❌ Scan error:', error.message);
        await new Promise(resolve => setTimeout(resolve, scanInterval));
      }
    }
  }

  async processTradingSignal(signal) {
    console.log(`\n📊 Trading Signal Detected:`);
    console.log(`   Token: ${signal.tokenSymbol} (${signal.tokenMint.substring(0, 10)}...)`);
    console.log(`   KOL Count: ${signal.kolCount}`);
    console.log(`   Smart Money Count: ${signal.smartMoneyCount}`);
    console.log(`   5m Change: ${signal.priceChange5m.toFixed(2)}%`);
    console.log(`   Volume: $${(signal.volume24h / 1000).toFixed(1)}K`);
    console.log(`   Score: ${signal.score.toFixed(1)}/100`);
    
    try {
      // Check risk limits before executing
      const portfolio = this.tradingEngine.getPortfolioSummary();
      const maxConcurrentTrades = parseInt(process.env.MAX_CONCURRENT_TRADES || '5');
      
      if (portfolio.openPositions >= maxConcurrentTrades) {
        console.log(`⚠️  Max concurrent trades (${maxConcurrentTrades}) reached. Skipping.`);
        return;
      }

      // Execute trade with strategy
      const tradeResult = await this.tradingEngine.executeTrade({
        tokenMint: signal.tokenMint,
        tokenSymbol: signal.tokenSymbol,
        amount: this.strategy.defaultBuyAmount,
        slippage: parseFloat(process.env.SLIPPAGE_PERCENT || '1.0'),
        takeProfitPercent: this.strategy.takeProfitPercent,
        stopLossPercent: this.strategy.stopLossPercent,
      });
      
      this.stats.trades++;
      console.log(`✅ Trade executed: ${tradeResult.txHash.substring(0, 20)}...`);
      
    } catch (error) {
      console.error(`❌ Trade failed: ${error.message}`);
    }
  }

  async startPositionMonitoring(interval) {
    setInterval(async () => {
      try {
        await this.tradingEngine.monitorPositions();
      } catch (error) {
        console.error('Position monitoring error:', error.message);
      }
    }, interval);
  }

  async startReporting(interval) {
    setInterval(() => {
      this.printReport();
    }, interval);
  }

  printReport() {
    const portfolio = this.tradingEngine.getPortfolioSummary();
    const uptime = Math.floor((Date.now() - this.stats.startTime) / 1000);
    const uptimeStr = `${Math.floor(uptime / 3600)}h ${Math.floor((uptime % 3600) / 60)}m`;

    console.log(`\n${'='.repeat(60)}`);
    console.log('📊 SmartTrader Performance Report');
    console.log(`${'='.repeat(60)}`);
    console.log(`⏱️  Uptime: ${uptimeStr}`);
    console.log(`📈 Total Scans: ${this.stats.scans}`);
    console.log(`🎯 Signals Found: ${this.stats.signals}`);
    console.log(`💹 Trades Executed: ${this.stats.trades}`);
    console.log(`\n📊 Portfolio Summary:`);
    console.log(`   Open Positions: ${portfolio.openPositions}/${portfolio.totalPositions}`);
    console.log(`   Total P&L: $${portfolio.totalRealizedPnl.toFixed(2)}`);
    console.log(`   Open Value: $${portfolio.totalOpenValue.toFixed(2)}`);
    console.log(`   Win Rate: ${portfolio.winRate}`);
    console.log(`   Wins/Losses: ${portfolio.winCount}/${portfolio.lossCount}`);
    
    const recentTrades = this.tradingEngine.getRecentTrades(3);
    if (recentTrades.length > 0) {
      console.log(`\n📋 Recent Trades:`);
      for (const trade of recentTrades) {
        if (trade.type === 'SELL' && trade.realizedPnlPercent) {
          const emoji = trade.realizedPnlPercent > 0 ? '✅' : '❌';
          console.log(`   ${emoji} ${trade.token}: ${trade.realizedPnlPercent > 0 ? '+' : ''}${trade.realizedPnlPercent.toFixed(2)}%`);
        }
      }
    }
    console.log(`${'='.repeat(60)}\n`);
  }

  stop() {
    this.isRunning = false;
    console.log('\n⛔ SmartTrader stopped');
    this.printReport();
  }

// Main execution
const trader = new SmartTrader();

// Handle graceful shutdown
process.on('SIGINT', () => {
  trader.stop();
  process.exit(0);
});

// Start trading
trader.run().catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});
