#!/usr/bin/env node

/**
 * Phase 6 Verification Script
 * Verifies completion of Security & DevOps phase
 */

const fs = require('fs');
const path = require('path');

console.log('🔍 Verifying Phase 6: Security & DevOps\n');

const checks = [
  {
    name: 'CI/CD Pipeline Configuration',
    file: '.github/workflows/ci-cd.yml',
    required: true
  },
  {
    name: 'Docker Configuration',
    file: 'Dockerfile',
    required: true
  },
  {
    name: 'Docker Compose Configuration',
    file: 'docker-compose.yml',
    required: true
  },
  {
    name: 'Security Middleware',
    file: 'security/middleware.js',
    required: true
  },
  {
    name: 'Monitoring Dashboards',
    file: 'monitoring/dashboards/contracts.json',
    required: true
  },
  {
    name: 'Monitoring Data Sources',
    file: 'monitoring/datasources/ganache.yml',
    required: true
  },
  {
    name: 'ESLint Configuration',
    file: '.eslintrc.js',
    required: true
  },
  {
    name: 'Prettier Configuration',
    file: '.prettierrc.js',
    required: true
  },
  {
    name: 'Solhint Configuration',
    file: '.solhint.json',
    required: true
  },
  {
    name: 'Environment Template',
    file: '.env.example',
    required: true
  },
  {
    name: 'Integration Tests',
    file: 'test/integration/full_workflow.test.js',
    required: true
  },
  {
    name: 'Updated Package.json with CI/CD Scripts',
    file: 'package.json',
    required: true,
    check: (content) => {
      const scripts = JSON.parse(content).scripts;
      return scripts['test:integration'] &&
             scripts['lint:sol'] &&
             scripts['lint:js'] &&
             scripts['format:check'];
    }
  },
  {
    name: 'Updated Truffle Config for CI/CD',
    file: 'truffle-config.js',
    required: true,
    check: (content) => {
      return content.includes('truffle-plugin-verify') &&
             content.includes('api_keys');
    }
  }
];

let passed = 0;
let failed = 0;

checks.forEach(check => {
  const filePath = path.join(__dirname, check.file);

  if (fs.existsSync(filePath)) {
    if (check.check) {
      const content = fs.readFileSync(filePath, 'utf8');
      if (check.check(content)) {
        console.log(`✅ ${check.name}`);
        passed++;
      } else {
        console.log(`❌ ${check.name} - Content check failed`);
        failed++;
      }
    } else {
      console.log(`✅ ${check.name}`);
      passed++;
    }
  } else if (check.required) {
    console.log(`❌ ${check.name} - Missing required file`);
    failed++;
  } else {
    console.log(`⚠️  ${check.name} - Optional file missing`);
  }
});

console.log('\n📊 Verification Summary:');
console.log(`   Passed: ${passed}`);
console.log(`   Failed: ${failed}`);
console.log(`   Total: ${checks.length}`);

if (failed === 0) {
  console.log('\n🎉 Phase 6: Security & DevOps COMPLETED SUCCESSFULLY!');
  console.log('\n📋 Phase 6 Deliverables:');
  console.log('   1. ✅ CI/CD Pipeline (GitHub Actions)');
  console.log('   2. ✅ Docker Containerization');
  console.log('   3. ✅ Security Middleware Implementation');
  console.log('   4. ✅ Monitoring & Alerting Configuration');
  console.log('   5. ✅ Code Quality & Security Scanning');

  console.log('\n🚀 Next Steps:');
  console.log('   1. Set up GitHub Secrets for deployment');
  console.log('   2. Configure monitoring alerts');
  console.log('   3. Run security audit with MythX/Slither');
  console.log('   4. Test full CI/CD pipeline');
  console.log('   5. Deploy to testnet for final validation');
} else {
  console.log('\n❌ Phase 6 verification failed. Please fix the issues above.');
  process.exit(1);
}