import Link from 'next/link';

export function CTASection() {
  return (
    <section className="py-12 text-center">
      <div className="max-w-4xl mx-auto bg-gradient-to-r from-gray-900 to-black border border-gold rounded-2xl p-8 md:p-12">
        <h2 className="text-3xl md:text-4xl font-bold mb-4">
          Ready to Start Trading <span className="text-gold">DLY</span>?
        </h2>
        <p className="text-xl text-gray-300 mb-8 max-w-2xl mx-auto">
          Join thousands of traders on our secure, high-performance micro exchange.
          No KYC required for basic trading.
        </p>
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Link
            href="/trade"
            className="px-8 py-3 bg-gold text-black font-semibold rounded-lg hover:bg-yellow-500 transition-colors text-lg"
          >
            Start Trading Now
          </Link>
          <Link
            href="/staking"
            className="px-8 py-3 border-2 border-gold text-gold font-semibold rounded-lg hover:bg-gold hover:text-black transition-colors text-lg"
          >
            Explore Staking
          </Link>
        </div>
        <p className="text-gray-400 mt-6 text-sm">
          Connect your wallet to get started. No registration required.
        </p>
      </div>
    </section>
  );
}