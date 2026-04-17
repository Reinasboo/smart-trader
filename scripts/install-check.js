#!/usr/bin/env node

/**
 * SmartTrader Installation Helper
 * Verifies all dependencies including gmgn-cli
 */

import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.join(__dirname, '..');

console.log('\n🚀 SmartTrader Installation Check\n');

// Check Node.js
try {
  const version = execSync('node --version', { encoding: 'utf8' });
  console.log(`✅ Node.js ${version.trim()} installed`);
} catch {
  console.log('❌ Node.js not found. Install from nodejs.org');
  process.exit(1);
}

// Check GMGN CLI
try {
  const version = execSync('gmgn-cli --version', { encoding: 'utf8' });
  console.log(`✅ GMGN CLI ${version.trim()} installed`);
} catch {
  console.log('❌ GMGN CLI not installed');
  console.log('   Install with: npm install -g gmgn-cli');
  console.log('   Then verify with: gmgn-cli --version');
  process.exit(1);
}

// Check .env file
const envPath = path.join(projectRoot, '.env');
if (fs.existsSync(envPath)) {
  console.log('✅ .env file found');
} else {
  console.log('⚠️  .env file not found - run: npm run setup');
}

// Check npm packages
const packagePath = path.join(projectRoot, 'node_modules');
if (fs.existsSync(packagePath)) {
  console.log('✅ Node packages installed');
} else {
  console.log('⚠️  Node packages not installed - run: npm install');
}

console.log('\n📋 Setup Complete Checklist:\n');
console.log('[ ] Node.js 18+ installed');
console.log('[ ] GMGN CLI installed (npm install -g gmgn-cli)');
console.log('[ ] npm install (install dependencies)');
console.log('[ ] npm run setup (configure .env with your API key and wallet)');
console.log('[ ] npm start (begin trading)');

console.log('\n🎯 Key Files:\n');
console.log('- .env.example    → Template (copy to .env)');
console.log('- src/gmgn-skills.js → GMGN skill wrappers');
console.log('- src/index.js    → Main trading bot');
console.log('- src/market-scanner.js → Market scanning logic');
console.log('- src/trading-engine.js → Trade execution');

console.log('\n📚 Documentation:\n');
console.log('- SETUP_GUIDE.md  → Step-by-step setup');
console.log('- README.md       → Project overview');
console.log('- GMGN_SKILLS_INTEGRATION.md → Skills reference');

console.log('\n');
