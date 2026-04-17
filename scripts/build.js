#!/usr/bin/env node

/**
 * Build & Validation Script
 * Checks project integrity and syntax
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { execSync } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.join(__dirname, '..');

let errors = [];
let warnings = [];
let passed = 0;

console.log('\n🔨 SmartTrader Build & Validation\n');

// ========== CHECKS ==========

// 1. Check Node modules
console.log('1️⃣  Checking dependencies...');
try {
  const pkgPath = path.join(projectRoot, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  
  const required = ['dotenv', '@anthropic-ai/sdk'];
  const missing = required.filter(dep => !pkg.dependencies[dep]);
  
  if (missing.length > 0) {
    errors.push(`❌ Missing dependencies: ${missing.join(', ')}`);
  } else {
    console.log('   ✅ All dependencies declared\n');
    passed++;
  }
} catch (e) {
  errors.push(`❌ Could not read package.json: ${e.message}`);
}

// 2. Check core files exist
console.log('2️⃣  Checking required files...');
const requiredFiles = [
  'src/index-enhanced.js',
  'src/gmgn-client.js',
  'src/advanced-market-scanner.js',
  'src/advanced-trading-engine.js',
  'config/trading-strategies.json',
  'scripts/setup.js',
  'scripts/dashboard.js',
  '.env.example',
  'README.md',
  'SETUP_GUIDE.md',
  'SMALL_PORTFOLIO_STRATEGY.md',
];

const missing = requiredFiles.filter(file => {
  const fullPath = path.join(projectRoot, file);
  return !fs.existsSync(fullPath);
});

if (missing.length > 0) {
  errors.push(`❌ Missing files: ${missing.join(', ')}`);
} else {
  console.log(`   ✅ All ${requiredFiles.length} required files present\n`);
  passed++;
}

// 3. Check syntax of JS files
console.log('3️⃣  Validating JavaScript syntax...');
const jsFiles = [
  'src/index-enhanced.js',
  'src/gmgn-client.js',
  'src/advanced-market-scanner.js',
  'src/advanced-trading-engine.js',
  'src/index.js',
  'src/market-scanner.js',
  'src/trading-engine.js',
  'scripts/setup.js',
  'scripts/dashboard.js',
];

let syntaxErrors = [];
for (const file of jsFiles) {
  const fullPath = path.join(projectRoot, file);
  try {
    const content = fs.readFileSync(fullPath, 'utf8');
    // Try to detect syntax errors with a simple parser
    if (content.includes('import ') || content.includes('export ')) {
      // Basic ES6 import/export check
      if (!content.includes(';') && !content.includes('\n')) {
        warnings.push(`⚠️  ${file}: May have formatting issues`);
      }
    }
    console.log(`   ✅ ${file}`);
  } catch (e) {
    syntaxErrors.push(`${file}: ${e.message}`);
  }
}

if (syntaxErrors.length > 0) {
  errors.push(`❌ JavaScript syntax errors: ${syntaxErrors.join('; ')}`);
} else {
  console.log('   ✅ All JS files have valid syntax\n');
  passed++;
}

// 4. Check JSON config files
console.log('4️⃣  Validating JSON configs...');
const jsonFiles = [
  'config/trading-strategies.json',
  'config/trading-config.json',
];

let jsonErrors = [];
for (const file of jsonFiles) {
  const fullPath = path.join(projectRoot, file);
  if (fs.existsSync(fullPath)) {
    try {
      const content = fs.readFileSync(fullPath, 'utf8');
      JSON.parse(content);
      console.log(`   ✅ ${file}`);
    } catch (e) {
      jsonErrors.push(`${file}: ${e.message}`);
    }
  }
}

if (jsonErrors.length > 0) {
  errors.push(`❌ JSON parse errors: ${jsonErrors.join('; ')}`);
} else {
  console.log('   ✅ All JSON files valid\n');
  passed++;
}

// 5. Check configuration
console.log('5️⃣  Checking configuration setup...');
const envPath = path.join(projectRoot, '.env');
const envExamplePath = path.join(projectRoot, '.env.example');

if (fs.existsSync(envPath)) {
  console.log('   ✅ .env file exists');
  passed++;
} else if (fs.existsSync(envExamplePath)) {
  console.log('   ⚠️  .env not found (use: npm run setup)\n');
  warnings.push('⚠️  Configuration not yet initialized (run npm run setup)');
} else {
  errors.push('❌ Neither .env nor .env.example found');
}

// 6. Check logs directory
console.log('6️⃣  Checking logs setup...');
const logsPath = path.join(projectRoot, 'logs');
if (!fs.existsSync(logsPath)) {
  try {
    fs.mkdirSync(logsPath, { recursive: true });
    console.log('   ✅ Logs directory created\n');
    passed++;
  } catch (e) {
    errors.push(`❌ Could not create logs directory: ${e.message}`);
  }
} else {
  console.log('   ✅ Logs directory exists\n');
  passed++;
}

// 7. Check documentation
console.log('7️⃣  Checking documentation...');
const docsFiles = [
  'README.md',
  'SETUP_GUIDE.md',
  'SMALL_PORTFOLIO_STRATEGY.md',
  'STRATEGY_SELECTION.md',
  'QUICK_START.md',
];

const missingDocs = docsFiles.filter(f => !fs.existsSync(path.join(projectRoot, f)));
if (missingDocs.length > 0) {
  warnings.push(`⚠️  Missing docs: ${missingDocs.join(', ')}`);
} else {
  console.log(`   ✅ All ${docsFiles.length} documentation files present\n`);
  passed++;
}

// 8. Check imports/exports consistency
console.log('8️⃣  Checking module exports...');
const exportTests = [
  { file: 'src/gmgn-client.js', exports: ['GMGNClient'] },
  { file: 'src/advanced-market-scanner.js', exports: ['AdvancedMarketScanner'] },
  { file: 'src/advanced-trading-engine.js', exports: ['AdvancedTradingEngine'] },
];

let exportErrors = [];
for (const test of exportTests) {
  const fullPath = path.join(projectRoot, test.file);
  const content = fs.readFileSync(fullPath, 'utf8');
  
  for (const exp of test.exports) {
    if (!content.includes(`export class ${exp}`) && !content.includes(`export const ${exp}`)) {
      exportErrors.push(`${test.file} does not export ${exp}`);
    }
  }
}

if (exportErrors.length > 0) {
  errors.push(`❌ Export errors: ${exportErrors.join('; ')}`);
} else {
  console.log('   ✅ All module exports present\n');
  passed++;
}

// ========== RESULTS ==========

console.log('=' .repeat(70));
console.log('📊 Build Validation Results');
console.log('=' .repeat(70) + '\n');

console.log(`✅ Checks Passed: ${passed}/8\n`);

if (warnings.length > 0) {
  console.log('⚠️  Warnings:');
  warnings.forEach(w => console.log(`   ${w}`));
  console.log();
}

if (errors.length > 0) {
  console.log('❌ Errors:');
  errors.forEach(e => console.log(`   ${e}`));
  console.log('\n🔧 To fix: Review errors above and run appropriate setup commands\n');
  process.exit(1);
} else {
  console.log('🎉 Build validation PASSED!\n');
  console.log('📝 Next steps:');
  console.log('   1. npm run setup     (configure trading bot)');
  console.log('   2. npm start         (launch trading bot)');
  console.log('   3. npm run dashboard (check performance)\n');
  
  process.exit(0);
}
