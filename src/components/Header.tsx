import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { DesktopNavigation, MobileNavigation } from './Navigation';
import type { ModalKind } from './InfoModal';

interface HeaderProps {
  onOpenModal: (kind: ModalKind) => void;
}

export function Header({ onOpenModal }: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-[#E2E7ED]">
      <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 h-18 flex items-center justify-between gap-6">
        {/* Left: Typographic Wordmark */}
        <a
          href="#top"
          className="inline-flex flex-col shrink-0 group focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2457A7]"
        >
          <span className="text-sm sm:text-base font-bold tracking-[0.12em] text-[#102B50] whitespace-nowrap">
            CYTITRUSTFUND BANK PLC
          </span>
          <span
            className="h-0.5 w-8 bg-[#C5A46D] mt-1 transition-all duration-200 group-hover:w-12"
            aria-hidden="true"
          />
        </a>

        {/* Centre: Desktop Navigation */}
        <DesktopNavigation onOpenModal={onOpenModal} />

        {/* Right: Sign In + Open an Account + Mobile Menu Toggle */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onOpenModal('signin')}
            className="hidden sm:inline-flex items-center px-3.5 py-2 text-sm font-semibold text-[#102B50] hover:text-[#2457A7] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2457A7]"
          >
            Sign In
          </button>

          <button
            type="button"
            onClick={() => onOpenModal('open-account')}
            className="hidden sm:inline-flex items-center px-4 py-2.5 text-sm font-semibold text-white bg-[#102B50] rounded-md hover:bg-[#2457A7] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#102B50]"
          >
            Open an Account
          </button>

          <button
            type="button"
            aria-expanded={mobileOpen}
            aria-controls="mobile-navigation-drawer"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-md border border-[#E2E7ED] text-[#102B50] hover:bg-[#F4F6F8] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2457A7]"
          >
            {mobileOpen ? (
              <X className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Menu className="w-5 h-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      <MobileNavigation
        isOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
        onOpenModal={onOpenModal}
      />
    </header>
  );
}
