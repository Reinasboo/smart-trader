/**
 * Trading Engine
 * Handles trade execution, position management, and risk management
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export class TradingEngine {
  constructor(gmgnClient) {
    this.gmgnClient = gmgnClient;
    this.positions = new Map(); // Track open positions
    this.trades = []; // Trade history
    this.logsPath = path.join(__dirname, '..', 'logs', 'trades.log');
  }

  /**
   * Execute a trade based on signal
   * @param {Object} tradeParams - Trade parameters
   * @returns {Promise<Object>} Trade execution result
   */
  async executeTrade(tradeParams) {
    const {
      tokenMint,
      tokenSymbol,
      amount,
      slippage,
      takeProfitPercent,
      stopLossPercent,
    } = tradeParams;

    const startTime = Date.now();
    const tradeLog = {
      timestamp: new Date().toISOString(),
      token: tokenSymbol,
      mint: tokenMint,
      type: 'BUY',
      amount: amount,
      status: 'PENDING',
    };

    try {
      console.log(`\n🛒 Executing trade: Buy ${amount} SOL of ${tokenSymbol}`);

      // Get current price for entry
      const priceData = await this.gmgnClient.getTokenPrice(tokenMint);
      const entryPrice = priceData.currentPrice;

      if (!entryPrice) {
        throw new Error('Could not fetch entry price');
      }

      // Execute buy order
      const buyResult = await this.gmgnClient.buyToken(tokenMint, amount, {
        slippage,
        antiMEV: true,
        priorityFee: 1000000,
        wallet: process.env.WALLET_ADDRESS,
      });

      if (!buyResult.success) {
        throw new Error(`Buy failed: ${buyResult.error}`);
      }

      const executionTime = ((Date.now() - startTime) / 1000).toFixed(2);

      console.log(`✅ Buy executed in ${executionTime}s`);
      console.log(`   Entry Price: $${entryPrice.toFixed(8)}`);
      console.log(`   Tx: ${buyResult.txHash.substring(0, 20)}...`);

      // Calculate TP/SL levels
      const tokenAmount = (amount / entryPrice);
      const takeProfitPrice = entryPrice * (1 + takeProfitPercent / 100);
      const stopLossPrice = entryPrice * (1 - stopLossPercent / 100);

      console.log(`\n📊 Position Details:`);
      console.log(`   Entry: $${entryPrice.toFixed(8)}`);
      console.log(`   TP: $${takeProfitPrice.toFixed(8)} (+${takeProfitPercent}%)`);
      console.log(`   SL: $${stopLossPrice.toFixed(8)} (-${stopLossPercent}%)`);
      console.log(`   Tokens: ${tokenAmount.toFixed(2)}`);

      // Create position record
      const position = {
        id: `${tokenMint}_${Date.now()}`,
        tokenMint,
        tokenSymbol,
        entryPrice,
        entryTime: new Date(),
        entryAmount: amount,
        tokenAmount,
        takeProfitPrice,
        stopLossPrice,
        status: 'OPEN',
        profitLoss: 0,
        profitLossPercent: 0,
      };

      this.positions.set(position.id, position);

      // Set take-profit order
      try {
        await this.gmgnClient.setTakeProfit(tokenMint, takeProfitPrice, tokenAmount);
        console.log(`✅ Take-profit order set at $${takeProfitPrice.toFixed(8)}`);
      } catch (error) {
        console.error(`⚠️  Failed to set TP: ${error.message}`);
      }

      // Set stop-loss order
      try {
        await this.gmgnClient.setStopLoss(tokenMint, stopLossPrice, tokenAmount);
        console.log(`✅ Stop-loss order set at $${stopLossPrice.toFixed(8)}`);
      } catch (error) {
        console.error(`⚠️  Failed to set SL: ${error.message}`);
      }

      // Update trade log
      tradeLog.status = 'EXECUTED';
      tradeLog.entryPrice = entryPrice;
      tradeLog.txHash = buyResult.txHash;
      tradeLog.executionTime = executionTime;

      this.trades.push(tradeLog);
      this.logTrade(tradeLog);

      return {
        success: true,
        txHash: buyResult.txHash,
        position: position,
      };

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
   * Monitor open positions for TP/SL
   * Called periodically to check position status
   */
  async monitorPositions() {
    for (const [posId, position] of this.positions) {
      if (position.status !== 'OPEN') continue;

      try {
        // Get current price
        const priceData = await this.gmgnClient.getTokenPrice(position.tokenMint);
        const currentPrice = priceData.currentPrice;

        if (!currentPrice) continue;

        // Calculate P&L
        const pnl = (currentPrice - position.entryPrice) * position.tokenAmount;
        const pnlPercent = ((currentPrice - position.entryPrice) / position.entryPrice) * 100;

        position.profitLoss = pnl;
        position.profitLossPercent = pnlPercent;

        // Check take-profit
        if (currentPrice >= position.takeProfitPrice) {
          await this.closeTrade(position, 'TAKE_PROFIT', currentPrice);
        }
        // Check stop-loss
        else if (currentPrice <= position.stopLossPrice) {
          await this.closeTrade(position, 'STOP_LOSS', currentPrice);
        }
      } catch (error) {
        console.error(`Error monitoring position ${posId}:`, error.message);
      }
    }
  }

  /**
   * Close a position
   * @param {Object} position - Position to close
   * @param {string} reason - Reason for closing (TAKE_PROFIT, STOP_LOSS, MANUAL)
   * @param {number} exitPrice - Price at exit
   */
  async closeTrade(position, reason, exitPrice) {
    try {
      console.log(`\n📤 Closing position: ${position.tokenSymbol}`);
      console.log(`   Reason: ${reason}`);
      console.log(`   Entry: $${position.entryPrice.toFixed(8)}`);
      console.log(`   Exit: $${exitPrice.toFixed(8)}`);

      // Execute sell
      const sellResult = await this.gmgnClient.sellToken(
        position.tokenMint,
        position.tokenAmount,
        {
          slippage: 1.0,
          antiMEV: true,
          priorityFee: 1000000,
          wallet: process.env.WALLET_ADDRESS,
        }
      );

      if (!sellResult.success) {
        throw new Error(`Sell failed: ${sellResult.error}`);
      }

      // Calculate final P&L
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

      console.log(`✅ Position closed`);
      console.log(`   P&L: $${realizedPnl.toFixed(8)} (${realizedPnlPercent.toFixed(2)}%)`);
      console.log(`   Tx: ${sellResult.txHash.substring(0, 20)}...`);

      // Log trade
      const tradeLog = {
        timestamp: new Date().toISOString(),
        token: position.tokenSymbol,
        mint: position.tokenMint,
        type: 'SELL',
        reason: reason,
        entryPrice: position.entryPrice,
        exitPrice: exitPrice,
        realizedPnl: realizedPnl,
        realizedPnlPercent: realizedPnlPercent,
        duration: Math.round((position.exitTime - position.entryTime) / 1000),
        txHash: sellResult.txHash,
        status: 'COMPLETED',
      };

      this.trades.push(tradeLog);
      this.logTrade(tradeLog);

    } catch (error) {
      console.error(`Error closing position: ${error.message}`);
    }
  }

  /**
   * Log trade to file for record keeping
   * @param {Object} tradeLog - Trade log entry
   */
  logTrade(tradeLog) {
    try {
      const logEntry = JSON.stringify(tradeLog) + '\n';
      fs.appendFileSync(this.logsPath, logEntry, 'utf8');
    } catch (error) {
      console.error('Failed to log trade:', error.message);
    }
  }

  /**
   * Get portfolio summary
   * @returns {Object} Summary of open and closed positions
   */
  getPortfolioSummary() {
    let totalRealizedPnl = 0;
    let totalOpenValue = 0;
    let winCount = 0;
    let lossCount = 0;

    for (const position of this.positions.values()) {
      if (position.status === 'CLOSED') {
        totalRealizedPnl += position.realizedPnl || 0;
        if (position.realizedPnl > 0) winCount++;
        else if (position.realizedPnl < 0) lossCount++;
      } else if (position.status === 'OPEN') {
        totalOpenValue += position.profitLoss || 0;
      }
    }

    const winRate = (winCount + lossCount > 0)
      ? ((winCount / (winCount + lossCount)) * 100).toFixed(2)
      : 0;

    return {
      totalPositions: this.positions.size,
      openPositions: Array.from(this.positions.values()).filter(p => p.status === 'OPEN').length,
      totalRealizedPnl,
      totalOpenValue,
      totalTrades: this.trades.length,
      winCount,
      lossCount,
      winRate: `${winRate}%`,
    };
  }

  /**
   * Get recent trades
   * @param {number} limit - Number of recent trades to return
   * @returns {Array} Recent trades
   */
  getRecentTrades(limit = 10) {
    return this.trades.slice(-limit).reverse();
  }
}
