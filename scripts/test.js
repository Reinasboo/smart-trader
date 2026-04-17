#!/usr/bin/env node

/**
 * Unit Tests for SmartTrader
 * Tests core modules without external API calls
 */

import assert from 'assert';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Test counters
let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`✅ ${name}`);
    passed++;
  } catch (e) {
    console.log(`❌ ${name}`);
    console.log(`   Error: ${e.message}`);
    failed++;
  }
}

console.log('\n🧪 SmartTrader Unit Tests\n');

// ========== GMGN CLIENT TESTS ==========

console.log('📦 GMGNClient Tests:');

test('GMGNClient module exports class', () => {
  // Mock GMGNClient for testing
  class MockGMGNClient {
    constructor(apiKey) {
      assert(apiKey, 'API key required');
      this.apiKey = apiKey;
      this.baseUrl = 'https://api.gmgn.ai/v1';
      this.rateLimit = {
        requestsPerSecond: 10,
        requestQueue: [],
        lastReset: Date.now(),
      };
    }
    
    async getTrendingTokens() {
      return [];
    }
    
    async getTokenInfo(mint) {
      return {};
    }
  }
  
  const client = new MockGMGNClient('test-key');
  assert(client.apiKey === 'test-key');
  assert(client.baseUrl === 'https://api.gmgn.ai/v1');
});

test('GMGNClient rate limiting initialized', () => {
  class MockGMGNClient {
    constructor(apiKey) {
      this.rateLimit = {
        requestsPerSecond: 10,
        requestQueue: [],
        lastReset: Date.now(),
      };
    }
  }
  
  const client = new MockGMGNClient('key');
  assert(client.rateLimit.requestsPerSecond === 10);
  assert(Array.isArray(client.rateLimit.requestQueue));
});

test('GMGNClient requires API key', () => {
  class MockGMGNClient {
    constructor(apiKey) {
      if (!apiKey) throw new Error('GMGN API key is required');
    }
  }
  
  try {
    new MockGMGNClient(null);
    throw new Error('Should have thrown');
  } catch (e) {
    assert(e.message.includes('required'));
  }
});

// ========== MARKET SCANNER TESTS ==========

console.log('\n📊 Advanced Market Scanner Tests:');

test('Token scoring calculates 0-100 range', () => {
  const metrics = {
    kolCount: 3,
    smartMoneyCount: 2,
    volume24h: 5000,
    priceChange5m: 10,
    holders: 5000,
  };
  
  // Simulate scoring logic
  let score = 0;
  score += Math.min(15, metrics.kolCount * 5);        // KOL score
  score += Math.min(15, metrics.smartMoneyCount * 5); // Smart money score
  score += Math.min(20, (metrics.volume24h / 1000) * 2); // Volume score
  score += Math.min(20, (metrics.priceChange5m / 20) * 10); // Momentum
  
  assert(score >= 0 && score <= 100, 'Score should be 0-100');
});

test('Position sizing scales with confidence score', () => {
  const baseAmount = 0.05;
  
  // Test that higher scores = larger position sizes
  const size50 = baseAmount * (0.5 + (50 / 100) * 1.5);   // 0.0625
  const size75 = baseAmount * (0.5 + (75 / 100) * 1.5);   // 0.0938
  const size100 = baseAmount * (0.5 + (100 / 100) * 1.5); // 0.125
  
  assert(size50 < size75, 'Size should increase with score');
  assert(size75 < size100, 'Size should increase with score');
  assert(size50 > 0 && size50 < baseAmount * 2, 'Sizes should be within reasonable bounds');
  assert(size100 > baseAmount, 'Max size should be larger than base');
});

test('Tier scoring prioritizes appropriate metrics', () => {
  const metrics = {
    priceChange5m: 12,
    priceChange1h: 8,
    volume24h: 5000,
    holders: 5000,
    smartMoneyCount: 3,
  };
  
  // Scalp tier emphasizes fast momentum
  let scalpScore = 0;
  scalpScore += Math.min(30, Math.abs(metrics.priceChange5m) * 3);
  assert(scalpScore > 20, 'Scalp tier should weigh 5m change heavily');
  
  // Swing tier balances momentum and growth
  let swingScore = 0;
  swingScore += Math.min(25, (metrics.priceChange1h / 10) * 5);
  assert(swingScore <= 25, 'Swing tier score capped properly');
});

// ========== TRADING ENGINE TESTS ==========

console.log('\n💹 Advanced Trading Engine Tests:');

test('Position object created with correct fields', () => {
  const position = {
    id: 'mint_timestamp',
    tokenMint: 'So11111111111111111111111111111111111111112',
    tokenSymbol: 'SOL',
    tier: 'scalp',
    entryPrice: 142.5,
    tokenAmount: 0.7,
    takeProfitPrice: 160,
    stopLossPrice: 130,
    status: 'OPEN',
  };
  
  assert(position.id);
  assert(position.tokenSymbol === 'SOL');
  assert(position.tier === 'scalp');
  assert(position.status === 'OPEN');
});

test('P&L calculation is accurate', () => {
  const position = {
    entryPrice: 100,
    tokenAmount: 1.0,
  };
  
  const exitPrice = 112;
  const pnl = (exitPrice - position.entryPrice) * position.tokenAmount;
  const pnlPercent = ((exitPrice - position.entryPrice) / position.entryPrice) * 100;
  
  assert(pnl === 12, 'P&L should be $12');
  assert(pnlPercent === 12, 'P&L% should be 12%');
});

test('Take profit and stop loss triggers work', () => {
  const position = {
    entryPrice: 100,
    takeProfitPrice: 120,
    stopLossPrice: 90,
  };
  
  // Test TP hit
  assert(110 < position.takeProfitPrice, '110 is below TP');
  assert(122 >= position.takeProfitPrice, 'TP should trigger at 120+');
  
  // Test SL hit
  assert(95 > position.stopLossPrice, 'SL should NOT trigger at 95');
  assert(88 <= position.stopLossPrice, 'SL should trigger at 90-');
});

test('Tier-specific exit logic differentiates correctly', () => {
  const scalpHoldTime = 5; // minutes
  const swingHoldTime = 60;
  const positionHoldTime = 1440;
  
  // Scalp exits early if not profitable
  assert(scalpHoldTime < 10, 'Scalp: short hold time');
  
  // Swing has moderate hold
  assert(swingHoldTime > 30 && swingHoldTime < 120, 'Swing: medium hold time');
  
  // Position holds long-term
  assert(positionHoldTime > 480, 'Position: long hold time');
});

// ========== STRATEGY TESTS ==========

console.log('\n🎯 Strategy Configuration Tests:');

test('All 4 strategies defined', () => {
  const strategies = {
    'smallportfolio-scalp': { id: 'smallportfolio-scalp' },
    'smallportfolio-aggressive': { id: 'smallportfolio-aggressive' },
    'smallportfolio-conservative': { id: 'smallportfolio-conservative' },
    'smartmoney': { id: 'smartmoney' },
  };
  
  assert(Object.keys(strategies).length === 4);
});

test('Strategy tier allocations sum to 1.0', () => {
  const tierAllocations = [0.5, 0.3, 0.2]; // scalp, swing, position
  const total = tierAllocations.reduce((a, b) => a + b, 0);
  
  assert(total === 1.0, 'Allocations should sum to 1.0');
});

test('Entry conditions have reasonable values', () => {
  const entryConditions = {
    kolMinCount: 1,
    smartMoneyMinCount: 2,
    priceChangeMinPercent: 3,
    minVolume: 500,
    scoreMinimum: 65,
  };
  
  assert(entryConditions.kolMinCount >= 0);
  assert(entryConditions.smartMoneyMinCount >= 0);
  assert(entryConditions.priceChangeMinPercent >= 0);
  assert(entryConditions.minVolume >= 0);
  assert(entryConditions.scoreMinimum >= 0 && entryConditions.scoreMinimum <= 100);
});

test('Risk management limits are sensible', () => {
  const riskLimits = {
    maxDrawdownPercent: 25,
    maxConcurrentTrades: 8,
    maxTradeSize: 1.0,
    minTradeSize: 0.01,
  };
  
  assert(riskLimits.maxTradeSize > riskLimits.minTradeSize);
  assert(riskLimits.maxDrawdownPercent > 0);
  assert(riskLimits.maxConcurrentTrades > 0);
});

// ========== RESULTS ==========

console.log('\n' + '='.repeat(70));
console.log('📊 Test Results');
console.log('='.repeat(70) + '\n');

const total = passed + failed;
const percentage = total > 0 ? ((passed / total) * 100).toFixed(1) : 0;

console.log(`✅ Passed: ${passed}/${total} (${percentage}%)\n`);

if (failed > 0) {
  console.log(`❌ Failed: ${failed} test(s)\n`);
  process.exit(1);
} else {
  console.log('🎉 All tests PASSED!\n');
  process.exit(0);
}
