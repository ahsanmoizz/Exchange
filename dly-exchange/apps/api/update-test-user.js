const bcrypt = require('bcrypt');
const fs = require('fs');
const path = require('path');

async function updateTestUser() {
  try {
    // Load mock data
    const mockDataPath = path.join(__dirname, 'mock-db.json');
    const mockData = JSON.parse(fs.readFileSync(mockDataPath, 'utf8'));

    // Update existing test user (id: 1)
    const existingUser = mockData.users.find(u => u.id === 1);
    if (existingUser) {
      // Update password to a real bcrypt hash
      const password = 'test123';
      existingUser.password_hash = await bcrypt.hash(password, 10);

      // Add wallet address
      existingUser.wallet_address = '0xabcdef1234567890abcdef1234567890abcdef12';

      console.log('✅ Updated existing test user');
      console.log('Email: test@example.com');
      console.log('Password: test123');
      console.log('Wallet address: 0xabcdef1234567890abcdef1234567890abcdef12');
    }

    // Save updated mock data
    fs.writeFileSync(mockDataPath, JSON.stringify(mockData, null, 2));

  } catch (error) {
    console.error('❌ Error updating test user:', error);
  }
}

updateTestUser();