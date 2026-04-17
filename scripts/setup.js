#!/usr/bin/env node

/**
 * Setup Script
 * Initializes the SmartTrader environment with strategy selection
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import readline from 'readline';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.join(__dirname, '..');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

const question = (prompt) => {
  return new Promise((resolve) => {
    rl.question(prompt, resolve);
  });
};

const strategies = {
  'small-scalp': {
    name: 'Small Portfolio Scalper',
    description: 'For <1 SOL: 10-15% quick wins, high frequency',
    recommended: true,
    config: {
      KOL_MIN_COUNT: 1,
      SMART_MONEY_MIN_COUNT: 2,
      PRICE_CHANGE_MIN_PERCENT: 3,
      MIN_VOLUME: 500,
      DEFAULT_BUY_AMOUNT: 0.05,
      TAKE_PROFIT_PERCENT: 12,
      STOP_LOSS_PERCENT: 8,
      MAX_CONCURRENT_TRADES: 8,
    }
  },
  'small-aggressive': {
    name: 'Small Portfolio Aggressive',
    description: 'For <1 SOL: higher-risk, faster compounding',
    recommended: false,
    config: {
      KOL_MIN_COUNT: 1,
      SMART_MONEY_MIN_COUNT: 1,
      PRICE_CHANGE_MIN_PERCENT: 5,
      MIN_VOLUME: 300,
      DEFAULT_BUY_AMOUNT: 0.03,
      TAKE_PROFIT_PERCENT: 15,
      STOP_LOSS_PERCENT: 6,
      MAX_CONCURRENT_TRADES: 10,
    }
  },
  'small-conservative': {
    name: 'Small Portfolio Conservative',
    description: 'For <1 SOL: steady growth, minimize losses',
    recommended: false,
    config: {
      KOL_MIN_COUNT: 2,
      SMART_MONEY_MIN_COUNT: 2,
      PRICE_CHANGE_MIN_PERCENT: 2,
      MIN_VOLUME: 1000,
      DEFAULT_BUY_AMOUNT: 0.02,
      TAKE_PROFIT_PERCENT: 10,
      STOP_LOSS_PERCENT: 10,
      MAX_CONCURRENT_TRADES: 5,
    }
  },
  'smartmoney': {
    name: 'Smart Money Follower',
    description: 'High-conviction whale tracking (for any size)',
    recommended: false,
    config: {
      KOL_MIN_COUNT: 0,
      SMART_MONEY_MIN_COUNT: 4,
      PRICE_CHANGE_MIN_PERCENT: 1,
      MIN_VOLUME: 2000,
      DEFAULT_BUY_AMOUNT: 0.1,
      TAKE_PROFIT_PERCENT: 60,
      STOP_LOSS_PERCENT: 15,
      MAX_CONCURRENT_TRADES: 5,
    }
  },
  'custom': {
    name: 'Custom Configuration',
    description: 'Define your own parameters',
    recommended: false,
    config: null,
  }
};

async function selectStrategy() {
  console.log('\n🎯 Select Your Trading Strategy:\n');
  
  const strategyList = Object.entries(strategies).map(([key, val], idx) => {
    const rec = val.recommended ? ' ⭐ RECOMMENDED' : '';
    console.log(`${idx + 1}. ${val.name}${rec}`);
    console.log(`   ${val.description}\n`);
    return key;
  });

  const choice = await question('Choose strategy (1-5): ');
  const selectedIdx = parseInt(choice) - 1;
  
  if (selectedIdx < 0 || selectedIdx >= strategyList.length) {
    console.log('Invalid choice');
    process.exit(1);
  }

  return strategyList[selectedIdx];
}

async function setup() {
  console.log('\n🚀 SmartTrader Advanced Setup\n');

  // Check if .env exists
  const envPath = path.join(projectRoot, '.env');
  if (fs.existsSync(envPath)) {
    console.log('✅ .env file already exists');
    const overwrite = await question('Overwrite existing configuration? (y/N): ');
    if (overwrite.toLowerCase() !== 'y') {
      console.log('Setup cancelled.');
      rl.close();
      return;
    }
  }

  // Collect API keys
  console.log('\n📋 API Configuration:\n');

  const gmgnApiKey = await question('GMGN API Key (from gmgn.ai/ai): ');
  const walletAddress = await question('Solana Wallet Address: ');
  const network = await question('Network (mainnet-beta/devnet) [mainnet-beta]: ') || 'mainnet-beta';

  // Select strategy
  const selectedStrategy = await selectStrategy();
  const stratConfig = strategies[selectedStrategy];
  const config = stratConfig.config;

  console.log(`\n✅ Strategy Selected: ${stratConfig.name}`);

  // Customize if not custom
  let customConfig = config;
  if (selectedStrategy !== 'custom') {
    const customize = await question('Customize parameters? (y/N): ');
    if (customize.toLowerCase() === 'y') {
      console.log('\n⚙️  Custom Parameters:\n');
      customConfig = { ...config };

      for (const [key, val] of Object.entries(config)) {
        const newVal = await question(`${key} [${val}]: `);
        customConfig[key] = isNaN(newVal) ? newVal : newVal ? parseFloat(newVal) : val;
      }
    }
  } else {
    console.log('\n⚙️  Custom Parameters:\n');
    customConfig = {};

    const kolCount = await question('KOL Min Count [1]: ') || '1';
    const smartMoneyCount = await question('Smart Money Min Count [2]: ') || '2';
    const priceChange = await question('Min Price Change % [3]: ') || '3';
    const minVolume = await question('Min Volume $ [500]: ') || '500';
    const buyAmount = await question('Default Buy Amount SOL [0.05]: ') || '0.05';
    const tp = await question('Take Profit % [12]: ') || '12';
    const sl = await question('Stop Loss % [8]: ') || '8';

    customConfig = {
      KOL_MIN_COUNT: parseInt(kolCount),
      SMART_MONEY_MIN_COUNT: parseInt(smartMoneyCount),
      PRICE_CHANGE_MIN_PERCENT: parseFloat(priceChange),
      MIN_VOLUME: parseFloat(minVolume),
      DEFAULT_BUY_AMOUNT: parseFloat(buyAmount),
      TAKE_PROFIT_PERCENT: parseFloat(tp),
      STOP_LOSS_PERCENT: parseFloat(sl),
      MAX_CONCURRENT_TRADES: 8,
    };
  }

  // Create .env file
  const envContent = `# GMGN API Configuration
GMGN_API_KEY=${gmgnApiKey}

# Solana Configuration
WALLET_ADDRESS=${walletAddress}
NETWORK=${network}

# Trading Strategy
STRATEGY=${selectedStrategy}
STRATEGY_NAME=${stratConfig.name}

# Trading Parameters
KOL_MIN_COUNT=${customConfig.KOL_MIN_COUNT}
SMART_MONEY_MIN_COUNT=${customConfig.SMART_MONEY_MIN_COUNT}
PRICE_CHANGE_MIN_PERCENT=${customConfig.PRICE_CHANGE_MIN_PERCENT}
MIN_VOLUME=${customConfig.MIN_VOLUME}
DEFAULT_BUY_AMOUNT=${customConfig.DEFAULT_BUY_AMOUNT}

# Risk Management
TAKE_PROFIT_PERCENT=${customConfig.TAKE_PROFIT_PERCENT}
STOP_LOSS_PERCENT=${customConfig.STOP_LOSS_PERCENT}
SLIPPAGE_PERCENT=1.5
ANTI_MEV_ENABLED=true
PRIORITY_FEE_LAMPORTS=1000000
MAX_CONCURRENT_TRADES=${customConfig.MAX_CONCURRENT_TRADES}

# Scanning & Monitoring
SCAN_INTERVAL_MS=1000
POSITION_CHECK_INTERVAL_MS=5000
REPORT_INTERVAL_MS=300000

# Network
NETWORK=${network}
`;

  fs.writeFileSync(envPath, envContent, 'utf8');

  console.log('\n✅ Configuration saved to .env\n');
  console.log(`📝 Strategy: ${stratConfig.name}`);
  console.log('   Parameters set based on your selection.\n');
  
  console.log('🚀 Next steps:');
  console.log('   1. Review settings: cat .env');
  console.log('   2. Install deps: npm install');
  console.log('   3. Start trading: npm start');
  console.log('   4. Monitor: npm run dashboard\n');

  // Create logs directory
  const logsDir = path.join(projectRoot, 'logs');
  if (!fs.existsSync(logsDir)) {
    fs.mkdirSync(logsDir, { recursive: true });
  }

  console.log('📚 Read more:');
  console.log('   SETUP_GUIDE.md - General setup');
  console.log('   SMALL_PORTFOLIO_STRATEGY.md - Small account optimization\n');

  rl.close();
}

setup().catch(error => {
  console.error('Setup failed:', error);
  process.exit(1);
});
