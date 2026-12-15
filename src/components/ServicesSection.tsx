import {
  ArrowLeftRight,
  Globe2,
  Headphones,
  Landmark,
  Monitor,
  ShieldCheck,
} from 'lucide-react';

const FEATURED_SERVICES = [
  {
    id: 'personal-banking',
    title: 'Personal Banking',
    icon: Landmark,
    summary:
      'Structured everyday banking built around clarity, reliability, and straightforward oversight of your personal finances.',
    capabilities: [
      'Account management',
      'Everyday banking',
      'Personal financial services',
    ],
  },
  {
    id: 'multi-currency',
    title: 'Multi-Currency Banking',
    icon: Globe2,
    summary:
      'Dedicated accounts across three major international currencies with clear presentation and unified account visibility.',
    capabilities: [
      'Accounts denominated in USD, EUR and GBP',
      'Clear presentation of supported currencies',
      'Convenient management of multiple accounts',
    ],
  },
];

const CORE_SERVICES = [
  {
    id: 'funds-transfers',
    title: 'Funds Transfers',
    icon: ArrowLeftRight,
    summary:
      'Move balances between your own accounts or maintain trusted payees with transparent transfer tracking.',
    capabilities: [
      'Internal transfers',
      'Beneficiary management',
      'Transfer history',
    ],
  },
  {
    id: 'digital-banking',
    title: 'Digital Banking',
    icon: Monitor,
    summary:
      'Direct visibility into your balances, recent activity, and structured account records from desktop or mobile.',
    capabilities: [
      'Online account access',
      'Transaction monitoring',
      'Account statements',
    ],
  },
  {
    id: 'account-security',
    title: 'Account Security',
    icon: ShieldCheck,
    summary:
      'Access controls and activity oversight designed to support careful, responsible account stewardship.',
    capabilities: [
      'Secure authentication',
      'Account monitoring',
      'Responsible account management',
    ],
  },
  {
    id: 'customer-support',
    title: 'Customer Support',
    icon: Headphones,
    summary:
      'Accessible help documentation and responsive enquiry channels whenever guidance is needed.',
    capabilities: [
      'Help resources',
      'Customer assistance',
      'Support enquiries',
    ],
  },
];

export function ServicesSection() {
  return (
    <section
      id="services"
      className="bg-[#F4F6F8] border-b border-[#E2E7ED]"
      aria-labelledby="services-heading"
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 py-16 lg:py-24">
        <div className="max-w-2xl mb-12">
          <p className="text-xs font-semibold tracking-[0.12em] uppercase text-[#2457A7] mb-3">
            Banking Services
          </p>
          <h2
            id="services-heading"
            className="text-2xl sm:text-3xl lg:text-[2.1rem] font-semibold tracking-tight text-[#102B50] leading-snug"
            style={{ textWrap: 'balance' }}
          >
            Banking services for every stage of your financial journey.
          </h2>
        </div>

        {/* Featured 2-Column Lead Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          {FEATURED_SERVICES.map((service) => {
            const Icon = service.icon;
            return (
              <article
                key={service.id}
                className="bg-white border border-[#E2E7ED] rounded-lg p-7 sm:p-8 flex flex-col justify-between transition-colors hover:border-[#2457A7]/40"
              >
                <div>
                  <div className="flex items-center justify-between gap-4 mb-5">
                    <div className="w-11 h-11 rounded-md bg-[#102B50]/6 flex items-center justify-center text-[#102B50]">
                      <Icon className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
                    </div>
                    <span className="h-px flex-1 bg-[#E2E7ED]" aria-hidden="true" />
                  </div>

                  <h3 className="text-xl font-semibold text-[#102B50] mb-3">
                    {service.title}
                  </h3>
                  <p className="text-sm sm:text-base text-[#667085] leading-relaxed mb-6">
                    {service.summary}
                  </p>
                </div>

                <ul className="space-y-2.5 pt-5 border-t border-[#E2E7ED]">
                  {service.capabilities.map((cap) => (
                    <li
                      key={cap}
                      className="flex items-center gap-2.5 text-sm text-[#202A35]"
                    >
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-[#C5A46D] shrink-0"
                        aria-hidden="true"
                      />
                      <span>{cap}</span>
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>

        {/* Supporting 4-Column Structured Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {CORE_SERVICES.map((service) => {
            const Icon = service.icon;
            return (
              <article
                key={service.id}
                className="bg-white border border-[#E2E7ED] rounded-lg p-6 flex flex-col justify-between transition-colors hover:border-[#2457A7]/40"
              >
                <div>
                  <div className="w-10 h-10 rounded-md bg-[#F4F6F8] border border-[#E2E7ED] flex items-center justify-center text-[#102B50] mb-5">
                    <Icon className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
                  </div>
                  <h3 className="text-lg font-semibold text-[#102B50] mb-2.5">
                    {service.title}
                  </h3>
                  <p className="text-sm text-[#667085] leading-relaxed mb-5">
                    {service.summary}
                  </p>
                </div>

                <ul className="space-y-2 pt-4 border-t border-[#E2E7ED]">
                  {service.capabilities.map((cap) => (
                    <li
                      key={cap}
                      className="flex items-center gap-2 text-xs sm:text-sm text-[#202A35]"
                    >
                      <span
                        className="w-1 h-1 rounded-full bg-[#2457A7] shrink-0"
                        aria-hidden="true"
                      />
                      <span>{cap}</span>
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
