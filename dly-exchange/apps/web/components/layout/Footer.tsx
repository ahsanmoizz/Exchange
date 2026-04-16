export function Footer() {
  const footerLinks = [
    { label: 'Terms of Service', href: '#' },
    { label: 'Privacy Policy', href: '#' },
    { label: 'API Documentation', href: '#' },
    { label: 'Support', href: '#' },
    { label: 'Blog', href: '#' },
  ];

  return (
    <footer className="border-t border-gray-800 bg-black mt-12">
      <div className="container mx-auto px-4 py-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Brand */}
          <div className="space-y-4">
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 rounded-full gradient-gold flex items-center justify-center">
                <span className="text-black font-bold">DLY</span>
              </div>
              <span className="text-xl font-bold">
                <span className="text-gold">DLY</span> Exchange
              </span>
            </div>
            <p className="text-gray-400 text-sm">
              Production-grade micro exchange for the DLY token.
              Built with security and performance in mind.
            </p>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="text-lg font-semibold mb-4">Quick Links</h3>
            <ul className="space-y-2">
              <li>
                <a href="/trade" className="text-gray-400 hover:text-gold transition-colors">
                  Trade DLY
                </a>
              </li>
              <li>
                <a href="/staking" className="text-gray-400 hover:text-gold transition-colors">
                  Staking Pools
                </a>
              </li>
              <li>
                <a href="/portfolio" className="text-gray-400 hover:text-gold transition-colors">
                  Portfolio
                </a>
              </li>
              <li>
                <a href="/profile" className="text-gray-400 hover:text-gold transition-colors">
                  Profile
                </a>
              </li>
            </ul>
          </div>

          {/* Resources */}
          <div>
            <h3 className="text-lg font-semibold mb-4">Resources</h3>
            <ul className="space-y-2">
              <li>
                <a href="#" className="text-gray-400 hover:text-gold transition-colors">
                  Whitepaper
                </a>
              </li>
              <li>
                <a href="#" className="text-gray-400 hover:text-gold transition-colors">
                  Tokenomics
                </a>
              </li>
              <li>
                <a href="#" className="text-gray-400 hover:text-gold transition-colors">
                  Roadmap
                </a>
              </li>
              <li>
                <a href="#" className="text-gray-400 hover:text-gold transition-colors">
                  Audit Reports
                </a>
              </li>
            </ul>
          </div>

          {/* Legal */}
          <div>
            <h3 className="text-lg font-semibold mb-4">Legal</h3>
            <ul className="space-y-2">
              {footerLinks.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    className="text-gray-400 hover:text-gold transition-colors"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="border-t border-gray-800 mt-8 pt-8 text-center text-gray-500 text-sm">
          <p>© {new Date().getFullYear()} DLY Exchange. All rights reserved.</p>
          <p className="mt-2">
            Built with ❤️ for the DLY community. This is a demo application.
          </p>
        </div>
      </div>
    </footer>
  );
}