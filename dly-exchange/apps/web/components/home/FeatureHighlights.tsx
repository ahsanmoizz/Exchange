import { Shield, Zap, Lock, TrendingUp } from 'lucide-react';

const features = [
  {
    icon: Shield,
    title: 'Bank-Grade Security',
    description: 'Enterprise-level security with multi-signature wallets, cold storage, and regular audits.',
  },
  {
    icon: Zap,
    title: 'Lightning Fast',
    description: 'Sub-second trade execution with our optimized matching engine and low-latency infrastructure.',
  },
  {
    icon: Lock,
    title: 'Non-Custodial',
    description: 'You control your keys. Trades settle directly to your wallet with our escrow system.',
  },
  {
    icon: TrendingUp,
    title: 'High Yield Staking',
    description: 'Earn up to 45% APY with our tiered staking pools and auto-compounding rewards.',
  },
];

export function FeatureHighlights() {
  return (
    <section className="py-12">
      <h2 className="text-3xl font-bold text-center mb-12">
        Why Choose <span className="text-gold">DLY Exchange</span>
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
        {features.map((feature) => (
          <div
            key={feature.title}
            className="bg-gray-900/50 border border-gray-800 rounded-xl p-6 hover:border-gold transition-all hover:shadow-gold"
          >
            <div className="w-12 h-12 rounded-full gradient-gold flex items-center justify-center mb-4">
              <feature.icon className="w-6 h-6 text-black" />
            </div>
            <h3 className="text-xl font-semibold mb-2">{feature.title}</h3>
            <p className="text-gray-400">{feature.description}</p>
          </div>
        ))}
      </div>
    </section>
  );
}