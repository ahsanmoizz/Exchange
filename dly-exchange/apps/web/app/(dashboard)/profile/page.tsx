'use client';

import { useState } from 'react';

interface SecurityLog {
  id: string;
  action: string;
  ip: string;
  location: string;
  timestamp: string;
  status: 'success' | 'failed';
}

export default function ProfilePage() {
  const [activeTab, setActiveTab] = useState<'profile' | 'security' | 'notifications'>('profile');
  const [profileData, setProfileData] = useState({
    username: 'trader123',
    email: 'trader@example.com',
    phone: '+1 (555) 123-4567',
    country: 'United States',
    kycStatus: 'verified' as 'pending' | 'verified' | 'rejected',
    twoFactorEnabled: true,
  });

  const [notificationSettings, setNotificationSettings] = useState({
    emailNotifications: true,
    pushNotifications: true,
    priceAlerts: true,
    tradeConfirmations: true,
    marketingEmails: false,
  });

  // Mock security logs
  const securityLogs: SecurityLog[] = [
    { id: '1', action: 'Login', ip: '192.168.1.1', location: 'New York, US', timestamp: '2024-02-20 12:30:15', status: 'success' },
    { id: '2', action: 'Password Change', ip: '192.168.1.1', location: 'New York, US', timestamp: '2024-02-19 11:25:42', status: 'success' },
    { id: '3', action: 'Login Attempt', ip: '203.0.113.5', location: 'London, UK', timestamp: '2024-02-18 14:20:18', status: 'failed' },
    { id: '4', action: 'Trade Execution', ip: '192.168.1.1', location: 'New York, US', timestamp: '2024-02-17 09:15:33', status: 'success' },
    { id: '5', action: '2FA Setup', ip: '192.168.1.1', location: 'New York, US', timestamp: '2024-02-16 16:45:22', status: 'success' },
  ];

  const handleProfileUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    // TODO: Implement profile update logic
    console.log('Update profile:', profileData);
  };

  const handleKYCSubmit = () => {
    // TODO: Implement KYC submission logic
    console.log('Submit KYC');
  };

  const toggleTwoFactor = () => {
    setProfileData(prev => ({ ...prev, twoFactorEnabled: !prev.twoFactorEnabled }));
    // TODO: Implement 2FA toggle logic
    console.log('Toggle 2FA:', !profileData.twoFactorEnabled);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold">Profile</h1>
        <p className="text-gray-400">Manage your account settings and security</p>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-800">
        <div className="flex">
          <button
            className={`px-6 py-3 font-medium ${activeTab === 'profile' ? 'text-gold border-b-2 border-gold' : 'text-gray-400'}`}
            onClick={() => setActiveTab('profile')}
          >
            Profile
          </button>
          <button
            className={`px-6 py-3 font-medium ${activeTab === 'security' ? 'text-gold border-b-2 border-gold' : 'text-gray-400'}`}
            onClick={() => setActiveTab('security')}
          >
            Security
          </button>
          <button
            className={`px-6 py-3 font-medium ${activeTab === 'notifications' ? 'text-gold border-b-2 border-gold' : 'text-gray-400'}`}
            onClick={() => setActiveTab('notifications')}
          >
            Notifications
          </button>
        </div>
      </div>

      {/* Profile Tab */}
      {activeTab === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Profile Form */}
          <div className="lg:col-span-2">
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
              <h2 className="text-xl font-semibold mb-6">Profile Information</h2>
              <form onSubmit={handleProfileUpdate} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm text-gray-400 mb-2">Username</label>
                    <input
                      type="text"
                      value={profileData.username}
                      onChange={(e) => setProfileData(prev => ({ ...prev, username: e.target.value }))}
                      className="w-full bg-gray-800 border border-gray-700 rounded-lg py-2 px-3 text-white focus:outline-none focus:border-gold"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-400 mb-2">Email</label>
                    <input
                      type="email"
                      value={profileData.email}
                      onChange={(e) => setProfileData(prev => ({ ...prev, email: e.target.value }))}
                      className="w-full bg-gray-800 border border-gray-700 rounded-lg py-2 px-3 text-white focus:outline-none focus:border-gold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm text-gray-400 mb-2">Phone Number</label>
                    <input
                      type="tel"
                      value={profileData.phone}
                      onChange={(e) => setProfileData(prev => ({ ...prev, phone: e.target.value }))}
                      className="w-full bg-gray-800 border border-gray-700 rounded-lg py-2 px-3 text-white focus:outline-none focus:border-gold"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-400 mb-2">Country</label>
                    <select
                      value={profileData.country}
                      onChange={(e) => setProfileData(prev => ({ ...prev, country: e.target.value }))}
                      className="w-full bg-gray-800 border border-gray-700 rounded-lg py-2 px-3 text-white focus:outline-none focus:border-gold"
                    >
                      <option value="United States">United States</option>
                      <option value="United Kingdom">United Kingdom</option>
                      <option value="Canada">Canada</option>
                      <option value="Australia">Australia</option>
                      <option value="Germany">Germany</option>
                    </select>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-3 bg-gold hover:bg-gold/90 text-black rounded-lg font-semibold transition-colors"
                >
                  Update Profile
                </button>
              </form>
            </div>
          </div>

          {/* KYC Status */}
          <div className="space-y-6">
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
              <h3 className="text-lg font-semibold mb-4">KYC Status</h3>
              <div className="space-y-4">
                <div className={`p-4 rounded-lg ${
                  profileData.kycStatus === 'verified' ? 'bg-green-500/20 border border-green-500/50' :
                  profileData.kycStatus === 'pending' ? 'bg-yellow-500/20 border border-yellow-500/50' :
                  'bg-red-500/20 border border-red-500/50'
                }`}>
                  <div className="flex items-center justify-between mb-2">
                    <div className="font-medium">Verification Status</div>
                    <div className={`text-sm px-2 py-1 rounded ${
                      profileData.kycStatus === 'verified' ? 'bg-green-500/30 text-green-400' :
                      profileData.kycStatus === 'pending' ? 'bg-yellow-500/30 text-yellow-400' :
                      'bg-red-500/30 text-red-400'
                    }`}>
                      {profileData.kycStatus.charAt(0).toUpperCase() + profileData.kycStatus.slice(1)}
                    </div>
                  </div>
                  <div className="text-sm text-gray-400">
                    {profileData.kycStatus === 'verified' ? 'Your identity has been verified' :
                     profileData.kycStatus === 'pending' ? 'Verification is in progress' :
                     'Verification was rejected. Please try again.'}
                  </div>
                </div>

                {profileData.kycStatus !== 'verified' && (
                  <button
                    onClick={handleKYCSubmit}
                    className="w-full py-3 bg-gold hover:bg-gold/90 text-black rounded-lg font-semibold transition-colors"
                  >
                    {profileData.kycStatus === 'pending' ? 'Check Status' : 'Submit KYC'}
                  </button>
                )}
              </div>
            </div>

            {/* Account Stats */}
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
              <h3 className="text-lg font-semibold mb-4">Account Stats</h3>
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-gray-400">Member Since</span>
                  <span>Jan 15, 2024</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Total Trades</span>
                  <span>42</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Trade Volume</span>
                  <span>$12,450.85</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Success Rate</span>
                  <span className="text-green-400">92.8%</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Security Tab */}
      {activeTab === 'security' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Security Settings */}
          <div className="space-y-6">
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
              <h3 className="text-lg font-semibold mb-4">Two-Factor Authentication</h3>
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 bg-gray-800/50 rounded-lg">
                  <div>
                    <div className="font-medium">2FA Status</div>
                    <div className="text-sm text-gray-400">
                      {profileData.twoFactorEnabled ? 'Enabled' : 'Disabled'}
                    </div>
                  </div>
                  <button
                    onClick={toggleTwoFactor}
                    className={`px-4 py-2 rounded-lg font-medium ${
                      profileData.twoFactorEnabled
                        ? 'bg-red-500/20 text-red-400 hover:bg-red-500/30'
                        : 'bg-green-500/20 text-green-400 hover:bg-green-500/30'
                    }`}
                  >
                    {profileData.twoFactorEnabled ? 'Disable' : 'Enable'}
                  </button>
                </div>
                <div className="text-sm text-gray-400">
                  Two-factor authentication adds an extra layer of security to your account.
                  You'll need to enter a code from your authenticator app when logging in.
                </div>
              </div>
            </div>

            <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
              <h3 className="text-lg font-semibold mb-4">Change Password</h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm text-gray-400 mb-2">Current Password</label>
                  <input
                    type="password"
                    className="w-full bg-gray-800 border border-gray-700 rounded-lg py-2 px-3 text-white focus:outline-none focus:border-gold"
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-400 mb-2">New Password</label>
                  <input
                    type="password"
                    className="w-full bg-gray-800 border border-gray-700 rounded-lg py-2 px-3 text-white focus:outline-none focus:border-gold"
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-400 mb-2">Confirm New Password</label>
                  <input
                    type="password"
                    className="w-full bg-gray-800 border border-gray-700 rounded-lg py-2 px-3 text-white focus:outline-none focus:border-gold"
                  />
                </div>
                <button className="w-full py-3 bg-gold hover:bg-gold/90 text-black rounded-lg font-semibold transition-colors">
                  Update Password
                </button>
              </div>
            </div>
          </div>

          {/* Security Logs */}
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
            <h3 className="text-lg font-semibold mb-4">Security Logs</h3>
            <div className="space-y-3 max-h-[500px] overflow-y-auto">
              {securityLogs.map((log) => (
                <div key={log.id} className="p-3 bg-gray-800/50 rounded-lg">
                  <div className="flex justify-between items-start mb-2">
                    <div className="font-medium">{log.action}</div>
                    <div className={`text-xs px-2 py-1 rounded ${
                      log.status === 'success' ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'
                    }`}>
                      {log.status}
                    </div>
                  </div>
                  <div className="text-sm text-gray-400 space-y-1">
                    <div>IP: {log.ip}</div>
                    <div>Location: {log.location}</div>
                    <div>Time: {log.timestamp}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Notifications Tab */}
      {activeTab === 'notifications' && (
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
          <h2 className="text-xl font-semibold mb-6">Notification Settings</h2>
          <div className="space-y-4">
            {Object.entries(notificationSettings).map(([key, value]) => (
              <div key={key} className="flex items-center justify-between p-4 bg-gray-800/50 rounded-lg">
                <div>
                  <div className="font-medium">
                    {key.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase())}
                  </div>
                  <div className="text-sm text-gray-400">
                    {key === 'emailNotifications' && 'Receive notifications via email'}
                    {key === 'pushNotifications' && 'Receive push notifications'}
                    {key === 'priceAlerts' && 'Get alerts when prices reach your targets'}
                    {key === 'tradeConfirmations' && 'Receive trade confirmation emails'}
                    {key === 'marketingEmails' && 'Receive marketing and promotional emails'}
                  </div>
                </div>
                <button
                  onClick={() => setNotificationSettings(prev => ({ ...prev, [key]: !value }))}
                  className={`w-12 h-6 rounded-full transition-colors ${
                    value ? 'bg-gold' : 'bg-gray-700'
                  }`}
                >
                  <div className={`w-4 h-4 rounded-full bg-white transform transition-transform ${
                    value ? 'translate-x-7' : 'translate-x-1'
                  }`} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}