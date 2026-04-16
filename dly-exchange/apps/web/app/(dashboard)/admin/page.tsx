'use client';

import { useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

interface User {
  id: string;
  username: string;
  email: string;
  kycStatus: 'pending' | 'verified' | 'rejected';
  joinDate: string;
  tradeVolume: number;
  lastActive: string;
}

interface KYCApplication {
  id: string;
  userId: string;
  username: string;
  submittedAt: string;
  status: 'pending' | 'approved' | 'rejected';
  documents: number;
}

interface SystemMetric {
  name: string;
  value: number;
  change: number;
}

export default function AdminPage() {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'users' | 'kyc' | 'system'>('dashboard');

  // Mock users data
  const users: User[] = [
    { id: '1', username: 'trader123', email: 'trader@example.com', kycStatus: 'verified', joinDate: '2024-01-15', tradeVolume: 12450.85, lastActive: '2024-02-20 12:30:15' },
    { id: '2', username: 'crypto_pro', email: 'pro@example.com', kycStatus: 'verified', joinDate: '2024-01-20', tradeVolume: 85600.42, lastActive: '2024-02-20 11:25:42' },
    { id: '3', username: 'investor88', email: 'invest@example.com', kycStatus: 'pending', joinDate: '2024-02-01', tradeVolume: 5200.00, lastActive: '2024-02-19 14:20:18' },
    { id: '4', username: 'daytrader', email: 'day@example.com', kycStatus: 'verified', joinDate: '2024-02-05', tradeVolume: 32400.75, lastActive: '2024-02-19 09:15:33' },
    { id: '5', username: 'hodler', email: 'hodl@example.com', kycStatus: 'rejected', joinDate: '2024-02-10', tradeVolume: 1500.00, lastActive: '2024-02-18 16:45:22' },
    { id: '6', username: 'newbie', email: 'new@example.com', kycStatus: 'pending', joinDate: '2024-02-15', tradeVolume: 0, lastActive: '2024-02-18 10:30:45' },
  ];

  // Mock KYC applications
  const kycApplications: KYCApplication[] = [
    { id: '1', userId: '3', username: 'investor88', submittedAt: '2024-02-19 14:20:18', status: 'pending', documents: 3 },
    { id: '2', userId: '6', username: 'newbie', submittedAt: '2024-02-18 10:30:45', status: 'pending', documents: 2 },
    { id: '3', userId: '7', username: 'crypto_king', submittedAt: '2024-02-17 16:45:22', status: 'approved', documents: 4 },
    { id: '4', userId: '8', username: 'trader_queen', submittedAt: '2024-02-16 09:15:33', status: 'rejected', documents: 3 },
  ];

  // Mock system metrics
  const systemMetrics: SystemMetric[] = [
    { name: 'Total Users', value: 1242, change: 12.5 },
    { name: 'Active Traders', value: 856, change: 8.2 },
    { name: '24h Volume', value: 2450000, change: 15.3 },
    { name: 'Total Trades', value: 12450, change: 10.8 },
    { name: 'Avg. Trade Size', value: 2450, change: 5.6 },
    { name: 'System Uptime', value: 99.95, change: 0.05 },
  ];

  // Mock trading volume data
  const volumeData = [
    { day: 'Mon', volume: 1200000 },
    { day: 'Tue', volume: 1850000 },
    { day: 'Wed', volume: 1500000 },
    { day: 'Thu', volume: 2100000 },
    { day: 'Fri', volume: 2450000 },
    { day: 'Sat', volume: 1950000 },
    { day: 'Sun', volume: 1650000 },
  ];

  // Mock user distribution data
  const userDistribution = [
    { name: 'Verified', value: 856, color: '#10B981' },
    { name: 'Pending', value: 124, color: '#F59E0B' },
    { name: 'Rejected', value: 42, color: '#EF4444' },
    { name: 'Inactive', value: 220, color: '#6B7280' },
  ];

  const handleApproveKYC = (applicationId: string) => {
    // TODO: Implement KYC approval logic
    console.log('Approve KYC:', applicationId);
  };

  const handleRejectKYC = (applicationId: string) => {
    // TODO: Implement KYC rejection logic
    console.log('Reject KYC:', applicationId);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold">Admin Dashboard</h1>
        <p className="text-gray-400">Manage platform operations and monitor performance</p>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-800">
        <div className="flex">
          <button
            className={`px-6 py-3 font-medium ${activeTab === 'dashboard' ? 'text-gold border-b-2 border-gold' : 'text-gray-400'}`}
            onClick={() => setActiveTab('dashboard')}
          >
            Dashboard
          </button>
          <button
            className={`px-6 py-3 font-medium ${activeTab === 'users' ? 'text-gold border-b-2 border-gold' : 'text-gray-400'}`}
            onClick={() => setActiveTab('users')}
          >
            Users
          </button>
          <button
            className={`px-6 py-3 font-medium ${activeTab === 'kyc' ? 'text-gold border-b-2 border-gold' : 'text-gray-400'}`}
            onClick={() => setActiveTab('kyc')}
          >
            KYC Applications
          </button>
          <button
            className={`px-6 py-3 font-medium ${activeTab === 'system' ? 'text-gold border-b-2 border-gold' : 'text-gray-400'}`}
            onClick={() => setActiveTab('system')}
          >
            System
          </button>
        </div>
      </div>

      {/* Dashboard Tab */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          {/* System Metrics */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {systemMetrics.map((metric) => (
              <div key={metric.name} className="bg-gray-900 border border-gray-800 rounded-xl p-6">
                <div className="text-gray-400 text-sm">{metric.name}</div>
                <div className="text-2xl font-bold mt-2">
                  {metric.name === 'System Uptime' ? `${metric.value}%` : metric.value.toLocaleString()}
                </div>
                <div className={`text-sm mt-1 ${metric.change >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                  {metric.change >= 0 ? '+' : ''}{metric.change}% from last week
                </div>
              </div>
            ))}
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Trading Volume Chart */}
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
              <h3 className="text-lg font-semibold mb-6">Weekly Trading Volume</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={volumeData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                    <XAxis dataKey="day" stroke="#9CA3AF" />
                    <YAxis stroke="#9CA3AF" />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#1F2937', borderColor: '#374151', color: '#FFFFFF' }}
                      formatter={(value) => [`$${value.toLocaleString()}`, 'Volume']}
                    />
                    <Bar dataKey="volume" fill="#D4AF37" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* User Distribution Chart */}
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
              <h3 className="text-lg font-semibold mb-6">User Distribution</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={userDistribution}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ name, value }) => `${name}: ${value}`}
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="value"
                    >
                      {userDistribution.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{ backgroundColor: '#1F2937', borderColor: '#374151', color: '#FFFFFF' }}
                      formatter={(value, name, props) => [`${value} users`, props.payload.name]}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Recent Activity */}
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
            <h3 className="text-lg font-semibold mb-6">Recent Platform Activity</h3>
            <div className="space-y-3">
              {[
                { id: '1', action: 'New user registration', user: 'newbie', time: '2 hours ago' },
                { id: '2', action: 'Large trade executed', user: 'crypto_pro', time: '3 hours ago', details: 'Buy 10,000 DLY @ $0.8542' },
                { id: '3', action: 'KYC application submitted', user: 'investor88', time: '1 day ago' },
                { id: '4', action: 'Withdrawal processed', user: 'trader123', time: '1 day ago', details: '1,000 USDT' },
                { id: '5', action: 'System maintenance completed', user: 'system', time: '2 days ago' },
              ].map((activity) => (
                <div key={activity.id} className="flex items-center justify-between p-3 bg-gray-800/50 rounded-lg">
                  <div>
                    <div className="font-medium">{activity.action}</div>
                    <div className="text-sm text-gray-400">
                      User: {activity.user} • {activity.time}
                      {activity.details && <span> • {activity.details}</span>}
                    </div>
                  </div>
                  <div className="text-xs text-gray-400">View</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Users Tab */}
      {activeTab === 'users' && (
        <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
          <div className="p-6 border-b border-gray-800">
            <h3 className="text-lg font-semibold">User Management</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="text-left text-sm text-gray-500 border-b border-gray-800">
                  <th className="pb-3 px-6">User</th>
                  <th className="pb-3 px-6">Email</th>
                  <th className="pb-3 px-6">KYC Status</th>
                  <th className="pb-3 px-6">Join Date</th>
                  <th className="pb-3 px-6">Trade Volume</th>
                  <th className="pb-3 px-6">Last Active</th>
                  <th className="pb-3 px-6">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id} className="border-b border-gray-800/50 last:border-0">
                    <td className="py-3 px-6">
                      <div className="font-medium">{user.username}</div>
                      <div className="text-xs text-gray-400">ID: {user.id}</div>
                    </td>
                    <td className="py-3 px-6">{user.email}</td>
                    <td className="py-3 px-6">
                      <span className={`px-2 py-1 text-xs rounded ${
                        user.kycStatus === 'verified' ? 'bg-green-500/20 text-green-400' :
                        user.kycStatus === 'pending' ? 'bg-yellow-500/20 text-yellow-400' :
                        'bg-red-500/20 text-red-400'
                      }`}>
                        {user.kycStatus.charAt(0).toUpperCase() + user.kycStatus.slice(1)}
                      </span>
                    </td>
                    <td className="py-3 px-6">{user.joinDate}</td>
                    <td className="py-3 px-6">${user.tradeVolume.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td className="py-3 px-6">{user.lastActive}</td>
                    <td className="py-3 px-6">
                      <div className="flex space-x-2">
                        <button className="px-3 py-1 text-xs bg-gray-800 rounded hover:bg-gray-700">
                          View
                        </button>
                        <button className="px-3 py-1 text-xs bg-blue-500/20 text-blue-400 rounded hover:bg-blue-500/30">
                          Edit
                        </button>
                        {user.kycStatus === 'pending' && (
                          <button className="px-3 py-1 text-xs bg-green-500/20 text-green-400 rounded hover:bg-green-500/30">
                            Verify
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* KYC Applications Tab */}
      {activeTab === 'kyc' && (
        <div className="space-y-6">
          {/* KYC Stats */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
              <div className="text-gray-400 text-sm">Pending Applications</div>
              <div className="text-3xl font-bold mt-2">
                {kycApplications.filter(app => app.status === 'pending').length}
              </div>
              <div className="text-yellow-400 mt-1">Awaiting review</div>
            </div>
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
              <div className="text-gray-400 text-sm">Approved Today</div>
              <div className="text-3xl font-bold mt-2">3</div>
              <div className="text-green-400 mt-1">+1 from yesterday</div>
            </div>
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
              <div className="text-gray-400 text-sm">Avg. Processing Time</div>
              <div className="text-3xl font-bold mt-2">4.2h</div>
              <div className="text-gray-400 mt-1">Target: < 24h</div>
            </div>
          </div>

          {/* KYC Applications Table */}
          <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
            <div className="p-6 border-b border-gray-800">
              <h3 className="text-lg font-semibold">KYC Applications</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="text-left text-sm text-gray-500 border-b border-gray-800">
                    <th className="pb-3 px-6">User</th>
                    <th className="pb-3 px-6">Submitted</th>
                    <th className="pb-3 px-6">Documents</th>
                    <th className="pb-3 px-6">Status</th>
                    <th className="pb-3 px-6">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {kycApplications.map((app) => (
                    <tr key={app.id} className="border-b border-gray-800/50 last:border-0">
                      <td className="py-3 px-6">
                        <div className="font-medium">{app.username}</div>
                        <div className="text-xs text-gray-400">ID: {app.userId}</div>
                      </td>
                      <td className="py-3 px-6">{app.submittedAt}</td>
                      <td className="py-3 px-6">{app.documents} documents</td>
                      <td className="py-3 px-6">
                        <span className={`px-2 py-1 text-xs rounded ${
                          app.status === 'approved' ? 'bg-green-500/20 text-green-400' :
                          app.status === 'pending' ? 'bg-yellow-500/20 text-yellow-400' :
                          'bg-red-500/20 text-red-400'
                        }`}>
                          {app.status.charAt(0).toUpperCase() + app.status.slice(1)}
                        </span>
                      </td>
                      <td className="py-3 px-6">
                        <div className="flex space-x-2">
                          {app.status === 'pending' && (
                            <>
                              <button
                                onClick={() => handleApproveKYC(app.id)}
                                className="px-3 py-1 text-xs bg-green-500/20 text-green-400 rounded hover:bg-green-500/30"
                              >
                                Approve
                              </button>
                              <button
                                onClick={() => handleRejectKYC(app.id)}
                                className="px-3 py-1 text-xs bg-red-500/20 text-red-400 rounded hover:bg-red-500/30"
                              >
                                Reject
                              </button>
                            </>
                          )}
                          <button className="px-3 py-1 text-xs bg-gray-800 rounded hover:bg-gray-700">
                            View
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* System Tab */}
      {activeTab === 'system' && (
        <div className="space-y-6">
          {/* System Health */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              { name: 'API Response Time', value: '42ms', status: 'healthy', color: 'green' },
              { name: 'Database Load', value: '24%', status: 'normal', color: 'green' },
              { name: 'WebSocket Connections', value: '1,242', status: 'high', color: 'yellow' },
              { name: 'Cache Hit Rate', value: '92.5%', status: 'excellent', color: 'green' },
              { name: 'Error Rate', value: '0.12%', status: 'low', color: 'green' },
              { name: 'Memory Usage', value: '68%', status: 'normal', color: 'green' },
            ].map((metric) => (
              <div key={metric.name} className="bg-gray-900 border border-gray-800 rounded-xl p-6">
                <div className="flex justify-between items-start mb-4">
                  <div className="text-gray-400 text-sm">{metric.name}</div>
                  <div className={`text-xs px-2 py-1 rounded ${
                    metric.color === 'green' ? 'bg-green-500/20 text-green-400' :
                    metric.color === 'yellow' ? 'bg-yellow-500/20 text-yellow-400' :
                    'bg-red-500/20 text-red-400'
                  }`}>
                    {metric.status}
                  </div>
                </div>
                <div className="text-2xl font-bold">{metric.value}</div>
              </div>
            ))}
          </div>

          {/* System Logs */}
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
            <h3 className="text-lg font-semibold mb-6">Recent System Logs</h3>
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {[
                { id: '1', level: 'INFO', message: 'Order matching engine started', timestamp: '2024-02-20 12:30:15' },
                { id: '2', level: 'WARN', message: 'High memory usage detected on server-02', timestamp: '2024-02-20 11:25:42' },
                { id: '3', level: 'INFO', message: 'Price oracle updated DLY price to $0.8542', timestamp: '2024-02-20 10:20:18' },
                { id: '4', level: 'ERROR', message: 'Failed to process withdrawal TX-12345', timestamp: '2024-02-20 09:15:33' },
                { id: '5', level: 'INFO', message: 'Daily backup completed successfully', timestamp: '2024-02-20 08:45:22' },
                { id: '6', level: 'INFO', message: 'KYC batch processing completed', timestamp: '2024-02-20 07:30:15' },
                { id: '7', level: 'WARN', message: 'API rate limit exceeded for IP 203.0.113.5', timestamp: '2024-02-20 06:25:42' },
              ].map((log) => (
                <div key={log.id} className="flex items-center justify-between p-3 bg-gray-800/50 rounded-lg">
                  <div className="flex items-center space-x-4">
                    <div className={`w-2 h-2 rounded-full ${
                      log.level === 'INFO' ? 'bg-green-500' :
                      log.level === 'WARN' ? 'bg-yellow-500' :
                      'bg-red-500'
                    }`} />
                    <div>
                      <div className="font-medium">{log.message}</div>
                      <div className="text-sm text-gray-400">{log.timestamp}</div>
                    </div>
                  </div>
                  <div className={`text-xs px-2 py-1 rounded ${
                    log.level === 'INFO' ? 'bg-green-500/20 text-green-400' :
                    log.level === 'WARN' ? 'bg-yellow-500/20 text-yellow-400' :
                    'bg-red-500/20 text-red-400'
                  }`}>
                    {log.level}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* System Actions */}
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
            <h3 className="text-lg font-semibold mb-6">System Actions</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <button className="p-4 bg-gray-800 hover:bg-gray-700 rounded-lg text-left">
                <div className="font-medium">Clear Cache</div>
                <div className="text-sm text-gray-400">Clear Redis cache</div>
              </button>
              <button className="p-4 bg-gray-800 hover:bg-gray-700 rounded-lg text-left">
                <div className="font-medium">Run Backup</div>
                <div className="text-sm text-gray-400">Create database backup</div>
              </button>
              <button className="p-4 bg-gray-800 hover:bg-gray-700 rounded-lg text-left">
                <div className="font-medium">Restart Services</div>
                <div className="text-sm text-gray-400">Restart all backend services</div>
              </button>
              <button className="p-4 bg-gray-800 hover:bg-gray-700 rounded-lg text-left">
                <div className="font-medium">Update Prices</div>
                <div className="text-sm text-gray-400">Force price oracle update</div>
              </button>
              <button className="p-4 bg-gray-800 hover:bg-gray-700 rounded-lg text-left">
                <div className="font-medium">Clear Logs</div>
                <div className="text-sm text-gray-400">Clear system logs</div>
              </button>
              <button className="p-4 bg-red-500/20 hover:bg-red-500/30 text-red-400 rounded-lg text-left">
                <div className="font-medium">Emergency Stop</div>
                <div className="text-sm">Stop all trading activities</div>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}