/**
 * GMGN Skills Integration
 * Wrapper functions for executing gmgn-cli commands
 */

import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

export class GMGNSkills {
  constructor(apiKey) {
    this.apiKey = apiKey;
    process.env.GMGN_API_KEY = apiKey;
  }

  /**
   * Execute gmgn-cli command
   * @param {string} command - Full gmgn-cli command
   * @returns {Promise<Object>} Parsed JSON response
   */
  async execSkill(command) {
    try {
      const fullCommand = `gmgn-cli ${command} --raw`;
      const { stdout, stderr } = await execAsync(fullCommand);
      
      if (stderr && stderr.includes('error')) {
        throw new Error(`GMGN CLI error: ${stderr}`);
      }

      // Parse JSON response
      return JSON.parse(stdout);
    } catch (error) {
      console.error(`Skill execution failed: ${error.message}`);
      throw error;
    }
  }

  /**
   * Get trending SOL tokens using gmgn-market skill
   * @param {string} interval - Time interval: 1m, 5m, 1h, 6h, 24h
   * @param {number} limit - Number of results (max 100)
   * @returns {Promise<Array>} Trending tokens
   */
  async getTrendingTokens(interval = '1h', limit = 50) {
    try {
      const response = await this.execSkill(
        `market trending --chain sol --interval ${interval} --limit ${limit}`
      );
      return response.data?.rank || [];
    } catch (error) {
      console.error('Failed to get trending tokens:', error.message);
      return [];
    }
  }

  /**
   * Get K-line (candlestick) data for a token
   * @param {string} tokenAddress - Token mint address
   * @param {string} resolution - Candle resolution: 1m, 5m, 15m, 1h, 4h, 1d
   * @param {number} fromTime - Start time (Unix seconds)
   * @param {number} toTime - End time (Unix seconds)
   * @returns {Promise<Object>} OHLCV data
   */
  async getTokenKline(tokenAddress, resolution = '5m', fromTime = null, toTime = null) {
    try {
      let command = `market kline --chain sol --address ${tokenAddress} --resolution ${resolution}`;
      
      if (fromTime) command += ` --from ${fromTime}`;
      if (toTime) command += ` --to ${toTime}`;

      const response = await this.execSkill(command);
      return response.data?.list || [];
    } catch (error) {
      console.error(`Failed to get kline data for ${tokenAddress}:`, error.message);
      return [];
    }
  }

  /**
   * Get smart money and KOL activity for a token
   * @param {string} tokenAddress - Token mint address
   * @returns {Promise<Object>} Smart money activity
   */
  async getSmartMoneyActivity(tokenAddress) {
    try {
      // Query market signal data for this token
      const response = await this.execSkill(
        `market signal --chain sol --mc-min 1000`
      );
      
      // Filter for this token
      const signals = response.data || [];
      return signals.filter(s => s.token_address === tokenAddress);
    } catch (error) {
      console.error(`Failed to get smart money activity:`, error.message);
      return [];
    }
  }

  /**
   * Get wallet holdings and P&L using gmgn-portfolio skill
   * @param {string} walletAddress - Wallet address
   * @returns {Promise<Object>} Holdings data
   */
  async getWalletHoldings(walletAddress) {
    try {
      const response = await this.execSkill(
        `portfolio holdings --chain sol --wallet ${walletAddress}`
      );
      return response.data?.holdings || [];
    } catch (error) {
      console.error(`Failed to get wallet holdings:`, error.message);
      return [];
    }
  }

  /**
   * Get wallet trading stats
   * @param {string} walletAddress - Wallet address
   * @param {string} period - Stats period: 7d, 30d
   * @returns {Promise<Object>} Trading stats
   */
  async getWalletStats(walletAddress, period = '7d') {
    try {
      const response = await this.execSkill(
        `portfolio stats --chain sol --wallet ${walletAddress} --period ${period}`
      );
      return response.data || {};
    } catch (error) {
      console.error(`Failed to get wallet stats:`, error.message);
      return {};
    }
  }

  /**
   * Track smart money trades using gmgn-track skill
   * @param {number} limit - Number of recent trades
   * @returns {Promise<Array>} Smart money trades
   */
  async trackSmartMoney(limit = 50) {
    try {
      const response = await this.execSkill(
        `track smartmoney --chain sol --limit ${limit}`
      );
      return response.data?.list || [];
    } catch (error) {
      console.error('Failed to track smart money:', error.message);
      return [];
    }
  }

  /**
   * Track KOL trades
   * @param {number} limit - Number of recent trades
   * @returns {Promise<Array>} KOL trades
   */
  async trackKOLs(limit = 50) {
    try {
      const response = await this.execSkill(
        `track kol --chain sol --limit ${limit}`
      );
      return response.data?.list || [];
    } catch (error) {
      console.error('Failed to track KOLs:', error.message);
      return [];
    }
  }

  /**
   * Get newly launched tokens (trenches) - for new token discovery
   * @param {string} type - Token stage: new_creation, near_completion, completed
   * @param {number} limit - Number of results
   * @returns {Promise<Array>} Newly launched tokens
   */
  async getNewlyLaunchedTokens(type = 'new_creation', limit = 50) {
    try {
      const response = await this.execSkill(
        `market trenches --chain sol --type ${type} --limit ${limit} --filter-preset smart-money`
      );
      
      // Combine all categories
      const result = [];
      if (response.data?.new_creation) result.push(...response.data.new_creation);
      if (response.data?.pump) result.push(...response.data.pump);
      if (response.data?.completed) result.push(...response.data.completed);
      
      return result;
    } catch (error) {
      console.error('Failed to get newly launched tokens:', error.message);
      return [];
    }
  }

  /**
   * Check if gmgn-cli is installed and configured
   * @returns {Promise<boolean>} True if ready
   */
  async checkSetup() {
    try {
      const { stdout } = await execAsync('gmgn-cli --version');
      console.log('✅ GMGN CLI found:', stdout.trim());
      
      // Test API key
      const response = await this.execSkill('portfolio info');
      if (response.data) {
        console.log('✅ GMGN API Key configured');
        return true;
      }
    } catch (error) {
      console.error('❌ GMGN CLI setup incomplete:', error.message);
      console.log('Install with: npm install -g gmgn-cli');
      return false;
    }
  }
}

export default GMGNSkills;
