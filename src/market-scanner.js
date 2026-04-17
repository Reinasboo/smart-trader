/**
 * Market Scanner
 * Real-time scanning of SOL trending tokens with strategy evaluation
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export class MarketScanner {
  constructor(gmgnClient) {
    this.gmgnClient = gmgnClient;
    this.scannedTokens = new Set(); // Avoid duplicate signals
    this.tokenCache = new Map();
  }

  /**
   * Scan market for trading signals
   * @param {Object} strategy - Trading strategy parameters
   * @returns {Promise<Array>} Array of trading signals
   */
  async scan(strategy) {
    try {
      // Get trending tokens from GMGN
      const trendingTokens = await this.gmgnClient.getTrendingTokens();

      if (!trendingTokens || trendingTokens.length === 0) {
        return [];
      }

      const signals = [];

      // Evaluate each token against strategy
      for (const token of trendingTokens) {
        try {
          const signal = await this.evaluateToken(token, strategy);
          
          if (signal && !this.scannedTokens.has(token.mint)) {
            signals.push(signal);
            this.scannedTokens.add(token.mint);
            
            // Clear from cache after 1 hour to allow re-entry
            setTimeout(() => {
              this.scannedTokens.delete(token.mint);
            }, 3600000);
          }
        } catch (error) {
          console.error(`Error evaluating token ${token.symbol}:`, error.message);
        }
      }

      return signals;
    } catch (error) {
      console.error('Market scan error:', error);
      return [];
    }
  }

  /**
   * Evaluate single token against strategy
   * @param {Object} token - Token data from GMGN
   * @param {Object} strategy - Strategy parameters
   * @returns {Promise<Object|null>} Trading signal or null if doesn't match
   */
  async evaluateToken(token, strategy) {
    // Skip if already cached from recent trades
    if (this.scannedTokens.has(token.mint)) {
      return null;
    }

    try {
      // Fetch detailed token info
      const tokenInfo = await this.gmgnClient.getTokenInfo(token.mint);
      const priceData = await this.gmgnClient.getTokenPrice(token.mint);
      const volume = await this.gmgnClient.getTradingVolume(token.mint, '24h');
      const smartMoneyHolders = await this.gmgnClient.getSmartMoneyHolders(token.mint);
      const kolHoldings = await this.gmgnClient.getKOLHoldings(token.mint);

      // Extract key metrics
      const metrics = {
        tokenMint: token.mint,
        tokenSymbol: token.symbol,
        tokenName: token.name,
        price: priceData.currentPrice || 0,
        priceChange1h: priceData.priceChange1h || 0,
        priceChange5m: priceData.priceChange5m || 0,
        priceChange24h: priceData.priceChange24h || 0,
        volume24h: volume,
        marketCap: tokenInfo.marketCap || 0,
        holders: tokenInfo.holders || 0,
        smartMoneyCount: smartMoneyHolders?.length || 0,
        kolCount: kolHoldings?.length || 0,
      };

      // Strategy evaluation
      const passed = this.evaluateStrategy(metrics, strategy);

      if (passed) {
        return {
          ...metrics,
          score: this.calculateScore(metrics, strategy),
          timestamp: new Date(),
        };
      }

      return null;
    } catch (error) {
      console.error(`Error fetching data for ${token.symbol}:`, error.message);
      return null;
    }
  }

  /**
   * Evaluate if token matches all strategy conditions
   * @param {Object} metrics - Token metrics
   * @param {Object} strategy - Strategy parameters
   * @returns {boolean} Whether token matches strategy
   */
  evaluateStrategy(metrics, strategy) {
    // Check all conditions - ALL must pass
    const conditions = {
      kolCount: metrics.kolCount >= strategy.kolMinCount,
      smartMoneyCount: metrics.smartMoneyCount >= strategy.smartMoneyMinCount,
      priceChange: Math.abs(metrics.priceChange5m) >= strategy.priceChangeMinPercent,
      volume: metrics.volume24h >= strategy.minVolume,
      positivePrice: metrics.priceChange5m > 0, // Only buy on uptrend
    };

    // Log evaluation for debugging
    console.log(`📊 Evaluating ${metrics.tokenSymbol}:`);
    console.log(`   KOL: ${metrics.kolCount}/${strategy.kolMinCount} ✓`, conditions.kolCount ? '✅' : '❌');
    console.log(`   Smart Money: ${metrics.smartMoneyCount}/${strategy.smartMoneyMinCount} ✓`, conditions.smartMoneyCount ? '✅' : '❌');
    console.log(`   5m Change: ${metrics.priceChange5m.toFixed(2)}%/${strategy.priceChangeMinPercent}%`, conditions.priceChange ? '✅' : '❌');
    console.log(`   Volume: $${(metrics.volume24h / 1000).toFixed(1)}K/$${(strategy.minVolume / 1000).toFixed(1)}K`, conditions.volume ? '✅' : '❌');
    console.log(`   Direction: ${metrics.priceChange5m > 0 ? '📈' : '📉'}`, conditions.positivePrice ? '✅' : '❌');

    return Object.values(conditions).every(c => c);
  }

  /**
   * Calculate opportunity score (0-100)
   * Higher score = better opportunity
   * @param {Object} metrics - Token metrics
   * @param {Object} strategy - Strategy parameters
   * @returns {number} Score 0-100
   */
  calculateScore(metrics, strategy) {
    let score = 50; // Base score

    // KOL factor (0-15 points)
    const kolScore = Math.min(15, (metrics.kolCount / strategy.kolMinCount) * 10);
    score += kolScore;

    // Smart Money factor (0-15 points)
    const smartMoneyScore = Math.min(15, (metrics.smartMoneyCount / strategy.smartMoneyMinCount) * 10);
    score += smartMoneyScore;

    // Price momentum (0-15 points)
    const momentumScore = Math.min(15, (metrics.priceChange5m / 20) * 10);
    score += Math.max(0, momentumScore);

    // Volume factor (0-10 points)
    const volumeScore = Math.min(10, (metrics.volume24h / (strategy.minVolume * 2)) * 5);
    score += volumeScore;

    // Market cap stability (-5 to +5 points)
    if (metrics.marketCap > 1000000) score += 5;
    else if (metrics.marketCap < 100000) score -= 5;

    return Math.min(100, Math.max(0, score));
  }

  /**
   * Get scanner statistics
   * @returns {Object} Scanner stats
   */
  getStats() {
    return {
      tokensScanned: this.scannedTokens.size,
      cacheSize: this.tokenCache.size,
    };
  }
}
