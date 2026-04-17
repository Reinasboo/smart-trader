/**
 * Enhanced Market Scanner with Tiered Strategy Support
 * Optimized for small portfolios with confidence-based position sizing
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export class AdvancedMarketScanner {
  constructor(gmgnClient, strategyConfig) {
    this.gmgnClient = gmgnClient;
    this.strategyConfig = strategyConfig;
    this.scannedTokens = new Map(); // {mint: {timestamp, tier, score}}
    this.tokenCache = new Map();
  }

  /**
   * Scan market for multi-tier trading opportunities
   * @param {Object} strategy - Selected strategy config
   * @returns {Promise<Array>} Array of tiered trading signals
   */
  async scan(strategy) {
    try {
      const trendingTokens = await this.gmgnClient.getTrendingTokens();

      if (!trendingTokens || trendingTokens.length === 0) {
        return [];
      }

      const signals = [];

      // Evaluate each token for all tiers
      for (const token of trendingTokens) {
        try {
          const tieredSignals = await this.evaluateTokenForAllTiers(token, strategy);
          
          if (tieredSignals.length > 0) {
            signals.push(...tieredSignals);
          }
        } catch (error) {
          console.error(`Error evaluating ${token.symbol}:`, error.message);
        }
      }

      // Sort by score, highest first
      signals.sort((a, b) => b.score - a.score);

      return signals;
    } catch (error) {
      console.error('Market scan error:', error);
      return [];
    }
  }

  /**
   * Evaluate token for all three tiers (scalp/swing/position)
   * @param {Object} token - Token data
   * @param {Object} strategy - Strategy config with tiers
   * @returns {Promise<Array>} Signals for each matching tier
   */
  async evaluateTokenForAllTiers(token, strategy) {
    // Check if already traded recently (avoid duplicate entries)
    const cacheKey = token.mint;
    const cached = this.scannedTokens.get(cacheKey);
    
    if (cached && Date.now() - cached.timestamp < 60000) {
      // Avoid re-trading same token within 1 minute
      return [];
    }

    try {
      // Fetch token data
      const tokenInfo = await this.gmgnClient.getTokenInfo(token.mint);
      const priceData = await this.gmgnClient.getTokenPrice(token.mint);
      const volume = await this.gmgnClient.getTradingVolume(token.mint, '24h');
      const smartMoneyHolders = await this.gmgnClient.getSmartMoneyHolders(token.mint);
      const kolHoldings = await this.gmgnClient.getKOLHoldings(token.mint);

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

      // Calculate overall opportunity score
      const overallScore = this.calculateScore(metrics, strategy);

      if (overallScore < (strategy.entryConditions?.scoreMinimum || 60)) {
        return [];
      }

      // Evaluate for each tier
      const tierSignals = [];
      const tiers = strategy.tiers || {};

      for (const [tierName, tierConfig] of Object.entries(tiers)) {
        const tierScore = this.calculateTierScore(metrics, tierConfig, tierName);

        if (tierScore >= (strategy.entryConditions?.scoreMinimum || 60)) {
          tierSignals.push({
            tier: tierName,
            tierConfig,
            ...metrics,
            score: tierScore,
            overallScore,
            timestamp: new Date(),
            positionSize: this.calculatePositionSize(
              tierScore,
              tierConfig,
              strategy.positionSizing
            ),
          });
        }
      }

      // Cache the evaluation
      this.scannedTokens.set(cacheKey, {
        timestamp: Date.now(),
        tier: tierSignals[0]?.tier || 'none',
        score: overallScore,
      });

      return tierSignals;
    } catch (error) {
      console.error(`Error fetching data for ${token.symbol}:`, error.message);
      return [];
    }
  }

  /**
   * Calculate tier-specific opportunity score
   * @param {Object} metrics - Token metrics
   * @param {Object} tierConfig - Tier configuration
   * @param {string} tierName - Tier name (scalp/swing/position)
   * @returns {number} Score 0-100
   */
  calculateTierScore(metrics, tierConfig, tierName) {
    let score = 50;

    // Fast momentum for scalp tier
    if (tierName === 'scalp') {
      const momentumScore = Math.min(30, Math.abs(metrics.priceChange5m) * 3);
      score += momentumScore;

      const volumeScore = Math.min(20, (metrics.volume24h / 1000) * 2);
      score += volumeScore;
    }

    // Balanced approach for swing tier
    if (tierName === 'swing') {
      const momentumScore = Math.min(25, (metrics.priceChange1h / 10) * 5);
      score += Math.max(0, momentumScore);

      const holderScore = Math.min(15, (metrics.holders / 1000) * 2);
      score += holderScore;
    }

    // Long-term fundamentals for position tier
    if (tierName === 'position') {
      const marketCapScore = Math.min(20, Math.log(metrics.marketCap) / 10);
      score += marketCapScore;

      const holderScore = Math.min(20, (metrics.holders / 10000) * 10);
      score += holderScore;
    }

    // All tiers benefit from smart money
    const smartMoneyScore = Math.min(15, metrics.smartMoneyCount * 5);
    score += smartMoneyScore;

    return Math.min(100, Math.max(0, score));
  }

  /**
   * Calculate position size based on confidence score
   * Smaller positions for lower confidence, larger for high confidence
   * @param {number} score - Opportunity score 0-100
   * @param {Object} tierConfig - Tier configuration
   * @param {Object} positionSizingConfig - Position sizing rules
   * @returns {number} SOL amount to trade
   */
  calculatePositionSize(score, tierConfig, positionSizingConfig = {}) {
    const baseAmount = positionSizingConfig.baseAmount || 0.05;
    const maxTradeSize = positionSizingConfig.maxTradeSize || 0.5;
    const minTradeSize = positionSizingConfig.minTradeSize || 0.01;

    // Scale from 0.5x to 2x based on confidence
    // 50 score = 0.5x, 100 score = 2x
    const confidenceMultiplier = 0.5 + (score / 100) * 1.5;

    // Scale by tier allocation
    const tierAllocation = tierConfig.allocation || 0.33;

    let positionSize = baseAmount * confidenceMultiplier * tierAllocation;

    // Apply limits
    positionSize = Math.max(minTradeSize, Math.min(maxTradeSize, positionSize));

    return parseFloat(positionSize.toFixed(4));
  }

  /**
   * Calculate overall opportunity score (0-100)
   * @param {Object} metrics - Token metrics
   * @param {Object} strategy - Strategy config
   * @returns {number} Score
   */
  calculateScore(metrics, strategy) {
    const scoring = {
      kolWeight: 0.15,
      smartMoneyWeight: 0.35,
      volumeWeight: 0.2,
      momentumWeight: 0.2,
      holderGrowthWeight: 0.1,
    };

    let score = 0;

    // KOL score (0-100)
    const kolScore = Math.min(100, (metrics.kolCount / 5) * 100);
    score += kolScore * scoring.kolWeight;

    // Smart money score (0-100)
    const smartMoneyScore = Math.min(100, (metrics.smartMoneyCount / 10) * 100);
    score += smartMoneyScore * scoring.smartMoneyWeight;

    // Volume score (0-100)
    const volumeScore = Math.min(100, (metrics.volume24h / 5000) * 100);
    score += volumeScore * scoring.volumeWeight;

    // Momentum score (0-100)
    const momentumScore = Math.min(100, (Math.abs(metrics.priceChange5m) / 20) * 100);
    score += momentumScore * scoring.momentumWeight;

    // Holder growth (0-100)
    const holderScore = Math.min(100, (metrics.holders / 10000) * 100);
    score += holderScore * scoring.holderGrowthWeight;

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
      activeTiers: Array.from(this.scannedTokens.values())
        .reduce((acc, item) => {
          acc[item.tier] = (acc[item.tier] || 0) + 1;
          return acc;
        }, {}),
    };
  }
}
