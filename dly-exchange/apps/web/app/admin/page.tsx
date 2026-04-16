'use client';

export default function AdminPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Admin Dashboard</h1>
        <p className="text-gray-400">System management and monitoring</p>
      </div>

      {/* TODO: Admin Dashboard */}
      <div className="text-center py-12 border-2 border-dashed border-gray-800 rounded-xl">
        <div className="text-4xl mb-4">⚙️</div>
        <h3 className="text-xl font-semibold mb-2">Admin Dashboard</h3>
        <p className="text-gray-400 mb-4">User management, trade monitoring, system health, fee config</p>
        <div className="text-sm text-gold">Protected by admin wallet address - Coming in Phase 4</div>
      </div>
    </div>
  );
}