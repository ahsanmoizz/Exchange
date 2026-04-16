'use client';

import { ConnectWallet } from '@/components/wallet/ConnectWallet';
import Link from 'next/link';

export default function LoginPage() {
  return (
    <div className="min-h-[80vh] flex items-center justify-center">
      <div className="w-full max-w-md">
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-8">
          <div className="text-center mb-8">
            <div className="w-16 h-16 rounded-full gradient-gold flex items-center justify-center mx-auto mb-4">
              <span className="text-black font-bold text-2xl">DLY</span>
            </div>
            <h1 className="text-2xl font-bold">Welcome to DLY Exchange</h1>
            <p className="text-gray-400 mt-2">
              Connect your wallet to start trading
            </p>
          </div>

          <div className="space-y-4">
            <ConnectWallet fullWidth />

            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-gray-800"></div>
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-2 bg-gray-900 text-gray-400">Or continue with</span>
              </div>
            </div>

            <div className="space-y-3">
              <button className="w-full py-3 px-4 border border-gray-800 rounded-lg hover:bg-gray-800 transition-colors flex items-center justify-center gap-2">
                <div className="w-5 h-5 bg-blue-500 rounded"></div>
                <span>Email & Password</span>
              </button>
              <button className="w-full py-3 px-4 border border-gray-800 rounded-lg hover:bg-gray-800 transition-colors flex items-center justify-center gap-2">
                <div className="w-5 h-5 bg-red-500 rounded"></div>
                <span>Google</span>
              </button>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-gray-800 text-center text-sm text-gray-400">
            <p>
              By connecting, you agree to our{' '}
              <Link href="#" className="text-gold hover:underline">
                Terms of Service
              </Link>{' '}
              and{' '}
              <Link href="#" className="text-gold hover:underline">
                Privacy Policy
              </Link>
            </p>
            <p className="mt-2">
              New to crypto?{' '}
              <Link href="#" className="text-gold hover:underline">
                Learn how to get started
              </Link>
            </p>
          </div>
        </div>

        <div className="mt-6 text-center">
          <Link
            href="/"
            className="text-gray-400 hover:text-gold transition-colors text-sm"
          >
            ← Back to home
          </Link>
        </div>
      </div>
    </div>
  );
}