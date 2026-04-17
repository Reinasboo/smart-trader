/**
 * GMGN API Client
 * Handles all communication with GMGN API for market data and trading
 */

export class GMGNClient {
  constructor(apiKey) {
    if (!apiKey) {
      throw new Error('GMGN API key is required');
    }
    this.apiKey = apiKey;
    this.baseUrl = 'https://api.gmgn.ai/v1';
    this.rateLimit = {
      requestsPerSecond: 10,
      requestQueue: [],
      lastReset: Date.now(),
    };
  }

  async request(endpoint, options = {}) {
    // Rate limiting
    await this.checkRateLimit();

    const url = `${this.baseUrl}${endpoint}`;
    
    const headers = {
      'Authorization': `Bearer ${this.apiKey}`,
      'Content-Type': 'application/json',
      ...options.headers,
    };

    try {
      const response = await fetch(url, {
        method: options.method || 'GET',
        headers,
        body: options.body ? JSON.stringify(options.body) : undefined,
      });

      if (!response.ok) {
        throw new Error(`GMGN API error: ${response.status} ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      console.error(`API request failed: ${error.message}`);
      throw error;
    }
  }

  async checkRateLimit() {
    const now = Date.now();
    const timeSinceReset = now - this.rateLimit.lastReset;

    if (timeSinceReset >= 1000) {
      this.rateLimit.requestQueue = [];
      this.rateLimit.lastReset = now;
    }

    if (this.rateLimit.requestQueue.length >= this.rateLimit.requestsPerSecond) {
      const waitTime = 1000 - timeSinceReset;
      if (waitTime > 0) {
        await new Promise(resolve => setTimeout(resolve, waitTime));
        this.rateLimit.requestQueue = [];
        this.rateLimit.lastReset = Date.now();
      }
    }

    this.rateLimit.requestQueue.push(now);
  }

  /**
   * Get trending SOL tokens
   * @returns {Promise<Array>} Array of trending tokens with metadata
   */
  async getTrendingTokens() {
    try {
      const response = await this.request('/market/trending', {
        method: 'GET',
      });

      return response.data || [];
    } catch (error) {
      console.error('Failed to fetch trending tokens:', error);
      return [];
    }
  }

  /**
   * Get detailed token information
   * @param {string} tokenMint - Token mint address
   * @returns {Promise<Object>} Token details including holders, volume, etc
   */
  async getTokenInfo(tokenMint) {
    try {
      const response = await this.request(`/market/token/${tokenMint}`);
      return response.data || {};
    } catch (error) {
      console.error(`Failed to fetch token info for ${tokenMint}:`, error);
      return {};
    }
  }

  /**
   * Get smart money holders for a token
   * @param {string} tokenMint - Token mint address
   * @returns {Promise<Array>} Array of smart money wallet addresses
   */
  async getSmartMoneyHolders(tokenMint) {
    try {
      const response = await this.request(`/market/token/${tokenMint}/holders`);
      return response.data?.smartMoney || [];
    } catch (error) {
      console.error(`Failed to fetch smart money holders:`, error);
      return [];
    }
  }

  /**
   * Get KOL (Key Opinion Leader) holdings
   * @param {string} tokenMint - Token mint address
   * @returns {Promise<Array>} Array of KOL holders
   */
  async getKOLHoldings(tokenMint) {
    try {
      const response = await this.request(`/market/token/${tokenMint}/kol`);
      return response.data?.kols || [];
    } catch (error) {
      console.error(`Failed to fetch KOL holdings:`, error);
      return [];
    }
  }

  /**
   * Get OHLCV data for a token
   * @param {string} tokenMint - Token mint address
   * @param {string} interval - Time interval (1m, 5m, 15m, 1h, etc)
   * @returns {Promise<Array>} OHLCV candles
   */
  async getOHLCV(tokenMint, interval = '5m') {
    try {
      const response = await this.request(`/market/token/${tokenMint}/ohlcv`, {
        method: 'GET',
      });
      return response.data || [];
    } catch (error) {
      console.error(`Failed to fetch OHLCV data:`, error);
      return [];
    }
  }

  /**
   * Get token price
   * @param {string} tokenMint - Token mint address
   * @returns {Promise<Object>} Price data including current price, 24h change
   */
  async getTokenPrice(tokenMint) {
    try {
      const response = await this.request(`/market/token/${tokenMint}/price`);
      return response.data || {};
    } catch (error) {
      console.error(`Failed to fetch token price:`, error);
      return {};
    }
  }

  /**
   * Execute a buy order
   * @param {string} tokenMint - Token mint address
   * @param {number} amount - Amount in SOL to spend
   * @param {Object} options - Trading options (slippage, antiMEV, etc)
   * @returns {Promise<Object>} Transaction result
   */
  async buyToken(tokenMint, amount, options = {}) {
    try {
      const response = await this.request('/trading/buy', {
        method: 'POST',
        body: {
          tokenMint,
          amount,
          slippage: options.slippage || 1.0,
          antiMEV: options.antiMEV || true,
          priorityFee: options.priorityFee || 1000000,
          wallet: options.wallet,
        },
      });

      return response.data || {};
    } catch (error) {
      console.error(`Failed to execute buy order:`, error);
      throw error;
    }
  }

  /**
   * Execute a sell order
   * @param {string} tokenMint - Token mint address
   * @param {number} amount - Amount of tokens to sell
   * @param {Object} options - Trading options
   * @returns {Promise<Object>} Transaction result
   */
  async sellToken(tokenMint, amount, options = {}) {
    try {
      const response = await this.request('/trading/sell', {
        method: 'POST',
        body: {
          tokenMint,
          amount,
          slippage: options.slippage || 1.0,
          antiMEV: options.antiMEV || true,
          priorityFee: options.priorityFee || 1000000,
          wallet: options.wallet,
        },
      });

      return response.data || {};
    } catch (error) {
      console.error(`Failed to execute sell order:`, error);
      throw error;
    }
  }

  /**
   * Set a take-profit order
   * @param {string} tokenMint - Token mint address
   * @param {number} targetPrice - Target price to sell at
   * @param {number} amount - Amount to sell
   * @returns {Promise<Object>} Order result
   */
  async setTakeProfit(tokenMint, targetPrice, amount) {
    try {
      const response = await this.request('/trading/take-profit', {
        method: 'POST',
        body: {
          tokenMint,
          targetPrice,
          amount,
        },
      });

      return response.data || {};
    } catch (error) {
      console.error(`Failed to set take-profit:`, error);
      throw error;
    }
  }

  /**
   * Set a stop-loss order
   * @param {string} tokenMint - Token mint address
   * @param {number} stopPrice - Price to cut losses
   * @param {number} amount - Amount to sell
   * @returns {Promise<Object>} Order result
   */
  async setStopLoss(tokenMint, stopPrice, amount) {
    try {
      const response = await this.request('/trading/stop-loss', {
        method: 'POST',
        body: {
          tokenMint,
          stopPrice,
          amount,
        },
      });

      return response.data || {};
    } catch (error) {
      console.error(`Failed to set stop-loss:`, error);
      throw error;
    }
  }

  /**
   * Get trading volume
   * @param {string} tokenMint - Token mint address
   * @param {string} interval - Time interval
   * @returns {Promise<number>} Trading volume
   */
  async getTradingVolume(tokenMint, interval = '24h') {
    try {
      const response = await this.request(`/market/token/${tokenMint}/volume`);
      return response.data?.volume || 0;
    } catch (error) {
      console.error(`Failed to fetch trading volume:`, error);
      return 0;
    }
  }
}
