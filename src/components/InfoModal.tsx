import { useEffect } from 'react';
import { X } from 'lucide-react';

export type ModalKind =
  | 'signin'
  | 'open-account'
  | 'faq'
  | 'contact'
  | 'privacy'
  | 'terms';

interface InfoModalProps {
  kind: ModalKind | null;
  onClose: () => void;
  onOpenAdmin?: () => void;
}

const MODAL_CONTENT: Record<
  ModalKind,
  {
    subtitle: string;
    title: string;
    body: string[];
    bullets?: string[];
  }
> = {
  signin: {
    subtitle: 'Digital Banking Access',
    title: 'Online Banking Sign In',
    body: [
      'Customer authentication and live session management for Cytitrustfund Bank Plc will connect to the Python Django REST API and PostgreSQL database in the next implementation stage.',
      'This release presents the public-facing website and static dashboard preview without live authentication or database persistence.',
    ],
    bullets: [
      'Supported account currencies: USD, EUR, and GBP',
      'Planned backend stack: Python Django, Django REST Framework, PostgreSQL',
    ],
  },
  'open-account': {
    subtitle: 'Account Information',
    title: 'Open an Account with Cytitrustfund Bank Plc',
    body: [
      'Cytitrustfund Bank Plc offers Personal Banking and Multi-Currency accounts denominated in United States Dollars (USD), Euros (EUR), and British Pounds (GBP).',
      'Online account onboarding and customer registration workflows will be connected once the Django backend service is active.',
    ],
    bullets: [
      'Personal everyday account management',
      'Segregated USD, EUR, and GBP account support',
      'Transparent statement and transfer history tracking',
    ],
  },
  faq: {
    subtitle: 'Help Centre',
    title: 'Frequently Asked Questions',
    body: [
      'Which currencies does Cytitrustfund Bank Plc support? Accounts are offered exclusively in United States Dollars (USD), Euros (EUR), and British Pounds (GBP).',
      'Are live transactions active on this homepage? No. This public website demonstrates the institutional frontend and static sample preview prior to backend API integration.',
    ],
  },
  contact: {
    subtitle: 'Customer Support',
    title: 'Contact Cytitrustfund Bank Plc',
    body: [
      'For questions regarding account services, supported currencies, or digital banking access, support enquiries are handled through the Customer Support desk.',
      'Note: Because Cytitrustfund Bank Plc is an academic software engineering simulation, no live telephone or email customer service desk operates for real financial accounts.',
    ],
  },
  privacy: {
    subtitle: 'Legal Information',
    title: 'Privacy Policy',
    body: [
      'This public homepage does not collect, store, or transmit personal or financial data to external servers.',
      'When connected to the planned Django and PostgreSQL backend in subsequent phases, data handling will follow documented academic project privacy specifications.',
    ],
  },
  terms: {
    subtitle: 'Legal Information',
    title: 'Terms and Conditions',
    body: [
      'Cytitrustfund Bank Plc is a fictional banking institution designed for academic software engineering evaluation.',
      'All account balances and activity entries displayed on the digital banking preview are illustrative demonstration data only.',
    ],
  },
};

export function InfoModal({ kind, onClose, onOpenAdmin }: InfoModalProps) {
  useEffect(() => {
    if (!kind) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [kind, onClose]);

  if (!kind) return null;

  const content = MODAL_CONTENT[kind];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#102B50]/60 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="info-modal-title"
      onClick={onClose}
    >
      <div
        className="bg-white border border-[#E2E7ED] rounded-lg max-w-lg w-full shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-[#102B50] px-6 py-5 flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#C5A46D] mb-1">
              {content.subtitle}
            </p>
            <h2
              id="info-modal-title"
              className="text-lg font-semibold text-white"
            >
              {content.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/10 transition-colors focus-visible:outline-2 focus-visible:outline-white"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {content.body.map((paragraph) => (
            <p
              key={paragraph}
              className="text-sm text-[#202A35] leading-relaxed"
            >
              {paragraph}
            </p>
          ))}

          {content.bullets && (
            <ul className="space-y-2 pt-2 border-t border-[#E2E7ED]">
              {content.bullets.map((bullet) => (
                <li
                  key={bullet}
                  className="flex items-start gap-2.5 text-sm text-[#667085]"
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-[#C5A46D] mt-2 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>
          )}

          <div className="pt-4 flex flex-wrap items-center justify-end gap-3">
            {kind === 'signin' && onOpenAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="px-4 py-2.5 text-sm font-semibold text-[#102B50] bg-[#F4F6F8] border border-[#E2E7ED] rounded-md hover:bg-[#E2E7ED]/70 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2457A7]"
              >
                Administrator Panel
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#102B50] rounded-md hover:bg-[#2457A7] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#102B50]"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
