import { PriceTicker } from '@/components/trading/PriceTicker';
import { FeatureHighlights } from '@/components/home/FeatureHighlights';
import { CTASection } from '@/components/home/CTASection';
import { StatsGrid } from '@/components/home/StatsGrid';

export default function HomePage() {
  return (
    <div className="space-y-12">
      {/* Hero Section */}
      <section className="text-center space-y-6">
        <h1 className="text-5xl md:text-7xl font-bold tracking-tight">
          Trade <span className="text-gold">DLY</span> Token
          <br />
          <span className="text-3xl md:text-5xl font-normal">On Our Micro Exchange</span>
        </h1>
        <p className="text-xl text-gray-400 max-w-3xl mx-auto">
          A production-grade centralized/hybrid exchange exclusively for the DLY blockchain token.
          Built for speed, security, and simplicity.
        </p>

        {/* Live Price Ticker */}
        <div className="max-w-4xl mx-auto">
          <PriceTicker />
        </div>
      </section>

      {/* Stats Grid */}
      <StatsGrid />

      {/* Feature Highlights */}
      <FeatureHighlights />

      {/* CTA Section */}
      <CTASection />
    </div>
  );
}