export function StatsGrid() {
  const stats = [
    { label: '24h Volume', value: '$4.2M', change: '+12.5%' },
    { label: 'Total Traders', value: '12.4K', change: '+8.2%' },
    { label: 'Total Staked', value: '8.9M DLY', change: '+15.3%' },
    { label: 'Avg. APY', value: '21.7%', change: '+2.1%' },
  ];

  return (
    <section className="py-8">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="bg-gray-900/50 border border-gray-800 rounded-xl p-6 text-center"
          >
            <div className="text-2xl md:text-3xl font-bold text-gold mb-2">
              {stat.value}
            </div>
            <div className="text-gray-400 text-sm mb-1">{stat.label}</div>
            <div className={`text-xs ${stat.change.startsWith('+') ? 'text-green-400' : 'text-red-400'}`}>
              {stat.change} today
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}