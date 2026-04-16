const bcrypt = require('bcrypt');
const fs = require('fs');
const path = require('path');

async function createTestUser() {
  try {
    // Load mock data
    const mockDataPath = path.join(__dirname, 'mock-db.json');
    const mockData = JSON.parse(fs.readFileSync(mockDataPath, 'utf8'));

    // Create a test password
    const password = 'testpassword123';
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create test user
    const testUser = {
      id: 2,
      email: 'trader@example.com',
      username: 'trader',
      password_hash: hashedPassword,
      first_name: 'Test',
      last_name: 'Trader',
      is_active: true,
      is_admin: false,
      created_at: new Date().toISOString(),
      wallet_address: '0x1234567890123456789012345678901234567890' // Add wallet address
    };

    // Add user to mock data
    mockData.users.push(testUser);

    // Save updated mock data
    fs.writeFileSync(mockDataPath, JSON.stringify(mockData, null, 2));

    console.log('✅ Test user created successfully');
    console.log('Email: trader@example.com');
    console.log('Password: testpassword123');
    console.log('Wallet address: 0x1234567890123456789012345678901234567890');

  } catch (error) {
    console.error('❌ Error creating test user:', error);
  }
}

createTestUser();