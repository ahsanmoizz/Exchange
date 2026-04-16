'use client';

import Link from 'next/link';
import { ConnectWallet } from '../wallet/ConnectWallet';
import { NetworkSwitcher } from '../wallet/NetworkSwitcher';
import { WalletBalance } from '../wallet/WalletBalance';

export function Header() {
  const navItems = [
    { label: 'Trade', href: '/trade' },
    { label: 'Staking', href: '/staking' },
    { label: 'Portfolio', href: '/portfolio' },
    { label: 'Profile', href: '/profile' },
  ];

  return (
    <header className="sticky top-0 z-50 w-full border-b border-gray-800 bg-black/95 backdrop-blur supports-[backdrop-filter]:bg-black/60">
      <div className="container mx-auto px-4 py-4">
        <div className="flex items-center justify-between">
          {/* Logo */}
          <div className="flex items-center space-x-2">
            <div className="w-10 h-10 rounded-full gradient-gold flex items-center justify-center">
              <span className="text-black font-bold text-xl">DLY</span>
            </div>
            <Link href="/" className="text-2xl font-bold">
              <span className="text-gold">DLY</span> Exchange
            </Link>
          </div>

          {/* Navigation */}
          <nav className="hidden md:flex items-center space-x-8">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="text-gray-300 hover:text-gold transition-colors font-medium"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          {/* Wallet Section */}
          <div className="flex items-center space-x-4">
            <NetworkSwitcher />
            <WalletBalance />
            <ConnectWallet />
          </div>
        </div>

        {/* Mobile Navigation */}
        <div className="md:hidden mt-4 pt-4 border-t border-gray-800">
          <div className="flex justify-between">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="text-gray-300 hover:text-gold transition-colors text-sm"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </header>
  );
}