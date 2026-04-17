#!/usr/bin/env node

/**
 * SmartTrader Enhanced - Multi-Tier Trading Bot
 * Optimized for small portfolios with advanced strategy support
 */

import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GMGNClient } from './gmgn-client.js';
import { AdvancedMarketScanner } from './advanced-market-scanner.js';
import { AdvancedTradingEngine } from './advanced-trading-engine.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '..', '.env') });

class SmartTraderEnhanced {
  constructor() {
    this.gmgnClient = new GMGNClient(process.env.GMGN_API_KEY);
    this.scanner = null;
    this.engine = null;
    this.isRunning = false;
    this.stats = {
      scans: 0,
      signals: 0,
      trades: 0,
      startTime: null,
      byTier: {
        scalp: { signals: 0, trades: 0 },
        swing: { signals: 0, trades: 0 },
        position: { signals: 0, trades: 0 },
      }
    };
  }

  async initialize() {
    console.log('\n🚀 SmartTrader Enhanced - Initializing...\n');

    // Validate config
    if (!process.env.GMGN_API_KEY) throw new Error('GMGN_API_KEY not set');
    if (!process.env.WALLET_ADDRESS) throw new Error('WALLET_ADDRESS not set');

    console.log('✅ Configuration validated');
    console.log(`📊 Network: ${process.env.NETWORK || 'mainnet-beta'}`);
    console.log(`💰 Wallet: ${process.env.WALLET_ADDRESS.substring(0, 10)}...`);
    console.log(`🎯 Strategy: ${process.env.STRATEGY_NAME || 'Small Portfolio Scalper'}\n`);

    // Load strategy configuration
    const strategiesPath = path.join(__dirname, '..', 'config', 'trading-strategies.json');
    const strategies = JSON.parse(fs.readFileSync(strategiesPath, 'utf8'));

    // Find selected strategy
    const strategyId = process.env.STRATEGY || 'smallportfolio-scalp';
    const selectedStrategy = strategies.strategies.find(s => s.id === strategyId);

    if (!selectedStrategy) {
      throw new Error(`Strategy not found: ${strategyId}`);
    }

    // Override with env variables if present
    if (process.env.KOL_MIN_COUNT) selectedStrategy.entryConditions.kolMinCount = parseInt(process.env.KOL_MIN_COUNT);
    if (process.env.SMART_MONEY_MIN_COUNT) selectedStrategy.entryConditions.smartMoneyMinCount = parseInt(process.env.SMART_MONEY_MIN_COUNT);
    if (process.env.PRICE_CHANGE_MIN_PERCENT) selectedStrategy.entryConditions.priceChangeMinPercent = parseFloat(process.env.PRICE_CHANGE_MIN_PERCENT);
    if (process.env.MIN_VOLUME) selectedStrategy.entryConditions.minVolume = parseFloat(process.env.MIN_VOLUME);
    if (process.env.DEFAULT_BUY_AMOUNT) selectedStrategy.positionSizing.baseAmount = parseFloat(process.env.DEFAULT_BUY_AMOUNT);
    if (process.env.TAKE_PROFIT_PERCENT) selectedStrategy.tiers.scalp.takeProfitPercent = parseFloat(process.env.TAKE_PROFIT_PERCENT);
    if (process.env.STOP_LOSS_PERCENT) selectedStrategy.tiers.scalp.stopLossPercent = parseFloat(process.env.STOP_LOSS_PERCENT);

    this.strategy = selectedStrategy;

    // Initialize scanner and engine
    this.scanner = new AdvancedMarketScanner(this.gmgnClient, strategies);
    this.engine = new AdvancedTradingEngine(this.gmgnClient);

    // Print strategy config
    console.log('📋 Strategy Configuration:');
    const tiers = selectedStrategy.tiers || {};
    for (const [tierName, tierConfig] of Object.entries(tiers)) {
      console.log(`\n   ${tierName.toUpperCase()} Tier (${(tierConfig.allocation * 100).toFixed(0)}% capital):`);
      console.log(`      TP: +${tierConfig.takeProfitPercent}% | SL: -${tierConfig.stopLossPercent}%`);
      console.log(`      Hold: ${tierConfig.holdTimeMinutes}m`);
    }

    console.log('\n   Entry Conditions:');
    const ec = selectedStrategy.entryConditions;
    console.log(`      KOL Min: ${ec.kolMinCount}`);
    console.log(`      Smart Money Min: ${ec.smartMoneyMinCount}`);
    console.log(`      Price Change: ${ec.priceChangeMinPercent}%+`);
    console.log(`      Volume: $${ec.minVolume}+\n`);
  }

  async run() {
    await this.initialize();

    this.isRunning = true;
    this.stats.startTime = Date.now();
    const scanInterval = parseInt(process.env.SCAN_INTERVAL_MS || '1000');
    const positionCheckInterval = parseInt(process.env.POSITION_CHECK_INTERVAL_MS || '5000');
    const reportInterval = parseInt(process.env.REPORT_INTERVAL_MS || '300000');

    console.log('🎯 Starting advanced market scanner...\n');

    // Background tasks
    this.startPositionMonitoring(positionCheckInterval);
    this.startReporting(reportInterval);

    // Main scan loop
    while (this.isRunning) {
      try {
        this.stats.scans++;
        const signals = await this.scanner.scan(this.strategy);

        if (signals.length > 0) {
          this.stats.signals += signals.length;
          
          signals.forEach(s => {
            this.stats.byTier[s.tier].signals++;
          });

          console.log(`\n🔔 Found ${signals.length} signal(s)`);

          // Sort by score
          signals.sort((a, b) => b.score - a.score);

          for (const signal of signals) {
            await this.processSignal(signal);
          }
        }

        await new Promise(resolve => setTimeout(resolve, scanInterval));
      } catch (error) {
        console.error('❌ Scan error:', error.message);
        await new Promise(resolve => setTimeout(resolve, scanInterval));
      }
    }
  }

  async processSignal(signal) {
    try {
      const portfolio = this.engine.getPortfolioSummary();
      const maxConcurrent = parseInt(process.env.MAX_CONCURRENT_TRADES || '8');

      if (portfolio.openPositions >= maxConcurrent) {
        console.log(`⚠️  Max concurrent trades (${maxConcurrent}) reached`);
        return;
      }

      const result = await this.engine.executeTrade(signal);
      this.stats.trades++;
      this.stats.byTier[signal.tier].trades++;

    } catch (error) {
      console.error(`❌ Trade failed: ${error.message}`);
    }
  }

  async startPositionMonitoring(interval) {
    setInterval(async () => {
      try {
        await this.engine.monitorPositions();
      } catch (error) {
        console.error('Position monitoring error:', error.message);
      }
    }, interval);
  }

  async startReporting(interval) {
    setInterval(() => this.printReport(), interval);
  }

  printReport() {
    const portfolio = this.engine.getPortfolioSummary();
    const uptime = Math.floor((Date.now() - this.stats.startTime) / 1000);
    const uptimeStr = `${Math.floor(uptime / 3600)}h ${Math.floor((uptime % 3600) / 60)}m`;

    console.log(`\n${'='.repeat(70)}`);
    console.log('📊 SmartTrader Enhanced Report');
    console.log(`${'='.repeat(70)}`);
    console.log(`⏱️  Uptime: ${uptimeStr}`);
    console.log(`📈 Total Scans: ${this.stats.scans}`);
    console.log(`🎯 Signals: ${this.stats.signals} (Scalp: ${this.stats.byTier.scalp.signals}, Swing: ${this.stats.byTier.swing.signals}, Pos: ${this.stats.byTier.position.signals})`);
    console.log(`💹 Trades: ${this.stats.trades} (Scalp: ${this.stats.byTier.scalp.trades}, Swing: ${this.stats.byTier.swing.trades}, Pos: ${this.stats.byTier.position.trades})`);

    console.log(`\n📊 Portfolio Summary:`);
    console.log(`   Open Positions: ${portfolio.openPositions}/${portfolio.totalPositions}`);
    console.log(`   By Tier: Scalp ${portfolio.openByTier.scalp} | Swing ${portfolio.openByTier.swing} | Pos ${portfolio.openByTier.position}`);
    console.log(`   Total P&L: $${portfolio.totalRealizedPnl.toFixed(2)}`);
    console.log(`   Daily P&L: $${portfolio.dailyPnL.toFixed(2)}`);
    console.log(`   Open Value: $${portfolio.totalOpenValue.toFixed(2)}`);
    console.log(`   Win Rate: ${portfolio.winRate}`);
    console.log(`   Record: ${portfolio.winCount}W-${portfolio.lossCount}L`);

    const recent = this.engine.getRecentTrades(5);
    if (recent.length > 0) {
      console.log(`\n📋 Recent Trades:`);
      for (const trade of recent) {
        if (trade.type === 'SELL' && trade.realizedPnlPercent) {
          const emoji = trade.realizedPnlPercent > 0 ? '✅' : '❌';
          const tier = trade.tier ? `[${trade.tier.toUpperCase()}]` : '';
          console.log(`   ${emoji} ${tier} ${trade.token}: ${trade.realizedPnlPercent > 0 ? '+' : ''}${trade.realizedPnlPercent.toFixed(2)}%`);
        }
      }
    }

    console.log(`${'='.repeat(70)}\n`);
  }

  stop() {
    this.isRunning = false;
    console.log('\n⛔ SmartTrader stopped');
    this.printReport();
  }
}

// Main execution
const trader = new SmartTraderEnhanced();

process.on('SIGINT', () => {
  trader.stop();
  process.exit(0);
});

trader.run().catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});
