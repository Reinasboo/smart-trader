#!/usr/bin/env node

/**
 * CLI Dashboard
 * Real-time dashboard for monitoring trades and portfolio
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import readline from 'readline';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.join(__dirname, '..');
const logsPath = path.join(projectRoot, 'logs', 'trades.log');

class TradesDashboard {
  constructor() {
    this.trades = [];
    this.loadTrades();
  }

  loadTrades() {
    try {
      if (!fs.existsSync(logsPath)) {
        console.log('📋 No trades logged yet');
        return;
      }

      const content = fs.readFileSync(logsPath, 'utf8');
      const lines = content.trim().split('\n');
      
      this.trades = lines
        .filter(line => line.trim())
        .map(line => {
          try {
            return JSON.parse(line);
          } catch {
            return null;
          }
        })
        .filter(t => t !== null);
    } catch (error) {
      console.error('Failed to load trades:', error.message);
    }
  }

  printStats() {
    if (this.trades.length === 0) {
      console.log('📭 No trades recorded yet');
      return;
    }

    const buyTrades = this.trades.filter(t => t.type === 'BUY');
    const sellTrades = this.trades.filter(t => t.type === 'SELL' && t.realizedPnl !== undefined);

    let totalPnl = 0;
    let winCount = 0;
    let lossCount = 0;

    for (const trade of sellTrades) {
      totalPnl += trade.realizedPnl || 0;
      if (trade.realizedPnl > 0) winCount++;
      else if (trade.realizedPnl < 0) lossCount++;
    }

    const winRate = sellTrades.length > 0
      ? ((winCount / sellTrades.length) * 100).toFixed(2)
      : 0;

    console.log('\n' + '='.repeat(70));
    console.log('📊 SmartTrader Dashboard');
    console.log('='.repeat(70));
    console.log(`Total Trades: ${this.trades.length}`);
    console.log(`Buys: ${buyTrades.length} | Sells: ${sellTrades.length}`);
    console.log(`\n💰 Performance:`);
    console.log(`   Total P&L: $${totalPnl.toFixed(2)}`);
    console.log(`   Win Rate: ${winRate}%`);
    console.log(`   Wins: ${winCount} | Losses: ${lossCount}`);

    // Best and worst trades
    if (sellTrades.length > 0) {
      const sorted = [...sellTrades].sort((a, b) => (b.realizedPnl || 0) - (a.realizedPnl || 0));
      
      console.log(`\n🏆 Best Trade:`);
      const best = sorted[0];
      console.log(`   ${best.token}: +${best.realizedPnlPercent.toFixed(2)}% ($${best.realizedPnl.toFixed(2)})`);
      
      console.log(`\n💥 Worst Trade:`);
      const worst = sorted[sorted.length - 1];
      console.log(`   ${worst.token}: ${worst.realizedPnlPercent.toFixed(2)}% ($${worst.realizedPnl.toFixed(2)})`);
    }

    console.log('\n📋 Recent Trades:');
    const recent = this.trades.slice(-10).reverse();
    for (const trade of recent) {
      if (trade.type === 'SELL' && trade.realizedPnlPercent !== undefined) {
        const emoji = trade.realizedPnlPercent > 0 ? '✅' : '❌';
        const duration = trade.duration ? ` (${Math.floor(trade.duration / 60)}m)` : '';
        console.log(`   ${emoji} ${trade.token}: ${trade.realizedPnlPercent > 0 ? '+' : ''}${trade.realizedPnlPercent.toFixed(2)}%${duration}`);
      } else if (trade.type === 'BUY') {
        console.log(`   🛒 ${trade.token}: Entry @ $${trade.entryPrice?.toFixed(8) || 'N/A'}`);
      }
    }

    console.log('='.repeat(70) + '\n');
  }

  exportCSV() {
    const outputPath = path.join(projectRoot, 'trades-export.csv');
    
    if (this.trades.length === 0) {
      console.log('No trades to export');
      return;
    }

    let csv = 'Timestamp,Token,Type,Price,Amount,P&L,P&L%,Duration,Status\n';
    
    for (const trade of this.trades) {
      const row = [
        trade.timestamp || '',
        trade.token || '',
        trade.type || '',
        trade.entryPrice || trade.exitPrice || '',
        trade.amount || '',
        trade.realizedPnl || '',
        trade.realizedPnlPercent || '',
        trade.duration || '',
        trade.status || '',
      ];
      csv += row.map(v => `"${v}"`).join(',') + '\n';
    }

    fs.writeFileSync(outputPath, csv, 'utf8');
    console.log(`✅ Exported to ${outputPath}`);
  }

  printHelp() {
    console.log(`
📊 SmartTrader Dashboard Commands:

  npm run dashboard          Show trading statistics
  npm run dashboard export   Export trades to CSV
  npm run setup              Configure trading bot
  npm start                  Start trading bot

Trading Parameters (edit .env):
  - KOL_MIN_COUNT: Number of KOL holders to trigger buy
  - SMART_MONEY_MIN_COUNT: Number of smart money wallets
  - PRICE_CHANGE_MIN_PERCENT: Minimum price movement %
  - DEFAULT_BUY_AMOUNT: SOL amount per trade
  - TAKE_PROFIT_PERCENT: TP target
  - STOP_LOSS_PERCENT: SL trigger

Logs: logs/trades.log
Config: .env
    `);
  }
}

// Main
const dashboard = new TradesDashboard();

const command = process.argv[2];
switch (command) {
  case 'export':
    dashboard.exportCSV();
    break;
  case 'help':
    dashboard.printHelp();
    break;
  default:
    dashboard.printStats();
}
