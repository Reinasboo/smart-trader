/**
 * Advanced Strategy Executor
 * Handles multi-tier trading with dynamic position management
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export class AdvancedTradingEngine {
  constructor(gmgnClient) {
    this.gmgnClient = gmgnClient;
    this.positions = new Map();
    this.trades = [];
    this.logsPath = path.join(__dirname, '..', 'logs', 'trades.log');
    this.performanceStats = {
      totalTrades: 0,
      winTrades: 0,
      lossTrades: 0,
      totalPnL: 0,
      dailyPnL: 0,
      dailyStartTime: Date.now(),
    };
  }

  /**
   * Execute trade with multi-tier strategy
   * @param {Object} signal - Trading signal with tier info
   * @returns {Promise<Object>} Execution result
   */
  async executeTrade(signal) {
    const {
      tokenMint,
      tokenSymbol,
      tier,
      tierConfig,
      positionSize,
      score,
    } = signal;

    const startTime = Date.now();
    const tradeLog = {
      timestamp: new Date().toISOString(),
      token: tokenSymbol,
      mint: tokenMint,
      tier,
      type: 'BUY',
      amount: positionSize,
      status: 'PENDING',
      score: score.toFixed(1),
    };

    try {
      console.log(`\n🎯 [${tier.toUpperCase()}] Executing: Buy ${positionSize} SOL of ${tokenSymbol}`);
      console.log(`   Confidence Score: ${score.toFixed(1)}/100`);
      console.log(`   TP: +${tierConfig.takeProfitPercent}% | SL: -${tierConfig.stopLossPercent}%`);

      // Get current price
      const priceData = await this.gmgnClient.getTokenPrice(tokenMint);
      const entryPrice = priceData.currentPrice;

      if (!entryPrice) {
        throw new Error('Could not fetch entry price');
      }

      // Execute buy
      const buyResult = await this.gmgnClient.buyToken(tokenMint, positionSize, {
        slippage: 1.5,
        antiMEV: true,
        priorityFee: 1000000,
        wallet: process.env.WALLET_ADDRESS,
      });

      if (!buyResult.success) {
        throw new Error(`Buy failed: ${buyResult.error}`);
      }

      const executionTime = ((Date.now() - startTime) / 1000).toFixed(2);
      const tokenAmount = (positionSize / entryPrice);
      const takeProfitPrice = entryPrice * (1 + tierConfig.takeProfitPercent / 100);
      const stopLossPrice = entryPrice * (1 - tierConfig.stopLossPercent / 100);

      console.log(`✅ Entry filled in ${executionTime}s @ $${entryPrice.toFixed(8)}`);

      // Create position with tier metadata
      const position = {
        id: `${tokenMint}_${Date.now()}`,
        tokenMint,
        tokenSymbol,
        tier,
        tierConfig,
        entryPrice,
        entryTime: new Date(),
        entryAmount: positionSize,
        tokenAmount,
        takeProfitPrice,
        stopLossPrice,
        profitLockPrice: entryPrice * (1 + (tierConfig.takeProfitPercent * 0.3) / 100), // Lock profits at 30% of TP
        highestPrice: entryPrice,
        status: 'OPEN',
        profitLoss: 0,
        profitLossPercent: 0,
        score,
      };

      this.positions.set(position.id, position);

      // Set orders
      try {
        await this.gmgnClient.setTakeProfit(tokenMint, takeProfitPrice, tokenAmount);
        await this.gmgnClient.setStopLoss(tokenMint, stopLossPrice, tokenAmount);
        console.log(`✅ TP set @ $${takeProfitPrice.toFixed(8)} | SL set @ $${stopLossPrice.toFixed(8)}`);
      } catch (error) {
        console.error(`⚠️  Failed to set orders: ${error.message}`);
      }

      // Log trade
      tradeLog.status = 'EXECUTED';
      tradeLog.entryPrice = entryPrice;
      tradeLog.txHash = buyResult.txHash;
      tradeLog.executionTime = executionTime;

      this.trades.push(tradeLog);
      this.logTrade(tradeLog);
      this.performanceStats.totalTrades++;

      return { success: true, txHash: buyResult.txHash, position };
    } catch (error) {
      console.error(`❌ Trade failed: ${error.message}`);

      tradeLog.status = 'FAILED';
      tradeLog.error = error.message;
      this.trades.push(tradeLog);
      this.logTrade(tradeLog);

      throw error;
    }
  }

  /**
   * Monitor positions with tier-specific logic
   * Scalp: Quick exits at small profits
   * Swing: Moderate holds with profit locks
   * Position: Long-term holds with trailing stops
   */
  async monitorPositions() {
    for (const [posId, position] of this.positions) {
      if (position.status !== 'OPEN') continue;

      try {
        const priceData = await this.gmgnClient.getTokenPrice(position.tokenMint);
        const currentPrice = priceData.currentPrice;

        if (!currentPrice) continue;

        // Update position tracking
        position.highestPrice = Math.max(position.highestPrice, currentPrice);
        const pnl = (currentPrice - position.entryPrice) * position.tokenAmount;
        const pnlPercent = ((currentPrice - position.entryPrice) / position.entryPrice) * 100;

        position.profitLoss = pnl;
        position.profitLossPercent = pnlPercent;

        // Tier-specific exit logic
        if (position.tier === 'scalp') {
          await this.monitorScalpTrade(position, currentPrice);
        } else if (position.tier === 'swing') {
          await this.monitorSwingTrade(position, currentPrice);
        } else if (position.tier === 'position') {
          await this.monitorPositionTrade(position, currentPrice);
        }
      } catch (error) {
        console.error(`Error monitoring position:`, error.message);
      }
    }
  }

  /**
   * Monitor scalp trades: take quick 12% wins, tight stops
   */
  async monitorScalpTrade(position, currentPrice) {
    const holdTime = (Date.now() - position.entryTime) / 1000 / 60; // minutes

    // Exit if:
    // 1. Hit TP
    if (currentPrice >= position.takeProfitPrice) {
      await this.closeTrade(position, 'TAKE_PROFIT', currentPrice);
      return;
    }

    // 2. Hit SL
    if (currentPrice <= position.stopLossPrice) {
      await this.closeTrade(position, 'STOP_LOSS', currentPrice);
      return;
    }

    // 3. Held > 5 min but not profitable = close
    if (holdTime > 5 && position.profitLossPercent < 3) {
      await this.closeTrade(position, 'TIME_EXIT', currentPrice);
      return;
    }

    // 4. Lock profits at 30% of TP target
    if (currentPrice >= position.profitLockPrice && position.profitLossPercent > 3) {
      // Move stop to breakeven
      position.stopLossPrice = position.entryPrice * 1.0001; // Just above breakeven
    }
  }

  /**
   * Monitor swing trades: hold for 30-60 min, scale exits
   */
  async monitorSwingTrade(position, currentPrice) {
    const holdTime = (Date.now() - position.entryTime) / 1000 / 60; // minutes

    // Exit if:
    // 1. Hit TP
    if (currentPrice >= position.takeProfitPrice) {
      await this.closeTrade(position, 'TAKE_PROFIT', currentPrice);
      return;
    }

    // 2. Hit SL
    if (currentPrice <= position.stopLossPrice) {
      await this.closeTrade(position, 'STOP_LOSS', currentPrice);
      return;
    }

    // 3. Profit lock at 15% target
    if (currentPrice >= position.entryPrice * 1.15) {
      position.stopLossPrice = Math.max(position.stopLossPrice, position.entryPrice * 0.98);
    }

    // 4. Time-based exit: held > 2 hours, exit at market
    if (holdTime > 120) {
      await this.closeTrade(position, 'TIME_EXIT', currentPrice);
      return;
    }

    // 5. Trailing stop for winners
    if (currentPrice > position.highestPrice * 0.97) {
      position.stopLossPrice = position.highestPrice * 0.92; // Trail by 8%
    }
  }

  /**
   * Monitor position trades: hold for big moves
   */
  async monitorPositionTrade(position, currentPrice) {
    const holdTime = (Date.now() - position.entryTime) / 1000 / 60; // minutes

    // Exit if:
    // 1. Hit TP
    if (currentPrice >= position.takeProfitPrice) {
      await this.closeTrade(position, 'TAKE_PROFIT', currentPrice);
      return;
    }

    // 2. Hit SL
    if (currentPrice <= position.stopLossPrice) {
      await this.closeTrade(position, 'STOP_LOSS', currentPrice);
      return;
    }

    // 3. Progressive profit locks
    if (currentPrice >= position.entryPrice * 1.30) {
      // At 30% up, move stop to 15% profit
      position.stopLossPrice = Math.max(position.stopLossPrice, position.entryPrice * 1.15);
    }

    if (currentPrice >= position.entryPrice * 1.75) {
      // At 75% up, move stop to 50% profit
      position.stopLossPrice = Math.max(position.stopLossPrice, position.entryPrice * 1.50);
    }

    // 4. Extreme trailing stop after hours
    if (holdTime > 1440 && currentPrice > position.entryPrice) {
      // After 24 hours, use tight trailing stop
      position.stopLossPrice = position.highestPrice * 0.85;
    }
  }

  /**
   * Close position
   */
  async closeTrade(position, reason, exitPrice) {
    try {
      const duration = Math.round((Date.now() - position.entryTime) / 1000);

      console.log(`\n📤 [${position.tier.toUpperCase()}] Close ${position.tokenSymbol}`);
      console.log(`   Reason: ${reason} (held ${(duration / 60).toFixed(1)}m)`);
      console.log(`   Entry: $${position.entryPrice.toFixed(8)} → Exit: $${exitPrice.toFixed(8)}`);

      // Execute sell
      const sellResult = await this.gmgnClient.sellToken(
        position.tokenMint,
        position.tokenAmount,
        { slippage: 1.5, antiMEV: true, priorityFee: 1000000 }
      );

      if (!sellResult.success) {
        throw new Error(`Sell failed: ${sellResult.error}`);
      }

      // Calculate P&L
      const exitAmount = position.tokenAmount * exitPrice;
      const entryAmount = position.tokenAmount * position.entryPrice;
      const realizedPnl = exitAmount - entryAmount;
      const realizedPnlPercent = (realizedPnl / entryAmount) * 100;

      // Update position
      position.exitPrice = exitPrice;
      position.exitTime = new Date();
      position.status = 'CLOSED';
      position.realizedPnl = realizedPnl;
      position.realizedPnlPercent = realizedPnlPercent;
      position.reason = reason;

      // Update performance stats
      this.performanceStats.totalPnL += realizedPnl;
      this.performanceStats.dailyPnL += realizedPnl;
      if (realizedPnl > 0) {
        this.performanceStats.winTrades++;
      } else if (realizedPnl < 0) {
        this.performanceStats.lossTrades++;
      }

      const emoji = realizedPnl > 0 ? '✅' : '❌';
      console.log(`${emoji} P&L: $${realizedPnl.toFixed(8)} (${realizedPnlPercent.toFixed(2)}%)`);

      // Log trade
      const tradeLog = {
        timestamp: new Date().toISOString(),
        token: position.tokenSymbol,
        mint: position.tokenMint,
        tier: position.tier,
        type: 'SELL',
        reason,
        entryPrice: position.entryPrice,
        exitPrice,
        realizedPnl,
        realizedPnlPercent,
        duration,
        txHash: sellResult.txHash,
        status: 'COMPLETED',
        score: position.score.toFixed(1),
      };

      this.trades.push(tradeLog);
      this.logTrade(tradeLog);
    } catch (error) {
      console.error(`Error closing position: ${error.message}`);
    }
  }

  logTrade(tradeLog) {
    try {
      const logEntry = JSON.stringify(tradeLog) + '\n';
      fs.appendFileSync(this.logsPath, logEntry, 'utf8');
    } catch (error) {
      console.error('Failed to log trade:', error.message);
    }
  }

  getPortfolioSummary() {
    const positions = Array.from(this.positions.values());
    const openPositions = positions.filter(p => p.status === 'OPEN');
    const closedPositions = positions.filter(p => p.status === 'CLOSED');

    let totalOpenValue = 0;
    let totalRealizedPnl = 0;

    for (const pos of openPositions) {
      totalOpenValue += pos.profitLoss || 0;
    }

    for (const pos of closedPositions) {
      totalRealizedPnl += pos.realizedPnl || 0;
    }

    const stats = this.performanceStats;
    const winRate = stats.winTrades + stats.lossTrades > 0
      ? ((stats.winTrades / (stats.winTrades + stats.lossTrades)) * 100).toFixed(2)
      : 0;

    return {
      totalPositions: positions.length,
      openPositions: openPositions.length,
      openByTier: {
        scalp: openPositions.filter(p => p.tier === 'scalp').length,
        swing: openPositions.filter(p => p.tier === 'swing').length,
        position: openPositions.filter(p => p.tier === 'position').length,
      },
      totalRealizedPnl,
      totalOpenValue,
      totalTrades: stats.totalTrades,
      winCount: stats.winTrades,
      lossCount: stats.lossTrades,
      winRate: `${winRate}%`,
      dailyPnL: stats.dailyPnL,
    };
  }

  getRecentTrades(limit = 10) {
    return this.trades.slice(-limit).reverse();
  }
}
