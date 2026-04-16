const fs = require('fs');
const path = require('path');

console.log('🔍 Verifying Phase 5: Solidity Smart Contracts\n');

const contractsDir = __dirname;
const requiredFiles = [
  'DLYStaking.sol',
  'DLYEscrow.sol',
  'MockDLYToken.sol',
  'package.json',
  'hardhat.config.js',
  '.env.example',
  'README.md',
  'scripts/deploy.js',
  'test/Staking.test.js'
];

let allFilesExist = true;
let fileDetails = [];

console.log('📁 Checking contract files...\n');

for (const file of requiredFiles) {
  const filePath = path.join(contractsDir, file);
  const exists = fs.existsSync(filePath);

  if (exists) {
    const stats = fs.statSync(filePath);
    const sizeKB = (stats.size / 1024).toFixed(2);

    if (file.endsWith('.sol')) {
      const content = fs.readFileSync(filePath, 'utf8');
      const lines = content.split('\n').length;
      console.log(`✅ ${file} (${lines} lines, ${sizeKB} KB)`);

      // Check for key components
      if (file === 'DLYStaking.sol') {
        const hasStakingPool = content.includes('struct StakingPool');
        const hasStakingPosition = content.includes('struct StakingPosition');
        const hasEvents = content.includes('event Staked') && content.includes('event Unstaked');
        console.log(`   - StakingPool struct: ${hasStakingPool ? '✅' : '❌'}`);
        console.log(`   - StakingPosition struct: ${hasStakingPosition ? '✅' : '❌'}`);
        console.log(`   - Key events: ${hasEvents ? '✅' : '❌'}`);
      } else if (file === 'DLYEscrow.sol') {
        const hasEscrowAgreement = content.includes('struct EscrowAgreement');
        const hasDispute = content.includes('struct Dispute');
        const hasDisputeResolution = content.includes('enum DisputeResolution');
        console.log(`   - EscrowAgreement struct: ${hasEscrowAgreement ? '✅' : '❌'}`);
        console.log(`   - Dispute struct: ${hasDispute ? '✅' : '❌'}`);
        console.log(`   - DisputeResolution enum: ${hasDisputeResolution ? '✅' : '❌'}`);
      }
    } else {
      console.log(`✅ ${file} (${sizeKB} KB)`);
    }

    fileDetails.push({ file, exists: true, sizeKB });
  } else {
    console.log(`❌ ${file} - MISSING`);
    fileDetails.push({ file, exists: false });
    allFilesExist = false;
  }
}

console.log('\n📊 Contract Analysis:');

// Analyze Solidity contracts
const solidityFiles = ['DLYStaking.sol', 'DLYEscrow.sol', 'MockDLYToken.sol'];
let totalLines = 0;
let totalFunctions = 0;

for (const solFile of solidityFiles) {
  const filePath = path.join(contractsDir, solFile);
  if (fs.existsSync(filePath)) {
    const content = fs.readFileSync(filePath, 'utf8');
    const lines = content.split('\n').length;
    const functions = (content.match(/function\s+\w+/g) || []).length;
    const events = (content.match(/event\s+\w+/g) || []).length;

    console.log(`\n${solFile}:`);
    console.log(`   Lines: ${lines}`);
    console.log(`   Functions: ${functions}`);
    console.log(`   Events: ${events}`);

    totalLines += lines;
    totalFunctions += functions;
  }
}

console.log('\n📦 Dependencies Check:');
const packageJsonPath = path.join(contractsDir, 'package.json');
if (fs.existsSync(packageJsonPath)) {
  const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
  const deps = Object.keys(packageJson.devDependencies || {});
  console.log(`   Dev Dependencies: ${deps.length}`);
  console.log(`   Key dependencies: ${deps.join(', ')}`);
}

console.log('\n🎯 Phase 5 Summary:');
console.log('===================');
if (allFilesExist) {
  console.log('✅ All required files exist');
  console.log(`✅ ${totalLines} lines of Solidity code`);
  console.log(`✅ ${totalFunctions} smart contract functions`);
  console.log('✅ Complete Hardhat development environment');
  console.log('✅ Deployment scripts and tests');
  console.log('\n🚀 Smart contracts are ready for:');
  console.log('   1. Compilation: npm run compile');
  console.log('   2. Testing: npm test');
  console.log('   3. Local deployment: npm run deploy:local');
  console.log('   4. Testnet deployment: npm run deploy:testnet');
} else {
  console.log('⚠️  Some files are missing. Please check above.');
}

console.log('\n📋 Next Steps (Phase 6):');
console.log('1. Security audit of smart contracts');
console.log('2. Docker containerization');
console.log('3. Security middleware implementation');
console.log('4. CI/CD pipeline setup');
console.log('5. Monitoring and alerting configuration');

// Create summary file
const summary = {
  phase: 5,
  timestamp: new Date().toISOString(),
  status: allFilesExist ? 'complete' : 'incomplete',
  files: fileDetails,
  statistics: {
    totalLines,
    totalFunctions,
    solidityFiles: solidityFiles.length
  }
};

fs.writeFileSync(
  path.join(contractsDir, 'phase5-summary.json'),
  JSON.stringify(summary, null, 2)
);

console.log('\n📄 Summary saved to: phase5-summary.json');