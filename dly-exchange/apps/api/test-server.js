// Simple test to verify server structure
const fs = require('fs');
const path = require('path');

console.log('🔍 Testing DLY Exchange API structure...\n');

const requiredFiles = [
  'src/server.ts',
  'src/db/index.ts',
  'src/services/index.ts',
  'src/middleware/auth.ts',
  'src/routes/auth.ts',
  'src/routes/trading.ts',
  'src/routes/staking.ts',
  'src/routes/kyc.ts',
  'src/services/PriceOracleService.ts',
  'src/services/OrderMatchingEngine.ts',
  'src/services/StakingService.ts',
  'src/services/KYCService.ts',
  'package.json',
  'tsconfig.json',
  '.env.example'
];

let allFilesExist = true;

for (const file of requiredFiles) {
  const filePath = path.join(__dirname, file);
  if (fs.existsSync(filePath)) {
    console.log(`✅ ${file}`);
  } else {
    console.log(`❌ ${file} - MISSING`);
    allFilesExist = false;
  }
}

console.log('\n📊 Checking route methods...');

// Check route files for basic structure
const routeFiles = [
  'src/routes/auth.ts',
  'src/routes/trading.ts',
  'src/routes/staking.ts',
  'src/routes/kyc.ts'
];

for (const routeFile of routeFiles) {
  const filePath = path.join(__dirname, routeFile);
  if (fs.existsSync(filePath)) {
    const content = fs.readFileSync(filePath, 'utf8');
    const routeCount = (content.match(/fastify\.(get|post|put|delete|patch)/g) || []).length;
    console.log(`   ${path.basename(routeFile)}: ${routeCount} routes`);
  }
}

console.log('\n📦 Checking package.json dependencies...');
const packageJsonPath = path.join(__dirname, 'package.json');
if (fs.existsSync(packageJsonPath)) {
  const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
  const deps = Object.keys(packageJson.dependencies || {});
  const devDeps = Object.keys(packageJson.devDependencies || {});
  console.log(`   Dependencies: ${deps.length}`);
  console.log(`   Dev Dependencies: ${devDeps.length}`);
}

console.log('\n🎯 Summary:');
if (allFilesExist) {
  console.log('✅ All required files exist');
  console.log('🚀 API structure is complete and ready for development');
} else {
  console.log('⚠️  Some files are missing. Please check above.');
}

console.log('\n📋 Next steps:');
console.log('1. Copy .env.example to .env and configure your environment variables');
console.log('2. Run: npm install');
console.log('3. Set up PostgreSQL and Redis databases');
console.log('4. Run: npm run dev');
console.log('5. Test API endpoints at http://localhost:3001');